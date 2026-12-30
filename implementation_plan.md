# Implementation Plan: Human + AI Agent Collaborative Noteboard

## Execution Priority & Phase Overview

This plan breaks the requirements specification into **7 sequential phases** (Phases 1–6 and Phase 8) composed of small, atomic, independently verifiable steps. Each step is scoped so a human developer or an AI coding agent harness can execute, test, and commit it cleanly.

**Priority sequence**: Build the **zero-backend core noteboard** first (**Phase 1**, using IndexedDB directly in the browser so users never need to clone or run a server), add the **PWA manifest & icons baseline** (**Phase 2**, `P2.1`), connect AI harnesses via a **zero-clone GitHub URL MCP bridge** + optional self-hosted server (**Phase 3**, starting with Local JSON / SQLite / remote HTTP), layer on human-in-the-loop workflows, Notion-style views, optional Coding Project Mode, and multi-agent scale (**Phases 4–6**), and finish with **offline PWA caching, hosting deployment, and cloud storage adapters (Google Drive & Firebase)** (**Phase 8**).

| Phase | Priority | Goal | Key Exit Milestone |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **P0 (First)** | Zero-Backend Noteboard Foundation | Static React + TS Kanban board, Markdown editor, `StorageAdapter`, and **IndexedDB** default (no server required). |
| **Phase 2** | **P0 (Second)** | PWA Manifest & Icons Baseline | Installable web app manifest and icons (`P2.1`). Remaining offline SW, deploy, and cloud storage tasks moved to **Phase 8**. |
| **Phase 3** | **P0 (Third)** | Zero-Clone MCP & GitHub Harness Installer | Agents connect via GitHub URL (`npx`) or remote MCP for Codex, Claude, VS Code, Antigravity & DeepSeek; optional `apps/server` (SQLite/JSON). Cloud adapters plug in after Phase 8. |
| **Phase 4** | **P1** | Human-in-the-Loop & Notion Depth | Table view, `Cmd+K`, Approval/Proposal diffs, version history, `@agent` mentions, presence, and webhooks. |
| **Phase 5** | **P1** | Optional Coding Project Mode | Isolated Project Folders, pinned context docs, `codeContext` chips, project-scoped MCP, and `.noteboard/` Git sync. |
| **Phase 6** | **P2** | Multi-Agent Scale & Hardening | Card claiming/leases, semantic search, OAuth 2.1, OpenAPI 3.1, E2E/a11y audits (offline PWA E2E after Phase 8), and Docker deployment. |
| **Phase 8** | **P2 (Last)** | Complete PWA, Cloud Storage & Deploy | Workbox offline caching, **GitHub Pages / Firebase Hosting** deploy, **Install App** button, **Google Drive & Firebase** adapters, and storage switching/migration. |

---

## Phase 1: Zero-Backend Core Noteboard Foundation (Priority 1)

**Objective**: Deliver a clean, working Trello + Notion hybrid noteboard running completely in the browser (**no clone/server required for end users**) with a clean `StorageAdapter` abstraction ready for cloud and local/server backends.

### Atomic Steps

- [x] **P1.1 — Bootstrap TypeScript Monorepo**
  - **Scope**: Initialize `npm` workspaces + Turborepo with `apps/web`, `apps/server`, `apps/mcp-cli`, `packages/shared`, and `packages/storage`. Add placeholder `INSTALL.md`, `AGENTS.md`, and `harness-install.json`. Configure strict `tsconfig.base.json`, ESLint, Prettier, and Vitest.
  - **Done when**: `npm build`, `npm typecheck`, and `npm test` pass across all workspace packages.

- [x] **P1.2 — Define Shared Domain Schemas (`packages/shared`)**
  - **Scope**: Author canonical Zod schemas and inferred TypeScript types for `ActorRef` (`human` | `agent`), `Workspace`, `Board` (`kind: 'general'`), `Column`, `NoteCard` (with `version`, `audience`, `handoffState`, `priority`, `tags`), and SSE event payloads.
  - **Done when**: Unit tests validate valid/invalid payloads and both `apps/web` and `apps/server` import types directly from `@noteboard/shared`.

