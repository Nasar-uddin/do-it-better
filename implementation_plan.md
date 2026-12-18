# Implementation Plan: Human + AI Agent Collaborative Noteboard

## Execution Priority & Phase Overview

This plan breaks the requirements specification into **6 sequential phases** composed of small, atomic, independently verifiable steps. Each step is scoped so a human developer or an AI coding agent harness can execute, test, and commit it cleanly.

**Priority sequence**: Build the core noteboard first (**Phase 1**), convert it into an installable offline-capable PWA (**Phase 2**), connect it to your agent harness via MCP (**Phase 3**), and then layer on human-in-the-loop workflows, Notion-style views, optional Coding Project Mode, and multi-agent scale (**Phases 4–6**).

| Phase | Priority | Goal | Key Exit Milestone |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **P0 (First)** | Core Noteboard Foundation | Working React + TS Kanban board, Markdown note editor, REST API, DB, and live SSE updates. |
| **Phase 2** | **P0 (Second)** | PWA & Offline-First Shell | Installable desktop/mobile PWA with service worker caching, offline read/draft queue, and mobile touch UX. |
| **Phase 3** | **P0 (Third)** | MCP Server & Harness Integration | Agent harness connected via HTTP/stdio MCP reading, creating, editing, and moving cards live in the PWA. |
| **Phase 4** | **P1** | Human-in-the-Loop & Notion Depth | Table view, `Cmd+K`, Approval/Proposal diffs, version history, `@agent` mentions, presence, and webhooks. |
| **Phase 5** | **P1** | Optional Coding Project Mode | Isolated Project Folders, pinned context docs, `codeContext` chips, project-scoped MCP, and `.noteboard/` Git sync. |
| **Phase 6** | **P2** | Multi-Agent Scale & Hardening | Card claiming/leases, semantic search, OAuth 2.1, OpenAPI 3.1, E2E/a11y audits, and Docker deployment. |

---

## Phase 1: Core Noteboard Foundation (Priority 1)

**Objective**: Deliver a clean, working Trello + Notion hybrid noteboard with dual Human/Agent data primitives and real-time UI updates.

### Atomic Steps

- [ ] **P1.1 — Bootstrap TypeScript Monorepo**
  - **Scope**: Initialize `pnpm` workspaces + Turborepo with `apps/web`, `apps/server`, `apps/mcp-cli`, and `packages/shared`. Configure strict `tsconfig.base.json`, ESLint, Prettier, and Vitest.
  - **Done when**: `pnpm build`, `pnpm typecheck`, and `pnpm test` pass across all workspace packages.

- [ ] **P1.2 — Define Shared Domain Schemas (`packages/shared`)**
  - **Scope**: Author canonical Zod schemas and inferred TypeScript types for `ActorRef` (`human` | `agent`), `Workspace`, `Board` (`kind: 'general'`), `Column`, `NoteCard` (with `version`, `audience`, `handoffState`, `priority`, `tags`), and SSE event payloads.
  - **Done when**: Unit tests validate valid/invalid payloads and both `apps/web` and `apps/server` import types directly from `@noteboard/shared`.

- [ ] **P1.3 — Set Up Backend Server & Database (`apps/server`)**
  - **Scope**: Initialize Fastify (or Hono) TypeScript server and Drizzle ORM with SQLite for local-first MVP (using Postgres-compatible schema conventions). Create migrations and a seed script with one default workspace, one board (`Backlog`, `Assigned to Agent`, `Needs Human Review`, `Done`), and sample Human + Agent cards.
  - **Done when**: Running `pnpm db:migrate && pnpm db:seed` populates the database and `GET /health` returns `200 OK`.

- [ ] **P1.4 — Implement Core Domain Service, REST CRUD & Optimistic Locking**
  - **Scope**: Build a transport-agnostic `NoteboardService` (reused later by MCP) and REST routes (`/api/v1/workspaces`, `/boards`, `/columns`, `/notes`). Enforce `expectedVersion` on note updates, returning `409 Conflict` with the latest note snapshot on stale writes. Emit internal domain events on every mutation.
  - **Done when**: Integration tests verify CRUD, column reordering, and `409 Conflict` behavior on concurrent updates.

- [ ] **P1.5 — Scaffold React + Tailwind + shadcn/ui App Shell (`apps/web`)**
  - **Scope**: Configure Vite + React 19 + TypeScript + Tailwind CSS + shadcn/ui + Lucide icons. Set up TanStack Query for server state, Zustand for UI state, and a collapsible sidebar listing workspaces, boards, and basic filters (`Awaiting Human Review`, `Assigned to Agents`).
  - **Done when**: App boots locally, loads seeded workspaces/boards from `apps/server`, and supports light/dark theming.

- [ ] **P1.6 — Build Kanban Board View with Drag-and-Drop**
  - **Scope**: Implement horizontal scrollable columns and draggable cards/columns using `@dnd-kit/core` and `@dnd-kit/sortable`. Render Human vs. Agent author badges (icon + label + optional model name), `audience` (`For Human` / `For Agent` / `Shared`), `handoffState` pill, tags, and quick card creation.
  - **Done when**: Cards drag smoothly within/across columns, persist order via API with optimistic UI updates, and display clear Human vs. Agent attribution.

