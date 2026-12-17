# Project Hub

A local dashboard for everything in your projects folder. It answers three questions at a glance: **what is each project, is its work safe on GitHub, and what am I doing next?**

It scans your project folders and your GitHub account, then shows every project with its real state:

| Status | Meaning |
| --- | --- |
| 🟠 Unsaved work | changes or commits that only exist on this machine |
| 🔴 Not in git | no version control at all |
| 🟡 Git, no remote | committed, but never pushed anywhere |
| 🟢 Backed up | clean and pushed |
| 🟣 GitHub only | on GitHub but not cloned locally |

Built with zero dependencies: one Node file and a vanilla JS front end. It runs only on `127.0.0.1` and never changes your projects.

## Features

- **Reads the facts from disk:** branch, changed and untracked files, unpushed commits on any branch, stashes, worktrees, nested repos, and folders that share a remote.
- **Matches local folders to GitHub** through `gh`, including repos you no longer have locally and folders whose name matches a GitHub repo.
- **Clean-up advice per project,** with copy-ready commands: `git init` plus `gh repo create --private` for untracked folders, push commands for unsaved work, and `rm -rf node_modules` for rebuildable folders. It suggests; you run them.
- **Board:** drag projects between columns (Inbox, Active, Paused, Shipped, Clean up, or your own).
- **Todos and notes** per project, plus a Reminders-style list across every project.
- **Disk use** per project, with the space taken by `node_modules`, `.venv`, `.next` and similar folders.
- **Mac-native look:** Finder-style sidebar and list, a System Settings-style inspector, in light and dark.

## Run it

Node 18+ and, for GitHub data, the [GitHub CLI](https://cli.github.com/) signed in (`gh auth login`).

```bash
git clone https://github.com/gcvfernandez/project-hub.git
cd project-hub
node server.mjs          # http://localhost:4477
```

On macOS you can double-click `start.command` instead.

It scans `~/Documents/Projects` by default; change the folders in **Settings**.

## Where your data lives

Everything stays on your machine, in `data/` (git-ignored):

- `board.json`: columns, todos, notes and tags
- `config.json`: folders to scan
- `sizes.json`: cached disk sizes

## How it's built

- `server.mjs`: a dependency-free Node HTTP server. It runs `git` and `gh` with `execFile` (no shell), answers only to `localhost`, and accepts only same-origin JSON writes.
- `public/`: plain HTML, CSS and JavaScript. No framework and no build step.
- `DESIGN.md`: the design system (tokens, components, light and dark palettes).
