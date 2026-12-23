window.FA4 = { members: [] };
window.FA4.common = {
  title: "FA4 Invoice Auditor: team preparation",
  lead: "Learn your part of the project, then practise the presentation and the viva. Pick your card. Progress is saved in this browser.",
  cardNote: "Each guide has eight short sections: responsibilities, files, walkthrough, flow, concepts, presentation, viva and a quick revision sheet.",

  about: `
<p>The Invoice Auditor checks vendor invoices automatically and prepares each one for a person's decision. Invoices arrive as PDF, Word files or scans, in English, German or Spanish. The system reads them, translates them to English, checks the figures and required fields, compares them with the company's ERP records, and writes a report with a recommendation. A reviewer makes the final decision on the dashboard, and can ask questions about the invoices in plain English.</p>`,
  lifecycle: [
    ["Arrives", "Dropped into the watched folder. Duplicates are skipped."],
    ["Audited", "Read, translated, checked against the rules and the ERP."],
    ["Recommended", "A report recommends approve, review or reject."],
    ["Reviewed", "Flagged invoices are corrected and re-checked, up to 3 times.", true],
    ["Decided", "A person approves or rejects. Overrides need a reason.", true]
  ],
  lifeNote: `<p class="muted" style="font-size:15px">The system never rejects an invoice on its own. It recommends, and a person decides.</p>`,

  compareLead: "<p>FA4 built on a working FA3 system. Be precise about which parts are new: examiners check this.</p>",
  compare: [
    ["Processing", "Extraction, translation, validation rules, ERP mock service, report writing",
      ["The full LangGraph audit graph (9 steps)", "A <b>PostgreSQL checkpoint</b> after every step, so an audit resumes after a crash", "Live progress from real state"]],
    ["Agents and tools", "Plain Python functions",
      ["All 11 agent tools on one <b>MCP</b> server", "Translation and Reporting agents on <b>Google ADK</b>, called over <b>A2A</b>"]],
    ["Models", "LangChain provider classes called directly",
      ["One <b>LiteLLM gateway</b> with four model roles", "Prompts in YAML templates"]],
    ["Questions", "A RAG graph with a Reflection Agent: RAG Triad, threshold 0.7, up to 3 retries. Simple SQL answers.",
      ["A <b>router</b>: SQL, RAG, comparison or a plain reply", "Invoice references resolved from the database", "Guarded text-to-SQL, answers checked against verified facts", "Retries aimed at the weakest triad score"]],
    ["Safety and visibility", "None",
      ["<b>Guardrails</b>: injection checks, SQL guard, figure checks, masking", "Least-privilege database roles", "<b>Langfuse</b> tracing and an Observability page"]]
  ],

  archLead: "<p>Start with the simple overview. Switch to the technical view when you need the component names. Select anything to see what it does, why, where it is in the code and who presents it.</p>",

  orderLead: "<p>About 20 minutes in total. Each person hands over to the next with one sentence.</p>",
  order: [
    ["0:00–5:00", "rishabh", "How an audit survives failure (checkpoints, resume, recovery, live progress) and how agents reach their tools (MCP)."],
    ["5:00–10:00", "member2", "How two Google ADK agents join the workflow over A2A, and how every model call goes through LiteLLM and prompt templates."],
    ["10:00–15:00", "member3", "How Ask AI answers: invoice references, SQL or RAG routing, agentic RAG and the RAG Triad quality gate."],
    ["15:00–20:00", "member4", "How the system stays safe and visible: guardrails, SQL safety, database permissions and Langfuse."]
  ],
  running: `
<details class="more"><summary>The running system (everyone should be able to say this in one minute)</summary><div class="body">
<p>Docker Compose starts six containers: <code>postgres</code> (audit data and checkpoints), <code>qdrant</code> (vector index, rebuildable from PostgreSQL), <code>redis</code> (caches only), <code>mock-erp</code> (the ERP service), <code>agent</code> (the FastAPI agent API, both workflows, the MCP server and both ADK agents) and <code>streamlit-ui</code> (the dashboard). The dashboard never writes to the database. Every change goes to the agent over HTTP.</p>
<p class="muted">This split decides who <b>presents</b> each topic. It does not change who wrote the code or who made which Git commits.</p>
</div></details>`
};
