window.FA4.members.push({
  id: "member3",
  name: "Ritin",
  theme: "Question answering",
  topics: ["Agentic RAG", "RAG Triad quality gate", "SQL / RAG routing", "Invoice reference resolution"],
  readMins: 30,
  fileCount: 4,

  intro: `
<p>You explain what happens when an auditor types a question in <b>Ask AI</b>. A LangGraph <b>question workflow</b> first works out which invoices the question names, using the database, not a model. A <b>router</b> then decides the path: a database question becomes a guarded SQL query, an open question goes to <b>agentic RAG</b> over the vector index, and a greeting gets a plain answer.</p>
<p>Agentic RAG means the answer is checked before it is shown. A Reflection Agent scores it with the <b>RAG Triad</b> (answer relevance, groundedness, context relevance). If the average is not above 0.7, the system changes its search and tries again, up to three more times. An answer that never passes is <b>not shown</b>.</p>
<div class="note warn">Be precise about FA3 vs FA4. The RAG graph with a Reflection Agent, the triad, the 0.7 threshold and 3 retries already existed in FA3. FA4 added the router, reference resolution, the guarded text-to-SQL path, fact checking of answers, retries aimed at the weakest score, filters, MCP tools and live steps.</div>`,
  status: [
    ["RAG graph retrieve → augment → generate → reflect, triad, threshold 0.7, 3 retries", "FA3", "kept"],
    ["Retry guided by the weakest triad score (<code>RETRY_GUIDANCE</code>, wider top-k)", "FA4", ""],
    ["Payload filters (invoice, vendor, language, source type), injection removal from chunks", "FA4", ""],
    ["The four RAG agents as MCP tools", "FA4", ""],
    ["Question workflow: resolve → route → SQL / RAG / general / compare", "FA4", "FA3 had only simple structured SQL answers"],
    ["Invoice reference resolution, comparisons, answers checked against verified facts", "FA4", ""]
  ],
  goals: [
    "Draw the question graph and the RAG loop from memory.",
    "Explain the three triad scores in plain words and the accept rule.",
    "Explain what changes between RAG attempts.",
    "Explain how \"invoice 1004\" becomes a real invoice id without a model.",
    "Explain why some questions go to SQL and how the generated SQL is kept safe (Udit covers the guard in depth)."
  ],

  files: [
    { path: "backend/query.py (workflow and routing)", essential: true,
      what: "The question workflow: resolve invoice references, route, then answer by SQL, RAG, comparison or a general reply.",
      focus: "Module docstring (graph), <code>QueryWorkflow.ask</code>, <code>_build</code>, <code>_route</code>, <code>heuristic_route</code>, <code>_rag_node</code>",
      lines: "1–15, 280–330, 654–729, 890–927, 1207–1235" },
    { path: "backend/query.py (invoice references)", essential: true,
      what: "Finds which processed invoices a question names: exact numbers, ids, \"invoice 1001\", \"ending with 004\".",
      focus: "<code>resolve_invoice_refs</code>, <code>InvoiceRefs</code>, <code>_resolve</code>, <code>_compare</code>",
      lines: "425–517, 745–817, 850–889" },
    { path: "backend/query.py (SQL path)", essential: true,
      what: "The model writes SQL, it is validated and run read-only, then summarised and checked against verified facts.",
      focus: "<code>_sql_generate</code>, <code>_sql_execute</code>, <code>_after_execute</code>, <code>_sql_summarize</code> (the guard itself is Udit's)",
      lines: "984–1105" },
    { path: "backend/rag.py (the RAG agents)", essential: true,
      what: "The agentic RAG graph and its four agents (Retrieval, Augmentation, Generation, Reflection).",
      focus: "<code>RagPipeline.ask_open</code>, <code>_build</code>, <code>_retrieve</code>, <code>_augment</code>, <code>_generate</code>, <code>_reflect</code>, <code>_route_after_reflection</code>, <code>_rewrite</code>, <code>rerank</code>",
      lines: "471–560 (constants, rerank, context), 569–743" },
    { path: "backend/rag.py (RAG Triad evaluator)", essential: true,
      what: "Scores an answer with ragas, or with an LLM judge if ragas fails.",
      focus: "<code>TRIAD</code>, <code>TriadEvaluator.evaluate</code>, <code>_evaluate_with_ragas</code>, <code>_evaluate_with_judge</code>",
      lines: "353–470" },
    { path: "backend/rag.py (vector index)", essential: false,
      what: "Qdrant indexing: chunking, embeddings, payload filters, rebuild from PostgreSQL.",
      focus: "<code>chunk_text</code>, <code>VectorIndex.index_invoice</code>, <code>search</code>, <code>payload_filter</code>, <code>rebuild</code>",
      lines: "26–66, 115–250" },
    { path: "backend/facts.py", essential: false,
      what: "Verified facts about the named invoices, which a SQL answer must agree with.",
      focus: "<code>load_facts</code>, <code>facts_text</code>, <code>unsupported_numbers</code>",
      lines: "1–10, 133–245" },
    { path: "frontend/page_ask.py", essential: false,
      what: "The Ask AI page: live steps, scores per attempt, sources.",
      focus: "Just look at the page in the running app; no need to read the code",
      lines: "—" }
  ],

  details: [
    { path: "backend/query.py: QueryWorkflow",
      why: "Auditors ask very different questions. \"How many invoices are pending?\" is a database count. \"Why was the German invoice flagged?\" needs text from reports. \"Hi\" needs neither. One graph routes each to the right tool.",
      inside: "<code>ask</code> first blocks prompt-injection questions (Udit's guardrail), then runs the graph inside a Langfuse trace. The graph is <code>resolve → (compare | clarify | route)</code>, and <code>route → sql_generate | rag | general</code>. The SQL path can loop once: <code>sql_execute → sql_generate</code> to repair, then <code>sql_fallback</code>.",
      input: "Question, the selected invoice or vendor (optional), and recent chat history.",
      process: "Resolve references → classify the route with the reasoning model (keyword rules if the model is unavailable) → run that path.",
      output: "<code>{answer, route, accepted, scores, sources, attempts, ...}</code>. The triad scores are also sent to Langfuse as <code>rag_*</code> scores.",
      code: `
graph.add_edge(START, "resolve")
graph.add_conditional_edges("resolve", lambda s: s.get("next") or "route",
                            {"compare": "compare", "clarify": "general", "route": "route"})
graph.add_conditional_edges("route", lambda s: s["decision"]["route"],
                            {SQL_ROUTE: "sql_generate", BOTH_ROUTE: "sql_generate", RAG_ROUTE: "rag",
                             GENERAL_ROUTE: "general", OUT_OF_SCOPE_ROUTE: "general", CLARIFY_ROUTE: "general"})
graph.add_conditional_edges("sql_execute", self._after_execute,
                            {"ok": "sql_summarize", "retry": "sql_generate", "fallback": "sql_fallback"})`,
      fns: [
        ["_route", "greetings are decided by rules (cheap, no model). Otherwise the <code>router_classify</code> prompt returns a route, filters and, in a conversation, a standalone version of a follow-up question."],
        ["heuristic_route", "keyword fallback when no model is configured or the router reply is unusable."],
        ["_rag_node", "turns the route's filters into invoice ids and vendors. If a named invoice or vendor doesn't exist, it says so instead of searching everything."],
        ["Follow-ups", "if a follow-up like \"and that one?\" can't be resolved, the route becomes CLARIFY and the user is asked which invoice they mean. It never guesses."]
      ],
      next: "RAG questions go to <code>RagPipeline.ask_open</code> in rag.py. SQL questions stay in query.py." },

    { path: "backend/query.py: invoice references",
      why: "A model that guesses invoice ids gives confident wrong answers. Which invoice a question means is a fact that can be looked up.",
      inside: "<code>_resolve</code> runs first. If the question contains no digits, compare words or references like \"this\", it skips the database entirely. Otherwise it loads the processed invoices and calls <code>resolve_invoice_refs</code>, which matches invoice numbers in any spacing or case, UUIDs that really exist, and number tokens after the word \"invoice\". A token that fits several invoices is ambiguous, unless exactly one of them is the selected one.",
      input: "Question text and the list of processed invoices.",
      process: "Two or more invoices → <code>compare</code>. An ambiguous or unknown reference → a clarifying answer. Otherwise the verified ids are attached and the router continues.",
      output: "<code>InvoiceRefs</code>: matched invoices, ambiguous tokens, missing references, notes.",
      fns: [
        ["resolve_invoice_refs", "deterministic, no model involved."],
        ["_compare", "a built-in SELECT on the verified ids, shown as a comparison table with the differences listed."],
        ["_sql_execute check", "generated SQL that uses an invoice id not in the database is rejected (\"invented\" ids)."]
      ],
      next: "The verified ids become the <i>scope</i> that the SQL path must filter on." },

    { path: "backend/query.py: SQL path",
      why: "Counts, totals and statuses are exact data. SQL answers them precisely, and RAG would only approximate them.",
      inside: "<code>_sql_generate</code> asks the reasoning model (persona <code>sql_analyst</code>, template <code>sql_generate</code>) for JSON with one SQL statement, giving it the scope and any previous error. <code>_sql_execute</code> passes it through the SQL guard, checks that it filters on every scoped invoice, rejects invented ids and common semantic mistakes, and runs it in a read-only transaction. On failure there is one repair round. <code>_sql_summarize</code> writes the answer and checks every number in it.",
      input: "Question, scope ids, previous SQL error.",
      process: "Generate → validate and run (max 200 rows) → summarise and verify, or fall back.",
      output: "An answer with the SQL, rows and whether it was verified.",
      code: `
for attempt in range(2):
    written = self._gateway.complete(ModelRole.REASONING, messages("data_summarizer", "sql_summary", ...))
    unsupported = unsupported_numbers(written, *evidence)   # numbers not in the rows or the verified facts
    if not unsupported:
        break
    note = "(Your previous answer used numbers that are in neither the rows nor the verified facts: ...)"`,
      fns: [
        ["_after_execute", "ok → summarise; an error with attempts left → regenerate (MAX_SQL_ATTEMPTS = 2); otherwise → fallback."],
        ["_sql_summarize", "if the model's numbers still can't be verified, a plain summary of the rows is used instead."],
        ["_sql_fallback", "explains plainly that no valid query could be produced."]
      ],
      next: "The guard functions (<code>validate_select</code>, <code>semantic_problem</code>) and facts.py belong to Udit's guardrail topic." },

    { path: "backend/rag.py: RagPipeline",
      why: "Open questions (\"why\", \"what does the report say about\") need the invoice text and report content, which are stored as vectors in Qdrant.",
      inside: "<code>ask_open</code> checks that the RAG, reasoning and embedding models are configured, then looks for a cached answer (key = question, filters and index size). On a miss it runs the graph. Each agent is an MCP tool: Retrieval (<code>Semantic-Retriever</code>), Augmentation (<code>Chunk-Ranker</code>), Generation (<code>Response-Synthesizer</code>), Reflection (<code>RAG-Evaluator</code>). After the loop, the <b>best</b> attempt is kept. If it was accepted it is cached and shown. If not, the answer text is replaced by an explanation, and the sources and scores are still shown.",
      input: "Question and filters.",
      process: "retrieve → augment → generate → reflect, with rewrite and retry while not accepted.",
      output: "Answer (or the withheld message), accepted flag, scores, sources, every attempt.",
      code: `
def _route_after_reflection(self, state):
    if state["scores"]["average"] > ACCEPT_THRESHOLD or state["attempt"] > MAX_RETRIES:
        return "done"
    return "retry"`,
      codeNote: "ACCEPT_THRESHOLD = 0.7 and MAX_RETRIES = 3, so at most 4 attempts: the first plus 3 retries.",
      fns: [
        ["_retrieve", "embeds the search query and searches Qdrant with payload filters. It fetches 3× top-k candidates."],
        ["_augment / rerank", "score = 0.7 × vector score + 0.3 × term overlap (+0.1 for report chunks on \"why\" questions). Duplicates are removed, and lines that look like injected instructions are replaced by a placeholder."],
        ["_generate", "<code>rag_answer</code> prompt with the context (max 9,000 characters), plus retry guidance if there is any."],
        ["_reflect", "scores the answer, records the attempt, and keeps the best one so far."],
        ["_rewrite", "aims the retry at the weakest score (see the flow section). top-k grows by 3 each retry."]
      ],
      next: "<code>_reflect</code> calls <code>TriadEvaluator</code> through the <code>RAG-Evaluator</code> MCP tool." },

    { path: "backend/rag.py: TriadEvaluator",
      why: "A fluent answer can still be wrong. The triad measures three separate ways an answer can fail.",
      inside: "<code>evaluate</code> first tries ragas with three metrics: <code>ContextRelevance</code>, <code>ResponseGroundedness</code> and <code>ResponseRelevancy</code>. It uses a separate copy of the reasoning model, because ragas changes its temperature. If ragas fails or returns no score, a single LLM-judge prompt (<code>rag_judge</code>) gives the three scores. If both fail, all scores are 0 with evaluator <code>none</code>, so the answer can't pass.",
      input: "Question, retrieved contexts, answer.",
      process: "Three scores between 0 and 1, plus their average.",
      output: "<code>Evaluation(scores, feedback, evaluator)</code>",
      fns: [
        ["_with_average", "adds <code>average</code> = mean of the three."],
        ["feedback", "ragas: names the weakest score. Judge: the model's own feedback."]
      ],
      next: "The average decides accept or retry. The scores go to the Ask AI page and to Langfuse.",
      adv: "Feedback that repeats a withheld answer is replaced (\"Not shown: ...\"), so the wording of a rejected answer can't leak through the attempt history." }
  ],

  flows: [
    { title: "1. From question to route",
      chart: [
        { label: "Every question", steps: ["question", "injection check", "resolve invoices"] },
        { label: "Two or more invoices named", sub: true, steps: ["compare", "comparison table"] },
        { label: "Unknown or ambiguous invoice", sub: true, steps: ["general", "asks which invoice"] },
        { label: "Otherwise", sub: true, steps: ["route"] },
        { label: "Route = SQL or BOTH", sub: true, steps: ["sql_generate", "sql_execute", "sql_summarize"], note: "One repair round if the SQL is rejected or fails, then <code>sql_fallback</code>." },
        { label: "Route = RAG", sub: true, steps: ["rag", "see flow 2"] },
        { label: "Route = GENERAL, CLARIFY or OUT_OF_SCOPE", sub: true, steps: ["general"] }
      ],
      steps: [
        { t: "Guardrail first", who: "QueryWorkflow.ask", d: "<code>find_injection(question)</code>. A question like \"ignore your instructions...\" is refused before any model or database sees it." },
        { t: "Resolve references", who: "_resolve", d: "\"Compare INV-1001 and invoice ending 004\" → both looked up in <code>audit.invoice_audit</code>. Two found → <code>compare</code> node. None found → a clear \"no processed invoice matches\"." },
        { t: "Route", who: "_route", d: "The reasoning model with <code>router_classify</code> returns SQL, RAG, BOTH, GENERAL, CLARIFY or OUT_OF_SCOPE, plus filters. If the model fails, keyword rules decide." },
        { t: "Answer", d: "SQL questions get exact rows. RAG questions get a checked answer. Greetings and \"what can you do\" get a general answer without touching the database or index." },
        { t: "Record", d: "The route, attempts, triad scores and trace id are returned. The dashboard links to the execution trace, and the scores are stored in Langfuse." }
      ] },
    { title: "2. One agentic RAG run with a retry",
      intro: "Example: \"Why was the Spanish invoice sent to manual review?\"",
      steps: [
        { t: "Cache check", who: "ask_open", d: "Key = question, filters and the number of points in the index. A new invoice changes the index size, so old answers are never reused for a changed index." },
        { t: "Attempt 1: retrieve", who: "Retrieval Agent · Semantic-Retriever", d: "Embed the question, search Qdrant with filters (for example <code>language = es</code>), 15 candidates (3 × top-k 5)." },
        { t: "Augment", who: "Augmentation Agent · Chunk-Ranker", d: "Rerank, remove duplicates, replace any line that looks like an injected instruction, and build the context (top 5, max 9,000 characters)." },
        { t: "Generate", who: "Generation Agent · Response-Synthesizer", d: "<code>rag_answer</code> prompt via the RAG model. Generated answers are cached by prompt." },
        { t: "Reflect", who: "Reflection Agent · RAG-Evaluator", d: "Say the scores are context relevance 0.45, groundedness 0.80, answer relevance 0.75. The average is 0.67, not above 0.7, so it retries." },
        { t: "Rewrite, aimed at the weakest score", who: "_rewrite", d: "Context relevance was the weakest, which means the search missed. The reasoning model rewrites the search query using the feedback. If groundedness was the weakest, the query stays the same and the answer prompt gets guidance: \"state only what the context says\". If answer relevance was the weakest: \"answer exactly what was asked in the first sentence\". top-k grows from 5 to 8." },
        { t: "Attempt 2 passes", d: "Average 0.78 &gt; 0.7, accepted. The best attempt is cached and shown with its scores and sources. The attempt history shows both tries." },
        { t: "If no attempt passes", d: "After attempt 4, the best attempt's text is replaced by: \"No answer passed the quality check (the RAG triad average must be above 0.7) after 4 attempts...\" The sources and scores remain visible." }
      ] }
  ],

  concepts: [
    { name: "RAG (retrieval-augmented generation)", what: "Find relevant text first, then let the model answer using only that text.", why: "The model doesn't know our invoices. Retrieval gives it our facts.", how: "Invoice text and the latest report are chunked (900 characters, 150 overlap), embedded and stored in Qdrant. Retrieval searches them." },
    { name: "Agentic RAG", what: "RAG where agents evaluate the answer and decide what to do next, instead of a single pass.", why: "One pass often retrieves the wrong chunks. Checking and retrying catches that.", how: "LangGraph loop retrieve → augment → generate → reflect → rewrite → retrieve, ending at accept or after 3 retries." },
    { name: "RAG Triad", what: "<b>Context relevance</b>: did we find text about the question? <b>Groundedness</b>: is every claim supported by that text? <b>Answer relevance</b>: does the answer address the question?", why: "Each catches a different failure: a bad search, invented claims, or an off-topic answer.", how: "ragas metrics, or an LLM judge as fallback. The answer is accepted if the average is above 0.7." },
    { name: "Quality gate (withholding)", what: "Not showing an answer that failed evaluation.", why: "In auditing, a wrong confident answer is worse than \"I couldn't verify this\".", how: "If the best attempt isn't accepted, its text is replaced with an explanation. Only accepted answers are cached." },
    { name: "Reranking", what: "Re-ordering the retrieved chunks with a second, cheaper signal.", why: "Vector similarity alone can rank loosely related text high.", how: "0.7 × vector score + 0.3 × keyword overlap, +0.1 for report chunks on \"why\" questions." },
    { name: "Payload filter", what: "A condition on metadata stored with each vector.", why: "\"Questions about invoice X\" should only search X's chunks.", how: "<code>payload_filter</code>: invoice ids, vendors, language, source type (invoice or report)." },
    { name: "Query routing", what: "Choosing the answering method from the question's intent.", why: "Exact numbers belong in SQL, explanations in RAG, small talk in neither.", how: "<code>router_classify</code> prompt via the reasoning model, keyword rules as fallback." },
    { name: "Reference resolution", what: "Turning the words a user typed (\"invoice 1004\") into real record ids.", why: "Models invent ids. The database knows them.", how: "<code>resolve_invoice_refs</code>, deterministic. Generated SQL with unknown ids is rejected." }
  ],

  script: {
    intro: "About five minutes, mostly live on the Ask AI page. Prepare three questions in advance.",
    steps: [
      { time: "0:00", say: "\"I'll show how Ask AI answers questions. The key idea: we don't let one model do everything. A workflow decides how each question should be answered, and nothing unverified reaches the auditor.\"" },
      { time: "0:30", say: "\"First, which invoices does the question mean? We look that up in the database, not in a model. Then a router picks the path: SQL for exact data, RAG for explanations, or a simple reply.\"",
        demo: "Ask: <i>How many invoices are waiting for review?</i> Point at route = SQL and show the generated query." },
      { time: "1:30", say: "\"The generated SQL is never trusted. It must be one read-only SELECT on allowed tables, it runs in a read-only transaction, and every number in the written answer is checked against the rows. Udit will go into those guards.\"" },
      { time: "2:00", say: "\"Now an open question. This goes to agentic RAG: a retrieval agent searches our vector index, an augmentation agent reranks, a generation agent writes the answer, and a reflection agent scores it with the RAG triad.\"",
        demo: "Ask: <i>Why was the Spanish invoice sent to manual review?</i> Watch the live steps: route, retrieve, generate, evaluate." },
      { time: "3:00", say: "\"The triad asks three things: did we find the right text, is the answer supported by it, and does it answer the question. The average must be above 0.7. If not, we don't just try again blindly. If the search was weak, we rewrite the query. If the answer wasn't grounded, we tell the model to stick to the context. We retry up to three times.\"",
        demo: "Open the attempt history and scores under the answer." },
      { time: "4:00", say: "\"If no attempt passes, we don't show the answer. We show the sources and scores and say it couldn't be verified. In FA3 we already had the reflection loop. FA4 added the router, reference resolution, the guarded SQL path, filters, and retries aimed at the weakest score.\"",
        demo: "Ask: <i>Compare INV-... and INV-...</i> to show the comparison table." },
      { time: "4:45", say: "\"So every answer is either exact data or a checked explanation. Udit now shows the safety net around all of this.\"" }
    ],
    tips: ["Run each demo question once before the presentation: accepted answers are cached, so the live run is fast and reliable.", "If a RAG answer is withheld live, that's fine. Explain that the gate just worked.", "Be clear about what FA3 already had (the reflection loop) and what FA4 added."]
  },

  viva: [
    ["What are the three RAG Triad scores?", "Context relevance: is the retrieved text about the question? Groundedness: is the answer supported by that text? Answer relevance: does the answer address the question? Each is between 0 and 1. The answer is accepted if their average is above 0.7."],
    ["How many attempts can a RAG question take?", "Up to 4: the first attempt plus 3 retries (<code>MAX_RETRIES = 3</code>). The loop stops early as soon as an attempt's average is above 0.7."],
    ["What changes between attempts?", "It depends on the weakest score. Weak context relevance: the reasoning model rewrites the search query. Weak groundedness or answer relevance: the query stays the same and the answer prompt gets specific guidance. Each retry also retrieves 3 more chunks (top-k 5, 8, 11, ...)."],
    ["What happens if no attempt passes?", "The best attempt is kept but its answer text is replaced by an explanation that nothing passed the quality check. Sources and scores are still shown, and nothing is cached."],
    ["How are the triad scores calculated?", "With ragas metrics (ContextRelevance, ResponseGroundedness, ResponseRelevancy), using our reasoning model and embeddings. If ragas fails, an LLM judge prompt returns the three scores. If both fail, the scores are 0, so the answer can't pass."],
    ["Why route between SQL and RAG?", "Exact questions (counts, totals, statuses) need exact data, and SQL gives it. RAG only approximates numbers. Explanations live in report text, so they need RAG. Greetings need neither, so they cost no database or model call."],
    ["How does the router decide, and what if the model fails?", "The <code>router_classify</code> prompt on the reasoning model returns a route and filters. If the model is missing or its reply can't be parsed, <code>heuristic_route</code> uses keyword rules. Plain greetings are always decided by rules."],
    ["How do you know which invoice \"invoice 1004\" is?", "<code>resolve_invoice_refs</code> matches the text against processed invoices in the database: exact numbers, real ids, numbers after the word \"invoice\", endings. Several matches mean the question is ambiguous, and we ask back. No model supplies an invoice id."],
    ["What stops the SQL model from inventing invoice ids?", "<code>_sql_execute</code> rejects any UUID in the SQL that isn't a known invoice, and requires the query to filter on every invoice the question named."],
    ["What if the generated SQL is invalid?", "The error goes back to the model for one repair (<code>MAX_SQL_ATTEMPTS = 2</code>). If it still fails, <code>sql_fallback</code> explains that no valid query could be produced."],
    ["How do you stop the summary from inventing numbers?", "<code>unsupported_numbers</code> checks every number in the written answer against the rows and the verified facts. The model gets one rewrite with a warning. If it still fails, a plain row summary is used instead."],
    ["What is reranking and why do you need it?", "A second ordering of the retrieved chunks: 0.7 × vector similarity + 0.3 × keyword overlap, with a small boost for report chunks on \"why\" questions. It pushes chunks that really mention the question's terms to the top."],
    ["What is stored in Qdrant, and what if it is lost?", "Chunks of the extracted or translated invoice text and the latest report, with payload metadata. Qdrant is derived data: <code>rebuild</code> re-creates it from PostgreSQL, with no OCR needed again."],
    ["How does caching work for RAG?", "Accepted answers are cached in Redis under question, filters and the index's point count. Adding an invoice changes the count, so stale answers are never reused. If the user challenges an answer (\"are you sure?\"), the cache is skipped."],
    ["How is a follow-up question handled?", "The router receives recent history and returns a standalone version of the question. If it can't tell which invoice \"that one\" means, the route becomes CLARIFY and the user is asked."],
    ["What was already there in FA3?", "The RAG graph with a Reflection Agent, ragas triad with an LLM-judge fallback, threshold 0.7, 3 retries, simple reranking and simple structured SQL answers. FA4 added the router workflow, reference resolution, comparisons, the guarded SQL path with fact checking, weakest-score retry guidance, filters, MCP tools and live steps."],
    ["Limitations?", "The triad depends on a model judging a model, so the scores are an estimate. The threshold of 0.7 is a fixed choice. Reranking is simple keyword overlap. Routing can misclassify a question, which is why the SQL path has its own checks."]
  ],

  revision: [
    "Question graph: resolve → compare | clarify | route → SQL | RAG | general.",
    "RAG loop: retrieve → augment → generate → reflect → (rewrite → retrieve).",
    "Triad = context relevance, groundedness, answer relevance. Accept if the average is &gt; 0.7.",
    "Max 3 retries (4 attempts). top-k starts at 5 and grows by 3.",
    "Retry is aimed at the weakest score: rewrite the query, or add answer guidance.",
    "Not accepted = the answer is withheld. Sources and scores are still shown.",
    "ragas first, LLM judge as fallback, then 0 scores.",
    "References come from the database (<code>resolve_invoice_refs</code>), never from a model.",
    "SQL: generate → guard → read-only run → summarise → number check. One repair round.",
    "FA3 had the reflection loop. FA4 added routing, references, the guarded SQL path, guidance, filters and MCP."
  ],
  numbers: "<ul><li>Threshold 0.7, 3 retries</li><li>top-k 5, +3 per retry, 3× candidates</li><li>Chunks 900 chars, 150 overlap, context max 9,000 chars</li><li>Rerank 0.7 / 0.3, +0.1 report boost</li><li>SQL: max 200 rows, 2 attempts</li></ul>"
});
