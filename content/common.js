window.FA4 = { members: [] };
window.FA4.common = {
  title: "FA4 Invoice Auditor: team preparation",
  lead: "One place to learn your part of the FA4 Invoice Auditor and get ready for the presentation and viva. Pick your card, then work through the eight sections in order. Your progress is saved in this browser.",
  overview: `
<h2>What the Invoice Auditor does</h2>
<p>Vendors send invoices as PDF, Word or scanned images, in English, German or Spanish. The auditor picks each file up from a watched folder, reads the text (using OCR for scans), translates it into English, checks the numbers and required fields, compares the invoice with the company's ERP data (purchase orders, vendors, SKUs), and writes a JSON and HTML audit report with a recommendation: approve, manual review or reject. A person then reviews the result in a Streamlit dashboard, corrects values if needed, and signs off. They can also ask questions about the invoices in plain English ("Why was INV-1004 flagged?").</p>

<h2>FA3 compared with FA4</h2>
<table>
<tr><th>Area</th><th>FA3 (already existed)</th><th>What FA4 added</th></tr>
<tr><td>Processing</td><td>Extraction, translation, validation rules, ERP mock service, report writing, a basic RAG graph</td><td>The full LangGraph audit graph, saved after every step in <b>PostgreSQL checkpoints</b>, so it can resume after a crash</td></tr>
<tr><td>Agents and tools</td><td>Plain Python functions</td><td>Every agent tool published on an <b>MCP</b> server. The Translation and Reporting agents run on <b>Google ADK</b> and are called over <b>A2A</b></td></tr>
<tr><td>Models</td><td>Direct LangChain provider classes</td><td>One <b>LiteLLM gateway</b> for every model call, with model roles and YAML <b>prompt templates</b></td></tr>
<tr><td>Questions</td><td>A RAG graph with a Reflection Agent (RAG Triad, threshold 0.7, up to 3 retries) and simple SQL answers</td><td>A <b>router</b> (SQL, RAG or conversational) with a guarded text-to-SQL path, invoice references resolved from the database, answers checked against verified facts, and retries guided by the weakest <b>triad</b> score</td></tr>
<tr><td>Safety and visibility</td><td>None</td><td><b>Guardrails</b> (prompt injection, SQL guard, number integrity, masking) and <b>Langfuse</b> tracing with an Observability page</td></tr>
</table>

<h2>How the FA4 pieces work together</h2>
<div class="diagram">  incoming/ folder
       │  InvoiceMonitor (MCP tool "Invoice-Watcher")              ── Rishabh
       ▼
  LangGraph AuditWorkflow  ──checkpoint after every node──► PostgreSQL schema "langgraph"
   extract → translate → parse → apply_corrections → validate_data → validate_business → report → index
       │           │                                                             │          │
       │  MCP tool calls (ToolBox.run)                                           │          │   ── Rishabh
       │           └── A2A ──► Google ADK Translation Agent ──► MCP "Lang-Bridge"│          │   ── Member 2
       │                                       A2A ──► Google ADK Reporting Agent ┘          │   ── Member 2
       │                                                                                    ▼
       │                                                                  Qdrant vector index
  Every model call ──► LiteLLM gateway (llm.py) + prompts.yaml                               ── Member 2
       │
  Ask AI question ──► QueryWorkflow: resolve → route → SQL | RAG | general                   ── Member 3
                                         RAG: retrieve → augment → generate → reflect (triad > 0.7, up to 3 retries)
  Guardrails at the edges: question/document injection, SQL guard, figures check, masking     ── Member 4
  Langfuse: one trace per audit or question, a span per node, tool, agent and model call      ── Member 4</div>

<h2>The running system</h2>
<p>Docker Compose starts six containers on one network: <code>postgres</code> (system of record: audit data and checkpoints), <code>qdrant</code> (vector index, can be rebuilt from Postgres), <code>redis</code> (caches only), <code>mock-erp</code> (FastAPI ERP service), <code>agent</code> (FastAPI agent API, the workflows, the MCP server and both ADK agents) and <code>streamlit-ui</code> (the dashboard). The dashboard never writes to the database. Every change goes to the agent over HTTP.</p>
<p class="muted">Docker, Compose and LangGraph basics are not anyone's main topic. Everyone should be able to describe the paragraph above in one minute.</p>

<h2>Presentation order (about 5 minutes each)</h2>
<ol>
<li><b>Rishabh</b>: how an audit runs durably (checkpoints, resume, recovery, live progress) and how agents reach their tools over MCP.</li>
<li><b>Member 2</b>: how two agents built with a different framework (Google ADK) join the workflow over A2A, and how every model call goes through LiteLLM and prompt templates.</li>
<li><b>Member 3</b>: how a question is answered: reference resolution, SQL/RAG routing, agentic RAG and the RAG Triad gate.</li>
<li><b>Member 4</b>: how the system stays safe and visible: guardrails and Langfuse observability.</li>
</ol>
<div class="note">This split decides who <b>presents and explains</b> each topic. It does not change who wrote the code or who makes which Git commits.</div>
`
};
