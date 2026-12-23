window.FA4 = { members: [] };
window.FA4.common = {
  title: "FA4 Invoice Auditor: team preparation",
  lead: "Learn your part, practise the demo, then test yourself. Progress is saved in this browser.",
  about: "<p>The Invoice Auditor checks vendor invoices automatically and prepares each one for a person's decision. Invoices arrive as PDF, Word files or scans, in English, German or Spanish. The system reads them, translates them to English, checks the figures and required fields, compares them with the company's ERP records, and writes a report with a recommendation. A reviewer makes the final decision on the dashboard, and can ask questions about the invoices in plain English.</p>",
  lifecycle: [
    ["Arrives", "Dropped into the watched folder. Duplicates are skipped."],
    ["Audited", "Read, translated, checked against the rules and the ERP."],
    ["Recommended", "A report recommends approve, review or reject."],
    ["Reviewed", "Flagged invoices are corrected and re-checked, up to 3 times.", true],
    ["Decided", "A person approves or rejects. Overrides need a reason.", true]
  ],
  lifeNote: "The system never rejects an invoice on its own. It recommends, and a person decides.",
  archLead: "Start with the simple overview. <b>Containers</b> shows what Docker runs. <b>Technical view</b> shows the parts inside. Select anything for an explanation.",
  orderLead: "About 20 minutes. Each talk ends by leading into the next. Percentages are approximate speaking shares, not marks or Git authorship.",
  order: [
    ["0:00–7:00", "rishabh", "How our agents are built and how they communicate."],
    ["7:00–11:00", "member2", "How those agents find their tools and how prompts are built."],
    ["11:00–15:00", "member3", "How models are reached and how reliable answers are produced."],
    ["15:00–20:00", "member4", "How the whole system is protected and monitored."]
  ]
};
