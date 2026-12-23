window.FA4.members.push({
  id: "rishabh",
  name: "Rishabh Baloni",
  theme: "Durable execution and tools",
  topics: ["PostgreSQL checkpointing", "Resume and crash recovery", "Live progress", "MCP tool layer"],
  readMins: 28,
  fileCount: 8,

  intro: `
<p>You explain <b>how an audit survives failure</b> and <b>how agents reach their tools</b>. The audit is a LangGraph graph with nine steps. FA4 saves its state to PostgreSQL after every step. If the agent container dies halfway, the next start finds the unfinished file and continues from the last completed step. You also own live progress: the dashboard shows which step is running by reading the same checkpoints.</p>
<p>The second half is MCP. Every agent tool (11 in total) is published on one in-process MCP server. The workflow never calls a tool function directly. It asks the server which tool serves a role, then calls it.</p>
<div class="note">Skip LangGraph basics and Docker. Your examiners want to hear <i>how our checkpoints and tool calls work</i>, not what a graph is.</div>`,
  status: [
    ["Audit graph <code>AuditWorkflow</code> with nine nodes", "FA4", "FA3 had only the helper functions (translation, rules, report writer)"],
    ["PostgreSQL checkpointer, resume, <code>recover_interrupted</code>", "FA4", ""],
    ["Folder monitor with checksums and duplicate skipping", "FA4", ""],
    ["Live progress (<code>timeline.py</code>, <code>steps.py</code>)", "FA4", ""],
    ["MCP server with the 11 tools (<code>mcp_tools.py</code>)", "FA4", ""],
    ["ERP service <code>erp.py</code> and <code>config/rules.yaml</code>", "FA3", "unchanged, mention only as context"]
  ],
  goals: [
    "Say what the thread id of an audit is and why there are two kinds.",
    "Explain step by step what happens when the container crashes during an audit.",
    "Explain how the dashboard knows which step is running without guessing.",
    "Explain how a tool call travels through MCP, and why we bothered.",
    "Name the 11 MCP tools and which agent role each serves."
  ],

  files: [
    { path: "backend/workflow.py (part 1: AuditWorkflow)", essential: true,
      what: "The LangGraph audit graph and every method that reads or writes its checkpoints.",
      focus: "<code>AuditState</code>, <code>_build</code>, <code>ingest</code>, <code>resume</code>, <code>revalidate</code>, <code>has_pending_steps</code>, <code>run_state</code>, <code>_config</code>",
      lines: "652–670 (state), 772–815 (entry points), 857–888 (thread config and graph)" },
    { path: "backend/database.py", essential: true,
      what: "Defines <code>PostgresCheckpointSaver</code>, our wrapper around LangGraph's official Postgres checkpointer.",
      focus: "<code>PostgresCheckpointSaver.__init__</code>, <code>setup</code>, <code>CHECKPOINT_TABLES</code>",
      lines: "930–953 only (the rest of the file is the audit repository)" },
    { path: "backend/workflow.py (part 2: InvoiceMonitor)", essential: true,
      what: "Watches the incoming folder, records every file, and recovers interrupted audits on start-up.",
      focus: "<code>_run</code>, <code>scan_once</code>, <code>_handle</code>, <code>_process</code>, <code>retry</code>, <code>recover_interrupted</code>",
      lines: "1124–1170, 1195–1248, 1267–1299" },
    { path: "backend/mcp_tools.py", essential: true,
      what: "One in-process MCP server that holds every agent's tools, and the client code that discovers and calls them.",
      focus: "<code>ToolBox.register</code>, <code>discover</code>, <code>run</code>, <code>_run</code>",
      lines: "1–111 (whole file, short)" },
    { path: "backend/workflow.py (part 3: tool registration)", essential: true,
      what: "Where the audit tools are registered on the MCP server.",
      focus: "<code>_register_tools</code>, <code>_data_harvester</code>",
      lines: "700–720" },
    { path: "backend/timeline.py", essential: true,
      what: "Turns a checkpoint into the stage-by-stage progress the dashboard draws.",
      focus: "<code>STAGES</code>, <code>STEPS</code>, <code>build_progress</code> (and <code>AuditWorkflow.progress</code> in workflow.py 821–856)",
      lines: "19–25, 145–182; <code>build_timeline</code> 102–143 is optional" },
    { path: "backend/steps.py", essential: true,
      what: "A tiny announcer that lets the question graphs report each step to a live listener.",
      focus: "<code>listening</code>, <code>announce</code>, <code>_tell</code>",
      lines: "1–42 (whole file)" },
    { path: "backend/main.py", essential: true,
      what: "The agent API: wires the checkpointer, MCP server and monitor together, and exposes progress and retry routes.",
      focus: "<code>build_services</code>; routes <code>/tools</code>, <code>/processing</code>, <code>/invoices/{id}/progress</code>, <code>/files/{id}/retry</code>, <code>/query/stream</code>",
      lines: "171–215, 389–431, 776–815" },
    { path: "backend/db/01_roles_and_schemas.sh", essential: false,
      what: "Creates the database roles and the <code>langgraph</code> schema where checkpoints live.",
      focus: "<code>CREATE SCHEMA langgraph AUTHORIZATION agent_svc</code>",
      lines: "27–36" },
    { path: "frontend/live.py", essential: false,
      what: "Draws the live progress that the agent reports, on Intake, Review and Ask AI.",
      focus: "Only the module docstring: no timers or estimates, only what the agent reported",
      lines: "1–5" }
  ],

  details: [
    { path: "backend/workflow.py: AuditWorkflow",
      why: "An audit has nine steps, and some of them call slow external services (OCR, a language model, the ERP). If step 7 fails, we do not want to redo steps 1–6. A LangGraph graph with a checkpointer gives us that.",
      inside: "<code>_build</code> adds nine nodes and connects them. A conditional start edge picks the path: a new file goes <code>extract → translate → parse</code>, while a re-validation starts at <code>load_extracted</code> using the stored text. Both then run <code>apply_corrections → validate_data → validate_business → report → index</code>. The graph is compiled with our checkpointer, so LangGraph saves the state after every node.",
      input: "An <code>AuditState</code> dict: invoice id, file path, checksum, mode (<code>ingest</code> or <code>revalidate</code>).",
      process: "Each node returns only the keys it adds (extraction, language, data_result, ...). LangGraph merges them into the state and writes a checkpoint.",
      output: "The final state, plus rows in the audit schema and the JSON/HTML report.",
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
      codeNote: "The thread id is the key of everything: <code>invoice-&lt;id&gt;</code> for the first audit, <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code> for each re-validation.",
      fns: [
        ["_config(thread_id)", "builds <code>{\"configurable\": {\"thread_id\": ...}}</code>, the only thing LangGraph needs to find a run's checkpoints."],
        ["resume", "calls <code>graph.invoke(None, config)</code>. With no new input, LangGraph continues from the saved state."],
        ["has_pending_steps", "true if a checkpoint exists and <code>snapshot.next</code> still lists a node to run."],
        ["revalidate", "uses a new thread per run number, so every re-validation keeps its own history."],
        ["run_state", "reads what the checkpointer kept for one run, used by the execution timeline."],
        ["_lock_for", "one lock per invoice, so two runs of the same invoice never overlap."]
      ],
      next: "The checkpointer passed into <code>_build</code> is the <code>PostgresCheckpointSaver</code> from database.py.",
      adv: "Why a separate thread per re-validation? If re-validation reused <code>invoice-&lt;id&gt;</code>, it would overwrite the first audit's history, and the timeline could no longer show what each run did. <code>run_state</code> also checks that the stored <code>run_number</code> matches, so it never shows another run's values." },

    { path: "backend/database.py: PostgresCheckpointSaver",
      why: "The checkpoints must survive a container restart, so they go into PostgreSQL, our system of record, rather than memory.",
      inside: "It extends LangGraph's official <code>PostgresSaver</code> (package <code>langgraph-checkpoint-postgres</code>). It opens a small connection pool whose connections use <code>search_path=langgraph</code>, so all checkpoint tables live in their own schema, apart from the audit tables. <code>setup()</code> creates the tables. If it finds tables from our earlier hand-written saver (they have a <code>checkpoint_type</code> column), it first renames them to <code>legacy_*</code> instead of failing.",
      input: "The database URL from settings.",
      process: "Pooled connections with autocommit, <code>prepare_threshold=0</code> and dict rows (what the official saver expects).",
      output: "The tables <code>checkpoints</code>, <code>checkpoint_blobs</code> and <code>checkpoint_writes</code> in schema <code>langgraph</code>.",
      code: `
class PostgresCheckpointSaver(PostgresSaver):
    def __init__(self, url, *, pool_size=4):
        self._pool = ConnectionPool(..., kwargs={..., "options": "-c search_path=langgraph",
                                                 "autocommit": True, "prepare_threshold": 0, "row_factory": dict_row})
        super().__init__(self._pool)`,
      fns: [
        ["setup", "renames legacy tables if present, then calls the official <code>setup()</code>. main.py runs it at start-up inside a <code>_check</code>, so a missing database gives a clear error."],
        ["close", "closes the pool on shutdown."]
      ],
      next: "main.py creates one saver in <code>build_services</code> and hands it to <code>AuditWorkflow</code>.",
      adv: "Why the official saver instead of our own? An early FA4 version had a hand-written saver. Switching to the maintained package removed custom serialisation code and gave us the tested schema. The <code>legacy_</code> rename keeps old data instead of dropping it." },

    { path: "backend/workflow.py: InvoiceMonitor",
      why: "Invoices arrive as files. Something has to notice them, skip ones already seen, start the audit, and pick up anything a crash left unfinished.",
      inside: "A background thread polls the folder every few seconds. When the thread starts, it first calls <code>recover_interrupted()</code>. Each scan lists the waiting files through the MCP tool <code>Invoice-Watcher</code> (only files unchanged for a few seconds, so half-copied files are skipped). For each file it computes a SHA-256 checksum. Files already recorded, unsupported types and duplicate content are logged as file events and skipped. A new file gets a new invoice id and a <code>processing</code> event, and the audit starts.",
      input: "Files in <code>incoming/</code>.",
      process: "Checksum, duplicate check, <code>file_events</code> row, <code>workflow.ingest</code>, then the event is marked <code>processed</code> or <code>failed</code>.",
      output: "One <code>audit.file_events</code> row per file, with its final status.",
      code: `
def recover_interrupted(self):
    for row in self._repository.query(
            "SELECT id FROM audit.file_events WHERE status = 'processing' ORDER BY id"):
        self._repository.finish_file_event(row["id"], status="failed",
                                           error="Interrupted by a restart; retrying.")
        self.retry(row["id"])

def retry(self, event_id):
    ...
    if self._workflow.has_pending_steps(invoice_id):
        self._process(new_event, lambda: self._workflow.resume(invoice_id))   # continue
    elif path.exists():
        self._process(new_event, lambda: self._workflow.ingest(...))         # start again
    else:
        ... status="failed", error="File is no longer in the incoming folder."`,
      fns: [
        ["recover_interrupted", "any event still marked <code>processing</code> at start-up must have been cut off, so it is marked failed and retried."],
        ["retry", "resume from the checkpoint if there is one. Otherwise re-ingest (extract is idempotent per invoice id), or fail clearly if the file is gone. Also used by the dashboard's Retry button."],
        ["_handle", "checksum, duplicate and unsupported checks, then a new invoice id and the audit."],
        ["activity", "files in progress with their stage progress, recently finished files, and files waiting. Served at <code>/processing</code>."]
      ],
      next: "Calls <code>AuditWorkflow.ingest</code> or <code>resume</code>. Its file list comes through MCP (mcp_tools.py)." },

    { path: "backend/mcp_tools.py",
      why: "The brief names specific tools per agent (Invoice-Watcher, Data-Harvester, ...). MCP is a standard way to publish tools so any agent can discover and call them by name, with JSON in and out.",
      inside: "<code>ToolBox</code> owns one <code>MCPServer</code> named <code>invoice-auditor</code>. <code>register</code> adds a Python function as a tool, using its docstring as the description and storing the agent role in <code>meta</code>. <code>run(agent, **args)</code> opens an MCP client on the in-memory transport, lists the tools, picks the one whose role matches, calls it, and returns the structured JSON result.",
      input: "An agent role, for example <code>\"Extractor Agent\"</code>, and keyword arguments.",
      process: "<code>tools/list</code>, then filter by role (exactly one must match), then <code>tools/call</code>, with each call traced as a <code>tool:</code> span.",
      output: "The tool's JSON result, or the tool's original exception re-raised.",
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
      fns: [
        ["register(name, agent, fn)", "publishes a function as a tool. <code>structured_output=True</code> makes registration fail if the return type cannot be sent as JSON."],
        ["discover", "lists every tool as a client sees it. Served at <code>GET /tools</code>."],
        ["run", "discovers by role and calls. A context variable keeps the real exception, because MCP itself only reports \"the tool failed\"."],
        ["_run", "runs the async client from synchronous code, in a worker thread if an event loop is already running."]
      ],
      next: "AuditWorkflow, InvoiceMonitor and RagPipeline register their tools here. Kunal's ADK agents call <code>toolbox.run</code> too.",
      adv: "No network port: the server uses MCP's in-memory transport, so the tools cannot be called from outside the process. Arguments are still real JSON, so the boundary is honest: a tool cannot receive a Python object by accident." },

    { path: "backend/workflow.py: tool registration",
      why: "This is where the six audit tools become MCP tools.",
      inside: "<code>_register_tools</code> registers <code>Data-Harvester</code> (Extractor Agent), <code>Lang-Bridge</code> (Translation Agent), <code>DataCompletenessChecker</code> (Invoice Data Validation Agent), <code>Business-Validation</code> (Business Validation Agent), <code>Insight-Reporter</code> (Reporting Agent) and <code>Vector-Indexer</code> (Indexing Agent). The nodes then call, for example, <code>self.tools.run(\"Extractor Agent\", file_path=...)</code>.",
      input: "Bound methods of the workflow.",
      process: "Each tool converts JSON arguments into our models and back.",
      output: "Registered tools.",
      fns: [
        ["_data_harvester", "refuses any path outside the incoming folder before reading a file (a small safety check)."],
        ["self._delegate", "the Translation and Reporting nodes go through A2A instead (Kunal's part). Everything else calls <code>tools.run</code> directly."]
      ],
      next: "The other five tools: <code>Invoice-Watcher</code> (monitor) and the four RAG tools in rag.py, which makes 11 in total." },

    { path: "backend/timeline.py",
      why: "The dashboard shows each stage as done, running, next or failed. That must come from recorded facts, not from a timer.",
      inside: "<code>STAGES</code> lists six stages (Extraction, Translation, Data validation, ERP validation, Reporting, Indexing). <code>STEPS</code> maps each graph node to its stage, separately for <code>ingest</code> and <code>revalidate</code>. <code>build_progress</code> gets the checkpoint's next node and values, plus which node is executing right now, and works out each stage's status.",
      input: "Mode, <code>snapshot.next</code>, <code>snapshot.values</code>, the active run, and whether a task failed.",
      process: "Nodes run one after another, so a started node proves all earlier ones finished. While a run executes, the live step counts. Otherwise the checkpoint decides.",
      output: "<code>{stages: [...], completed_stages, total_stages}</code>",
      fns: [
        ["build_progress", "live progress (no durations)."],
        ["AuditWorkflow.progress / _executing / _step", "<code>_step</code> wraps every node to note \"this node started\". <code>progress</code> combines that with <code>graph.get_state</code>."],
        ["build_timeline", "after a run: combines the stored report and checkpoint with the Langfuse trace for timings (optional reading)."]
      ],
      next: "main.py serves it at <code>/invoices/{id}/progress</code> and inside <code>/processing</code>. The dashboard (live.py) draws it.",
      adv: "Why not just use the checkpoint? A checkpoint is written <i>after</i> a node finishes, so during a long node it still says the previous state. The in-memory <code>_active</code> map, updated when a node starts, fills that gap. Only names and statuses leave <code>progress</code>, never invoice values." },

    { path: "backend/steps.py",
      why: "Questions in Ask AI can take several seconds (retrieve, generate, evaluate, maybe retry). The user should see each step as it happens.",
      inside: "A context variable holds an optional listener. Nodes of the question and RAG graphs call <code>announce(\"retrieve\", attempt=2)</code>. If someone is listening, the event is passed on; otherwise nothing happens.",
      input: "Step names, attempt numbers, route, triad scores.",
      process: "<code>_tell</code> calls the current listener, if one is set.",
      output: "Events such as <code>{\"event\": \"step\", \"step\": \"generate\", \"attempt\": 1}</code>.",
      fns: [
        ["listening(listener)", "a context manager that sets the listener for the duration of a question."],
        ["announce / announce_route / announce_attempt", "the three event types."]
      ],
      next: "<code>/query/stream</code> in main.py listens and streams one JSON line per event to the dashboard.",
      adv: "It never announces the question, prompts, retrieved text or a draft answer, because an answer that fails the quality gate must stay hidden." },

    { path: "backend/main.py",
      why: "Everything is assembled here at start-up, and the dashboard talks to these routes.",
      inside: "<code>build_services</code> checks each dependency in turn (rules, prompts, folders, PostgreSQL, audit schema, checkpoint tables, Redis, ERP, Qdrant, ADK agents) and stops with a clear message if one is missing. It creates one <code>ToolBox</code> and gives the same instance to the workflow, the monitor and the RAG pipeline.",
      input: "Settings from <code>.env</code>.",
      process: "Builds services, then starts the FastAPI routes.",
      output: "The <code>Services</code> object and the HTTP API.",
      fns: [
        ["build_services", "<code>_check(\"LangGraph checkpoint tables\", checkpointer.setup)</code> runs at line 185."],
        ["GET /tools", "the MCP tools as discovered."],
        ["GET /processing, GET /invoices/{id}/progress", "live progress (read-only)."],
        ["POST /files/{id}/retry", "calls <code>monitor.retry</code>: 404 if unknown, 409 if the file is not failed."],
        ["POST /query/stream", "answers a question in its own thread inside <code>listening(events.put)</code> and streams the events as JSON lines."]
      ],
      next: "The Streamlit dashboard calls these routes (frontend/data.py)." }
  ],

  flows: [
    { title: "1. A new invoice, saved step by step",
      chart: [
        { label: "Find the file", steps: ["incoming/INV_DE_004.pdf", "Invoice-Watcher (MCP)", "SHA-256 checksum", "new invoice_id", "db:file_event: processing"] },
        { label: "Run the audit on thread invoice-&lt;id&gt;", steps: ["extract", "translate", "parse", "apply_corrections", "validate_data", "validate_business", "report", "index"],
          note: "After every step LangGraph saves a checkpoint to PostgreSQL, schema <code>langgraph</code>." },
        { label: "Close", steps: ["db:file_event: processed"], note: "Or <code>failed</code>, with a Retry button on the dashboard." }
      ],
      steps: [
        { t: "The monitor finds the file", who: "InvoiceMonitor.scan_once", d: "The <code>Invoice-Monitor Agent</code> role is served by the MCP tool <code>Invoice-Watcher</code>, which returns files that have not changed for a few seconds. The scan skips any it has already seen in this process." },
        { t: "Checksum and duplicate check", who: "_handle", d: "SHA-256 of the content. If this path and checksum are already recorded, skip it. If the same content was audited under another name, record a <code>duplicate</code> event pointing to that invoice. Unsupported types get an <code>unsupported</code> event." },
        { t: "Start the run with a thread id", who: "AuditWorkflow.ingest", d: "Creates the start state and calls <code>graph.invoke(state, {\"configurable\": {\"thread_id\": \"invoice-&lt;id&gt;\"}})</code>, holding the invoice's lock." },
        { t: "Each node runs and a checkpoint is written", who: "LangGraph + PostgresCheckpointSaver", d: "After each node, LangGraph stores the merged state and which node comes next in <code>langgraph.checkpoints</code> (large values go to <code>checkpoint_blobs</code>, pending writes to <code>checkpoint_writes</code>)." },
        { t: "The event is closed", who: "_process", d: "On success the file event becomes <code>processed</code>. On any exception it becomes <code>failed</code> with a short, safe message, and the dashboard shows a Retry button." }
      ] },
    { title: "2. The container crashes during validate_business",
      intro: "This is the question you are most likely to get. Walk through it calmly.",
      steps: [
        { t: "Before the crash", d: "<code>extract</code>, <code>translate</code>, <code>parse</code>, <code>apply_corrections</code> and <code>validate_data</code> finished, and each wrote a checkpoint. The last checkpoint says next = <code>validate_business</code>. The file event still says <code>processing</code>." },
        { t: "The container restarts", who: "Compose restart: on-failure", d: "<code>build_services</code> runs again, <code>checkpointer.setup()</code> finds the existing tables, and the monitor thread starts." },
        { t: "Find unfinished work", who: "recover_interrupted", d: "The first thing the monitor's thread does: select events still marked <code>processing</code>. None of them can really be running, so each is marked <code>failed</code> (\"Interrupted by a restart; retrying.\") and passed to <code>retry</code>." },
        { t: "Decide: resume or start again", who: "retry → has_pending_steps", d: "A new file event is created. <code>graph.get_state</code> for <code>invoice-&lt;id&gt;</code> has values and <code>next = (\"validate_business\",)</code>, so there are pending steps." },
        { t: "Resume", who: "AuditWorkflow.resume", d: "<code>graph.invoke(None, config)</code>. LangGraph loads the saved state and runs <code>validate_business → report → index</code>. OCR, translation and parsing are <b>not</b> repeated, so no extra model cost and no different translation." },
        { t: "Fallbacks", d: "No checkpoint (crash before the first save): re-ingest the file. <code>extract</code> is safe to repeat for the same invoice id. File deleted meanwhile: the event is marked failed with \"File is no longer in the incoming folder.\"" }
      ] },
    { title: "3. Live progress on the dashboard",
      steps: [
        { t: "A node starts", who: "AuditWorkflow._step", d: "Every node is wrapped. When it starts, it writes its name into <code>_active[invoice_id][\"step\"]</code>." },
        { t: "Dashboard polls", who: "GET /processing", d: "<code>monitor.activity()</code> lists recent file events and calls <code>workflow.progress(invoice_id)</code> for each." },
        { t: "Combine live step and checkpoint", who: "build_progress", d: "The running step marks its stage <code>running</code>. Earlier stages are done. Their success or skip note comes from the checkpoint values, for example \"Text read with ocr\" or \"No translation needed\"." },
        { t: "Questions stream instead", who: "POST /query/stream + steps.py", d: "For Ask AI the agent pushes events (route, retrieve, generate, evaluate with scores, rewrite) line by line while the question is answered." }
      ] },
    { title: "4. One MCP tool call",
      steps: [
        { t: "A node needs a tool", who: "_extract", d: "<code>self.tools.run(\"Extractor Agent\", file_path=...)</code>, asked for by role, not by function." },
        { t: "Discover", who: "ToolBox.run", d: "An MCP client connects to the in-process server and calls <code>list_tools</code>. Exactly one tool must carry <code>meta.agent == \"Extractor Agent\"</code>: <code>Data-Harvester</code>." },
        { t: "Call", d: "<code>call_tool(\"Data-Harvester\", {\"file_path\": ...})</code>. The result comes back as structured JSON. Each call is a <code>tool: Extractor Agent</code> span in Langfuse." },
        { t: "Errors", d: "If the tool raises, MCP only says \"error\". Our context variable keeps the original exception, so the workflow sees the real error type (for example a <code>ValueError</code> for a path outside <code>incoming/</code>)." }
      ] }
  ],

  concepts: [
    { name: "Checkpoint", what: "A saved copy of the graph's state plus \"which node runs next\", written after each step.", why: "So a failed or interrupted audit can continue instead of starting over.", how: "LangGraph writes it through <code>PostgresCheckpointSaver</code> into schema <code>langgraph</code> after every node of <code>AuditWorkflow</code>." },
    { name: "Thread id", what: "The name a run's checkpoints are stored under.", why: "It is how we find a run again after a restart.", how: "<code>invoice-&lt;id&gt;</code> for the first audit, <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code> for re-validation number n." },
    { name: "Resume", what: "Calling the graph with no new input on an existing thread.", why: "It continues at the saved next node.", how: "<code>graph.invoke(None, config)</code> in <code>AuditWorkflow.resume</code>, chosen by <code>retry</code> when <code>has_pending_steps</code> is true." },
    { name: "Idempotent step", what: "A step that gives the same result if repeated.", why: "Recovery may repeat a step that ran just before a crash.", how: "Re-ingest reuses the same invoice id, and <code>extract</code> is written to be safe to repeat for that id (comment in <code>retry</code>)." },
    { name: "SHA-256 checksum", what: "A fingerprint of a file's bytes.", why: "It detects the same invoice uploaded twice under different names.", how: "<code>sha256_of</code> in the monitor. A match gives a <code>duplicate</code> event instead of a second audit." },
    { name: "MCP (Model Context Protocol)", what: "An open protocol for publishing tools with a name, description and JSON schema, and for listing and calling them.", why: "The brief asks for named tools per agent. MCP makes them discoverable and gives every agent, including Google ADK ones, the same way to call them.", how: "One <code>MCPServer</code> in <code>ToolBox</code> with 11 tools, an in-memory transport (no port), and selection by the <code>agent</code> role in the tool's <code>meta</code>." },
    { name: "Fail fast at start-up", what: "Checking each dependency before accepting work.", why: "A clear \"PostgreSQL unreachable\" is better than a confusing error at the first invoice.", how: "<code>_check(...)</code> calls in <code>build_services</code>, together with Compose health checks." }
  ],

  script: {
    intro: "About five minutes. Have one invoice ready to drop in, and the Intake page open.",
    steps: [
      { time: "0:00", say: "\"I'll show how our audit keeps going when something breaks, and how our agents find their tools. In FA3 we had the processing functions. In FA4 we turned them into a LangGraph workflow with nine steps, and made it durable.\"" },
      { time: "0:40", say: "\"Every invoice runs on its own thread, named <i>invoice</i> plus its id. After each step, LangGraph writes a checkpoint to PostgreSQL, in a separate schema called langgraph. So the database always knows how far each audit got and what runs next.\"",
        demo: "Drop an invoice on the Intake page. Point at the stages turning from next to running to done." },
      { time: "1:40", say: "\"This progress isn't a timer. Each step announces when it starts, and finished stages are confirmed from the checkpoint. That's why it can say, for example, that translation was skipped because the invoice was already English.\"" },
      { time: "2:20", say: "\"Now the important part: a crash. Say the container dies during ERP validation. On restart, the monitor first looks for files still marked processing. It marks them failed and retries them. Retry asks the checkpointer: is there a next step? Yes, ERP validation. So we resume from exactly there. We don't redo OCR or translation, so there's no extra model cost. If there's no checkpoint, we re-ingest. If the file is gone, it fails with a clear reason.\"",
        demo: "Optional, if the lab allows: <code>docker compose restart agent</code> while a file is processing, then show it finishing. Otherwise show a failed file and press Retry." },
      { time: "3:30", say: "\"Second topic: MCP. The brief names a tool for each agent: Invoice-Watcher, Data-Harvester, Lang-Bridge and so on. We put all 11 on one MCP server inside the agent. A node never calls a function directly. It asks MCP which tool serves its role and calls it with JSON. The same tools are used by our Google ADK agents, which Kunal will show.\"",
        demo: "Workflows page → System architecture → the <i>MCP tool server</i> node, or open the agent API route <code>/tools</code> to show the 11 tools with their roles." },
      { time: "4:30", say: "\"To sum up: checkpoints make each audit resumable, the monitor recovers interrupted work by itself, progress comes from real state, and MCP gives every agent one standard way to reach its tools. Next, Kunal shows how two of those agents run on a different framework.\"" }
    ],
    tips: ["Say \"thread id\" and \"next node\" clearly. They are the two ideas the crash story hangs on.", "If the live restart demo is risky, describe it with the Retry button instead. The same <code>retry</code> method runs.", "Don't explain what LangGraph is. One sentence (\"a graph of steps with shared state\") is enough."]
  },

  viva: [
    ["Why save checkpoints in PostgreSQL rather than memory?", "Memory is lost when the container restarts, which is exactly when we need the checkpoint. PostgreSQL is already our durable system of record (named volume), so checkpoints survive container recreation."],
    ["What is the thread id of an audit, and why are there two forms?", "<code>invoice-&lt;id&gt;</code> for the first audit and <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code> for each re-validation. Separate threads keep each run's history intact for the timeline. Reusing one thread would overwrite the first audit's state."],
    ["Walk me through recovery after a crash in the middle of an audit.", "On restart the monitor's thread calls <code>recover_interrupted</code>: every file event still <code>processing</code> is marked failed and retried. <code>retry</code> checks <code>has_pending_steps</code> (the checkpoint has values and a next node). If so, <code>resume</code> calls <code>graph.invoke(None, config)</code> and continues at that node. Otherwise it re-ingests the file, or fails if the file is gone."],
    ["How does resume know where to continue?", "The checkpoint stores the state and the next node(s). <code>graph.get_state(config).next</code> shows it, and invoking with <code>None</code> makes LangGraph run from there."],
    ["Could a step run twice? Is that a problem?", "Yes, a step that was executing when the crash happened has no checkpoint yet, so it runs again. Steps are designed to tolerate that: re-ingest keeps the same invoice id, and extract is idempotent for that id. Reports are rewritten per run number."],
    ["Why use the official PostgresSaver instead of your own?", "Less custom code to get wrong, and a tested schema and serialisation. Our subclass only adds a pool with <code>search_path=langgraph</code> and renames tables from our earlier saver to <code>legacy_*</code> instead of failing."],
    ["Why a separate langgraph schema?", "Checkpoints are internal workflow state, not audit data. A separate schema owned by <code>agent_svc</code> keeps them apart. The dashboard role has no access to it, and the SQL guard forbids it in Ask AI queries."],
    ["How do you avoid auditing the same file twice?", "Three layers. An in-memory set of (path, mtime, size) per scan. A stored check on path plus checksum (<code>file_event_seen</code>), which survives restarts. And a content check (<code>invoice_id_for_checksum</code>) that records a <code>duplicate</code> event for identical content under another name."],
    ["How do you avoid reading a file that is still being copied?", "<code>Invoice-Watcher</code> only returns files whose modification time is at least a few seconds old (<code>SETTLE_SECONDS</code>), and ignores temporary prefixes and suffixes."],
    ["What stops two runs of the same invoice from clashing?", "<code>_lock_for(invoice_id)</code> gives each invoice its own lock. ingest, resume and revalidate all hold it."],
    ["How is live progress calculated? Is it an estimate?", "No estimates. A wrapper on each node records which node started. Completed stages and their notes come from the checkpoint. <code>build_progress</code> combines both. Only stage names and statuses are returned, never invoice values."],
    ["Why not take progress only from the checkpoint?", "A checkpoint is written after a node finishes, so during a long step it still shows the previous state. The start marker shows what is actually running."],
    ["What is MCP and why did you use it?", "An open protocol for publishing tools (name, description, JSON schema) and calling them. The brief names tools per agent. MCP makes them discoverable, gives every agent, including Google ADK agents, one interface, and forces clean JSON boundaries."],
    ["How does an agent pick its tool?", "<code>ToolBox.run(role)</code> lists the tools and filters on <code>meta.agent == role</code>. Exactly one must match, otherwise a <code>ToolError</code> is raised."],
    ["Is the MCP server reachable from the network? Isn't that a risk?", "No. It uses MCP's in-memory transport inside the agent process and opens no port. <code>Data-Harvester</code> also refuses paths outside the incoming folder."],
    ["What happens if a tool throws an exception?", "MCP returns only an error flag and text. We save the original exception in a context variable and re-raise it, so the workflow handles the real error type. The node fails, the file event becomes <code>failed</code>, and it can be retried."],
    ["Name the 11 MCP tools.", "Invoice-Watcher, Data-Harvester, Lang-Bridge, DataCompletenessChecker, Business-Validation, Insight-Reporter, Vector-Indexer (audit side), plus Semantic-Retriever, Chunk-Ranker, Response-Synthesizer and RAG-Evaluator (RAG side)."],
    ["What happens at start-up if PostgreSQL is down?", "<code>build_services</code> runs <code>_check(\"PostgreSQL\", ...)</code> and stops with a clear message. Compose health checks also delay the agent until Postgres is healthy."],
    ["Limitations?", "Progress polling is per process (the <code>_active</code> map is in memory), which is fine for our single agent container. Recovery depends on the incoming file still existing when there is no checkpoint. The monitor polls instead of using file-system events, which is simpler and works on bind mounts."]
  ],

  revision: [
    "The nine nodes in order, and the two start paths (ingest → extract, revalidate → load_extracted).",
    "Thread ids: <code>invoice-&lt;id&gt;</code> and <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code>.",
    "A checkpoint is written after every node, into schema <code>langgraph</code> (checkpoints, checkpoint_blobs, checkpoint_writes).",
    "<code>resume</code> = <code>graph.invoke(None, config)</code>. <code>has_pending_steps</code> = values and next.",
    "Crash story: processing → failed → retry → resume, or re-ingest, or fail if the file is gone.",
    "Duplicates: SHA-256 checksum, <code>duplicate</code> file event.",
    "Progress = node start marker + checkpoint, no timers.",
    "MCP: one server, 11 tools, chosen by agent role, in-memory transport, JSON in and out.",
    "<code>/tools</code>, <code>/processing</code>, <code>/invoices/{id}/progress</code>, <code>/files/{id}/retry</code>, <code>/query/stream</code>.",
    "FA3 vs FA4: the graph, checkpoints, monitor, progress and MCP are all FA4."
  ],
  numbers: "<ul><li>9 graph nodes, 6 progress stages</li><li>11 MCP tools</li><li>3 checkpoint tables in schema <code>langgraph</code></li><li>Checkpoint pool size 4</li></ul>"
});