- [x] **P1.3 — Define `StorageAdapter` & Implement Browser IndexedDB Default (`packages/storage`)**
  - **Scope**: Define the canonical `StorageAdapter` interface and contract test suite in `packages/storage`. Implement **`IndexedDbAdapter`** (via `idb` or Dexie with `BroadcastChannel` cross-tab live updates) as the zero-config default so the React app boots with seeded sample data and works 100% locally in the browser with no backend server.
  - **Done when**: `IndexedDbAdapter` passes the `StorageAdapter` contract tests and edits persist across browser reloads and sync live across open tabs. 


- [x] **P1.4 — Implement Transport-Agnostic `NoteboardService` & Optimistic Locking**
  - **Scope**: Build `NoteboardService` backed strictly by `StorageAdapter` (never direct IndexedDB or DB calls) so it is reused identically by the browser PWA, cloud adapters, `apps/mcp-cli`, and optional `apps/server`. Enforce `expectedVersion` on note updates (returning a typed conflict snapshot on stale writes) and emit internal domain events on every mutation.
  - **Done when**: Unit tests verify CRUD, column reordering, and version-conflict handling through `NoteboardService`.

- [x] **P1.5 — Scaffold React + Tailwind + shadcn/ui App Shell (`apps/web`)**
  - **Scope**: Configure Vite + React 19 + TypeScript + Tailwind CSS + shadcn/ui + Lucide icons. Set up TanStack Query (backed by `NoteboardService` / `IndexedDbAdapter`), Zustand for UI state, a collapsible sidebar listing workspaces, boards, and concise neutral filters (`All Cards`, `In Review`, `Assigned`), and a Trello-style board canvas with quiet short-label + small-badge attribution (no overt "Human + Agent" or "AI" copy in the default UI).
  - **Done when**: App boots locally from seeded IndexedDB data, looks like a clean Trello/Notion workspace, and supports light/dark theming.

- [x] **P1.6 — Build Kanban Board View with Drag-and-Drop**
  - **Scope**: Implement horizontal scrollable Trello-style columns and draggable cards/columns using `@dnd-kit/core` and `@dnd-kit/sortable`. Keep card faces clean with colored label chips, title, subtle status pill when relevant, quick inline card creation (`+ Add a card`), and a compact footer with a **short label + small badge** showing who created/owns the card (no overt AI/agent branding in default UI).
  - **Done when**: Cards drag smoothly within/across columns, persist order via `NoteboardService` with optimistic UI updates, and feel like Trello.

- [x] **P1.6b — Editable Boards, Columns, Colors & Floating Cards (PiP)**
  - **Scope**: Allow inline renaming of all board names and column titles, add **`+ Add column`** button on the board canvas, persist optional `color` on both `Column` and `NoteCard` schemas/storage, show a subtle **color picker icon on hover** for every column and card (with reset to default), and add a **Float card** action on items that opens a Picture-in-Picture window outside the browser (`documentPictureInPicture` with popup fallback) with live title and note body editing.
  - **Done when**: Board names, column names, new columns, and column/item colors persist in IndexedDB across reloads, hover color icons work cleanly, and floated cards stay editable outside the main window.

- [x] **P1.7 — Build Rich Markdown Note Editor Modal & Full-Page View**
  - **Scope**: Integrate TipTap (or BlockNote) with lossless Markdown serialization, syntax-highlighted code blocks, checklists, callouts, and `[[Note]]` backlink parsing. Add a right-hand metadata panel (column, assignee, audience, handoff state, priority, tags) and sanitize rendered Markdown/HTML against XSS.
  - **Done when**: Opening any card edits Markdown cleanly, round-trips without corrupting formatting, saves with `expectedVersion`, and shows a clean conflict banner if modified externally.

---

## Phase 2: PWA Manifest & Icons Baseline (Priority 2)

