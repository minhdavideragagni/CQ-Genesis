const byId = id => document.getElementById(id);
const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const EXAMPLE_STORIES = [
  'As a visitor, I want to find works by artist and period and understand their catalogue attribution.',
  'As a researcher, I want to compare attributions of a work, their supporting sources and how they changed over time.',
];
const state = {
  stories: [{id: 'US1', text: '', priority: 50}, {id: 'US2', text: '', priority: 50}],
  nextStory: 3, questions: [], response: null, request: null,
  comparison: null, filter: 'all', nextHuman: 1, busy: false, illustrative: false,
};

function renderStories() {
  const target = byId('stories');
  target.replaceChildren();
  for (const story of state.stories) {
    const wrapper = node('div', undefined, 'story');
    const head = node('div', undefined, 'story-head');
    head.append(node('strong', story.id));
    if (state.stories.length > 2) {
      const remove = node('button', 'Remove');
      remove.type = 'button';
      remove.onclick = () => {
        const remaining = state.stories.filter(item => item.id !== story.id);
        const previousTotal = remaining.reduce((sum, item) => sum + item.priority, 0);
        let allocated = 0;
        remaining.forEach((item, index) => {
          item.priority = index === remaining.length - 1 ? 100 - allocated
            : previousTotal > 0 ? Math.round(item.priority * 100 / previousTotal) : 100;
          allocated += item.priority;
        });
        state.stories = state.stories.filter(item => item.id !== story.id);
        renderStories(); renderPriorities();
      };
      head.append(remove);
    }
    const input = node('textarea');
    input.rows = 3;
    input.placeholder = `What does ${story.id}'s stakeholder need to know?`;
    input.setAttribute('aria-label', `${story.id} user story`);
    input.value = story.text;
    input.oninput = () => { story.text = input.value; };
    wrapper.append(head, input);
    target.append(wrapper);
  }
}

function renderPriorities() {
  const total = state.stories.reduce((sum, item) => sum + Number(item.priority || 0), 0);
  const indicator = byId('priority-total');
  indicator.textContent = total === 100 ? '100% allocated' : `${total}% allocated · adjust to 100%`;
  indicator.classList.toggle('invalid', total !== 100);
  const target = byId('priority-bars');
  target.replaceChildren();
  for (const story of state.stories) {
    const row = node('div', undefined, 'priority-row');
    const label = node('label', story.id);
    label.htmlFor = `priority-${story.id}`;
    const track = node('div', undefined, 'track');
    const fill = node('span', undefined, 'fill');
    fill.style.width = `${story.priority}%`;
    track.append(fill);
    const input = node('input');
    input.type = 'number'; input.id = `priority-${story.id}`;
    input.min = 0; input.max = 100; input.value = story.priority;
    input.setAttribute('aria-label', `${story.id} priority percentage`);
    input.oninput = () => {
      story.priority = Number(input.value);
      fill.style.width = `${Math.max(0, Math.min(100, story.priority))}%`;
      const sum = state.stories.reduce((acc, item) => acc + Number(item.priority || 0), 0);
      indicator.textContent = sum === 100 ? '100% allocated' : `${sum}% allocated · adjust to 100%`;
      indicator.classList.toggle('invalid', sum !== 100);
    };
    row.append(label, track, input);
    target.append(row);
  }
}

function status(message, error = false) {
  byId('status').textContent = message;
  byId('status').classList.toggle('error', error);
}

