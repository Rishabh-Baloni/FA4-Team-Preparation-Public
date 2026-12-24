window.FA4.members.push({
  id: "member3",
  name: "Ritin",
  focus: "LiteLLM gateway and enhanced Agentic RAG",
  share: 20,
  readMins: 32,
  pkey: "member3.v2",
  resp: {
    lead: "You explain <b>how every model is reached</b> through LiteLLM, and <b>how a question becomes an answer we are willing to show</b>.",
    what: "<p>Every model call in the system goes through one <b>LiteLLM gateway</b> with four model roles. Ask AI builds on it: a question workflow finds which invoices are meant, a router chooses SQL or RAG, and the RAG answer is scored before anyone sees it.</p>",
    why: "<p>Many parts need a model, and each task suits a different one. One gateway keeps provider settings, retries and caching in one place. For answers, exact questions need SQL and explanations need search. In auditing, a confident wrong answer is worse than \"I could not verify this\".</p>",
    how: "<p><code>LlmGateway</code> in <code>llm.py</code> maps a role to a model and calls <code>litellm</code>. <code>QueryWorkflow</code> in <code>query.py</code> resolves references and routes. <code>RagPipeline</code> in <code>rag.py</code> retrieves, generates, scores and retries. A retry changes whatever scored worst, and an answer that never passes is withheld.</p>",
    owns: [
      ["LiteLLM gateway", "One API for AWS Bedrock or Groq, chosen by a setting."],
      ["Model roles", "Translation, RAG, reasoning and vision."],
      ["SQL or RAG routing", "How each question is answered."],
      ["Invoice references and follow-ups", "Which invoice the user means, without guessing."],
      ["Aimed retries and withholding", "What FA4 changed in the FA3 reflection loop."]
    ],
    goals: [
      "Explain what LiteLLM gives us and what a model role is.",
      "State exactly what FA3 already had in RAG, in one sentence.",
      "Draw the question workflow and mark what is new.",
      "Explain what changes between two RAG attempts.",
      "Explain how \"invoice 1004\" becomes a real record."
    ],
    bounds: [
      ["How the prompts are written", "member2/4/3", "Kunal"],
      ["How RAG agents run as MCP tools", "member2/4/2", "Kunal"],
      ["How model-written SQL is made safe", "member4/4/2", "Udit"],
      ["How scores are recorded in Langfuse", "member4/3", "Udit"]
    ],
    note: "Start with this sentence: \"<b>Agentic RAG, the RAG Triad, the 0.7 threshold and three retries were already in FA3.</b> FA3 also had a router between RAG and guarded SQL. In FA4 we moved every model behind LiteLLM, resolve invoices before routing, added more routes, aim each retry, and withhold answers that fail.\" Then spend your time on the second part."
  },
  concepts: [
    {
      name: "LiteLLM",
      what: "A library with one API for many model providers.",
      why: "Switching between Bedrock and Groq is a settings change.",
      how: "<code>LiteLLMChat</code> and <code>LiteLLMEmbeddings</code>, model <code>&lt;provider&gt;/&lt;id&gt;</code> chosen per role.",
      ex: "Moving a role from <code>bedrock/...</code> to <code>groq/...</code> changes only the settings."
    },
    {
      name: "Model role",
      what: "A purpose with its own model setting: translation, RAG, reasoning or vision.",
      why: "Different tasks can use different models, and a missing one fails clearly.",
      how: "<code>ModelRole</code> enum, mapped to settings in <code>LlmGateway</code>.",
      ex: "The router and SQL writer use REASONING. Answers use RAG."
    },
    {
      name: "Gateway",
      what: "One component that every model call must pass through.",
      why: "Timeouts, retries, caching, error types and tracing are then written once.",
      how: "<code>LlmGateway</code>: <code>complete</code>, <code>complete_json</code> and <code>embed</code>.",
      ex: "The router, the SQL writer and the translator all use the same gateway object."
    },
    {
      name: "RAG (retrieval-augmented generation)",
      what: "Find relevant text first, then let the model answer using only that text.",
      why: "The model does not know our invoices. Retrieval gives it our facts.",
      how: "Invoice text and reports are chunked, embedded and stored in Qdrant, then searched per question.",
      ex: "A report chunk saying \"PO quantity mismatch\" answers \"why was it flagged?\"."
    },
    {
      name: "Agentic RAG",
      what: "RAG where agents evaluate the answer and decide what to do next.",
      why: "One pass often retrieves the wrong text. Checking and retrying catches it.",
      how: "retrieve → augment → generate → reflect, then rewrite and retry, or stop.",
      ex: "Attempt 1 at 0.67 is retried with a rewritten query; attempt 2 at 0.78 is accepted."
    },
    {
      name: "RAG Triad",
      what: "Context relevance, groundedness and answer relevance.",
      why: "Each catches a different failure: bad search, invented claims, off-topic answer.",
      how: "ragas metrics, LLM judge as fallback. Accept if the average is above 0.7.",
      ex: "Groundedness 0.4 means the answer said things the context did not."
    },
    {
      name: "Query routing",
      what: "Choosing the answering method from the question's intent.",
      why: "Exact numbers belong in SQL, explanations in RAG, small talk in neither.",
      how: "<code>router_classify</code> on the reasoning model, keyword rules as fallback.",
      ex: "\"How many pending?\" → SQL. \"Why flagged?\" → RAG. \"Hi\" → general."
    },
    {
      name: "Reference resolution",
      what: "Turning what the user typed into real record ids.",
      why: "Models invent ids. The database knows them.",
      how: "<code>resolve_invoice_refs</code>, deterministic.",
      ex: "\"invoice ending 004\" → the one processed invoice whose number ends in 004."
    },
    {
      name: "Quality gate (withholding)",
      what: "Not showing an answer that failed evaluation.",
      why: "A confident wrong answer is worse than \"could not verify\".",
      how: "The best attempt's text is replaced by an explanation. Only accepted answers are cached.",
      ex: "\"No answer passed the quality check ... after 4 attempts\", with the sources listed."
    },
    {
      name: "Aimed retry",
      what: "A retry that changes what failed, based on the weakest score.",
      why: "Repeating the same attempt wastes time and tends to fail again.",
      how: "<code>_rewrite</code> and <code>RETRY_GUIDANCE</code>. FA3 always rewrote the query and widened top-k by 3. FA4 rewrites it only when the search was weakest. Otherwise it changes the answer instructions.",
      ex: "Context relevance 0.45 is the lowest score, so the search query is rewritten."
    },
    {
      name: "Reranking",
      what: "Re-ordering retrieved chunks with a second signal.",
      why: "Vector similarity alone can rank loosely related text high.",
      how: "0.7 × vector score + 0.3 × term overlap, +0.1 for report chunks on why / flag / review questions.",
      ex: "A chunk that names the PO number moves above a vaguely similar one."
    },
    {
      name: "Payload filter",
      what: "A condition on the metadata stored with each vector.",
      why: "A question about invoice X should search only X's chunks.",
      how: "<code>payload_filter</code>: invoice ids, vendors, language, source type.",
      ex: "<code>language = es</code> for \"the Spanish invoice\"."
    }
  ],
  confused: [
    {
      a: "SQL path",
      ad: "Exact data from tables: counts, totals, statuses. The model writes a query, the guard and database decide the answer's numbers.",
      b: "RAG path",
      bd: "Meaning from text: reasons, explanations, report content. The model writes from retrieved chunks, the triad decides if it is shown.",
      rule: "Numbers → SQL. Reasons → RAG. The router decides, and BOTH starts with SQL."
    },
    {
      a: "Model role",
      ad: "What the call is for: translation, RAG, reasoning, vision. Used in code.",
      b: "Model id",
      bd: "Which provider model serves that role, e.g. <code>bedrock/...</code>. Set in <code>.env</code>.",
      rule: "Code asks for a role. Settings decide the model."
    },
    {
      a: "PostgreSQL",
      ad: "The system of record: invoices, findings, reports, decisions, checkpoints. Exact queries.",
      b: "Qdrant",
      bd: "A derived, searchable copy of invoice text and reports as vectors. Similarity search.",
      rule: "PostgreSQL is the truth. Qdrant can be rebuilt from it."
    },
    {
      a: "Retry (RAG)",
      ad: "The same question again with a changed query or changed answer instructions, up to 3 times.",
      b: "Repair (SQL)",
      bd: "The model gets the SQL error and writes a new query once.",
      rule: "RAG retries are driven by triad scores. SQL repair is driven by a rejected or failed query."
    }
  ],
  flows: [
    {
      title: "The LiteLLM gateway: who calls it and what it calls",
      intro: "Code asks for a role. Settings decide the model.",
      links: [
        ["Translator", "TRANSLATION role", "LiteLLM gateway"],
        ["RAG answer", "RAG role", "LiteLLM gateway"],
        ["Router, SQL writer, evaluator", "REASONING role", "LiteLLM gateway"],
        ["Scanned pages", "VISION role", "LiteLLM gateway"],
        ["Indexing and search", "embeddings", "LiteLLM gateway"],
        ["LiteLLM gateway", "same prompt seen before?", "Redis cache"],
        ["LiteLLM gateway", "litellm.completion", "AWS Bedrock or Groq"]
      ]
    },
    {
      title: "One model call through the gateway",
      nodes: [
        { t: "Build the messages", tech: "llm.messages(persona, template, ...)", d: "<p>System: the persona. User: the filled template.</p>" },
        { t: "Pick the model for this role", tech: "LlmGateway.chat_model(ModelRole.X)" },
        {
          branch: [
            {
              label: "Role has no model set",
              nodes: [{ end: "ModelNotConfiguredError", kind: "warn", sub: "caller falls back, e.g. Translator status \"unavailable\"" }]
            },
            {
              label: "Model configured",
              nodes: [
                { t: "Look in the Redis cache", tech: "RedisLlmCache · key llm:&lt;sha256&gt;", kind: "store" },
                {
                  branch: [
                    { label: "Hit", nodes: [{ end: "Cached reply, no cost" }] },
                    {
                      label: "Miss",
                      nodes: [{ t: "Call the provider", tech: "litellm.completion(model=\"bedrock/...\")", d: "<p>Timeouts and retries come from settings.</p>" }]
                    }
                  ]
                }
              ]
            }
          ]
        },
        {
          t: "Check the reply",
          tech: "complete()",
          d: "<p>An empty reply or an exception becomes <code>ModelCallError</code>. The caller decides the fallback: rule-based summary, status <code>failed</code>, keyword routing, and so on.</p>"
        },
        { end: "Text, JSON or vectors returned" }
      ]
    },
    {
      title: "SQL or RAG: how a question is routed",
      intro: "Every question passes the same first steps, then takes exactly one branch.",
      nodes: [
        { t: "The question arrives", tech: "POST /query/stream → QueryWorkflow.ask" },
        {
          t: "Guardrail: does it try to change the instructions?",
          tech: "find_injection(question)",
          kind: "guard",
          d: "<p>If yes, a fixed refusal is returned with route <code>guardrail</code>. No model, database or index is used.</p>"
        },
        { t: "Which invoices does it name?", tech: "_resolve → resolve_invoice_refs", d: "<p>Looked up in the processed invoices, never guessed.</p>" },
        {
          branch: [
            { label: "Two or more invoices", nodes: [{ t: "Build a comparison", tech: "_compare" }, { end: "Comparison table + differences" }] },
            { label: "Unknown or ambiguous", nodes: [{ end: "Asks which invoice", kind: "plain", sub: "general node, no guess" }] },
            { label: "Otherwise", nodes: [{ t: "Classify the question", tech: "_route · router_classify, rules as fallback" }] }
          ]
        },
        {
          branch: [
            {
              label: "SQL or BOTH",
              nodes: [
                { t: "Model writes one SELECT", tech: "_sql_generate" },
                { t: "Guard + read-only run", tech: "_sql_execute · validate_select · run_readonly_select", kind: "guard" },
                { loop: "Rejected or failed: one repair round" },
                { t: "Write the answer, check every number", tech: "_sql_summarize · unsupported_numbers", kind: "guard" },
                { end: "Exact answer with its SQL" }
              ]
            },
            {
              label: "RAG",
              nodes: [{ t: "Agentic RAG loop", tech: "_rag_node → RagPipeline.ask_open", d: "<p>See the next flow.</p>" }, { end: "Checked answer, or withheld" }]
            },
            { label: "General, clarify, out of scope", nodes: [{ end: "Plain reply", kind: "plain", sub: "no database, no index" }] }
          ]
        }
      ]
    },
    {
      title: "Agentic RAG and the reflection loop",
      intro: "Example: \"Why was the Spanish invoice sent to manual review?\"",
      nodes: [
        { t: "Is an accepted answer cached?", tech: "ask_open · key = question + filters + index size", kind: "store" },
        {
          t: "Find relevant text",
          tech: "Retrieval Agent · Semantic-Retriever · Qdrant",
          d: "<p>Filter <code>language = es</code>, 15 candidates (3 × top-k 5).</p>"
        },
        {
          t: "Rank and clean the text",
          tech: "Augmentation Agent · Chunk-Ranker · rerank + remove_injection",
          kind: "guard",
          d: "<p>Top 5 chunks, duplicates removed, injected lines replaced, at most 9,000 characters.</p>"
        },
        { t: "Write an answer", tech: "Generation Agent · Response-Synthesizer · rag_answer" },
        { t: "Score it with the RAG Triad", tech: "Reflection Agent · RAG-Evaluator · TriadEvaluator", d: "<p>Example: 0.45 / 0.80 / 0.75 → average 0.67.</p>" },
        {
          branch: [
            { label: "Average above 0.7", nodes: [{ end: "Accepted: answer shown and cached", sub: "with scores and sources" }] },
            {
              label: "Not above 0.7, retries left (max 3)",
              nodes: [
                {
                  t: "Change what failed",
                  tech: "_rewrite → RETRY_GUIDANCE",
                  d: "<p>Weak context relevance → rewrite the search query. Weak groundedness → \"state only what the context says\". Weak answer relevance → \"answer exactly what was asked\". top-k + 3.</p>"
                },
                { loop: "Back to \"Find relevant text\"" }
              ]
            },
            {
              label: "Not above 0.7 after 4 attempts",
              nodes: [{ end: "Withheld", kind: "fail", sub: "best attempt's text replaced by an explanation; sources and scores still shown" }]
            }
          ]
        }
      ]
    }
  ],
  files: [
    {
      path: "backend/llm.py",
      essential: true,
      see: 0,
      purpose: "The single gateway for every chat, embedding and vision call.",
      fns: "<code>RedisLlmCache</code>, <code>ModelRole</code>, <code>LiteLLMChat</code>, <code>LlmGateway</code> (<code>chat_model</code>, <code>complete</code>, <code>embed</code>)",
      lines: "99–133 · 148–152 · 222–252 · 271–384"
    },
    {
      path: "backend/query.py · workflow and routing",
      essential: true,
      see: 1,
      purpose: "The question workflow: resolve references, route, then answer by SQL, RAG, comparison or a plain reply.",
      fns: "<code>QueryWorkflow.ask</code>, <code>_build</code>, <code>_route</code>, <code>heuristic_route</code>, <code>_rag_node</code>",
      lines: "1–15 (docstring) · 294–307 · 654–727 · 890–926 · 1207–1233"
    },
    {
      path: "backend/query.py · invoice references",
      essential: true,
      see: 2,
      purpose: "Finds which processed invoices a question names.",
      fns: "<code>InvoiceRefs</code>, <code>resolve_invoice_refs</code>, <code>_resolve</code>, <code>_compare</code>",
      lines: "425–515 · 745–815 · 850–887"
    },
    {
      path: "backend/query.py · SQL path",
      essential: true,
      see: 3,
      purpose: "The model writes SQL, it is checked and run read-only, then summarised and checked against verified facts.",
      fns: "<code>_sql_generate</code>, <code>_sql_execute</code>, <code>_after_execute</code>, <code>_sql_summarize</code>, <code>_sql_fallback</code>",
      lines: "984–1104 · 1160–1196"
    },
    {
      path: "backend/rag.py · RagPipeline",
      essential: true,
      see: 4,
      purpose: "The agentic RAG graph and its four agents.",
      fns: "<code>ask_open</code>, <code>_build</code>, <code>_retrieve</code>, <code>_augment</code>, <code>_generate</code>, <code>_reflect</code>, <code>_route_after_reflection</code>, <code>_rewrite</code>, <code>rerank</code>",
      lines: "471–555 (constants, guidance, rerank) · 569–743"
    },
    {
      path: "backend/rag.py · TriadEvaluator",
      essential: true,
      see: 5,
      purpose: "Scores an answer with ragas, or with an LLM judge if ragas fails.",
      fns: "<code>TRIAD</code>, <code>TriadEvaluator.evaluate</code>",
      lines: "369 · 391–449"
    },
    {
      path: "backend/rag.py · VectorIndex",
      essential: false,
      see: 6,
      purpose: "Qdrant indexing: chunks, embeddings, payload filters, rebuild from PostgreSQL.",
      fns: "<code>chunk_text</code>, <code>VectorIndex.index_invoice</code>, <code>search</code>, <code>payload_filter</code>, <code>rebuild</code>",
      lines: "38–54 · 115–246"
    },
    {
      path: "workflow.py, extraction.py, validation.py · vision",
      essential: false,
      see: 7,
      purpose: "The vision model reads scanned pages, and differences from OCR become findings for a person.",
      fns: "<code>_read_page_images</code>, <code>page_images</code>, <code>compare_with_image</code>",
      lines: "workflow 935–950 · extraction 117–130 · validation 284–300"
    },
    {
      path: "frontend/page_ask.py",
      essential: false,
      purpose: "The Ask AI page: live steps, scores per attempt and sources.",
      fns: "Look at the running page. No need to read the code.",
      lines: "—"
    }
  ],
  walk: [
    {
      title: "The LiteLLM gateway",
      file: "backend/llm.py (99–384)",
      purpose: "<b>What:</b> the one place every chat, embedding and vision call goes through. <b>Why:</b> many parts need a model (translation, router, SQL writer, RAG, evaluator, embeddings, vision). One gateway gives one place for provider, timeouts, retries, caching and tracing.",
      steps: [
        "Each task has a <code>ModelRole</code>: translation, RAG, reasoning or vision, each with its own model setting.",
        "<code>chat_model(role)</code> builds the model on first use. The model name is <code>&lt;provider&gt;/&lt;model id&gt;</code>, with provider <code>bedrock</code> or <code>groq</code>.",
        "<code>LiteLLMChat</code> is a LangChain chat model whose calls go through <code>litellm.completion</code>, so LangGraph, ragas and the LangChain cache all work with it.",
        "<code>complete</code> sends the messages and raises <code>ModelCallError</code> on failure or an empty reply."
      ],
      example: "<p>The router calls <code>complete_json(ModelRole.REASONING, messages(\"query_router\", \"router_classify\", ...))</code>. If <code>LLM_REASONING_MODEL</code> is not set, <code>ModelNotConfiguredError</code> is raised and the router falls back to keyword rules.</p>",
      input: "A role and a list of messages.",
      output: "Text, a parsed JSON object or vectors. Errors as <code>ModelCallError</code> or <code>ModelNotConfiguredError</code>.",
      fns: [
        ["ModelRole", "TRANSLATION, RAG, REASONING, VISION."],
        ["chat_model(role, shared=False)", "ragas changes the temperature of its model, so it gets its own copy."],
        ["RedisLlmCache", "key <code>llm:</code> + SHA-256 of model and prompt, kept 7 days. A repeated prompt costs nothing."],
        ["check_models", "<code>python -m llm</code> sends one test call per role."]
      ],
      code: `
def complete(self, role, messages, *, max_tokens=1500):
    model = self.chat_model(role)            # ModelNotConfiguredError if no model for this role
    try:
        response = model.invoke(_to_messages(messages), max_tokens=max_tokens)
    except Exception as exc:
        raise ModelCallError(f"{role.value} model call failed: {exc}") from exc
    ...`,
      tech: "<p>Traces never contain page images: <code>_without_images</code> replaces them with <code>[image]</code>, because images cannot be masked for sensitive data.</p>",
      takeaway: "One gateway, four roles, provider as a setting, and every caller decides its own fallback.",
      fails: "A missing model raises <code>ModelNotConfiguredError</code>. A failed or empty call raises <code>ModelCallError</code>. Each caller chooses its own fallback."
    },
    {
      title: "The question workflow and the router",
      file: "backend/query.py · QueryWorkflow (654–1259)",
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
      takeaway: "First which invoice, then which method. A model classifies the question, but never supplies an invoice id.",
      fails: "If the router's model is missing or its reply is unusable, keyword rules choose the route."
    },
    {
      title: "Resolving invoice references",
      file: "backend/query.py (425–515, 745–815, 850–887)",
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
      fns: [["resolve_invoice_refs", "deterministic, no model involved."], ["_compare", "a built-in SELECT on the verified ids."]],
      takeaway: "References come from the database. Unknown means \"no processed invoice matches\", ambiguous means \"which one?\".",
      fails: "Unknown reference → \"no processed invoice matches\". Several matches → the user is asked which one."
    },
    {
      title: "The SQL path",
      file: "backend/query.py (984–1104, 1160–1196)",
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
      takeaway: "The model writes SQL and words, but the guard, the read-only run and the number check decide what reaches the user.",
      fails: "One repair round, then a plain message that no valid query could be produced."
    },
    {
      title: "The agentic RAG pipeline",
      file: "backend/rag.py · RagPipeline (569–743)",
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
        [
          "rerank",
          "0.7 × vector score + 0.3 × term overlap, +0.1 for report chunks when the question asks why, or about flags, rejections, reviews or issues."
        ],
        [
          "_rewrite",
          "weakest = context relevance → rewrite the query. Weakest = groundedness or answer relevance → same query, plus answer guidance. top-k + 3."
        ],
        ["ask_open", "checks models, looks for a cached accepted answer, runs the graph, withholds the text if nothing passed."]
      ],
      code: `
def _route_after_reflection(self, state):
    if state["scores"]["average"] > ACCEPT_THRESHOLD or state["attempt"] > MAX_RETRIES:
        return "done"
    return "retry"`,
      tech: "<p><code>ACCEPT_THRESHOLD = 0.7</code>, <code>MAX_RETRIES = 3</code>, so at most 4 attempts. On a tie the search is blamed first, because better evidence helps every score. The guidance text also changes the generation's cache key, so a failed answer is never served again from the cache. Only accepted answers are cached; the key includes the index's point count, so a new invoice invalidates old answers.</p>",
      takeaway: "Retries are aimed: a weak search gets a new query, a weak answer gets new instructions.",
      fails: "After four attempts without a pass, the answer is withheld. Sources and scores are still shown."
    },
    {
      title: "Scoring with the RAG Triad",
      file: "backend/rag.py · TriadEvaluator (391–449)",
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
      takeaway: "Average of three scores, accept above 0.7. A model judges a model, so scores are an estimate, not proof.",
      fails: "If both evaluators fail, all scores are 0, so the answer cannot pass."
    },
    {
      title: "The vector index (optional)",
      file: "backend/rag.py · VectorIndex (115–246)",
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
      takeaway: "PostgreSQL is the truth. Qdrant is a searchable copy.",
      fails: "If the index is lost, it is rebuilt from PostgreSQL without OCR."
    },
    {
      title: "Vision cross-check (optional)",
      file: "workflow.py 935–950 · extraction.py 117–130 · validation.py 284–300",
      purpose: "<b>What:</b> a second reading of scanned invoices by a vision model. <b>Why:</b> OCR can misread a total, and an independent reading can catch it.",
      steps: [
        "Only for invoices read with Tesseract OCR.",
        "Up to 3 page images, at most 1600 px, are sent to the VISION role with the <code>read_scan</code> prompt.",
        "<code>compare_with_image</code> adds a finding when the model's reading differs from the OCR value."
      ],
      input: "Page images.",
      output: "Findings for a person to check.",
      fns: [["compare_with_image", "the model's reading is <b>never</b> used as a value, only as a warning."]],
      takeaway: "Vision is a second opinion that raises a flag, never a source of values.",
      fails: "The OCR values are always the ones used, so a failed cross-check changes no value."
    }
  ],
  compare: [
    ["RAG loop, triad, 0.7 threshold, 3 retries", "Already present", "Kept", "FA3 base", ""],
    ["Payload filters and reranking", "Already present", "Kept", "FA3 base", ""],
    [
      "Model gateway",
      "<code>LlmGateway</code> with three roles, using LangChain's Bedrock and Groq classes, with a Redis cache",
      "The same gateway now calls LiteLLM",
      "Confirm",
      "A fourth role: vision"
    ],
    ["Retry behaviour", "Always rewrote the query and widened top-k", "Weak answers get new instructions instead of a new query", "Confirm", ""],
    ["Failed answers", "Best attempt returned, marked not accepted", "Text is withheld. Sources and scores are shown", "Confirm", ""],
    [
      "SQL or RAG router",
      "Already present, with keyword rules as fallback",
      "Adds general, clarify, both and out-of-scope routes",
      "FA3 base",
      "Comparison of two invoices"
    ],
    [
      "Model-written SQL",
      "Already present, with a guard and one repair",
      "Answers also checked against rows and verified facts",
      "FA3 base",
      "Checks on the meaning of a query"
    ],
    [
      "Invoice references",
      "Router model named the invoice, then the database was searched",
      "Resolved from the question before routing; unclear ones are asked back",
      "Confirm",
      "Follow-up questions"
    ],
    ["Scanned invoices", "OCR", "Vision model as a second opinion", "Extra", "Never used as a value"]
  ],
  demo: {
    prep: "Ask each question once beforehand, so accepted answers are cached. Have two processed invoice numbers ready.",
    steps: [
      [
        "Ask: <i>How many invoices are waiting for review?</i>",
        "Route SQL, the generated query and an exact number.",
        "\"This is a count, so the router chose SQL.\""
      ],
      [
        "Ask: <i>Why was the Spanish invoice sent to manual review?</i>",
        "Live steps: route, retrieve, generate, evaluate.",
        "\"This needs an explanation, so it goes to RAG.\""
      ],
      [
        "Open the attempt history under the answer.",
        "Three scores for each attempt.",
        "\"Above 0.7 on average, we show it. Otherwise the weakest score decides what changes.\""
      ],
      ["Ask to compare the two invoices.", "A table and a list of differences.", "\"Both numbers were looked up in the database. No model guessed them.\""]
    ],
    backup: "If an answer is withheld live, use it: that is the quality gate working. The sources and scores are still on screen."
  },
  present: {
    slot: "11:00–15:00",
    intro: "You follow Kunal's prompts. Spend one sentence on FA3 and the rest on what changed.",
    segs: [
      {
        time: "11:00–12:00",
        topic: "One gateway for every model",
        points: ["Four roles: translation, RAG, reasoning, vision.", "Bedrock or Groq is a setting. Repeated prompts come from Redis."],
        say: "\"Kunal's prompt now needs a model. Every call goes through one LiteLLM gateway. The code asks for a role, such as reasoning, and the settings decide which model serves it. Changing provider doesn't change our code.\""
      },
      {
        time: "12:00–12:20",
        topic: "What FA3 already had",
        points: ["The RAG loop, triad, threshold and retries.", "A router between RAG and guarded SQL."],
        say: "\"To be clear, FA3 already had agentic RAG with a quality threshold, and a router between SQL and RAG. Here is what we changed.\""
      },
      {
        time: "12:20–13:20",
        topic: "Which invoice, then which method",
        points: ["New: invoices are resolved before routing, and unclear ones are asked back.", "New: comparison, general and clarify routes next to SQL and RAG."],
        say: "\"First we work out which invoice you mean, by looking it up. Then a router decides: numbers come from SQL, reasons come from the reports.\""
      },
      {
        time: "13:20–14:30",
        topic: "Aimed retries and withholding",
        points: ["The weakest score decides what changes.", "If nothing passes, the answer is not shown."],
        say: "\"If the search was weak, we rewrite the query. If the answer was weak, we change the instructions. After three retries without a pass, we don't show the answer. We show the sources and say we couldn't verify it.\""
      },
      {
        time: "14:30–15:00",
        topic: "Hand-over",
        points: ["Every answer is exact data, a checked explanation or an honest refusal."],
        say: "\"So you get exact data, a checked explanation or an honest 'we could not verify this'. Udit will show what protects all of this and how we watch it run.\""
      }
    ],
    tips: ["Say what FA3 had before anyone asks.", "Point to the route label on each answer.", "Leave SQL safety to Udit."]
  },
  viva: [
    [
      "F",
      "What does LiteLLM give you?",
      "One API for many providers, so the provider is a setting.",
      "Plus one place for timeouts, retries, caching and tracing. <code>LiteLLMChat</code> keeps it compatible with LangChain, LangGraph and ragas.",
      ["What does LiteLLM not do for you?", "It does not choose a good model or check an answer. Roles, fallbacks and quality checks are our own code."]
    ],
    [
      "I",
      "What is a model role?",
      "A purpose with its own model setting: translation, RAG, reasoning or vision.",
      "An unset role fails clearly with <code>ModelNotConfiguredError</code>.",
      ["Which role does the router use?", "REASONING. The SQL writer and the evaluator use it too."]
    ],
    [
      "F",
      "What are the three RAG Triad scores?",
      "Context relevance, groundedness and answer relevance, each 0 to 1.",
      "Right text found? Answer supported by it? Answer addresses the question? Accepted if the average is above 0.7.",
      [
        "Can the average hide one bad score?",
        "Yes. An average above 0.7 can include one weak score. That is why the scores are shown separately, and it is a fair limitation to state."
      ]
    ],
    [
      "F",
      "What makes your RAG \"agentic\"?",
      "Agents evaluate the answer and decide whether to retry and what to change.",
      "Four agents in a LangGraph loop; the Reflection Agent's scores drive the next step."
    ],
    [
      "F",
      "Why route between SQL and RAG?",
      "Exact questions need exact data from SQL. Explanations live in report text and need RAG.",
      "Greetings need neither, so they cost no database or model call.",
      ["What does the BOTH route do?", "It starts on the SQL path."]
    ],
    [
      "R",
      "Agentic RAG was already in FA3. What did you add?",
      "LiteLLM under the gateway, a vision role, invoice resolution before routing, more routes, guidance for weak answers, and withholding.",
      "FA3 already had the loop, the triad, the 0.7 threshold, three retries with a rewritten query and wider top-k, payload filters, and a router to guarded SQL.",
      ["Which change matters most?", "Withholding. FA3 returned its best attempt even when it failed, marked as not accepted. FA4 does not show that text."]
    ],
    ["I", "How many attempts can a RAG question take?", "Up to 4: the first plus 3 retries.", "It stops early as soon as an average is above 0.7."],
    [
      "I",
      "What changes between attempts?",
      "It depends on the weakest score.",
      "Weak context relevance → the query is rewritten. Weak groundedness or answer relevance → same query, specific answer guidance. top-k grows by 3 each retry.",
      ["What if two scores tie for weakest?", "The search is blamed first, because better evidence helps every score."]
    ],
    [
      "I",
      "How are the triad scores calculated?",
      "With ragas, using our reasoning model and embeddings; an LLM judge if ragas fails.",
      "Metrics ContextRelevance, ResponseGroundedness, ResponseRelevancy. If both fail, scores are 0.",
      [
        "Isn't it circular for a model to judge a model?",
        "Partly. The scores are an estimate. We use them to stop weak answers, not to prove that one is right."
      ]
    ],
    [
      "I",
      "How does the router decide?",
      "The reasoning model classifies the question with the <code>router_classify</code> prompt.",
      "Keyword rules (<code>heuristic_route</code>) if the model is missing or its reply unusable. Greetings are always rules.",
      [
        "What if the router is wrong?",
        "A wrong route can give a poor answer. The SQL path has its own checks, RAG answers are scored, and the route is shown on screen."
      ]
    ],
    [
      "I",
      "How do you know which invoice \"invoice 1004\" is?",
      "<code>resolve_invoice_refs</code> matches it against processed invoices in the database.",
      "Several matches → ambiguous → we ask back. No model supplies an id."
    ],
    [
      "I",
      "How is a follow-up question handled?",
      "The router gets recent history and returns a standalone question.",
      "If \"that one\" cannot be resolved, the route is CLARIFY and the user is asked."
    ],
    [
      "I",
      "How does caching work for model calls?",
      "Redis: key <code>llm:</code> + SHA-256 of model and prompt, kept 7 days.",
      "Translations also have their own cache (<code>translation:v3:</code>, 30 days)."
    ],
    [
      "R",
      "Why use one gateway instead of calling the provider where you need it?",
      "Provider settings, timeouts, retries, caching and errors are handled once.",
      "Seven or more parts need a model. Without a gateway, each would repeat that code.",
      [
        "Isn't it a single point of failure?",
        "It is a library inside our process, not a separate server. The provider can fail, and every caller has a fallback for that."
      ]
    ],
    [
      "R",
      "Why is withholding better than showing the best attempt?",
      "In auditing a confident wrong answer is worse than none.",
      "Sources and scores are still shown, so the user can read the evidence.",
      ["What does the user see?", "An explanation that no answer passed the check, with the sources and the scores."]
    ],
    [
      "R",
      "Why aim the retry at the weakest score?",
      "A retry has to change something, and the weakest score says what failed.",
      "A missed search needs a new query. A missed answer needs new instructions on the same evidence."
    ],
    [
      "R",
      "What is reranking and why do you need it?",
      "A second ordering: 0.7 × vector similarity + 0.3 × keyword overlap.",
      "Report chunks get +0.1 when the question asks why, or about flags, reviews or issues."
    ],
    [
      "L",
      "What happens when a model call fails?",
      "The gateway raises <code>ModelCallError</code>, and the caller decides.",
      "The router uses keyword rules, a report uses the rule-based summary, and a translation returns status <code>failed</code>."
    ],
    [
      "L",
      "What happens if no attempt passes?",
      "The answer text is replaced by an explanation. Sources and scores remain. Nothing is cached.",
      "The best attempt is still recorded in the attempt history."
    ],
    [
      "L",
      "What stops the SQL model inventing invoice ids?",
      "Unknown ids in the SQL are rejected, and the query must filter on every named invoice.",
      "Checked in <code>_sql_execute</code>."
    ],
    [
      "L",
      "What if the generated SQL is invalid?",
      "One repair round, then a plain fallback message.",
      "<code>MAX_SQL_ATTEMPTS = 2</code>.",
      ["Why only one repair?", "The model gets the exact error. If that does not help, more attempts mostly add delay and cost."]
    ],
    ["L", "What if Qdrant is lost?", "Rebuild it from PostgreSQL. No OCR needed.", "<code>VectorIndex.rebuild</code>."],
    [
      "L",
      "How is the vision model used safely?",
      "Its reading is never used as a value, only compared with OCR.",
      "Differences become findings for a person. Up to 3 pages, 1600 px, and images are never sent to tracing."
    ],
    [
      "L",
      "What are the limitations?",
      "The triad is a model judging a model, the threshold is a fixed choice, and routing can misclassify.",
      "That is why the SQL path has its own checks, and scores are shown, not hidden."
    ]
  ],
  rev: {
    essentials: [
      "FA3 already had: RAG loop, triad, 0.7, 3 retries, query rewriting, filters, SQL/RAG router, SQL guard.",
      "FA4 added: LiteLLM, vision role, resolving invoices first, compare and clarify routes, answer guidance, withholding.",
      "Gateway: 4 roles, <code>&lt;provider&gt;/&lt;model&gt;</code>, Bedrock or Groq.",
      "Question graph: resolve → compare | clarify | route → SQL | RAG | general.",
      "Accept if the average is <b>above</b> 0.7. Up to 4 attempts.",
      "Weak search → new query. Weak answer → new instructions.",
      "Never passes → withheld, with sources and scores shown."
    ],
    files: [
      ["llm.py", "<code>LlmGateway.complete</code>, <code>ModelRole</code>, <code>RedisLlmCache</code>"],
      ["query.py", "<code>_resolve</code>, <code>_route</code>, <code>_sql_execute</code>, <code>_sql_summarize</code>, <code>_compare</code>"],
      ["rag.py", "<code>_reflect</code>, <code>_route_after_reflection</code>, <code>_rewrite</code>, <code>TriadEvaluator.evaluate</code>"]
    ],
    walkTitle: "One workflow, start to finish: \"Why was the Spanish invoice sent to review?\"",
    walk: [
      "Injection check passes. No invoice number, so nothing to resolve.",
      "Router: RAG, filter language = es.",
      "Retrieve 15 candidates, rerank to 5, generate an answer.",
      "Triad average 0.67 → weakest is context relevance → rewrite the query, top-k 8.",
      "Attempt 2 averages 0.78 → accepted, cached and shown with scores and sources."
    ],
    demo: [
      "Demo questions asked once beforehand",
      "Two invoice numbers ready to compare",
      "Attempt history located on the page",
      "Hand-over sentence to Udit practised"
    ],
    mistakes: [
      "Saying the triad, threshold or retries are new in FA4. They came from FA3.",
      "Saying the router chooses invoice ids.",
      "Saying the threshold is \"0.7 or more\". It is strictly above 0.7.",
      "Saying 3 attempts. It is 3 retries, 4 attempts.",
      "Saying the router, the SQL path or the model gateway class is new. FA3 had all three. LiteLLM underneath is new."
    ],
    numbers: [
      "4 model roles",
      "Threshold > 0.7, 3 retries",
      "top-k 5, +3 per retry, 3× candidates",
      "Chunks 900 chars, 150 overlap; context max 9,000 chars",
      "Rerank 0.7 / 0.3, +0.1 report boost",
      "SQL: max 200 rows, 2 attempts",
      "Model reply cache: 7 days"
    ]
  }
});
