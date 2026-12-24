window.FA4.members.push({
  id: "rishabh",
  name: "Rishabh Baloni",
  focus: "Google ADK agents and A2A communication",
  share: 35,
  readMins: 30,
  pkey: "rishabh.v2",
  resp: {
    lead: "You explain <b>how our agents are built with Google ADK</b> and <b>how they talk to the LangGraph workflow over A2A</b>.",
    what: "<p>The audit is a LangGraph workflow. Two of its agents, the Translation Agent and the Reporting Agent, are built with a second framework, <b>Google ADK</b>. Each runs as a small <b>A2A</b> server inside the agent container. When the workflow reaches translation or reporting, it finds the right agent by its card, sends a JSON request and waits for a completed task.</p>",
    why: "<p>The FA4 brief asks for agents built with more than one framework that communicate over the Agent-to-Agent protocol. Two frameworks cannot call each other's objects directly, so they need a neutral contract. A2A is that contract.</p>",
    how: "<p><code>AuditWorkflow</code> calls a <i>delegate</i>, which at run time is <code>A2AClient.run</code>. The client matches the agent's role against the skills in the agent cards, sends a message, and accepts only a task in state COMPLETED. On the other side ADK's <code>Runner</code> runs our <code>McpToolAgent</code>, which executes one MCP tool and returns its result as JSON.</p>",
    owns: [
      ["ADK agent architecture", "<code>McpToolAgent</code>, how it is configured, and why its behaviour is fixed code."],
      ["Agent lifecycle", "Start-up, sessions, one request, removal of old sessions."],
      ["Agent Cards and discovery", "What a card says and how an agent is chosen by skill."],
      ["Cross-framework calls", "The request, the task, the response, and what happens when any of them fails."],
      ["The two jobs the agents do", "Translation and reporting, from hand-off to saved result."]
    ],
    goals: [
      "Say which agents are ADK, which are LangGraph, and why.",
      "Draw one A2A call from memory: card, skill match, message, completed task.",
      "Explain why our ADK agents do not call a model themselves.",
      "Name the ways a call can fail (agent not started, no matching card, tool error, unfinished task) and what the workflow does.",
      "Explain how the translation and report results get back into the audit."
    ],
    bounds: [
      ["How the MCP tool is found and run", "member2/4/0", "Kunal"],
      ["How the model call inside the tool is made", "member3/4/0", "Ritin"],
      ["How the call appears in Langfuse", "member4/3", "Udit"],
      ["Checkpoints and resume", "shared:recovery", "Shared"]
    ],
    note: "Know this detail well: our ADK agents are <b>deterministic</b>. They run their MCP tool, and the model call happens inside that tool, next to the guardrails. It is a deliberate choice, and evaluators are likely to ask about it."
  },
  concepts: [
    {
      name: "Agent framework",
      what: "A library that gives an agent its structure: how it receives input, keeps a session and returns output.",
      why: "Without one, every agent needs its own hand-written loop, session handling and server.",
      how: "We use two. LangGraph orchestrates the audit. Google ADK builds the two agents that work for it.",
      ex: "LangGraph decides that translation is next. An ADK agent carries it out."
    },
    {
      name: "Google ADK (Agent Development Kit)",
      what: "Google's framework for building agents. An agent receives a message in a session and yields events.",
      why: "The brief requires agents built with a second framework besides LangGraph.",
      how: "<code>McpToolAgent</code> extends ADK's <code>BaseAgent</code>. ADK's <code>Runner</code> runs it and <code>to_a2a</code> publishes it.",
      ex: "The Reporting Agent is an ADK agent whose only job is to run <code>Insight-Reporter</code>."
    },
    {
      name: "A2A (Agent-to-Agent protocol)",
      what: "An open HTTP protocol for agents from different frameworks to find each other and exchange messages and tasks.",
      why: "LangGraph and ADK cannot call each other's objects. A2A gives them a neutral contract.",
      how: "ADK agents serve A2A on loopback ports. <code>A2AClient</code> discovers them through cards and sends JSON-RPC messages.",
      ex: "The translate step reaches the Translation Agent on 127.0.0.1:8010."
    },
    {
      name: "Agent card",
      what: "A small JSON document an A2A agent publishes about itself: name, URL, protocol, input and output types, skills.",
      why: "Callers choose an agent by what it can do, without hard-coding ports.",
      how: "<code>agent_card()</code> gives each agent one skill named after its role.",
      ex: "Skill \"Reporting Agent\" → the card on port 8011."
    },
    {
      name: "Task",
      what: "A2A's unit of work, with a state (submitted, working, completed, failed) and result artifacts.",
      why: "The caller knows clearly whether the work finished.",
      how: "<code>_send</code> accepts only <code>TASK_STATE_COMPLETED</code> and reads the result artifact.",
      ex: "A failed task raises <code>AgentCallError</code>, which fails the step so it can be retried."
    },
    {
      name: "Deterministic agent",
      what: "An agent whose behaviour is fixed code, not chosen by a model.",
      why: "No model in the middle can quietly rewrite a translation or report. Results are reproducible and auditable.",
      how: "<code>McpToolAgent</code> only runs its MCP tool. The model call happens inside the tool, next to the guardrails.",
      ex: "The same input to the Translation Agent always leads to the same tool call."
    },
    {
      name: "Delegate",
      what: "A function the workflow is given at start-up and calls when it wants an agent to do something.",
      why: "The workflow never imports ADK, so either side can change without the other.",
      how: "<code>delegate=a2a.run</code> in main.py. Without A2A, for example in unit tests, it defaults to <code>self.tools.run</code>, which calls the same tools directly.",
      ex: "<code>self._delegate(\"Translation Agent\", text=...)</code>"
    }
  ],
  confused: [
    {
      a: "LangGraph",
      ad: "Orchestrates the audit: a graph of steps with shared state and checkpoints. Decides <i>which step runs next</i>.",
      b: "Google ADK",
      bd: "Builds individual agents that receive a message and produce events. Here: two agents served over A2A.",
      rule: "LangGraph is the conductor of the audit. ADK is the framework two of the players are built with."
    },
    {
      a: "MCP",
      ad: "Agent → <b>tool</b>. How an agent discovers and calls a tool (list tools, call tool, JSON). Our server is in-process, with no port.",
      b: "A2A",
      bd: "Agent → <b>agent</b>. How agents built with different frameworks find each other (agent cards) and exchange tasks over HTTP.",
      rule: "MCP connects agents to tools. A2A connects agents to other agents. Our ADK agents are reached by A2A, then use MCP."
    },
    {
      a: "Agent card",
      ad: "Describes what an agent <i>can</i> do. Read before the call.",
      b: "Task",
      bd: "Describes one piece of work and its state. Returned by the call.",
      rule: "Card = who can help. Task = did it finish."
    }
  ],
  flows: [
    {
      title: "Who talks to whom: one translation request",
      intro: "Read from top to bottom. Solid arrows are requests, dashed arrows are replies.",
      seq: [
        ["LangGraph", "A2A client", "run(\"Translation Agent\", text)", "g", "The translate step calls its delegate."],
        ["A2A client", "ADK agent", "GET agent card", "r", "Both cards are read: 127.0.0.1:8010 and :8011."],
        ["ADK agent", "A2A client", "card with skill \"Translation Agent\"", "r", "", 1],
        ["A2A client", "ADK agent", "send_message: JSON request", "r", "JSON-RPC, no streaming. Includes the trace position as _trace."],
        ["ADK agent", "MCP tool", "toolbox.run(role, **request)", "k", "Runner → McpToolAgent → Lang-Bridge."],
        ["MCP tool", "ADK agent", "{code, confidence, translation}", "k", "The model call happens inside the tool.", 1],
        ["ADK agent", "A2A client", "task COMPLETED + artifact JSON", "r", "", 1],
        ["A2A client", "LangGraph", "result as a dict", "g", "The workflow saves the translation and moves on to parse.", 1]
      ]
    },
    {
      title: "The workflow asks the ADK Translation Agent to translate",
      intro: "Watch which layer does what. The step titles say which framework is in charge.",
      nodes: [
        {
          t: "LangGraph: the translate step hands off the work",
          tech: "AuditWorkflow._translate → self._delegate = A2AClient.run",
          d: "<p>The step does not import ADK. It calls the delegate that main.py set.</p>"
        },
        {
          t: "A2A: find the agent by its skill",
          tech: "A2AClient._send · A2ACardResolver",
          d: "<p>The client downloads the card from each base URL (127.0.0.1:8010 and :8011) and picks the first card with a skill named \"Translation Agent\".</p>"
        },
        {
          branch: [
            {
              label: "A card matches",
              nodes: [
                {
                  t: "A2A: send the JSON message",
                  tech: "send_message (JSON-RPC, no streaming)",
                  d: "<p>The request plus <code>_trace</code> (the trace position) is sent as a user text message.</p>"
                }
              ]
            },
            { label: "No card matches", nodes: [{ end: "AgentCallError", kind: "fail", sub: "\"No agent offers the skill ...\"" }] }
          ]
        },
        {
          t: "ADK: run the agent",
          tech: "to_a2a app → Runner → McpToolAgent",
          d: "<p>ADK's A2A app receives the message, creates a session and runs the agent. The agent parses the JSON.</p>"
        },
        {
          t: "MCP: run the agent's tool",
          tech: "toolbox.run(\"Translation Agent\") → Lang-Bridge",
          d: "<p>The deterministic agent calls its one tool. No model decides anything at this point.</p>"
        },
        {
          t: "LiteLLM: the tool makes the model call",
          tech: "Translator.translate → LlmGateway.complete → litellm",
          d: "<p>Cache check, chunked translation, then the figure guardrail.</p>"
        },
        {
          t: "Guardrail: are all figures still there?",
          tech: "figures_not_in(original, translation)",
          kind: "guard",
          d: "<p>A lost figure caps confidence at 0.5 and adds a note.</p>"
        },
        { t: "A2A: the result comes back as a task", tech: "Task state + artifact JSON" },
        {
          branch: [
            {
              label: "Task COMPLETED",
              nodes: [{ t: "LangGraph saves the translation and moves on", tech: "save_translation → parse" }, { end: "Next step: parse" }]
            },
            {
              label: "Any other state or error",
              nodes: [{ end: "AgentCallError: the step fails", kind: "fail", sub: "the file can be retried and resumes from the checkpoint" }]
            }
          ]
        }
      ]
    },
    {
      title: "The reporting request",
      intro: "The same path with a different skill. The report step runs near the end of the audit.",
      nodes: [
        {
          t: "LangGraph: decide the recommendation, then hand off",
          tech: "AuditWorkflow._report → self._delegate(\"Reporting Agent\", report_input={...})",
          d: "<p>The recommendation comes from the findings, in our own code. The agent writes the report. It does not decide the outcome.</p>"
        },
        { t: "A2A: match the skill and send", tech: "A2AClient._send · card on port 8011" },
        { t: "ADK: run the Reporting Agent", tech: "McpToolAgent → toolbox.run(\"Reporting Agent\") → Insight-Reporter" },
        {
          t: "Write the summary and check its figures",
          tech: "ReportWriter.summarise · figures_not_in",
          kind: "guard",
          d: "<p>If the model invented a figure, the rule-based summary is used instead.</p>"
        },
        { end: "{report, json_path, html_path}", sub: "returned as a completed task; the index step follows" }
      ]
    },
    {
      title: "Life of an ADK agent",
      nodes: [
        {
          t: "Build the tools and the agent servers",
          tech: "build_services · AgentServers(toolbox, ports)",
          d: "<p>One shared ToolBox is created first and handed to the agents.</p>"
        },
        { t: "Publish each agent", tech: "to_a2a(agent, agent_card=..., runner=Runner(...))" },
        { t: "Start one local server per agent", tech: "uvicorn in a thread · 127.0.0.1:8010 and :8011" },
        {
          branch: [
            { label: "Ready within 30 s", nodes: [{ end: "Start-up continues" }] },
            { label: "Not ready", nodes: [{ end: "Application start-up stops", kind: "fail", sub: "error names \"Google ADK agents (A2A)\"" }] }
          ]
        },
        { t: "For each request: session, run, reply", tech: "Runner → _run_async_impl → Event" },
        { t: "Keep only the 20 most recent sessions", tech: "_RecentSessions", kind: "store" },
        { loop: "Wait for the next request" }
      ]
    }
  ],
  files: [
    {
      path: "backend/a2a_agents.py",
      essential: true,
      see: 0,
      purpose: "The two Google ADK agents, their A2A servers, and the client that LangGraph uses to call them.",
      fns: "<code>ADK_AGENTS</code>, <code>McpToolAgent</code>, <code>agent_card</code>, <code>AgentServers.start</code>, <code>A2AClient.run</code>, <code>_send</code>",
      lines: "1–191 (whole file). Most important: 46–98 and 136–191."
    },
    {
      path: "backend/main.py · agent wiring",
      essential: true,
      see: 3,
      purpose: "Starts the agent servers and hands the A2A client to the workflow.",
      fns: "<code>AgentServers(...)</code>, <code>A2AClient(...)</code>, <code>delegate=a2a.run</code>, <code>_check(\"Google ADK agents (A2A)\", ...)</code>, <code>GET /agents</code>",
      lines: "197–213 · 395–398"
    },
    {
      path: "backend/workflow.py · delegation, Translator, ReportWriter",
      essential: true,
      see: 4,
      purpose: "The hand-off points in the workflow, and the translation and summary code the agents end up running.",
      fns: "<code>_translate</code>, <code>_report</code>, <code>Translator.translate</code>, <code>_translate_chunk</code>, <code>ReportWriter.summarise</code>",
      lines: "194–249 (Translator) · 558–581 (summarise) · 902–909 (_translate) · 1018–1079 (_report, delegate call at 1055)"
    }
  ],
  walk: [
    {
      title: "The ADK agent itself",
      file: "backend/a2a_agents.py · ADK_AGENTS, McpToolAgent",
      purpose: "<b>What:</b> one agent class used for both roles. <b>Why:</b> the two agents differ only in their role and tool, so one small class is enough.",
      steps: [
        "<code>ADK_AGENTS</code> names the two roles: Translation Agent and Reporting Agent.",
        "<code>McpToolAgent</code> extends ADK's <code>BaseAgent</code> and implements <code>_run_async_impl</code>, the method ADK calls for every message.",
        "It joins the text parts of the message and parses them as JSON.",
        "It removes the trace position and opens a trace span under it.",
        "It runs its MCP tool in a worker thread, so a slow tool does not block the server's event loop.",
        "It yields one ADK <code>Event</code> whose text is the tool result as JSON."
      ],
      example: "<p>Message <code>{\"text\": \"Rechnung Nr. 4711 ...\"}</code> → <code>toolbox.run(\"Translation Agent\", text=...)</code> → <code>{code, confidence, translation}</code>.</p>",
      input: "An ADK context whose message text is JSON.",
      output: "One event containing the tool result as JSON.",
      fns: [
        ["_run_async_impl(ctx)", "parse the request, run the tool, yield the result."],
        ["toolbox.run(role, **request)", "the MCP call. Kunal explains what happens inside it."]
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
      tech: "<p>Shortened excerpt. There is no model and no instruction prompt on the ADK agent itself: its behaviour is this code.</p>",
      takeaway: "A real ADK agent with fixed behaviour: JSON in, one MCP tool, JSON out.",
      fails: "The tool's exception ends the agent run, so the caller does not get a completed task."
    },
    {
      title: "Agent cards and servers",
      file: "backend/a2a_agents.py · agent_card, AgentServers",
      purpose: "<b>What:</b> publishes each agent as an A2A server with a card. <b>Why:</b> a caller must be able to find out what an agent does before sending it work.",
      steps: [
        "<code>agent_card(role, url)</code> builds the card: name, description, JSON-RPC URL, JSON input and output, and one skill named after the role.",
        "<code>AgentServers.start</code> turns each agent into a web app with ADK's <code>to_a2a(...)</code>.",
        "Each app runs on <code>127.0.0.1</code>, one port per agent, in its own thread.",
        "Start-up waits up to 30 seconds for the agents to answer."
      ],
      example: "<p>The card on port 8011 has one skill, \"Reporting Agent\". That skill name is all the client needs to choose it.</p>",
      input: "The shared ToolBox and two ports from settings.",
      output: "Two running A2A servers.",
      fns: [
        ["agent_card(role, url)", "the public description of one agent."],
        ["AgentServers.start", "publish, run and wait until ready."],
        ["_RecentSessions", "keeps the 20 most recent ADK sessions."]
      ],
      takeaway: "One agent, one card, one skill, one loopback port.",
      fails: "If the agents are not ready in 30 s, the application refuses to start."
    },
    {
      title: "The A2A client",
      file: "backend/a2a_agents.py · A2AClient (136–191)",
      purpose: "<b>What:</b> the client LangGraph uses to reach any agent. <b>Why:</b> the workflow should ask for a capability, not for a port.",
      steps: [
        "<code>run</code> takes a role and keyword arguments.",
        "<code>_send</code> reads the card at each known base URL with <code>A2ACardResolver</code>.",
        "It picks the first card that has a skill equal to the role.",
        "It sends the request as a JSON message, without streaming.",
        "It requires the state <code>TASK_STATE_COMPLETED</code>, then parses the artifact JSON into a dict."
      ],
      example: "<p><code>A2AClient.run(\"Translation Agent\", text=\"Rechnung Nr. 4711 ...\")</code> → the card on port 8010 has skill \"Translation Agent\" → message sent → the ADK agent runs <code>Lang-Bridge</code> → task COMPLETED with <code>{code, confidence, translation}</code>.</p>",
      input: "A role and a JSON-able request.",
      output: "The tool result as a dict.",
      fns: [
        ["A2AClient.discover", "reads every card. Served at <code>GET /agents</code>."],
        ["_send", "discovery by skill, <code>send_message</code>, then requires <code>TASK_STATE_COMPLETED</code> and parses the artifact JSON."],
        ["AgentCallError", "the one exception the workflow sees when a call fails."]
      ],
      tech: "<p>Shortened excerpt. The HTTP client uses <code>trust_env=False</code>: these are loopback calls and must never go through a proxy. The trace position travels inside the request as <code>_trace</code>, so the ADK agent's span appears under the right workflow step in Langfuse.</p>",
      takeaway: "Discover by skill, send JSON, accept only a completed task.",
      fails: "No matching skill, or any state other than COMPLETED, raises <code>AgentCallError</code>."
    },
    {
      title: "Starting the agents",
      file: "backend/main.py (197–213, 395–398)",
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
      takeaway: "Order matters: tools → agent servers → client → workflow → monitor → start the agents.",
      fails: "A failed start stops the application with the name of the check, before any invoice is accepted."
    },
    {
      title: "Where LangGraph hands work over",
      file: "backend/workflow.py (194–249, 558–581, 902–909, 1018–1079)",
      purpose: "<b>What:</b> the two hand-off points, and the translation and report code the agents end up running. <b>Why:</b> this is where the two frameworks meet.",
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
        [
          "Translator._translate_chunk",
          "asks for JSON <code>{translation, confidence}</code>. If the model ignores JSON, the text is kept with confidence 0.5."
        ],
        ["ReportWriter.summarise", "model summary, or the rule-based one if a figure was invented."]
      ],
      code: `
if lost := figures_not_in(text, translated):   # a translation must not change the figures
    confidence = min(confidence, 0.5)
    note = "Figures in the original are missing from the English text: " + ", ".join(lost[:5])`,
      tech: "<p>Without A2A, for example in unit tests, <code>delegate</code> defaults to <code>self.tools.run</code>, which calls the same MCP tools directly. That is why the agents are a thin, swappable layer. A re-validation also delegates translation, from <code>load_extracted</code> (line 979).</p>",
      takeaway: "LangGraph decides <i>when</i>. A2A carries the request. ADK runs the agent. MCP runs the tool. LiteLLM makes the model call.",
      fails: "<code>AgentCallError</code> fails the step. The file is marked failed and can be retried from its last checkpoint. If only the model is missing, translation returns status <code>unavailable</code> and the audit continues."
    }
  ],
  compare: [
    [
      "Agents in a second framework",
      "Translation and reporting ran directly inside the LangGraph nodes",
      "Both run as Google ADK agents (<code>McpToolAgent</code>)",
      "Required",
      ""
    ],
    ["Agent-to-agent communication", "None", "A2A servers, agent cards and <code>A2AClient</code>", "Required", ""],
    [
      "Translation and report logic",
      "<code>Translator</code> and <code>ReportWriter</code> existed",
      "Same logic, now behind ADK and A2A",
      "FA3 base",
      "Figure checks on both outputs"
    ],
    ["Trace across the boundary", "None", "Trace position travels as <code>_trace</code>", "Confirm", "Keeps one trace per audit"],
    ["Session limit", "Not applicable", "Only 20 recent ADK sessions kept", "Extra", "Stops memory growth"]
  ],
  demo: {
    prep: "Open the Workflows page, the agent's <code>/agents</code> route, and a German or Spanish invoice that has already been audited.",
    steps: [
      [
        "Open <code>/agents</code>, or Workflows → System architecture → ADK agents.",
        "Two agents, framework Google ADK, protocol A2A, one skill each.",
        "\"The workflow reads these cards to decide who can translate.\""
      ],
      [
        "Drop a German or Spanish invoice on the Intake page.",
        "The Translation stage turns from next to running to done.",
        "\"Right now LangGraph is waiting for an A2A task to complete.\""
      ],
      [
        "Open that invoice in the Execution explorer and expand the translate step.",
        "An A2A span, with the ADK agent and its tool below it.",
        "\"One request, two frameworks, one trace.\""
      ],
      [
        "Open the invoice's report.",
        "Translation confidence, its note, and the report the second ADK agent wrote.",
        "\"The Reporting Agent produced this through the same path.\""
      ]
    ],
    backup: "If live processing is slow, use the invoice audited earlier and start at step 3. The explorer needs Langfuse to be configured. If it is not, show <code>/agents</code> and the report."
  },
  present: {
    slot: "0:00–7:00",
    intro: "You open the presentation and have the longest slot.",
    segs: [
      {
        time: "0:00–0:50",
        topic: "Opening",
        points: ["An invoice audit is a LangGraph workflow.", "FA4 adds a second framework and a standard way for agents to talk."],
        say: "\"Our Invoice Auditor runs each invoice through a LangGraph workflow. In FA3, translation and reporting ran directly inside that workflow. In FA4 they are agents built with Google ADK, and the workflow talks to them over A2A. I'll show how they are built and how they communicate.\""
      },
      {
        time: "0:50–2:10",
        topic: "How the ADK agents are built",
        points: ["One class, <code>McpToolAgent</code>, used for two roles.", "Message in, one MCP tool, result out.", "Deterministic by design."],
        say: "\"Both agents use one class that extends ADK's BaseAgent. It receives a JSON message, runs its one MCP tool and returns the result. There is no model inside the agent. The model call happens in the tool, next to our checks, so nothing in between can rewrite a translation or a report.\""
      },
      {
        time: "2:10–3:10",
        topic: "Cards and discovery",
        points: ["Each agent is its own A2A server on a loopback address.", "Its card lists one skill, named after its role."],
        say: "\"Each agent publishes a card: its name, its address and its skill. The workflow doesn't know which port the translator is on. It looks for the card that offers translation.\""
      },
      {
        time: "3:10–4:40",
        topic: "One request, end to end",
        points: ["Match the skill, send JSON, run the tool, return a task.", "Only a completed task counts as success."],
        say: "\"When the workflow reaches translation, it reads the cards, picks the match and sends JSON. ADK runs the agent, the agent runs its tool, and the answer comes back as an A2A task. We accept it only if its state is completed.\""
      },
      {
        time: "4:40–5:50",
        topic: "When something fails",
        points: [
          "No matching card or an unfinished task raises <code>AgentCallError</code>.",
          "The step fails, the file can be retried, earlier steps are not repeated.",
          "If the agents cannot start, the application does not start."
        ],
        say: "\"If an agent is missing or fails, the step fails with one clear error. The workflow has saved its progress, so a retry starts at that step and doesn't repeat the ones before it.\""
      },
      {
        time: "5:50–7:00",
        topic: "Design choice and hand-over",
        points: ["The workflow depends on a published contract, not on ADK.", "Honest limit: both agents share one container today."],
        say: "\"So LangGraph decides when, A2A carries the request, and ADK runs the agent. Each agent then runs a tool. Kunal will show how it finds that tool and how its prompts are built.\""
      }
    ],
    tips: [
      "If there is a whiteboard, draw the hop: workflow → card → message → ADK → tool → back.",
      "Say \"deterministic\" early and give the reason. It shows a decision, not a gap.",
      "Mention checkpoints only as what makes a retry cheap. Do not present them as your contribution."
    ]
  },
  viva: [
    [
      "F",
      "What is Google ADK, and what do you get from it?",
      "Google's framework for building agents. We use its agent base class, its runner with sessions, and its ready-made A2A server.",
      "<code>BaseAgent</code> is extended by <code>McpToolAgent</code>, <code>Runner</code> executes it, and <code>to_a2a</code> publishes it.",
      [
        "Could you have written this without ADK?",
        "Yes, but we would have had to write the session handling and the A2A server ourselves, and the brief asks for a second framework."
      ]
    ],
    [
      "F",
      "What is A2A?",
      "An open protocol for agents built with different frameworks to discover each other and exchange tasks over HTTP.",
      "Discovery uses agent cards. Work is a task with a state and result artifacts.",
      ["Is A2A tied to Google ADK?", "No. It is an open protocol. Our client is called from LangGraph, and it needs only the card and the message format."]
    ],
    [
      "F",
      "What is in an agent card?",
      "Name, description, URL, protocol, input and output types, and skills.",
      "Ours: JSON-RPC interface, no streaming, <code>application/json</code> in and out, one skill named after the role.",
      ["Which part of the card do you actually use to choose an agent?", "The skill name. It must equal the role the workflow asks for."]
    ],
    [
      "F",
      "What is the difference between A2A and MCP?",
      "A2A connects an agent to another agent. MCP connects an agent to a tool.",
      "In one translation both are used: A2A from LangGraph to the ADK agent, then MCP from that agent to <code>Lang-Bridge</code>.",
      [
        "Why not use MCP for both?",
        "A tool call has no card, no task state and no agent behind it. The brief asks for agents that communicate, which is what A2A describes."
      ]
    ],
    [
      "F",
      "What is an A2A task?",
      "The unit of work: it has a state, and its result is attached as artifacts.",
      "Typical states are submitted, working, completed and failed. We accept only completed."
    ],
    [
      "I",
      "Which agents are Google ADK agents, and why those two?",
      "The Translation Agent and the Reporting Agent.",
      "Both are self-contained steps with clear JSON input and output, so they sit behind a protocol boundary without changing the graph.",
      [
        "Why not convert every step to ADK?",
        "The brief asks for more than one framework, not for one to replace the other. The other steps share workflow state, which LangGraph handles."
      ]
    ],
    [
      "I",
      "How does the workflow find the right agent?",
      "It downloads each agent card and picks the one whose skill equals the role.",
      "<code>A2AClient._send</code> with <code>A2ACardResolver</code>, over the known base URLs.",
      [
        "What if two cards offer the same skill?",
        "The client takes the first match. We have exactly one agent per role, so this does not happen in our setup."
      ]
    ],
    [
      "I",
      "Do the ADK agents use an LLM?",
      "Not directly. They run their MCP tool, and the tool makes the model call.",
      "This keeps results reproducible, and no model can rewrite a translation or report in transit.",
      [
        "Then is it really an agent?",
        "It is an ADK agent in structure: a session, a runner, events and a card. Its behaviour is fixed because an audit must be reproducible. We say that openly."
      ]
    ],
    [
      "I",
      "Walk me through one A2A call from start to finish.",
      "Delegate, read cards, match skill, send JSON, run agent, run tool, return completed task, parse artifact.",
      "<code>_translate</code> → <code>A2AClient.run</code> → <code>_send</code> → <code>McpToolAgent._run_async_impl</code> → <code>toolbox.run</code> → artifact JSON → <code>save_translation</code>.",
      ["Which of these run in a different process?", "None. The A2A servers run in threads inside the agent container and are reached over loopback HTTP."]
    ],
    [
      "I",
      "What is the lifecycle of an ADK agent here?",
      "Built at start-up, published as a server, then one session per request, with old sessions removed.",
      "Order in main.py: tools → agent servers → client → workflow → monitor → start the agents."
    ],
    [
      "I",
      "What exactly do the request and the response contain?",
      "Both are JSON. The request holds the tool's arguments plus <code>_trace</code>. The response is the tool's result.",
      "Translation returns <code>{code, confidence, translation}</code>. Reporting returns <code>{report, json_path, html_path}</code>.",
      ["What removes _trace before the tool runs?", "<code>McpToolAgent</code> pops it from the request, so the tool never sees it as an argument."]
    ],
    [
      "I",
      "How does the workflow call an ADK agent without importing ADK?",
      "Through a delegate function it is given at start-up.",
      "<code>delegate=a2a.run</code>. In unit tests it falls back to <code>self.tools.run</code>, so the same tools run without A2A."
    ],
    [
      "I",
      "How is the Langfuse trace kept connected across A2A?",
      "The trace position is sent inside the request as <code>_trace</code>.",
      "The ADK agent removes it from the request and opens its span with that parent."
    ],
    [
      "R",
      "Why not just call the function instead of A2A?",
      "The brief requires cross-framework communication, and A2A makes the workflow depend on a published contract, not on ADK's Python objects.",
      "Without A2A (in tests) the delegate falls back to calling the same MCP tools directly.",
      [
        "What does the extra hop cost?",
        "A local HTTP round trip and a card lookup on each call. That is small next to a model call, but it is a real cost and we do not claim it makes anything faster."
      ]
    ],
    [
      "R",
      "Then why use ADK at all?",
      "The brief requires a second framework, and ADK gives sessions, a runner and a ready A2A server.",
      "The agents are real ADK agents, with fixed behaviour by our choice."
    ],
    [
      "R",
      "Why did you extend BaseAgent instead of using an LLM-driven agent?",
      "There is nothing to decide. Each agent has one tool, so a model choosing it would add cost and risk.",
      "A model in the middle could also reword a translation or a report on the way back.",
      ["When would you use an LLM-driven agent?", "When the agent has several tools and the right one depends on the content of the request."]
    ],
    [
      "R",
      "Why does each agent have its own server?",
      "Each has its own card, address and skill, so either can be moved without changing the workflow's logic.",
      "Today both run in the agent container. Moving one would mean changing its base URL in settings and securing the connection."
    ],
    [
      "L",
      "What happens if an ADK agent is down or fails?",
      "The step fails with <code>AgentCallError</code>, and the file can be retried from its checkpoint.",
      "At start-up, the app stops if the agents do not start within 30 s.",
      [
        "Do you retry the A2A call automatically?",
        "Recovery works at file level: the step fails, the file is marked failed, and a retry resumes it from the checkpoint."
      ]
    ],
    [
      "L",
      "Are the A2A servers exposed to the network?",
      "No. They listen on 127.0.0.1 inside the agent container.",
      "The client uses <code>trust_env=False</code>, so calls never go through a proxy.",
      [
        "What would you add before exposing them?",
        "Authentication and TLS. On loopback inside one container neither is present, which is why they stay there."
      ]
    ],
    [
      "L",
      "What happens if the agent answers, but the task is not completed?",
      "It is treated as a failure: <code>AgentCallError</code>.",
      "A half-finished translation must not enter an audit as if it were a real one."
    ],
    [
      "L",
      "How does checkpointing help when an agent call fails?",
      "The steps before it are already saved, so a retry starts at the failed step.",
      "Checkpointing is shared background, not a contribution of this topic. See the shared section."
    ],
    [
      "L",
      "What happens when the translation model is missing or fails?",
      "The Translator returns status <code>unavailable</code> or <code>failed</code> with a note, and the audit continues.",
      "A later re-validation tries again."
    ],
    ["L", "How do you stop ADK sessions filling memory?", "Only the 20 most recent sessions are kept.", "<code>_RecentSessions</code> deletes older ones."],
    [
      "L",
      "What are the limitations?",
      "Card discovery happens on every call, the agents share one container, and the ADK hop adds no reasoning.",
      "So A2A here shows the protocol rather than spreading load. Keeping the agents deterministic was our choice."
    ]
  ],
  rev: {
    essentials: [
      "Translation Agent and Reporting Agent = Google ADK. The workflow = LangGraph.",
      "The agent class is <code>McpToolAgent</code>, extending <code>BaseAgent</code>.",
      "A2A call: card → skill match → JSON message → task COMPLETED → artifact JSON.",
      "Servers on 127.0.0.1, ports 8010 and 8011.",
      "Deterministic: no model in the agent, one MCP tool each.",
      "<code>delegate=a2a.run</code> is set in main.py.",
      "Failure = <code>AgentCallError</code> → step fails → retry from the checkpoint."
    ],
    files: [
      [
        "a2a_agents.py",
        "<code>McpToolAgent</code>, <code>agent_card</code>, <code>AgentServers.start</code>, <code>A2AClient.run</code>, <code>_send</code>"
      ],
      ["main.py", "<code>AgentServers</code>, <code>A2AClient</code>, <code>delegate=a2a.run</code>, <code>GET /agents</code>"],
      ["workflow.py", "<code>_translate</code>, <code>_report</code>, <code>Translator.translate</code>, <code>summarise</code>"]
    ],
    walkTitle: "One workflow, start to finish: translating a German invoice",
    walk: [
      "LangGraph's translate step calls <code>A2AClient.run(\"Translation Agent\", text=...)</code>.",
      "The client finds the card with that skill (port 8010) and sends a JSON message.",
      "ADK runs <code>McpToolAgent</code>, which calls the MCP tool <code>Lang-Bridge</code>.",
      "The tool translates the text and checks that no figure was lost.",
      "The task completes, the workflow saves the translation and moves on to parse."
    ],
    demo: [
      "<code>/agents</code> or the Workflows page ready",
      "A German or Spanish invoice ready to drop",
      "The same kind of invoice already audited, as a backup",
      "Hand-over sentence to Kunal practised"
    ],
    mistakes: [
      "Saying the ADK agents reason with a model.",
      "Saying the A2A servers are reachable from outside.",
      "Mixing up A2A (agent → agent) and MCP (agent → tool).",
      "Presenting the audit graph, checkpointing or resume as new. All three were in FA3."
    ],
    numbers: ["2 ADK agents, ports 8010 and 8011", "1 skill per card", "30 s start-up wait", "20 ADK sessions kept"]
  }
});