function readSpec() {
  const stories = state.stories.map(item => ({
    id: item.id, text: item.text.trim(), priority: Number(item.priority),
  }));
  if (stories.length < 2 || stories.some(item => !item.text)) throw Error('Provide at least two separate user stories.');
  if (stories.some(item => !Number.isInteger(item.priority) || item.priority < 0 || item.priority > 100)
      || stories.reduce((sum, item) => sum + item.priority, 0) !== 100) {
    throw Error('Set priorities between 0 and 100 that add up to 100%.');
  }
  const file = byId('dataset').files[0] || null;
  const provider = byId('provider').value;
  const model = byId('model').value.trim();
  if (!model) throw Error('Enter a model ID for the selected provider.');
  if (!byId('key').value.trim()) throw Error('Enter your provider API key.');
  const baseUrl = byId('base-url').value.trim();
  if (provider === 'huggingface' && !baseUrl) throw Error('Enter the Hugging Face endpoint.');
  const fixed = byId('count-mode').value === 'fixed' ? Number(byId('fixed-number').value) : null;
  if (fixed !== null && (!Number.isInteger(fixed) || fixed < 1 || fixed > 100)) throw Error('Choose a question count from 1 to 100.');
  const temperature = Number(byId('temperature').value);
  const tokens = Number(byId('tokens').value);
  const sampleRows = Number(byId('sample-rows').value);
  if (!(temperature >= 0 && temperature <= 2 && tokens >= 500 && tokens <= 16000
      && Number.isInteger(sampleRows) && sampleRows >= 0 && sampleRows <= 100)) {
    throw Error('Check temperature, token limit and sample size in Additional settings.');
  }
  return {
    stories, file, provider, model, baseUrl, temperature, tokens, sampleRows,
    language: byId('language').value, fixed, context: byId('dataset-context').value.trim(),
    apiUrl: byId('api-url').value.trim().replace(/\/$/, ''),
  };
}

async function callApi(spec) {
  const data = new FormData();
  const fields = {
    input_mode: spec.file ? 'multi_source' : 'user_stories_only',
    provider: spec.provider, model: spec.model, api_key: byId('key').value.trim(),
    temperature: spec.temperature, max_output_tokens: spec.tokens,
    language: spec.language, count_mode: spec.fixed === null ? 'automatic' : 'fixed',
    sample_rows: spec.sampleRows, dataset_context: spec.context,
    perspectives_json: JSON.stringify(spec.stories),
  };
  if (spec.fixed !== null) fields.fixed_number = spec.fixed;
  if (spec.baseUrl) fields.base_url = spec.baseUrl;
  for (const [key, value] of Object.entries(fields)) data.append(key, String(value));
  if (spec.file) data.append('dataset', spec.file, spec.file.name);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 240000);
  try {
    const response = await fetch(`${spec.apiUrl}/generate`, {
      method: 'POST', body: data, signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok) throw Error(typeof result.detail === 'string' ? result.detail : `API error ${response.status}`);
    return result;
  } catch (error) {
    if (error.name === 'AbortError') throw Error('The request timed out. Check whether the API is available.');
    throw error;
  } finally { clearTimeout(timer); }
}

function normalizeQuestion(q) {
  return {
    id: q.id, original: q.question, text: q.question, source: q.source,
    storyIds: [...(q.story_ids || [])], originalStoryIds: [...(q.story_ids || [])],
    datasetRelation: q.dataset_relation || 'not_assessed',
    originalRelation: q.dataset_relation || 'not_assessed',
    fields: q.dataset_fields || [], notes: q.notes || '',
    accepted: true, added: false, changes: [],
  };
}

