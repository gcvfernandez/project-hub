---
name: Project Hub
description: A Mac app that lives in a browser tab, for keeping track of local and GitHub projects.
colors:
  window: "#ffffff"
  sidebar: "#ececee"
  grouped: "#f5f5f7"
  label: "#1d1d1f"
  label-secondary: "#6e6e73"
  label-sidebar: "#5c5c61"
  blue: "#007aff"
  link: "#0066cc"
  orange-text: "#c45500"
  red-text: "#d70015"
  tag-red: "#ff3b30"
  tag-orange: "#ff9500"
  tag-yellow: "#ffcc00"
  tag-green: "#34c759"
  tag-purple: "#af52de"
  tag-gray: "#8e8e93"
  dark-window: "#1e1e1e"
  dark-sidebar: "#2a2a2c"
  dark-grouped: "#19191a"
  dark-surface: "#2c2c2e"
  dark-control: "#4a4a4d"
  dark-label: "#f5f5f7"
  dark-label-secondary: "#a1a1a6"
  dark-blue: "#0a84ff"
  dark-link: "#4ba3ff"
  dark-orange-text: "#ffa53d"
  dark-tag-red: "#ff453a"
  dark-tag-orange: "#ff9f0a"
  dark-tag-yellow: "#ffd60a"
  dark-tag-green: "#30d158"
  dark-tag-purple: "#bf5af2"
typography:
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, Helvetica Neue, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  inspector-title:
    fontFamily: "-apple-system, BlinkMacSystemFont, Helvetica Neue, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    letterSpacing: "-0.015em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, Helvetica Neue, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
  secondary:
    fontFamily: "-apple-system, BlinkMacSystemFont, Helvetica Neue, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  section-label:
    fontFamily: "-apple-system, BlinkMacSystemFont, Helvetica Neue, sans-serif"
    fontSize: "11px"
    fontWeight: 600
  mono:
    fontFamily: "ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "11.5px"
rounded:
  hairline: "2px"
  chip: "4px"
  sm: "5px"
  control: "6px"
  search: "7px"
  md: "8px"
  pill: "9px"
  lg: "10px"
  dialog: "12px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
components:
  button:
    backgroundColor: "{colors.window}"
    textColor: "{colors.label}"
    rounded: "{rounded.control}"
    height: "26px"
    padding: "0 11px"
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.window}"
    rounded: "{rounded.control}"
    height: "26px"
    padding: "0 11px"
  sidebar-item:
    textColor: "{colors.label}"
    rounded: "{rounded.control}"
    height: "28px"
    padding: "0 8px"
  search-field:
    rounded: "7px"
    height: "28px"
    padding: "0 8px 0 27px"
  group:
    backgroundColor: "{colors.window}"
    rounded: "{rounded.lg}"
  board-card:
    backgroundColor: "{colors.window}"
    rounded: "{rounded.md}"
    padding: "9px 10px"
---

# Design System: Project Hub

## Overview

Project Hub should feel like a Mac app that happens to run in a browser tab: Finder's sidebar and list view, and System Settings' grouped inspector. It has macOS light and dark appearances; Auto follows the Mac, and Settings → Appearance can pin Light or Dark (saved in the browser as `hub.theme`). The owner opens it next to Terminal and VS Code for short check-ins, so it borrows conventions they already know rather than inventing new ones. Expression lives in precision: alignment, hairlines, macOS control proportions, and the Finder tag colours that carry project status.

## Colors

### Primary
System blue (`#007aff`) is reserved for selection, focus rings, primary buttons, sidebar icons and checked todos. Link text uses `#0066cc` so it passes 4.5:1 on white.

### Neutral
White window, `#ececee` sidebar, `#f5f5f7` for grouped backgrounds (inspector, board columns, zebra rows, command blocks). Text is `#1d1d1f`; secondary text is `#6e6e73` (4.9:1). Separators are hairlines in `rgba(60,60,67,.14)`.

### Dark appearance
Mirrors macOS dark: `#1e1e1e` window, `#2a2a2c` sidebar, `#19191a` grouped background, `#2c2c2e` groups and cards, `#4a4a4d` controls with a faint top highlight. Text is `#f5f5f7` with `#a1a1a6` secondary. Blue and tag colours switch to Apple's dark variants (`#0a84ff`, `#ff453a`, `#ff9f0a`, `#ffd60a`, `#30d158`, `#bf5af2`). Every surface reads from CSS custom properties in `styles.css`; components never hard-code a colour except white text on blue.