**Objective**: Establish the Web App Manifest and PWA icon assets in `apps/web` as the baseline for installability. Service worker caching, hosting deployment, responsive install UX, and cloud storage adapters (`P2.2`–`P2.8`) are deferred to **Phase 8**.

### Atomic Steps

- [x] **P2.1 — Add Web App Manifest & PWA Icons**
  - **Scope**: Install and configure `vite-plugin-pwa` (Workbox). Generate `manifest.webmanifest` (`display: "standalone"`, `start_url: "/"`, `theme_color`, `background_color`), favicon, Apple touch icon, and `192x192` / `512x512` (including `maskable`) PNG icons.
  - **Done when**: Browser DevTools Application panel reports a valid installable manifest with zero icon/meta warnings.

---

## Phase 3: MCP Server & Agent Harness Connection (Priority 3)

**Objective**: Connect any AI agent harness (Claude Code, Gemini CLI, Cursor, Windsurf, or custom agent runtimes) to the noteboard via MCP so agents and humans can actively exchange notes in real time.

### Atomic Steps

- [ ] **P3.1 — Implement Agent Registry, Scoped Tokens & Audit Logging**
  - **Scope**: Add `agents`, `agent_tokens` (SHA-256 hashed), and `audit_logs` tables in `apps/server`. Add Bearer token auth middleware enforcing workspace/board scopes (`boards:read`, `notes:read`, `notes:write`, `notes:propose`, `cards:move`, `comments:write`), per-agent rate limits, and a global/per-agent `paused` kill-switch flag.
  - **Done when**: Unauthenticated or under-scoped requests fail with `401`/`403`, rate limits return `429`, and every mutation writes an `audit_logs` row with `actorType`, `modelName`, and `channel`.

- [ ] **P3.2 — Mount Streamable HTTP / SSE MCP Server (`/mcp`)**
  - **Scope**: Integrate `@modelcontextprotocol/sdk` into `apps/server` at `/mcp` using Streamable HTTP transport authenticated with the scoped Bearer token middleware. Wire MCP handlers directly into `NoteboardService` from `P1.4`.
  - **Done when**: An MCP Inspector or SDK client connects to `/mcp`, completes capability negotiation, and lists registered resources and tools.

- [ ] **P3.3 — Implement Core MCP Resources**
  - **Scope**: Register read-only MCP resources: `noteboard://workspaces`, `noteboard://boards/{boardId}`, `noteboard://notes/{noteId}` (Markdown + frontmatter + `version`), and `noteboard://inbox/agent/{agentId}`. Wrap untrusted external content with clear metadata boundaries for prompt-injection hygiene.
  - **Done when**: MCP client can read board summaries, full note Markdown, and its own assigned inbox via resource URIs.

- [ ] **P3.4 — Implement Core MCP Tools**
  - **Scope**: Register and Zod-validate `list_boards`, `search_notes`, `get_note`, `create_note`, `update_note` (with `expectedVersion` optimistic locking), `append_agent_block`, `move_card`, and `add_comment`. Ensure all tool mutations broadcast SSE events to connected PWA clients.
  - **Done when**: Calling `create_note`, `append_agent_block`, or `move_card` over MCP immediately reflects in the React PWA with the agent's badge and model label.

- [ ] **P3.5 — Build Zero-Clone `stdio` MCP Bridge & Optional Local Server (`apps/mcp-cli`, `apps/server`)**
  - **Scope**: Package `apps/mcp-cli` (`noteboard-mcp`) so any harness can run it directly **without cloning the repo** via `npx -y github:<org>/<repo>` (or npm). Connect it directly to **Local JSON** (atomic temp-file-then-rename), **SQLite**, or a remote HTTP `/mcp` URL; wire **Google Drive** and **Firebase** backends once `P2.6`–`P2.7` land in Phase 8. Keep `apps/server` strictly optional for self-hosted multi-user REST/SSE/HTTP-MCP deployments.
  - **Done when**: `npx -y github:<org>/<repo>` starts cleanly over `stdio` without a manual `git clone` and passes MCP Inspector tool/resource calls against configured storage.

