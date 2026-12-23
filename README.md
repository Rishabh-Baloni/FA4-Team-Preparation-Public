# FA4 Team Preparation

A study guide for our four-member team's FA4 Invoice Auditor presentation and viva. Each member has a learning page about the FA4 topics they present:

| Member | Topics |
|---|---|
| Rishabh Baloni | PostgreSQL checkpointing, resume and crash recovery, live progress, MCP |
| Member 2 | Google ADK, A2A, LiteLLM gateway, prompt templates |
| Member 3 | Agentic RAG, RAG Triad, SQL/RAG routing, invoice reference resolution |
| Member 4 | Guardrails, database least privilege, Langfuse observability |

Every member page has the same eight sections: responsibilities, files to read, file-by-file explanations, execution flow, key concepts, a five-minute presentation script, viva questions with hidden answers, and a final revision checklist.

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
assets/app.js         hash router (#/m/<member>/<section>), progress, theme, code highlighting
content/common.js     home page: project overview, FA3 vs FA4, how the parts fit together
content/rishabh.js    Rishabh's learning page
content/member2.js    Member 2's learning page
content/member3.js    Member 3's learning page
content/member4.js    Member 4's learning page
```

To edit a member's content, change only that member's file in `content/`. Line numbers in the guide refer to the final FA4 source.

## Notes

- This split decides who presents and explains each topic. It does not change who wrote the code or who makes which Git commits.
- Tested in Chrome on desktop and narrow (mobile-width) layouts.
