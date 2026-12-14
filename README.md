<p align="center">
  <img src="frontend/assets/cq-genesis-logo.png" width="555">
</p>

<h1 align="center">CQ-Genesis</h1>

<h3 align="center">
<i>Configurable Competency Question Generation<br>
from Structured Data and User Stories</i>
</h3>

<p align="center">

<a href="https://cq-genesis.streamlit.app">
<img src="https://img.shields.io/badge/Demo-Online-wood?style=for-the-badge">
</a>

<a href="LICENSE">
<img src="https://img.shields.io/badge/License-MIT-red?style=for-the-badge">
</a>

</p>

---

## Overview

CQ-Genesis assists knowledge engineers in generating, reviewing and refining Competency Questions (CQs) from structured datasets, user stories, or their combination.

CQ-Genesis is designed to support, rather than replace, the expertise of knowledge engineers by making the Competency Question generation process transparent, configurable, and reproducible.

---

## Key Features

- 🌱 Generate Competency Questions from:
  - structured datasets;
  - user stories;
  - their combination.

- 🤖 Support for proprietary and open-weight ecosystems.

- ⚙️ Knowledge engineer-controlled generation workflow:
  - model selection;
  - generation parameters;
  - output language;
  - representative dataset sample;
  - number of Competency Questions.

- 🧩 Structured prompting strategy combining:
  - explicit task instructions;
  - conceptual guidance;
  - quality constraints;
  - CQ formulation examples;
  - optional CQ patterns;
  - structured JSON output.

- 👨‍💻 Human-guided review:
  - interactive editing;
  - inclusion/exclusion of generated CQs;
  - export in multiple formats.

- 🔄 Reproducible generation records.

---

## Repository Contents

The repository follows a modular architecture that separates the user interface from the generation engine and the REST API. This organisation facilitates maintainability, reproducibility, and future integration with external ontology engineering workflows.

| File / Folder | Description |
| :--- | :--- |
| [**`backend/`**](./backend) | *FastAPI backend exposing the CQ-Genesis REST API.* |
| ↳ [`main.py`](./backend/main.py) | Entry point of the REST API and request routing. |
| ↳ [**`cq_genesis/`**](./backend/cq_genesis) | *Core CQ-Genesis generation engine.* |
| &nbsp;&nbsp; ↳ [`generation.py`](./backend/cq_genesis/generation.py) | Coordinates the end-to-end Competency Question generation workflow. |
| &nbsp;&nbsp; ↳ [`profiling.py`](./backend/cq_genesis/profiling.py) | Profiles structured datasets and produces textual summaries and representative samples. |
| &nbsp;&nbsp; ↳ [`prompting.py`](./backend/cq_genesis/prompting.py) | Defines the prompting strategy, prompt specification, CQ patterns, and quality constraints. |
| &nbsp;&nbsp; ↳ [`providers.py`](./backend/cq_genesis/providers.py) | Interfaces with supported LLM ecosystems (OpenAI, Anthropic, Google, Hugging Face). |
| &nbsp;&nbsp; ↳ [`validation.py`](./backend/cq_genesis/validation.py) | Validates and post-processes generated Competency Questions. |
| &nbsp;&nbsp; ↳ [`models.py`](./backend/cq_genesis/models.py) | Shared data models and generation settings. |
| &nbsp;&nbsp; ↳ [`utils.py`](./backend/cq_genesis/utils.py) | Utility functions shared across the backend. |
| [**`frontend/`**](./frontend) | *Streamlit-based graphical user interface.* |
| ↳ [`app.py`](./frontend/app.py) | Main CQ-Genesis web application. |
| ↳ [`assets/`](./frontend/assets) | Logos, icons, and graphical resources used by the interface and documentation. |
| [`requirements.txt`](./requirements.txt) | Python dependencies required to run CQ-Genesis. |
| [`README.md`](./README.md) | Project documentation and installation guide. |
| [`LICENSE`](./LICENSE) | MIT License. |

---

## Online Services

| Service | URL |
|---------|-----|
| 🌐 Web Application | https://cq-genesis.streamlit.app |
| ⚙️ REST API | https://cq-genesis-api.onrender.com |
| 📘 API Documentation | https://cq-genesis-api.onrender.com/docs |

### Perspective-aware web workspace (in development)

The [`web/`](./web) directory contains a separate, browser-based interface for
eliciting CQs from **distinct user stories** and an optional structured dataset.
It is a research prototype on its own branch while the existing Streamlit app
remains available. The included illustrative output works without an API key;
live generation calls the same FastAPI backend as Streamlit.

To inspect the interface locally:

```bash
python3 -m http.server 4173 --directory web
```

Open `http://localhost:4173`, select **Load a small example**, then **Preview an
illustrative result**. For live generation, provide a model ID and your own
provider key. The key stays in browser memory during this page session, is sent
to the configured CQ-Genesis API for the provider call, and is omitted from the
exported perspective passport. To use a local backend, expand **Additional
settings** and set the API URL to `http://localhost:8000`.

The API now also accepts `perspectives_json`: an array of objects with distinct
`id`, `text`, and `priority` fields whose percentages total 100. Its response
adds `story_ids`, `dataset_relation`, and `dataset_fields` for each CQ, plus a
proposed `coverage_review` for potentially unaddressed needs, while
retaining the previous fields for the Streamlit client. Story associations and
dataset assessments are generated proposals for review. In the web UI,
revisions, exclusions and additions are captured in an exportable passport.
The optional alternative-priority comparison makes a **second** model request;
single pairs of LLM runs cannot establish a causal priority effect.

The GitHub Pages workflow is ready for use after the branch has been reviewed
and Pages is configured to deploy with GitHub Actions. Pages serves only the
browser interface; the FastAPI service remains separately hosted.

---

## Local Installation

Clone the repository:

```bash
git clone https://github.com/minhdavideragagni/CQ-Genesis.git
cd CQ-Genesis
```

Install the required dependencies:

```bash
python3 -m pip install -r requirements.txt
```

Start the backend:

```bash
python3 -m uvicorn backend.main:app --reload
```

Start the frontend:

```bash
python3 -m streamlit run frontend/app.py
```

---

## Supported LLM Ecosystems

CQ-Genesis currently supports:

- **OpenAI** (closed-weight models)
- **Anthropic Claude** (closed-weight models)
- **Google Gemini** (closed-weight models)
- **Hugging Face Inference Providers** (open-weight models)

The knowledge engineer provides their own API credentials for the selected ecosystem. CQ-Genesis does not store API credentials or generated data beyond the current session.
