window.FA4.members.push({
  id: "member2",
  name: "Kunal",
  focus: "Google ADK, A2A and LiteLLM",
  readMins: 26,

  resp: {
    lead: "You explain how <b>agents from two frameworks work together</b>, and how <b>every model call</b> is made.",
    what: "<p>Most of our agents are steps in a LangGraph workflow. Two of them, the Translation Agent and the Reporting Agent, are built with <b>Google ADK</b>. Each runs as a small <b>A2A</b> server inside the agent container. The LangGraph workflow finds them through their agent cards and sends them JSON. Separately, every model call in the system goes through one <b>LiteLLM gateway</b>, with prompts kept in two YAML files.</p>",
    why: "<p>The FA4 brief asks for agents built with more than one framework, communicating over the Agent-to-Agent protocol. One gateway for models means one place for provider settings, timeouts, retries, caching and tracing, and switching provider is a settings change.</p>",
    how: "<p>The workflow's translate and report steps call <code>A2AClient.run</code>. It picks the agent whose card has the matching skill and sends a message. The ADK agent runs its MCP tool, which does the model work through <code>LlmGateway</code>, and the result comes back as a completed A2A task.</p>",
    owns: [
      ["Google ADK agents", "The Translation Agent and the Reporting Agent, and why they are deterministic."],
      ["A2A protocol", "Agent cards, discovery by skill, messages and tasks."],
      ["LiteLLM gateway", "Four model roles, one place for providers, caching and errors."],
      ["Prompt templates", "Personas and templates in YAML, filled in by code."]
    ],
    status: [
      ["Translation and Reporting agents on Google ADK (<code>a2a_agents.py</code>)", "FA4", ""],
      ["A2A servers, agent cards and the A2A client", "FA4", ""],
      ["LiteLLM gateway (<code>LlmGateway</code>, <code>LiteLLMChat</code>)", "FA4", "FA3 called LangChain provider classes directly"],
      ["Prompts in <code>prompts.yaml</code> and <code>personas.yaml</code>", "FA4", ""],
      ["Vision cross-check of scanned invoices", "FA4", ""],
      ["The <code>Translator</code> and <code>ReportWriter</code> logic itself", "FA3", "FA4 added the figure guardrails and put them behind ADK and A2A"]
    ],
    goals: [
      "Say which agents are ADK and which are LangGraph, and why.",
      "Describe one A2A call: card, skill match, message, completed task.",
      "Explain why our ADK agents do not call a model themselves.",
      "Explain what LiteLLM gives us and what a model role is.",
      "Show how a prompt is built from a persona and a template."
    ],
    note: "Know this detail well: our ADK agents are <b>deterministic</b>. They run their MCP tool, and the model call happens inside that tool, next to the guardrails. It is a deliberate choice, and examiners often ask about it."
  },

  files: [
    { path: "backend/a2a_agents.py", essential: true, see: 0,
      purpose: "The two Google ADK agents, their A2A servers, and the client that LangGraph uses to call them.",
      fns: "<code>ADK_AGENTS</code>, <code>McpToolAgent</code>, <code>agent_card</code>, <code>AgentServers.start</code>, <code>A2AClient.run</code>, <code>_send</code>",
      lines: "1–191 (whole file). Most important: 46–98 and 136–191." },
    { path: "backend/main.py · agent wiring", essential: true, see: 1,
      purpose: "Starts the agent servers and hands the A2A client to the workflow.",
      fns: "<code>AgentServers(...)</code>, <code>A2AClient(...)</code>, <code>delegate=a2a.run</code>, <code>_check(\"Google ADK agents (A2A)\", ...)</code>, <code>GET /agents</code>",
      lines: "197–213 · 395–398" },
    { path: "backend/workflow.py · delegation, Translator, ReportWriter", essential: true, see: 2,
      purpose: "Where the LangGraph workflow hands work to the ADK agents, and the translation and summary code they end up running.",
      fns: "<code>_translate</code>, <code>_report</code>, <code>Translator.translate</code>, <code>_translate_chunk</code>, <code>ReportWriter.summarise</code>",
      lines: "194–249 (Translator) · 558–581 (summarise) · 902–909 (_translate) · 1018–1079 (_report, delegate call at 1055)" },
    { path: "backend/llm.py", essential: true, see: 3,
      purpose: "The single gateway for every chat, embedding and vision call, plus the prompt helpers.",
      fns: "<code>RedisLlmCache</code>, <code>ModelRole</code>, <code>LiteLLMChat</code>, <code>LlmGateway</code> (<code>chat_model</code>, <code>complete</code>, <code>embed</code>), <code>persona</code>, <code>render</code>, <code>messages</code>",
      lines: "99–133 · 148–152 · 222–252 · 271–384 · 415–430" },
    { path: "backend/prompts/personas.yaml and prompts.yaml", essential: true, see: 4,
      purpose: "All system personas and the 13 prompt templates, with <code>$name</code> placeholders.",
      fns: "Persona <code>translator</code>; templates <code>translate</code> and <code>report_summary</code>; skim the other names",
      lines: "First 30 lines of each" },
    { path: "workflow.py, extraction.py, validation.py · vision", essential: false, see: 5,
      purpose: "The vision model reads scanned pages, and differences from OCR become findings for a person.",
      fns: "<code>_read_page_images</code>, <code>page_images</code>, <code>compare_with_image</code>",
      lines: "workflow 935–950 · extraction 117–130 · validation 284–300" }
  ],

  walk: [
    { title: "The ADK agents and the A2A client", file: "backend/a2a_agents.py (1–191)",
      purpose: "<b>What:</b> the whole cross-framework part in one file: two Google ADK agents, an A2A server for each, and the client LangGraph uses. <b>Why:</b> the brief requires agents from two frameworks that talk over A2A.",
      steps: [
        "<code>ADK_AGENTS</code> names the two roles: Translation Agent and Reporting Agent.",
        "<code>McpToolAgent</code> is an ADK <code>BaseAgent</code>. When a message arrives, it parses the JSON, calls <code>toolbox.run(role, **request)</code> (MCP) and replies with the result as JSON.",
        "<code>AgentServers.start</code> turns each agent into an A2A web app with ADK's <code>to_a2a(...)</code> and runs it on <code>127.0.0.1</code>, one port per agent.",
        "<code>A2AClient.run</code> reads the agent cards, picks the agent whose skill equals the role, sends the message and waits for a completed task."
      ],
      example: "<p><code>A2AClient.run(\"Translation Agent\", text=\"Rechnung Nr. 4711 ...\")</code> → the card on port 8010 has skill \"Translation Agent\" → message sent → the ADK agent runs <code>Lang-Bridge</code> → task COMPLETED with <code>{code, confidence, translation}</code>.</p>",
      input: "Client: a role and a JSON-able request. Server: an A2A message whose text is JSON.",
      output: "The tool result as a dict, or <code>AgentCallError</code>.",
      fns: [
        ["agent_card(role, url)", "name, description, JSON-RPC URL, JSON input and output, one skill named after the role."],
        ["AgentServers.start", "<code>to_a2a(agent, agent_card=..., runner=Runner(...))</code>, starts uvicorn in a thread and waits up to 30 s."],
        ["A2AClient.discover", "reads every card. Served at <code>GET /agents</code>."],
        ["_send", "discovery by skill, <code>send_message</code>, then requires <code>TASK_STATE_COMPLETED</code> and parses the artifact JSON."],
        ["_RecentSessions", "keeps only the 20 most recent ADK sessions so memory does not grow."]
      ],
      code: `
class McpToolAgent(BaseAgent):
    async def _run_async_impl(self, ctx):
        request = json.loads("".join(p.text for p in ctx.user_content.parts if p.text))
        parent = request.pop(TRACE_KEY, None)               # keeps the Langfuse trace connected
        with observe(f"ADK {self.name}", "agent", parent=parent):
            result = await asyncio.to_thread(self.toolbox.run, self.role, **request)
        yield Event(author=self.name, ..., content=types.Content(role="model",
                    parts=[types.Part(text=json.dumps(result, default=str))]))`,
      tech: "<p>Shortened excerpt. The HTTP client uses <code>trust_env=False</code>: these are loopback calls and must never go through a proxy. The trace position travels inside the request as <code>_trace</code>, so the ADK agent's span appears under the right workflow step in Langfuse.</p>",
      takeaway: "Two real ADK agents, each its own A2A server on loopback. LangGraph finds them by skill, not by port." },

    { title: "Starting the agents", file: "backend/main.py (197–213, 395–398)",
      purpose: "<b>What:</b> the start-up code that runs the agents and connects them to the workflow. <b>Why:</b> the agents must be running before the folder monitor starts sending them invoices.",
      steps: [
        "One shared <code>ToolBox</code> is created first.",
        "<code>AgentServers</code> gets it, with ports 8010 (translation) and 8011 (reporting) from settings.",
        "<code>A2AClient</code> gets the two base URLs, and the workflow gets <code>delegate=a2a.run</code>.",
        "<code>_check(\"Google ADK agents (A2A)\", agent_servers.start)</code> starts them, or stops start-up with a clear error."
      ],
      example: "<p><code>GET /agents</code> lists both cards: name, URL, protocol A2A, framework Google ADK, and the skill.</p>",
      input: "Settings.",
      output: "Running A2A servers and a workflow that uses them.",
      fns: [["GET /agents", "the discovered agent cards."]],
      takeaway: "Order matters: tools → agent servers → client → workflow → monitor → start the agents." },

    { title: "Where LangGraph hands work to ADK", file: "backend/workflow.py (194–249, 558–581, 902–909, 1018–1079)",
      purpose: "<b>What:</b> the two hand-off points, and the translation and summary code the agents end up running. <b>Why:</b> this is where the frameworks meet, and where the actual model work happens.",
      steps: [
        "<code>_translate</code> calls <code>self._delegate(\"Translation Agent\", text=...)</code>. The ADK agent runs the MCP tool <code>Lang-Bridge</code>, which calls <code>Translator.translate</code>.",
        "The Translator skips English text, checks a Redis cache, then translates chunk by chunk through the gateway and keeps the lowest confidence.",
        "Guardrail: if a figure from the original is missing in the English text, confidence is capped at 0.5 with a note.",
        "<code>_report</code> calls <code>self._delegate(\"Reporting Agent\", report_input={...})</code>. The ADK agent runs <code>Insight-Reporter</code>, which writes the JSON and HTML report.",
        "<code>ReportWriter.summarise</code> asks the model for a summary, and uses the rule-based summary instead if the model invented a figure."
      ],
      example: "<p>A German invoice totals 1.250,00 EUR. The English translation says \"1,205.00\". <code>figures_not_in</code> finds 1250 missing, so confidence becomes at most 0.5 and the note lists the lost figure.</p>",
      input: "Raw invoice text, or the report input (findings, recommendation, ...).",
      output: "<code>{code, confidence, translation}</code> or <code>{report, json_path, html_path}</code>.",
      fns: [
        ["Translator.translate", "cache key <code>translation:v3:&lt;lang&gt;:&lt;text&gt;</code>, kept 30 days."],
        ["Translator._translate_chunk", "asks for JSON <code>{translation, confidence}</code>. If the model ignores JSON, the text is kept with confidence 0.5."],
        ["ReportWriter.summarise", "model summary, or the rule-based one if a figure was invented."]
      ],
      code: `
if lost := figures_not_in(text, translated):   # a translation must not change the figures
    confidence = min(confidence, 0.5)
    note = "Figures in the original are missing from the English text: " + ", ".join(lost[:5])`,
      tech: "<p>Without A2A, for example in unit tests, <code>delegate</code> defaults to <code>self.tools.run</code>, which calls the same MCP tools directly. That is why the agents are a thin, swappable layer. A re-validation also delegates translation, from <code>load_extracted</code> (line 979).</p>",
      takeaway: "LangGraph decides <i>when</i>. A2A carries the request. ADK runs the agent. MCP runs the tool. LiteLLM makes the model call." },

    { title: "The LiteLLM gateway", file: "backend/llm.py (99–430)",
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
      takeaway: "One gateway, four roles, provider as a setting, and every caller decides its own fallback." },

    { title: "Prompts in YAML", file: "backend/prompts/personas.yaml and prompts.yaml",
      purpose: "<b>What:</b> every system persona and prompt template, outside the code. <b>Why:</b> prompts change more often than code, and reviewers can read them in one place.",
      steps: [
        "<code>personas.yaml</code> holds system messages per role: translator, auditor, rag_assistant, judge, query_router, sql_analyst and others.",
        "<code>prompts.yaml</code> holds 13 templates: translate, report_summary, rag_answer, rag_judge, rag_rewrite, router_classify, sql_generate and others.",
        "Placeholders use <code>$name</code>, so JSON braces in a prompt need no escaping.",
        "<code>messages(persona, template, **values)</code> returns [system persona, filled user prompt]."
      ],
      example: "<p><code>messages(\"translator\", \"translate\", source_language=\"German\", text=chunk)</code> → system: the translator persona; user: the translate template with the language and text filled in.</p>",
      input: "Values such as <code>$source_language</code> and <code>$text</code>.",
      output: "A message list for the gateway.",
      fns: [["render", "missing values become empty strings, and the result is trimmed."]],
      takeaway: "Persona = who the model is. Template = what it must do now. Both are reviewed without touching Python, and start-up checks that they load." },

    { title: "Vision cross-check (optional)", file: "workflow.py 935–950 · extraction.py 117–130 · validation.py 284–300",
      purpose: "<b>What:</b> a second reading of scanned invoices by a vision model. <b>Why:</b> OCR can misread a total, and an independent reading can catch it.",
      steps: [
        "Only for invoices read with Tesseract OCR.",
        "Up to 3 page images, at most 1600 px, are sent to the VISION role with the <code>read_scan</code> prompt.",
        "<code>compare_with_image</code> adds a finding when the model's reading differs from the OCR value."
      ],
      input: "Page images.",
      output: "Findings for a person to check.",
      fns: [["compare_with_image", "the model's reading is <b>never</b> used as a value, only as a warning."]],
      takeaway: "Vision is a second opinion that raises a flag, never a source of values." }
  ],

  flows: [
    { title: "The workflow asks the ADK Translation Agent to translate",
      intro: "Watch which layer does what. The step titles say which framework is in charge.",
      nodes: [
        { t: "LangGraph: the translate step hands off the work", tech: "AuditWorkflow._translate → self._delegate = A2AClient.run", d: "<p>The step does not import ADK. It calls the delegate that main.py set.</p>" },
        { t: "A2A: find the agent by its skill", tech: "A2AClient._send · A2ACardResolver", d: "<p>The client downloads the card from each base URL (127.0.0.1:8010 and :8011) and picks the first card with a skill named \"Translation Agent\".</p>" },
        { branch: [
          { label: "A card matches", nodes: [{ t: "A2A: send the JSON message", tech: "send_message (JSON-RPC, no streaming)", d: "<p>The request plus <code>_trace</code> (the trace position) is sent as a user text message.</p>" }] },
          { label: "No card matches", nodes: [{ end: "AgentCallError", kind: "fail", sub: "\"No agent offers the skill ...\"" }] }
        ] },
        { t: "ADK: run the agent", tech: "to_a2a app → Runner → McpToolAgent", d: "<p>ADK's A2A app receives the message, creates a session and runs the agent. The agent parses the JSON.</p>" },
        { t: "MCP: run the agent's tool", tech: "toolbox.run(\"Translation Agent\") → Lang-Bridge", d: "<p>The deterministic agent calls its one tool. No model decides anything at this point.</p>" },
        { t: "LiteLLM: the tool makes the model call", tech: "Translator.translate → LlmGateway.complete → litellm", d: "<p>Cache check, chunked translation, then the figure guardrail.</p>" },
        { t: "Guardrail: are all figures still there?", tech: "figures_not_in(original, translation)", kind: "guard", d: "<p>A lost figure caps confidence at 0.5 and adds a note.</p>" },
        { t: "A2A: the result comes back as a task", tech: "Task state + artifact JSON" },
        { branch: [
          { label: "Task COMPLETED", nodes: [{ t: "LangGraph saves the translation and moves on", tech: "save_translation → parse" }, { end: "Next step: parse" }] },
          { label: "Any other state or error", nodes: [{ end: "AgentCallError: the step fails", kind: "fail", sub: "the file can be retried and resumes from the checkpoint" }] }
        ] }
      ] },

    { title: "One model call through the gateway",
      nodes: [
        { t: "Build the messages", tech: "llm.messages(persona, template, ...)", d: "<p>System: the persona. User: the filled template.</p>" },
        { t: "Pick the model for this role", tech: "LlmGateway.chat_model(ModelRole.X)" },
        { branch: [
          { label: "Role has no model set", nodes: [{ end: "ModelNotConfiguredError", kind: "warn", sub: "caller falls back, e.g. Translator status \"unavailable\"" }] },
          { label: "Model configured", nodes: [
            { t: "Look in the Redis cache", tech: "RedisLlmCache · key llm:&lt;sha256&gt;", kind: "store" },
            { branch: [
              { label: "Hit", nodes: [{ end: "Cached reply, no cost" }] },
              { label: "Miss", nodes: [{ t: "Call the provider", tech: "litellm.completion(model=\"bedrock/...\")", d: "<p>Timeouts and retries come from settings.</p>" }] }
            ] } ] }
        ] },
        { t: "Check the reply", tech: "complete()", d: "<p>An empty reply or an exception becomes <code>ModelCallError</code>. The caller decides the fallback: rule-based summary, status <code>failed</code>, keyword routing, and so on.</p>" },
        { end: "Text, JSON or vectors returned" }
      ] }
  ],

  concepts: [
    { name: "Google ADK (Agent Development Kit)", what: "Google's framework for building agents. An agent receives a message in a session and yields events.", why: "The brief requires agents built with a second framework besides LangGraph.", how: "<code>McpToolAgent</code> extends ADK's <code>BaseAgent</code>. ADK's <code>Runner</code> runs it and <code>to_a2a</code> publishes it.", ex: "The Reporting Agent is an ADK agent whose only job is to run <code>Insight-Reporter</code>." },
    { name: "A2A (Agent-to-Agent protocol)", what: "An open HTTP protocol for agents from different frameworks to find each other and exchange messages and tasks.", why: "LangGraph and ADK cannot call each other's objects. A2A gives them a neutral contract.", how: "ADK agents serve A2A on loopback ports. <code>A2AClient</code> discovers them through cards and sends JSON-RPC messages.", ex: "The translate step reaches the Translation Agent on 127.0.0.1:8010." },
    { name: "Agent card", what: "A small JSON document an A2A agent publishes about itself: name, URL, protocol, input and output types, skills.", why: "Callers choose an agent by what it can do, without hard-coding ports.", how: "<code>agent_card()</code> gives each agent one skill named after its role.", ex: "Skill \"Reporting Agent\" → the card on port 8011." },
    { name: "Task", what: "A2A's unit of work, with a state (submitted, working, completed, failed) and result artifacts.", why: "The caller knows clearly whether the work finished.", how: "<code>_send</code> accepts only <code>TASK_STATE_COMPLETED</code> and reads the result artifact.", ex: "A failed task raises <code>AgentCallError</code>, which fails the step so it can be retried." },
    { name: "Deterministic agent", what: "An agent whose behaviour is fixed code, not chosen by a model.", why: "No model in the middle can quietly rewrite a translation or report. Results are reproducible and auditable.", how: "<code>McpToolAgent</code> only runs its MCP tool. The model call happens inside the tool, next to the guardrails.", ex: "The same input to the Translation Agent always leads to the same tool call." },
    { name: "LiteLLM", what: "A library with one API for many model providers.", why: "Switching between Bedrock and Groq is a settings change.", how: "<code>LiteLLMChat</code> and <code>LiteLLMEmbeddings</code>, model <code>&lt;provider&gt;/&lt;id&gt;</code> chosen per role.", ex: "Moving a role from <code>bedrock/...</code> to <code>groq/...</code> changes only the settings." },
    { name: "Model role", what: "A purpose with its own model setting: translation, RAG, reasoning or vision.", why: "Different tasks can use different models, and a missing one fails clearly.", how: "<code>ModelRole</code> enum, mapped to settings in <code>LlmGateway</code>.", ex: "The router and SQL writer use REASONING. Answers use RAG." }
  ],
  confused: [
    { a: "LangGraph", ad: "Orchestrates the audit: a graph of steps with shared state and checkpoints. Decides <i>which step runs next</i>.",
      b: "Google ADK", bd: "Builds individual agents that receive a message and produce events. Here: two agents served over A2A.",
      rule: "LangGraph is the conductor of the audit. ADK is the framework two of the players are built with." },
    { a: "Persona", ad: "The system message: who the model is and how it behaves. In <code>personas.yaml</code>.",
      b: "Prompt template", bd: "The task message with <code>$placeholders</code>, filled for each call. In <code>prompts.yaml</code>.",
      rule: "One persona can be used with many templates. <code>messages()</code> combines one of each." },
    { a: "Model role", ad: "What the call is for: translation, RAG, reasoning, vision. Used in code.",
      b: "Model id", bd: "Which provider model serves that role, e.g. <code>bedrock/...</code>. Set in <code>.env</code>.",
      rule: "Code asks for a role. Settings decide the model." }
  ],

  present: {
    intro: "Your slot is minutes 5 to 10, after Rishabh's MCP explanation.",
    prep: "Open the Workflows page and the report of a German or Spanish invoice. Have <code>prompts.yaml</code> open in an editor.",
    segs: [
      { time: "5:00–5:40", topic: "Two frameworks", points: ["The brief asks for agents from more than one framework talking over a standard protocol.", "Translation Agent and Reporting Agent are Google ADK. Everything else is LangGraph."],
        say: "\"Most of our agents are LangGraph steps, but the Translation Agent and the Reporting Agent are built with Google ADK.\"" },
      { time: "5:40–6:30", topic: "Agent cards", points: ["Each ADK agent is its own A2A server on loopback.", "Each publishes a card with a skill, for example \"Translation Agent\"."],
        demo: "Workflows page → System architecture → ADK agents node, or <code>/agents</code>.", expect: "Two agents, framework Google ADK, protocol A2A.",
        say: "\"Each ADK agent runs as its own small A2A server inside the agent container, on a loopback address, so nothing outside can call it. Each publishes an agent card.\"" },
      { time: "6:30–7:20", topic: "One A2A call", points: ["The workflow reads the cards and picks the matching skill.", "It sends JSON. The agent runs its MCP tool, Lang-Bridge.", "The result comes back as a completed task."],
        say: "\"When the workflow reaches translation, it doesn't import ADK. It reads the cards, picks the matching skill and sends a JSON message. The ADK agent runs its MCP tool and returns a completed A2A task.\"" },
      { time: "7:20–8:20", topic: "Deterministic agents", points: ["The model call happens inside the tool, next to our guardrails.", "A lost figure caps translation confidence at 0.5 and the reason is shown."],
        demo: "Open the German invoice's report.", expect: "Translation confidence and its note.",
        say: "\"Our ADK agents are deterministic. The model call happens inside the tool, next to the guardrails. No model sits in between that could quietly rewrite the result.\"" },
      { time: "8:20–9:10", topic: "LiteLLM gateway", points: ["Every model call goes through one gateway with four roles.", "Bedrock or Groq is a setting. Repeated prompts come from a Redis cache."],
        say: "\"Everything goes through one LiteLLM gateway with four roles. Switching provider is a settings change, and identical prompts are answered from a cache.\"" },
      { time: "9:10–10:00", topic: "Prompts and hand-over", points: ["Personas and templates live in two YAML files.", "Hand over to Ritin."],
        demo: "<code>prompts.yaml</code>, the <code>translate</code> template.", expect: "A readable prompt with <code>$text</code> placeholders.",
        say: "\"All prompts live in two YAML files, so they are reviewed without touching Python. Ritin now shows how questions are answered.\"" }
    ],
    tips: ["If there is a whiteboard, draw the hop: workflow → card → message → ADK → MCP tool → back.", "Say clearly that the agents are deterministic and why. It shows a decision, not a gap.", "Keep LiteLLM to about a minute. It is the supporting topic."]
  },

  viva: [
    ["F", "What is A2A?", "An open protocol for agents built with different frameworks to discover each other and exchange tasks over HTTP.", "Discovery uses agent cards. Work is a task with a state and result artifacts."],
    ["F", "What is in an agent card?", "Name, description, URL, protocol, input and output types, and skills.", "Ours: JSON-RPC interface, no streaming, <code>application/json</code> in and out, one skill named after the role."],
    ["F", "What does LiteLLM give you?", "One API for many providers, so the provider is a setting.", "Plus one place for timeouts, retries, caching and tracing. <code>LiteLLMChat</code> keeps it compatible with LangChain, LangGraph and ragas."],
    ["I", "Which agents are Google ADK agents, and why those two?", "The Translation Agent and the Reporting Agent.", "Both are self-contained steps with clear JSON input and output, so they sit behind a protocol boundary without changing the graph."],
    ["I", "How does the workflow find the right agent?", "It downloads each agent card and picks the one whose skill equals the role.", "<code>A2AClient._send</code> with <code>A2ACardResolver</code>, over the known base URLs."],
    ["I", "Do the ADK agents use an LLM?", "Not directly. They run their MCP tool, and the tool makes the model call.", "This keeps results reproducible, and no model can rewrite a translation or report in transit."],
    ["I", "What is a model role?", "A purpose with its own model setting: translation, RAG, reasoning or vision.", "An unset role fails clearly with <code>ModelNotConfiguredError</code>."],
    ["I", "How is the Langfuse trace kept connected across A2A?", "The trace position is sent inside the request as <code>_trace</code>.", "The ADK agent removes it from the request and opens its span with that parent."],
    ["I", "How does caching work for model calls?", "Redis: key <code>llm:</code> + SHA-256 of model and prompt, kept 7 days.", "Translations also have their own cache (<code>translation:v3:</code>, 30 days)."],
    ["R", "Why not just call the function instead of A2A?", "The brief requires cross-framework communication, and A2A makes the workflow depend on a published contract, not on ADK's Python objects.", "Without A2A (in tests) the delegate falls back to calling the same MCP tools directly."],
    ["R", "Then why use ADK at all?", "The brief requires a second framework, and ADK gives sessions, a runner and a ready A2A server.", "The agents are real ADK agents, with fixed behaviour by our choice."],
    ["R", "Why keep prompts in YAML?", "They can be reviewed and tuned without code changes.", "<code>$name</code> placeholders avoid escaping JSON braces. Start-up checks that the files load."],
    ["L", "What happens if an ADK agent is down or fails?", "The step fails with <code>AgentCallError</code>, and the file can be retried from its checkpoint.", "At start-up, the app stops if the agents do not start within 30 s."],
    ["L", "Are the A2A servers exposed to the network?", "No. They listen on 127.0.0.1 inside the agent container.", "The client uses <code>trust_env=False</code>, so calls never go through a proxy."],
    ["L", "What happens when the translation model is missing or fails?", "The Translator returns status <code>unavailable</code> or <code>failed</code> with a note, and the audit continues.", "A later re-validation tries again."],
    ["L", "How do you stop ADK sessions filling memory?", "Only the 20 most recent sessions are kept.", "<code>_RecentSessions</code> deletes older ones."],
    ["L", "How is the vision model used safely?", "Its reading is never used as a value, only compared with OCR.", "Differences become findings for a person. Up to 3 pages, 1600 px, and images are never sent to tracing."],
    ["L", "What are the limitations?", "Card discovery happens on every call, the agents share one container, and the ADK hop adds no reasoning.", "So A2A here shows the protocol rather than spreading load. Keeping the agents deterministic was our choice."]
  ],

  rev: {
    essentials: [
      "Translation Agent and Reporting Agent = Google ADK. Everything else = LangGraph.",
      "A2A call: card → skill match → JSON message → task COMPLETED → artifact JSON.",
      "Servers on 127.0.0.1, ports 8010 and 8011.",
      "ADK agents are deterministic: they run Lang-Bridge or Insight-Reporter.",
      "<code>delegate=a2a.run</code> is set in main.py.",
      "LiteLLM gateway: 4 roles, <code>&lt;provider&gt;/&lt;model&gt;</code>, Bedrock or Groq.",
      "Lost figure in translation → confidence at most 0.5."
    ],
    files: [
      ["a2a_agents.py", "<code>McpToolAgent</code>, <code>AgentServers.start</code>, <code>A2AClient.run</code>, <code>_send</code>"],
      ["main.py", "<code>AgentServers</code>, <code>A2AClient</code>, <code>delegate=a2a.run</code>"],
      ["workflow.py", "<code>_translate</code>, <code>_report</code>, <code>Translator.translate</code>, <code>summarise</code>"],
      ["llm.py", "<code>LlmGateway.complete</code>, <code>ModelRole</code>, <code>RedisLlmCache</code>, <code>messages</code>"],
      ["prompts/*.yaml", "<code>translator</code> persona, <code>translate</code> template"]
    ],
    walkTitle: "One workflow, start to finish: translating a German invoice",
    walk: [
      "LangGraph's translate step calls <code>A2AClient.run(\"Translation Agent\", text=...)</code>.",
      "The client finds the card with that skill (port 8010) and sends a JSON message.",
      "ADK runs <code>McpToolAgent</code>, which calls the MCP tool <code>Lang-Bridge</code>.",
      "<code>Translator</code> calls the gateway (TRANSLATION role) and checks the figures.",
      "The task completes, the workflow saves the translation and moves on to parse."
    ],
    questions: ["Which agents are ADK and why?", "Do the ADK agents use an LLM?", "Why A2A instead of a function call?", "What is a model role?", "What happens if an agent is down?"],
    demo: ["Workflows page or <code>/agents</code> ready", "German or Spanish invoice report ready", "<code>prompts.yaml</code> open at <code>translate</code>", "Hand-over sentence to Ritin practised"],
    mistakes: ["Saying the ADK agents reason with a model.", "Saying the A2A servers are reachable from outside.", "Mixing up A2A (agent → agent) and MCP (agent → tool).", "Saying FA3 had the gateway. FA3 called provider classes directly."],
    numbers: ["2 ADK agents, ports 8010 and 8011", "4 model roles", "13 prompt templates", "LLM cache 7 days, translation cache 30 days", "20 ADK sessions kept · start-up wait 30 s"]
  }
});