function showIllustrativeResult() {
  if (state.stories.length !== 2) {
    status('The illustrative result uses two stories. Load the small example to preview it.', true);
    return;
  }
  if (!state.stories.every(s => s.text.trim())) byId('load-example').click();
  if (state.stories.some((s, i) => s.text.trim() !== EXAMPLE_STORIES[i])
      || byId('dataset').files[0]?.name !== 'artworks-example.csv') {
    status('The illustrative output belongs to the small artwork example. Load that example first.', true);
    return;
  }
  if (state.stories[0].priority !== 70 || state.stories[1].priority !== 30) {
    status('The illustrative output is prewritten for US1 70% / US2 30%. Restore those values or run live generation.', true);
    return;
  }
  const stories = state.stories.map(s => ({...s}));
  const file = byId('dataset').files[0] || null;
  state.request = {stories, file, context: byId('dataset-context').value.trim(),
    provider: 'none', model: 'illustrative example', temperature: 0,
    tokens: 0, sampleRows: 2, language: 'English', fixed: null, baseUrl: '', apiUrl: ''};
  const sampleQuestions = [
    {id: 'CQ1', question: 'Which works are attributed to a given artist?', source: 'both',
      story_ids: [stories[0].id, stories[1].id], dataset_relation: 'uncertain', dataset_fields: ['artist'],
      notes: 'Shared need; the meaning of artist requires confirmation.'},
    {id: 'CQ2', question: 'Which works attributed to a given artist belong to a given period?', source: 'both',
      story_ids: [stories[0].id], dataset_relation: 'uncertain', dataset_fields: ['artist', 'production_year'],
      notes: 'Supports catalogue browsing.'},
    {id: 'CQ3', question: 'Which sources support an attribution of a given work?', source: 'user_stories',
      story_ids: [stories[1].id], dataset_relation: 'missing', dataset_fields: [],
      notes: 'The available sample has no supporting sources.'},
    {id: 'CQ4', question: 'Which artists have works dated in a given period?', source: 'both',
      story_ids: [stories[0].id], dataset_relation: 'uncertain', dataset_fields: ['artist', 'production_year'],
      notes: 'Additional catalogue exploration for the visitor.'},
    {id: 'CQ5', question: 'Which works were produced in a given year?', source: 'dataset',
      story_ids: [], dataset_relation: 'represented', dataset_fields: ['production_year'],
      notes: 'Exploration suggested by a field, without a direct story link.'},
  ];
  state.response = {questions: sampleQuestions,
    metadata: {model: 'illustrative example · no LLM', input_mode: file ? 'multi_source' : 'user_stories_only',
      generation_time_seconds: 0, validation_notes: ['Example content was written for the UI preview; no model generated these questions.']},
    coverage_review: [{story_id: stories[0].id, unaddressed_needs: []},
      {story_id: stories[1].id, unaddressed_needs: ['How the attributions of a work changed over time']}],
  };
  state.questions = sampleQuestions.map(normalizeQuestion);
  state.comparison = null; state.filter = 'all'; state.nextHuman = 1; state.illustrative = true;
  byId('empty-state').hidden = true; byId('results').hidden = false;
  byId('comparison').hidden = true; byId('compare').disabled = true;
  status('Illustrative result loaded. Edit the questions and inspect the passport; no model was called.');
  renderResults();
}

async function generate() {
  if (state.busy) return;
  try {
    const spec = readSpec();
    state.busy = true; byId('generate').disabled = true;
    status('Generating questions. The API may need a moment to start…');
    const response = await callApi(spec);
    state.response = response; state.request = spec;
    state.questions = response.questions.map(normalizeQuestion);
    state.comparison = null; state.filter = 'all'; state.nextHuman = 1; state.illustrative = false;
    byId('empty-state').hidden = true; byId('results').hidden = false; byId('compare').disabled = false;
    byId('comparison').hidden = true;
    status(`Generated ${state.questions.length} questions. Review story links and dataset assessments before using them.`);
    renderResults();
  } catch (error) { status(error.message || 'Generation failed.', true); }
  finally { state.busy = false; byId('generate').disabled = false; }
}

function pill(text, className = '') { return node('span', text, `pill ${className}`.trim()); }
function checkboxLinks(selectedIds, container, stories) {
  container.replaceChildren();
  for (const story of stories) {
    const label = node('label'); const box = node('input'); box.type = 'checkbox';
    box.value = story.id; box.checked = selectedIds.includes(story.id);
    label.append(box, ` ${story.id}`); container.append(label);
  }
}

