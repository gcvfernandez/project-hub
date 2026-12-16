// Project Hub — browser app. Talks to server.mjs on localhost; board/todos/notes live in data/board.json.

const HEALTH = {
  unsaved:      { label: 'Unsaved work',   desc: 'Changes or commits not on GitHub' },
  'no-git':     { label: 'Not in git',     desc: 'No version control at all' },
  'local-only': { label: 'Git, no remote', desc: 'Committed, but only on this Mac' },
  synced:       { label: 'Backed up',      desc: 'Clean and pushed' },
  'gh-only':    { label: 'GitHub only',    desc: 'Not cloned on this Mac' },
  group:        { label: 'Folder of repos', desc: 'Holds several repos' },
};
const HEALTH_ORDER = ['unsaved', 'no-git', 'local-only', 'synced', 'gh-only'];
const VIEWS = [['projects', 'Projects', 'folder'], ['board', 'Board', 'columns'], ['todos', 'Todos', 'checklist']];
const SORTS = [['activity', 'Last activity'], ['health', 'Needs attention'], ['name', 'Name'], ['size', 'Disk size'], ['stage', 'Board column']];

// SF Symbols–weight line icons (24px grid, 1.6 stroke)
const ICONS = {
  folder: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l2 2h8.8A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z"/>',
  columns: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16M15 4v16"/>',
  checklist: '<circle cx="5.5" cy="7" r="1.6"/><circle cx="5.5" cy="12" r="1.6"/><circle cx="5.5" cy="17" r="1.6"/><path d="M10 7h10M10 12h10M10 17h10"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  refresh: '<path d="M20 11.5A8 8 0 0 0 6 6.3L4 8.5M4 4v4.5h4.5M4 12.5a8 8 0 0 0 14 5.2l2-2.2M20 20v-4.5h-4.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2"/><circle cx="12" cy="12" r="7"/>',
  close: '<path d="M7 7l10 10M17 7 7 17"/>',
  more: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
  terminal: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="m7 9.5 3 2.5-3 2.5M12.5 15h4"/>',
  code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15"/>',
  finder: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l2 2h8.8A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z"/><path d="M3 10.5h18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pluscircle: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
  disk: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 14h.01M10.5 14h.01"/>',
};
const icon = (name, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const S = {
  scan: null,
  board: null,
  view: localStorage.getItem('hub.view') || 'projects',
  q: '',
  health: 'all',
  sort: localStorage.getItem('hub.sort') || 'activity',
  showChildren: localStorage.getItem('hub.kids') !== '0',
  selected: null,
  showDone: false,
  measuring: false,
  scanning: false,
};

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const shq = (s) => `"${String(s).replace(/(["\\$`])/g, '\\$1')}"`;

// ---------- API ----------
async function api(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
let saveTimer = null;
function saveBoard() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try { await api('/api/board', { method: 'PUT', body: JSON.stringify(S.board) }); }
    catch (e) { toast(`Couldn't save your changes: ${e.message}`); }
  }, 300);
}

// ---------- helpers ----------
function rel(iso) {
  if (!iso) return '—';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  const m = s / 60, h = m / 60, d = h / 24;
  if (m < 60) return `${Math.floor(m)} min ago`;
  if (h < 24) return `${Math.floor(h)} h ago`;
  if (d < 14) return `${Math.floor(d)} d ago`;
  if (d < 60) return `${Math.floor(d / 7)} wk ago`;
  if (d < 365) return `${Math.floor(d / 30)} mo ago`;
  return `${(d / 365).toFixed(d < 730 ? 1 : 0)} yr ago`;
}
function fmtKb(kb) {
  if (kb == null) return '—';
  if (kb < 1024) return `${kb} KB`;
  if (kb < 1024 * 1024) return `${(kb / 1024).toFixed(kb < 10240 ? 1 : 0)} MB`;
  return `${(kb / 1024 / 1024).toFixed(1)} GB`;
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); } catch { toast("Couldn't copy. Select the text and press ⌘C."); }
}
const items = () => S.scan?.items || [];
const byId = (id) => items().find((i) => i.id === id);
const childrenOf = (item) => items().filter((i) => i.parentId === item.id);
function meta(id) {
  if (!S.board.projects[id]) S.board.projects[id] = { column: 'inbox', order: Date.now(), tags: [], notes: '', todos: [] };
  const m = S.board.projects[id];
  m.tags ||= []; m.todos ||= []; m.notes ||= '';
  if (!S.board.columns.some((c) => c.id === m.column)) m.column = S.board.columns[0]?.id;
  return m;
}
const peek = (id) => S.board.projects[id];
const effHealth = (item) => (item.health === 'group' ? item.groupHealth : item.health);
const size = (item) => (item.path ? S.scan.sizes?.[item.path] : null);
const openTodos = (id) => (peek(id)?.todos || []).filter((t) => !t.done).length;
const allTags = () => [...new Set(Object.values(S.board?.projects || {}).flatMap((m) => m.tags || []))].sort();

function matches(item) {
  const q = S.q.trim().toLowerCase();
  if (!q) return true;
  const m = peek(item.id);
  return q.split(/\s+/).every((word) => {
    if (word.startsWith('#')) return (m?.tags || []).some((t) => t.toLowerCase().includes(word.slice(1)));
    const hay = [item.name, item.rel, item.description, ...(item.stack || []), item.github?.nameWithOwner, item.git?.branch, ...(m?.tags || []).map((t) => '#' + t), HEALTH[item.health]?.label].join(' ').toLowerCase();
    return hay.includes(word);
  });
}
const healthFilter = (item) => S.health === 'all' || item.health === S.health || (item.health === 'group' && childrenOf(item).some((k) => k.health === S.health));

