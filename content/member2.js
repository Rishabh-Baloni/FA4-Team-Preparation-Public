window.FA4.members.push({
  id: "member2",
  name: "Member 2",
  theme: "Multi-framework agents and model access",
  topics: ["Google ADK agents", "A2A protocol", "LiteLLM gateway", "Prompt templates"],
  readMins: 26,
  fileCount: 8,

  intro: `
<p>The FA4 brief asks for <b>some agents in LangGraph and some in Google ADK</b>, talking to each other over the <b>Agent-to-Agent (A2A) protocol</b>. In our system the Translation Agent and the Reporting Agent are Google ADK agents. Each runs as a small A2A server inside the agent container. The LangGraph workflow finds them by reading their <i>agent cards</i> and sends them JSON requests.</p>
<p>Your second topic is how every model call is made: one <b>LiteLLM gateway</b> with four model roles (translation, RAG, reasoning, vision), and all prompts kept in two YAML files instead of in the code.</p>
<div class="note">One honest detail to know well: our ADK agents are <b>deterministic</b>. They don't call a model themselves. They run their MCP tool, and the model work happens inside that tool. This is a deliberate design choice, and examiners often ask about it.</div>`,
  status: [
    ["Translation and Reporting agents on Google ADK (<code>a2a_agents.py</code>)", "FA4", ""],
    ["A2A servers, agent cards, the A2A client", "FA4", ""],
    ["LiteLLM gateway (<code>llm.py</code>: <code>LlmGateway</code>, <code>LiteLLMChat</code>)", "FA4", "FA3 called LangChain provider classes directly"],
    ["Prompt templates in <code>prompts.yaml</code> and <code>personas.yaml</code>", "FA4", ""],
    ["Vision role (cross-checks scanned invoices)", "FA4", ""],
    ["The <code>Translator</code> and <code>ReportWriter</code> logic itself", "FA3", "FA4 added the figure guardrails and put them behind ADK and A2A"]
  ],
  goals: [
    "Explain which agents are ADK and which are LangGraph, and why.",
    "Describe an A2A call: card discovery by skill, JSON message, task result.",
    "Explain why the ADK agents don't call a model themselves.",
    "Explain what LiteLLM gives us, and what a model role is.",
    "Show how a prompt is built from a persona and a template."
  ],

  files: [
    { path: "backend/a2a_agents.py", essential: true,
      what: "Builds the two Google ADK agents, serves each over A2A, and provides the client that LangGraph uses to call them.",
      focus: "<code>ADK_AGENTS</code>, <code>McpToolAgent</code>, <code>agent_card</code>, <code>AgentServers.start</code>, <code>A2AClient.run</code>, <code>_send</code>",
      lines: "1–191 (whole file; 44–100 and 141–191 matter most)" },
    { path: "backend/main.py", essential: true,
      what: "Wires the agents into the application at start-up.",
      focus: "<code>AgentServers(...)</code>, <code>A2AClient(...)</code>, <code>delegate=a2a.run</code>, <code>_check(\"Google ADK agents (A2A)\", ...)</code>, route <code>GET /agents</code>",
      lines: "197–213, 395–398" },
    { path: "backend/workflow.py", essential: true,
      what: "Where the LangGraph workflow hands work to the ADK agents, and the translation and report code they end up running.",
      focus: "<code>self._delegate(\"Translation Agent\", ...)</code> and <code>self._delegate(\"Reporting Agent\", ...)</code>; <code>Translator.translate</code>; <code>ReportWriter.summarise</code>",
      lines: "194–262 (Translator), 552–581 (summarise), 696–701 (delegate), 902–909 (_translate), 1050–1060 (_report)" },
    { path: "backend/llm.py", essential: true,
      what: "The single gateway for every chat, embedding and vision call, built on LiteLLM, plus the prompt helpers.",
      focus: "<code>ModelRole</code>, <code>LiteLLMChat</code>, <code>LlmGateway</code> (<code>chat_model</code>, <code>complete</code>, <code>embed</code>), <code>RedisLlmCache</code>, <code>persona</code>, <code>render</code>, <code>messages</code>",
      lines: "99–112, 148–153, 194–270, 271–388, 409–439" },
    { path: "backend/prompts/personas.yaml and prompts.yaml", essential: true,
      what: "All system personas and prompt templates, with <code>$name</code> placeholders.",
      focus: "Persona <code>translator</code>; templates <code>translate</code> and <code>report_summary</code>; skim the list of names",
      lines: "personas 1–30; prompts 1–30" },
    { path: "backend/workflow.py + extraction.py + validation.py (vision)", essential: false,
      what: "The vision model reads the first pages of a scanned invoice, and any difference from OCR is reported for a person to check.",
      focus: "<code>_read_page_images</code>, <code>page_images</code>, <code>compare_with_image</code>",
      lines: "workflow 935–950; extraction 117–130; validation 284–300" }
  ],

  details: [
    { path: "backend/a2a_agents.py",
      why: "The brief requires agents from two frameworks that talk over A2A. This file holds the whole cross-framework part: the ADK agents, their servers and the client.",
      inside: "<code>ADK_AGENTS</code> names the two roles. <code>McpToolAgent</code> is an ADK <code>BaseAgent</code>. When it receives a message it parses the JSON, calls <code>toolbox.run(role, **request)</code> (MCP), and replies with the result as JSON. <code>AgentServers.start</code> turns each agent into an A2A web app with ADK's <code>to_a2a(...)</code> and runs it with uvicorn on <code>127.0.0.1</code> (one port per agent). <code>A2AClient</code> is how LangGraph calls them.",
      input: "Client side: a role name and a JSON-able request. Server side: an A2A message whose text is JSON.",
      process: "The client fetches the agent cards, picks the agent whose skill equals the role, sends the message and waits for the task. The server's agent runs the MCP tool.",
      output: "The tool result as a dict, or <code>AgentCallError</code>.",
      code: `
class McpToolAgent(BaseAgent):
    async def _run_async_impl(self, ctx):
        request = json.loads("".join(p.text for p in ctx.user_content.parts if p.text))
        parent = request.pop(TRACE_KEY, None)               # keeps the Langfuse trace connected
        with observe(f"ADK {self.name}", "agent", parent=parent):
            result = await asyncio.to_thread(self.toolbox.run, self.role, **request)
        yield Event(author=self.name, ..., content=types.Content(role="model",
                    parts=[types.Part(text=json.dumps(result, default=str))]))`,
      fns: [
        ["agent_card(role, url)", "the card: name, description, JSON-RPC interface URL, input and output <code>application/json</code>, one skill named after the role."],
        ["AgentServers.start", "<code>to_a2a(agent, agent_card=..., runner=Runner(...))</code>, starts uvicorn in a thread, and waits up to 30 s for it to be ready."],
        ["A2AClient.discover", "reads every card. Served at <code>GET /agents</code>."],
        ["A2AClient.run / _send", "discover by skill, <code>ClientFactory(...).create(card)</code>, <code>send_message</code>, and require <code>TASK_STATE_COMPLETED</code>, then parse the artifact JSON."],
        ["_RecentSessions", "ADK's in-memory sessions, capped at the 20 most recent so memory doesn't grow forever."]
      ],
      next: "main.py passes <code>a2a.run</code> into AuditWorkflow as <code>delegate</code>.",
      adv: "<code>trust_env=False</code> on the HTTP client: these are loopback calls and must never go through a proxy. The trace position travels inside the request as <code>_trace</code>, so the ADK agent's span appears under the right workflow step in Langfuse." },

    { path: "backend/main.py (agent wiring)",
      why: "The agents must be running before the folder monitor starts sending them invoices.",
      inside: "One shared <code>ToolBox</code> is created first. <code>AgentServers</code> gets it, with the two ports from settings (<code>a2a_translation_port</code> 8010, <code>a2a_reporting_port</code> 8011). <code>A2AClient</code> gets the two base URLs. The workflow gets <code>delegate=a2a.run</code>. Finally <code>_check(\"Google ADK agents (A2A)\", agent_servers.start)</code> starts them, or stops start-up with a clear error.",
      input: "Settings.",
      process: "Construction order: tools → agent servers → client → workflow → monitor → start agents.",
      output: "Running A2A servers and a workflow that uses them.",
      fns: [["GET /agents", "lists the discovered agent cards (name, URL, protocol, framework, skills)."]],
      next: "The workflow's translate and report nodes now go through A2A." },

    { path: "backend/workflow.py (delegation, Translator, ReportWriter)",
      why: "This is where LangGraph meets ADK, and where the actual translation and summary are produced.",
      inside: "<code>_translate</code> calls <code>self._delegate(\"Translation Agent\", text=...)</code>. Over A2A, the ADK Translation Agent runs MCP tool <code>Lang-Bridge</code>, which detects the language and calls <code>Translator.translate</code>. <code>_report</code> calls <code>self._delegate(\"Reporting Agent\", report_input={...})</code>, and the ADK Reporting Agent runs <code>Insight-Reporter</code>, which writes the JSON and HTML report.",
      input: "Raw invoice text, or the report input (findings, recommendation, ...).",
      process: "Translator: English text needs no translation. Otherwise check the Redis cache, translate chunk by chunk through the gateway, and take the lowest confidence. Then the guardrail: if a figure from the original is missing in the English text, confidence is capped at 0.5 with a note.",
      output: "<code>{code, confidence, translation}</code> / <code>{report, json_path, html_path}</code>",
      code: `
if lost := figures_not_in(text, translated):   # guardrail: a translation must not change the figures
    confidence = min(confidence, 0.5)
    note = "Figures in the original are missing from the English text: " + ", ".join(lost[:5])`,
      fns: [
        ["Translator.translate", "cache key <code>translation:v3:&lt;lang&gt;:&lt;text&gt;</code>. Results are kept for 30 days."],
        ["Translator._translate_chunk", "asks for JSON <code>{translation, confidence}</code>. If the model ignores JSON, the text is kept but confidence becomes 0.5. Confidence is also capped by how English the output looks."],
        ["ReportWriter.summarise", "model-written summary. If it contains a figure not in its input, the rule-based summary is used instead."]
      ],
      next: "Both use <code>LlmGateway</code> from llm.py for the model call.",
      adv: "Without A2A (for example in unit tests), <code>delegate</code> defaults to <code>self.tools.run</code>, which calls the same MCP tools directly. That's why the agents are a thin, swappable layer." },

    { path: "backend/llm.py",
      why: "Many parts of the system need a model: translation, RAG answers, the router, SQL writing, the evaluator, embeddings, vision. One gateway means one place for provider settings, timeouts, retries, caching and tracing.",
      inside: "<code>LiteLLMChat</code> is a LangChain chat model whose calls go through <code>litellm.completion</code>, so LangGraph, ragas and LangChain's cache all work with it. <code>LlmGateway</code> maps each <code>ModelRole</code> to a model ID from settings, builds the model on first use, and offers <code>complete</code>, <code>complete_json</code> and <code>embed</code>. The provider is <code>bedrock</code> or <code>groq</code>, and the model name becomes <code>&lt;provider&gt;/&lt;model id&gt;</code>.",
      input: "A role and a list of messages.",
      process: "Pick or build the model, set the calling role for tracing, invoke, and check for an empty reply.",
      output: "Text, a parsed JSON object, or vectors. Errors are wrapped as <code>ModelCallError</code> or <code>ModelNotConfiguredError</code>.",
      code: `
def complete(self, role, messages, *, max_tokens=1500):
    model = self.chat_model(role)            # raises ModelNotConfiguredError if no model for this role
    try:
        response = model.invoke(_to_messages(messages), max_tokens=max_tokens)
    except Exception as exc:
        raise ModelCallError(f"{role.value} model call failed: {exc}") from exc
    ...`,
      fns: [
        ["ModelRole", "TRANSLATION, RAG, REASONING, VISION. Each has its own model setting in <code>.env</code>."],
        ["chat_model(role, shared=False)", "ragas changes the temperature of the model it gets, so it receives its own copy."],
        ["RedisLlmCache", "LangChain cache in Redis. Key <code>llm:</code> + SHA-256 of model and prompt, kept 7 days. A repeated prompt costs nothing."],
        ["persona / render / messages", "load the system persona and fill a template with <code>string.Template</code>. <code>messages</code> can attach page images for the vision role."],
        ["check_models", "<code>python -m llm</code> in the container sends one test call per role."]
      ],
      next: "Every module that needs a model gets the gateway: Translator, ReportWriter, RAG, QueryWorkflow, TriadEvaluator.",
      adv: "Traces never contain page images: <code>_without_images</code> replaces them with <code>[image]</code>, because images can't be masked for sensitive data." },

    { path: "backend/prompts/*.yaml",
      why: "Prompts change more often than code, and reviewers want to read them in one place.",
      inside: "<code>personas.yaml</code> holds system messages per role (translator, auditor, rag_assistant, judge, query_router, sql_analyst, ...). <code>prompts.yaml</code> holds 13 templates (translate, report_summary, rag_answer, rag_judge, rag_rewrite, router_classify, sql_generate, ...). Placeholders use <code>$name</code>, so JSON braces in prompts need no escaping. Both files are mounted read-only into the container.",
      input: "Values such as <code>$source_language</code>, <code>$text</code>.",
      process: "<code>messages(\"translator\", \"translate\", source_language=..., text=...)</code> → [system persona, user prompt].",
      output: "A chat message list for the gateway.",
      fns: [["render", "missing values become empty strings, and the result is stripped."]],
      next: "main.py checks at start-up that the prompt files load (<code>_check(\"prompts/...\")</code>)." },

    { path: "Vision cross-check (optional)",
      why: "OCR can misread a scanned total. A multi-modal model looking at the page image gives an independent second reading.",
      inside: "For Tesseract-read invoices, <code>_read_page_images</code> sends up to 3 page images (max 1600 px) to the VISION role with the <code>read_scan</code> prompt. <code>compare_with_image</code> reports a finding when the model's reading differs from the OCR value.",
      input: "Page images.", process: "Vision model reading compared field by field.", output: "Findings for a person to check.",
      fns: [["compare_with_image", "the model's reading is <b>never</b> used as a value, only as a warning."]],
      next: "The findings join the normal data validation results." }
  ],

  flows: [
    { title: "1. The workflow asks the ADK Translation Agent to translate",
      diagram: "LangGraph node _translate\n   │ self._delegate(\"Translation Agent\", text=...)  = A2AClient.run\n   ▼\nA2AClient._send ── GET agent card ──► http://127.0.0.1:8010  (and :8011)\n   │  pick the card whose skill name == \"Translation Agent\"\n   │  send_message(JSON text)  ── A2A JSON-RPC ──►  ADK app (to_a2a) → Runner → McpToolAgent\n   │                                                   │ toolbox.run(\"Translation Agent\", ...)  (MCP)\n   │                                                   ▼\n   │                                               Lang-Bridge → Translator → LlmGateway → LiteLLM → Bedrock\n   ◄── task COMPLETED, artifact = JSON result ─────────┘\n   ▼\nsave_translation(...) and continue to parse",
      steps: [
        { t: "Delegate", who: "AuditWorkflow._translate", d: "The node doesn't know about ADK. It calls <code>self._delegate(\"Translation Agent\", text=raw_text)</code>, which main.py set to <code>A2AClient.run</code>." },
        { t: "Discover by skill", who: "A2AClient._send", d: "For each known base URL, <code>A2ACardResolver</code> downloads the agent card. The first card with a skill named <code>Translation Agent</code> is chosen. If none matches: <code>AgentCallError(\"No agent offers the skill ...\")</code>." },
        { t: "Send the message", d: "The request (plus the trace position <code>_trace</code>) is serialised to JSON and sent as a user text message through an A2A client created from the card (JSON-RPC binding, no streaming)." },
        { t: "ADK runs the agent", who: "to_a2a → Runner → McpToolAgent", d: "ADK's A2A app receives it, creates a session and runs the agent. The agent parses the JSON and calls the MCP tool for its role (<code>Lang-Bridge</code>)." },
        { t: "The tool does the model work", who: "Translator.translate", d: "Cache check, chunked translation through the LiteLLM gateway, then the figure guardrail." },
        { t: "Result comes back as a task", d: "The agent yields an event whose text is the JSON result. The client waits for a task in state <code>COMPLETED</code> and parses the artifact. Any other state raises <code>AgentCallError</code>, which fails the node, so the file can be retried." }
      ] },
    { title: "2. One model call through the gateway",
      steps: [
        { t: "Build the messages", who: "llm.messages", d: "<code>messages(\"translator\", \"translate\", source_language=\"German\", text=chunk)</code> → system: translator persona, user: the filled template." },
        { t: "Pick the model for the role", who: "LlmGateway.chat_model", d: "<code>ModelRole.TRANSLATION</code> → <code>LLM_TRANSLATION_MODEL</code>. If it isn't set: <code>ModelNotConfiguredError</code>, which the Translator turns into status <code>unavailable</code>." },
        { t: "Cache, then LiteLLM", who: "LiteLLMChat", d: "LangChain checks <code>RedisLlmCache</code> first. On a miss, <code>litellm.completion(model=\"bedrock/...\")</code> with timeout and retries from settings." },
        { t: "Check and return", d: "Empty replies raise <code>ModelCallError</code>. The caller decides the fallback (rule-based summary, status <code>failed</code>, keyword routing, ...)." }
      ] }
  ],

  concepts: [
    { name: "Google ADK (Agent Development Kit)", what: "Google's framework for building agents. An agent receives a message in a session and yields events.", why: "The brief requires some agents in a different framework from LangGraph.", how: "<code>McpToolAgent</code> extends ADK's <code>BaseAgent</code>. ADK's <code>Runner</code> and <code>InMemorySessionService</code> run it, and <code>to_a2a</code> publishes it." },
    { name: "A2A (Agent-to-Agent protocol)", what: "An open protocol for agents built with different frameworks to find each other and exchange messages and tasks over HTTP.", why: "LangGraph and ADK agents can't call each other's objects. A2A gives them a common, framework-neutral contract.", how: "ADK agents serve A2A on loopback ports. <code>A2AClient</code> discovers them through cards and sends JSON-RPC messages." },
    { name: "Agent card", what: "A small JSON document an A2A agent publishes about itself: name, URL, protocol, input and output types, skills.", why: "Clients choose an agent by what it can do, without hard-coding which port is which.", how: "<code>agent_card()</code>: one skill per agent, named after its role. The client picks the card whose skill matches." },
    { name: "Task", what: "A2A's unit of work, with a state (submitted, working, completed, failed) and result artifacts.", why: "It tells the caller clearly whether the work finished.", how: "<code>_send</code> accepts only <code>TASK_STATE_COMPLETED</code> and reads the result from the task's artifacts." },
    { name: "Deterministic agent", what: "An agent whose behaviour is fixed code, not decided by a model.", why: "A model in the middle could rewrite a translation or a report on the way through. Keeping it out makes results reproducible and auditable.", how: "<code>McpToolAgent</code> only runs its MCP tool. The model call happens inside the tool, where the guardrails are." },
    { name: "LiteLLM", what: "A library with one API for many model providers.", why: "Switching between Bedrock and Groq is a settings change, not a code change, with one place for timeouts, retries and caching.", how: "<code>LiteLLMChat</code> / <code>LiteLLMEmbeddings</code>, with model <code>&lt;provider&gt;/&lt;id&gt;</code> chosen per <code>ModelRole</code>." },
    { name: "Prompt template and persona", what: "A persona is the system message (who the model is). A template is the task prompt with placeholders.", why: "Prompts are reviewed and tuned without touching Python.", how: "<code>personas.yaml</code> and <code>prompts.yaml</code>, filled by <code>render</code> using <code>$name</code> placeholders." }
  ],

  script: {
    intro: "About five minutes. Have the Workflows page and a German or Spanish invoice report ready.",
    steps: [
      { time: "0:00", say: "\"The brief asked for agents from more than one framework that talk through a standard protocol. Most of our agents are LangGraph nodes, but the Translation Agent and the Reporting Agent are built with Google ADK.\"" },
      { time: "0:40", say: "\"Each ADK agent runs as its own small A2A server inside the agent container, on a loopback address, so nothing outside can call it. Each publishes an agent card: a name, a URL and a skill, for example <i>Translation Agent</i>.\"",
        demo: "Workflows page → System architecture → the <i>ADK agents over A2A</i> node, or the agent API route <code>/agents</code>: two agents, framework Google ADK, protocol A2A." },
      { time: "1:30", say: "\"When the LangGraph workflow reaches translation, it doesn't import ADK. It reads the agent cards, picks the one with the matching skill, and sends a JSON message. The ADK agent runs its MCP tool, Lang-Bridge, and sends the result back as a completed A2A task.\"" },
      { time: "2:20", say: "\"A design choice worth mentioning: our ADK agents are deterministic. The model call happens inside the tool, next to our guardrails. For example, if a translation loses a figure, its confidence is capped at 0.5 and the reason is shown. No model sits in between that could quietly rewrite the result.\"",
        demo: "Open a German invoice's report: translation confidence and note." },
      { time: "3:20", say: "\"My second topic is how we call models at all. Everything goes through one LiteLLM gateway with four roles: translation, RAG, reasoning and vision. Switching from Bedrock to Groq is a settings change. Identical prompts are answered from a Redis cache, which saves cost and makes demos repeatable.\"" },
      { time: "4:10", say: "\"All prompts live in two YAML files: personas for the system message and templates for the task. You can review and tune them without touching Python. So: ADK agents with A2A for the cross-framework part, and one gateway with templates for every model call. Next, Member 3 shows how questions are answered.\"",
        demo: "Briefly show <code>prompts.yaml</code> with the <code>translate</code> template." }
    ],
    tips: ["Draw the A2A hop on the whiteboard if one is available: workflow → card → message → ADK → MCP tool → back.", "Say clearly that the ADK agents are deterministic, and why. It shows a decision, not a gap.", "Keep LiteLLM to one minute. It is the supporting topic."]
  },

  viva: [
    ["Which agents are Google ADK agents, and why those two?", "The Translation Agent and the Reporting Agent. Both are self-contained steps with a clear JSON input and output, so they can sit behind a protocol boundary without changing the graph. All other agents are LangGraph nodes."],
    ["What is A2A, and why not just call the function?", "A framework-neutral HTTP protocol for agents to discover each other and exchange tasks. The brief requires cross-framework communication. A2A means the workflow depends on a published contract (card and messages), not on ADK's Python objects."],
    ["How does the workflow find the right agent?", "<code>A2AClient._send</code> downloads the agent card from each known base URL and picks the card whose skill name equals the role, for example \"Translation Agent\"."],
    ["What is in an agent card?", "Name, description, version, the JSON-RPC interface URL and protocol version, capabilities (no streaming), input and output types (<code>application/json</code>), and one skill named after the role."],
    ["What happens if an ADK agent is down or fails?", "At start-up, <code>_check(\"Google ADK agents (A2A)\")</code> stops the app if they can't start within 30 s. At run time, any error or a task that isn't COMPLETED raises <code>AgentCallError</code>. The node fails, the file event becomes failed, and it can be retried, resuming from the checkpoint."],
    ["Are the A2A servers exposed to the network?", "No. They listen on <code>127.0.0.1</code> inside the agent container, and the client uses <code>trust_env=False</code>, so calls never go through a proxy."],
    ["Do the ADK agents use an LLM?", "Not directly. They are deterministic <code>BaseAgent</code>s that run their MCP tool. The tool makes the model call (Translator, ReportWriter), next to the guardrails. This keeps results reproducible, and no model can rewrite a translation or report in transit."],
    ["Then why use ADK at all?", "The brief requires agents built with a second framework, communicating over A2A. ADK gives us sessions, a runner and a ready A2A server (<code>to_a2a</code>). The agents are real ADK agents, just with fixed behaviour."],
    ["How is the Langfuse trace kept connected across A2A?", "<code>A2AClient.run</code> adds the current trace position as <code>_trace</code> to the request. The ADK agent pops it and opens its span with that parent."],
    ["How do you stop ADK sessions from filling memory?", "<code>_RecentSessions</code> keeps only the 20 most recent sessions and deletes older ones."],
    ["What does LiteLLM give you?", "One API for Bedrock and Groq (and others), so the provider is a setting. It also gives one place for timeouts, retries, caching and tracing. <code>LiteLLMChat</code> keeps it compatible with LangChain, LangGraph and ragas."],
    ["What is a model role?", "A purpose with its own model setting: translation, RAG, reasoning, vision. Different tasks can use different models, and an unset role fails clearly with <code>ModelNotConfiguredError</code>."],
    ["What happens when the translation model is not configured or fails?", "The Translator returns status <code>unavailable</code> or <code>failed</code> with a plain note, and the audit continues. A later re-validation tries the translation again."],
    ["How do you protect figures during translation?", "<code>figures_not_in(original, translation)</code> compares significant numbers in any format. If one is missing, confidence is capped at 0.5 and the note lists the lost figures."],
    ["How does caching work for model calls?", "<code>RedisLlmCache</code>: key <code>llm:</code> + SHA-256 of the model string and prompt, kept 7 days. Translations also have their own cache (<code>translation:v3:</code> keys, 30 days)."],
    ["Why keep prompts in YAML?", "They are reviewed and tuned without code changes. <code>$name</code> placeholders avoid escaping JSON braces, and the files are mounted read-only. Start-up checks that they load."],
    ["How is the vision model used safely?", "It only reads scanned pages (max 3 pages, 1600 px). Its reading is never used as a value, only compared with OCR, and differences become findings for a person to check. Images are never sent to the tracing server."],
    ["Limitations?", "Card discovery happens on every call (simple, slightly slower). The agents are in the same container, so A2A here shows the protocol rather than spreading load. The ADK agents add a hop without adding reasoning, which was our choice."]
  ],

  revision: [
    "Translation Agent and Reporting Agent = Google ADK. Everything else = LangGraph.",
    "A2A call: card → skill match → JSON message → task COMPLETED → artifact JSON.",
    "Servers on 127.0.0.1, ports 8010 and 8011, started by <code>AgentServers.start</code> (30 s timeout).",
    "<code>McpToolAgent</code> is deterministic and runs its MCP tool (Lang-Bridge / Insight-Reporter).",
    "<code>delegate=a2a.run</code> is set in main.py. Without it, the tools are called directly.",
    "Trace continuity through <code>_trace</code> in the request.",
    "LiteLLM gateway: 4 roles, <code>&lt;provider&gt;/&lt;model&gt;</code>, Bedrock or Groq.",
    "Caches: <code>llm:</code> (7 days), <code>translation:</code> (30 days).",
    "Translation guardrail: a lost figure caps confidence at 0.5.",
    "Prompts: personas.yaml + prompts.yaml, <code>$name</code> placeholders, rendered by <code>messages()</code>."
  ],
  numbers: "<ul><li>2 ADK agents, ports 8010 / 8011</li><li>4 model roles</li><li>13 prompt templates</li><li>20 kept ADK sessions</li><li>Vision: up to 3 pages, 1600 px</li></ul>"
});