- [ ] **P3.6 — Build Agent Control Panel UI (`apps/web`)**
  - **Scope**: Add a Settings → Agents screen to create/edit agent profiles, generate/revoke scoped API tokens (displayed once on creation), view recent MCP tool call logs, toggle **Pause All Agents**, copy ready-to-paste MCP client configs (HTTP & `stdio`), and copy a one-click **GitHub URL Install Prompt** tailored for **Codex**, **Claude**, **VS Code**, **Antigravity**, and **DeepSeek**.
  - **Done when**: A human can register a new agent in the PWA, copy its MCP config or GitHub install prompt, and revoke/pause it with immediate effect.

- [ ] **P3.7 — Harness Integration & Automated MCP Contract Tests**
  - **Scope**: Write automated MCP protocol integration tests (Vitest + MCP client SDK) covering every tool, scope denial, and `409 Conflict` retry flow. Perform a live end-to-end test with your target agent harness: human creates a card (`For Agent`) in the PWA → harness reads it via MCP, appends a structured note, and moves the card to `Needs Human Review` → human sees the live update in the PWA.
  - **Done when**: All MCP contract tests pass and the live Human ↔ Harness round-trip completes end-to-end.

- [ ] **P3.8 — Build One-Prompt GitHub URL Harness Installer (`INSTALL.md`, `AGENTS.md`, `apps/mcp-cli`)**
  - **Scope**: Author deterministic, agent-readable `INSTALL.md`, `AGENTS.md`, and `harness-install.json`. Implement `noteboard-mcp install --harness <target> [--storage <backend>] [--scope user|project] [--dry-run]` supporting **OpenAI Codex** (`codex mcp add` / `config.toml`), **Claude Code / Desktop** (`claude mcp add` / JSON), **VS Code** (`.vscode/mcp.json`), **Antigravity**, **DeepSeek** (MCP JSON / OpenAPI tool schema), and generic MCP clients (Cursor, Windsurf, Gemini CLI). Initially support Local JSON, SQLite, and remote HTTP `/mcp` storage flags, adding Google Drive and Firebase options after Phase 8 (`P2.6`–`P2.7`). Enforce backup-before-write, idempotent merging, dry-run diff output, zero secret leakage, and post-install connection verification.
  - **Done when**: Pasting the GitHub URL into a supported harness with *"install this"* cleanly configures the MCP server and default storage, preserves unrelated MCP servers, backs up the prior config, and passes the verification probe.

---

## Phase 4: Human-in-the-Loop, Notion-Style Views & Collaboration

**Objective**: Add Notion-style database views, structured human/agent blocks, human approval diffs, version history, and reactive agent triggers.

### Atomic Steps

- [ ] **P4.1 — Add Table/Database View & Activity Feed**
  - **Scope**: Add view-switcher tabs (`Kanban` | `Table` | `Activity`) to each board. Build a sortable, filterable Table view (Status, Author, Assignee, Audience, Priority, Tags, Approval State, Updated) and a filterable Activity/Audit Feed.
  - **Done when**: Switching views reflects identical live data and edits in Table view sync immediately with Kanban view.

- [ ] **P4.2 — Build Command Palette (`Cmd/Ctrl + K`) & Agent Handoff Inbox**
  - **Scope**: Implement global quick-search across boards, notes, tags, and actors, plus quick actions (new note, switch board/view). Build the dedicated **Agent Handoff Inbox** grouping `Needs Human Review` notes, pending proposals, and `Blocked` cards.
  - **Done when**: `Cmd/Ctrl + K` finds notes in `< 100ms` and the Inbox surfaces all pending human actions across boards.

