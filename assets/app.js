/* FA4 preparation guide: hash router, rendering, local progress and theme. No dependencies.
   Routes: #/  ·  #/m/<member id>/<section 1-8>  ·  #/m/<member id>/3/<walkthrough entry> (opens one file's walkthrough). */
(function () {
  "use strict";
  var DATA = window.FA4;
  var SECTIONS = [
    ["responsible", "Your responsibilities"],
    ["files", "Files to read"],
    ["walk", "File walkthrough"],
    ["flow", "Execution flow"],
    ["concepts", "Key concepts"],
    ["present", "Presentation"],
    ["viva", "Viva questions"],
    ["revision", "Quick revision"]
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
  function doneList(id) { return store.get(id + ".done", []); }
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
      var done = doneList(m.id), n = done.length;
      var next = 1; while (done.indexOf(next) >= 0 && next < 8) next++;
      return '<a class="mcard ' + PCLASS[m.id] + '" href="#/m/' + m.id + "/" + (n ? next : 1) + '"><span class="nm">' + esc(m.name) + '</span><span class="fc">' + esc(m.focus) +
        '</span><span class="pg"><span class="progress"><span class="progress-bar" style="display:block;width:' + (n / 8 * 100) + '%"></span></span>' + n + " / 8</span>" +
        '<span class="go">' + (n === 8 ? "Review again →" : n ? "Continue →" : "Start →") + "</span></a>";
    }).join("");
    var life = '<ol class="lifecycle">' + c.lifecycle.map(function (s) {
      return "<li" + (s[2] ? ' class="human"' : "") + "><b>" + s[0] + "</b><span>" + s[1] + "</span></li>";
    }).join("") + "</ol>";
    var cmp = '<div class="cmp"><div class="h">Area</div><div class="h">FA3 already had</div><div class="h">FA4 added</div>' + c.compare.map(function (r) {
      return '<div class="area">' + r[0] + '</div><div class="fa3c">' + r[1] + '</div><div class="fa4c">' + list(r[2]) + "</div>";
    }).join("") + "</div>";
    var order = '<ol class="order">' + c.order.map(function (o) {
      var m = member(o[1]);
      return '<li class="' + PCLASS[o[1]] + '"><span class="t">' + o[0] + '</span><a class="who" href="#/m/' + o[1] + '/6">' + esc(m.name) + "</a><p>" + o[2] + "</p></li>";
    }).join("") + "</ol>";
    app.innerHTML = '<main class="home"><h1>' + c.title + '</h1><p class="lead">' + c.lead + "</p>" +
      '<section aria-label="Team members"><div class="mcards">' + cards + "</div><p class=\"muted\" style=\"font-size:14px\">" + c.cardNote + "</p></section>" +
      "<h2>What our project does</h2>" + c.about + life + c.lifeNote +
      "<h2>FA3 compared with FA4</h2>" + c.compareLead + cmp +
      "<h2>Architecture</h2>" + c.archLead + window.FA4Arch.html() +
      "<h2>Presentation order</h2>" + c.orderLead + order + c.running + "</main>";
    window.FA4Arch.bind(app);
  }

  /* ---------- section renderers ---------- */
  var R = {};

  R.responsible = function (m) {
    var r = m.resp;
    return '<p class="intro-lead">' + r.lead + "</p>" +
      '<div class="wwh"><div><h3>What you explain</h3>' + r.what + "</div><div><h3>Why it matters</h3>" + r.why + "</div><div><h3>How it works, in short</h3>" + r.how + "</div></div>" +
      '<h2>Your topics</h2><ul class="owns">' + r.owns.map(function (o) { return "<li><b>" + o[0] + "</b><span>" + o[1] + "</span></li>"; }).join("") + "</ul>" +
      "<h2>New in FA4, or already in FA3?</h2><table><tr><th>Part</th><th>Status</th></tr>" + r.status.map(function (s) {
        return "<tr><td>" + s[0] + '</td><td><span class="tag ' + (s[1] === "FA3" ? "fa3" : "fa4") + '">' + s[1] + "</span>" + (s[2] ? " " + s[2] : "") + "</td></tr>";
      }).join("") + "</table>" +
      "<h2>By the end you can</h2>" + list(r.goals) + (r.note ? '<div class="note">' + r.note + "</div>" : "") +
      '<p class="muted">Core reading time: about ' + m.readMins + " minutes for the essential files.</p>";
  };

  R.files = function (m) {
    return "<p>Read the files in this order. Line numbers refer to the final FA4 source. Read only the ranges listed.</p>" +
      '<p class="muted"><span class="tag ess">Essential</span> needed for your presentation. <span class="tag">Optional</span> only for deeper viva questions.</p>' +
      '<ol class="reading">' + m.files.map(function (f) {
        var link = typeof f.see === "number" ? "#/m/" + m.id + "/3/" + f.see : null;
        return '<li><div><div class="row"><span class="path">' + esc(f.path) + '</span><span class="tag' + (f.essential ? " ess" : "") + '">' + (f.essential ? "Essential" : "Optional") + "</span></div>" +
          "<p>" + f.purpose + '</p><p class="meta"><b>Functions:</b> ' + f.fns + '</p><p class="meta"><b>Lines:</b> ' + f.lines + "</p>" +
          (link ? '<p class="meta"><a href="' + link + '">Open the walkthrough for this file →</a></p>' : "") + "</div></li>";
      }).join("") + "</ol>";
  };

  R.walk = function (m) {
    return "<p>One entry per file, in reading order. Each starts in plain English. The code is inside <i>Technical details</i>, for when you want it.</p>" +
      m.walk.map(function (w, k) {
        return '<section class="walk" id="w-' + k + '"><h2>' + w.title + '</h2><div class="file">' + esc(w.file) + "</div>" +
          "<p>" + w.purpose + "</p><h4>How it works</h4><ol class=\"how\">" + w.steps.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ol>" +
          (w.example ? '<div class="example"><b>Example</b>' + w.example + "</div>" : "") +
          '<div class="io"><div><b>Input</b>' + w.input + "</div><div><b>Output</b>" + w.output + "</div></div>" +
          "<h4>Important functions</h4><div class=\"fns\">" + w.fns.map(function (f) { return "<div><code>" + esc(f[0]) + "</code> " + f[1] + "</div>"; }).join("") + "</div>" +
          (w.tech || w.code ? more("Technical details" + (w.code ? " and code" : ""), (w.tech || "") + codeBlock(w.code)) : "") +
          '<p class="takeaway"><b>Viva takeaway:</b> ' + w.takeaway + "</p></section>";
      }).join("");
  };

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
  R.flow = function (m) {
    var tech = store.get("tech", false);
    return "<p>Each box is one step in plain words. Open a step for what happens in the code, or switch on technical names to see the function behind every step.</p>" +
      '<div class="flowtools"><button class="btn ghost small" data-tech aria-pressed="' + tech + '">Show technical names</button>' +
      '<button class="btn ghost small" data-expand="open">Expand all steps</button><button class="btn ghost small" data-expand="close">Collapse all</button></div>' +
      '<p class="flegend">Orange edge = a guardrail check. Grey edge = data is stored. ↺ = the flow goes back to an earlier step.</p>' +
      m.flows.map(function (f) {
        return '<section class="pflow"><h2>' + f.title + "</h2>" + (f.intro ? "<p>" + f.intro + "</p>" : "") + flowHTML(f.nodes) + (f.after ? '<div class="note">' + f.after + "</div>" : "") + "</section>";
      }).join("");
  };

  R.concepts = function (m) {
    return "<p>Short definitions in the order you will need them. Each ends with an example from our project.</p>" +
      m.concepts.map(function (c) {
        return '<div class="term"><h3>' + c.name + "</h3><dl><dt>What</dt><dd>" + c.what + "</dd><dt>Why</dt><dd>" + c.why + "</dd><dt>How we use it</dt><dd>" + c.how + "</dd>" +
          (c.ex ? "<dt>Example</dt><dd>" + c.ex + "</dd>" : "") + "</dl></div>";
      }).join("") +
      "<h2>Often confused</h2><p>Examiners like to ask about the difference between these. Learn the one-line rule under each.</p><div class=\"pairs\">" +
      m.confused.map(function (p) {
        return '<div class="pair"><h3>' + p.a + " vs " + p.b + '</h3><div class="vs"><div><b>' + p.a + "</b>" + p.ad + "</div><div><b>" + p.b + "</b>" + p.bd + '</div></div><p class="rule"><b>Rule:</b> ' + p.rule + "</p></div>";
      }).join("") + "</div>";
  };

  R.present = function (m) {
    var p = m.present;
    return "<p>" + p.intro + "</p>" + (p.prep ? '<div class="note"><b>Before you start:</b> ' + p.prep + "</div>" : "") +
      p.segs.map(function (s) {
        return '<div class="seg"><div class="time">' + s.time + "</div><div><h3>" + s.topic + "</h3>" + list(s.points) +
          (s.demo ? '<p class="demo"><b>Show:</b> ' + s.demo + "</p>" : "") + (s.expect ? '<p class="expect"><b>They should see:</b> ' + s.expect + "</p>" : "") +
          (s.say ? more("Optional script", '<p class="say">' + s.say + "</p>") : "") + "</div></div>";
      }).join("") + "<h2>Delivery tips</h2>" + list(p.tips);
  };

  var VCATS = [["F", "Fundamentals", "the ideas behind your topic"], ["I", "Our implementation", "how our code does it"],
    ["R", "Technical reasoning", "why we chose this design"], ["L", "Failure handling and limitations", "what goes wrong and what we did about it"]];
  R.viva = function (m) {
    var n = 0;
    return "<p>Say your answer out loud first, then open the question to check. Each answer starts with the short version. The detail underneath is for follow-up questions.</p>" +
      '<div class="viva-tools"><button class="btn ghost small" data-viva="open">Show all answers</button><button class="btn ghost small" data-viva="close">Hide all answers</button></div>' +
      VCATS.map(function (c) {
        var qs = m.viva.filter(function (v) { return v[0] === c[0]; });
        if (!qs.length) return "";
        return '<section class="vgroup"><h2>' + c[1] + "<small>" + c[2] + "</small></h2>" + qs.map(function (v) {
          n++;
          return '<details class="vq"><summary><span class="qn">Q' + n + "</span><span>" + v[1] + '</span></summary><div class="body"><p class="short">' + v[2] + "</p>" +
            (v[3] ? '<p class="detail">' + v[3] + "</p>" : "") + "</div></details>";
        }).join("") + "</section>";
      }).join("");
  };

  R.revision = function (m) {
    var r = m.rev, ticked = store.get(m.id + ".rev", []);
    function checks(items, base) {
      return '<ul class="checklist">' + items.map(function (x, i) {
        var id = base + i;
        return '<li><input type="checkbox" id="rev' + id + '" data-rev="' + id + '"' + (ticked.indexOf(id) >= 0 ? " checked" : "") + '><label for="rev' + id + '">' + x + "</label></li>";
      }).join("") + "</ul>";
    }
    return "<p>A five-minute sheet for just before the presentation. Tick what you can say without looking. Ticks are saved in this browser.</p>" +
      '<div class="revgrid">' +
      '<div class="revbox"><h3>Must know</h3>' + checks(r.essentials, 0) + "</div>" +
      '<div class="revbox"><h3>Files and functions</h3><table>' + r.files.map(function (f) { return "<tr><td><code>" + esc(f[0]) + "</code></td><td>" + f[1] + "</td></tr>"; }).join("") + "</table></div>" +
      '<div class="revbox wide"><h3>' + r.walkTitle + "</h3><ol>" + r.walk.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol></div>" +
      '<div class="revbox"><h3>Likely questions <small>(answers in Viva questions)</small></h3>' + list(r.questions) + "</div>" +
      '<div class="revbox"><h3>Demo checklist</h3>' + checks(r.demo, 100) + "</div>" +
      '<div class="revbox"><h3>Common mistakes to avoid</h3>' + list(r.mistakes, "mistakes") + "</div>" +
      '<div class="revbox"><h3>Numbers to remember</h3>' + list(r.numbers) + "</div></div>";
  };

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
      '</select><p class="focus">' + esc(m.focus) + "</p></div><nav><ol>" + nav + '</ol></nav><a class="back" href="#/">← Home page</a></aside><div class="scrim" id="scrim"></div>' +
      '<main class="content"><div class="eyebrow">' + esc(m.name) + " · Section " + n + " of 8</div><h1>" + SECTIONS[n - 1][1] + "</h1>" + R[key](m) +
      '<label class="complete"><input type="checkbox" id="doneBox"' + (done.indexOf(n) >= 0 ? " checked" : "") + "> I have finished this section</label><nav class=\"pager\" aria-label=\"Previous and next section\">" + prev + next + "</nav></main></div>";
    updateProgress(m);
    document.getElementById("menuBtn").hidden = false;
    document.getElementById("who").addEventListener("change", function (e) { location.hash = "#/m/" + e.target.value + "/" + n; });
    document.getElementById("doneBox").addEventListener("change", function (e) {
      var d = doneList(m.id).filter(function (x) { return x !== n; });
      if (e.target.checked) d.push(n);
      store.set(m.id + ".done", d);
      var y = window.scrollY;
      renderMember(m, n);
      window.scrollTo(0, y);
    });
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
    app.querySelectorAll("[data-rev]").forEach(function (box) {
      box.addEventListener("change", function () {
        var i = +box.getAttribute("data-rev"), t = store.get(m.id + ".rev", []).filter(function (x) { return x !== i; });
        if (box.checked) t.push(i);
        store.set(m.id + ".rev", t);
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
      renderMember(m, n, n === 3 && !isNaN(k) ? k : null);
    } else {
      renderHome();
      window.scrollTo(0, 0);
    }
  }
  window.addEventListener("hashchange", route);
  route();
})();
