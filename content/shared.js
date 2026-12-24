window.FA4.shared = {
  title: "What everyone should know",
  lead: "Any of you can be asked about these. They belong to the whole team, so nobody presents them as a personal contribution.",
  containers: [
    ["postgres", "PostgreSQL", "Audit data and checkpoints. The system of record."],
    ["qdrant", "Qdrant", "Vector index for Ask AI. Can be rebuilt from PostgreSQL."],
    ["redis", "Redis", "Caches only. Losing it costs time, not data."],
    ["mock-erp", "Mock ERP", "Purchase orders, vendors and SKUs, over HTTP."],
    ["streamlit-ui", "Dashboard", "Intake, review, reports and Ask AI. Never writes to the database."]
  ],
  agent: [
    "Agent API (FastAPI)",
    "Audit workflow (LangGraph)",
    "Question workflow (LangGraph)",
    "Translation Agent (ADK, A2A)",
    "Reporting Agent (ADK, A2A)",
    "MCP server with 11 tools",
    "LiteLLM gateway",
    "Guardrails"
  ],
  links: [
    ["streamlit-ui", "HTTP requests: every change", "agent"],
    ["streamlit-ui", "read-only SQL (ui_svc)", "postgres"],
    ["agent", "audit data and checkpoints", "postgres"],
    ["agent", "store and search vectors", "qdrant"],
    ["agent", "cached model replies", "redis"],
    ["agent", "compare with purchase orders", "mock-erp"],
    ["agent", "model calls", "AWS Bedrock or Groq"],
    ["agent", "masked traces", "Langfuse"]
  ],
  flows: {
    ingest: {
      title: "A new invoice, saved step by step",
      nodes: [
        {
          t: "A file appears in the incoming folder",
          tech: "InvoiceMonitor.scan_once · MCP Invoice-Watcher",
          d: "<p><code>Invoice-Watcher</code> returns only files that have not changed for a few seconds, so half-copied files wait.</p>"
        },
        { t: "Fingerprint the file", tech: "sha256_of · _handle", d: "<p>A SHA-256 checksum of the file's bytes.</p>" },
        {
          branch: [
            { label: "Seen before", nodes: [{ end: "Skipped", kind: "plain" }] },
            { label: "Same content, other name", nodes: [{ end: "duplicate event", kind: "warn", sub: "points to the first invoice" }] },
            { label: "Unsupported type", nodes: [{ end: "unsupported event", kind: "warn" }] },
            { label: "New", nodes: [{ t: "New invoice id, event: processing", tech: "file_events row" }] }
          ]
        },
        {
          t: "Run the audit on thread invoice-&lt;id&gt;",
          tech: "AuditWorkflow.ingest",
          d: "<p>Holds the invoice's lock and calls <code>graph.invoke(state, config)</code>.</p>"
        },
        {
          t: "A step runs, then a checkpoint is saved",
          tech: "LangGraph + PostgresCheckpointSaver",
          kind: "store",
          d: "<p>After each step, LangGraph stores the merged state and the next step in <code>langgraph.checkpoints</code>. Large values go to <code>checkpoint_blobs</code>, pending writes to <code>checkpoint_writes</code>.</p>"
        },
        { loop: "Repeat until the last step: eight for a new file" },
        {
          branch: [
            { label: "All steps succeed", nodes: [{ end: "event: processed" }] },
            { label: "A step raises an error", nodes: [{ end: "event: failed", kind: "fail", sub: "short reason + Retry button" }] }
          ]
        }
      ]
    },
    recovery: {
      title: "Recovery after a crash",
      intro: "The question you are most likely to get. Example: the container stops while invoice 42 is in ERP validation.",
      nodes: [
        {
          t: "Steps 1–5 finished and each was saved",
          tech: "checkpoint per node · schema langgraph",
          kind: "store",
          d: "<p><code>extract</code>, <code>translate</code>, <code>parse</code>, <code>apply_corrections</code> and <code>validate_data</code> each wrote a checkpoint. The last one says the next step is <code>validate_business</code>. The file event still says <code>processing</code>.</p>"
        },
        { end: "The container stops", kind: "fail", sub: "Compose restarts the agent (restart: on-failure)" },
        {
          t: "Start-up checks run again",
          tech: "build_services · checkpointer.setup()",
          d: "<p>The checkpoint tables already exist, so nothing changes. The monitor thread starts.</p>"
        },
        {
          t: "Find work that was cut off",
          tech: "recover_interrupted",
          d: "<p>The first thing the monitor does: select file events still marked <code>processing</code>. Nothing can really be running yet, so each is marked <code>failed</code> (\"Interrupted by a restart; retrying.\") and passed to <code>retry</code>.</p>"
        },
        {
          t: "Is there a saved next step?",
          tech: "retry → has_pending_steps → graph.get_state",
          d: "<p>A new file event is created. The checkpoint for thread <code>invoice-42</code> has values and <code>next = (\"validate_business\",)</code>.</p>"
        },
        {
          branch: [
            {
              label: "Yes: a checkpoint has a next step",
              nodes: [
                {
                  t: "Continue from that step",
                  tech: "resume → graph.invoke(None, config)",
                  d: "<p>LangGraph loads the saved state and runs <code>validate_business → report → index</code>. OCR, translation and parsing are not repeated: no extra model cost, no different translation.</p>"
                },
                { end: "Audit completes", sub: "file event: processed" }
              ]
            },
            {
              label: "No checkpoint, file still there",
              nodes: [
                {
                  t: "Start the audit again",
                  tech: "ingest (same invoice id)",
                  d: "<p>The crash happened before the first save. <code>extract</code> is safe to repeat for the same invoice id.</p>"
                },
                { end: "Audit completes", sub: "file event: processed" }
              ]
            },
            { label: "File was removed", nodes: [{ end: "Fails with a clear reason", kind: "fail", sub: "\"File is no longer in the incoming folder.\"" }] }
          ]
        }
      ],
      after: "The step that was running at the moment of the crash has no checkpoint yet, so it runs again. That is why steps are written to be safe to repeat."
    },
    progress: {
      title: "How the dashboard shows live progress",
      nodes: [
        {
          t: "A step starts",
          tech: "AuditWorkflow._step",
          d: "<p>Every step is wrapped. When it starts, its name is written into the in-memory <code>_active</code> map for that invoice.</p>"
        },
        {
          t: "The dashboard asks for progress",
          tech: "GET /processing → monitor.activity()",
          d: "<p>For each recent file event, <code>workflow.progress(invoice_id)</code> is called.</p>"
        },
        {
          t: "Combine the running step with the checkpoint",
          tech: "build_progress",
          d: "<p>The running step's stage is <code>running</code>. Earlier stages are done, with notes from the checkpoint values, for example \"Text read with ocr\".</p>"
        },
        { end: "Stages: done · running · next · failed", sub: "names and statuses only, never invoice values" }
      ]
    }
  },
  walks: {
    graph: {
      title: "The audit graph and its checkpoints",
      file: "backend/workflow.py · AuditWorkflow (652–888)",
      purpose: "<b>What:</b> the audit as a LangGraph graph of nine steps sharing one state. A new file runs eight of them, a re-validation six. <b>Why:</b> with a checkpointer attached, LangGraph saves the state after every step, so a run can stop and later continue from the last finished step.",
      steps: [
        "<code>_build</code> adds the nine steps. A new file starts at <code>extract → translate → parse</code>. A re-validation starts at <code>load_extracted</code>, using the stored text.",
        "Both paths then run <code>apply_corrections → validate_data → validate_business → report → index</code>.",
        "The graph is compiled with our <code>PostgresCheckpointSaver</code>, so a checkpoint is written after every step.",
        "Every run gets a thread id. <code>ingest</code> uses <code>invoice-&lt;id&gt;</code>. <code>revalidate</code> uses <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code>.",
        "<code>resume</code> calls the graph with no new input on the same thread, so LangGraph continues where the checkpoint says."
      ],
      example: "<p>Invoice 42 crashed after <code>validate_data</code>. Its last checkpoint on thread <code>invoice-42</code> says the next step is <code>validate_business</code>. <code>has_pending_steps(42)</code> is true, so <code>resume(42)</code> runs only <code>validate_business → report → index</code>.</p>",
      input: "An <code>AuditState</code>: invoice id, file path, checksum, mode (<code>ingest</code> or <code>revalidate</code>).",
      output: "The final state, rows in the audit schema, and the JSON and HTML report.",
      fns: [
        ["_config(thread_id)", "builds <code>{\"configurable\": {\"thread_id\": ...}}</code>, all LangGraph needs to find a run's checkpoints."],
        ["resume", "<code>graph.invoke(None, config)</code>: no new input, so continue from the saved state."],
        ["has_pending_steps", "true if a checkpoint exists and still names a next step."],
        ["revalidate", "a new thread per run number, so every run keeps its own history."],
        ["_lock_for", "one lock per invoice, so two runs of the same invoice never overlap."]
      ],
      code: `
def ingest(self, *, invoice_id, file_path, checksum):
    state = {"mode": "ingest", "invoice_id": invoice_id, ...}
    return self.graph.invoke(state, self._config(f"invoice-{invoice_id}"))

def resume(self, invoice_id):
    # None = "no new input, continue from the last checkpoint"
    return self.graph.invoke(None, self._config(f"invoice-{invoice_id}"))

def has_pending_steps(self, invoice_id):
    snapshot = self.graph.get_state(self._config(f"invoice-{invoice_id}"))
    return bool(snapshot.values) and bool(snapshot.next)`,
      tech: "<p>Shortened excerpt. Each step returns only the keys it adds (<code>extraction</code>, <code>language</code>, <code>data_result</code>, ...). LangGraph merges them into the state before saving. <code>run_state</code> reads one run's saved values for the execution timeline and checks the stored run number, so it never shows another run's values.</p>",
      takeaway: "The thread id is the key to everything. One thread per run, a checkpoint after every step, and resume is <code>invoke(None, config)</code>."
    },
    saver: {
      title: "Where checkpoints are stored",
      file: "backend/database.py · PostgresCheckpointSaver (931–953)",
      purpose: "<b>What:</b> our subclass of LangGraph's official <code>PostgresSaver</code>. <b>Why:</b> checkpoints must survive a container restart, so they go into PostgreSQL, our durable system of record, not memory.",
      steps: [
        "It opens a small connection pool (4 connections) whose sessions use <code>search_path=langgraph</code>.",
        "So the checkpoint tables live in their own schema, apart from the audit data.",
        "<code>setup()</code> creates the tables <code>checkpoints</code>, <code>checkpoint_blobs</code> and <code>checkpoint_writes</code>.",
        "If it finds tables from our earlier hand-written saver, it renames them to <code>legacy_*</code> instead of failing."
      ],
      example: "<p>At start-up, main.py runs <code>_check(\"LangGraph checkpoint tables\", checkpointer.setup)</code>. On a fresh database the tables are created. On a restart they already exist and nothing changes.</p>",
      input: "The database URL from settings.",
      output: "Three checkpoint tables in schema <code>langgraph</code>, used by the audit graph.",
      fns: [["setup", "renames legacy tables if needed, then calls the official setup."], ["close", "closes the pool on shutdown."]],
      code: `
class PostgresCheckpointSaver(PostgresSaver):
    def __init__(self, url, *, pool_size=4):
        self._pool = ConnectionPool(..., kwargs={..., "options": "-c search_path=langgraph",
                                                 "autocommit": True, "prepare_threshold": 0, "row_factory": dict_row})
        super().__init__(self._pool)`,
      tech: "<p>Autocommit, <code>prepare_threshold=0</code> and dict rows are what the official saver expects. Using the maintained package instead of our earlier saver removed custom serialisation code and gave us a tested schema.</p>",
      takeaway: "We use LangGraph's official Postgres saver. Our subclass only adds a pool with its own schema and a safe upgrade path."
    },
    monitor: {
      title: "The folder monitor and crash recovery",
      file: "backend/workflow.py · InvoiceMonitor (1132–1299)",
      purpose: "<b>What:</b> a background thread that notices new invoice files, skips ones already seen, starts their audit, and recovers anything a crash left unfinished. <b>Why:</b> without it, an interrupted audit would stay half-done and nobody would notice.",
      steps: [
        "When the thread starts, it first calls <code>recover_interrupted()</code>.",
        "Then it scans the folder every few seconds. The MCP tool <code>Invoice-Watcher</code> lists only files that have stopped changing, so half-copied files are skipped.",
        "Each file gets a SHA-256 checksum. Already-recorded files, unsupported types and duplicate content are logged and skipped.",
        "A new file gets an invoice id and a <code>processing</code> file event, and its audit starts.",
        "When the audit ends, the event becomes <code>processed</code>, or <code>failed</code> with a short reason and a Retry button."
      ],
      example: "<p>The container dies while invoice 42 is in <code>validate_business</code>. On restart, its file event still says <code>processing</code>. <code>recover_interrupted</code> marks it <code>failed</code> (\"Interrupted by a restart; retrying.\") and calls <code>retry</code>, which sees pending steps and resumes.</p>",
      input: "Files in <code>incoming/</code>.",
      output: "One <code>audit.file_events</code> row per file, with its final status.",
      fns: [
        ["recover_interrupted", "anything still <code>processing</code> at start-up was cut off, so it is marked failed and retried."],
        [
          "retry",
          "resume if a checkpoint has pending steps. Otherwise re-ingest, or fail clearly if the file is gone. Also behind the dashboard's Retry button."
        ],
        ["_handle", "checksum, duplicate and unsupported checks, then a new invoice id and the audit."],
        ["activity", "files in progress with their stage progress, recently finished files and waiting files. Served at <code>/processing</code>."]
      ],
      code: `
def retry(self, event_id):
    ...
    if self._workflow.has_pending_steps(invoice_id):
        self._process(new_event, lambda: self._workflow.resume(invoice_id))   # continue
    elif path.exists():
        self._process(new_event, lambda: self._workflow.ingest(...))         # start again
    else:
        ... status="failed", error="File is no longer in the incoming folder."`,
      tech: "<p>Re-ingesting keeps the same invoice id, and <code>extract</code> is written to be safe to repeat for that id. Duplicate detection has three layers: an in-memory set per scan, a stored path-plus-checksum check that survives restarts, and a content check that records a <code>duplicate</code> event for identical content under another name.</p>",
      takeaway: "On restart: processing → failed → retry → resume (or re-ingest, or a clear failure). No person has to notice the crash."
    },
    progress: {
      title: "Live progress",
      file: "backend/timeline.py (19–25, 148–182) and workflow.py (819–855)",
      purpose: "<b>What:</b> the stage-by-stage status the dashboard shows: done, running, next or failed. <b>Why:</b> progress must come from recorded facts, not a timer or an estimate.",
      steps: [
        "Every step is wrapped by <code>_step</code>, which notes \"this step started\" in an in-memory map.",
        "<code>STAGES</code> groups the steps into six stages (Extraction, Translation, Data validation, ERP validation, Reporting, Indexing). <code>STEPS</code> maps each step to its stage.",
        "<code>progress</code> combines the running step with the checkpoint (<code>graph.get_state</code>).",
        "<code>build_progress</code> marks each stage. Steps run one after another, so a started step proves the earlier ones finished."
      ],
      example: "<p>While <code>translate</code> runs, Extraction is done, Translation is running and the rest are next. When the invoice was already English, the checkpoint values say so, and the stage shows \"No translation needed\".</p>",
      input: "Mode, the checkpoint's next step and values, and the step that is running now.",
      output: "<code>{stages: [...], completed_stages, total_stages}</code>",
      fns: [
        ["build_progress", "live progress, without durations."],
        ["_step / _executing / progress", "the start marker and its combination with the checkpoint."],
        ["build_timeline", "after a run: the stored report and checkpoint combined with the Langfuse trace for timings (optional)."]
      ],
      tech: "<p>Why not use only the checkpoint? A checkpoint is written <i>after</i> a step finishes, so during a long step it still shows the previous state. The start marker fills that gap. Only names and statuses leave <code>progress</code>, never invoice values.</p>",
      takeaway: "Progress = which step started + what the checkpoint confirms. No timers."
    },
    steps: {
      title: "Live steps for questions",
      file: "backend/steps.py (1–42)",
      purpose: "<b>What:</b> a tiny announcer for the question workflows. <b>Why:</b> an Ask AI question can take several seconds (retrieve, generate, evaluate, maybe retry), and the user should see each step happen.",
      steps: [
        "A context variable holds an optional listener.",
        "Steps of the question and RAG graphs call, for example, <code>announce(\"retrieve\", attempt=2)</code>.",
        "If someone is listening, the event is passed on. Otherwise nothing happens."
      ],
      example: "<p>Events such as <code>{\"event\": \"step\", \"step\": \"generate\", \"attempt\": 1}</code> are streamed line by line by <code>/query/stream</code>.</p>",
      input: "Step names, attempt numbers, the route and triad scores.",
      output: "Events for the listener.",
      fns: [
        ["listening(listener)", "sets the listener for the length of one question."],
        ["announce / announce_route / announce_attempt", "the three kinds of event."]
      ],
      takeaway: "It never announces the question, prompts, retrieved text or a draft answer, because an answer that fails the quality gate must stay hidden."
    },
    startup: {
      title: "Start-up wiring and routes",
      file: "backend/main.py (171–215, 389–431, 776–815)",
      purpose: "<b>What:</b> where everything is built and connected at start-up. <b>Why:</b> the dashboard talks to these routes, and a missing dependency should stop start-up with a clear message, not fail at the first invoice.",
      steps: [
        "<code>build_services</code> checks each dependency in turn: rules, prompts, folders, PostgreSQL, audit schema, checkpoint tables, Redis, ERP, Qdrant, ADK agents.",
        "It creates one <code>ToolBox</code> and gives the same one to the workflow, the monitor and the RAG pipeline.",
        "It starts the A2A agent servers before the monitor starts sending them work."
      ],
      example: "<p>If PostgreSQL is down, start-up stops at <code>_check(\"PostgreSQL\", database.ping)</code> with that name in the error. Compose health checks also make the agent wait for a healthy database.</p>",
      input: "Settings from <code>.env</code>.",
      output: "The services object and the HTTP API.",
      fns: [
        ["GET /tools", "the MCP tools as a client discovers them."],
        ["GET /processing, GET /invoices/{id}/progress", "live progress, read only."],
        ["POST /files/{id}/retry", "calls <code>monitor.retry</code>: 404 if unknown, 409 if the file has not failed."],
        ["POST /query/stream", "answers a question inside <code>listening(...)</code> and streams the events as JSON lines."]
      ],
      takeaway: "Fail fast at start-up, one shared ToolBox, and every progress view is read-only."
    }
  },
  confused: [
    {
      a: "Checkpointing",
      ad: "Saves <i>where a run is</i> so it can continue. Written after every step, kept in PostgreSQL, needed for correctness.",
      b: "Caching",
      bd: "Saves <i>an answer already computed</i> so it is not computed again. Kept in Redis, can be thrown away at any time.",
      rule: "Losing a cache costs time. Losing a checkpoint loses the ability to resume."
    },
    {
      a: "Resume",
      ad: "A checkpoint exists with a next step. Continue from there with <code>invoke(None, config)</code>.",
      b: "Re-ingest",
      bd: "No usable checkpoint. Start the audit again from the file, with the same invoice id.",
      rule: "<code>retry</code> chooses: pending steps → resume, otherwise re-ingest, otherwise fail clearly."
    },
    {
      a: "PostgreSQL",
      ad: "The system of record: invoices, findings, reports, decisions, checkpoints. Exact queries.",
      b: "Qdrant",
      bd: "A derived, searchable copy of invoice text and reports as vectors. Similarity search.",
      rule: "PostgreSQL is the truth. Qdrant can be rebuilt from it."
    },
    {
      a: "Recommendation",
      ad: "What the system suggests from the findings: approve, review or reject. Computed by <code>decide()</code>.",
      b: "Final human decision",
      bd: "What a person records on Reports &amp; Sign-Off. It may confirm or override the recommendation; an override needs a reason.",
      rule: "The system only recommends. It never rejects an invoice on its own."
    }
  ],
  stores: [
    [
      "PostgreSQL",
      "Invoices, findings, reports, decisions (<code>audit</code>), checkpoints (<code>langgraph</code>)",
      "It is the source of truth and must survive a restart"
    ],
    ["Qdrant", "Chunks of invoice text and reports, as vectors", "Finds text by meaning. Rebuilt from PostgreSQL if lost"],
    ["Redis", "Model replies (7 days), translations (30 days)", "Can be emptied at any time"]
  ],
  compare: [
    ["ERP service and <code>rules.yaml</code>", "Present", "Unchanged", "FA3 base", ""],
    ["Extraction, validation rules, report writing", "Present", "Kept, with figure checks added to reports", "FA3 base", ""],
    ["Audit graph in LangGraph", "Already present, with the same steps", "Kept. Two steps now call ADK agents", "FA3 base", ""],
    [
      "Checkpointing, resume and recovery",
      "Already present, with our own saver class",
      "Now built on LangGraph's official <code>PostgresSaver</code>",
      "FA3 base",
      ""
    ],
    ["Folder monitor, duplicates, retry", "Already present", "Kept. The file list comes from an MCP tool", "FA3 base", ""],
    ["Review with up to 3 attempts, human decision", "Already present", "Kept", "FA3 base", ""],
    ["Six containers and database roles", "Already present", "Kept", "FA3 base", ""],
    ["Live progress", "File status only", "<code>timeline.py</code> and <code>steps.py</code>", "Extra", ""]
  ],
  checks: [
    ["All six containers are running", "<code>docker compose ps</code>", "Six services, the ones with health checks healthy"],
    ["Agents are discoverable", "<code>GET /agents</code>", "Two agent cards"],
    ["Tools are discoverable", "<code>GET /tools</code>", "11 tools with roles"],
    ["Models answer", "<code>python -m llm</code> in the agent container", "One successful test call per role"],
    ["An audit completes", "Drop an invoice on the Intake page", "All stages done and a report"],
    ["Questions are routed", "One count question and one \"why\" question", "Routes SQL and RAG"],
    ["Guardrail fires", "The injection question from Udit's demo", "A refusal with route guardrail"],
    ["Traces arrive", "Observability page", "The runs you just made"]
  ],
  git: [
    [
      "When did a file first appear?",
      "git log --diff-filter=A --format='%h %ad %s' --date=short -- backend/a2a_agents.py backend/mcp_tools.py backend/guardrails.py"
    ],
    ["What changed in RAG since FA3?", "git diff <last FA3 commit>..HEAD --stat -- backend/rag.py backend/query.py"]
  ],
  viva: [
    [
      "F",
      "What is a checkpoint?",
      "A saved copy of the workflow state plus the next step, written after every step.",
      "It lets a run stop at any step and continue later from the same place."
    ],
    [
      "I",
      "What is the thread id of an audit, and why are there two forms?",
      "<code>invoice-&lt;id&gt;</code> for the first audit, <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code> for each re-validation.",
      "Separate threads keep each run's history intact for the timeline. Reusing one thread would overwrite the first audit's state."
    ],
    [
      "I",
      "Walk me through recovery after a crash in the middle of an audit.",
      "On restart, unfinished events are marked failed and retried. Retry resumes from the checkpoint if there is a next step.",
      "<code>recover_interrupted</code> selects events still <code>processing</code>. <code>retry</code> checks <code>has_pending_steps</code>. If true, <code>resume</code> calls <code>graph.invoke(None, config)</code>. Otherwise it re-ingests the file, or fails if the file is gone.",
      ["What is repeated after a crash?", "Only the step that was running. Its result was never saved."]
    ],
    [
      "I",
      "How does resume know where to continue?",
      "The checkpoint stores the next step. Calling the graph with <code>None</code> makes LangGraph run from there.",
      "<code>graph.get_state(config).next</code> shows the pending step."
    ],
    [
      "I",
      "Where exactly are checkpoints stored?",
      "In PostgreSQL, schema <code>langgraph</code>: tables <code>checkpoints</code>, <code>checkpoint_blobs</code> and <code>checkpoint_writes</code>.",
      "Written by <code>PostgresCheckpointSaver</code>, a subclass of LangGraph's official <code>PostgresSaver</code> with a 4-connection pool."
    ],
    [
      "I",
      "How is live progress calculated? Is it an estimate?",
      "No estimate. A start marker on each step plus the checkpoint.",
      "<code>_step</code> records which step started. <code>build_progress</code> combines it with the checkpoint values. Only stage names and statuses are returned."
    ],
    [
      "R",
      "Why store checkpoints in PostgreSQL rather than memory?",
      "Memory is lost exactly when we need the checkpoint: on a restart.",
      "PostgreSQL is already our durable system of record on a named volume, so checkpoints survive the container being recreated."
    ],
    [
      "R",
      "Why use the official PostgresSaver instead of your own?",
      "Less custom code, plus a tested schema and serialisation.",
      "Our subclass only adds a pool with <code>search_path=langgraph</code> and renames tables from our earlier saver to <code>legacy_*</code> instead of failing."
    ],
    [
      "R",
      "Why a separate langgraph schema?",
      "Checkpoints are internal workflow state, not audit data.",
      "The schema is owned by <code>agent_svc</code>. The dashboard role cannot read it, and the SQL guard forbids it in Ask AI queries."
    ],
    [
      "R",
      "Why not take progress only from the checkpoint?",
      "A checkpoint is written after a step finishes, so during a long step it still shows the previous state.",
      "The start marker shows what is actually running."
    ],
    [
      "L",
      "Could a step run twice? Is that a problem?",
      "Yes, the step running at the moment of the crash. Steps are written to tolerate it.",
      "Re-ingest keeps the same invoice id and <code>extract</code> is safe to repeat for it. Reports are written per run number."
    ],
    [
      "L",
      "How do you avoid auditing the same file twice?",
      "A SHA-256 checksum, checked three ways.",
      "An in-memory set per scan, a stored path-plus-checksum check that survives restarts, and a content check that records a <code>duplicate</code> event for identical content under another name."
    ],
    [
      "F",
      "Which containers does the system use, and why six?",
      "postgres, qdrant, redis, mock-erp, agent and streamlit-ui. Each has one job.",
      "The MCP server, both ADK agents and both workflows are parts of the agent container, not containers of their own."
    ],
    [
      "R",
      "Why is the ERP a separate service?",
      "In a real company the ERP is a separate system, so the boundary is an HTTP API.",
      "It has its own database role, <code>erp_svc</code>, which can only read the ERP schema."
    ],
    [
      "R",
      "Who decides whether an invoice is approved?",
      "A person. The system only recommends approve, review or reject.",
      "A reviewer can correct and re-check a flagged invoice up to 3 times. Overriding a recommendation needs a reason."
    ]
  ]
};