- [ ] **P4.3 — Add Structured Instruction & Agent Output Editor Blocks**
  - **Scope**: Create custom TipTap/BlockNote block nodes (serialized cleanly to fenced/annotated Markdown) for **Instruction / Brief Blocks** (Human → Agent) and **Agent Output Blocks** (Agent → Human, with model badge, timestamp, and **Accept into Note** / **Request Revision** / **Dismiss** buttons).
  - **Done when**: `append_agent_block` via MCP renders as an interactive Agent Output card in the editor and clicking Accept cleanly merges it into the note body.

- [ ] **P4.4 — Implement Approval Mode & Side-by-Side Diff Proposals**
  - **Scope**: Add `agent_proposals` table and board/token `requireAgentApproval` toggle. Intercept agent writes/moves when approval is required, storing them as `pending` proposals. Build a side-by-side Markdown diff review UI with **Approve**, **Edit & Approve**, and **Reject with Feedback**.
  - **Done when**: A Propose-Only agent cannot directly mutate canonical note content; approving applies the change atomically and rejecting records feedback visible to the agent.

- [ ] **P4.5 — Add Immutable Version History & One-Click Rollback**
  - **Scope**: Save revision snapshots (`note_revisions`) on every human or agent save. Build a History drawer in the note editor showing author/model per revision, diff against current version, and one-click restore.
  - **Done when**: Any previous human or agent revision can be inspected and restored without losing audit history.

- [ ] **P4.6 — Add Threaded Comments, `@Mentions`, Live Presence & Webhooks**
  - **Scope**: Build threaded card comments with `@human` / `@agent` autocomplete. Add `set_agent_presence` MCP tool + live UI presence pills (*"`@researcher` is writing..."*). Add outbound HMAC-SHA256 signed webhooks for `card.assigned_to_agent`, `comment.agent_mentioned`, and `proposal.approved` / `rejected`.
  - **Done when**: Mentioning `@agent` in a comment dispatches a signed webhook payload, and calling `set_agent_presence` displays a live indicator on the card.

---

## Phase 5: Optional Coding Project Mode (Non-Invasive Extension)

**Objective**: Enable project-specific folders, context docs, code links, project-scoped MCP, and optional `.noteboard/` Git sync—with zero impact on general noteboards.

### Atomic Steps

- [ ] **P5.1 — Add Optional `ProjectSpace` & `CardCodeContext` Schemas**
  - **Scope**: Extend `packages/shared` and DB migrations with `project_spaces` table, nullable `Board.projectSpaceId` + `Board.kind` (default `'general'`), and nullable `NoteCard.codeContext` JSON column.
  - **Done when**: All existing general noteboard tests pass unchanged with zero required coding fields.

- [ ] **P5.2 — Build Sidebar Project Folders & Pinned Context Docs**
  - **Scope**: Add collapsible **Project Spaces** in the sidebar. Inside each project folder, show **Pinned Project Context Docs** (e.g., `Architecture`, `Conventions`, `Tech Stack`) alongside project-scoped boards (`Backlog`, `Ready for Agent`, `Agent Coding`, `PR / Human Review`, `Done`).
  - **Done when**: Creating a Coding Project Space creates its folder, starter context docs, and board without altering any general boards.

- [ ] **P5.3 — Add Conditional Coding UI Components**
  - **Scope**: Render coding UI elements *only* when `board.kind === 'coding_project'`: repo-relative file/line chips, Git branch & PR badges, verification command + pass/fail status pill, diff preview blocks, and a "Copy MCP Context URI" button.
  - **Done when**: Coding cards display file/branch/test metadata cleanly while general boards show none of these controls.

- [ ] **P5.4 — Add Project-Scoped MCP Isolation & Coding Prompt**
  - **Scope**: Support `--project <slug>` in `apps/mcp-cli` and `X-Project-Slug` header in `/mcp` to restrict all MCP resources/tools to a single `ProjectSpace`. Add `noteboard://projects/{projectSlug}/context` resource and `start_coding_task` MCP prompt.
  - **Done when**: A project-scoped coding harness can read only its project's context docs and boards, and receives `403`/empty results for unrelated boards.

