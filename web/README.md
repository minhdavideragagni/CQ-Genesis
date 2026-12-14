# CQ-Genesis — Tabler web UI

Review candidate, preserving the original Streamlit workflow and API. No backend or prompt changes.

From the repository root:

```bash
python3 -m http.server 4173 --directory web
```

Open http://localhost:4173. Click **Load demo example**, inspect **Data Review**, then **Generate → Preview illustrative result (no API call)**. Edit and export the example CQs. No API key is needed for this path. Its local dataset profile and prewritten CQs are illustrative and explicitly marked.

For real runs, use the official backend or choose localhost:8000 under Knowledge Engineer Preferences. Select input mode, provider, model, credentials and sources, then Generate Competency Questions. Real dataset review calls /profile; generation calls /generate. Files are processed by the selected backend. API keys are not persisted by the frontend and are omitted from exports. Provider calls may incur charges.

The UI uses the pinned Tabler 1.4.0 CSS distribution from jsDelivr; network access is required for its visual styling. Streamlit and the deployed backend are unchanged. This branch is not deployed to GitHub Pages.

The perspective-aware experiment is intentionally not part of this migration.
