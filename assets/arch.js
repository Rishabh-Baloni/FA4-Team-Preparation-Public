/* Home page architecture: a simple overview, the deployed containers (both HTML) and a technical view (inline SVG).
   Clicking any component opens an explanation panel: what it does, why, where in the code, and who presents it.
   Colours come from CSS variables, so both views follow the light and dark theme. Presenters: r Rishabh, k Kunal, t Ritin, u Udit, x shared. */
(function () {
  "use strict";
  var WHO = {
    r: ["Rishabh", "rishabh"], k: ["Kunal", "member2"], t: ["Ritin", "member3"], u: ["Udit", "member4"], x: ["Shared context", null]
  };
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  /* ---------- explanations: [title, presenter, what, why, where in code, link] ---------- */
  var INFO = {
    /* Level 1 */
    l_intake: ["Intake", "x", "Invoice files are dropped into a watched folder. Each new file is fingerprinted, so the same invoice is never audited twice, and its audit starts automatically.",
      "Files arrive without anyone pressing a button, and copies under a different name must not create a second audit.", "<code>InvoiceMonitor</code> in <code>backend/workflow.py</code>", "#/shared/processing"],
    l_processing: ["Reading and translation", "r", "The text is read from the PDF, Word file or scan (OCR for scans), translated into English if needed, and the invoice fields are picked out.",
      "Every later check works on clean English fields, whatever language the vendor used.", "<code>extract</code>, <code>translate</code>, <code>parse</code> steps of <code>AuditWorkflow</code>. Translation runs in the ADK Translation Agent.", "#/m/rishabh/3"],
    l_validation: ["Validation", "x", "Data checks (required fields, arithmetic, OCR confidence) and business checks against the ERP (purchase orders, vendors, SKUs). The rules themselves come from FA3.",
      "Problems become findings with a severity, which decide the recommendation.", "<code>validate_data</code> and <code>validate_business</code> steps, rules in <code>config/rules.yaml</code>", "#/shared/workflow"],
    l_report: ["Report and recommendation", "r", "A JSON and HTML report with the findings, a written summary and a recommendation: approve, review or reject.",
      "The reviewer sees one clear explanation of what was checked and why.", "<code>report</code> step. The Reporting Agent (Google ADK) runs <code>Insight-Reporter</code>.", "#/m/rishabh/3"],
    l_review: ["Human review and sign-off", "x", "Flagged invoices wait in the Review Queue, where a reviewer corrects values and re-validates (up to 3 attempts) or recommends rejection. Every invoice ends with a person's final decision in Reports &amp; Sign-Off.",
      "The system only recommends. It never rejects an invoice on its own. A person decides, and overriding a recommendation needs a reason.", "Dashboard pages, agent routes <code>/invoices/{id}/decision</code> and <code>/recommend-reject</code>. Each re-validation run gets its own checkpoint thread.", "#/shared/review"],
    l_pg: ["PostgreSQL", "x", "The system of record: invoices, findings, reports, human decisions, and the workflow checkpoints saved after every step.",
      "Everything durable lives here, so a restart loses nothing.", "<code>backend/database.py</code>, schemas <code>audit</code> and <code>langgraph</code>", "#/shared/storage"],
    l_qdrant: ["Qdrant search index", "t", "A searchable copy of each invoice's text and report, stored as vectors for Ask AI.",
      "Explanation questions need the report text, found by meaning rather than by exact words. The index can be rebuilt from PostgreSQL.", "<code>VectorIndex</code> in <code>backend/rag.py</code>", "#/m/member3/4/6"],
    l_ask: ["Ask AI", "t", "Questions in plain English. The system finds which invoices are meant, then answers with an exact database query, a checked search over the reports, or a simple reply.",
      "Auditors get exact numbers and explained decisions without writing SQL, and unchecked answers are not shown.", "<code>QueryWorkflow</code> in <code>backend/query.py</code>, <code>RagPipeline</code> in <code>backend/rag.py</code>", "#/m/member3/3"],
    l_cross: ["Safety checks and tracing", "u", "Guardrails check untrusted input and model output at every entry and exit point. Langfuse records each audit and question as a trace.",
      "An audit tool must not act on manipulated text or invented numbers, and the team must be able to see what ran and where it failed.", "<code>guardrails.py</code>, the SQL guard in <code>query.py</code>, <code>observability.py</code>", "#/m/member4/3"],

    /* Level 2 */
    folder: ["Incoming folder", "x", "The folder vendors' invoices are copied into (PDF, DOCX, images).", "It is the only way invoices enter the system.", "Mounted at <code>incoming/</code> in the agent container", null],
    monitor: ["InvoiceMonitor", "x", "A background thread that lists new files through the MCP tool <code>Invoice-Watcher</code>, fingerprints them (SHA-256), skips duplicates and starts the audit. On start-up it first recovers audits that a crash interrupted.",
      "Without it, a crash would leave invoices half-audited and nobody would notice.", "<code>backend/workflow.py</code> <code>InvoiceMonitor</code> (lines 1132–1299): <code>scan_once</code>, <code>_handle</code>, <code>retry</code>, <code>recover_interrupted</code>", "#/shared/recovery"],
    wf: ["AuditWorkflow (LangGraph)", "x", "The audit as a graph of nine steps sharing one state. A new file runs extract → translate → parse. A re-validation starts at load_extracted. Both then run the same five steps.",
      "A graph with a checkpointer can stop after any step and continue from there later.", "<code>backend/workflow.py</code> <code>_build</code> (lines 866–888)", "#/shared/workflow"],
    n_extract: ["extract", "k", "Reads the text of the file (OCR for scans) through the MCP tool <code>Data-Harvester</code>.", "First step of a new audit.", "<code>_extract</code>, tool <code>_data_harvester</code> (workflow.py 711–718)", "#/m/member2/4/1"],
    n_translate: ["translate", "r", "Hands the text to the Google ADK Translation Agent over A2A. The agent runs the MCP tool <code>Lang-Bridge</code>. A guardrail lowers confidence if a figure is lost in translation.",
      "Every later check needs English text.", "<code>_translate</code> (workflow.py 902–909) calls <code>self._delegate(\"Translation Agent\", ...)</code>", "#/m/rishabh/4/4"],
    n_parse: ["parse", "t", "Picks the invoice fields out of the text with rules. If required fields are still missing, it asks the reasoning model through the gateway. For scans, the vision model double-checks the page.",
      "Validation needs structured fields, not free text.", "<code>_parse</code> (workflow.py 911–918)", "#/m/member3/4/7"],
    n_load: ["load_extracted", "x", "Start of a re-validation: loads the stored text instead of reading the file again, and re-translates through the Translation Agent if needed.",
      "After a reviewer corrects values, the checks run again without repeating OCR. Each run has its own thread <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code>.", "<code>_load_extracted</code> (workflow.py 965), <code>revalidate</code> (792–800)", "#/shared/review"],
    n_apply: ["apply_corrections", "x", "Applies the reviewer's corrections on top of the parsed values.", "Checks must run on the corrected invoice.", "<code>_apply_corrections</code> (workflow.py 995)", "#/shared/review"],
    n_vdata: ["validate_data", "k", "Runs the data checks through the MCP tool <code>DataCompletenessChecker</code>: required fields, arithmetic, OCR confidence, duplicates. A guardrail adds a finding if the document contains injected instructions.",
      "Catches wrong or missing data before the ERP is asked.", "<code>_validate_data</code> (workflow.py 1000–1013), tool <code>_completeness_checker</code> (727–751)", "#/m/member2/4/1"],
    n_vbus: ["validate_business", "k", "Compares the invoice with the ERP (purchase order, vendor, SKUs) through the MCP tool <code>Business-Validation</code>.", "An invoice can be well-formed and still not match what was ordered.", "<code>_validate_business</code> (workflow.py 1015), <code>_business_validation</code> (753)", "#/m/member2/4/1"],
    n_report: ["report", "r", "Decides the recommendation from the findings, then hands the report to the Google ADK Reporting Agent over A2A, which runs <code>Insight-Reporter</code>. A guardrail replaces a model summary that invents a figure.",
      "Produces the JSON and HTML report the reviewer reads.", "<code>_report</code> (workflow.py 1018–1079), delegate call at 1055", "#/m/rishabh/4/4"],
    n_index: ["index", "t", "Stores the invoice text and report as vectors in Qdrant through the MCP tool <code>Vector-Indexer</code>.", "Makes the invoice searchable for Ask AI.", "<code>_index_invoice</code> (workflow.py 1081), <code>VectorIndex.index_invoice</code> (rag.py 154–185)", "#/m/member3/4/6"],
    pg: ["PostgreSQL", "x", "Schema <code>langgraph</code> holds the checkpoints: after every step, LangGraph saves the state and the next step. Schema <code>audit</code> holds invoices, findings, reports and decisions.",
      "Checkpoints must survive a container restart, so they go to the durable database, not memory.", "<code>PostgresCheckpointSaver</code> (database.py 934–953)", "#/shared/storage"],
    erp: ["ERP service", "x", "A FastAPI mock ERP with purchase orders, vendors and SKUs. Built in FA3 and unchanged.", "Business validation needs a source of truth for what was ordered.", "<code>erp/</code> service, called by <code>validate_against_erp</code>", "#/shared/erp"],
    adk: ["Google ADK agents over A2A", "r", "The Translation Agent and the Reporting Agent are Google ADK agents. Each runs as an A2A server on 127.0.0.1 (ports 8010 and 8011). The workflow finds them through their agent cards and sends JSON. Each agent runs its MCP tool.",
      "The brief requires agents from a second framework that communicate over a standard protocol.", "<code>backend/a2a_agents.py</code>: <code>McpToolAgent</code>, <code>AgentServers</code>, <code>A2AClient</code>", "#/m/rishabh/4/0"],
    mcp: ["MCP ToolBox", "k", "One in-process MCP server with all 11 agent tools. A caller asks for a tool by agent role, the ToolBox lists the tools, picks the one for that role and calls it with JSON.",
      "Every agent, including the ADK agents, reaches its tools the same standard way.", "<code>backend/mcp_tools.py</code> (whole file, 111 lines)", "#/m/member2/4/0"],
    gw: ["LiteLLM gateway", "t", "The one place every model call goes through: chat, embeddings and vision. Four model roles (translation, RAG, reasoning, vision), each with its own model setting. Repeated prompts are answered from a Redis cache.",
      "Switching provider is a settings change, with one place for timeouts, retries, caching and tracing.", "<code>backend/llm.py</code>: <code>LlmGateway</code> (271–384), <code>LiteLLMChat</code> (222–252)", "#/m/member3/4/0"],
    prov: ["Bedrock or Groq", "t", "The model providers. The model name is <code>&lt;provider&gt;/&lt;model id&gt;</code> from settings.", "Kept outside our code, behind the gateway.", "Settings in <code>.env</code>", "#/m/member3/4/0"],
    qdrant: ["Qdrant", "t", "The vector index: chunks of invoice text and reports with metadata (invoice, vendor, language, source type).", "Lets Ask AI find text by meaning. It is derived data and can be rebuilt from PostgreSQL.", "<code>VectorIndex</code> (rag.py 115–229)", "#/m/member3/4/6"],
    ask: ["Ask AI · QueryWorkflow", "t", "A LangGraph question workflow: check the question, resolve which invoices it names, then route to SQL, RAG, a comparison or a general reply.",
      "Different questions need different tools. Exact numbers come from SQL, explanations from the reports.", "<code>QueryWorkflow</code> (query.py 654–1259), <code>_build</code> (706–727)", "#/m/member3/4/1"],
    q_in: ["Question", "x", "Typed on the Ask AI page and streamed to <code>/query/stream</code>, which reports each step live.", "The user sees progress while the answer is checked.", "<code>main.py</code> <code>/query/stream</code>, <code>backend/steps.py</code>", "#/shared/recovery"],
    q_guard: ["Injection check", "u", "A question that tries to change the assistant's instructions is refused before any model, database or index sees it.", "Questions are untrusted input.", "<code>find_injection</code> (guardrails.py 47–49), called in <code>QueryWorkflow.ask</code>", "#/m/member4/4/1"],
    q_resolve: ["resolve", "t", "Looks up which processed invoices the question names (numbers, ids, \"invoice 1004\") in the database. No model guesses an invoice id.", "Wrong invoice ids give confident wrong answers.", "<code>_resolve</code> (query.py 745–815), <code>resolve_invoice_refs</code> (451–515)", "#/m/member3/4/2"],
    q_compare: ["compare", "t", "Two or more invoices named: a built-in query builds a comparison table and lists the differences. An unknown or ambiguous reference instead gets a clarifying question.", "Comparisons need exact, side-by-side values.", "<code>_compare</code> (query.py 850–887)", "#/m/member3/4/2"],
    q_route: ["route", "t", "The reasoning model classifies the question as SQL, RAG, BOTH, GENERAL, CLARIFY or OUT_OF_SCOPE. Keyword rules decide if the model is unavailable.", "Each kind of question goes to the method that answers it best.", "<code>_route</code> (query.py 890–926), <code>heuristic_route</code> (294–307)", "#/m/member3/4/1"],
    q_sql: ["SQL path", "t", "The model writes one SELECT. The SQL guard checks it, it runs read-only on PostgreSQL, and every number in the written answer is checked against the rows and verified facts. One repair round if it fails.",
      "Counts, totals and statuses must be exact.", "<code>_sql_generate</code> (984), <code>_sql_execute</code> (1016), <code>_sql_summarize</code> (1055). Guard: Udit.", "#/m/member3/4/3"],
    q_general: ["general", "t", "Greetings, \"what can you do\", clarifying questions and out-of-scope questions get a plain reply without touching the database or the index.", "No cost and no risk for questions that need no data.", "<code>general</code> node in <code>QueryWorkflow</code>", "#/m/member3/3"],
    r_retrieve: ["Retrieval Agent", "t", "Embeds the search query and searches Qdrant with filters (MCP tool <code>Semantic-Retriever</code>).", "Finds the text the answer must be based on.", "<code>_retrieve</code> (rag.py 675–681)", "#/m/member3/4/4"],
    r_augment: ["Augmentation Agent", "t", "Reranks and de-duplicates the chunks and removes lines that look like injected instructions (MCP tool <code>Chunk-Ranker</code>).", "The answer model should see the best, clean context.", "<code>_augment</code> (683–690), <code>_chunk_ranker</code> (594–599)", "#/m/member3/4/4"],
    r_generate: ["Generation Agent", "t", "Writes the answer from the context through the RAG model (MCP tool <code>Response-Synthesizer</code>).", "Turns the found text into an answer to the question.", "<code>_generate</code> (rag.py 692–696)", "#/m/member3/4/4"],
    r_reflect: ["Reflection Agent", "t", "Scores the answer with the RAG Triad (context relevance, groundedness, answer relevance) through the MCP tool <code>RAG-Evaluator</code>. Accepted if the average is above 0.7. Otherwise the query or the answer guidance is changed and it retries, up to 3 times. An answer that never passes is withheld.",
      "A fluent answer can still be unsupported.", "<code>_reflect</code> (698–721), <code>_route_after_reflection</code> (723–726), <code>TriadEvaluator</code> (391–449)", "#/m/member3/4/5"],
    dash: ["Streamlit dashboard", "x", "Intake, Review Queue, Reports &amp; Sign-Off, Ask AI, plus the Observability page. It never writes to the database. Every change goes to the agent API over HTTP.",
      "Reviewers make the final decision here.", "<code>frontend/</code>, agent routes in <code>backend/main.py</code>", "#/shared/review"],
    g_band: ["Guardrails (cross-cutting)", "u", "Deterministic checks where untrusted text enters or model output leaves: injection checks on questions and documents, injected lines removed from retrieved chunks, figure checks on translations and summaries, the SQL guard, and masking of logs and traces. The orange G marks where they run.",
      "Models can be manipulated and can invent numbers. Plain code cannot be talked out of a decision.", "<code>backend/guardrails.py</code>, SQL guard in <code>query.py</code> (102–184), <code>facts.py</code>", "#/m/member4/4/0"],
    l_band: ["Langfuse tracing (cross-cutting)", "u", "Every audit and every question becomes one trace, with spans for each workflow step, tool call, A2A call, ADK agent, model call and guardrail. By default no invoice content is sent.",
      "To see what ran, in which order, how long it took and where it failed.", "<code>backend/observability.py</code>, read back by <code>langfuse_reader.py</code>", "#/m/member4/4/5"]
  };

  function infoHTML(id) {
    var d = INFO[id];
    if (!d) return '<p class="empty">Select any component to see what it does, why it exists, where it is in the code and who presents it.</p>';
    var w = WHO[d[1]];
    return "<h3>" + d[0] + "</h3><dl><dt>What it does</dt><dd>" + d[2] + "</dd><dt>Why it exists</dt><dd>" + d[3] + "</dd><dt>Where in the code</dt><dd>" + d[4] +
      "</dd><dt>Presented by</dt><dd>" + w[0] + (d[5] ? ' · <a href="' + d[5] + '">Open the explanation →</a>' : "") + "</dd></dl>";
  }

  /* ---------- Level 1: plain-language overview ---------- */
  function level1() {
    function b(id, cls, title, sub) {
      return '<button type="button" class="' + cls + '" data-c="' + id + '" style="--pc:var(--p-' + INFO[id][1] + ')"><b>' + title + "</b><span>" + sub + "</span></button>";
    }
    return '<div class="l1">' +
      b("l_intake", "flowstep", "1. Intake", "A new file is noticed and fingerprinted") +
      b("l_processing", "flowstep", "2. Read and translate", "Text, English translation, fields") +
      b("l_validation", "flowstep", "3. Validate", "Data rules and ERP comparison") +
      b("l_report", "flowstep", "4. Report", "Findings and a recommendation") +
      b("l_review", "flowstep", "5. Human review", "Corrections and the final decision") +
      b("l_pg", "store wide2", "PostgreSQL", "Audit data, and a checkpoint after every step") +
      b("l_qdrant", "store", "Qdrant", "Searchable invoice text") +
      b("l_ask", "wide2", "Ask AI", "Questions answered by SQL, checked search or a reply") +
      b("l_cross", "wide5", "Around every step: safety checks and tracing", "Guardrails on input and output, and a Langfuse trace for each audit and question") +
      "</div>";
  }

  /* ---------- deployed containers: solid boxes are containers, plain rows are parts inside one ---------- */
  function containers() {
    var S = window.FA4.shared;
    function box(c) { return '<div class="ct"><span class="cn">' + c[0] + "</span><b>" + c[1] + "</b><p>" + c[2] + "</p></div>"; }
    return '<div class="cts"><div class="ct agent"><span class="cn">agent</span><b>Agent application</b><p>These parts share one container:</p><ul>' + S.agent.map(function (a) { return "<li>" + a + "</li>"; }).join("") + "</ul></div>" +
      '<div class="ctg">' + S.containers.map(box).join("") + '<div class="ct ext"><span class="cn">outside Docker</span><b>Bedrock or Groq, Langfuse</b><p>Model provider and tracing service, reached by <code>agent</code>.</p></div></div></div>' +
      '<p class="arch-hint">Solid border = a container started by Docker Compose. Dashed border = an outside service.</p>';
  }

  /* ---------- Level 2: technical SVG ---------- */
  function box(id, x, y, w, h, title, lines, kind) {
    var p = INFO[id][1], n = lines ? lines.length : 0, top = y + h / 2 - (n * 16) / 2 + 5;
    var out = '<g class="an p-' + p + (kind ? " " + kind : "") + '" data-c="' + id + '" tabindex="0" role="button" aria-label="' + esc(INFO[id][0]) + '"><title>' + esc(INFO[id][0]) + "</title>" +
      '<rect class="bx" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (kind === "store" ? 14 : 8) + '"/>' +
      '<rect class="stripe" x="' + x + '" y="' + (y + 6) + '" width="4" height="' + (h - 12) + '" rx="2"/>' +
      '<text class="nt" x="' + (x + w / 2) + '" y="' + top + '">' + esc(title) + "</text>";
    for (var i = 0; i < n; i++) out += '<text class="ns" x="' + (x + w / 2) + '" y="' + (top + 17 + i * 16) + '">' + esc(lines[i]) + "</text>";
    return out + "</g>";
  }
  function pill(id, x, y, w, text) {
    var p = INFO[id][1];
    return '<g class="an step p-' + p + '" data-c="' + id + '" tabindex="0" role="button" aria-label="' + esc(INFO[id][0]) + '"><title>' + esc(INFO[id][0]) + "</title>" +
      '<rect class="bx" x="' + x + '" y="' + y + '" width="' + w + '" height="36" rx="18"/><text class="pt" x="' + (x + w / 2) + '" y="' + (y + 23) + '">' + esc(text || INFO[id][0]) + "</text></g>";
  }
  function arrow(d, cls, both) { return '<path class="ar' + (cls ? " " + cls : "") + '" d="' + d + '" marker-end="url(#ah)"' + (both ? ' marker-start="url(#ahs)"' : "") + "/>"; }
  function label(x, y, t, anchor) { return '<text class="al" x="' + x + '" y="' + y + '"' + (anchor ? ' text-anchor="' + anchor + '"' : "") + ">" + esc(t) + "</text>"; }
  function shield(x, y) { return '<g class="shield" aria-hidden="true"><circle cx="' + x + '" cy="' + y + '" r="9"/><text x="' + x + '" y="' + (y + 4) + '">G</text></g>'; }
  function groupTitle(id, x, y, text) {
    return '<g class="an" data-c="' + id + '" tabindex="0" role="button" aria-label="' + esc(INFO[id][0]) + '"><title>' + esc(INFO[id][0]) + '</title><text class="gt" x="' + x + '" y="' + y + '">' + esc(text) + "</text></g>";
  }

  function level2SVG() {
    var X = [30, 190, 350, 510], W = 148, s = "";
    s += '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="ah" d="M0,0 L10,5 L0,10 z"/></marker>' +
      '<marker id="ahs" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="ah" d="M10,0 L0,5 L10,10 z"/></marker></defs>';
    // intake
    s += box("folder", 20, 24, 180, 56, "Incoming folder", ["PDF · Word · scans"], "store");
    s += arrow("M200 52 H246");
    s += box("monitor", 250, 24, 230, 56, "InvoiceMonitor", ["new files · duplicates · recovery"]);
    s += arrow("M365 80 V108") + label(373, 99, "starts the audit");
    // audit workflow
    s += '<rect class="grp" x="20" y="110" width="660" height="216" rx="12"/>' + groupTitle("wf", 34, 136, "AuditWorkflow · LangGraph · 9 steps");
    s += pill("n_extract", X[0], 148, W) + pill("n_translate", X[1], 148, W) + pill("n_parse", X[2], 148, W) + pill("n_apply", X[3], 148, W);
    s += arrow("M178 166 H188") + arrow("M338 166 H348") + arrow("M498 166 H508");
    s += pill("n_load", X[2], 204, W) + label(340, 227, "re-validation starts here", "end") + arrow("M498 222 H550 V186");
    s += arrow("M620 184 V252 H104 V268");
    s += pill("n_vdata", X[0], 270, W) + pill("n_vbus", X[1], 270, W) + pill("n_report", X[2], 270, W) + pill("n_index", X[3], 270, W);
    s += arrow("M178 288 H188") + arrow("M338 288 H348") + arrow("M498 288 H508");
    s += shield(X[1] + W - 6, 150) + shield(X[0] + W - 6, 272) + shield(X[2] + W - 6, 272);
    // checkpoints and ERP
    s += box("pg", 760, 120, 220, 104, "PostgreSQL", ["langgraph: checkpoints", "audit: invoices, findings,", "reports, decisions"], "store");
    s += arrow("M682 180 H758", "", true) + label(720, 170, "checkpoint", "middle") + label(720, 198, "every step", "middle");
    s += box("erp", 760, 262, 220, 56, "ERP service", ["POs · vendors · SKUs (FA3)"], "ext");
    s += arrow("M682 290 H758") + label(720, 282, "ERP check", "middle");
    // A2A and ADK
    s += arrow("M424 306 V346 H870 V360") + label(640, 340, "A2A: translate and report steps", "middle");
    s += box("adk", 760, 362, 220, 84, "Google ADK agents", ["Translation · Reporting", "A2A servers :8010 · :8011"]);
    // MCP
    s += arrow("M104 326 V378") + label(112, 360, "tools.run(role)");
    s += box("mcp", 20, 380, 640, 88, "MCP ToolBox · 11 tools · one in-process server",
      ["Invoice-Watcher · Data-Harvester · Lang-Bridge · DataCompletenessChecker", "Business-Validation · Insight-Reporter · Vector-Indexer",
        "Semantic-Retriever · Chunk-Ranker · Response-Synthesizer · RAG-Evaluator"]);
    s += arrow("M760 412 H662") + label(710, 404, "runs its tool", "middle");
    // models and vectors
    s += arrow("M105 468 V508") + label(113, 492, "model calls from tools and steps");
    s += box("gw", 20, 510, 300, 60, "LiteLLM gateway", ["roles: translation · RAG · reasoning · vision"]);
    s += arrow("M320 540 H366");
    s += box("prov", 370, 510, 190, 60, "Bedrock or Groq", ["model providers"], "ext");
    s += arrow("M600 468 V490 H870 V508") + label(735, 484, "Vector-Indexer writes", "middle");
    s += box("qdrant", 760, 510, 220, 60, "Qdrant", ["vector index · rebuildable"], "store");
    // Ask AI
    s += '<rect class="grp" x="20" y="600" width="960" height="290" rx="12"/>' + groupTitle("ask", 34, 626, "Ask AI · QueryWorkflow · LangGraph");
    s += arrow("M170 600 V574", "dash") + label(178, 592, "router, SQL writer, RAG, evaluator");
    s += arrow("M870 600 V574", "dash") + label(878, 592, "retrieval searches");
    s += pill("q_in", 36, 648, 110, "question") + arrow("M146 666 H164");
    s += pill("q_guard", 166, 648, 140, "injection check") + shield(166 + 140 - 6, 650) + arrow("M306 666 H324");
    s += pill("q_resolve", 326, 648, 110, "resolve") + arrow("M436 666 H454");
    s += pill("q_route", 456, 648, 100, "route");
    s += arrow("M381 684 V710") + label(389, 702, "2+ invoices");
    s += pill("q_compare", 326, 712, 110, "compare");
    s += arrow("M556 666 H600 V651 H638") + arrow("M600 666 V708 H638") + label(619, 645, "SQL", "middle") + label(619, 702, "other", "middle");
    s += box("q_sql", 640, 626, 320, 50, "SQL path", ["write → guard → read-only run on PostgreSQL"]) + shield(954, 630);
    s += pill("q_general", 640, 690, 170, "general");
    s += arrow("M496 684 V770") + label(504, 734, "RAG");
    var RX = [440, 566, 692, 818], RW = 112;
    s += pill("r_retrieve", RX[0], 772, RW, "retrieve") + pill("r_augment", RX[1], 772, RW, "augment") + pill("r_generate", RX[2], 772, RW, "generate") + pill("r_reflect", RX[3], 772, RW, "reflect");
    s += arrow("M552 790 H564") + arrow("M678 790 H690") + arrow("M804 790 H816") + shield(RX[1] + RW - 6, 774);
    s += label(874, 762, "average > 0.7 → answer shown", "middle");
    s += arrow("M874 808 V836 H496 V810") + label(685, 854, "average ≤ 0.7 → rewrite and retry (max 3)", "middle") + label(685, 874, "never passes → answer withheld, sources shown", "middle");
    // dashboard
    s += box("dash", 20, 910, 420, 56, "Streamlit dashboard", ["Intake · Review Queue · Reports & Sign-Off · Ask AI"]);
    s += arrow("M91 910 V686") + label(99, 780, "question");
    // cross-cutting bands
    s += box("g_band", 20, 986, 960, 50, "Guardrails: across the whole system", ["injection checks · figure checks · SQL guard · masking · the G marks where they run"], "band");
    s += box("l_band", 20, 1046, 960, 50, "Langfuse tracing: across the whole system", ["one trace per audit or question · spans for steps, tools, A2A, ADK, models and guardrails"], "band");
    return '<svg class="arch" viewBox="0 0 1000 1110" role="group" aria-label="Technical architecture of the FA4 Invoice Auditor. Each component can be selected for an explanation.">' + s + "</svg>";
  }

  var LEGEND = '<div class="legend"><span><i style="--pc:var(--p-r)"></i>Rishabh</span><span><i style="--pc:var(--p-k)"></i>Kunal</span><span><i style="--pc:var(--p-t)"></i>Ritin</span>' +
    '<span><i style="--pc:var(--p-u)"></i>Udit</span><span><i style="--pc:var(--faint)"></i>Shared context</span><span><i class="g"></i>Guardrail runs here</span><span>Dashed arrow = a call from Ask AI</span></div>';

  function html() {
    return '<div class="arch-tabs" role="tablist" aria-label="Architecture level"><button role="tab" id="tab1" aria-controls="lv1" aria-selected="true" data-lv="1">Simple overview</button>' +
      '<button role="tab" id="tab3" aria-controls="lv3" aria-selected="false" data-lv="3">Containers</button><button role="tab" id="tab2" aria-controls="lv2" aria-selected="false" data-lv="2">Technical view</button><span class="spacer"></span>' +
      '<button class="btn ghost small" data-full hidden>Open full screen</button></div>' +
      '<div id="lv1" role="tabpanel" aria-labelledby="tab1"><p class="arch-hint">The path of one invoice, left to right. Select a box for details.</p>' + level1() + "</div>" +
      '<div id="lv3" role="tabpanel" aria-labelledby="tab3" hidden>' + containers() + "</div>" +
      '<div id="lv2" role="tabpanel" aria-labelledby="tab2" hidden><p class="arch-hint">Select any component, step or band for an explanation. On a small screen, scroll the diagram sideways or open it full screen.</p>' +
      '<div class="arch-wrap">' + level2SVG() + "</div>" + LEGEND + "</div>" +
      '<div class="info" id="archInfo" aria-live="polite">' + infoHTML(null) + "</div>" +
      '<dialog class="full" id="archFull" aria-labelledby="fullTitle"><div class="dhead"><h2 id="fullTitle">Technical architecture</h2><button class="btn ghost small" data-close>Close</button></div>' +
      '<div class="dbody"><div class="arch-wrap">' + level2SVG().replace(/id="ah"/, 'id="ah2"').replace(/id="ahs"/, 'id="ahs2"').replace(/url\(#ah\)/g, "url(#ah2)").replace(/url\(#ahs\)/g, "url(#ahs2)") +
      "</div>" + LEGEND + '<div class="info" id="archInfoFull" aria-live="polite">' + infoHTML(null) + "</div></div></dialog>";
  }

  function bind(root) {
    var info = root.querySelector("#archInfo"), infoFull = root.querySelector("#archInfoFull"), dlg = root.querySelector("#archFull");
    function select(id, scope) {
      root.querySelectorAll(".sel").forEach(function (e) { e.classList.remove("sel"); });
      root.querySelectorAll('[data-c="' + id + '"]').forEach(function (e) { e.classList.add("sel"); });
      var d = INFO[id], target = scope === "full" ? infoFull : info;
      target.style.setProperty("--pc", d ? "var(--p-" + (d[1] === "x" ? "r" : d[1]) + ")" : "");
      if (d && d[1] === "x") target.style.setProperty("--pc", "var(--faint)");
      target.innerHTML = infoHTML(id);
      if (scope !== "full") {
        var r = target.getBoundingClientRect();
        if (r.top > window.innerHeight - 80 || r.bottom < 60) target.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
    }
    root.querySelectorAll("[data-c]").forEach(function (el) {
      var scope = dlg.contains(el) ? "full" : "page";
      el.addEventListener("click", function () { select(el.getAttribute("data-c"), scope); });
      el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(el.getAttribute("data-c"), scope); } });
    });
    root.querySelectorAll("[data-lv]").forEach(function (t) {
      t.addEventListener("click", function () {
        var lv = t.getAttribute("data-lv");
        root.querySelectorAll("[data-lv]").forEach(function (o) { o.setAttribute("aria-selected", String(o === t)); });
        root.querySelector("#lv1").hidden = lv !== "1";
        root.querySelector("#lv2").hidden = lv !== "2";
        root.querySelector("#lv3").hidden = lv !== "3";
        root.querySelector("#archInfo").hidden = lv === "3";
        root.querySelector("[data-full]").hidden = lv !== "2";
      });
    });
    root.querySelector("[data-full]").addEventListener("click", function () {
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    });
    dlg.querySelector("[data-close]").addEventListener("click", function () { if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); });
    dlg.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { if (dlg.close) dlg.close(); }); });
    dlg.addEventListener("click", function (e) {
      if (e.target.tagName === "A" && dlg.close) dlg.close();
    });
  }

  window.FA4Arch = { html: html, containers: containers, bind: bind, info: INFO };
})();