- [ ] **P5.5 — Implement Optional `.noteboard/` Git-Repo Sync (`apps/mcp-cli`)**
  - **Scope**: Add `noteboard sync` command to `apps/mcp-cli` for opt-in two-way sync between a `ProjectSpace` and a repo's `.noteboard/` folder (`project.yaml`, `context/*.md`, `boards/*/cards/*.md` with YAML frontmatter). Enforce strict path allowlisting so only `.md`/`.yaml` files inside `.noteboard/` can be read/written.
  - **Done when**: Editing a card in the PWA updates its `.noteboard/` Markdown file, and committing/editing the file locally syncs back to the board with optimistic version checks.

---

## Phase 6: Multi-Agent Orchestration, Search & Production Hardening

**Objective**: Support concurrent multi-agent teams, fast semantic/full-text search, enterprise auth, and production deployment.

### Atomic Steps

- [ ] **P6.1 — Implement Multi-Agent Card Claiming & Server MCP Prompts**
  - **Scope**: Add `claim_card` and `release_card` MCP tools with TTL leases (auto-expiring locks) and UI badges showing which agent holds a card. Register server-side MCP prompts (`triage_agent_inbox`, `write_human_handoff`, `summarize_board_status`).
  - **Done when**: Two concurrent agents attempting to claim the same card result in one success and one deterministic conflict response.

- [ ] **P6.2 — Add Full-Text & Optional Semantic Search**
  - **Scope**: Add PostgreSQL `tsvector` full-text indexing (with SQLite FTS5 fallback for local mode) and optional `pgvector` embeddings for semantic note retrieval via `search_notes`.
  - **Done when**: `search_notes` returns ranked relevant cards across titles, Markdown bodies, and tags in `< 150ms`.

- [ ] **P6.3 — Add OAuth 2.1, OpenAPI 3.1 Spec & Large-Board Virtualization**
  - **Scope**: Add OAuth 2.1 authorization flow for remote cloud MCP clients, auto-generate OpenAPI 3.1 JSON spec from Zod schemas at `/api/v1/openapi.json` for non-MCP LLM tool calling, and virtualize Kanban column lists for smooth rendering at 200+ cards.
  - **Done when**: OpenAPI spec validates cleanly, remote OAuth MCP clients authenticate, and a 250-card board renders in `< 100ms`.

- [ ] **P6.4 — Complete E2E, Accessibility, Security & Deployment Packaging**
  - **Scope**: Add Playwright E2E suite (Kanban DnD, MCP handoff, proposal approval; add offline PWA sync coverage once Phase 8 `P2.2`–`P2.5` are complete), verify WCAG 2.1 AA keyboard navigation & non-color actor badges, run XSS/sanitization security tests, and provide `Dockerfile` + `docker-compose.yml` for one-command self-hosting.
  - **Done when**: CI pipeline passes unit, MCP contract, and Playwright E2E suites, and the full stack boots cleanly via `docker compose up`.



## Phase 8: Complete PWA Conversion, Hosting & Cloud Storage (Priority 2 Continuation)

**Objective**: Complete offline-first Service Worker caching, deploy the static PWA to GitHub Pages / Firebase Hosting with an in-app **Install App** experience, add **Google Drive** and **Firebase** storage adapters, and expose storage switching and backup/migration in Settings.

### Atomic Steps

- [ ] **P2.2 — Configure Service Worker Caching & Update Flow**
  - **Scope**: Configure Workbox precaching for static app-shell bundles and `NetworkFirst` (with cache fallback) for `/api/v1/boards` and `/api/v1/notes` GET requests. Exclude `/api/v1/events` (SSE) and `/mcp` from SW caching. Add a non-intrusive "New version available — Reload" toast when a new SW activates.
  - **Done when**: Reloading the installed app with network disabled renders the full app shell and previously loaded boards cleanly.

