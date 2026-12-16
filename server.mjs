// Project Hub — a local-only organizer for your code projects.
// Scans your project folders (git state, remotes, stack) and your GitHub repos (via `gh`),
// and keeps a board, todos and notes in ./data. Listens on 127.0.0.1 only. No dependencies.
//
//   node server.mjs            → http://localhost:4477
//   PORT=5000 node server.mjs

import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, 'public');
const DATA = path.join(HERE, 'data');
const PORT = Number(process.env.PORT || 4477);
const HOST = '127.0.0.1';

const FILES = {
  config: path.join(DATA, 'config.json'),
  board: path.join(DATA, 'board.json'),
  sizes: path.join(DATA, 'sizes.json'),
};

const DEFAULT_CONFIG = {
  roots: [path.join(os.homedir(), 'Documents', 'Projects')],
  ignore: ['.claude', '.git', '.DS_Store', 'node_modules'],
  github: true,
};

const DEFAULT_BOARD = {
  columns: [
    { id: 'inbox', name: 'Inbox' },
    { id: 'active', name: 'Active' },
    { id: 'paused', name: 'Paused' },
    { id: 'shipped', name: 'Shipped' },
    { id: 'cleanup', name: 'Clean up' },
  ],
  projects: {}, // id -> { column, order, tags, notes, todos: [{id,text,done,created}] }
};

// Folders we never descend into when looking for nested repos.
const SKIP_DIRS = new Set([
  'node_modules', '.git', '.worktrees', 'vendor', 'venv', '.venv', 'env', 'Pods', 'build', 'dist',
  '.next', 'DerivedData', 'target', '__pycache__', '.expo', 'sites', 'logs', '.cache',
]);
// Regenerable folders worth flagging when cleaning up.
const HEAVY_DIRS = ['node_modules', '.venv', 'venv', 'env', '.next', 'dist', 'build', 'Pods', 'DerivedData', 'target', '.expo', '__pycache__'];

const STACK_MARKERS = [
  ['package.json', 'Node'],
  ['next.config.js', 'Next.js'], ['next.config.mjs', 'Next.js'], ['next.config.ts', 'Next.js'],
  ['vite.config.js', 'Vite'], ['vite.config.ts', 'Vite'],
  ['astro.config.mjs', 'Astro'],
  ['app.json', 'Expo'],
  ['requirements.txt', 'Python'], ['pyproject.toml', 'Python'], ['Pipfile', 'Python'], ['manage.py', 'Django'],
  ['Package.swift', 'Swift'], ['project.yml', 'XcodeGen'],
  ['go.mod', 'Go'], ['Cargo.toml', 'Rust'], ['Gemfile', 'Ruby'], ['composer.json', 'PHP'],
  ['Dockerfile', 'Docker'], ['docker-compose.yml', 'Docker'], ['railway.json', 'Railway'],
  ['index.html', 'HTML'],
];

// ---------- small helpers ----------

