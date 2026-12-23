# FA4 Team Preparation

A study guide for our four-member team's FA4 Invoice Auditor presentation and viva. Each member has a learning page about the FA4 topics they present:

| Order | Member | Topics | Share of the talk |
|---|---|---|---|
| 1 | Rishabh Baloni | Google ADK agents, A2A communication | about 35% |
| 2 | Kunal | MCP tools, prompt engineering | about 20% |
| 3 | Ritin | LiteLLM gateway, enhanced Agentic RAG | about 20% |
| 4 | Udit | Responsible AI guardrails, Langfuse | about 25% |

Every member page has the same eight sections: responsibilities, key concepts, how it works in our project, code walkthrough, FA3 and FA4, live demonstration, viva questions with hidden answers, and a script with a cheat sheet. The shared section covers what all four members need.

> **Temporary public copy** for the FA4 evaluation, published with GitHub Pages: https://rishabh-baloni.github.io/FA4-Team-Preparation-Public/ . It will be deleted after the evaluation.

## Run it locally

No installation is needed: the site is plain HTML, CSS and JavaScript, with no build step and no dependencies.

**Option 1: open the file.** Clone the repository and double-click `index.html`.

**Option 2: local web server.**

```bash
git clone https://github.com/Rishabh-Baloni/FA4-Team-Preparation-Public.git
cd FA4-Team-Preparation-Public
python3 -m http.server 8080
# open http://localhost:8080
```

Your reading progress, revision ticks and light or dark theme are saved in your browser (localStorage). Nothing is sent anywhere.

## Structure

```
index.html            page shell
assets/style.css      layout, light and dark themes, responsive design
assets/app.js         hash router, progress, theme, page and diagram rendering
assets/arch.js        home page architecture: overview, containers, technical view
content/common.js     home page text and presentation order
content/shared.js     shared preparation (#/shared)
content/rishabh.js    Rishabh's guide
content/member2.js    Kunal's guide
content/member3.js    Ritin's guide
content/member4.js    Udit's guide
```

To edit a member's content, change only that member's file in `content/`. Line numbers refer to the FA4 source as it was when the guide was first written.

## Notes

- This split decides who presents and explains each topic. It does not change who wrote the code or who makes which Git commits.
- Tested in Chrome on desktop and narrow (mobile-width) layouts.
