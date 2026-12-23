window.FA4.members.push({
  id: "rishabh",
  name: "Rishabh Baloni",
  focus: "Checkpointing, recovery and MCP",
  readMins: 28,

  /* 1. Your responsibilities */
  resp: {
    lead: "You explain <b>how an audit survives a failure</b> and <b>how every agent reaches its tools</b>.",
    what: "<p>An invoice audit is nine steps in a row. After each step the system saves its progress in PostgreSQL. If the agent container stops halfway, it finds the unfinished audit on restart and continues from the last saved step. The dashboard shows live progress by reading the same saved state. All agent tools are published on one MCP server, and the workflow calls them by role.</p>",
    why: "<p>Some steps call slow or paid services: OCR, a language model, the ERP. Repeating them after a crash costs time and money, and a second translation could even differ from the first. A tool layer with one standard interface lets every agent, including the Google ADK agents, call the same tools.</p>",
    how: "<p>LangGraph runs the audit as a graph and writes a <b>checkpoint</b> after every step, through our <code>PostgresCheckpointSaver</code>. Each audit has a <b>thread id</b>. Resuming means calling the graph again on that thread with no new input. The <code>ToolBox</code> wraps one in-process MCP server with 11 tools.</p>",
    owns: [
      ["PostgreSQL checkpointing", "Saving the audit's state after every step, in its own schema."],
      ["Resume and crash recovery", "Finding interrupted audits on start-up and continuing them."],
      ["Live progress", "Showing which step is running, from real state, not a timer."],
      ["MCP tool layer", "Publishing the 11 agent tools and calling them by role."]
    ],
    status: [
      ["Audit graph <code>AuditWorkflow</code> with nine steps", "FA4", "FA3 had the helper functions only (translation, rules, report writer)"],
      ["PostgreSQL checkpoints, resume, <code>recover_interrupted</code>", "FA4", ""],
      ["Folder monitor with checksums and duplicate skipping", "FA4", ""],
      ["Live progress (<code>timeline.py</code>, <code>steps.py</code>)", "FA4", ""],
      ["MCP server with the 11 tools (<code>mcp_tools.py</code>)", "FA4", ""],
      ["ERP service and <code>config/rules.yaml</code>", "FA3", "unchanged, mention only as context"]
    ],
    goals: [
      "Say what a thread id is and why there are two kinds.",
      "Walk through a crash in the middle of an audit, step by step.",
      "Explain how the dashboard knows which step is running.",
      "Explain how a tool call travels through MCP, and why we use it.",
      "Name the 11 MCP tools."
    ],
    note: "Skip LangGraph and Docker basics. One sentence is enough: \"LangGraph runs steps as a graph with shared state.\" Examiners want to hear how <i>our</i> checkpoints and tool calls work."
  },

  /* 2. Files to read */
  files: [
    { path: "backend/workflow.py · AuditWorkflow", essential: true, see: 0,
      purpose: "The audit graph and every method that starts, resumes or inspects a run.",
      fns: "<code>AuditState</code>, <code>ingest</code>, <code>resume</code>, <code>revalidate</code>, <code>has_pending_steps</code>, <code>run_state</code>, <code>_config</code>, <code>_lock_for</code>, <code>_build</code>",
      lines: "652–670 (state) · 781–815 (entry points) · 858–888 (thread config and graph)" },
    { path: "backend/database.py · PostgresCheckpointSaver", essential: true, see: 1,
      purpose: "Our small subclass of LangGraph's official Postgres checkpointer.",
      fns: "<code>CHECKPOINT_TABLES</code>, <code>PostgresCheckpointSaver.__init__</code>, <code>setup</code>",
      lines: "931–953 only. The rest of the file is the audit repository." },
    { path: "backend/workflow.py · InvoiceMonitor", essential: true, see: 2,
      purpose: "Watches the incoming folder, records every file and recovers interrupted audits on start-up.",
      fns: "<code>sha256_of</code>, <code>_run</code>, <code>scan_once</code>, <code>_handle</code>, <code>_process</code>, <code>retry</code>, <code>recover_interrupted</code>",
      lines: "1124 · 1161–1169 · 1206–1248 · 1268–1299" },
    { path: "backend/mcp_tools.py", essential: true, see: 3,
      purpose: "One in-process MCP server holding every agent tool, and the client code that discovers and calls them.",
      fns: "<code>ToolBox.register</code>, <code>discover</code>, <code>run</code>, <code>_run</code>",
      lines: "1–111 (whole file, short)" },
    { path: "backend/workflow.py · tool registration", essential: true, see: 4,
      purpose: "Where the six audit tools are registered on the MCP server.",
      fns: "<code>_register_tools</code>, <code>_data_harvester</code>",
      lines: "703–718 (the other tool functions follow up to 780)" },
    { path: "backend/timeline.py", essential: true, see: 5,
      purpose: "Turns the saved state into the stage-by-stage progress the dashboard draws.",
      fns: "<code>STAGES</code>, <code>STEPS</code>, <code>build_progress</code>; plus <code>_executing</code>, <code>_step</code>, <code>progress</code> in workflow.py",
      lines: "19–25 · 148–182; workflow.py 819–855. <code>build_timeline</code> (102–140) is optional." },
    { path: "backend/steps.py", essential: true, see: 6,
      purpose: "A tiny announcer that lets the question workflows report each step to a live listener.",
      fns: "<code>listening</code>, <code>announce</code>, <code>announce_route</code>, <code>announce_attempt</code>, <code>_tell</code>",
      lines: "1–42 (whole file)" },
    { path: "backend/main.py", essential: true, see: 7,
      purpose: "Start-up wiring: checkpointer, MCP server and monitor, plus the progress and retry routes.",
      fns: "<code>build_services</code>; routes <code>/tools</code>, <code>/processing</code>, <code>/invoices/{id}/progress</code>, <code>/files/{id}/retry</code>, <code>/query/stream</code>",
      lines: "171–215 · 389–431 · 776–815" },
    { path: "backend/db/01_roles_and_schemas.sh", essential: false,
      purpose: "Creates the <code>langgraph</code> schema, owned by the agent's database role.",
      fns: "<code>CREATE SCHEMA langgraph AUTHORIZATION agent_svc</code>",
      lines: "28–37" }
  ],

  /* 3. File walkthrough */
  walk: [
    { title: "The audit graph and its checkpoints", file: "backend/workflow.py · AuditWorkflow (652–888)",
      purpose: "<b>What:</b> the audit as a LangGraph graph of nine steps sharing one state. <b>Why:</b> with a checkpointer attached, LangGraph saves the state after every step, so a run can stop and later continue from the last finished step.",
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
      takeaway: "The thread id is the key to everything. One thread per run, a checkpoint after every step, and resume is <code>invoke(None, config)</code>." },

    { title: "Where checkpoints are stored", file: "backend/database.py · PostgresCheckpointSaver (931–953)",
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
      fns: [
        ["setup", "renames legacy tables if needed, then calls the official setup."],
        ["close", "closes the pool on shutdown."]
      ],
      code: `
class PostgresCheckpointSaver(PostgresSaver):
    def __init__(self, url, *, pool_size=4):
        self._pool = ConnectionPool(..., kwargs={..., "options": "-c search_path=langgraph",
                                                 "autocommit": True, "prepare_threshold": 0, "row_factory": dict_row})
        super().__init__(self._pool)`,
      tech: "<p>Autocommit, <code>prepare_threshold=0</code> and dict rows are what the official saver expects. Using the maintained package instead of our earlier saver removed custom serialisation code and gave us a tested schema.</p>",
      takeaway: "We use LangGraph's official Postgres saver. Our subclass only adds a pool with its own schema and a safe upgrade path." },

    { title: "The folder monitor and crash recovery", file: "backend/workflow.py · InvoiceMonitor (1132–1299)",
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
        ["retry", "resume if a checkpoint has pending steps. Otherwise re-ingest, or fail clearly if the file is gone. Also behind the dashboard's Retry button."],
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
      takeaway: "On restart: processing → failed → retry → resume (or re-ingest, or a clear failure). No person has to notice the crash." },

    { title: "The MCP tool server", file: "backend/mcp_tools.py (1–111)",
      purpose: "<b>What:</b> one in-process MCP server named <code>invoice-auditor</code> that holds all 11 agent tools. <b>Why:</b> the brief names tools per agent (Invoice-Watcher, Data-Harvester, ...). MCP publishes them with a name, description and JSON schema, so any agent can discover and call them the same way.",
      steps: [
        "<code>register</code> publishes a Python function as a tool. The docstring becomes its description, and the agent role is stored in the tool's <code>meta</code>.",
        "A caller asks for a tool by role, for example <code>tools.run(\"Extractor Agent\", file_path=...)</code>.",
        "<code>run</code> opens an MCP client on the in-memory transport and lists the tools.",
        "Exactly one tool must carry that role. It is called with JSON arguments, and its JSON result is returned.",
        "If the tool raised an exception, the original exception is raised again for the caller."
      ],
      example: "<p><code>tools.run(\"Extractor Agent\", file_path=\"incoming/INV_DE_004.pdf\")</code> → list tools → <code>Data-Harvester</code> has <code>meta.agent = \"Extractor Agent\"</code> → <code>call_tool(\"Data-Harvester\", {...})</code> → the extracted text as JSON.</p>",
      input: "An agent role and keyword arguments.",
      output: "The tool's structured JSON result, or the tool's own exception.",
      fns: [
        ["register(name, agent, fn)", "publishes a function. Registration fails if the return type cannot be sent as JSON."],
        ["discover", "every tool as a client sees it. Served at <code>GET /tools</code>."],
        ["run", "discovers by role and calls the tool. Each call is traced as a <code>tool: &lt;role&gt;</code> span."],
        ["_run", "runs the async client from normal code, in a worker thread if an event loop is already running."]
      ],
      code: `
def run(self, agent, **arguments):
    async def call():
        async with Client(self.server) as client:
            names = [t.name for t in (await client.list_tools()).tools
                     if (t.meta or {}).get("agent") == agent]
            if len(names) != 1:
                return f"Expected one tool for '{agent}', discovered {names or 'none'}", None
            result = await client.call_tool(names[0], arguments)
            ...
            return "", result.structured_content`,
      tech: "<p>No network port: the in-memory transport means the tools cannot be called from outside the process. Arguments are still real JSON, so a tool can never receive a Python object by accident. MCP itself only reports \"the tool failed\", so a context variable keeps the original exception.</p>",
      takeaway: "One MCP server, 11 tools, chosen by agent role, JSON in and out, no open port." },

    { title: "Registering the audit tools", file: "backend/workflow.py · _register_tools (703–718)",
      purpose: "<b>What:</b> the place where the six audit tools become MCP tools. <b>Why:</b> the workflow steps never call these functions directly. They go through the ToolBox.",
      steps: [
        "<code>Data-Harvester</code> (Extractor Agent) reads a file.",
        "<code>Lang-Bridge</code> (Translation Agent) detects the language and translates.",
        "<code>DataCompletenessChecker</code> (Invoice Data Validation Agent) runs the data checks.",
        "<code>Business-Validation</code> (Business Validation Agent) compares with the ERP.",
        "<code>Insight-Reporter</code> (Reporting Agent) writes the report, and <code>Vector-Indexer</code> (Indexing Agent) stores the vectors."
      ],
      example: "<p><code>Invoice-Watcher</code> is registered by the monitor, and the four RAG tools by <code>RagPipeline</code>. Together that makes 11.</p>",
      input: "Methods of the workflow.",
      output: "Six registered tools on the shared ToolBox.",
      fns: [
        ["_data_harvester", "refuses any path outside the incoming folder before reading."],
        ["self._delegate", "the translate and report steps go through A2A instead (Kunal's part). Everything else calls <code>tools.run</code>."]
      ],
      takeaway: "Steps ask for a role, not a function. Translation and reporting are delegated over A2A, and the ADK agents then call the same MCP tools." },

    { title: "Live progress", file: "backend/timeline.py (19–25, 148–182) and workflow.py (819–855)",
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
      takeaway: "Progress = which step started + what the checkpoint confirms. No timers." },

    { title: "Live steps for questions", file: "backend/steps.py (1–42)",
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
      takeaway: "It never announces the question, prompts, retrieved text or a draft answer, because an answer that fails the quality gate must stay hidden." },

    { title: "Start-up wiring and routes", file: "backend/main.py (171–215, 389–431, 776–815)",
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
      takeaway: "Fail fast at start-up, one shared ToolBox, and every progress view is read-only." }
  ],

  /* 4. Execution flow */
  flows: [
    { title: "Recovery after a crash",
      intro: "The question you are most likely to get. Example: the container stops while invoice 42 is in ERP validation.",
      nodes: [
        { t: "Steps 1–5 finished and each was saved", tech: "checkpoint per node · schema langgraph", kind: "store", d: "<p><code>extract</code>, <code>translate</code>, <code>parse</code>, <code>apply_corrections</code> and <code>validate_data</code> each wrote a checkpoint. The last one says the next step is <code>validate_business</code>. The file event still says <code>processing</code>.</p>" },
        { end: "The container stops", kind: "fail", sub: "Compose restarts the agent (restart: on-failure)" },
        { t: "Start-up checks run again", tech: "build_services · checkpointer.setup()", d: "<p>The checkpoint tables already exist, so nothing changes. The monitor thread starts.</p>" },
        { t: "Find work that was cut off", tech: "recover_interrupted", d: "<p>The first thing the monitor does: select file events still marked <code>processing</code>. Nothing can really be running yet, so each is marked <code>failed</code> (\"Interrupted by a restart; retrying.\") and passed to <code>retry</code>.</p>" },
        { t: "Is there a saved next step?", tech: "retry → has_pending_steps → graph.get_state", d: "<p>A new file event is created. The checkpoint for thread <code>invoice-42</code> has values and <code>next = (\"validate_business\",)</code>.</p>" },
        { branch: [
          { label: "Yes: a checkpoint has a next step", nodes: [
            { t: "Continue from that step", tech: "resume → graph.invoke(None, config)", d: "<p>LangGraph loads the saved state and runs <code>validate_business → report → index</code>. OCR, translation and parsing are not repeated: no extra model cost, no different translation.</p>" },
            { end: "Audit completes", sub: "file event: processed" } ] },
          { label: "No checkpoint, file still there", nodes: [
            { t: "Start the audit again", tech: "ingest (same invoice id)", d: "<p>The crash happened before the first save. <code>extract</code> is safe to repeat for the same invoice id.</p>" },
            { end: "Audit completes", sub: "file event: processed" } ] },
          { label: "File was removed", nodes: [
            { end: "Fails with a clear reason", kind: "fail", sub: "\"File is no longer in the incoming folder.\"" } ] }
        ] }
      ],
      after: "The step that was running at the moment of the crash has no checkpoint yet, so it runs again. That is why steps are written to be safe to repeat." },

    { title: "A new invoice, saved step by step",
      nodes: [
        { t: "A file appears in the incoming folder", tech: "InvoiceMonitor.scan_once · MCP Invoice-Watcher", d: "<p><code>Invoice-Watcher</code> returns only files that have not changed for a few seconds, so half-copied files wait.</p>" },
        { t: "Fingerprint the file", tech: "sha256_of · _handle", d: "<p>A SHA-256 checksum of the file's bytes.</p>" },
        { branch: [
          { label: "Seen before", nodes: [{ end: "Skipped", kind: "plain" }] },
          { label: "Same content, other name", nodes: [{ end: "duplicate event", kind: "warn", sub: "points to the first invoice" }] },
          { label: "Unsupported type", nodes: [{ end: "unsupported event", kind: "warn" }] },
          { label: "New", nodes: [{ t: "New invoice id, event: processing", tech: "file_events row" }] }
        ] },
        { t: "Run the audit on thread invoice-&lt;id&gt;", tech: "AuditWorkflow.ingest", d: "<p>Holds the invoice's lock and calls <code>graph.invoke(state, config)</code>.</p>" },
        { t: "A step runs, then a checkpoint is saved", tech: "LangGraph + PostgresCheckpointSaver", kind: "store", d: "<p>After each step, LangGraph stores the merged state and the next step in <code>langgraph.checkpoints</code>. Large values go to <code>checkpoint_blobs</code>, pending writes to <code>checkpoint_writes</code>.</p>" },
        { loop: "Repeat for each of the nine steps" },
        { branch: [
          { label: "All steps succeed", nodes: [{ end: "event: processed" }] },
          { label: "A step raises an error", nodes: [{ end: "event: failed", kind: "fail", sub: "short reason + Retry button" }] }
        ] }
      ] },

    { title: "How the dashboard shows live progress",
      nodes: [
        { t: "A step starts", tech: "AuditWorkflow._step", d: "<p>Every step is wrapped. When it starts, its name is written into the in-memory <code>_active</code> map for that invoice.</p>" },
        { t: "The dashboard asks for progress", tech: "GET /processing → monitor.activity()", d: "<p>For each recent file event, <code>workflow.progress(invoice_id)</code> is called.</p>" },
        { t: "Combine the running step with the checkpoint", tech: "build_progress", d: "<p>The running step's stage is <code>running</code>. Earlier stages are done, with notes from the checkpoint values, for example \"Text read with ocr\".</p>" },
        { end: "Stages: done · running · next · failed", sub: "names and statuses only, never invoice values" }
      ] },

    { title: "One MCP tool call",
      nodes: [
        { t: "A step needs a tool and asks by role", tech: "self.tools.run(\"Extractor Agent\", file_path=...)", d: "<p>The step names a role, not a function.</p>" },
        { t: "List the tools on the server", tech: "ToolBox.run → client.list_tools()", d: "<p>An MCP client connects over the in-memory transport.</p>" },
        { t: "Keep tools whose role matches", tech: "meta.agent == role" },
        { branch: [
          { label: "Exactly one match", nodes: [
            { t: "Call it with JSON", tech: "call_tool(\"Data-Harvester\", {...})", d: "<p>Traced as a <code>tool: Extractor Agent</code> span.</p>" },
            { branch: [
              { label: "Tool succeeds", nodes: [{ end: "JSON result returned" }] },
              { label: "Tool raises", nodes: [{ end: "Original exception re-raised", kind: "fail", sub: "e.g. ValueError for a path outside incoming/" }] }
            ] } ] },
          { label: "None or several", nodes: [{ end: "ToolError", kind: "fail", sub: "\"Expected one tool for ...\"" }] }
        ] }
      ] }
  ],

  /* 5. Key concepts */
  concepts: [
    { name: "Checkpoint", what: "A saved copy of the workflow's state plus the next step to run.", why: "An interrupted audit can continue instead of starting over.", how: "LangGraph writes one after every step of <code>AuditWorkflow</code>, through <code>PostgresCheckpointSaver</code>, into schema <code>langgraph</code>.", ex: "After <code>validate_data</code>, the checkpoint holds the data results and says next = <code>validate_business</code>." },
    { name: "Thread id", what: "The name a run's checkpoints are stored under.", why: "It is how a run is found again after a restart.", how: "<code>invoice-&lt;id&gt;</code> for the first audit, <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code> for re-validation n.", ex: "The second re-validation of invoice 42 runs on <code>invoice-42-run-2</code>, so the first audit's history stays intact." },
    { name: "Resume", what: "Calling the graph again on an existing thread with no new input.", why: "LangGraph then continues at the saved next step.", how: "<code>graph.invoke(None, config)</code> in <code>AuditWorkflow.resume</code>, chosen by <code>retry</code>.", ex: "Resuming invoice 42 runs only <code>validate_business</code>, <code>report</code> and <code>index</code>." },
    { name: "Idempotent step", what: "A step that gives the same result if it runs twice.", why: "Recovery repeats the step that was running when the crash happened.", how: "Re-ingest keeps the same invoice id, and <code>extract</code> is safe to repeat for it.", ex: "A crash during <code>extract</code>: on retry the file is read again under the same invoice id, without a second invoice." },
    { name: "SHA-256 checksum", what: "A fingerprint of a file's bytes.", why: "Detects the same invoice uploaded twice under different names.", how: "<code>sha256_of</code> in the monitor.", ex: "<code>INV_DE_004.pdf</code> copied as <code>copy.pdf</code> gets a <code>duplicate</code> event, not a second audit." },
    { name: "MCP (Model Context Protocol)", what: "An open protocol for publishing tools with a name, description and JSON schema, and for listing and calling them.", why: "One standard way for every agent, including Google ADK agents, to find and call its tools.", how: "One <code>MCPServer</code> inside <code>ToolBox</code>, 11 tools, selected by the <code>agent</code> role in each tool's <code>meta</code>.", ex: "The Reporting Agent's tool is <code>Insight-Reporter</code>." },
    { name: "Fail fast at start-up", what: "Checking every dependency before accepting work.", why: "\"PostgreSQL unreachable\" at start-up is clearer than an odd error at the first invoice.", how: "<code>_check(...)</code> calls in <code>build_services</code>, plus Compose health checks.", ex: "Missing checkpoint tables stop start-up with \"LangGraph checkpoint tables\" in the message." }
  ],
  confused: [
    { a: "Checkpointing", ad: "Saves <i>where a run is</i> so it can continue. Written after every step, kept in PostgreSQL, needed for correctness.",
      b: "Caching", bd: "Saves <i>an answer already computed</i> so it is not computed again. Kept in Redis, can be thrown away at any time.",
      rule: "Losing a cache costs time. Losing a checkpoint loses the ability to resume." },
    { a: "MCP", ad: "Agent → <b>tool</b>. How an agent discovers and calls a tool (list tools, call tool, JSON). Our server is in-process, with no port.",
      b: "A2A", bd: "Agent → <b>agent</b>. How agents built with different frameworks find each other (agent cards) and exchange tasks over HTTP.",
      rule: "MCP connects agents to tools. A2A connects agents to other agents. Our ADK agents are reached by A2A, then use MCP." },
    { a: "Resume", ad: "A checkpoint exists with a next step. Continue from there with <code>invoke(None, config)</code>.",
      b: "Re-ingest", bd: "No usable checkpoint. Start the audit again from the file, with the same invoice id.",
      rule: "<code>retry</code> chooses: pending steps → resume, otherwise re-ingest, otherwise fail clearly." }
  ],

  /* 6. Presentation */
  present: {
    intro: "Your slot is the first five minutes. You set up the audit that everyone else builds on.",
    prep: "Open the Intake page. Have one invoice ready to drop in. Optionally have a failed file ready to show the Retry button.",
    segs: [
      { time: "0:00–0:40", topic: "Opening", points: ["FA3 had the processing functions. FA4 made them one durable workflow.", "Two topics: surviving failure, and reaching tools."],
        say: "\"I'll show how our audit keeps going when something breaks, and how our agents find their tools. In FA3 we had the processing functions. In FA4 we turned them into a LangGraph workflow with nine steps, and made it durable.\"" },
      { time: "0:40–1:40", topic: "Checkpoints", points: ["Every invoice runs on its own thread: invoice plus its id.", "After every step, a checkpoint is written to PostgreSQL, schema langgraph.", "So the database always knows how far each audit got."],
        demo: "Drop an invoice on the Intake page.", expect: "Stages turning from next to running to done.",
        say: "\"Every invoice runs on its own thread. After each step, LangGraph writes a checkpoint to PostgreSQL, in a separate schema called langgraph. So the database always knows how far each audit got and what runs next.\"" },
      { time: "1:40–2:20", topic: "Live progress", points: ["Not a timer: each step announces when it starts.", "Finished stages are confirmed from the checkpoint."],
        expect: "A note such as \"No translation needed\" on an English invoice.",
        say: "\"This progress isn't a timer. Each step announces when it starts, and finished stages are confirmed from the checkpoint.\"" },
      { time: "2:20–3:30", topic: "Crash recovery", points: ["On restart, the monitor finds files still marked processing.", "Retry asks the checkpointer: is there a next step? Then resume from it.", "No checkpoint: re-ingest. File gone: fail with a clear reason."],
        demo: "If the lab allows: <code>docker compose restart agent</code> while a file is processing. Otherwise press Retry on a failed file.", expect: "The file finishes without repeating OCR or translation.",
        say: "\"Say the container dies during ERP validation. On restart, the monitor looks for files still marked processing, marks them failed and retries them. Retry asks the checkpointer whether there is a next step. There is, so we resume exactly there. We don't redo OCR or translation, so there's no extra model cost.\"" },
      { time: "3:30–4:30", topic: "MCP", points: ["The brief names a tool per agent. All 11 are on one MCP server inside the agent.", "A step asks for a role, MCP finds the tool, the call is JSON in and out.", "The ADK agents use the same tools."],
        demo: "Workflows page → System architecture → the MCP tool server node, or the agent route <code>/tools</code>.", expect: "11 tools, each with its agent role.",
        say: "\"We put all 11 tools on one MCP server inside the agent. A step never calls a function directly. It asks MCP which tool serves its role and calls it with JSON. The Google ADK agents use the same tools, which Kunal will show.\"" },
      { time: "4:30–5:00", topic: "Hand-over", points: ["Checkpoints make audits resumable, recovery is automatic, progress is real, MCP is the one way to tools."],
        say: "\"So: checkpoints make each audit resumable, the monitor recovers interrupted work by itself, progress comes from real state, and MCP gives every agent one standard way to its tools. Kunal now shows how two of those agents run on a different framework.\"" }
    ],
    tips: ["Say \"thread id\" and \"next step\" clearly. The crash story depends on both.", "If a live restart feels risky, use the Retry button. The same <code>retry</code> method runs.", "Don't explain what LangGraph is beyond one sentence."]
  },

  /* 7. Viva questions: [category, question, short answer, detail] */
  viva: [
    ["F", "What is a checkpoint?", "A saved copy of the workflow state plus the next step, written after every step.", "It lets a run stop at any step and continue later from the same place."],
    ["F", "What is MCP and why did you use it?", "An open protocol for publishing tools and calling them with JSON. It gives every agent one standard way to its tools.", "The brief names tools per agent. MCP makes them discoverable by name and role, and the Google ADK agents use the same interface. It also forces clean JSON boundaries."],
    ["I", "What is the thread id of an audit, and why are there two forms?", "<code>invoice-&lt;id&gt;</code> for the first audit, <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code> for each re-validation.", "Separate threads keep each run's history intact for the timeline. Reusing one thread would overwrite the first audit's state."],
    ["I", "Walk me through recovery after a crash in the middle of an audit.", "On restart, unfinished events are marked failed and retried. Retry resumes from the checkpoint if there is a next step.", "<code>recover_interrupted</code> selects events still <code>processing</code>. <code>retry</code> checks <code>has_pending_steps</code>. If true, <code>resume</code> calls <code>graph.invoke(None, config)</code>. Otherwise it re-ingests the file, or fails if the file is gone."],
    ["I", "How does resume know where to continue?", "The checkpoint stores the next step. Calling the graph with <code>None</code> makes LangGraph run from there.", "<code>graph.get_state(config).next</code> shows the pending step."],
    ["I", "Where exactly are checkpoints stored?", "In PostgreSQL, schema <code>langgraph</code>: tables <code>checkpoints</code>, <code>checkpoint_blobs</code> and <code>checkpoint_writes</code>.", "Written by <code>PostgresCheckpointSaver</code>, a subclass of LangGraph's official <code>PostgresSaver</code> with a 4-connection pool."],
    ["I", "How does an agent pick its tool?", "<code>ToolBox.run(role)</code> lists the tools and keeps the one whose <code>meta.agent</code> equals the role.", "Exactly one must match, otherwise a <code>ToolError</code> is raised."],
    ["I", "Name the 11 MCP tools.", "Invoice-Watcher, Data-Harvester, Lang-Bridge, DataCompletenessChecker, Business-Validation, Insight-Reporter, Vector-Indexer, Semantic-Retriever, Chunk-Ranker, Response-Synthesizer, RAG-Evaluator.", "The first seven serve the audit, the last four the RAG agents."],
    ["I", "How is live progress calculated? Is it an estimate?", "No estimate. A start marker on each step plus the checkpoint.", "<code>_step</code> records which step started. <code>build_progress</code> combines it with the checkpoint values. Only stage names and statuses are returned."],
    ["R", "Why store checkpoints in PostgreSQL rather than memory?", "Memory is lost exactly when we need the checkpoint: on a restart.", "PostgreSQL is already our durable system of record on a named volume, so checkpoints survive the container being recreated."],
    ["R", "Why use the official PostgresSaver instead of your own?", "Less custom code, plus a tested schema and serialisation.", "Our subclass only adds a pool with <code>search_path=langgraph</code> and renames tables from our earlier saver to <code>legacy_*</code> instead of failing."],
    ["R", "Why a separate langgraph schema?", "Checkpoints are internal workflow state, not audit data.", "The schema is owned by <code>agent_svc</code>. The dashboard role cannot read it, and the SQL guard forbids it in Ask AI queries."],
    ["R", "Why not take progress only from the checkpoint?", "A checkpoint is written after a step finishes, so during a long step it still shows the previous state.", "The start marker shows what is actually running."],
    ["L", "Could a step run twice? Is that a problem?", "Yes, the step running at the moment of the crash. Steps are written to tolerate it.", "Re-ingest keeps the same invoice id and <code>extract</code> is safe to repeat for it. Reports are written per run number."],
    ["L", "How do you avoid auditing the same file twice?", "A SHA-256 checksum, checked three ways.", "An in-memory set per scan, a stored path-plus-checksum check that survives restarts, and a content check that records a <code>duplicate</code> event for identical content under another name."],
    ["L", "What happens if a tool throws an exception?", "The original exception reaches the workflow, the step fails, and the file can be retried.", "MCP only returns an error flag and text, so a context variable keeps the real exception and <code>run</code> raises it again."],
    ["L", "Is the MCP server reachable from the network?", "No. It uses the in-memory transport inside the agent process and opens no port.", "<code>Data-Harvester</code> also refuses paths outside the incoming folder."],
    ["L", "What are the limitations?", "Live progress is per process, recovery without a checkpoint needs the file, and the monitor polls.", "The <code>_active</code> map is in memory, which suits our single agent container. Polling is simpler than file-system events and works on bind mounts."]
  ],

  /* 8. Quick revision */
  rev: {
    essentials: [
      "Nine steps in order, and the two start points (extract for new files, load_extracted for re-validation).",
      "Thread ids: <code>invoice-&lt;id&gt;</code> and <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code>.",
      "A checkpoint after every step, in schema <code>langgraph</code>.",
      "Resume = <code>graph.invoke(None, config)</code>.",
      "Crash: processing → failed → retry → resume, re-ingest, or fail.",
      "Progress = start marker + checkpoint. No timers.",
      "MCP: one server, 11 tools, chosen by role, JSON, no port."
    ],
    files: [
      ["workflow.py", "<code>ingest</code>, <code>resume</code>, <code>has_pending_steps</code>, <code>_build</code>, <code>retry</code>, <code>recover_interrupted</code>"],
      ["database.py", "<code>PostgresCheckpointSaver</code>"],
      ["mcp_tools.py", "<code>ToolBox.register</code>, <code>run</code>, <code>discover</code>"],
      ["timeline.py", "<code>build_progress</code>"],
      ["steps.py", "<code>listening</code>, <code>announce</code>"],
      ["main.py", "<code>build_services</code>, <code>/processing</code>, <code>/files/{id}/retry</code>"]
    ],
    walkTitle: "One workflow, start to finish: a crash during ERP validation",
    walk: [
      "Steps 1–5 finished, each wrote a checkpoint. Next = validate_business.",
      "The container stops and Compose restarts it.",
      "<code>recover_interrupted</code> finds the event still marked processing, marks it failed, calls <code>retry</code>.",
      "<code>has_pending_steps</code> is true, so <code>resume</code> runs validate_business → report → index.",
      "The event becomes processed. OCR and translation were not repeated."
    ],
    questions: ["Walk through a crash mid-audit.", "Why PostgreSQL and not memory?", "What are the two thread id forms?", "How does an agent pick its tool?", "Could a step run twice?"],
    demo: ["Intake page open, invoice ready to drop", "A failed file ready for the Retry button (backup for the restart demo)", "Workflows page → System architecture, or <code>/tools</code>, ready", "Hand-over sentence to Kunal practised"],
    mistakes: ["Saying FA3 already had checkpoints. It did not: the graph and checkpoints are FA4.", "Calling the progress bar an estimate.", "Saying MCP runs on a network port.", "Mixing up MCP (agent → tool) and A2A (agent → agent)."],
    numbers: ["9 graph steps, 6 progress stages", "11 MCP tools", "3 checkpoint tables in schema <code>langgraph</code>", "Checkpoint pool size 4"]
  }
});