function renderCard(q) {
  const card = node('article', undefined, 'question');
  const head = node('div', undefined, 'question-head');
  const body = node('div', undefined, 'question-body');
  body.append(node('p', q.text, 'question-text'));
  const meta = node('div', undefined, 'metadata');
  if (q.storyIds.length) q.storyIds.forEach(id => meta.append(pill(id)));
  else meta.append(pill(q.source === 'dataset' ? 'From data' : 'Story link to review', q.source === 'dataset' ? '' : 'unassigned'));
  const labels = {
    represented: 'In available data · model assessment',
    missing: 'Data gap · model assessment',
    uncertain: 'Data meaning uncertain · model assessment',
    not_assessed: 'No dataset assessed',
  };
  meta.append(pill(labels[q.datasetRelation].replace('model assessment', state.illustrative ? 'illustrative assessment' : 'model assessment'),
    q.datasetRelation === 'missing' || q.datasetRelation === 'uncertain' ? 'gap' : ''));
  if (q.added) meta.append(pill('Added by engineer'));
  if (q.changes.length) meta.append(pill('Revised by engineer'));
  body.append(meta);
  if (q.fields.length || q.notes) body.append(node('p', [q.fields.length ? `Fields suggested: ${q.fields.join(', ')}` : '', q.notes].filter(Boolean).join(' · '), 'question-note'));
  const actions = node('div', undefined, 'question-actions');
  const editButton = node('button', 'Edit'); editButton.type = 'button';
  const excludeButton = node('button', q.accepted ? 'Exclude' : 'Restore', 'exclude');
  excludeButton.type = 'button'; excludeButton.onclick = () => { q.accepted = !q.accepted; renderResults(); };
  editButton.onclick = () => { editor.hidden = !editor.hidden; };
  actions.append(editButton, excludeButton); body.append(actions);
  const editor = node('div', undefined, 'edit'); editor.hidden = true;
  const label = node('label', 'Question wording'); const textarea = node('textarea');
  textarea.value = q.text; textarea.rows = 2; label.append(textarea);
  const linkLabel = node('label', 'Relevant user stories'); const links = node('div', undefined, 'checkboxes');
  checkboxLinks(q.storyIds, links, state.request.stories); linkLabel.append(links);
  const relationLabel = node('label', 'Relationship with available data');
  const select = node('select');
  for (const [value, text] of Object.entries({represented: 'Represented', missing: 'Missing', uncertain: 'Uncertain', not_assessed: 'Not assessed'})) {
    const option = node('option', text); option.value = value; option.selected = q.datasetRelation === value;
    select.append(option);
  }
  select.disabled = !state.request.file; relationLabel.append(select);
  const reasonLabel = node('label', 'Reason for the revision (optional)');
  const reason = node('input'); reason.type = 'text'; reason.placeholder = 'What did you clarify or correct?'; reasonLabel.append(reason);
  const buttons = node('div', undefined, 'inline-actions');
  const save = node('button', 'Save revision', 'small-primary'); save.type = 'button';
  save.onclick = () => {
    const text = textarea.value.trim();
    if (!text) { textarea.focus(); return; }
    const storyIds = [...links.querySelectorAll('input:checked')].map(input => input.value);
    const relation = select.value;
    if (text !== q.text || JSON.stringify(storyIds) !== JSON.stringify(q.storyIds) || relation !== q.datasetRelation) {
      q.changes.push({before: {text: q.text, storyIds: [...q.storyIds], datasetRelation: q.datasetRelation},
        after: {text, storyIds, datasetRelation: relation}, reason: reason.value.trim()});
      q.text = text; q.storyIds = storyIds; q.datasetRelation = relation;
    }
    renderResults();
  };
  const cancel = node('button', 'Cancel', 'quiet'); cancel.type = 'button'; cancel.onclick = () => { editor.hidden = true; };
  buttons.append(save, cancel); editor.append(label, linkLabel, relationLabel, reasonLabel, buttons);
  body.append(editor); head.append(node('span', q.id, 'question-id'), body); card.append(head);
  if (!q.accepted) card.style.opacity = '.54';
  return card;
}

