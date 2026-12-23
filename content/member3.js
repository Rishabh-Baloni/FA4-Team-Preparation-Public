window.FA4.members.push({
  id: "member3",
  name: "Ritin",
  focus: "Agentic RAG and intelligent query routing",
  readMins: 30,

  resp: {
    lead: "You explain what happens when an auditor types a question in <b>Ask AI</b>, and why an unchecked answer is never shown.",
    what: "<p>A LangGraph question workflow first works out which invoices the question names, using the database, not a model. A router then picks the path: a data question becomes a guarded SQL query, an open question goes to <b>agentic RAG</b> over the vector index, two named invoices get a comparison, and a greeting gets a plain reply.</p>",
    why: "<p>Exact questions (\"how many are pending?\") need exact data, and SQL gives it. Explanations (\"why was it flagged?\") live in report text, so they need search. In auditing, a confident wrong answer is worse than \"I could not verify this\", so RAG answers are scored before they are shown.</p>",
    how: "<p>Four RAG agents run in a loop: retrieve, augment, generate, reflect. The Reflection Agent scores the answer with the <b>RAG Triad</b>. If the average is not above 0.7, the next attempt changes the search or the answer instructions, up to 3 retries. An answer that never passes is withheld.</p>",
    owns: [
      ["Agentic RAG", "The four agents and the retry loop."],
      ["RAG Triad quality gate", "Three scores, the 0.7 rule, and withholding."],
      ["SQL / RAG routing", "Deciding how each question is answered."],
      ["Invoice reference resolution", "Turning \"invoice 1004\" into a real record, without a model."]
    ],
    status: [
      ["RAG graph retrieve → augment → generate → reflect, triad, threshold 0.7, 3 retries", "FA3", "kept"],
      ["Retry aimed at the weakest triad score (<code>RETRY_GUIDANCE</code>, wider top-k)", "FA4", ""],
      ["Payload filters, injection removal from chunks", "FA4", ""],
      ["The four RAG agents as MCP tools", "FA4", ""],
      ["Question workflow: resolve → route → SQL / RAG / general / compare", "FA4", "FA3 had simple structured SQL answers"],
      ["Invoice reference resolution, comparisons, answers checked against verified facts", "FA4", ""]
    ],
    goals: [
      "Draw the question workflow and the RAG loop from memory.",
      "Explain the three triad scores in plain words and the accept rule.",
      "Explain what changes between RAG attempts.",
      "Explain how \"invoice 1004\" becomes a real invoice id.",
      "Explain why some questions go to SQL (Udit covers the SQL guard in depth)."
    ],
    note: "Be precise about FA3 and FA4. The RAG graph with a Reflection Agent, the triad, the 0.7 threshold and 3 retries <b>already existed in FA3</b>. FA4 added the router, reference resolution, the guarded SQL path, fact checking, retries aimed at the weakest score, filters, MCP tools and live steps."
  },

  files: [
    { path: "backend/query.py · workflow and routing", essential: true, see: 0,
      purpose: "The question workflow: resolve references, route, then answer by SQL, RAG, comparison or a plain reply.",
      fns: "<code>QueryWorkflow.ask</code>, <code>_build</code>, <code>_route</code>, <code>heuristic_route</code>, <code>_rag_node</code>",
      lines: "1–15 (docstring) · 294–307 · 654–727 · 890–926 · 1207–1233" },
    { path: "backend/query.py · invoice references", essential: true, see: 1,
      purpose: "Finds which processed invoices a question names.",
      fns: "<code>InvoiceRefs</code>, <code>resolve_invoice_refs</code>, <code>_resolve</code>, <code>_compare</code>",
      lines: "425–515 · 745–815 · 850–887" },
    { path: "backend/query.py · SQL path", essential: true, see: 2,
      purpose: "The model writes SQL, it is checked and run read-only, then summarised and checked against verified facts.",
      fns: "<code>_sql_generate</code>, <code>_sql_execute</code>, <code>_after_execute</code>, <code>_sql_summarize</code>, <code>_sql_fallback</code>",
      lines: "984–1104 · 1160–1196" },
    { path: "backend/rag.py · RagPipeline", essential: true, see: 3,
      purpose: "The agentic RAG graph and its four agents.",
      fns: "<code>ask_open</code>, <code>_build</code>, <code>_retrieve</code>, <code>_augment</code>, <code>_generate</code>, <code>_reflect</code>, <code>_route_after_reflection</code>, <code>_rewrite</code>, <code>rerank</code>",
      lines: "471–555 (constants, guidance, rerank) · 569–743" },
    { path: "backend/rag.py · TriadEvaluator", essential: true, see: 4,
      purpose: "Scores an answer with ragas, or with an LLM judge if ragas fails.",
      fns: "<code>TRIAD</code>, <code>TriadEvaluator.evaluate</code>",
      lines: "369 · 391–449" },
    { path: "backend/rag.py · VectorIndex", essential: false, see: 5,
      purpose: "Qdrant indexing: chunks, embeddings, payload filters, rebuild from PostgreSQL.",
      fns: "<code>chunk_text</code>, <code>VectorIndex.index_invoice</code>, <code>search</code>, <code>payload_filter</code>, <code>rebuild</code>",
      lines: "38–54 · 115–246" },
    { path: "frontend/page_ask.py", essential: false,
      purpose: "The Ask AI page: live steps, scores per attempt and sources.",
      fns: "Look at the running page. No need to read the code.",
      lines: "—" }
  ],

  walk: [
    { title: "The question workflow and the router", file: "backend/query.py · QueryWorkflow (654–1259)",
      purpose: "<b>What:</b> one LangGraph workflow that sends each question to the right way of answering it. <b>Why:</b> \"How many invoices are pending?\" is a database count, \"Why was the German invoice flagged?\" needs report text, and \"Hi\" needs neither.",
      steps: [
        "<code>ask</code> first refuses questions that look like prompt injection (Udit's guardrail).",
        "<code>resolve</code> looks up any invoices the question names. Two or more → <code>compare</code>. An unknown or ambiguous one → a clarifying reply.",
        "<code>route</code> asks the reasoning model to classify the question: SQL, RAG, BOTH, GENERAL, CLARIFY or OUT_OF_SCOPE. Greetings are decided by rules, with no model call.",
        "SQL and BOTH go to the SQL path, RAG to the RAG pipeline, the rest to a plain reply.",
        "The result carries the route, attempts, triad scores and trace id."
      ],
      example: "<p>\"Why was the Spanish invoice sent to manual review?\" → no invoice number, so nothing to resolve → router says RAG with filter <code>language = es</code> → <code>_rag_node</code> → <code>RagPipeline.ask_open</code>.</p>",
      input: "The question, an optional selected invoice or vendor, and recent chat history.",
      output: "<code>{answer, route, accepted, scores, sources, attempts, ...}</code>",
      fns: [
        ["_route", "returns a route, filters, and for a follow-up a standalone version of the question."],
        ["heuristic_route", "keyword rules when no model is configured or its reply is unusable."],
        ["_rag_node", "turns filters into invoice ids and vendors. If a named invoice or vendor does not exist, it says so instead of searching everything."]
      ],
      code: `
graph.add_edge(START, "resolve")
graph.add_conditional_edges("resolve", lambda s: s.get("next") or "route",
                            {"compare": "compare", "clarify": "general", "route": "route"})
graph.add_conditional_edges("route", lambda s: s["decision"]["route"],
                            {SQL_ROUTE: "sql_generate", BOTH_ROUTE: "sql_generate", RAG_ROUTE: "rag",
                             GENERAL_ROUTE: "general", OUT_OF_SCOPE_ROUTE: "general", CLARIFY_ROUTE: "general"})
graph.add_conditional_edges("sql_execute", self._after_execute,
                            {"ok": "sql_summarize", "retry": "sql_generate", "fallback": "sql_fallback"})`,
      tech: "<p>A follow-up like \"and that one?\" that cannot be resolved becomes CLARIFY, and the user is asked which invoice they mean. It never guesses. The triad scores are also sent to Langfuse as <code>rag_*</code> scores.</p>",
      takeaway: "First which invoice, then which method. A model classifies the question, but never supplies an invoice id." },

    { title: "Resolving invoice references", file: "backend/query.py (425–515, 745–815, 850–887)",
      purpose: "<b>What:</b> finding which processed invoices a question names. <b>Why:</b> a model that guesses ids gives confident wrong answers. Which invoice is meant is a fact that can be looked up.",
      steps: [
        "If the question has no digits, compare words or references like \"this\", the database is not touched at all.",
        "Otherwise the processed invoices are loaded and <code>resolve_invoice_refs</code> matches invoice numbers in any spacing or case, real UUIDs, and numbers after the word \"invoice\".",
        "A number that fits several invoices is ambiguous, unless exactly one of them is the selected invoice.",
        "The verified ids become the <i>scope</i> that a SQL query must filter on."
      ],
      example: "<p>\"Compare INV-1001 and the invoice ending 004\" → both found → <code>compare</code> builds a side-by-side table and lists the differences.</p>",
      input: "Question text and the list of processed invoices.",
      output: "<code>InvoiceRefs</code>: matched invoices, ambiguous tokens, missing references, notes.",
      fns: [
        ["resolve_invoice_refs", "deterministic, no model involved."],
        ["_compare", "a built-in SELECT on the verified ids."]
      ],
      takeaway: "References come from the database. Unknown means \"no processed invoice matches\", ambiguous means \"which one?\"." },

    { title: "The SQL path", file: "backend/query.py (984–1104, 1160–1196)",
      purpose: "<b>What:</b> answering data questions with a model-written but checked SQL query. <b>Why:</b> counts, totals and statuses must be exact.",
      steps: [
        "<code>_sql_generate</code>: the reasoning model writes one SQL statement as JSON, given the scope and any previous error.",
        "<code>_sql_execute</code>: the SQL guard checks it (Udit), it must filter on every scoped invoice and use no invented ids, then it runs read-only (max 200 rows).",
        "If it is rejected or fails, the error goes back to the model for one repair. After two attempts → <code>sql_fallback</code>.",
        "<code>_sql_summarize</code>: the model writes the answer, and every number in it must appear in the rows or the verified facts."
      ],
      example: "<p>For example: \"How many invoices are waiting for review?\" → a query such as <code>SELECT COUNT(*) FROM audit.invoice_overview WHERE ...</code> → 3 → \"Three invoices are in the Review Queue.\" The 3 is in the rows, so the answer is verified.</p>",
      input: "Question, scope ids, previous SQL error.",
      output: "An answer with the SQL, the rows and whether it was verified.",
      fns: [
        ["_after_execute", "ok → summarise; error with attempts left → regenerate (<code>MAX_SQL_ATTEMPTS = 2</code>); otherwise → fallback."],
        ["_sql_summarize", "one rewrite if numbers are unsupported, then a plain summary of the rows."],
        ["_sql_fallback", "explains plainly that no valid query could be produced."]
      ],
      code: `
for attempt in range(2):
    written = self._gateway.complete(ModelRole.REASONING, messages("data_summarizer", "sql_summary", ...))
    unsupported = unsupported_numbers(written, *evidence)   # numbers not in the rows or the verified facts
    if not unsupported:
        break`,
      takeaway: "The model writes SQL and words, but the guard, the read-only run and the number check decide what reaches the user." },

    { title: "The agentic RAG pipeline", file: "backend/rag.py · RagPipeline (569–743)",
      purpose: "<b>What:</b> a LangGraph loop of four agents that finds text, writes an answer, scores it and retries. <b>Why:</b> one pass often retrieves the wrong text, and checking catches that.",
      steps: [
        "<b>Retrieval Agent</b> (<code>Semantic-Retriever</code>): embeds the search query and searches Qdrant with filters, fetching 3 × top-k candidates.",
        "<b>Augmentation Agent</b> (<code>Chunk-Ranker</code>): reranks, removes duplicates and injected lines, builds a context of at most 9,000 characters.",
        "<b>Generation Agent</b> (<code>Response-Synthesizer</code>): writes the answer with the <code>rag_answer</code> prompt.",
        "<b>Reflection Agent</b> (<code>RAG-Evaluator</code>): scores it with the triad and keeps the best attempt so far.",
        "Average above 0.7 → done. Otherwise <code>_rewrite</code> changes something and the loop runs again, up to 3 retries."
      ],
      example: "<p>Attempt 1: context relevance 0.45, groundedness 0.80, answer relevance 0.75, average 0.67 → retry. Context relevance was weakest, so the search query is rewritten and top-k grows from 5 to 8. Attempt 2 averages 0.78 → accepted.</p>",
      input: "Question and filters.",
      output: "Answer (or the withheld message), accepted flag, scores, sources, every attempt.",
      fns: [
        ["rerank", "0.7 × vector score + 0.3 × term overlap, +0.1 for report chunks when the question asks why, or about flags, rejections, reviews or issues."],
        ["_rewrite", "weakest = context relevance → rewrite the query. Weakest = groundedness or answer relevance → same query, plus answer guidance. top-k + 3."],
        ["ask_open", "checks models, looks for a cached accepted answer, runs the graph, withholds the text if nothing passed."]
      ],
      code: `
def _route_after_reflection(self, state):
    if state["scores"]["average"] > ACCEPT_THRESHOLD or state["attempt"] > MAX_RETRIES:
        return "done"
    return "retry"`,
      tech: "<p><code>ACCEPT_THRESHOLD = 0.7</code>, <code>MAX_RETRIES = 3</code>, so at most 4 attempts. On a tie the search is blamed first, because better evidence helps every score. The guidance text also changes the generation's cache key, so a failed answer is never served again from the cache. Only accepted answers are cached; the key includes the index's point count, so a new invoice invalidates old answers.</p>",
      takeaway: "Retries are aimed: a weak search gets a new query, a weak answer gets new instructions." },

    { title: "Scoring with the RAG Triad", file: "backend/rag.py · TriadEvaluator (391–449)",
      purpose: "<b>What:</b> three scores between 0 and 1 for each answer. <b>Why:</b> a fluent answer can still be wrong in three different ways.",
      steps: [
        "<b>Context relevance:</b> is the retrieved text about the question?",
        "<b>Groundedness:</b> is every claim supported by that text?",
        "<b>Answer relevance:</b> does the answer address the question?",
        "ragas computes them first. If ragas fails, one LLM-judge prompt (<code>rag_judge</code>) gives all three. If both fail, all scores are 0, so the answer cannot pass."
      ],
      example: "<p>The answer is on topic but adds a date not in the context: groundedness drops, so the retry tells the model to state only what the context says.</p>",
      input: "Question, retrieved contexts, answer.",
      output: "<code>Evaluation(scores, feedback, evaluator)</code> with the average.",
      fns: [
        ["evaluate", "ragas first, judge as fallback."],
        ["feedback", "names the weakest score. Feedback that repeats a withheld answer is replaced, so its wording cannot leak."]
      ],
      takeaway: "Average of three scores, accept above 0.7. A model judges a model, so scores are an estimate, not proof." },

    { title: "The vector index (optional)", file: "backend/rag.py · VectorIndex (115–246)",
      purpose: "<b>What:</b> Qdrant storage of invoice text and reports. <b>Why:</b> lets the Retrieval Agent find text by meaning.",
      steps: [
        "The extracted or translated text and the latest report are cut into chunks of 900 characters with 150 overlap.",
        "Each chunk is embedded through the gateway and stored with metadata: invoice, vendor, language, source type.",
        "<code>payload_filter</code> limits a search to that metadata.",
        "<code>rebuild</code> re-creates the whole index from PostgreSQL, without OCR."
      ],
      input: "Invoice id.",
      output: "Points in Qdrant.",
      fns: [["rebuild", "Qdrant is derived data, so losing it is recoverable."]],
      takeaway: "PostgreSQL is the truth. Qdrant is a searchable copy." }
  ],

  flows: [
    { title: "From question to answer: the four branches",
      intro: "Every question passes the same first steps, then takes exactly one branch.",
      nodes: [
        { t: "The question arrives", tech: "POST /query/stream → QueryWorkflow.ask" },
        { t: "Guardrail: does it try to change the instructions?", tech: "find_injection(question)", kind: "guard", d: "<p>If yes, a fixed refusal is returned with route <code>guardrail</code>. No model, database or index is used.</p>" },
        { t: "Which invoices does it name?", tech: "_resolve → resolve_invoice_refs", d: "<p>Looked up in the processed invoices, never guessed.</p>" },
        { branch: [
          { label: "Two or more invoices", nodes: [
            { t: "Build a comparison", tech: "_compare" }, { end: "Comparison table + differences" } ] },
          { label: "Unknown or ambiguous", nodes: [{ end: "Asks which invoice", kind: "plain", sub: "general node, no guess" }] },
          { label: "Otherwise", nodes: [{ t: "Classify the question", tech: "_route · router_classify, rules as fallback" }] }
        ] },
        { branch: [
          { label: "SQL or BOTH", nodes: [
            { t: "Model writes one SELECT", tech: "_sql_generate" },
            { t: "Guard + read-only run", tech: "_sql_execute · validate_select · run_readonly_select", kind: "guard" },
            { loop: "Rejected or failed: one repair round" },
            { t: "Write the answer, check every number", tech: "_sql_summarize · unsupported_numbers", kind: "guard" },
            { end: "Exact answer with its SQL" } ] },
          { label: "RAG", nodes: [
            { t: "Agentic RAG loop", tech: "_rag_node → RagPipeline.ask_open", d: "<p>See the next flow.</p>" },
            { end: "Checked answer, or withheld" } ] },
          { label: "General, clarify, out of scope", nodes: [
            { end: "Plain reply", kind: "plain", sub: "no database, no index" } ] }
        ] }
      ] },

    { title: "One agentic RAG run with a retry",
      intro: "Example: \"Why was the Spanish invoice sent to manual review?\"",
      nodes: [
        { t: "Is an accepted answer cached?", tech: "ask_open · key = question + filters + index size", kind: "store" },
        { t: "Find relevant text", tech: "Retrieval Agent · Semantic-Retriever · Qdrant", d: "<p>Filter <code>language = es</code>, 15 candidates (3 × top-k 5).</p>" },
        { t: "Rank and clean the text", tech: "Augmentation Agent · Chunk-Ranker · rerank + remove_injection", kind: "guard", d: "<p>Top 5 chunks, duplicates removed, injected lines replaced, at most 9,000 characters.</p>" },
        { t: "Write an answer", tech: "Generation Agent · Response-Synthesizer · rag_answer" },
        { t: "Score it with the RAG Triad", tech: "Reflection Agent · RAG-Evaluator · TriadEvaluator", d: "<p>Example: 0.45 / 0.80 / 0.75 → average 0.67.</p>" },
        { branch: [
          { label: "Average above 0.7", nodes: [{ end: "Accepted: answer shown and cached", sub: "with scores and sources" }] },
          { label: "Not above 0.7, retries left (max 3)", nodes: [
            { t: "Change what failed", tech: "_rewrite → RETRY_GUIDANCE", d: "<p>Weak context relevance → rewrite the search query. Weak groundedness → \"state only what the context says\". Weak answer relevance → \"answer exactly what was asked\". top-k + 3.</p>" },
            { loop: "Back to \"Find relevant text\"" } ] },
          { label: "Not above 0.7 after 4 attempts", nodes: [{ end: "Withheld", kind: "fail", sub: "best attempt's text replaced by an explanation; sources and scores still shown" }] }
        ] }
      ] }
  ],

  concepts: [
    { name: "RAG (retrieval-augmented generation)", what: "Find relevant text first, then let the model answer using only that text.", why: "The model does not know our invoices. Retrieval gives it our facts.", how: "Invoice text and reports are chunked, embedded and stored in Qdrant, then searched per question.", ex: "A report chunk saying \"PO quantity mismatch\" answers \"why was it flagged?\"." },
    { name: "Agentic RAG", what: "RAG where agents evaluate the answer and decide what to do next.", why: "One pass often retrieves the wrong text. Checking and retrying catches it.", how: "retrieve → augment → generate → reflect, then rewrite and retry, or stop.", ex: "Attempt 1 at 0.67 is retried with a rewritten query; attempt 2 at 0.78 is accepted." },
    { name: "RAG Triad", what: "Context relevance, groundedness and answer relevance.", why: "Each catches a different failure: bad search, invented claims, off-topic answer.", how: "ragas metrics, LLM judge as fallback. Accept if the average is above 0.7.", ex: "Groundedness 0.4 means the answer said things the context did not." },
    { name: "Quality gate (withholding)", what: "Not showing an answer that failed evaluation.", why: "A confident wrong answer is worse than \"could not verify\".", how: "The best attempt's text is replaced by an explanation. Only accepted answers are cached.", ex: "\"No answer passed the quality check ... after 4 attempts\", with the sources listed." },
    { name: "Reranking", what: "Re-ordering retrieved chunks with a second signal.", why: "Vector similarity alone can rank loosely related text high.", how: "0.7 × vector score + 0.3 × term overlap, +0.1 for report chunks on why / flag / review questions.", ex: "A chunk that names the PO number moves above a vaguely similar one." },
    { name: "Payload filter", what: "A condition on the metadata stored with each vector.", why: "A question about invoice X should search only X's chunks.", how: "<code>payload_filter</code>: invoice ids, vendors, language, source type.", ex: "<code>language = es</code> for \"the Spanish invoice\"." },
    { name: "Query routing", what: "Choosing the answering method from the question's intent.", why: "Exact numbers belong in SQL, explanations in RAG, small talk in neither.", how: "<code>router_classify</code> on the reasoning model, keyword rules as fallback.", ex: "\"How many pending?\" → SQL. \"Why flagged?\" → RAG. \"Hi\" → general." },
    { name: "Reference resolution", what: "Turning what the user typed into real record ids.", why: "Models invent ids. The database knows them.", how: "<code>resolve_invoice_refs</code>, deterministic.", ex: "\"invoice ending 004\" → the one processed invoice whose number ends in 004." }
  ],
  confused: [
    { a: "SQL path", ad: "Exact data from tables: counts, totals, statuses. The model writes a query, the guard and database decide the answer's numbers.",
      b: "RAG path", bd: "Meaning from text: reasons, explanations, report content. The model writes from retrieved chunks, the triad decides if it is shown.",
      rule: "Numbers → SQL. Reasons → RAG. The router decides, and BOTH starts with SQL." },
    { a: "PostgreSQL", ad: "The system of record: invoices, findings, reports, decisions, checkpoints. Exact queries.",
      b: "Qdrant", bd: "A derived, searchable copy of invoice text and reports as vectors. Similarity search.",
      rule: "PostgreSQL is the truth. Qdrant can be rebuilt from it." },
    { a: "Retry (RAG)", ad: "The same question again with a changed query or changed answer instructions, up to 3 times.",
      b: "Repair (SQL)", bd: "The model gets the SQL error and writes a new query once.",
      rule: "RAG retries are driven by triad scores. SQL repair is driven by a rejected or failed query." }
  ],

  present: {
    intro: "Your slot is minutes 10 to 15, mostly live on the Ask AI page.",
    prep: "Run each demo question once beforehand, so accepted answers are cached and fast. Have two invoice numbers ready for the comparison.",
    segs: [
      { time: "10:00–10:30", topic: "The idea", points: ["A workflow decides how each question is answered.", "Nothing unverified reaches the auditor."],
        say: "\"We don't let one model do everything. A workflow decides how each question should be answered, and nothing unverified reaches the auditor.\"" },
      { time: "10:30–11:30", topic: "References and routing", points: ["Which invoices? Looked up in the database, not a model.", "Router: SQL for exact data, RAG for explanations, or a plain reply."],
        demo: "Ask: <i>How many invoices are waiting for review?</i>", expect: "Route = SQL and the generated query.",
        say: "\"First, which invoices does the question mean? We look that up in the database. Then a router picks the path.\"" },
      { time: "11:30–12:00", topic: "SQL is never trusted", points: ["One read-only SELECT on allowed tables.", "Every number in the answer is checked against the rows. Udit covers the guards."] },
      { time: "12:00–13:00", topic: "Agentic RAG", points: ["Retrieval, augmentation, generation and reflection agents.", "The Reflection Agent scores with the RAG Triad."],
        demo: "Ask: <i>Why was the Spanish invoice sent to manual review?</i>", expect: "Live steps: route, retrieve, generate, evaluate.",
        say: "\"A retrieval agent searches our vector index, an augmentation agent reranks, a generation agent writes, and a reflection agent scores the answer.\"" },
      { time: "13:00–14:00", topic: "The triad and aimed retries", points: ["Right text? Supported? Answers the question? Average above 0.7.", "Weak search → new query. Weak answer → new instructions. Up to 3 retries."],
        demo: "Open the attempt history under the answer.", expect: "Scores per attempt." },
      { time: "14:00–15:00", topic: "Withholding, FA3 vs FA4, hand-over", points: ["Never passes → not shown; sources and scores still are.", "FA3 had the reflection loop. FA4 added routing, references, guarded SQL, filters and aimed retries."],
        demo: "Ask: <i>Compare INV-… and INV-…</i>", expect: "A comparison table with differences.",
        say: "\"So every answer is either exact data or a checked explanation. Udit now shows the safety net around all of this.\"" }
    ],
    tips: ["If a RAG answer is withheld live, that is fine: explain that the gate just worked.", "Say clearly what FA3 already had.", "Point at the route label on each answer; it makes the routing visible."]
  },

  viva: [
    ["F", "What are the three RAG Triad scores?", "Context relevance, groundedness and answer relevance, each 0 to 1.", "Right text found? Answer supported by it? Answer addresses the question? Accepted if the average is above 0.7."],
    ["F", "What makes your RAG \"agentic\"?", "Agents evaluate the answer and decide whether to retry and what to change.", "Four agents in a LangGraph loop; the Reflection Agent's scores drive the next step."],
    ["F", "Why route between SQL and RAG?", "Exact questions need exact data from SQL. Explanations live in report text and need RAG.", "Greetings need neither, so they cost no database or model call."],
    ["I", "How many attempts can a RAG question take?", "Up to 4: the first plus 3 retries.", "It stops early as soon as an average is above 0.7."],
    ["I", "What changes between attempts?", "It depends on the weakest score.", "Weak context relevance → the query is rewritten. Weak groundedness or answer relevance → same query, specific answer guidance. top-k grows by 3 each retry."],
    ["I", "How are the triad scores calculated?", "With ragas, using our reasoning model and embeddings; an LLM judge if ragas fails.", "Metrics ContextRelevance, ResponseGroundedness, ResponseRelevancy. If both fail, scores are 0."],
    ["I", "How does the router decide?", "The reasoning model classifies the question with the <code>router_classify</code> prompt.", "Keyword rules (<code>heuristic_route</code>) if the model is missing or its reply unusable. Greetings are always rules."],
    ["I", "How do you know which invoice \"invoice 1004\" is?", "<code>resolve_invoice_refs</code> matches it against processed invoices in the database.", "Several matches → ambiguous → we ask back. No model supplies an id."],
    ["I", "How is a follow-up question handled?", "The router gets recent history and returns a standalone question.", "If \"that one\" cannot be resolved, the route is CLARIFY and the user is asked."],
    ["R", "Why is withholding better than showing the best attempt?", "In auditing a confident wrong answer is worse than none.", "Sources and scores are still shown, so the user can read the evidence."],
    ["R", "Why aim the retry at the weakest score?", "A retry has to change something, and the weakest score says what failed.", "A missed search needs a new query. A missed answer needs new instructions on the same evidence."],
    ["R", "What is reranking and why do you need it?", "A second ordering: 0.7 × vector similarity + 0.3 × keyword overlap.", "Report chunks get +0.1 when the question asks why, or about flags, reviews or issues."],
    ["L", "What happens if no attempt passes?", "The answer text is replaced by an explanation. Sources and scores remain. Nothing is cached.", "The best attempt is still recorded in the attempt history."],
    ["L", "What stops the SQL model inventing invoice ids?", "Unknown ids in the SQL are rejected, and the query must filter on every named invoice.", "Checked in <code>_sql_execute</code>."],
    ["L", "What if the generated SQL is invalid?", "One repair round, then a plain fallback message.", "<code>MAX_SQL_ATTEMPTS = 2</code>."],
    ["L", "What if Qdrant is lost?", "Rebuild it from PostgreSQL. No OCR needed.", "<code>VectorIndex.rebuild</code>."],
    ["L", "What are the limitations?", "The triad is a model judging a model, the threshold is a fixed choice, and routing can misclassify.", "That is why the SQL path has its own checks, and scores are shown, not hidden."]
  ],

  rev: {
    essentials: [
      "Question graph: resolve → compare | clarify | route → SQL | RAG | general.",
      "RAG loop: retrieve → augment → generate → reflect → (rewrite → retrieve).",
      "Triad = context relevance, groundedness, answer relevance. Accept if the average > 0.7.",
      "Max 3 retries (4 attempts). top-k 5, +3 per retry.",
      "Retry aimed at the weakest score: new query, or answer guidance.",
      "Not accepted = withheld. Sources and scores still shown.",
      "References come from the database, never from a model."
    ],
    files: [
      ["query.py", "<code>ask</code>, <code>_resolve</code>, <code>_route</code>, <code>_sql_execute</code>, <code>_sql_summarize</code>"],
      ["query.py", "<code>resolve_invoice_refs</code>, <code>_compare</code>"],
      ["rag.py", "<code>ask_open</code>, <code>_reflect</code>, <code>_route_after_reflection</code>, <code>_rewrite</code>, <code>rerank</code>"],
      ["rag.py", "<code>TriadEvaluator.evaluate</code>, <code>VectorIndex</code>"]
    ],
    walkTitle: "One workflow, start to finish: \"Why was the Spanish invoice sent to review?\"",
    walk: [
      "Injection check passes. No invoice number, so nothing to resolve.",
      "Router: RAG, filter language = es.",
      "Retrieve 15 candidates, rerank to 5, generate an answer.",
      "Triad average 0.67 → weakest is context relevance → rewrite the query, top-k 8.",
      "Attempt 2 averages 0.78 → accepted, cached and shown with scores and sources."
    ],
    questions: ["What are the triad scores and the accept rule?", "What changes between attempts?", "What if nothing passes?", "Why route between SQL and RAG?", "How do you resolve \"invoice 1004\"?"],
    demo: ["Demo questions run once beforehand (cached)", "SQL question ready", "RAG \"why\" question ready", "Two invoice numbers ready for compare", "Hand-over sentence to Udit practised"],
    mistakes: ["Saying the triad, threshold or retries are new in FA4. They came from FA3.", "Saying the router chooses invoice ids.", "Saying the threshold is \"0.7 or more\". It is strictly above 0.7.", "Saying 3 attempts. It is 3 retries, 4 attempts."],
    numbers: ["Threshold > 0.7, 3 retries", "top-k 5, +3 per retry, 3× candidates", "Chunks 900 chars, 150 overlap; context max 9,000 chars", "Rerank 0.7 / 0.3, +0.1 report boost", "SQL: max 200 rows, 2 attempts"]
  }
});
