/* FA4 preparation guide: hash router, rendering, local progress and theme. No dependencies. */
(function () {
  "use strict";
  var DATA = window.FA4;
  var SECTIONS = [
    ["responsible", "What you are responsible for"],
    ["files", "Files you need to read"],
    ["understand", "Understand each file"],
    ["flow", "The complete execution flow"],
    ["concepts", "Important concepts"],
    ["present", "Presentation preparation"],
    ["viva", "Viva preparation"],
    ["revision", "Final revision"]
  ];
  var app = document.getElementById("app");
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("fa4prep." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("fa4prep." + k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- helpers ---------- */
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  var PY = /(#[^\n]*)|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(def|class|return|if|elif|else|for|while|in|not|and|or|with|as|try|except|finally|raise|import|from|yield|async|await|lambda|None|True|False|is|self|pass|break|continue|SELECT|FROM|WHERE|GRANT|CREATE|ROLE|SCHEMA|SET|TRANSACTION|READ|ONLY|ON|TO)\b|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)(?=\()/g;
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

  /* ---------- theme ---------- */
  var themeBtn = document.getElementById("themeBtn");
  function themeIcon() { themeBtn.textContent = document.documentElement.getAttribute("data-theme") === "dark" ? "☀" : "☾"; }
  themeBtn.addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("fa4prep.theme", next);
    themeIcon();
  });
  themeIcon();

  /* ---------- diagrams ---------- */
  // rows: [{label, steps: [...], note, owner, sub, set}]. A step starting with "db:" is storage, "ai:" an agent or model.
  function chip(x) {
    var cls = "chip", t = x;
    if (x.indexOf("db:") === 0) { cls += " store"; t = x.slice(3); }
    else if (x.indexOf("ai:") === 0) { cls += " agent"; t = x.slice(3); }
    return '<span class="' + cls + '">' + t + "</span>";
  }
  function chartHTML(rows) {
    return '<div class="chart">' + rows.map(function (r) {
      return '<div class="crow' + (r.sub ? " sub" : "") + '"><div class="chead">' + (r.label ? '<span class="clabel">' + r.label + "</span>" : "") +
        (r.owner ? '<span class="owner">' + esc(r.owner) + "</span>" : "") + '</div><div class="csteps' + (r.set ? " set" : "") + '">' +
        r.steps.map(chip).join(r.set ? "" : '<span class="arr" aria-hidden="true">→</span>') + "</div>" +
        (r.note ? '<div class="cnote">' + r.note + "</div>" : "") + "</div>";
    }).join("") + "</div>";
  }
  // tree: [[depth, text, note]]
  function treeHTML(items) {
    return '<div class="tree">' + items.map(function (t) {
      return '<div class="tnode" style="--d:' + t[0] + '"><span class="ttext">' + t[1] + "</span>" + (t[2] ? '<span class="tnote">' + t[2] + "</span>" : "") + "</div>";
    }).join("") + "</div>";
  }

  /* ---------- home ---------- */
  function renderHome() {
    setTitle("");
    document.getElementById("progressWrap").hidden = true;
    document.getElementById("menuBtn").hidden = true;
    var c = DATA.common;
    var cards = DATA.members.map(function (m) {
      var done = doneList(m.id).length;
      return '<article class="card"><h3>' + esc(m.name) + '</h3><div class="role">' + esc(m.theme) + "</div><ul>" +
        m.topics.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + '</ul><div class="meta"><span>' +
        (m.fileCount || m.files.length) + " files</span><span>≈ " + m.readMins + " min core reading</span></div>" +
        (done ? '<p class="done">' + done + " of 8 sections complete</p>" : "") +
        '<a class="btn" href="#/m/' + m.id + '/1">' + (done ? "Continue" : "Start learning") + "</a></article>";
    }).join("");
    app.innerHTML = '<main class="home"><h1>' + c.title + '</h1><p class="lead">' + c.lead + '</p><div class="cards">' + cards + "</div>" + c.overview.replace("{{ARCH}}", chartHTML(c.arch)) + "</main>";
    window.scrollTo(0, 0);
  }

  /* ---------- section renderers ---------- */
  var R = {};
  R.responsible = function (m) {
    return m.intro +
      "<h3>Your topics</h3><ul>" + m.topics.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>" +
      "<h3>New in FA4 or carried over from FA3?</h3><table><tr><th>Part</th><th>Status</th></tr>" +
      m.status.map(function (s) { return "<tr><td>" + s[0] + '</td><td><span class="tag ' + (s[1] === "FA3" ? "fa3" : "fa4") + '">' + s[1] + "</span> " + (s[2] || "") + "</td></tr>"; }).join("") +
      "</table><h3>By the end you should be able to</h3><ul>" + m.goals.map(function (g) { return "<li>" + g + "</li>"; }).join("") + "</ul>";
  };
  R.files = function (m) {
    return "<p>Read these in this order. Line numbers refer to the final FA4 source. Read only the ranges listed; you do not need the whole file.</p>" +
      '<ol class="files">' + m.files.map(function (f) {
        return '<li><div class="path">' + esc(f.path) + ' <span class="tag ' + (f.essential ? "ess" : "opt") + '">' + (f.essential ? "Essential" : "Optional") +
          '</span></div><p class="what">' + f.what + "</p><dl><dt>Focus on</dt><dd>" + f.focus + "</dd><dt>Lines</dt><dd>" + f.lines + "</dd></dl></li>";
      }).join("") + "</ol>";
  };
  R.understand = function (m) {
    return "<p>One block per file, in the same order as the reading list.</p>" + m.details.map(function (d) {
      return '<section class="filecard"><h3>' + esc(d.path) + "</h3><p><b>Why it exists.</b> " + d.why + "</p><p><b>What happens inside.</b> " + d.inside + "</p>" +
        '<div class="io"><div><b>Input</b>' + d.input + "</div><div><b>Processing</b>" + d.process + "</div><div><b>Output</b>" + d.output + "</div></div>" +
        (d.code ? codeBlock(d.code) + (d.codeNote ? '<p class="muted">' + d.codeNote + "</p>" : "") : "") +
        '<p><b>Functions worth knowing</b></p><ul class="fnlist">' + d.fns.map(function (f) { return "<li><code>" + esc(f[0]) + "</code>: " + f[1] + "</li>"; }).join("") + "</ul>" +
        "<p><b>Connects to.</b> " + d.next + "</p>" +
        (d.adv ? '<details class="adv"><summary>Optional detail</summary><div class="body">' + d.adv + "</div></details>" : "") + "</section>";
    }).join("");
  };
  R.flow = function (m) {
    return "<p>Click a step to see what happens in the code.</p>" + m.flows.map(function (fl) {
      return "<h2>" + fl.title + "</h2>" + (fl.intro ? "<p>" + fl.intro + "</p>" : "") + (fl.chart ? chartHTML(fl.chart) : "") + (fl.tree ? treeHTML(fl.tree) : "") +
        '<ol class="flow">' + fl.steps.map(function (s, i) {
          return '<li data-n="' + (i + 1) + '"><details><summary>' + s.t + (s.who ? '<span class="who">' + esc(s.who) + "</span>" : "") +
            '</summary><div class="body">' + s.d + "</div></details></li>";
        }).join("") + "</ol>" + (fl.after || "");
    }).join("");
  };
  R.concepts = function (m) {
    return m.concepts.map(function (c) {
      return '<div class="concept"><h3>' + c.name + "</h3><p><b>What</b>" + c.what + "</p><p><b>Why we use it</b>" + c.why + "</p><p><b>In our project</b>" + c.how + "</p></div>";
    }).join("");
  };
  R.present = function (m) {
    var p = m.script;
    return "<p>" + p.intro + "</p>" + p.steps.map(function (s) {
      return '<div class="script-step"><div class="time">' + s.time + '</div><div><div class="say">' + s.say + "</div>" +
        (s.demo ? '<div class="demo"><b>Show:</b> ' + s.demo + "</div>" : "") + "</div></div>";
    }).join("") + "<h3>Delivery tips</h3><ul>" + p.tips.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>";
  };
  R.viva = function (m) {
    return "<p>Try to answer each question out loud first, then open it to check.</p>" +
      '<div class="viva-tools"><button class="btn secondary" data-viva="open">Show all answers</button><button class="btn secondary" data-viva="close">Hide all answers</button></div>' +
      '<div class="viva">' + m.viva.map(function (v, i) {
        return '<details><summary><span class="qn">Q' + (i + 1) + "</span><span>" + v[0] + '</span></summary><div class="body">' + v[1] + "</div></details>";
      }).join("") + "</div>";
  };
  R.revision = function (m) {
    var ticked = store.get(m.id + ".rev", []);
    return "<p>Tick each item when you can say it without looking. Your ticks are saved in this browser.</p>" +
      '<ul class="checklist">' + m.revision.map(function (r, i) {
        return '<li><input type="checkbox" id="rev' + i + '" data-rev="' + i + '"' + (ticked.indexOf(i) >= 0 ? " checked" : "") + '><label for="rev' + i + '">' + r + "</label></li>";
      }).join("") + "</ul>" + (m.numbers ? "<h3>Numbers to remember</h3>" + m.numbers : "");
  };

  /* ---------- member page ---------- */
  function renderMember(m, n) {
    n = Math.min(Math.max(n || 1, 1), SECTIONS.length);
    var key = SECTIONS[n - 1][0], done = doneList(m.id);
    setTitle(m.name + ": " + SECTIONS[n - 1][1]);
    var nav = SECTIONS.map(function (s, i) {
      var ok = done.indexOf(i + 1) >= 0;
      return '<li><a href="#/m/' + m.id + "/" + (i + 1) + '"' + (i + 1 === n ? ' class="active"' : "") + '><span class="num' + (ok ? " ok" : "") + '">' + (ok ? "✓" : i + 1) + "</span>" + s[1] + "</a></li>";
    }).join("");
    var prev = n > 1 ? '<a href="#/m/' + m.id + "/" + (n - 1) + '"><small>← Previous</small>' + SECTIONS[n - 2][1] + "</a>" : "";
    var next = n < SECTIONS.length ? '<a class="next" href="#/m/' + m.id + "/" + (n + 1) + '"><small>Next →</small>' + SECTIONS[n][1] + "</a>"
      : '<a class="next" href="#/"><small>Finished</small>Back to all members</a>';
    app.innerHTML = '<div class="layout"><aside class="sidebar" id="sidebar"><div class="who"><strong>' + esc(m.name) + "</strong><span>" + esc(m.theme) + "</span></div><ol>" + nav +
      '</ol><a class="back" href="#/">← All members</a></aside><div class="scrim" id="scrim"></div><main class="content"><div class="eyebrow">Section ' + n + " of 8</div><h1>" +
      SECTIONS[n - 1][1] + "</h1>" + R[key](m) + '<label class="complete"><input type="checkbox" id="doneBox"' + (done.indexOf(n) >= 0 ? " checked" : "") +
      "> I have finished this section</label><nav class=\"pager\">" + prev + next + "</nav></main></div>";
    updateProgress(m);
    document.getElementById("menuBtn").hidden = false;
    document.getElementById("doneBox").addEventListener("change", function (e) {
      var d = doneList(m.id).filter(function (x) { return x !== n; });
      if (e.target.checked) d.push(n);
      store.set(m.id + ".done", d);
      renderMember(m, n);
    });
    app.querySelectorAll("[data-viva]").forEach(function (b) {
      b.addEventListener("click", function () {
        var open = b.getAttribute("data-viva") === "open";
        app.querySelectorAll(".viva details").forEach(function (d) { d.open = open; });
      });
    });
    app.querySelectorAll("[data-rev]").forEach(function (box) {
      box.addEventListener("change", function () {
        var i = +box.getAttribute("data-rev"), t = store.get(m.id + ".rev", []).filter(function (x) { return x !== i; });
        if (box.checked) t.push(i);
        store.set(m.id + ".rev", t);
      });
    });
    document.getElementById("scrim").addEventListener("click", closeMenu);
  }
  function updateProgress(m) {
    var d = doneList(m.id).length;
    document.getElementById("progressWrap").hidden = false;
    document.getElementById("progressBar").style.width = (d / SECTIONS.length * 100) + "%";
    document.getElementById("progressText").textContent = d + " / 8 sections";
  }
  function closeMenu() {
    var s = document.getElementById("sidebar"), c = document.getElementById("scrim");
    if (s) s.classList.remove("open"); if (c) c.classList.remove("open");
  }
  document.getElementById("menuBtn").addEventListener("click", function () {
    var s = document.getElementById("sidebar"), c = document.getElementById("scrim");
    if (s) { s.classList.toggle("open"); c.classList.toggle("open"); }
  });

  /* ---------- router ---------- */
  function route() {
    var parts = location.hash.replace(/^#\/?/, "").split("/");
    var m = parts[0] === "m" ? member(parts[1]) : null;
    if (m) { renderMember(m, parseInt(parts[2], 10)); window.scrollTo(0, 0); }
    else renderHome();
  }
  window.addEventListener("hashchange", route);
  route();
})();
