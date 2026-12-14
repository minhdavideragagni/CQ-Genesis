# CQ-Genesis — Tabler review candidate

The original five-stage Streamlit workflow is preserved, including all three source modes, free-form descriptions, optional input templates, backend profiling, generation settings, CQ review and exports.

## Run locally (Mac / Linux)

From the repository root, install the Python dependencies and start the review backend:

```bash
python3 -m pip install -r requirements.txt
python3 -m uvicorn backend.main:app --port 8000
```

In a second terminal at the repository root:

```bash
python3 -m http.server 4173 --directory web
```

Open http://localhost:4173. Under Knowledge Engineer Preferences choose Local API (port 8000). The public API on Render supports standard generation until the updated backend is deployed; the interface checks the capability flag before allowing perspective-aware requests.

For an offline illustrative walkthrough, click Load demo example, visit Data Review, then Generate → Preview illustrative result. No API key or live model is needed. The synthetic profile and fixed example outputs are explicitly illustrative.

## Perspective-aware workflow

- Sources: enable Perspective-aware elicitation and create distinct user stories. Each retains the optional original Persona / Goal / Scenario template. Standard free-form input and dataset-only mode remain available.
- Generate: assign integer priorities totalling 100%; optional rationales are recorded but not sent as instructions. Priorities are attention guidance, not quotas.
- Results: edit CQs, story associations, dataset alignment and fields, and review rationales. Inspect specific/shared/unlinked CQs, overlapping per-story associations, and proposed unmet needs. Human coverage notes are recorded separately from model proposals.
- Compare: adjust alternative priorities and explicitly generate a second scenario with the original input and model settings. Baseline questions and reviews remain intact. One pair of runs cannot establish causation; illustrative comparisons are fixed examples.
- Record: export the original Generation Record and a Perspective Passport with inputs, priorities, proposed coverage, human review, retained CQs, observed distribution and the optional alternative result. API keys are not persisted by the frontend and are omitted from exports. Source descriptions and story text are included in the passport; review for sensitive content before sharing.

Live provider calls may incur charges; files are processed by the selected backend. Tabler CSS is loaded from a pinned CDN. The branch is a review candidate, not deployed to GitHub Pages; production Streamlit and Render remain unchanged.

## Verification

Run the backend tests with `python3 -m pytest -q` and syntax-check the browser code with `node --check web/app.js`. Then exercise all three input modes, demo, live profiling, generation, CQ editing, exports and alternative scenario. Live LLM and full browser validation are required before release.