async function readJSON(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return structuredClone(fallback); }
}
async function writeJSON(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2));
  await fs.rename(tmp, file); // atomic replace
}
async function exists(p) { try { await fs.access(p); return true; } catch { return false; } }
async function git(cwd, args) {
  try {
    const { stdout } = await run('git', args, { cwd, timeout: 20000, maxBuffer: 16 * 1024 * 1024 });
    return stdout.replace(/\s+$/, '');
  } catch { return null; }
}
function expandHome(p) { return p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p; }
function ghSlug(url) {
  const m = /github\.com[:/]([^/]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec(url || '');
  return m ? `${m[1]}/${m[2]}`.toLowerCase() : null;
}
async function pool(items, size, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

// ---------- scanning ----------

async function describe(dir, entries) {
  const lower = new Map(entries.map((e) => [e.toLowerCase(), e]));
  const readme = lower.get('readme.md') || lower.get('readme') || lower.get('readme.txt');
  if (readme) {
    try {
      const text = (await fs.readFile(path.join(dir, readme), 'utf8')).slice(0, 4000);
      const line = text.split('\n').map((l) => l.trim())
        .find((l) => l && !l.startsWith('#') && !l.startsWith('![') && !l.startsWith('<') && !l.startsWith('[!') && !/^[-=*_]{3,}$/.test(l));
      if (line) return line.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').slice(0, 180);
    } catch { /* ignore */ }
  }
  if (lower.has('package.json')) {
    try { const pkg = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf8')); if (pkg.description) return String(pkg.description).slice(0, 180); } catch { /* ignore */ }
  }
  return '';
}

async function folderFacts(dir) {
  let dirents = [];
  try { dirents = await fs.readdir(dir, { withFileTypes: true }); } catch { /* ignore */ }
  const names = dirents.map((d) => d.name);
  const set = new Set(names);
  const stack = [];
  for (const [file, label] of STACK_MARKERS) if (set.has(file) && !stack.includes(label)) stack.push(label);
  if (names.some((n) => n.endsWith('.xcodeproj') || n.endsWith('.xcworkspace'))) stack.push('Xcode');
  if (names.some((n) => n.endsWith('.sln') || n.endsWith('.csproj'))) stack.push('.NET');
  if (stack.includes('Next.js') || stack.includes('Vite') || stack.includes('Astro') || stack.includes('Expo')) {
    const i = stack.indexOf('Node'); if (i >= 0) stack.splice(i, 1);
  }
  if (stack.length > 1) { const i = stack.indexOf('HTML'); if (i >= 0) stack.splice(i, 1); }

  // "touched" = newest mtime among top-level entries (cheap, shallow)
  let touched = 0;
  await Promise.all(names.filter((n) => n !== '.DS_Store' && n !== '.git' && n !== 'node_modules').map(async (n) => {
    try { const s = await fs.stat(path.join(dir, n)); if (s.mtimeMs > touched) touched = s.mtimeMs; } catch { /* ignore */ }
  }));
  const heavy = HEAVY_DIRS.filter((h) => dirents.some((d) => d.name === h && d.isDirectory()));
  const hasGitignore = set.has('.gitignore');
  const hasEnv = names.some((n) => n === '.env' || n.startsWith('.env.') && n !== '.env.example');
  return { stack, touched: touched ? new Date(touched).toISOString() : null, heavy, hasGitignore, hasEnv, description: await describe(dir, names), fileCount: names.filter((n) => n !== '.DS_Store').length };
}

async function gitFacts(dir) {
  const dotgit = path.join(dir, '.git');
  let worktreeOf = null;
  try {
    const s = await fs.stat(dotgit);
    if (s.isFile()) {
      const txt = await fs.readFile(dotgit, 'utf8');
      const m = /gitdir:\s*(.+)/.exec(txt);
      if (m) { const gd = m[1].trim(); const i = gd.indexOf(`${path.sep}.git${path.sep}`); worktreeOf = i >= 0 ? gd.slice(0, i) : gd; }
    }
  } catch { return null; }

  const [branch, remotesRaw, status, last, counts, unpushedRaw, stashRaw, commits, branchesRaw] = await Promise.all([
    git(dir, ['rev-parse', '--abbrev-ref', 'HEAD']),
    git(dir, ['remote', '-v']),
    git(dir, ['status', '--porcelain']),
    git(dir, ['log', '-1', '--format=%cI%x1f%s']),
    git(dir, ['rev-list', '--left-right', '--count', '@{u}...HEAD']),
    git(dir, ['log', '--branches', '--not', '--remotes', '--format=%h']),
    git(dir, ['stash', 'list']),
    git(dir, ['rev-list', '--count', 'HEAD']),
    git(dir, ['for-each-ref', '--format=%(refname:short)', 'refs/heads']),
  ]);

  const remotes = [];
  for (const line of (remotesRaw || '').split('\n')) {
    const m = /^(\S+)\s+(\S+)\s+\(fetch\)$/.exec(line.trim());
    if (m) remotes.push({ name: m[1], url: m[2], gh: ghSlug(m[2]) });
  }
  const lines = (status || '').split('\n').filter(Boolean);
  const untracked = lines.filter((l) => l.startsWith('??')).length;
  let behind = 0, ahead = 0, hasUpstream = false;
  if (counts) { const [b, a] = counts.split(/\s+/).map(Number); behind = b || 0; ahead = a || 0; hasUpstream = true; }
  let lastCommit = null;
  if (last) { const [date, msg] = last.split('\x1f'); lastCommit = { date, msg }; }
  return {
    branch: branch && branch !== 'HEAD' ? branch : branch === 'HEAD' ? '(detached)' : null,
    branches: (branchesRaw || '').split('\n').filter(Boolean),
    remotes,
    changed: lines.length - untracked,
    untracked,
    ahead, behind, hasUpstream,
    unpushed: unpushedRaw ? unpushedRaw.split('\n').filter(Boolean).length : 0,
    stash: stashRaw ? stashRaw.split('\n').filter(Boolean).length : 0,
    commits: Number(commits) || 0,
    lastCommit,
    worktreeOf,
  };
}

async function findNestedRepos(dir, depth = 3) {
  const found = [];
  async function walk(d, level) {
    if (level > depth) return;
    let dirents;
    try { dirents = await fs.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const e of dirents) {
      if (!e.isDirectory() || SKIP_DIRS.has(e.name) || e.name.startsWith('.')) continue;
      const p = path.join(d, e.name);
      if (await exists(path.join(p, '.git'))) found.push(p);
      else await walk(p, level + 1);
    }
  }
  await walk(dir, 1);
  return found;
}

function healthOf(item) {
  if (item.kind === 'group') return 'group';
  if (!item.git) return 'no-git';
  const g = item.git;
  if (!g.remotes.length) return 'local-only';
  if (g.changed || g.untracked || g.unpushed || g.ahead || g.stash) return 'unsaved';
  return 'synced';
}

async function scanProject(dir, root, parentId = null) {
  const id = `local:${dir}`;
  const [facts, gitInfo] = await Promise.all([folderFacts(dir), gitFacts(dir)]);
  const item = {
    id, parentId, name: path.basename(dir), path: dir, rel: path.relative(root, dir), root,
    kind: gitInfo ? (gitInfo.worktreeOf ? 'worktree' : 'git') : 'folder',
    git: gitInfo, ...facts, children: [],
  };
  item.lastActivity = [gitInfo?.lastCommit?.date, facts.touched].filter(Boolean).sort().pop() || null;
  return item;
}

let lastScan = null; // { at, items, github, errors }
let ghCache = null; // { at, repos }

async function githubRepos(force) {
  if (!force && ghCache && Date.now() - ghCache.at < 10 * 60 * 1000) return ghCache;
  try {
    const { stdout } = await run('gh', ['repo', 'list', '--limit', '1000', '--json',
      'name,nameWithOwner,url,visibility,pushedAt,description,isArchived,isFork,primaryLanguage,diskUsage'], { timeout: 60000, maxBuffer: 32 * 1024 * 1024 });
    ghCache = { at: Date.now(), repos: JSON.parse(stdout), error: null };
  } catch (err) {
    ghCache = { at: Date.now(), repos: [], error: `GitHub list failed (is \`gh\` installed and logged in?): ${String(err.stderr || err.message).trim().slice(0, 300)}` };
  }
  return ghCache;
}

async function scanAll({ forceGithub = false } = {}) {
  const config = await readJSON(FILES.config, DEFAULT_CONFIG);
  const ignore = new Set(config.ignore || []);
  const items = [];
  const errors = [];
  const self = path.resolve(HERE);

  for (const rawRoot of config.roots) {
    const root = path.resolve(expandHome(rawRoot));
    let dirents;
    try { dirents = await fs.readdir(root, { withFileTypes: true }); } catch (e) { errors.push(`Can't read ${root}: ${e.message}`); continue; }
    const dirs = dirents.filter((d) => d.isDirectory() && !ignore.has(d.name) && !d.name.startsWith('.')).map((d) => path.join(root, d.name));
    const top = await pool(dirs, 8, (d) => scanProject(d, root));
    for (const item of top) {
      if (item.path === self) item.isHub = true;
      items.push(item);
      if (item.kind === 'folder') {
        const nested = await findNestedRepos(item.path);
        if (nested.length) {
          item.kind = 'group';
          const kids = await pool(nested, 6, (d) => scanProject(d, root, item.id));
          for (const k of kids) { item.children.push(k.id); items.push(k); }
          item.lastActivity = [item.lastActivity, ...kids.map((k) => k.lastActivity)].filter(Boolean).sort().pop() || null;
        }
      }
    }
  }

  // Attach GitHub repos to local clones; anything left over is "GitHub only".
  let github = { repos: [], error: null };
  if (config.github !== false) github = await githubRepos(forceGithub);
  const bySlug = new Map(github.repos.map((r) => [r.nameWithOwner.toLowerCase(), r]));
  const clonedSlugs = new Map(); // slug -> [item ids]
  for (const item of items) {
    const slugs = (item.git?.remotes || []).map((r) => r.gh).filter(Boolean);
    for (const s of slugs) { if (!clonedSlugs.has(s)) clonedSlugs.set(s, []); clonedSlugs.get(s).push(item.id); }
    const match = slugs.map((s) => bySlug.get(s)).find(Boolean);
    if (match) item.github = slim(match);
    else if (slugs.length) item.github = { nameWithOwner: slugs[0], url: `https://github.com/${slugs[0]}`, notYours: true };
  }
  for (const item of items) {
    const s = item.github?.nameWithOwner?.toLowerCase();
    if (s && clonedSlugs.get(s)?.length > 1) item.sameRemoteAs = clonedSlugs.get(s).filter((id) => id !== item.id);
  }
  for (const repo of github.repos) {
    const slug = repo.nameWithOwner.toLowerCase();
    if (clonedSlugs.has(slug)) continue;
    items.push({ id: `gh:${slug}`, parentId: null, name: repo.name, kind: 'github', github: slim(repo), description: repo.description || '', stack: repo.primaryLanguage ? [repo.primaryLanguage.name] : [], lastActivity: repo.pushedAt, children: [] });
  }

  for (const item of items) item.health = item.kind === 'github' ? 'gh-only' : healthOf(item);

  // A plain folder whose name matches a GitHub-only repo is probably a copy of it.
  const ghOnlyByName = new Map(items.filter((i) => i.kind === 'github').map((i) => [i.name.toLowerCase(), i]));
  for (const item of items) {
    if (item.kind !== 'folder') continue;
    const twin = ghOnlyByName.get(item.name.toLowerCase());
    if (twin) { item.maybeGithub = twin.github.nameWithOwner; twin.maybeLocal = item.id; }
  }
  for (const item of items) {
    if (item.kind !== 'group') continue;
    const kids = items.filter((k) => k.parentId === item.id);
    const order = ['unsaved', 'no-git', 'local-only', 'synced'];
    item.health = 'group';
    item.groupHealth = order.find((h) => kids.some((k) => k.health === h)) || 'synced';
  }

  lastScan = { at: new Date().toISOString(), items, githubError: github.error, githubCount: github.repos.length, errors, roots: config.roots };
  return lastScan;
}

function slim(r) {
  return { nameWithOwner: r.nameWithOwner, url: r.url, visibility: r.visibility, pushedAt: r.pushedAt, description: r.description, isArchived: r.isArchived, isFork: r.isFork, language: r.primaryLanguage?.name || null, diskKb: r.diskUsage };
}

// ---------- disk sizes (slow, on demand) ----------

let sizing = null;
async function measureSizes() {
  if (sizing) return sizing;
  sizing = (async () => {
    if (!lastScan) await scanAll();
    const targets = lastScan.items.filter((i) => i.path && !i.parentId);
    const sizes = await readJSON(FILES.sizes, {});
    await pool(targets, 4, async (item) => {
      const du = async (p) => { try { const { stdout } = await run('du', ['-sk', p], { timeout: 10 * 60 * 1000 }); return Number(stdout.split(/\s+/)[0]) || 0; } catch (e) { return Number(String(e.stdout || '').split(/\s+/)[0]) || null; } };
      const total = await du(item.path);
      const heavy = {};
      for (const h of item.heavy || []) heavy[h] = await du(path.join(item.path, h));
      sizes[item.path] = { kb: total, heavy, at: new Date().toISOString() };
    });
    await writeJSON(FILES.sizes, sizes);
    return sizes;
  })().finally(() => { sizing = null; });
  return sizing;
}

// ---------- open in Finder / Terminal / VS Code ----------

async function openIn(target, app) {
  if (!lastScan) await scanAll();
  const known = lastScan.items.some((i) => i.path === target);
  if (!known) throw new Error('Unknown project path');
  const args = { finder: [target], terminal: ['-a', 'Terminal', target], vscode: ['-a', 'Visual Studio Code', target] }[app];
  if (!args) throw new Error('Unknown app');
  await run('open', args, { timeout: 10000 });
}

// ---------- HTTP ----------

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}
async function body(req) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 5 * 1024 * 1024) throw new Error('Body too large'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

const server = http.createServer(async (req, res) => {
  try {
    // Only answer to localhost (blocks DNS-rebinding) and same-origin writes.
    const host = (req.headers.host || '').split(':')[0];
    if (!['localhost', '127.0.0.1'].includes(host)) return send(res, 403, { error: 'Forbidden host' });
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method !== 'GET') {
      const origin = req.headers.origin;
      if (origin && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return send(res, 403, { error: 'Forbidden origin' });
      if (!String(req.headers['content-type'] || '').includes('application/json')) return send(res, 415, { error: 'JSON only' });
    }

    if (url.pathname === '/api/scan' && req.method === 'GET') {
      const fresh = url.searchParams.get('fresh') === '1';
      const data = !fresh && lastScan ? lastScan : await scanAll({ forceGithub: fresh });
      return send(res, 200, { ...data, sizes: await readJSON(FILES.sizes, {}) });
    }
    if (url.pathname === '/api/board' && req.method === 'GET') return send(res, 200, await readJSON(FILES.board, DEFAULT_BOARD));
    if (url.pathname === '/api/board' && req.method === 'PUT') {
      const b = await body(req);
      if (!Array.isArray(b.columns) || typeof b.projects !== 'object') return send(res, 400, { error: 'Bad board' });
      await writeJSON(FILES.board, b);
      return send(res, 200, { ok: true });
    }
    if (url.pathname === '/api/config' && req.method === 'GET') return send(res, 200, await readJSON(FILES.config, DEFAULT_CONFIG));
    if (url.pathname === '/api/config' && req.method === 'PUT') {
      const c = await body(req);
      const roots = (c.roots || []).map(String).map((s) => s.trim()).filter(Boolean);
      if (!roots.length) return send(res, 400, { error: 'Add at least one folder' });
      const cfg = { ...DEFAULT_CONFIG, ...c, roots };
      await writeJSON(FILES.config, cfg);
      lastScan = null;
      return send(res, 200, cfg);
    }
    if (url.pathname === '/api/sizes' && req.method === 'POST') return send(res, 200, await measureSizes());
    if (url.pathname === '/api/open' && req.method === 'POST') {
      const { path: p, app } = await body(req);
      await openIn(p, app);
      return send(res, 200, { ok: true });
    }
    if (url.pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found' });

    // static
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const file = path.resolve(PUBLIC, rel);
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');
    try { return send(res, 200, await fs.readFile(file), MIME[path.extname(file)] || 'application/octet-stream'); } catch { return send(res, 404, 'Not found', 'text/plain'); }
  } catch (err) {
    console.error(err);
    return send(res, 500, { error: err.message });
  }
});

server.listen(PORT, HOST, () => console.log(`Project Hub → http://localhost:${PORT}`));