- [ ] **P1.7 — Build Rich Markdown Note Editor Modal & Full-Page View**
  - **Scope**: Integrate TipTap (or BlockNote) with lossless Markdown serialization, syntax-highlighted code blocks, checklists, callouts, and `[[Note]]` backlink parsing. Add a right-hand metadata panel (column, assignee, audience, handoff state, priority, tags) and sanitize rendered Markdown/HTML against XSS.
  - **Done when**: Opening any card edits Markdown cleanly, round-trips without corrupting formatting, saves with `expectedVersion`, and shows a clean conflict banner if modified externally.

- [ ] **P1.8 — Add Real-Time SSE Sync to Board & Editor**
  - **Scope**: Expose `GET /api/v1/events` (Server-Sent Events) in `apps/server` streaming board/card mutations. Subscribe in `apps/web` to invalidate or patch TanStack Query caches automatically.
  - **Done when**: Creating, editing, or moving a card via `curl`/API updates an open browser tab within `< 300ms` without refreshing.

---

## Phase 2: PWA Conversion & Offline-First Experience (Priority 2)

**Objective**: Turn `apps/web` into an installable, resilient Progressive Web App usable on desktop and mobile—even with intermittent connectivity.

### Atomic Steps

- [ ] **P2.1 — Add Web App Manifest & PWA Icons**
  - **Scope**: Install and configure `vite-plugin-pwa` (Workbox). Generate `manifest.webmanifest` (`display: "standalone"`, `start_url: "/"`, `theme_color`, `background_color`), favicon, Apple touch icon, and `192x192` / `512x512` (including `maskable`) PNG icons.
  - **Done when**: Browser DevTools Application panel reports a valid installable manifest with zero icon/meta warnings.

- [ ] **P2.2 — Configure Service Worker Caching & Update Flow**
  - **Scope**: Configure Workbox precaching for static app-shell bundles and `NetworkFirst` (with cache fallback) for `/api/v1/boards` and `/api/v1/notes` GET requests. Exclude `/api/v1/events` (SSE) and `/mcp` from SW caching. Add a non-intrusive "New version available — Reload" toast when a new SW activates.
  - **Done when**: Reloading the installed app with network disabled renders the full app shell and previously loaded boards cleanly.

- [ ] **P2.3 — Implement IndexedDB Cache & Offline Mutation Queue**
  - **Scope**: Persist TanStack Query board/note snapshots to IndexedDB (via `idb-keyval` or Dexie). Queue offline human actions (`create_note`, `update_note`, `move_card`) locally with a "Pending Sync" badge, and replay them in order on `online` reconnect—surfacing a merge/conflict modal if an agent edited the same note (`409`) while the human was offline.
  - **Done when**: Creating/editing a note offline persists across app restarts and syncs cleanly to `apps/server` upon reconnection.

- [ ] **P2.4 — Polish Mobile/Desktop PWA Responsive UX**
  - **Scope**: Add `@dnd-kit` `TouchSensor` (with press delay to avoid scroll hijacking), responsive single-column swipe/snap mode on narrow viewports, slide-over sidebar drawer, safe-area CSS insets, subtle Offline/Reconnecting status banner, and an in-app "Install App" button (`beforeinstallprompt`).
  - **Done when**: Board navigation, card creation, drag-and-drop, and Markdown editing work smoothly on mobile viewport sizes and standalone installed windows.

- [ ] **P2.5 — Run PWA & Installability Verification**
  - **Scope**: Run Lighthouse PWA audit and test installation on desktop Chrome/Edge and mobile browser (HTTPS or `localhost`).
  - **Done when**: App installs cleanly to OS desktop/home screen, launches in standalone mode, and passes offline boot verification.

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

- [ ] **P3.5 — Build Local `stdio` MCP CLI Bridge (`apps/mcp-cli`)**
  - **Scope**: Build a lightweight Node/TS CLI binary (`noteboard-mcp`) that speaks `stdio` MCP locally and proxies tool/resource calls to the configured `NOTEBOARD_URL` and `NOTEBOARD_API_KEY`.
  - **Done when**: `npx noteboard-mcp` starts cleanly over `stdio` and passes MCP Inspector tool/resource calls against a running `apps/server`.

- [ ] **P3.6 — Build Agent Control Panel UI (`apps/web`)**
  - **Scope**: Add a Settings → Agents screen to create/edit agent profiles, generate/revoke scoped API tokens (displayed once on creation), view recent MCP tool call logs, toggle **Pause All Agents**, and one-click copy ready-to-paste MCP client JSON configs (both HTTP and `stdio` bridge formats).
  - **Done when**: A human can register a new agent in the PWA, copy its MCP config snippet, and revoke/pause it with immediate effect.

- [ ] **P3.7 — Harness Integration & Automated MCP Contract Tests**
  - **Scope**: Write automated MCP protocol integration tests (Vitest + MCP client SDK) covering every tool, scope denial, and `409 Conflict` retry flow. Perform a live end-to-end test with your target agent harness: human creates a card (`For Agent`) in the PWA → harness reads it via MCP, appends a structured note, and moves the card to `Needs Human Review` → human sees the live update in the PWA.
  - **Done when**: All MCP contract tests pass and the live Human ↔ Harness round-trip completes end-to-end.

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
  - **Scope**: Add Playwright E2E suite (Kanban DnD, offline PWA sync, MCP handoff, proposal approval), verify WCAG 2.1 AA keyboard navigation & non-color actor badges, run XSS/sanitization security tests, and provide `Dockerfile` + `docker-compose.yml` for one-command self-hosting.
  - **Done when**: CI pipeline passes unit, MCP contract, and Playwright E2E suites, and the full stack boots cleanly via `docker compose up`.