function renderResults() {
  if (!state.response) return;
  const active = state.questions.filter(q => q.accepted);
  const stories = state.request.stories;
  byId('question-count').textContent = `${active.length} / ${state.questions.length}`;
  byId('result-subtitle').textContent = `${state.response.metadata.model} · ${state.response.metadata.input_mode.replaceAll('_', ' ')} · ${state.response.metadata.generation_time_seconds}s`;
  const specific = stories.map(s => active.filter(q => q.storyIds.length === 1 && q.storyIds[0] === s.id).length);
  const totalSpecific = specific.reduce((a, b) => a + b, 0);
  byId('distribution').textContent = totalSpecific
    ? stories.map((s, i) => `${s.id} ${Math.round(specific[i] * 100 / totalSpecific)}%`).join(' · ')
    : 'No story-specific CQs';
  const shared = active.filter(q => q.storyIds.length > 1).length;
  const dataOnly = active.filter(q => q.storyIds.length === 0 && q.source === 'dataset').length;
  const unassigned = active.filter(q => q.storyIds.length === 0 && q.source !== 'dataset').length;
  byId('coverage-note').textContent = `${shared} shared · ${dataOnly} from data only · ${unassigned} story links to review. Percentages exclude these categories.`;
  const review = byId('coverage-review'); review.replaceChildren();
  const assessments = state.response.coverage_review || [];
  const openNeeds = assessments.flatMap(item =>
    (item.unaddressed_needs || []).map(need => `${item.story_id}: ${need}`));
  const notReviewed = stories.filter(s => !assessments.some(item => item.story_id === s.id))
    .map(s => `${s.id}: no coverage review returned`);
  if (openNeeds.length) {
    review.hidden = false;
    review.append(node('strong', state.illustrative ? 'Potentially unaddressed needs · illustrative example' : 'Potentially unaddressed needs · model proposal'));
    const list = node('ul'); [...openNeeds, ...notReviewed].forEach(need => list.append(node('li', need)));
    review.append(list);
  } else if (notReviewed.length) {
    review.hidden = false;
    review.append(node('strong', 'Coverage review incomplete'));
    const list = node('ul'); notReviewed.forEach(need => list.append(node('li', need)));
    review.append(list);
  } else {
    review.hidden = false;
    review.append(node('strong', 'No unaddressed needs reported · verify each story manually'));
  }
  const filters = byId('filters'); filters.replaceChildren();
  for (const [value, title] of [['all', 'All'], ...stories.map(s => [s.id, s.id]), ['data', 'Data only'], ['gaps', 'Data gaps']]) {
    const button = node('button', title, state.filter === value ? 'active' : '');
    button.type = 'button'; button.onclick = () => { state.filter = value; renderResults(); };
    filters.append(button);
  }
  const shown = active.filter(q => state.filter === 'all' || q.storyIds.includes(state.filter)
    || (state.filter === 'data' && q.storyIds.length === 0 && q.source === 'dataset')
    || (state.filter === 'gaps' && ['missing', 'uncertain'].includes(q.datasetRelation)));
  const list = byId('question-list'); list.replaceChildren();
  if (shown.length) shown.forEach(q => list.append(renderCard(q)));
  else list.append(node('p', 'No retained questions in this view.', 'help'));
}

function addQuestion() {
  const text = byId('new-text').value.trim();
  if (!text) { byId('new-text').focus(); return; }
  const storyIds = [...byId('new-story-links').querySelectorAll('input:checked')].map(input => input.value);
  const id = `CQ-H${state.nextHuman++}`;
  state.questions.push({id, original: null, text, source: 'human', storyIds,
    originalStoryIds: [], datasetRelation: state.request.file ? 'uncertain' : 'not_assessed',
    originalRelation: 'not_assessed', fields: [], notes: '', accepted: true, added: true,
    changes: [{before: null, after: {text, storyIds}, reason: 'Added by the knowledge engineer'}]});
  byId('new-text').value = ''; byId('new-question').hidden = true; state.filter = 'all';
  renderResults();
}

function altStories(stories) {
  const alternative = stories.map((s, i) => ({...s, priority: stories[stories.length - i - 1].priority}));
  if (alternative.every((s, i) => s.priority === stories[i].priority)) {
    const source = alternative.find(s => s.priority >= 10);
    const receiver = alternative.find(s => s.id !== source?.id);
    if (source && receiver) { source.priority -= 10; receiver.priority += 10; }
  }
  return stories.map(s => ({...s, priority: alternative.find(item => item.id === s.id).priority}));
}

