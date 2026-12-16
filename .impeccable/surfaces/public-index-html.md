---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: ["public/app.js","public/styles.css"]
---

# Surface brief: Project Hub app (Projects, Board, Todos)

Mode: Operate. Audience: the owner alone, on their Mac, in short check-ins and cleanup sweeps. Task: see what is not backed up first, then plan work.

## Direction contract
FORM: canon (category standard) chosen by the user on the decision page; seed:882bb9ee285e438e. Quality bar: macOS Finder and System Settings. Light and dark (Auto follows macOS; Settings can pin one), added 2026-12-16 at the owner's request.
THESIS: A Mac app that happens to live in a browser tab: Finder's sidebar and list, Settings' grouped inspector. Refuses the web-dashboard default of stat cards over a table.
OWN-WORLD: Light window; grey sidebar with SF-Symbols-weight line icons; Finder tag-colour dots carry status (orange unsaved, red not in git, yellow no remote, green backed up, purple GitHub only); system blue only for selection, focus and primary buttons. System fonts at 13px UI scale, SF Mono only for paths, branches, counts and commands.
STORY: Sidebar counts say what needs attention before any click; the list ranks it; the inspector says what to do and gives the command.
FIRST VIEWPORT: Sidebar (views, status filters with counts, tags), unified toolbar (title, count, search, rescan), zebra list with status dots.
SIGNATURE: Status as Finder tags, consistent across list, board cards and inspector; todos as Reminders-style round checkboxes.
