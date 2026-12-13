# YATT — Yet Another Time Tracker

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app/)
[![Vue 3](https://img.shields.io/badge/Vue-3-4FC08D?logo=vue.js&logoColor=white)](https://vuejs.org/)
[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org/)

**YATT** is a fast, local-first desktop time tracker built with **Tauri v2**, **Rust**, **SQLite (Diesel)**, and **Vue 3**. It combines daily time tracking, a Kanban todo board, recurring meeting alerts, Pomodoro & break reminders, and bidirectional **GitLab** and **Jira** integrations — all stored locally on your machine.

---

## Features

- **Time Tracking & Timeline**
  - Start, pause, resume, split, and edit time entries with optional second-level precision.
  - Automatic idle & standby detection (book away time as a pause or retroactively adjust entries).
  - Overtime balance & daily target adjustments (vacation, sick days, holidays, custom hours).
  - Global keyboard shortcuts: `Ctrl+P` (pause/resume), `Ctrl+E` (stop timer), `Ctrl+K` (quick search & start), `Ctrl+A` (quick create).
- **Kanban Todo Board & Estimates**
  - Customizable status lanes, checklists, tags, due dates, priorities, and time estimates.
  - Estimation accuracy analytics to compare estimated vs. actual time per project and task size.
- **GitLab & Jira Integration**
  - Sync issues and merge requests from GitLab or tickets from Jira directly onto your board.
  - Bidirectional status, due date, priority, estimate, comment, and worklog sync.
  - API tokens are stored securely in the OS credential store (Windows Credential Manager).
- **Meetings, Pomodoro & Focus**
  - Recurring meeting scheduler with pre-meeting indicator, start/overtime popups, and one-click return to the previous activity.
  - Built-in Pomodoro mode (including paid-break option) and gentle break reminders.
- **Reporting & Exports**
  - Filterable reporting table with custom fields, EU/US number formatting, double-click cell copy, Excel-ready row copy, and CSV export.
- **Desktop Native**
  - System tray controls, minimize/close-to-tray, automatic wake-from-tray on important dialogs, Windows autostart (optional minimized launch), single-instance protection, and built-in auto-updates.

---

## Installation

Download the latest Windows installer (`.exe` / `.msi`) from the [GitHub Releases](https://github.com/Diazed/yatt/releases/latest) page.

> **Note:** YATT is currently unsigned with a commercial Windows Code-Signing certificate. On first launch, Windows SmartScreen may show a warning — click **More info → Run anyway** to proceed. Subsequent updates are cryptographically verified via Tauri's built-in updater.

---

## Development

### Prerequisites

- [Node.js](https://nodejs.org/) (v20+)
- [Rust](https://www.rust-lang.org/tools/install) (stable)
- Windows Build Tools (Visual Studio C++ workload) & WebView2

### Setup & Run

```bash
npm install
npm run tauri dev
```

### Quality Checks & Tests

```bash
# TypeScript, ESLint (strict boundaries & SonarJS), Knip, and Cargo check
npm run check

# Rust unit & migration tests
npm run test:rust

# Playwright E2E tests (runs against built-in dev mock)
npm run test:e2e
```

---

## Tech Stack

- **Backend:** Rust, Tauri v2, Diesel ORM + embedded SQLite (`libsqlite3-sys` bundled), `reqwest`, `keyring`
- **Frontend:** Vue 3, TypeScript, Tailwind CSS v4, Reka UI, TanStack Table, Chart.js, `fp-ts`
- **Quality:** ESLint (`eslint-plugin-boundaries`, `eslint-plugin-sonarjs`), Knip, Clippy, Playwright

---

## License

This project is licensed under the **GNU General Public License v3.0** — see the [LICENSE](LICENSE) file for details.
