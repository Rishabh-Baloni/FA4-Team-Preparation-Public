/* Home page architecture diagram: an inline SVG whose colours come from the page theme (CSS variables).
   Every component is a link to the member page that explains it. Presenter colours: r = Rishabh, k = Kunal, t = Ritin, u = Udit. */
(function () {
  "use strict";
  var LINK = {
    r4: "#/m/rishabh/4", r3: "#/m/rishabh/3",
    k4: "#/m/member2/4", k3: "#/m/member2/3",
    t4: "#/m/member3/4", t3: "#/m/member3/3",
    u4: "#/m/member4/4", u3: "#/m/member4/3"
  };
  var NAME = { r: "Rishabh", k: "Kunal", t: "Ritin", u: "Udit" };
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  // A component box. o: {x, y, w, h, t (title), s (subtitle), p (presenter), kind ("store" | "agent" | "ext"), go (link key), tip}
  function box(o) {
    var cx = o.x + o.w / 2, two = !!o.s;
    return '<a href="' + LINK[o.go] + '" class="an p-' + o.p + (o.kind ? " " + o.kind : "") + '"><title>' + esc(o.tip + " → open " + NAME[o.p] + "'s explanation") + "</title>" +
      '<rect class="bx" x="' + o.x + '" y="' + o.y + '" width="' + o.w + '" height="' + o.h + '" rx="' + (o.kind === "store" ? 14 : 8) + '"/>' +
      '<rect class="stripe" x="' + o.x + '" y="' + (o.y + 6) + '" width="4" height="' + (o.h - 12) + '" rx="2"/>' +
      '<text class="nt" x="' + cx + '" y="' + (o.y + (two ? o.h / 2 - 3 : o.h / 2 + 4)) + '">' + esc(o.t) + "</text>" +
      (two ? '<text class="ns" x="' + cx + '" y="' + (o.y + o.h / 2 + 13) + '">' + esc(o.s) + "</text>" : "") + "</a>";
  }
  // A workflow step pill (monospace).
  function step(x, y, w, t, p, go, tip) {
    return '<a href="' + LINK[go] + '" class="an step p-' + p + '"><title>' + esc(tip + " → open " + NAME[p] + "'s explanation") + "</title>" +
      '<rect class="bx" x="' + x + '" y="' + y + '" width="' + w + '" height="34" rx="17"/>' +
      '<text class="pt" x="' + (x + w / 2) + '" y="' + (y + 21) + '">' + esc(t) + "</text></a>";
  }
  function arrow(d, cls) { return '<path class="ar' + (cls ? " " + cls : "") + '" d="' + d + '" marker-end="url(#ah)"' + (cls === "both" ? ' marker-start="url(#ahs)"' : "") + "/>"; }
  function label(x, y, t, anchor) { return '<text class="al" x="' + x + '" y="' + y + '"' + (anchor ? ' text-anchor="' + anchor + '"' : "") + ">" + esc(t) + "</text>"; }
  function group(x, y, w, h, title, p, go, tx) {
    return '<rect class="grp p-' + p + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="12"/>' +
      '<a href="' + LINK[go] + '" class="gt p-' + p + '"><text x="' + tx + '" y="' + (y + 20) + '">' + esc(title) + "</text></a>";
  }
  // A guardrail marker (shield), linked to Udit's page.
  function guard(x, y, tip) {
    return '<a href="' + LINK.u4 + '" class="an gd p-u"><title>' + esc("Guardrail: " + tip + " → open Udit's explanation") + "</title>" +
      '<path class="shield" d="M' + x + " " + (y - 10) + " l9 3.5 v6 c0 6 -4 9.5 -9 11.5 c-5 -2 -9 -5.5 -9 -11.5 v-6 z\"/>" +
      '<text class="gx" x="' + x + '" y="' + (y + 5) + '">G</text></a>';
  }

  window.archSVG = function () {
    var s = [];
    // Central workflow: 8 steps in one horizontal line
    var names = ["extract", "translate", "parse", "apply_corrections", "validate_data", "validate_business", "report", "index"];
    var X = function (i) { return 46 + i * 128; }, C = function (i) { return X(i) + 59; }, PY = 150;

    // ---- row 1: intake and checkpoint store
    s.push(box({ x: 40, y: 18, w: 150, h: 54, t: "incoming/ folder", s: "PDF · Word · scans", p: "r", go: "r4", tip: "Watched folder where invoices arrive" }));
    s.push(box({ x: 225, y: 18, w: 200, h: 54, t: "InvoiceMonitor", s: "MCP tool Invoice-Watcher", p: "r", go: "r4", tip: "Folder monitor: checksum, duplicates, recovery on restart" }));
    s.push(box({ x: 520, y: 18, w: 260, h: 54, t: "PostgreSQL · schema langgraph", s: "checkpoints · resume after a crash", p: "r", kind: "store", go: "r4", tip: "LangGraph checkpoints saved after every node" }));
    s.push(arrow("M190 45 H222"));
    s.push(arrow("M325 72 V98 H" + C(0) + " V" + (PY - 2)));
    s.push(label(332, 92, "new file → audit"));
    s.push(arrow("M650 118 V75", "both dash"));
    s.push(label(660, 100, "checkpoint after every node · resume"));

    // ---- row 2: the LangGraph audit workflow (central flow)
    s.push(group(30, 118, 1040, 84, "LangGraph AuditWorkflow · central invoice audit · Rishabh", "r", "r4", 122));
    names.forEach(function (n, i) {
      s.push(step(X(i), PY, 118, n, "r", "r4", "Audit step " + (i + 1) + ": " + n));
      if (i < names.length - 1) s.push(arrow("M" + (X(i) + 118) + " " + (PY + 17) + " H" + (X(i + 1) - 1), "thin"));
    });
    s.push(guard(C(1) + 50, PY + 38, "a translation that loses a figure gets confidence ≤ 0.5"));
    s.push(guard(C(4) + 50, PY + 38, "document prompt-injection is flagged for manual review"));

    // ---- row 3: Google ADK agents over A2A
    s.push(arrow("M" + C(1) + " " + (PY + 34) + " V258"));
    s.push(label(C(1) + 8, 236, "A2A"));
    s.push(arrow("M" + C(6) + " " + (PY + 34) + " V258"));
    s.push(label(C(6) + 8, 236, "A2A"));
    s.push(box({ x: C(1) - 95, y: 260, w: 190, h: 52, t: "Translation Agent", s: "Google ADK · A2A server :8010", p: "k", kind: "agent", go: "k4", tip: "Google ADK agent reached over A2A" }));
    s.push(box({ x: C(6) - 95, y: 260, w: 190, h: 52, t: "Reporting Agent", s: "Google ADK · A2A server :8011", p: "k", kind: "agent", go: "k4", tip: "Google ADK agent reached over A2A" }));

    // ---- row 4: MCP tool server
    s.push(arrow("M" + C(1) + " 312 V356"));
    s.push(label(C(1) + 8, 340, "Lang-Bridge"));
    s.push(arrow("M" + C(6) + " 312 V356"));
    s.push(label(C(6) + 8, 340, "Insight-Reporter"));
    [0, 4, 5, 7].forEach(function (i) { s.push(arrow("M" + C(i) + " " + (PY + 34) + " V356", "dash")); });
    s.push(label(C(0) + 8, 240, "tools/call"));
    s.push(box({ x: 30, y: 358, w: 1040, h: 50, t: "MCP ToolBox · 11 tools on one in-process server", s: "Data-Harvester · Lang-Bridge · DataCompletenessChecker · Business-Validation · Insight-Reporter · Vector-Indexer · Invoice-Watcher · 4 RAG tools", p: "r", go: "r3", tip: "Every agent discovers and calls its tool over MCP" }));

    // ---- row 5: model gateway and vector store
    s.push(arrow("M470 408 V452"));
    s.push(label(478, 436, "model calls"));
    s.push(box({ x: 300, y: 454, w: 340, h: 54, t: "LiteLLM model gateway", s: "prompts.yaml + personas.yaml · 4 model roles", p: "k", go: "k3", tip: "One gateway for every chat, embedding and vision call" }));
    s.push(arrow("M640 481 H688"));
    s.push(box({ x: 690, y: 454, w: 150, h: 54, t: "Bedrock / Groq", s: "model providers", p: "k", kind: "ext", go: "k3", tip: "Provider chosen in settings" }));
    s.push(arrow("M" + C(7) + " 408 V452"));
    s.push(label(C(7) - 8, 436, "Vector-Indexer", "end"));
    s.push(box({ x: 880, y: 454, w: 190, h: 54, t: "Qdrant vector index", s: "invoice + report chunks", p: "t", kind: "store", go: "t3", tip: "Vector storage, rebuilt from PostgreSQL if lost" }));

    // ---- row 6: Ask AI (separate question workflow)
    s.push(group(30, 548, 1040, 172, "Ask AI · QueryWorkflow · Ritin", "t", "t4", 46));
    s.push(box({ x: 52, y: 610, w: 110, h: 46, t: "question", p: "t", go: "t4", tip: "A question typed in Ask AI" }));
    s.push(box({ x: 192, y: 610, w: 140, h: 46, t: "resolve invoices", p: "t", go: "t4", tip: "Invoice references looked up in the database" }));
    s.push(box({ x: 362, y: 610, w: 100, h: 46, t: "route", p: "t", go: "t4", tip: "Router picks SQL, RAG or a general reply" }));
    s.push(arrow("M162 633 H189"));
    s.push(arrow("M332 633 H359"));
    s.push(box({ x: 520, y: 566, w: 180, h: 40, t: "SQL · guarded, read-only", p: "t", go: "t4", tip: "Model-written SQL, checked and run read-only" }));
    s.push(box({ x: 520, y: 613, w: 180, h: 40, t: "RAG", p: "t", go: "t4", tip: "Agentic RAG over the vector index" }));
    s.push(box({ x: 520, y: 660, w: 180, h: 40, t: "general reply", p: "t", go: "t4", tip: "Greetings and capability questions" }));
    s.push(arrow("M462 633 C490 633 490 586 517 586"));
    s.push(arrow("M462 633 H517"));
    s.push(arrow("M462 633 C490 633 490 680 517 680"));
    s.push(box({ x: 740, y: 605, w: 316, h: 56, t: "retrieve → augment → generate → reflect", s: "shown only if triad average > 0.7 · up to 3 retries", p: "t", go: "t4", tip: "The RAG loop with the RAG Triad quality gate" }));
    s.push(arrow("M700 633 H737"));
    s.push(arrow("M975 605 V511"));
    s.push(label(983, 536, "search"));
    s.push(arrow("M412 610 V511", "dash"));
    s.push(label(420, 536, "router · SQL writer · answers"));
    s.push(guard(152, 610, "prompt-injection questions are refused before any model sees them"));
    s.push(guard(690, 568, "SQL guard: one read-only SELECT on audit tables"));

    // ---- row 7: cross-cutting bands
    s.push(box({ x: 30, y: 742, w: 1040, h: 46, t: "Guardrails · cross-cutting (marked G above)", s: "question injection block · document injection flag · SQL guard · figure checks · masking of logs and traces", p: "u", go: "u4", tip: "Deterministic checks wherever untrusted text enters or model output leaves" }));
    s.push(box({ x: 30, y: 798, w: 1040, h: 46, t: "Langfuse tracing · around everything", s: "one trace per audit or question · a span per node, tool, agent, model call and guardrail", p: "u", go: "u4", tip: "Observability of every run" }));

    var defs = '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="ahp" d="M0 0 L10 5 L0 10 z"/></marker>' +
      '<marker id="ahs" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ahp" d="M0 0 L10 5 L0 10 z"/></marker></defs>';
    var legend = '<div class="arch-legend">' + [["r", "rishabh", "Rishabh: checkpointing, recovery, MCP"], ["k", "member2", "Kunal: ADK, A2A, LiteLLM"], ["t", "member3", "Ritin: Ask AI, RAG, Qdrant"], ["u", "member4", "Udit: guardrails, Langfuse"]]
      .map(function (l) { return '<a href="#/m/' + l[1] + '/1" class="lg p-' + l[0] + '"><span class="sw"></span>' + l[2] + "</a>"; }).join("") +
      '<span class="lg-note">Dashed arrow: tool or model call · ⇅ save and resume · G: guardrail</span></div>';
    return '<p class="arch-hint">Click any component to open the presenter\'s explanation. On small screens, swipe sideways.</p>' +
      '<div class="arch-wrap"><svg class="arch" viewBox="0 0 1100 856" role="img" aria-label="FA4 architecture: intake, the LangGraph audit workflow with PostgreSQL checkpoints, Google ADK agents over A2A, the MCP tool server, the LiteLLM gateway, Qdrant, Ask AI routing, guardrails and Langfuse">' +
      defs + s.join("") + "</svg></div>" + legend;
  };
})();