async function compare() {
  if (!state.request || state.busy) return;
  if (!byId('key').value.trim()) { status('Re-enter your provider API key to run the alternative.', true); return; }
  state.busy = true; byId('compare').disabled = true;
  status('Generating a second set with alternative priorities…');
  try {
    const alternative = {...state.request, stories: altStories(state.request.stories)};
    const response = await callApi(alternative);
    state.comparison = {spec: alternative, response};
    renderComparison(); status('Alternative generated. Compare the observed sets below.');
  } catch (error) { status(error.message || 'Alternative generation failed.', true); }
  finally { state.busy = false; byId('compare').disabled = false; }
}

function renderComparison() {
  if (!state.comparison) return;
  const target = byId('comparison'); target.hidden = false; target.replaceChildren();
  target.append(node('h3', 'Observed difference between two runs'));
  const grid = node('div', undefined, 'comparison-grid');
  const norm = q => q.trim().toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
  const initial = state.response.questions; const other = state.comparison.response.questions;
  const uniqueA = initial.filter(q => !other.some(o => norm(o.question) === norm(q.question)));
  const uniqueB = other.filter(q => !initial.some(o => norm(o.question) === norm(q.question)));
  for (const [title, list] of [[`Initial: ${state.request.stories.map(s => `${s.id} ${s.priority}%`).join(' · ')}`, uniqueA],
    [`Alternative: ${state.comparison.spec.stories.map(s => `${s.id} ${s.priority}%`).join(' · ')}`, uniqueB]]) {
    const column = node('div'); column.append(node('h4', title)); const ul = node('ul');
    (list.length ? list.map(q => q.question) : ['No textually unique questions']).forEach(text => ul.append(node('li', text)));
    column.append(ul); grid.append(column);
  }
  target.append(grid, node('p', 'The comparison uses identical input, model and settings except requested priorities. Text matching is approximate; one pair of stochastic LLM runs cannot establish a causal effect. Revisions by the engineer are recorded separately.'));
}

function passportData() {
  const {file, ...safeRequest} = state.request;
  return {
    type: 'CQ-Genesis perspective-aware generation and review record',
    illustrative_example: state.illustrative,
    created_at: new Date().toISOString(),
    inputs: {...safeRequest, apiUrl: safeRequest.apiUrl, dataset_filename: file?.name || null},
    metadata: state.response.metadata,
    coverage_review: state.response.coverage_review || [],
    questions: state.questions.map(q => ({id: q.id, generated_text: q.original,
      final_text: q.text, generated_story_ids: q.originalStoryIds,
      final_story_ids: q.storyIds, source: q.source, generated_dataset_relation: q.originalRelation,
      final_dataset_relation: q.datasetRelation, dataset_fields: q.fields, model_notes: q.notes,
      retained: q.accepted, added_by_engineer: q.added, revisions: q.changes})),
    alternative: state.comparison ? {
      priorities: Object.fromEntries(state.comparison.spec.stories.map(s => [s.id, s.priority])),
      metadata: state.comparison.response.metadata,
      questions: state.comparison.response.questions,
    } : null,
    cautions: [
      ...(state.illustrative ? ['Illustrative questions are prewritten for the UI; they were not generated by an LLM.'] : []),
      'Story links and dataset assessments generated by the model require human review.',
      'A missing value in the input dataset does not invalidate a stakeholder requirement.',
      'Single-run differences do not demonstrate that priority alone caused them.',
    ],
  };
}