function statusTag(item) {
  const h = effHealth(item);
  const n = childrenOf(item).length;
  const label = item.health === 'group' ? `${n} repo${n === 1 ? '' : 's'} inside` : HEALTH[h].label;
  return `<span class="status" title="${esc(HEALTH[h].desc)}"><span class="tagdot s-${h}"></span>${esc(label)}</span>`;
}
function tagChips(id) {
  return (peek(id)?.tags || []).map((t) => `<span class="ttag" data-tag="${esc(t)}" title="Show #${esc(t)}">${esc(t)}</span>`).join('');
}
function gitSummary(item) {
  const g = item.git;
  if (item.kind === 'github') return `<span class="muted">pushed ${rel(item.github.pushedAt)}</span>`;
  if (item.kind === 'group') return '<span class="muted">—</span>';
  if (!g) return item.maybeGithub ? '<span class="muted">same name on GitHub</span>' : '<span class="muted">—</span>';
  const bits = [];
  if (g.changed) bits.push(`<span class="warn">${g.changed} changed</span>`);
  if (g.untracked) bits.push(`<span class="warn">${g.untracked} new</span>`);
  if (g.unpushed && g.remotes.length) bits.push(`<span class="warn">${g.unpushed} unpushed</span>`);
  if (!g.commits) bits.push('<span>no commits</span>');
  if (!bits.length) bits.push('<span>clean</span>');
  return `<span class="gitline"><span class="mono" title="Branch">${esc(g.branch || '—')}</span><span class="changes">${bits.join('')}</span></span>`;
}
function ghCell(item) {
  const gh = item.github;
  if (!gh) return '<span class="muted">—</span>';
  const vis = gh.notYours ? 'NOT YOURS' : gh.visibility === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE';
  return `<span class="vis">${vis}</span><a href="${esc(gh.url)}" target="_blank" rel="noopener">${esc(gh.nameWithOwner.split('/')[1])}</a>`;
}

// ---------- shell ----------
function renderMain() {
  const main = $('#main');
  if (S.view === 'projects') main.innerHTML = renderProjects();
  else if (S.view === 'board') { main.innerHTML = renderBoard(); wireBoard(); }
  else main.innerHTML = renderTodos();
}
function render() {
  if (!S.scan || !S.board) return;
  renderSidebar();
  renderToolbar();
  renderMain();
}

function renderSidebar() {
  const all = items();
  const counts = Object.fromEntries(HEALTH_ORDER.map((h) => [h, 0]));
  for (const i of all) if (i.health !== 'group') counts[i.health]++;
  const totalTodos = all.reduce((n, i) => n + openTodos(i.id), 0);
  const viewCount = { projects: all.filter((i) => !i.parentId).length, board: S.board.columns.length, todos: totalTodos || '' };
  const item = (attrs, current, inner) => `<button class="side-item" ${attrs} aria-current="${current}">${inner}</button>`;
  const tags = allTags();
  $('#sidebar').innerHTML = `
    <div class="app-name"><span class="mark">${icon('folder')}</span>Project Hub</div>
    <nav class="side-group" aria-label="Views">
      ${VIEWS.map(([id, label, ic]) => item(`data-view="${id}"`, S.view === id, `${icon(ic)}<span class="label">${label}</span><span class="count">${viewCount[id]}</span>`)).join('')}
    </nav>
    <div class="side-group" role="group" aria-label="Filter by status">
      <div class="side-title">Status</div>
      ${item('data-health="all"', S.health === 'all', `<span class="tagdot s-all"></span><span class="label">All projects</span><span class="count">${all.filter((i) => !i.parentId).length}</span>`)}
      ${HEALTH_ORDER.map((h) => item(`data-health="${h}" title="${esc(HEALTH[h].desc)}"`, S.health === h, `<span class="tagdot s-${h}"></span><span class="label">${HEALTH[h].label}</span><span class="count">${counts[h]}</span>`)).join('')}
    </div>
    ${tags.length ? `<div class="side-group" role="group" aria-label="Filter by tag"><div class="side-title">Tags</div>
      ${tags.map((t) => item(`data-tag="${esc(t)}"`, S.q.trim().toLowerCase() === '#' + t.toLowerCase(), `<span class="tagdot"></span><span class="label">${esc(t)}</span>`)).join('')}</div>` : ''}
    <div class="side-foot"><span>Scanned ${rel(S.scan.at)}</span>
      <button class="icon-btn" id="settings" title="Settings" aria-label="Settings">${icon('gear')}</button></div>`;
}