### Named Rules
**The Finder Tag Rule.** Status is always a Finder tag-colour dot followed by a dark text label, never coloured text or a filled pill: orange = Unsaved work, red = Not in git, yellow = Git, no remote, green = Backed up, purple = GitHub only, gray = folder of repos or a user tag. The same dot appears in the sidebar filter, list rows, board cards, todo groups and inspector advice.

**The Warning Text Rule.** Only counts of work at risk (changed, new, unpushed) use the darker orange text `#c45500`.

## Typography

The system font stack only: no downloaded fonts, by product decision. The UI runs at the macOS scale of 13px body text.

### Hierarchy
- Toolbar title: 15px / 700, with a 11.5px secondary subtitle below it.
- Inspector title: 18px / 700.
- Body and list names: 13px; names are 600.
- Secondary lines, descriptions, cells: 12px in secondary grey.
- Sidebar and form section labels: 11–13px / 600, sentence case.
- SF Mono at 11.5px only for paths, branches and shell commands. Never for decoration.

## Layout

A 236px sidebar beside a full-height window. The window has a 52px unified toolbar (title, search, Rescan), then the active view. Projects is a sticky list bar over a Finder-style list with a fixed column grid, hairline header dividers, alternating zebra rows and two-line cells (name over description, branch over changes). Board columns are 276px. Todos sit in a 760px centred column. The inspector is a 520px sheet that slides in from the right.

Below 820px the sidebar is hidden, a view picker takes its place in the toolbar, and the list keeps only Name and Status.

## Elevation & Depth

Flat by default. Depth comes from macOS-style hairline rings plus soft offset shadows: buttons get `0 .5px 1.5px rgba(0,0,0,.12)` plus a 0.5px ring; cards get `0 1px 2px rgba(0,0,0,.06)` plus a ring, lifting to `0 3px 10px` on hover; the inspector sheet casts `-8px 0 32px rgba(0,0,0,.14)`. The inspector header is the only translucent surface (blur 14px), and only because content scrolls under it.

## Shapes

Small, consistent radii: 1–2px progress bars and drop lines, 4px chips, 5px small controls, 7px search field and segmented control, 9px user-tag pills, 6px controls and sidebar rows, 8px cards and command blocks, 10px groups and board columns, 12px dialogs. Status dots and todo checkboxes are circles.

## Components

### Buttons
macOS push buttons: white, 26px tall, a 6px radius, a hairline ring and a soft shadow. The primary button is filled system blue. Icon buttons are borderless 26px squares that show a grey hover fill.

### Navigation
The sidebar holds the views (Projects, Board, Todos) with blue line icons, then Status filters (tag dots and counts), then user Tags. The selected row gets an 8% black fill. The footer shows when the last scan ran and holds the Settings button.

### Inputs / Fields
The search field is a grey filled capsule that turns white with a blue focus ring. Text fields are white with an inset hairline. Popup menus use a double-chevron, like an NSPopUpButton.

### Signature: Inspector groups
White rounded groups on `#f5f5f7`, each with a sentence-case title above it, rows separated by hairlines, the label on the left and the control or value on the right (System Settings). Clean-up advice sits inside a group: a tag dot, a bold title, one sentence and a copyable command block.

### Signature: Reminders todos
Round 17px checkboxes that fill with a blue dot when checked. Rows are separated by hairlines and the text is edited in place.

## Do's and Don'ts

### Do:
- Use standard controls the owner already knows from macOS.
- Use a status dot followed by a label, the same way everywhere.
- Use drawn SVG line icons at one stroke weight (1.6).
- Keep secondary text at `#6e6e73` or darker.

### Don't:
- Don't use big-number stat cards. Counts live in the sidebar.
- Don't use coloured left borders, tinted callout boxes or gradient text.
- Don't use emoji or Unicode glyphs as icons.
- Don't hard-code colours in components; add a token with light and dark values.
- Don't add downloaded fonts without the owner deciding to.