- [ ] **P2.3 — Deploy Static PWA to GitHub Pages & Firebase Hosting**
  - **Scope**: Add base-path-safe Vite config, `.github/workflows/deploy-pages.yml` for **GitHub Pages**, and `firebase.json` + `.firebaserc` template for **Firebase Hosting**. Document one-command deploy and configure SPA fallback routing so deep links and PWA install work reliably on both hosts.
  - **Done when**: Hosted URL serves the full React app cleanly with HTTPS, valid service worker, and zero 404s on refresh.

- [ ] **P2.4 — Polish Mobile/Desktop PWA Responsive UX & In-App Install Button**
  - **Scope**: Add `@dnd-kit` `TouchSensor` (with press delay to avoid scroll hijacking), responsive single-column swipe/snap mode on narrow viewports, slide-over sidebar drawer, safe-area CSS insets, subtle Offline/Reconnecting status banner, and a prominent in-app **Install App** button (`beforeinstallprompt` + iOS "Add to Home Screen" hint) so users can install directly from the hosted web app without cloning anything.
  - **Done when**: Clicking **Install App** installs the PWA to desktop/mobile, and board navigation, drag-and-drop, and Markdown editing work smoothly in standalone mode.

- [ ] **P2.5 — Run PWA & Installability Verification**
  - **Scope**: Run Lighthouse PWA audit and test installation on desktop Chrome/Edge and mobile browser (HTTPS or `localhost`).
  - **Done when**: App installs cleanly to OS desktop/home screen, launches in standalone mode, and passes offline boot verification.

- [ ] **P2.6 — Implement Google Drive Cloud Storage Adapter (`packages/storage`)**
  - **Scope**: Implement `GoogleDriveAdapter` using OAuth 2.0 least-privilege scopes (`drive.file` / `appDataFolder`). Store workspace/board/note JSON + Markdown files in a dedicated Noteboard folder, support `expectedVersion` conflict detection via Drive revision/metadata checks, and subscribe to changes via Drive Changes API / adaptive polling.
  - **Done when**: User can sign in with Google, create/edit/move cards synced to their Drive across two browser sessions, and disconnect cleanly without leaving tokens in repo files.

- [ ] **P2.7 — Implement Firebase Cloud Storage Adapter (`packages/storage`)**
  - **Scope**: Implement `FirebaseAdapter` backed by Cloud Firestore (structured collections for workspaces, boards, columns, notes, revisions, comments, proposals), Firebase Auth, and real-time `onSnapshot` subscriptions. Ship starter `firestore.rules` enforcing per-user/workspace access control.
  - **Done when**: Two authenticated clients see real-time edits/card moves via Firestore, and unauthorized reads/writes are blocked by security rules.

- [ ] **P2.8 — Build Storage Settings UI, Provider Switching & Export/Import Migration**
  - **Scope**: Add Settings → Storage screen letting users pick and configure **Browser/IndexedDB**, **Local JSON**, **SQLite**, **Google Drive**, or **Firebase**, test connections, inspect active adapter capabilities, and export/import portable `.noteboard-bundle.json` backups (with optional non-destructive migration when switching providers). Once `P2.6`–`P2.7` are complete, enable Google Drive and Firebase as `--storage` options in `apps/mcp-cli` (`P3.5` / `P3.8`).
  - **Done when**: A board created in IndexedDB exports and imports cleanly into SQLite, Local JSON, Google Drive, or Firebase with all metadata and Markdown intact.

## Extra:
- [ ] **E1 — Add Live Cross-Tab Sync & Optional Backend Event Bus**
  - **Scope**: Wire `StorageAdapter.subscribe` events into TanStack Query cache patching so mutations update open tabs immediately via the existing `BroadcastChannel` in `IndexedDbAdapter` (`P1.3`)—and automatically via SSE (`apps/server` / Phase 3) or Firestore `onSnapshot` / Drive polling once Phase 8 adapters (`P2.6`–`P2.7`) are active.
  - **Done when**: Creating, editing, or moving a card in one tab updates a second open tab within `< 300ms` without refreshing.