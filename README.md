# Project Hub

Local organizer for your code projects: git/GitHub status, board, todos and notes.
It scans every folder in `~/Documents/Projects` (configurable in Settings) plus your GitHub repos (via `gh`).
Everything stays on this Mac; the server listens on 127.0.0.1 only.

## Run

Double-click `start.command`, or:

    node server.mjs        # then open http://localhost:4477

No dependencies, Node 18+.

## What you get

- **Projects**: every folder with a status: Unsaved work / Not in git / Git, no remote / Backed up / GitHub only.
  Click the counters to filter. Click a row for details, todos, notes and copy-paste clean-up commands.
- **Board**: drag projects between columns (Inbox, Active, Paused, Shipped, Clean up). Add, rename or remove columns with ⋯.
- **Todos**: all open todos across projects, with quick add.

The app never changes your projects: clean-up commands are shown for you to copy and run.

## Data

- `data/board.json`: columns, todos, notes and tags (back this up)
- `data/config.json`: folders to scan
- `data/sizes.json`: cached disk sizes from "Measure disk use"
