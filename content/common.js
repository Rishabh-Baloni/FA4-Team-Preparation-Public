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
<p>Follow an invoice from top to bottom. The badge shows who presents each part.</p>
{{ARCH}}

<h2>The running system</h2>
<p>Docker Compose starts six containers on one network: <code>postgres</code> (system of record: audit data and checkpoints), <code>qdrant</code> (vector index, can be rebuilt from Postgres), <code>redis</code> (caches only), <code>mock-erp</code> (FastAPI ERP service), <code>agent</code> (FastAPI agent API, the workflows, the MCP server and both ADK agents) and <code>streamlit-ui</code> (the dashboard). The dashboard never writes to the database. Every change goes to the agent over HTTP.</p>
<p class="muted">Docker, Compose and LangGraph basics are not anyone's main topic. Everyone should be able to describe the paragraph above in one minute.</p>

<h2>Presentation order (about 5 minutes each)</h2>
<ol>
<li><b>Rishabh</b>: how an audit runs durably (checkpoints, resume, recovery, live progress) and how agents reach their tools over MCP.</li>
<li><b>Kunal</b>: how two agents built with a different framework (Google ADK) join the workflow over A2A, and how every model call goes through LiteLLM and prompt templates.</li>
<li><b>Ritin</b>: how a question is answered: reference resolution, SQL/RAG routing, agentic RAG and the RAG Triad gate.</li>
<li><b>Udit</b>: how the system stays safe and visible: guardrails and Langfuse observability.</li>
</ol>
<div class="note">This split decides who <b>presents and explains</b> each topic. It does not change who wrote the code or who makes which Git commits.</div>
`
};
window.FA4.common.arch = [
  { label: "1 · Intake", owner: "Rishabh", steps: ["incoming/ folder", "InvoiceMonitor", "MCP tool Invoice-Watcher"] },
  { label: "2 · Audit workflow (LangGraph)", owner: "Rishabh", steps: ["extract", "translate", "parse", "apply_corrections", "validate_data", "validate_business", "report", "index"],
    note: "A checkpoint is saved to PostgreSQL (schema <code>langgraph</code>) after every step, so an interrupted audit resumes where it stopped." },
  { label: "3 · Tools", owner: "Rishabh", steps: ["any workflow step", "ToolBox.run (MCP)", "the tool for its agent role"], note: "11 tools on one in-process MCP server." },
  { label: "4 · Cross-framework agents", owner: "Kunal", steps: ["translate / report step", "A2A message", "ai:Google ADK agent", "MCP Lang-Bridge / Insight-Reporter"] },
  { label: "5 · Model calls", owner: "Kunal", steps: ["any step that needs a model", "LiteLLM gateway", "ai:Bedrock or Groq"], note: "Prompts come from <code>prompts.yaml</code> and <code>personas.yaml</code>." },
  { label: "6 · Search index", owner: "Ritin", steps: ["index step", "db:Qdrant vector index"] },
  { label: "7 · Ask AI", owner: "Ritin", steps: ["question", "resolve invoices", "route", "SQL, RAG or general answer"] },
  { label: "RAG loop", owner: "Ritin", sub: true, steps: ["retrieve", "augment", "generate", "reflect"],
    note: "Shown only if the RAG Triad average is above 0.7. Otherwise the search is improved and retried, up to 3 times." },
  { label: "8 · Guardrails, around every step", owner: "Udit", set: true, steps: ["question injection block", "document injection flag", "SQL guard", "figure checks", "masking"] },
  { label: "9 · Langfuse tracing", owner: "Udit", set: true, steps: ["one trace per audit or question", "a span per step, tool, agent and model call"] }
];
