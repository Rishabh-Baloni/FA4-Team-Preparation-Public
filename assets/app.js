/* FA4 preparation guide: hash router, rendering, local progress and theme. No dependencies.
   Routes: #/  ·  #/shared/<topic>  ·  #/m/<member id>/<section 1-8>  ·  #/m/<member id>/4/<walkthrough entry>. */
(function () {
  "use strict";
  var DATA = window.FA4;
  var SECTIONS = [
    ["responsible", "Your responsibilities"],
    ["concepts", "Key concepts"],
    ["flow", "How it works in our project"],
    ["walk", "Code walkthrough"],
    ["compare", "FA3 and FA4"],
    ["demo", "Live demonstration"],
    ["viva", "Viva questions"],
    ["revision", "Script and cheat sheet"]
  ];
  var PCLASS = { rishabh: "pc-r", member2: "pc-k", member3: "pc-t", member4: "pc-u" };
  var app = document.getElementById("app");
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("fa4prep." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("fa4prep." + k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- helpers ---------- */
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  var PY = /(#[^\n]*)|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(def|class|return|if|elif|else|for|while|in|not|and|or|with|as|try|except|finally|raise|import|from|yield|async|await|lambda|None|True|False|is|self|pass|break|continue|SELECT|FROM|WHERE|GRANT|CREATE|ROLE|SCHEMA|SET|TRANSACTION|READ|ONLY|ON|TO|LOCAL)\b|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)(?=\()/g;
  function highlight(code) {
    var out = "", last = 0, m;
    PY.lastIndex = 0;
    while ((m = PY.exec(code))) {
      out += esc(code.slice(last, m.index));
      var cls = m[1] ? "com" : m[2] ? "str" : m[3] ? "kw" : m[4] ? "num" : "fn";
      out += '<span class="tok-' + cls + '">' + esc(m[0]) + "</span>";
      last = PY.lastIndex;
    }
    return out + esc(code.slice(last));
  }
  function codeBlock(code) { return code ? "<pre><code>" + highlight(code.replace(/^\n+|\s+$/g, "")) + "</code></pre>" : ""; }
  function member(id) { for (var i = 0; i < DATA.members.length; i++) if (DATA.members[i].id === id) return DATA.members[i]; return null; }
  /* The guides were reorganised, so each has its own progress key. Udit's topics did not change: his old ticks are carried over once. */
  function pkey(id) { var m = member(id); return m && m.pkey ? m.pkey : id; }
  function doneList(id) { return store.get(pkey(id) + ".done", []); }
  DATA.members.forEach(function (m) {
    if (!m.migrate || store.get(m.pkey + ".done", null) !== null) return;
    var old = store.get(m.id + ".done", []), map = { 1: 1, 5: 2, 4: 3, 3: 4, 7: 7 }, now = [];
    old.forEach(function (n) { if (map[n]) now.push(map[n]); });
    if (old.indexOf(6) >= 0 && old.indexOf(8) >= 0) now.push(8);
    if (old.length) store.set(m.pkey + ".done", now);
  });
  function setTitle(t) { document.title = t ? t + " · FA4 Prep" : "FA4 Invoice Auditor: Team Preparation"; }
  function list(items, cls) { return "<ul" + (cls ? ' class="' + cls + '"' : "") + ">" + items.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>"; }
  function more(title, body) { return '<details class="more"><summary>' + title + '</summary><div class="body">' + body + "</div></details>"; }

  /* ---------- theme ---------- */
  var themeBtn = document.getElementById("themeBtn");
  function themeIcon() {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    themeBtn.textContent = dark ? "☀" : "☾";
    themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  }
  themeBtn.addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("fa4prep.theme", next); } catch (e) {}
    themeIcon();
  });
  themeIcon();

  /* ---------- home ---------- */
  function renderHome() {
    setTitle("");
    document.getElementById("progressWrap").hidden = true;
    document.getElementById("menuBtn").hidden = true;
    var c = DATA.common;
    var cards = DATA.members.map(function (m) {
      var done = doneList(m.id), n = done.length, base = "#/m/" + m.id + "/";
      var next = 1; while (done.indexOf(next) >= 0 && next < 8) next++;
      return '<article class="mcard ' + PCLASS[m.id] + '"><h2><a href="' + base + (n ? next : 1) + '">' + esc(m.name) + '</a></h2><p class="fc">' + esc(m.focus) +
        '</p><div class="pg"><span class="progress"><span class="progress-bar" style="display:block;width:' + (n / 8 * 100) + '%"></span></span>' + n + " / 8</div>" +
        '<p class="go"><a href="' + base + (n ? next : 1) + '">' + (n === 8 ? "Review again" : n ? "Continue" : "Start") + ' →</a><span>about ' + m.share + "%</span></p></article>";
    }).join("");
    var life = '<ol class="lifecycle">' + c.lifecycle.map(function (s) {
      return "<li" + (s[2] ? ' class="human"' : "") + "><b>" + s[0] + "</b><span>" + s[1] + "</span></li>";
    }).join("") + "</ol>";
    var order = '<ol class="order">' + c.order.map(function (o) {
      var m = member(o[1]);
      return '<li class="' + PCLASS[o[1]] + '"><span class="t">' + o[0] + '</span><a class="who" href="#/m/' + o[1] + '/8">' + esc(m.name) + "</a><p>" + o[2] + "</p></li>";
    }).join("") + "</ol>";
    app.innerHTML = '<main class="home"><h1>' + c.title + '</h1><p class="lead">' + c.lead + "</p>" +
      '<section aria-label="Team members"><div class="mcards">' + cards + "</div></section>" +
      '<p class="sharedlink"><a href="#/shared"><b>Shared preparation →</b></a> Architecture, containers, databases, recovery, human review and final checks. Everyone needs this.</p>' +
      "<h2>Presentation order</h2><p>" + c.orderLead + "</p>" + order +
      "<h2>What our project does</h2>" + c.about + life + '<p class="muted">' + c.lifeNote + "</p>" +
      "<h2>Architecture</h2><p>" + c.archLead + "</p>" + window.FA4Arch.html() + "</main>";
    window.FA4Arch.bind(app);
  }

  /* ---------- section renderers ---------- */
  var R = {};

  R.responsible = function (m) {
    var r = m.resp, base = "#/m/" + m.id + "/";
    return '<p class="intro-lead">' + r.lead + "</p>" +
      '<div class="routes"><a href="' + base + '8"><b>Quick revision</b><span>10 minutes: script and cheat sheet</span></a><a href="' + base + '2"><b>Core preparation</b><span>Sections 2, 3, 6 and 7</span></a><a href="' + base + '4"><b>Deep dive</b><span>Code, file by file</span></a></div>' +
      "<h2>What you explain</h2>" + r.what + "<h2>Why it matters</h2>" + r.why + "<h2>How it works, in short</h2>" + r.how +
      '<h2>Your topics</h2><ul class="owns">' + r.owns.map(function (o) { return "<li><b>" + o[0] + "</b><span>" + o[1] + "</span></li>"; }).join("") + "</ul>" +
      '<h2>Not yours</h2><p>If a question goes here, answer in one sentence and hand it over.</p><ul class="bounds">' + r.bounds.map(function (b) {
        var h = b[1].indexOf("shared:") === 0 ? "#/shared/" + b[1].slice(7) : "#/m/" + b[1];
        return '<li><a href="' + h + '">' + b[0] + "</a> <span>" + b[2] + "</span></li>";
      }).join("") + "</ul>" +
      "<h2>By the end you can</h2>" + list(r.goals) + (r.note ? '<div class="note">' + r.note + "</div>" : "");
  };

  function readingList(m) {
    return '<ol class="reading">' + m.files.map(function (f) {
        var link = typeof f.see === "number" ? "#/m/" + m.id + "/4/" + f.see : null;
        return '<li><div><div class="row"><span class="path">' + esc(f.path) + '</span><span class="tag' + (f.essential ? " ess" : "") + '">' + (f.essential ? "Essential" : "Optional") + "</span></div>" +
          "<p>" + f.purpose + '</p><p class="meta"><b>Functions:</b> ' + f.fns + '</p><p class="meta"><b>Lines:</b> ' + f.lines + "</p>" +
          (link ? '<p class="meta"><a href="' + link + '">Go to the walkthrough →</a></p>' : "") + "</div></li>";
      }).join("") + "</ol>";
  }

  function walkHTML(w, k, h) {
    return '<section class="walk" id="w-' + k + '"><' + h + ">" + w.title + "</" + h + '><div class="file">' + esc(w.file) + "</div>" +
      "<p>" + w.purpose + "</p><h4>How it works</h4><ol class=\"how\">" + w.steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ol>" +
      (w.example ? '<div class="example"><b>Example</b>' + w.example + "</div>" : "") +
      '<dl class="io"><dt>Input</dt><dd>' + w.input + "</dd><dt>Output</dt><dd>" + w.output + "</dd>" + (w.fails ? "<dt>If it fails</dt><dd>" + w.fails + "</dd>" : "") + "</dl>" +
      "<h4>Important functions</h4><div class=\"fns\">" + w.fns.map(function (f) { return "<div><code>" + esc(f[0]) + "</code> " + f[1] + "</div>"; }).join("") + "</div>" +
      (w.tech || w.code ? more("Technical details" + (w.code ? " and code" : ""), (w.tech || "") + codeBlock(w.code)) : "") +
      '<p class="takeaway"><b>Remember:</b> ' + w.takeaway + "</p></section>";
  }
  R.walk = function (m) {
    return "<p>One entry per file, in reading order. Each starts in plain English. Code is under <i>Technical details</i>. Line numbers refer to the FA4 source as it was when this guide was first written.</p>" +
      more("Reading list: which files and lines to open (about " + m.readMins + " minutes)", readingList(m)) +
      '<ul class="jump">' + m.walk.map(function (w, k) { return '<li><a href="#/m/' + m.id + "/4/" + k + '">' + w.title + "</a></li>"; }).join("") + "</ul>" +
      m.walk.map(function (w, k) { return walkHTML(w, k, "h2"); }).join("");
  };

  /* ---------- diagrams: sequence, connections, tree, and the step flow below ---------- */
  function seqHTML(rows) {
    return '<ol class="seq">' + rows.map(function (r) {
      return "<li" + (r[5] ? ' class="reply"' : "") + '><div class="hop"><b>' + r[0] + '</b><i aria-label="' + (r[5] ? "replies to" : "calls") + '"></i><b>' + r[1] + '</b></div><div class="msg"><code>' + esc(r[2]) + "</code>" + (r[4] ? "<span>" + esc(r[4]) + "</span>" : "") + "</div></li>";
    }).join("") + "</ol>";
  }
  function linksHTML(rows) {
    return '<ul class="links">' + rows.map(function (r) {
      return "<li><b>" + r[0] + '</b><span class="lk"><em>' + r[1] + '</em><i aria-label="to"></i></span><b>' + r[2] + "</b></li>";
    }).join("") + "</ul>";
  }
  function treeHTML(rows) {
    return '<ul class="tree">' + rows.map(function (r) {
      return '<li style="--d:' + r[0] + '"' + (r[1].indexOf("guardrail") === 0 ? ' class="guard"' : "") + "><code>" + esc(r[1]) + "</code><span>" + esc(r[2]) + "</span></li>";
    }).join("") + "</ul>";
  }
  function diagram(f) {
    return f.seq ? seqHTML(f.seq) : f.links ? linksHTML(f.links) : f.tree ? treeHTML(f.tree) : flowHTML(f.nodes);
  }
  function flowHTML(nodes) {
    return '<div class="fseq">' + nodes.map(function (n) { return '<div class="fi">' + nodeHTML(n) + "</div>"; }).join("") + "</div>";
  }
  function nodeHTML(n) {
    if (n.branch) {
      return '<div class="fbranch" style="--n:' + n.branch.length + '">' + n.branch.map(function (b) {
        return '<div class="col"><div class="blabel">' + b.label + "</div>" + flowHTML(b.nodes) + "</div>";
      }).join("") + "</div>";
    }
    if (n.loop) return '<div class="floop">↺ ' + n.loop + "</div>";
    if (n.end) return '<div class="fend ' + (n.kind || "") + '">' + n.end + (n.sub ? "<small>" + n.sub + "</small>" : "") + "</div>";
    return '<details class="fnode' + (n.kind ? " " + n.kind : "") + '"><summary><span class="ft">' + n.t + "</span>" + (n.tech ? '<span class="tech">' + n.tech + "</span>" : "") +
      '</summary><div class="body">' + (n.d || "") + "</div></details>";
  }
  var FLOWTOOLS = '<div class="flowtools"><button class="btn ghost small" data-tech aria-pressed="false">Show technical names</button>' +
    '<button class="btn ghost small" data-expand="open">Expand all steps</button><button class="btn ghost small" data-expand="close">Collapse all</button></div>' +
    '<p class="flegend">Orange edge = a guardrail check. Grey edge = data is stored. ↺ = back to an earlier step.</p>';
  function flowSection(f, h) {
    return '<section class="pflow"><' + h + ">" + f.title + "</" + h + ">" + (f.intro ? "<p>" + f.intro + "</p>" : "") + diagram(f) + (f.after ? '<div class="note">' + f.after + "</div>" : "") + "</section>";
  }
  R.flow = function (m) {
    return "<p>The real path through our code. Open any step to see what happens there.</p>" + FLOWTOOLS + m.flows.map(function (f) { return flowSection(f, "h2"); }).join("");
  };

  var KIND = { "Required": ["fa4", "Asked for in the brief"], "FA3 base": ["fa3", "Existing FA3 work"], "Extra": ["", "Project enhancement"], "Confirm": ["conf", "Check in the brief"] };
  function compareHTML(rows) {
    return '<div class="cmp"><div class="h">Topic</div><div class="h">FA3 baseline</div><div class="h">FA4 implementation</div><div class="h">Status</div>' + rows.map(function (r) {
      var k = KIND[r[3]];
      return '<div class="area">' + r[0] + '</div><div class="fa3c">' + r[1] + '</div><div class="fa4c">' + r[2] + (r[4] ? '<span class="xtra">Also: ' + r[4] + "</span>" : "") + '</div><div class="st"><span class="tag ' + k[0] + '">' + k[1] + "</span></div>";
    }).join("") + "</div>";
  }
  R.compare = function (m) {
    return "<p>Say precisely what is new. The FA3 column was checked against our FA3 code walkthrough documents.</p>" + compareHTML(m.compare) +
      '<div class="note warn"><b>Check in the brief</b> means the change is in the FA4 code, but this guide does not record whether the FA4 PDF asks for it. Read that line in the PDF before you call it a requirement. <a href="#/shared/baseline">Shared parts and final checks →</a></div>';
  };

  R.demo = function (m) {
    var d = m.demo;
    return '<div class="note"><b>Before you start:</b> ' + d.prep + '</div><ol class="demo">' + d.steps.map(function (s) {
      return "<li><p><b>Do</b>" + s[0] + "</p><p><b>They see</b>" + s[1] + "</p><p><b>Say</b>" + s[2] + "</p></li>";
    }).join("") + "</ol><h2>If something goes wrong</h2><p>" + d.backup + "</p>";
  };

  R.concepts = function (m) {
    return "<p>Start here if the topic is new to you. Each idea builds on the one before it.</p>" +
      m.concepts.map(function (c) {
        return '<div class="term"><h3>' + c.name + "</h3><dl><dt>What</dt><dd>" + c.what + "</dd><dt>Why</dt><dd>" + c.why + "</dd><dt>How we use it</dt><dd>" + c.how + "</dd>" +
          (c.ex ? "<dt>Example</dt><dd>" + c.ex + "</dd>" : "") + "</dl></div>";
      }).join("") +
      "<h2>Often confused</h2><p>Learn the one-line rule under each pair.</p><div class=\"pairs\">" +
      m.confused.map(function (p) {
        return '<div class="pair"><h3>' + p.a + " vs " + p.b + '</h3><div class="vs"><div><b>' + p.a + "</b>" + p.ad + "</div><div><b>" + p.b + "</b>" + p.bd + '</div></div><p class="rule"><b>Rule:</b> ' + p.rule + "</p></div>";
      }).join("") + "</div>";
  };

  function scriptHTML(m) {
    var p = m.present;
    return "<h2>Speaking script <small>" + p.slot + "</small></h2><p>" + p.intro + " Use the points as your guide and the script only to practise.</p>" +
      p.segs.map(function (s) {
        return '<div class="seg"><div class="time">' + s.time + "</div><div><h3>" + s.topic + "</h3>" + list(s.points) + (s.say ? '<p class="say">' + s.say + "</p>" : "") + "</div></div>";
      }).join("") + "<h3>Delivery tips</h3>" + list(p.tips);
  }

  var VCATS = [["F", "Fundamentals", "the ideas behind your topic"], ["I", "Our implementation", "how our code does it"],
    ["R", "Technical reasoning", "why we chose this design"], ["L", "Failure handling and limitations", "what goes wrong and what we did about it"]];
  function vivaHTML(viva) {
    var n = 0;
    return '<div class="viva-tools"><button class="btn ghost small" data-viva="open">Show all answers</button><button class="btn ghost small" data-viva="close">Hide all answers</button></div>' +
      VCATS.map(function (c) {
        var qs = viva.filter(function (v) { return v[0] === c[0]; });
        if (!qs.length) return "";
        return '<section class="vgroup"><h2>' + c[1] + "<small>" + c[2] + "</small></h2>" + qs.map(function (v) {
          n++;
          return '<details class="vq"><summary><span class="qn">Q' + n + "</span><span>" + v[1] + '</span></summary><div class="body"><p class="short">' + v[2] + "</p>" +
            (v[3] ? '<p class="detail">' + v[3] + "</p>" : "") +
            (v[4] ? '<details class="fup"><summary><b>Follow-up:</b> ' + v[4][0] + "</summary><p>" + v[4][1] + "</p></details>" : "") + "</div></details>";
        }).join("") + "</section>";
      }).join("");
  }
  R.viva = function (m) {
    return "<p>" + m.viva.length + " questions. Say your answer out loud, then open the question to check. Some have a harder follow-up inside.</p>" + vivaHTML(m.viva);
  };

  R.revision = function (m) {
    var r = m.rev, ticked = store.get(m.pkey + ".rev", []);
    function checks(items, base) {
      return '<ul class="checklist">' + items.map(function (x, i) {
        var id = base + i;
        return '<li><input type="checkbox" id="rev' + id + '" data-rev="' + id + '"' + (ticked.indexOf(id) >= 0 ? " checked" : "") + '><label for="rev' + id + '">' + x + "</label></li>";
      }).join("") + "</ul>";
    }
    return '<p><a href="#cheat" data-jump="cheat">Skip to the cheat sheet ↓</a></p>' + scriptHTML(m) + '<h2 id="cheat">Cheat sheet</h2><p>Tick what you can say without looking.</p>' +
      '<div class="revgrid">' +
      '<div class="revbox"><h3>Must know</h3>' + checks(r.essentials, 0) + "</div>" +
      '<div class="revbox"><h3>Files and functions</h3><table>' + r.files.map(function (f) { return "<tr><td><code>" + esc(f[0]) + "</code></td><td>" + f[1] + "</td></tr>"; }).join("") + "</table></div>" +
      '<div class="revbox wide"><h3>' + r.walkTitle + "</h3><ol>" + r.walk.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol></div>" +
      '<div class="revbox"><h3>Before the demo</h3>' + checks(r.demo, 100) + "</div>" +
      '<div class="revbox"><h3>Common mistakes to avoid</h3>' + list(r.mistakes, "mistakes") + "</div>" +
      '<div class="revbox"><h3>Numbers to remember</h3>' + list(r.numbers) + "</div></div>";
  };

  function bindTools() {
    app.querySelectorAll("[data-viva]").forEach(function (b) {
      b.addEventListener("click", function () {
        var open = b.getAttribute("data-viva") === "open";
        app.querySelectorAll(".vq").forEach(function (d) { d.open = open; });
      });
    });
    app.querySelectorAll("[data-expand]").forEach(function (b) {
      b.addEventListener("click", function () {
        var open = b.getAttribute("data-expand") === "open";
        app.querySelectorAll(".fnode").forEach(function (d) { d.open = open; });
      });
    });
    var techBtn = app.querySelector("[data-tech]");
    if (techBtn) {
      var apply = function (on) { app.querySelector(".content").classList.toggle("show-tech", on); techBtn.setAttribute("aria-pressed", String(on)); };
      apply(store.get("tech", false));
      techBtn.addEventListener("click", function () { var on = techBtn.getAttribute("aria-pressed") !== "true"; store.set("tech", on); apply(on); });
    }
  }

  /* ---------- shared preparation ---------- */
  function renderShared(anchor) {
    var S = DATA.shared;
    setTitle("Shared preparation");
    document.getElementById("progressWrap").hidden = true;
    document.getElementById("menuBtn").hidden = false;
    function table(head, rows) { return '<div class="tw"><table><tr>' + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr>" + rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>"; }
    function deep(k, t) { return more(t, walkHTML(S.walks[k], "s-" + k, "h3")); }
    function pairs(list) { return '<div class="pairs">' + list.map(function (p) { return '<div class="pair"><h3>' + p.a + " vs " + p.b + '</h3><p class="rule">' + p.rule + "</p></div>"; }).join("") + "</div>"; }
    var P = [
      ["architecture", "Architecture and containers", "<p>Docker Compose starts six containers. Most of what we talk about, such as the MCP server and the ADK agents, is <b>not</b> a container. It runs inside <code>agent</code>.</p>" + window.FA4Arch.containers() + "<h3>Who talks to whom</h3>" + linksHTML(S.links)],
      ["processing", "End-to-end invoice processing", FLOWTOOLS + flowSection(S.flows.ingest, "h3")],
      ["workflow", "The LangGraph workflow", "<p>LangGraph runs steps as a graph with shared state. A new file goes through extract → translate → parse. A re-validation starts at load_extracted instead. Both then run apply_corrections → validate_data → validate_business → report → index. The graph has nine steps in total: a new file runs eight, a re-validation six.</p>" + deep("graph", "Code: the audit graph") + deep("startup", "Code: start-up wiring")],
      ["storage", "PostgreSQL, Qdrant and Redis", table(["Store", "Holds", "Why"], S.stores)],
      ["erp", "The mock ERP boundary", "<p>The ERP stands in for a company's real purchasing system. It is a separate FastAPI service with purchase orders, vendors and SKUs. The audit reaches it only over HTTP, through the <code>Business-Validation</code> tool. It was built in FA3 and did not change.</p>"],
      ["review", "Human review", "<p>Findings lead to a recommendation: approve, review or reject. A flagged invoice waits in the Review Queue. A reviewer corrects values and runs the checks again, up to 3 times, or recommends rejection. The final decision is always a person's. Overriding a recommendation needs a reason.</p><p>Each re-validation has its own thread, <code>invoice-&lt;id&gt;-run-&lt;n&gt;</code>, so earlier runs stay readable.</p>"],
      ["recovery", "Checkpointing and recovery", '<div class="note warn">All of this was already in FA3. The one FA4 change is that the saver now builds on LangGraph\'s official <code>PostgresSaver</code>.</div>' + flowSection(S.flows.recovery, "h3") + deep("saver", "Code: where checkpoints are stored") + deep("monitor", "Code: folder monitor and recovery") + flowSection(S.flows.progress, "h3") + deep("progress", "Code: live progress") + deep("steps", "Code: live steps for questions")],
      ["baseline", "FA3 and FA4: shared parts", compareHTML(S.compare)],
      ["checks", "Assessment criteria and final checks", '<div class="note warn"><b>Official criteria:</b> read them in the FA4 PDF. They are not copied here, because this site is public and the wording must be exact.</div><h3>Run these before the evaluation</h3>' + table(["Check", "How", "You should see"], S.checks) + "<h3>Settle an FA3 or FA4 question from Git</h3><p>Run these in the Invoice Auditor repository.</p>" + S.git.map(function (g) { return "<h4>" + g[0] + "</h4><pre><code>" + esc(g[1]) + "</code></pre>"; }).join("")],
      ["confused", "Often confused", pairs(S.confused)],
      ["viva", "Shared viva questions", vivaHTML(S.viva)]
    ];
    app.innerHTML = '<div class="layout"><aside class="sidebar" id="sidebar" aria-label="Topics"><div class="switch"><b>Shared preparation</b><p class="focus">For all four members</p></div><nav><ol>' + P.map(function (p) {
      return '<li><a href="#/shared/' + p[0] + '" data-topic="' + p[0] + '"' + (p[0] === anchor ? ' class="active"' : "") + ">" + p[1] + "</a></li>";
    }).join("") + '</ol></nav><a class="back" href="#/">← Home page</a></aside><div class="scrim" id="scrim"></div><main class="content shared"><h1>' + S.title + '</h1><p class="intro-lead">' + S.lead + "</p>" +
      P.map(function (p) { return '<section id="t-' + p[0] + '"><h2>' + p[1] + "</h2>" + p[2] + "</section>"; }).join("") + "</main></div>";
    bindTools();
    document.getElementById("scrim").addEventListener("click", closeMenu);
    app.querySelectorAll(".sidebar a").forEach(function (a) { a.addEventListener("click", closeMenu); });
    var t = anchor && document.getElementById("t-" + anchor);
    if (t) t.scrollIntoView(); else window.scrollTo(0, 0);
  }

  /* ---------- member page ---------- */
  function renderMember(m, n, anchor) {
    n = Math.min(Math.max(n || 1, 1), SECTIONS.length);
    var key = SECTIONS[n - 1][0], done = doneList(m.id);
    setTitle(m.name + ": " + SECTIONS[n - 1][1]);
    var nav = SECTIONS.map(function (s, i) {
      var ok = done.indexOf(i + 1) >= 0;
      return '<li><a href="#/m/' + m.id + "/" + (i + 1) + '"' + (i + 1 === n ? ' class="active" aria-current="page"' : "") + '><span class="num' + (ok ? " ok" : "") + '" aria-label="' + (ok ? "completed" : "section " + (i + 1)) + '">' + (ok ? "✓" : i + 1) + "</span>" + s[1] + "</a></li>";
    }).join("");
    var opts = DATA.members.map(function (x) { return '<option value="' + x.id + '"' + (x.id === m.id ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("");
    var prev = n > 1 ? '<a href="#/m/' + m.id + "/" + (n - 1) + '"><small>← Previous</small>' + SECTIONS[n - 2][1] + "</a>" : "";
    var next = n < SECTIONS.length ? '<a class="next" href="#/m/' + m.id + "/" + (n + 1) + '"><small>Next →</small>' + SECTIONS[n][1] + "</a>"
      : '<a class="next" href="#/"><small>Finished</small>Back to the home page</a>';
    app.innerHTML = '<div class="layout"><aside class="sidebar ' + PCLASS[m.id] + '" id="sidebar" aria-label="Sections"><div class="switch"><label for="who">Member</label><select id="who">' + opts +
      '</select><p class="focus">' + esc(m.focus) + "</p></div><nav><ol>" + nav + '</ol></nav><a class="back" href="#/shared">Shared preparation</a><a class="back" href="#/">← Home page</a></aside><div class="scrim" id="scrim"></div>' +
      '<main class="content"><div class="eyebrow">' + esc(m.name) + " · Section " + n + " of 8</div><h1>" + SECTIONS[n - 1][1] + "</h1>" + R[key](m) +
      '<label class="complete"><input type="checkbox" id="doneBox"' + (done.indexOf(n) >= 0 ? " checked" : "") + "> I have finished this section</label><nav class=\"pager\" aria-label=\"Previous and next section\">" + prev + next + "</nav></main></div>";
    updateProgress(m);
    document.getElementById("menuBtn").hidden = false;
    document.getElementById("who").addEventListener("change", function (e) { location.hash = "#/m/" + e.target.value + "/" + n; });
    document.getElementById("doneBox").addEventListener("change", function (e) {
      var d = doneList(m.id).filter(function (x) { return x !== n; });
      if (e.target.checked) d.push(n);
      store.set(m.pkey + ".done", d);
      var y = window.scrollY;
      renderMember(m, n);
      window.scrollTo(0, y);
    });
    bindTools();
    app.querySelectorAll("[data-jump]").forEach(function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); document.getElementById(a.getAttribute("data-jump")).scrollIntoView(); });
    });
    app.querySelectorAll("[data-rev]").forEach(function (box) {
      box.addEventListener("change", function () {
        var i = +box.getAttribute("data-rev"), t = store.get(m.pkey + ".rev", []).filter(function (x) { return x !== i; });
        if (box.checked) t.push(i);
        store.set(m.pkey + ".rev", t);
      });
    });
    document.getElementById("scrim").addEventListener("click", closeMenu);
    app.querySelectorAll(".sidebar a").forEach(function (a) { a.addEventListener("click", closeMenu); });
    var target = anchor != null ? document.getElementById("w-" + anchor) : null;
    if (target) {
      target.scrollIntoView();
      target.classList.add("flash");
    } else window.scrollTo(0, 0);
  }
  function updateProgress(m) {
    var d = doneList(m.id).length;
    document.getElementById("progressWrap").hidden = false;
    document.getElementById("progressBar").style.width = (d / SECTIONS.length * 100) + "%";
    document.getElementById("progressText").textContent = d + " / 8 sections";
  }
  function closeMenu() {
    var s = document.getElementById("sidebar"), c = document.getElementById("scrim");
    if (s) s.classList.remove("open");
    if (c) c.classList.remove("open");
    document.getElementById("menuBtn").setAttribute("aria-expanded", "false");
  }
  document.getElementById("menuBtn").addEventListener("click", function () {
    var s = document.getElementById("sidebar"), c = document.getElementById("scrim");
    if (!s) return;
    var open = !s.classList.contains("open");
    s.classList.toggle("open", open); c.classList.toggle("open", open);
    this.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });

  /* ---------- router ---------- */
  function route() {
    var parts = location.hash.replace(/^#\/?/, "").split("/");
    var m = parts[0] === "m" ? member(parts[1]) : null;
    if (m) {
      var n = parseInt(parts[2], 10), k = parseInt(parts[3], 10);
      renderMember(m, n, n === 4 && !isNaN(k) ? k : null);
    } else if (parts[0] === "shared") {
      renderShared(parts[1]);
    } else {
      renderHome();
      window.scrollTo(0, 0);
    }
  }
  window.addEventListener("hashchange", route);
  route();
})();