function renderToolbar() {
  const [, label] = VIEWS.find(([id]) => id === S.view);
  let sub = '';
  if (S.view === 'projects') sub = `${items().filter((i) => i.path).length} folders · ${S.scan.githubCount} GitHub repos`;
  if (S.view === 'board') sub = `${boardItems().length} projects in ${S.board.columns.length} columns`;
  if (S.view === 'todos') sub = `${items().reduce((n, i) => n + openTodos(i.id), 0)} open`;
  if (S.health !== 'all' && S.view !== 'todos') sub = `Showing: ${HEALTH[S.health].label}`;
  const active = document.activeElement?.id === 'q';
  $('#toolbar').innerHTML = `
    <select class="popup mobile-nav" id="mnav" aria-label="View">${VIEWS.map(([id, l]) => `<option value="${id}" ${S.view === id ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="title"><h1>${label}</h1><div class="sub">${esc(sub)}</div></div>
    <label class="search">${icon('search')}<input id="q" type="search" placeholder="Search" value="${esc(S.q)}" autocomplete="off" spellcheck="false" aria-label="Search projects (press /)"></label>
    <button class="btn" id="refresh" ${S.scanning ? 'disabled' : ''} title="Rescan folders and GitHub">${icon('refresh')}${S.scanning ? 'Scanning…' : 'Rescan'}</button>`;
  if (active) { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}

// ---------- projects ----------
function renderProjects() {
  const top = items().filter((i) => !i.parentId);
  const visible = (i) => matches(i) && healthFilter(i);
  const sorters = {
    activity: (a, b) => (b.lastActivity || '').localeCompare(a.lastActivity || ''),
    name: (a, b) => a.name.localeCompare(b.name),
    health: (a, b) => HEALTH_ORDER.indexOf(effHealth(a)) - HEALTH_ORDER.indexOf(effHealth(b)) || (b.lastActivity || '').localeCompare(a.lastActivity || ''),
    size: (a, b) => (size(b)?.kb || 0) - (size(a)?.kb || 0),
    stage: (a, b) => S.board.columns.findIndex((c) => c.id === (peek(a.id)?.column || 'inbox')) - S.board.columns.findIndex((c) => c.id === (peek(b.id)?.column || 'inbox')),
  };
  const rows = [];
  for (const item of [...top].sort(sorters[S.sort] || sorters.activity)) {
    const kids = childrenOf(item).filter((k) => matches(k) && (S.health === 'all' || k.health === S.health));
    if (!visible(item) && !kids.length) continue;
    rows.push(rowHTML(item, false));
    if (S.showChildren || S.health !== 'all' || S.q) for (const k of kids) rows.push(rowHTML(k, true));
  }
  const banners = [S.scan.githubError, ...(S.scan.errors || [])].filter(Boolean).map((e) => `<div class="banner">${esc(e)}</div>`).join('');
  const hasSizes = Object.keys(S.scan.sizes || {}).length;
  const head = (key, label, cls = '') => `<div class="${cls}"><button data-sort="${key}" class="${S.sort === key ? 'sorted' : ''}">${label}</button></div>`;
  const empty = S.q || S.health !== 'all'
    ? '<div class="empty"><b>No matching projects</b>Try another search or <a href="#" data-health="all">show all projects</a>.</div>'
    : '<div class="empty"><b>No projects found</b>Add a folder to scan in Settings.</div>';
  return `${banners}
    <div class="listbar">
      <label class="lbl" for="sort">Sort by</label>
      <select class="popup" id="sort">${SORTS.map(([v, l]) => `<option value="${v}" ${S.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label class="check"><input type="checkbox" id="kids" ${S.showChildren ? 'checked' : ''}> Show repos inside folders</label>
      <span class="spacer"></span>
      <span class="muted">${rows.length} shown</span>
      <button class="btn sm" id="measure" ${S.measuring ? 'disabled' : ''}>${icon('disk')}${S.measuring ? 'Measuring…' : hasSizes ? 'Re-measure disk use' : 'Measure disk use'}</button>
    </div>
    <div class="list" role="table" aria-label="Projects">
      <div class="lh" role="row">${head('name', 'Name')}${head('health', 'Status')}<div class="c-stack">Stack</div><div>Git</div><div>GitHub</div>${head('size', 'Size', 'num c-size')}${head('activity', 'Last active')}</div>
      ${rows.join('') || empty}
    </div>`;
}

function rowHTML(item, isChild) {
  const open = openTodos(item.id);
  const sz = size(item);
  return `<div class="lr ${isChild ? 'child' : ''} ${S.selected === item.id ? 'selected' : ''}" role="row" data-id="${esc(item.id)}" tabindex="0">
    <div class="namecell">
      <div class="namerow"><span class="name">${esc(item.name)}</span>${item.kind === 'worktree' ? '<span class="chip" title="A git worktree of another checkout">worktree</span>' : ''}${open ? `<span class="chip" title="${open} open todo${open > 1 ? 's' : ''}">${icon('checklist')}${open}</span>` : ''}${tagChips(item.id)}</div>
      <div class="desc">${esc(item.description || (item.kind === 'github' ? 'Not on this Mac' : item.rel || ''))}</div>
    </div>
    <div>${statusTag(item)}</div>
    <div class="c-stack"><div class="chips">${(item.stack || []).slice(0, 3).map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div></div>
    <div>${gitSummary(item)}</div>
    <div class="cell">${ghCell(item)}</div>
    <div class="cell num c-size" title="${sz ? `Measured ${rel(sz.at)}` : 'Use Measure disk use'}">${sz ? fmtKb(sz.kb) : '—'}</div>
    <div class="cell">${rel(item.lastActivity)}</div>
  </div>`;
}

// ---------- board ----------
const boardItems = () => items().filter((i) => !i.parentId && !i.isHub);

function renderBoard() {
  const list = boardItems().filter((i) => matches(i) && healthFilter(i));
  const cols = S.board.columns.map((col) => {
    const cards = list.filter((i) => (peek(i.id)?.column || 'inbox') === col.id)
      .sort((a, b) => (peek(a.id)?.order ?? 0) - (peek(b.id)?.order ?? 0) || a.name.localeCompare(b.name));
    return `<section class="col" data-col="${esc(col.id)}" aria-label="${esc(col.name)}">
      <div class="col-head"><span class="cname" title="Double-click to rename">${esc(col.name)}</span><span class="count">${cards.length}</span>
        <button class="icon-btn col-menu" data-col="${esc(col.id)}" title="Rename or remove column" aria-label="Rename or remove ${esc(col.name)}">${icon('more')}</button></div>
      <div class="col-body">${cards.map(cardHTML).join('')}</div>
    </section>`;
  }).join('');
  return `<div class="board">${cols}<button class="add-col" id="add-col">${icon('plus')}Add column</button></div>`;
}

function cardHTML(item) {
  const todos = peek(item.id)?.todos || [];
  const done = todos.filter((t) => t.done).length;
  const next = todos.find((t) => !t.done);
  const tags = tagChips(item.id);
  return `<article class="card" draggable="true" data-id="${esc(item.id)}" tabindex="0">
    <div class="name">${esc(item.name)}</div>
    <div class="meta">${statusTag(item)}<span>${rel(item.lastActivity)}</span></div>
    ${next ? `<div class="next"><i></i>${esc(next.text)}</div>` : ''}
    ${todos.length ? `<div class="meta"><div class="bar"><i style="width:${(done / todos.length) * 100}%"></i></div><span>${done} of ${todos.length}</span></div>` : ''}
    ${tags ? `<div class="meta">${tags}</div>` : ''}
  </article>`;
}

function wireBoard() {
  let dragId = null;
  const line = document.createElement('div'); line.className = 'drop-line';
  $$('.card').forEach((card) => {
    card.addEventListener('dragstart', (e) => { dragId = card.dataset.id; card.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); line.remove(); $$('.col').forEach((c) => c.classList.remove('drop-target')); });
  });
  $$('.col').forEach((col) => {
    const body = $('.col-body', col);
    col.addEventListener('dragover', (e) => {
      if (!dragId) return;
      e.preventDefault();
      $$('.col').forEach((c) => c.classList.toggle('drop-target', c === col));
      const after = $$('.card:not(.dragging)', body).find((c) => e.clientY < c.getBoundingClientRect().top + c.offsetHeight / 2);
      if (after) body.insertBefore(line, after); else body.appendChild(line);
    });
    col.addEventListener('drop', (e) => {
      e.preventDefault();
      if (!dragId) return;
      const ids = [];
      for (const el of body.children) {
        if (el === line) ids.push(dragId);
        else if (el.dataset?.id && el.dataset.id !== dragId) ids.push(el.dataset.id);
      }
      if (!ids.includes(dragId)) ids.push(dragId);
      ids.forEach((id, i) => { const m = meta(id); m.column = col.dataset.col; m.order = i; });
      dragId = null;
      saveBoard(); render();
    });
  });
}

// ---------- todos ----------
function renderTodos() {
  const withTodos = items().filter((i) => (peek(i.id)?.todos || []).some((t) => S.showDone || !t.done)).filter(matches);
  const last = localStorage.getItem('hub.qaProj');
  const options = [...items()].filter((i) => !i.isHub).sort((a, b) => (b.lastActivity || '').localeCompare(a.lastActivity || ''))
    .map((i) => `<option value="${esc(i.id)}" ${i.id === last ? 'selected' : ''}>${esc(i.parentId ? `${byId(i.parentId)?.name} / ${i.name}` : i.name)}</option>`).join('');
  const groups = withTodos.map((item) => {
    const todos = peek(item.id).todos.filter((t) => S.showDone || !t.done);
    return `<section class="rgroup"><h2><span class="tagdot s-${effHealth(item)}"></span><button data-goto="${esc(item.id)}">${esc(item.name)}</button><span class="muted">${openTodos(item.id)} open</span></h2>
      ${todos.map((t) => todoHTML(item.id, t)).join('')}</section>`;
  }).join('');
  return `<div class="todos-page">
    <form class="quick-add" id="quick-add">
      <input class="field" id="qa-text" placeholder="New todo" autocomplete="off" required aria-label="New todo">
      <select class="popup" id="qa-proj" aria-label="Project">${options}</select>
      <button class="btn primary">Add</button>
    </form>
    <div class="todo-opts"><label class="check"><input type="checkbox" id="show-done" ${S.showDone ? 'checked' : ''}> Show completed</label></div>
    ${groups || '<div class="empty"><b>No todos yet</b>Add one above, or open a project and add it there.</div>'}
  </div>`;
}
function todoHTML(pid, t) {
  return `<div class="todo ${t.done ? 'done' : ''}" data-pid="${esc(pid)}" data-tid="${esc(t.id)}">
    <input type="checkbox" class="box" ${t.done ? 'checked' : ''} aria-label="Mark done">
    <span class="txt" contenteditable="plaintext-only" spellcheck="false" role="textbox" aria-label="Todo">${esc(t.text)}</span>
    <button class="icon-btn x" title="Delete todo" aria-label="Delete todo">${icon('close')}</button></div>`;
}

// ---------- inspector ----------
function openDrawer(id) {
  S.selected = id;
  renderDrawer();
  $('#drawer').classList.add('open'); $('#drawer').setAttribute('aria-hidden', 'false');
  $('#scrim').classList.add('show');
  $$('.lr').forEach((r) => r.classList.toggle('selected', r.dataset.id === id));
  $('#d-close')?.focus({ preventScroll: true });
}
function closeDrawer() {
  const prev = S.selected;
  S.selected = null;
  $('#drawer').classList.remove('open'); $('#drawer').setAttribute('aria-hidden', 'true');
  $('#scrim').classList.remove('show');
  render();
  if (prev) $(`[data-id="${CSS.escape(prev)}"]`)?.focus({ preventScroll: true });
}

function renderDrawer() {
  const item = byId(S.selected);
  if (!item) return closeDrawer();
  const m = meta(item.id);
  const g = item.git;
  const parent = item.parentId ? byId(item.parentId) : null;
  const kids = childrenOf(item);
  const sz = size(item);
  const facts = [];
  if (g) {
    facts.push(['Branch', `<span class="mono">${esc(g.branch || '—')}</span>${g.branches.length > 1 ? ` <span class="muted">and ${g.branches.length - 1} other${g.branches.length > 2 ? 's' : ''}</span>` : ''}`]);
    facts.push(['Last commit', g.lastCommit ? `${esc(g.lastCommit.msg)} <span class="muted">· ${rel(g.lastCommit.date)}</span>` : '<span class="muted">No commits yet</span>']);
    facts.push(['Commits', g.commits]);
    facts.push(['Working tree', g.changed || g.untracked ? `${g.changed} changed, ${g.untracked} untracked` : 'Clean']);
    facts.push(['Not on remote', !g.remotes.length ? 'No remote set' : g.unpushed ? `${g.unpushed} commit${g.unpushed > 1 ? 's' : ''} on local branches` : 'Nothing']);
    if (g.stash) facts.push(['Stashes', g.stash]);
    if (g.hasUpstream && g.behind) facts.push(['Behind remote', `${g.behind} commits, as of last fetch`]);
    facts.push(['Remotes', g.remotes.length ? g.remotes.map((r) => `<span class="mono">${esc(r.name)}</span> ${esc(r.url)}`).join('<br>') : '<span class="muted">None</span>']);
    if (g.worktreeOf) facts.push(['Worktree of', `<span class="mono">${esc(g.worktreeOf)}</span>`]);
  }
  if (item.github) {
    const gh = item.github;
    facts.push(['GitHub', `<a href="${esc(gh.url)}" target="_blank" rel="noopener">${esc(gh.nameWithOwner)}</a>${gh.notYours ? ' <span class="muted">· not in your account</span>' : ` <span class="muted">· ${gh.visibility?.toLowerCase()}${gh.isArchived ? ', archived' : ''}${gh.isFork ? ', fork' : ''} · pushed ${rel(gh.pushedAt)}</span>`}`]);
  }
  if (item.sameRemoteAs?.length) facts.push(['Also cloned at', item.sameRemoteAs.map((id) => `<a href="#" data-goto="${esc(id)}">${esc(byId(id)?.rel || id)}</a>`).join('<br>')]);
  if (item.maybeGithub) facts.push(['Possible twin', `GitHub has <a href="https://github.com/${esc(item.maybeGithub)}" target="_blank" rel="noopener">${esc(item.maybeGithub)}</a> with the same name`]);
  if (item.maybeLocal) facts.push(['Possible twin', `Local folder <a href="#" data-goto="${esc(item.maybeLocal)}">${esc(byId(item.maybeLocal)?.rel)}</a> has the same name`]);
  if (item.stack?.length) facts.push(['Stack', item.stack.map(esc).join(', ')]);
  if (item.path) facts.push(['Files changed', item.touched ? rel(item.touched) : '—']);
  if (sz) facts.push(['Disk use', `${fmtKb(sz.kb)}${Object.keys(sz.heavy || {}).length ? ` <span class="muted">· ${Object.entries(sz.heavy).map(([k, v]) => `${esc(k)} ${fmtKb(v)}`).join(', ')}</span>` : ''}`]);

  const colOpts = S.board.columns.map((c) => `<option value="${esc(c.id)}" ${m.column === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

  $('#drawer').innerHTML = `
    <div class="ins-head">
      <div class="ins-title">
        <h2>${esc(item.name)}</h2>
        <button class="icon-btn close" id="d-close" aria-label="Close" title="Close (Esc)">${icon('close')}</button>
      </div>
      <div class="ins-sub">${statusTag(item)}${parent ? ` · inside <a href="#" data-goto="${esc(parent.id)}">${esc(parent.name)}</a>` : ''}</div>
      ${item.description ? `<div class="ins-sub">${esc(item.description)}</div>` : ''}
      ${item.path ? `<div class="ins-path"><span class="mono" title="${esc(item.path)}">${esc(item.path)}</span><button class="icon-btn" data-copy="${esc(item.path)}" title="Copy path" aria-label="Copy path">${icon('copy')}</button></div>` : ''}
      <div class="ins-actions">
        ${item.path ? `<button class="btn" data-open="finder">${icon('finder')}Show in Finder</button><button class="btn" data-open="terminal">${icon('terminal')}Terminal</button><button class="btn" data-open="vscode">${icon('code')}VS Code</button>` : ''}
        ${item.github ? `<a class="btn" href="${esc(item.github.url)}" target="_blank" rel="noopener">${icon('external')}GitHub</a>` : ''}
      </div>
    </div>
    <div class="ins-body">
      <div class="gtitle">Tracking</div>
      <div class="group">
        <div class="grow"><label class="k" for="d-col">Board column</label><select class="popup" id="d-col">${colOpts}</select></div>
        <div class="grow"><label class="k" for="d-tags">Tags</label><input class="field" id="d-tags" placeholder="client, mobile" value="${esc(m.tags.join(', '))}"></div>
      </div>

      <div class="gtitle">Todos <span class="muted" id="d-open">${openTodos(item.id)} open</span></div>
      <div class="group" id="d-todos">
        ${m.todos.map((t) => todoHTML(item.id, t)).join('')}
        <form class="add-row" id="d-add">${icon('pluscircle')}<input id="d-todo" placeholder="New todo" autocomplete="off" aria-label="New todo"></form>
      </div>

      <div class="gtitle"><label for="d-notes">Notes</label></div>
      <div class="group"><textarea class="notes" id="d-notes" placeholder="What is this? Where is it deployed? Anything to remember.">${esc(m.notes)}</textarea></div>

      ${kids.length ? `<div class="gtitle">Repos inside</div><div class="group">${kids.map((k) => `<div class="grow kid" data-goto="${esc(k.id)}" tabindex="0"><span class="tagdot s-${k.health}"></span><span class="name">${esc(k.name)}</span><span class="muted mono" style="margin-left:auto">${esc(k.rel)}</span></div>`).join('')}</div>` : ''}

      <div class="gtitle">Clean-up</div>
      <div class="group">${advice(item)}</div>

      <div class="gtitle">Details</div>
      <div class="group facts">${facts.map(([k, v]) => `<div class="grow"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}</div>
    </div>`;
}

function cmdBlock(lines) {
  const text = lines.filter(Boolean).join('\n');
  if (!text) return '';
  return `<div class="cmd">${esc(text)}<button class="icon-btn" data-copy="${esc(text)}" title="Copy commands" aria-label="Copy commands">${icon('copy')}</button></div>`;
}

function advice(item) {
  const out = [];
  const add = (h, title, body) => out.push(`<div class="advice"><h4><span class="tagdot s-${h}"></span>${title}</h4>${body}</div>`);
  const cd = item.path ? `cd ${shq(item.path)}` : null;
  const g = item.git;
  const name = item.name.replace(/[^\w.-]+/g, '-');

  switch (item.health) {
    case 'no-git':
      add('no-git', 'Not backed up anywhere',
        `<p>This folder has no git history. To keep it, put it on GitHub as a private repo. If you don't need it, delete the folder.</p>
        ${item.hasEnv ? '<p><b>Has a .env file.</b> Make sure .gitignore lists it before you commit.</p>' : ''}
        ${item.maybeGithub ? `<p>GitHub already has <b>${esc(item.maybeGithub)}</b>. It may be this same project; compare before creating a new repo.</p>` : ''}
        ${cmdBlock([cd, !item.hasGitignore ? `printf 'node_modules/\\n.env*\\n!.env.example\\n.DS_Store\\n.venv/\\n__pycache__/\\n' > .gitignore` : null, 'git init && git add -A && git commit -m "Initial commit"', `gh repo create ${name} --private --source=. --push`])}`);
      break;
    case 'local-only':
      add('local-only', 'Only on this Mac', `<p>It has git history but no remote${g.changed || g.untracked ? `, plus ${g.changed + g.untracked} uncommitted file${g.changed + g.untracked > 1 ? 's' : ''}` : ''}. One command puts it on GitHub as a private repo.</p>${cmdBlock([cd, g.changed || g.untracked ? 'git add -A && git commit -m "WIP"' : null, `gh repo create ${name} --private --source=. --push`])}`);
      break;
    case 'unsaved': {
      const what = [];
      if (g.changed) what.push(`${g.changed} changed file${g.changed > 1 ? 's' : ''}`);
      if (g.untracked) what.push(`${g.untracked} new file${g.untracked > 1 ? 's' : ''}`);
      if (g.unpushed) what.push(`${g.unpushed} commit${g.unpushed > 1 ? 's' : ''} not pushed`);
      if (g.stash) what.push(`${g.stash} stash${g.stash > 1 ? 'es' : ''}`);
      add('unsaved', 'Work that only exists here', `<p>${what.join(', ')}. Review it, commit what you want to keep, then push.</p>
        ${item.kind === 'worktree' ? '<p>This is a worktree; unpushed commits are counted for the whole repo.</p>' : ''}
        ${cmdBlock([cd, 'git status', g.changed || g.untracked ? 'git add -A && git commit -m "WIP"' : null, g.hasUpstream ? 'git push' : `git push -u origin ${g.branch || 'main'}`, g.unpushed && g.branches.length > 1 ? 'git push --all origin   # other local branches' : null])}`);
      break;
    }
    case 'synced':
      add('synced', 'Safe on GitHub', `<p>Clean and pushed. If you're done with it, you can delete the local folder and clone it again later.</p>
        ${item.github?.notYours ? `<p>This is a clone of <b>${esc(item.github.nameWithOwner)}</b>, not one of your repos.</p>` : ''}
        ${cmdBlock([item.github ? `gh repo clone ${item.github.nameWithOwner}   # to get it back` : null])}`);
      break;
    case 'gh-only':
      add('gh-only', 'Only on GitHub', `<p>Not cloned on this Mac.${item.github.isArchived ? ' It is archived on GitHub.' : ''} Clone it to work on it, or archive it on GitHub if it's finished.</p>
        ${cmdBlock([`gh repo clone ${item.github.nameWithOwner} ${shq((S.scan.roots?.[0] || '~/Documents/Projects') + '/' + item.name)}`])}`);
      break;
    case 'group':
      add(item.groupHealth, 'Folder of repos', '<p>Each repo inside has its own status, listed above. Files directly in this folder aren\'t in any repo.</p>');
      break;
  }
  const sz = size(item);
  if (item.heavy?.length) {
    const amounts = item.heavy.map((h) => `${h}${sz?.heavy?.[h] != null ? ` (${fmtKb(sz.heavy[h])})` : ''}`).join(', ');
    add('group', 'Rebuildable folders', `<p>${esc(amounts)}. Delete these to free space; your install or build command recreates them.</p>${cmdBlock([cd, `rm -rf ${item.heavy.join(' ')}`])}`);
  }
  return out.join('') || '<div class="advice"><p class="muted" style="margin:0">Nothing to suggest.</p></div>';
}

// ---------- settings ----------
async function openSettings() {
  const cfg = await api('/api/config');
  const dlg = $('#dialog');
  dlg.innerHTML = `<form class="dlg" method="dialog">
    <h2>Settings</h2>
    <div class="gtitle"><label for="s-roots">Folders to scan</label></div>
    <textarea class="field" id="s-roots" rows="3">${esc(cfg.roots.join('\n'))}</textarea>
    <p class="help">One per line. Each folder inside them is treated as a project.</p>
    <div class="gtitle"><label for="s-ignore">Folder names to skip</label></div>
    <input class="field" style="width:100%" id="s-ignore" value="${esc((cfg.ignore || []).join(', '))}">
    <div class="gtitle">Appearance</div>
    <div class="segmented" role="group" aria-label="Appearance">
      ${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<button type="button" data-theme-set="${v}" aria-pressed="${(localStorage.getItem('hub.theme') || 'auto') === v}">${l}</button>`).join('')}
    </div>
    <p class="help">Auto follows your Mac's light or dark setting.</p>
    <div class="gtitle">GitHub</div>
    <label class="check"><input type="checkbox" id="s-gh" ${cfg.github !== false ? 'checked' : ''}> Include my GitHub repos (uses the gh command)</label>
    <p class="help">Your board, todos and notes are saved in <span class="mono">project-hub/data/board.json</span>.</p>
    <div class="btns"><button class="btn" value="cancel">Cancel</button><button class="btn primary" value="save" id="s-save">Save and Rescan</button></div>
  </form>`;
  dlg.showModal();
  $('#s-save').addEventListener('click', async (e) => {
    e.preventDefault();
    try {
      await api('/api/config', { method: 'PUT', body: JSON.stringify({
        roots: $('#s-roots').value.split('\n'),
        ignore: $('#s-ignore').value.split(',').map((s) => s.trim()).filter(Boolean),
        github: $('#s-gh').checked,
      }) });
      dlg.close(); await load(true);
    } catch (err) { toast(err.message); }
  });
}

// ---------- events ----------
function todoTarget(el) {
  const row = el.closest('.todo'); if (!row) return null;
  const m = meta(row.dataset.pid);
  return { row, m, t: m.todos.find((t) => t.id === row.dataset.tid) };
}
function refreshAfterTodo() {
  if (S.selected && $('#d-open')) $('#d-open').textContent = `${openTodos(S.selected)} open`;
  renderSidebar();
  if (S.view !== 'todos' || !document.activeElement?.closest?.('.todos-page')) renderMain();
}

document.addEventListener('click', async (e) => {
  const t = e.target;
  const view = t.closest('[data-view]');
  if (view) { S.view = view.dataset.view; localStorage.setItem('hub.view', S.view); return render(); }
  if (t.closest('[data-copy]')) { e.stopPropagation(); return copy(t.closest('[data-copy]').dataset.copy); }
  const tag = t.closest('[data-tag]');
  if (tag) {
    e.stopPropagation();
    const q = '#' + tag.dataset.tag;
    S.q = S.q === q ? '' : q;
    if (S.selected) closeDrawer();
    return render();
  }
  const go = t.closest('[data-goto]'); if (go) { e.preventDefault(); return openDrawer(go.dataset.goto); }
  const hf = t.closest('[data-health]'); if (hf) { e.preventDefault(); S.health = hf.dataset.health; if (S.view === 'todos') S.view = 'projects'; return render(); }
  const sh = t.closest('[data-sort]'); if (sh) { S.sort = sh.dataset.sort; localStorage.setItem('hub.sort', S.sort); return render(); }
  if (t.closest('#measure')) {
    S.measuring = true; renderMain(); toast('Measuring folder sizes. This can take a minute.');
    try { S.scan.sizes = await api('/api/sizes', { method: 'POST', body: '{}' }); } catch (err) { toast(err.message); }
    S.measuring = false; return render();
  }
  const row = t.closest('.lr'); if (row && !t.closest('a')) return openDrawer(row.dataset.id);
  const card = t.closest('.card'); if (card) return openDrawer(card.dataset.id);

  if (t.closest('#d-close') || t === $('#scrim')) return closeDrawer();
  const op = t.closest('[data-open]');
  if (op && S.selected) {
    try { await api('/api/open', { method: 'POST', body: JSON.stringify({ path: byId(S.selected).path, app: op.dataset.open }) }); }
    catch (err) { toast(err.message.includes('Command failed') ? "Couldn't open that app" : err.message); }
    return;
  }
  if (t.closest('.todo .x')) {
    const { m, t: todo } = todoTarget(t); m.todos = m.todos.filter((x) => x !== todo); saveBoard();
    t.closest('.todo').remove(); return refreshAfterTodo();
  }
  if (t.closest('#add-col')) {
    const name = prompt('Column name'); if (!name?.trim()) return;
    S.board.columns.push({ id: uid(), name: name.trim() }); saveBoard(); return render();
  }
  const cm = t.closest('.col-menu');
  if (cm) {
    const col = S.board.columns.find((c) => c.id === cm.dataset.col);
    const name = prompt(`Rename “${col.name}”, or clear the name to remove the column.`, col.name);
    if (name === null) return;
    if (name.trim()) col.name = name.trim();
    else {
      if (S.board.columns.length === 1) return toast('Keep at least one column');
      const dest = S.board.columns.find((c) => c.id !== col.id);
      if (!confirm(`Remove “${col.name}”? Its projects move to “${dest.name}”.`)) return;
      S.board.columns = S.board.columns.filter((c) => c.id !== col.id);
      for (const m of Object.values(S.board.projects)) if (m.column === col.id) m.column = S.board.columns[0].id;
    }
    saveBoard(); return render();
  }
  const ts = t.closest('[data-theme-set]');
  if (ts) {
    const v = ts.dataset.themeSet;
    if (v === 'auto') { localStorage.removeItem('hub.theme'); delete document.documentElement.dataset.theme; }
    else { localStorage.setItem('hub.theme', v); document.documentElement.dataset.theme = v; }
    $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', String(b === ts)));
    return;
  }
  if (t.closest('#refresh')) return load(true);
  if (t.closest('#settings')) return openSettings();
});

document.addEventListener('dblclick', (e) => {
  const n = e.target.closest('.cname'); if (n) n.closest('.col').querySelector('.col-menu').click();
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'mnav') { S.view = t.value; localStorage.setItem('hub.view', S.view); return render(); }
  if (t.id === 'sort') { S.sort = t.value; localStorage.setItem('hub.sort', S.sort); return render(); }
  if (t.id === 'kids') { S.showChildren = t.checked; localStorage.setItem('hub.kids', t.checked ? '1' : '0'); return render(); }
  if (t.id === 'show-done') { S.showDone = t.checked; return render(); }
  if (t.id === 'd-col') { meta(S.selected).column = t.value; meta(S.selected).order = Date.now(); saveBoard(); return render(); }
  if (t.id === 'd-tags') { meta(S.selected).tags = [...new Set(t.value.split(',').map((s) => s.trim().replace(/^#/, '')).filter(Boolean))]; saveBoard(); return render(); }
  if (t.matches('.todo .box')) {
    const { row, t: todo } = todoTarget(t); todo.done = t.checked; todo.doneAt = t.checked ? new Date().toISOString() : null;
    row.classList.toggle('done', t.checked); saveBoard(); return refreshAfterTodo();
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { S.q = e.target.value; renderMain(); renderSidebar(); }
  if (e.target.id === 'd-notes') { meta(S.selected).notes = e.target.value; saveBoard(); }
});

document.addEventListener('focusout', (e) => {
  const el = e.target;
  if (el.matches?.('.todo .txt')) {
    const { m, t: todo } = todoTarget(el);
    const text = el.textContent.trim();
    if (!text) { m.todos = m.todos.filter((x) => x !== todo); el.closest('.todo').remove(); }
    else todo.text = text;
    saveBoard(); refreshAfterTodo();
  }
});

document.addEventListener('submit', (e) => {
  if (e.target.id === 'd-add') {
    e.preventDefault();
    const input = $('#d-todo'); const text = input.value.trim(); if (!text) return;
    const todo = { id: uid(), text, done: false, created: new Date().toISOString() };
    meta(S.selected).todos.push(todo); saveBoard();
    $('#d-add').insertAdjacentHTML('beforebegin', todoHTML(S.selected, todo));
    input.value = ''; refreshAfterTodo(); input.focus();
  }
  if (e.target.id === 'quick-add') {
    e.preventDefault();
    const text = $('#qa-text').value.trim(); const pid = $('#qa-proj').value; if (!text || !pid) return;
    meta(pid).todos.push({ id: uid(), text, done: false, created: new Date().toISOString() });
    localStorage.setItem('hub.qaProj', pid);
    saveBoard(); render(); $('#qa-text').focus();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.selected && !$('#dialog').open) { closeDrawer(); return; }
  if (e.target.matches?.('.todo .txt') && e.key === 'Enter') { e.preventDefault(); e.target.blur(); return; }
  if (e.key === 'Enter' && e.target.matches?.('.lr, .card, .kid')) { e.target.click(); return; }
  const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
  if (!typing && e.key === '/') { e.preventDefault(); $('#q')?.focus(); }
});

// ---------- boot ----------
async function load(fresh = false) {
  S.scanning = true; if (S.scan) renderToolbar();
  try {
    const [scan, board] = await Promise.all([api(`/api/scan${fresh ? '?fresh=1' : ''}`), S.board ? Promise.resolve(S.board) : api('/api/board')]);
    S.scan = scan; S.board = board; S.scanning = false;
    render();
    if (S.selected) renderDrawer();
  } catch (err) {
    S.scanning = false;
    $('#main').innerHTML = `<div class="empty"><b>Couldn't load your projects</b>${esc(err.message)}. Is the Project Hub server running?</div>`;
  }
}
load();
setInterval(() => { if (S.scan && !document.activeElement?.closest?.('#sidebar')) renderSidebar(); }, 30000);
