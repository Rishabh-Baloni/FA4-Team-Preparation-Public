window.FA4.members.push({
  id: "member2",
  name: "Kunal",
  focus: "MCP tools and prompt engineering",
  share: 20,
  readMins: 20,
  pkey: "member2.v2",
  resp: {
    lead: "You explain <b>how agents discover and run their tools</b> through MCP, and <b>how every prompt is built</b>.",
    what: "<p>Our agents do their work through 11 tools: reading a file, translating, validating, reporting, indexing, and the four RAG steps. All are published on one <b>MCP server</b>. A caller names an agent role, an MCP client lists the tools, finds the one for that role and calls it with JSON. When a tool needs a model, its prompt is put together from a <b>persona</b> and a <b>template</b> kept in YAML.</p>",
    why: "<p>The FA4 brief names a tool for each agent. A standard protocol lets LangGraph steps and Google ADK agents use the same tools in the same way. Keeping prompts outside the code makes them easy to read, compare and change.</p>",
    how: "<p><code>ToolBox</code> in <code>mcp_tools.py</code> owns the server. <code>register</code> publishes a Python function, and <code>run(role, ...)</code> discovers and calls it. <code>messages(persona, template, **values)</code> in <code>llm.py</code> returns the system and user messages for a model call.</p>",
    owns: [
      ["MCP server and client", "One in-process server, a client per call, an in-memory transport."],
      ["Registration and discovery", "How a function becomes a tool and how a role finds it."],
      ["Schemas and results", "JSON arguments in, structured JSON out."],
      ["Personas and templates", "Who the model is, and what it must do now."],
      ["Dynamic prompts", "What changes in a prompt from one call to the next."]
    ],
    goals: [
      "Explain client, server and transport using our own code.",
      "Walk through one tool call from role to result.",
      "Name the 11 tools and where each group is registered.",
      "Build the translation prompt by hand from its persona and template.",
      "Give two examples where a prompt changes because of an earlier result."
    ],
    bounds: [
      ["How the ADK agents that call tools are built", "rishabh/4/0", "Rishabh"],
      ["How the finished prompt reaches a model", "member3/4/0", "Ritin"],
      ["What the RAG tools do with the text", "member3/4/4", "Ritin"],
      ["Injection checks inside tools", "member4/4/1", "Udit"]
    ],
    note: "Be exact about the transport. Our MCP server is <b>in-process</b>, with no network port. And be exact about FA3: the personas, the templates and <code>messages()</code> were already there. MCP is the new part."
  },
  concepts: [
    {
      name: "Tool",
      what: "A function an agent may call, with a name, a description and typed arguments.",
      why: "An agent on its own can only produce text. Tools let it read files, query systems and store results.",
      how: "Eleven Python functions published by <code>ToolBox</code>.",
      ex: "<code>Data-Harvester</code> takes a file path and returns the text of the invoice."
    },
    {
      name: "MCP (Model Context Protocol)",
      what: "An open protocol for publishing tools with a name, description and JSON schema, and for listing and calling them.",
      why: "One standard way for every agent, including Google ADK agents, to find and call its tools.",
      how: "One <code>MCPServer</code> inside <code>ToolBox</code>, 11 tools, selected by the <code>agent</code> role in each tool's <code>meta</code>.",
      ex: "The Reporting Agent's tool is <code>Insight-Reporter</code>."
    },
    {
      name: "MCP client and server",
      what: "The server owns the tools. The client asks what exists and calls one.",
      why: "The caller needs no knowledge of how a tool is implemented.",
      how: "<code>Client(self.server)</code> is opened for each call over an in-memory transport.",
      ex: "<code>list_tools()</code>, then <code>call_tool(\"Data-Harvester\", {...})</code>."
    },
    {
      name: "Tool schema",
      what: "A JSON description of the arguments a tool accepts.",
      why: "The caller and the tool agree on the format before anything runs.",
      how: "Published with each tool when it is registered. The docstring becomes the description.",
      ex: "<code>Data-Harvester</code> expects a <code>file_path</code>."
    },
    {
      name: "Dynamic discovery",
      what: "Finding a tool at run time by asking the server, not by naming a function in code.",
      why: "A tool can be replaced without changing its callers.",
      how: "<code>run</code> lists the tools on every call and matches <code>meta.agent</code> to the role.",
      ex: "Role \"Extractor Agent\" → <code>Data-Harvester</code>."
    },
    {
      name: "Persona",
      what: "The system message: who the model is and how it must behave.",
      why: "Behaviour stays the same across many different tasks.",
      how: "<code>personas.yaml</code>: translator, auditor, rag_assistant, judge, query_router, sql_analyst and others.",
      ex: "The <code>translator</code> persona is used for every translated chunk."
    },
    {
      name: "Prompt template",
      what: "The task message, with named gaps to fill in.",
      why: "The fixed wording is reviewed once and the data is added per call.",
      how: "13 templates in <code>prompts.yaml</code> with <code>$name</code> placeholders.",
      ex: "<code>translate</code> has gaps for the source language and the text."
    },
    {
      name: "Dynamic prompt construction",
      what: "Building the final prompt from the current data and earlier results.",
      why: "A second attempt with the same prompt tends to fail the same way.",
      how: "Values are passed to <code>messages(...)</code>. RAG retries add guidance, and SQL repair adds the last error.",
      ex: "Weak groundedness adds \"state only what the context says\" to the next attempt."
    }
  ],
  confused: [
    {
      a: "MCP",
      ad: "Agent → <b>tool</b>. How an agent discovers and calls a tool (list tools, call tool, JSON). Our server is in-process, with no port.",
      b: "A2A",
      bd: "Agent → <b>agent</b>. How agents built with different frameworks find each other (agent cards) and exchange tasks over HTTP.",
      rule: "MCP connects agents to tools. A2A connects agents to other agents. Our ADK agents are reached by A2A, then use MCP."
    },
    {
      a: "Persona",
      ad: "The system message: who the model is and how it behaves. In <code>personas.yaml</code>.",
      b: "Prompt template",
      bd: "The task message with <code>$placeholders</code>, filled for each call. In <code>prompts.yaml</code>.",
      rule: "One persona can be used with many templates. <code>messages()</code> combines one of each."
    },
    {
      a: "Registering",
      ad: "Publishing a function as a tool. Happens once, at start-up.",
      b: "Discovering",
      bd: "Asking the server which tools exist. Happens on every call.",
      rule: "Register once, discover every time."
    }
  ],
  flows: [
    {
      title: "Client and server: one tool call",
      intro: "Solid arrows are requests, dashed arrows are replies. Everything stays inside the agent process.",
      seq: [
        ["Agent or step", "MCP client", "run(\"Extractor Agent\", file_path)", "g", "A role is named, not a function."],
        ["MCP client", "MCP server", "list_tools()", "k", "In-memory transport, no port."],
        ["MCP server", "MCP client", "11 tools with name, schema, meta", "k", "", 1],
        ["MCP client", "MCP server", "call_tool(\"Data-Harvester\", {...})", "k", "The one tool whose meta.agent equals the role."],
        ["MCP server", "Tool function", "file_path", "x", "The Python function runs."],
        ["Tool function", "MCP server", "return value", "x", "", 1],
        ["MCP server", "MCP client", "structured JSON", "k", "", 1],
        ["MCP client", "Agent or step", "result as a dict", "g", "", 1]
      ]
    },
    {
      title: "One MCP tool call",
      nodes: [
        {
          t: "A step needs a tool and asks by role",
          tech: "self.tools.run(\"Extractor Agent\", file_path=...)",
          d: "<p>The step names a role, not a function.</p>"
        },
        { t: "List the tools on the server", tech: "ToolBox.run → client.list_tools()", d: "<p>An MCP client connects over the in-memory transport.</p>" },
        { t: "Keep tools whose role matches", tech: "meta.agent == role" },
        {
          branch: [
            {
              label: "Exactly one match",
              nodes: [
                { t: "Call it with JSON", tech: "call_tool(\"Data-Harvester\", {...})", d: "<p>Traced as a <code>tool: Extractor Agent</code> span.</p>" },
                {
                  branch: [
                    { label: "Tool succeeds", nodes: [{ end: "JSON result returned" }] },
                    { label: "Tool raises", nodes: [{ end: "Original exception re-raised", kind: "fail", sub: "e.g. ValueError for a path outside incoming/" }] }
                  ]
                }
              ]
            },
            { label: "None or several", nodes: [{ end: "ToolError", kind: "fail", sub: "\"Expected one tool for ...\"" }] }
          ]
        }
      ]
    },
    {
      title: "How a function becomes a tool",
      nodes: [
        {
          t: "A component offers a function",
          tech: "_register_tools · InvoiceMonitor · RagPipeline",
          d: "<p>The workflow registers six, the monitor one, the RAG pipeline four.</p>"
        },
        {
          t: "Publish it with a name and a role",
          tech: "ToolBox.register(name, agent, fn)",
          d: "<p>The docstring becomes the description. The role goes into <code>meta</code>.</p>"
        },
        {
          branch: [
            { label: "Return type can be sent as JSON", nodes: [{ end: "Tool is available", sub: "visible at GET /tools" }] },
            { label: "It cannot", nodes: [{ end: "Registration fails", kind: "fail", sub: "at start-up, not during an audit" }] }
          ]
        }
      ]
    },
    {
      title: "How a prompt is built",
      nodes: [
        { t: "Choose a persona", tech: "personas.yaml → system message" },
        { t: "Choose a template", tech: "prompts.yaml → user message with $gaps" },
        {
          t: "Collect the values for this call",
          tech: "**values",
          d: "<p>For translation: the source language and one chunk of text. For a RAG retry: also the guidance for the weakest score. For a SQL repair: also the previous error.</p>"
        },
        { t: "Fill in the template", tech: "render · a value of None becomes empty text" },
        { t: "Combine both messages", tech: "messages(persona, template, **values)" },
        { end: "[system message, user message]", sub: "passed to the LiteLLM gateway (Ritin)" }
      ]
    }
  ],
  files: [
    {
      path: "backend/mcp_tools.py",
      essential: true,
      see: 0,
      purpose: "One in-process MCP server holding every agent tool, and the client code that discovers and calls them.",
      fns: "<code>ToolBox.register</code>, <code>discover</code>, <code>run</code>, <code>_run</code>",
      lines: "1–111 (whole file, short)"
    },
    {
      path: "backend/workflow.py · tool registration",
      essential: true,
      see: 1,
      purpose: "Where the six audit tools are registered on the MCP server.",
      fns: "<code>_register_tools</code>, <code>_data_harvester</code>",
      lines: "703–718 (the other tool functions follow up to 780)"
    },
    {
      path: "backend/rag.py · the four RAG tools",
      essential: false,
      see: 2,
      purpose: "The RAG agents are MCP tools too.",
      fns: "<code>_chunk_ranker</code> and the other tool functions of <code>RagPipeline</code>",
      lines: "594–599 for <code>_chunk_ranker</code>. Skim the rest."
    },
    {
      path: "backend/prompts/personas.yaml and prompts.yaml",
      essential: true,
      see: 3,
      purpose: "All system personas and the 13 prompt templates, with <code>$name</code> placeholders.",
      fns: "Persona <code>translator</code>; templates <code>translate</code> and <code>report_summary</code>; skim the other names",
      lines: "First 30 lines of each"
    },
    {
      path: "backend/llm.py · prompt helpers",
      essential: true,
      see: 4,
      purpose: "Turns a persona, a template and values into messages.",
      fns: "<code>persona</code>, <code>render</code>, <code>messages</code>",
      lines: "415–430"
    }
  ],
  walk: [
    {
      title: "The MCP tool server",
      file: "backend/mcp_tools.py (1–111)",
      purpose: "<b>What:</b> one in-process MCP server named <code>invoice-auditor</code> that holds all 11 agent tools. <b>Why:</b> the brief names tools per agent (Invoice-Watcher, Data-Harvester, ...). MCP publishes them with a name, description and JSON schema, so any agent can discover and call them the same way.",
      steps: [
        "<code>register</code> publishes a Python function as a tool. The docstring becomes its description, and the agent role is stored in the tool's <code>meta</code>.",
        "A caller asks for a tool by role, for example <code>tools.run(\"Extractor Agent\", file_path=...)</code>.",
        "<code>run</code> opens an MCP client on the in-memory transport and lists the tools.",
        "Exactly one tool must carry that role. It is called with JSON arguments, and its JSON result is returned.",
        "If the tool raised an exception, the original exception is raised again for the caller."
      ],
      example: "<p><code>tools.run(\"Extractor Agent\", file_path=\"incoming/INV_DE_004.pdf\")</code> → list tools → <code>Data-Harvester</code> has <code>meta.agent = \"Extractor Agent\"</code> → <code>call_tool(\"Data-Harvester\", {...})</code> → the extracted text as JSON.</p>",
      input: "An agent role and keyword arguments.",
      output: "The tool's structured JSON result, or the tool's own exception.",
      fns: [
        ["register(name, agent, fn)", "publishes a function. Registration fails if the return type cannot be sent as JSON."],
        ["discover", "every tool as a client sees it. Served at <code>GET /tools</code>."],
        ["run", "discovers by role and calls the tool. Each call is traced as a <code>tool: &lt;role&gt;</code> span."],
        ["_run", "runs the async client from normal code, in a worker thread if an event loop is already running."]
      ],
      code: `
def run(self, agent, **arguments):
    async def call():
        async with Client(self.server) as client:
            names = [t.name for t in (await client.list_tools()).tools
                     if (t.meta or {}).get("agent") == agent]
            if len(names) != 1:
                return f"Expected one tool for '{agent}', discovered {names or 'none'}", None
            result = await client.call_tool(names[0], arguments)
            ...
            return "", result.structured_content`,
      tech: "<p>No network port: the in-memory transport means the tools cannot be called from outside the process. Arguments are still real JSON, so a tool can never receive a Python object by accident. MCP itself only reports \"the tool failed\", so a context variable keeps the original exception.</p>",
      takeaway: "One MCP server, 11 tools, chosen by agent role, JSON in and out, no open port.",
      fails: "No match or several matches raise a <code>ToolError</code>. If the tool itself fails, its original exception is raised again."
    },
    {
      title: "Registering the audit tools",
      file: "backend/workflow.py · _register_tools (703–718)",
      purpose: "<b>What:</b> the place where the six audit tools become MCP tools. <b>Why:</b> the workflow steps never call these functions directly. They go through the ToolBox.",
      steps: [
        "<code>Data-Harvester</code> (Extractor Agent) reads a file.",
        "<code>Lang-Bridge</code> (Translation Agent) detects the language and translates.",
        "<code>DataCompletenessChecker</code> (Invoice Data Validation Agent) runs the data checks.",
        "<code>Business-Validation</code> (Business Validation Agent) compares with the ERP.",
        "<code>Insight-Reporter</code> (Reporting Agent) writes the report, and <code>Vector-Indexer</code> (Indexing Agent) stores the vectors."
      ],
      example: "<p><code>Invoice-Watcher</code> is registered by the monitor, and the four RAG tools by <code>RagPipeline</code>. Together that makes 11.</p>",
      input: "Methods of the workflow.",
      output: "Six registered tools on the shared ToolBox.",
      fns: [
        ["_data_harvester", "refuses any path outside the incoming folder before reading."],
        ["self._delegate", "the translate and report steps go through A2A first (Rishabh's part). Everything else calls <code>tools.run</code>."]
      ],
      takeaway: "Steps ask for a role, not a function. Translation and reporting are delegated over A2A, and the ADK agents then call the same MCP tools.",
      fails: "<code>Data-Harvester</code> refuses a path outside the incoming folder with a <code>ValueError</code>, which fails the extract step."
    },
    {
      title: "The RAG tools and the watcher",
      file: "backend/rag.py · RagPipeline, backend/workflow.py · InvoiceMonitor",
      purpose: "<b>What:</b> the other five tools. <b>Why:</b> every agent reaches its work the same way, including the ones that answer questions.",
      steps: [
        "<code>Invoice-Watcher</code> lists new files that have stopped changing. The monitor registers it.",
        "<code>Semantic-Retriever</code> searches the vector index.",
        "<code>Chunk-Ranker</code> reranks and cleans the chunks.",
        "<code>Response-Synthesizer</code> writes the answer.",
        "<code>RAG-Evaluator</code> scores it."
      ],
      example: "<p>The Reflection Agent asks for its role, and MCP finds <code>RAG-Evaluator</code>.</p>",
      input: "A question, chunks or a draft answer, depending on the tool.",
      output: "JSON for the next RAG step.",
      fns: [["_chunk_ranker", "reranks chunks and removes instruction-like lines."]],
      takeaway: "6 audit tools + 1 watcher + 4 RAG tools = 11.",
      fails: "The RAG step that called the tool receives the exception."
    },
    {
      title: "Prompts in YAML",
      file: "backend/prompts/personas.yaml and prompts.yaml",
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
      fns: [["render", "a value of <code>None</code> becomes empty text, and the result is trimmed."]],
      takeaway: "Persona = who the model is. Template = what it must do now. Both are reviewed without touching Python, and start-up checks that they load.",
      fails: "Start-up checks that both files load. A missing file stops the application."
    },
    {
      title: "Building the messages",
      file: "backend/llm.py · persona, render, messages (415–430)",
      purpose: "<b>What:</b> three small helpers that every model call uses. <b>Why:</b> one way to build a prompt means one place to look when an answer is odd.",
      steps: [
        "<code>persona(name)</code> returns the system text.",
        "<code>render(name, **values)</code> fills in the template and trims it.",
        "<code>messages(persona, template, **values)</code> returns both, ready for the gateway.",
        "Callers add values that depend on earlier results: the retry guidance, the last SQL error, or the recent chat history for the router."
      ],
      example: "<p>Attempt 1 of a RAG answer uses <code>rag_answer</code> with the question and context. After weak groundedness, attempt 2 uses the same template with extra guidance.</p>",
      input: "A persona name, a template name and values.",
      output: "A list with one system and one user message.",
      fns: [
        ["messages", "used by the translator, the router, the SQL writer, the RAG agents and the evaluator's fallback judge."],
        ["render", "a value of <code>None</code> becomes empty text."]
      ],
      takeaway: "Fixed wording in YAML, changing data in code, joined in one function.",
      fails: "In FA3, a template gap with no value at all raises a <code>KeyError</code>, so the mistake shows up during development. Check that <code>render</code> still does this in FA4."
    }
  ],
  compare: [
    ["Tools", "Python functions called directly from the graph nodes", "11 tools on one MCP server", "Required", ""],
    ["Tool discovery", "None", "Client lists the tools and matches the role on each call", "Confirm", ""],
    ["RAG steps as tools", "Nodes of the RAG graph, called directly", "Same agents, published as four MCP tools", "Confirm", ""],
    [
      "Personas and templates in YAML",
      "Already present: <code>personas.yaml</code>, <code>prompts.yaml</code>, <code>messages()</code>",
      "Kept. There are now 13 templates",
      "FA3 base",
      ""
    ],
    [
      "Prompts that change with earlier results",
      "SQL repair with the last error, query rewriting with the evaluator's feedback",
      "Also answer guidance for a weak answer, and chat history for the router",
      "Confirm",
      ""
    ],
    ["Original exceptions kept", "Not applicable", "A context variable carries the real exception through MCP", "Extra", "Clearer failure reasons"]
  ],
  demo: {
    prep: "Open the agent's <code>/tools</code> route and <code>prompts.yaml</code> at the <code>translate</code> template.",
    steps: [
      [
        "Open <code>/tools</code>, or Workflows → System architecture → MCP tool server.",
        "11 tools, each with a description and its agent role.",
        "\"This is what a client sees. No agent has these names built in.\""
      ],
      [
        "Point to <code>Data-Harvester</code> and its role, Extractor Agent.",
        "The name, the description and the role.",
        "\"The extract step asks for the role, and MCP finds this tool.\""
      ],
      [
        "Open an audited invoice in the Execution explorer and expand extract.",
        "A <code>tool: Extractor Agent</code> span.",
        "\"This is that call, recorded while it ran.\""
      ],
      [
        "Show the <code>translator</code> persona, then the <code>translate</code> template.",
        "Readable text with <code>$source_language</code> and <code>$text</code>.",
        "\"Persona says who the model is. Template says what to do now.\""
      ]
    ],
    backup: "If the application is not running, show <code>mcp_tools.py</code> (111 lines) and the two YAML files."
  },
  present: {
    slot: "7:00–11:00",
    intro: "You follow directly from Rishabh's agents.",
    segs: [
      {
        time: "7:00–7:40",
        topic: "Why MCP",
        points: ["The brief names a tool for each agent.", "Two frameworks need one way to reach those tools."],
        say: "\"Rishabh showed how an agent receives a request. Now it has to do something. Every action our agents take is a tool, and all 11 tools sit on one MCP server.\""
      },
      {
        time: "7:40–9:00",
        topic: "One tool call",
        points: ["Ask by role, list the tools, find one match, call with JSON.", "Exactly one tool must match."],
        say: "\"The caller names a role, for example Extractor Agent. An MCP client lists the tools, finds the one with that role and calls it with JSON. If none or several match, it stops with a clear error.\""
      },
      {
        time: "9:00–9:40",
        topic: "What that gives us",
        points: ["LangGraph steps and ADK agents use the same tools.", "In-process: nothing can call the tools from outside."],
        say: "\"The ADK agents use exactly the same tools as the LangGraph steps. The server runs in memory with no port, so nothing outside can call it.\""
      },
      {
        time: "9:40–10:40",
        topic: "How prompts are built",
        points: ["Persona plus template plus values.", "Prompts change with earlier results: retry guidance, SQL error."],
        say: "\"When a tool needs a model, we build the prompt from a persona and a template in YAML. It isn't fixed text. If an answer was poorly supported, the next prompt tells the model to state only what the context says.\""
      },
      {
        time: "10:40–11:00",
        topic: "Hand-over",
        points: ["The prompt is ready. It now needs a model."],
        say: "\"So the agent has its tool and its prompt. Ritin will show which model receives it and how we check the answer.\""
      }
    ],
    tips: [
      "Say \"in-process\" before anyone asks about the port.",
      "Do not explain A2A again. Point back to Rishabh.",
      "Keep one YAML template on screen. It is easier to follow than code."
    ]
  },
  viva: [
    [
      "F",
      "What is MCP and why did you use it?",
      "An open protocol for publishing tools and calling them with JSON. It gives every agent one standard way to its tools.",
      "The brief names tools per agent. MCP makes them discoverable by name and role, and the Google ADK agents use the same interface. It also forces clean JSON boundaries.",
      [
        "Your tools are in the same process. Isn't MCP unnecessary?",
        "A direct call would work. MCP gives us discovery, schemas and a JSON boundary, and the server could be moved to a network transport later."
      ]
    ],
    [
      "F",
      "What are the client and the server in your setup?",
      "<code>ToolBox</code> owns the server. A client is opened for each call and connects in memory.",
      "There is no separate MCP container.",
      [
        "Would the code change if the server were remote?",
        "The tools and the role matching would stay. The transport would change, and it would need authentication."
      ]
    ],
    [
      "F",
      "What describes a tool to a client?",
      "Its name, its description, a JSON schema for its arguments, and our extra <code>meta</code> with the agent role.",
      "The description comes from the function's docstring."
    ],
    [
      "F",
      "What is the difference between a persona and a prompt template?",
      "A persona says who the model is. A template says what to do in this call.",
      "Persona = system message. Template = user message with <code>$gaps</code>."
    ],
    [
      "I",
      "How is a tool registered?",
      "<code>register(name, agent, fn)</code> publishes a Python function on the server.",
      "Registration fails if the return type cannot be sent as JSON, so the mistake appears at start-up."
    ],
    [
      "I",
      "How does an agent pick its tool?",
      "<code>ToolBox.run(role)</code> lists the tools and keeps the one whose <code>meta.agent</code> equals the role.",
      "Exactly one must match, otherwise a <code>ToolError</code> is raised.",
      ["Why must it be exactly one?", "With none there is nothing to call. With several, choosing one silently could run the wrong tool."]
    ],
    [
      "I",
      "Name the 11 MCP tools.",
      "Invoice-Watcher, Data-Harvester, Lang-Bridge, DataCompletenessChecker, Business-Validation, Insight-Reporter, Vector-Indexer, Semantic-Retriever, Chunk-Ranker, Response-Synthesizer, RAG-Evaluator.",
      "The first seven serve the audit, the last four the RAG agents."
    ],
    [
      "I",
      "Is the discovery really dynamic?",
      "Yes. The tools are listed on every call, and the match is made on the role in <code>meta</code>.",
      "The caller never contains the tool's name.",
      [
        "So can a tool be added while the system runs?",
        "The lookup would find it. In our system all tools are registered at start-up, so we do not do this."
      ]
    ],
    [
      "I",
      "Walk me through one tool call.",
      "Role, list tools, match, call with JSON, structured result.",
      "<code>tools.run(\"Extractor Agent\", file_path=...)</code> → <code>list_tools</code> → <code>Data-Harvester</code> → <code>call_tool</code> → <code>structured_content</code>."
    ],
    [
      "I",
      "Where are the 11 tools registered?",
      "Six by the audit workflow, one by the monitor and four by the RAG pipeline.",
      "All on the same shared <code>ToolBox</code>, created in <code>build_services</code>."
    ],
    [
      "I",
      "How is a prompt constructed?",
      "<code>messages(persona, template, **values)</code> returns a system message and a filled-in user message.",
      "For translation: <code>messages(\"translator\", \"translate\", source_language=\"German\", text=chunk)</code>."
    ],
    [
      "I",
      "Which prompts change because of earlier results?",
      "RAG retries, SQL repair and follow-up questions.",
      "A retry adds guidance for the weakest score. SQL repair adds the last error. The router receives the recent history.",
      ["Why does that matter for the cache?", "The changed prompt has a different cache key, so a failed answer is not simply returned again."]
    ],
    [
      "I",
      "How do prompts and tools fit together for the Translation Agent?",
      "The agent runs <code>Lang-Bridge</code>. Inside it, the Translator builds a prompt and calls the gateway.",
      "So the prompt belongs to the tool, not to the ADK agent."
    ],
    [
      "R",
      "Why select a tool by role rather than by name?",
      "The caller says who is acting, and the server decides which tool serves that role.",
      "Renaming or replacing a tool then needs no change in the workflow."
    ],
    [
      "R",
      "Why use an in-memory transport?",
      "The tools and their callers live in the same process, so a network port would add risk and no benefit.",
      "The arguments still pass through JSON, so the boundary is real."
    ],
    [
      "R",
      "Why keep prompts in YAML?",
      "They can be reviewed and tuned without code changes.",
      "<code>$name</code> placeholders avoid escaping JSON braces. Start-up checks that the files load."
    ],
    [
      "R",
      "Why ask the model for JSON output?",
      "Code has to read the result, for example the translation and its confidence.",
      "If the model ignores the format, the translated text is kept with confidence 0.5.",
      ["Why keep it at all?", "The text can still be useful, and the low confidence shows the reviewer that it needs a look."]
    ],
    [
      "L",
      "What happens if a tool throws an exception?",
      "The original exception reaches the workflow, the step fails, and the file can be retried.",
      "MCP only returns an error flag and text, so a context variable keeps the real exception and <code>run</code> raises it again.",
      ["How does it survive the protocol?", "A context variable keeps the original exception on our side, and <code>run</code> raises it again."]
    ],
    [
      "L",
      "Is the MCP server reachable from the network?",
      "No. It uses the in-memory transport inside the agent process and opens no port.",
      "<code>Data-Harvester</code> also refuses paths outside the incoming folder."
    ],
    [
      "L",
      "What happens if two tools have the same role?",
      "<code>run</code> raises a <code>ToolError</code> that lists what it found.",
      "The same error appears if no tool matches."
    ],
    [
      "L",
      "What happens if a template value is empty?",
      "A value of <code>None</code> becomes empty text.",
      "That lets one template serve both the first attempt and a retry: the guidance is simply empty the first time."
    ],
    [
      "R",
      "Were the YAML prompts new in FA4?",
      "No. FA3 already had the personas, the templates and the <code>messages()</code> helper.",
      "FA4 kept them and moved the work behind MCP tools. Prompts now also carry answer guidance on a retry and the chat history for the router.",
      ["So what is your main FA4 topic?", "MCP: publishing the tools, discovering them by role, and calling them through one standard interface."]
    ],
    [
      "L",
      "How do you know a prompt is good?",
      "We check what comes out, not the prompt itself.",
      "Translations and summaries have figure checks, and RAG answers are scored. We do not claim a formal prompt benchmark."
    ],
    [
      "L",
      "What are the limitations of the MCP layer?",
      "One process, one tool per role, and a list request on every call.",
      "This is fine for 11 tools. A larger set would call for caching the list."
    ]
  ],
  rev: {
    essentials: [
      "One MCP server, in-process, in-memory transport, no port.",
      "11 tools: 6 from the workflow, 1 from the monitor, 4 from RAG.",
      "Call: role → list tools → one match → JSON in → JSON out.",
      "The role is stored in the tool's <code>meta.agent</code>.",
      "Prompt = persona (system) + template (user) + values.",
      "Prompts change: retry guidance, last SQL error, chat history."
    ],
    files: [
      ["mcp_tools.py", "<code>ToolBox.register</code>, <code>run</code>, <code>discover</code>"],
      ["workflow.py", "<code>_register_tools</code>, <code>_data_harvester</code>"],
      ["llm.py", "<code>persona</code>, <code>render</code>, <code>messages</code>"],
      ["prompts/*.yaml", "<code>translator</code>, <code>translate</code>, <code>rag_answer</code>"]
    ],
    walkTitle: "One workflow, start to finish: reading an invoice file",
    walk: [
      "The extract step calls <code>tools.run(\"Extractor Agent\", file_path=...)</code>.",
      "The client lists 11 tools.",
      "Only <code>Data-Harvester</code> has that role.",
      "It checks that the path is inside the incoming folder and reads the text.",
      "The text returns as JSON and the workflow saves its progress."
    ],
    demo: [
      "<code>/tools</code> ready",
      "<code>prompts.yaml</code> open at <code>translate</code>",
      "One audited invoice open in the explorer",
      "Hand-over sentence to Ritin practised"
    ],
    mistakes: [
      "Saying MCP runs on a network port.",
      "Saying the model chooses the tool. Our code matches the role.",
      "Explaining A2A again instead of pointing to Rishabh.",
      "Saying the YAML prompts are new in FA4. FA3 had them."
    ],
    numbers: ["11 MCP tools (6 + 1 + 4)", "13 prompt templates, 2 YAML files", "<code>mcp_tools.py</code> is 111 lines"]
  }
});