function openPassport() {
  const data = passportData(); const area = byId('passport-content'); area.replaceChildren();
  const block = (title, items) => {
    const section = node('section', undefined, 'passport-block'); section.append(node('h3', title));
    const ul = node('ul'); items.forEach(item => ul.append(node('li', item))); section.append(ul); area.append(section);
  };
  block('Input and requested attention', [
    ...data.inputs.stories.map(s => `${s.id} (${s.priority}%): ${s.text}`),
    `Dataset: ${data.inputs.dataset_filename || 'not supplied'}`,
    `Dataset context: ${data.inputs.context || 'not supplied'}`,
    `Model: ${data.inputs.provider} / ${data.inputs.model}; temperature: ${data.inputs.temperature}`,
  ]);
  block('Generated set and human decisions', data.questions.map(q =>
    `${q.id} · ${q.retained ? 'retained' : 'excluded'} · ${q.final_story_ids.join(', ') || 'no linked story'} · ${q.final_text}`));
  const revised = data.questions.filter(q => q.revisions.length);
  block('Human contributions', revised.length ? revised.flatMap(q => q.revisions.map(change =>
    `${q.id}: ${change.before?.text || '[new question]'} → ${change.after.text}${change.reason ? ` · ${change.reason}` : ''}`)) : ['No edits or additions recorded.']);
  block('Open points', [
    ...data.coverage_review.flatMap(item => item.unaddressed_needs.map(need => `${item.story_id}: ${need} (${state.illustrative ? 'illustrative example' : 'model proposal'})`)),
    `${data.questions.filter(q => ['missing', 'uncertain'].includes(q.final_dataset_relation)).length} CQs in the record marked missing or uncertain relative to the data.`,
    ...data.metadata.validation_notes, ...data.cautions,
  ]);
  if (data.alternative) block('Alternative run', [
    `Priorities: ${Object.entries(data.alternative.priorities).map(([id, value]) => `${id} ${value}%`).join(' · ')}`,
    `${data.alternative.questions.length} generated CQs; see JSON export for the complete comparison.`,
  ]);
  byId('passport-dialog').showModal();
}

byId('add-story').onclick = () => {
  if (state.stories.length >= 6) { status('This prototype supports up to six separate stories.', true); return; }
  const id = `US${state.nextStory++}`;
  let allocated = 0;
  state.stories.forEach((item, index) => {
    item.priority = index === state.stories.length - 1 ? 80 - allocated
      : Math.round(item.priority * .8);
    allocated += item.priority;
  });
  state.stories.push({id, text: '', priority: 20}); renderStories(); renderPriorities();
  status(`Added ${id} with 20% initial priority. You can adjust the percentages.`);
};
byId('load-example').onclick = () => {
  state.stories = [
    {id: 'US1', text: EXAMPLE_STORIES[0], priority: 70},
    {id: 'US2', text: EXAMPLE_STORIES[1], priority: 30},
  ];
  state.nextStory = 3;
  const csv = 'work,artist,production_year\nWork A,Artist X,1898\nWork B,Artist Y,1904\n';
  const transfer = new DataTransfer();
  transfer.items.add(new File([csv], 'artworks-example.csv', {type: 'text/csv'}));
  byId('dataset').files = transfer.files;
  byId('dataset-context').value = 'An artwork catalogue. The meaning of “artist” is not documented; sources and attribution histories are absent.';
  renderStories(); renderPriorities(); status('Example loaded. Enter a model ID and your own API key to run it.');
};
byId('provider').onchange = () => { byId('base-wrap').hidden = byId('provider').value !== 'huggingface'; };
byId('count-mode').onchange = () => { byId('fixed-wrap').hidden = byId('count-mode').value !== 'fixed'; };
byId('generate').onclick = generate;
byId('sample-output').onclick = showIllustrativeResult;
byId('compare').onclick = compare;
byId('add-question').onclick = () => {
  byId('new-question').hidden = !byId('new-question').hidden;
  checkboxLinks([], byId('new-story-links'), state.request.stories);
};
byId('cancel-new').onclick = () => { byId('new-question').hidden = true; };
byId('save-new').onclick = addQuestion;
byId('passport').onclick = openPassport;
byId('close-dialog').onclick = () => byId('passport-dialog').close();
byId('download-json').onclick = () => {
  const blob = new Blob([JSON.stringify(passportData(), null, 2)], {type: 'application/json'});
  const link = node('a'); link.href = URL.createObjectURL(blob);
  link.download = 'cq-genesis-perspective-passport.json'; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
renderStories(); renderPriorities();
