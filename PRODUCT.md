# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
One person: the owner, a solo developer, on their own Mac. They have ~70 local project folders in ~/Documents/Projects and ~26 GitHub repos and lose track of which is which. Nobody else uses or sees the app.

## Product Purpose
Show, in one place, what every project is and whether its work is safe (in git, pushed to GitHub), then let the owner plan work on those projects. Cleanup triage comes first; ongoing planning (board, todos, notes) second. Success: the owner knows at a glance what isn't backed up, what can be deleted, and what they're working on.

## Positioning
It reads the real state of the disk and of GitHub (git status, remotes, unpushed commits, worktrees, nested repos, same-name twins) instead of asking the owner to maintain a list by hand.

## Operating Context
Opened in a desktop browser at http://localhost:4477 while working, alongside Terminal, VS Code and Finder. The owner copies the suggested commands and runs them in Terminal. Sessions are short check-ins and occasional longer cleanup sweeps.

## Capabilities and Constraints
- Views: Projects (status inventory), Board (drag-and-drop columns), Todos (all open todos).
- Statuses: Unsaved work, Not in git, Git, no remote, Backed up, GitHub only; plus folders that hold several repos.
- The app never changes projects; it only shows commands to copy. Opening in Finder, Terminal and VS Code is allowed.
- Zero-dependency Node server on 127.0.0.1; vanilla HTML/CSS/JS, no build step.
- System fonts only: nothing downloaded, no calls to font services.
- User data lives in data/board.json and must survive redesigns.

## Product Principles
1. Show the risk first: unsaved or un-backed-up work outranks everything else.
2. Read-only toward projects; suggest, never act.
3. Facts from the disk beat facts typed by hand.
4. Fast to scan in a short check-in; dense is fine.
