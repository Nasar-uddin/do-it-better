# Requirements — Do It Better Noteboard

## 1. Overview

**Do It Better** is a Trello/Notion-style noteboard web application built with React and TypeScript. It is designed for collaboration between **human users** and **AI agents**. Notes can be authored by humans for agents, and by agents for humans. The board connects to any LLM via MCP (Model Context Protocol) or a generic agent gateway, allowing an AI agent to read, write, update, and organize notes on behalf of (or alongside) a human user.

## 2. Goals

- Human-readable, agent-friendly note board with Kanban-style columns and free-form pages.
- Bi-directional human ↔ agent note authoring.
- MCP-first agent connectivity (stdio + SSE/HTTP), with a fallback REST/WebSocket agent gateway.
- Real-time sync so humans and agents see each other's changes instantly.
- Offline-first local storage with sync when reconnected.
- Type-safe React + TypeScript codebase, testable and extensible.

## 3. Non-Goals (v1)

- Multi-user real-time collaboration (single human + single agent per board).
- Complex permissions/roles beyond human vs agent.
- Native mobile apps (responsive web only).
- File attachments beyond inline text/markdown.

## 4. User Roles

| Role | Capabilities |
|------|--------------|
| Human | Create/read/update/delete notes and columns; drag notes between columns; configure agent connection; read agent-authored notes; approve/reject agent actions. |
| AI Agent | Read board state; create/update/delete notes; move notes between columns; summarize board; propose actions awaiting human approval. |

## 5. Functional Requirements

### 5.1 Board & Notes

- **FR-01**: A board consists of one or more columns (lists), each containing notes (cards).
- **FR-02**: A note has: id, title, content (markdown), author (human/agent), columnId, position, createdAt, updatedAt, tags[], status (draft/published/archived), and optional `agentAction` metadata.
- **FR-03**: Humans can create, edit, archive, and delete notes via a card composer.
- **FR-04**: Notes support markdown content with a live preview toggle.
- **FR-05**: Notes can be dragged between columns and reordered within a column.
- **FR-06**: Columns can be renamed, reordered, added, and removed.
- **FR-07**: Board state persists to IndexedDB/localStorage and hydrates on load.

### 5.2 Human ↔ Agent Authoring

- **FR-08**: Every note records its `author` as `human` or `agent`.
- **FR-09**: Agent-authored notes are visually distinct (badge/icon) and show the model name.
- **FR-10**: Humans can request the agent to write a note (e.g., "summarize this column" or "draft a plan").
- **FR-11**: Agents can write notes for humans (e.g., task breakdowns, reminders, research summaries).
- **FR-12**: Notes can carry an `agentAction` flag requiring human approval before the agent acts on them.

### 5.3 Agent Connectivity (MCP)

- **FR-13**: The app exposes an MCP server (stdio transport) that the user's LLM client can connect to.
- **FR-14**: MCP tools include: `read_board`, `read_note`, `create_note`, `update_note`, `delete_note`, `move_note`, `create_column`, `search_notes`, `summarize_board`.
- **FR-15**: An HTTP/SSE MCP endpoint is available for remote agents.
- **FR-16**: A fallback REST/WebSocket agent gateway mirrors MCP tools for models without native MCP support.
- **FR-17**: Connection settings (MCP command, args, env, endpoint URL, API key) are configurable in-app.
- **FR-18**: Connection status (connected/disconnected/error) is displayed in the UI.

### 5.4 Real-Time Sync

- **FR-19**: Changes made by the agent are reflected in the human UI without page reload.
- **FR-20**: Changes made by the human are pushed to the agent context via MCP notifications or polling fallback.
- **FR-21**: Optimistic UI updates for local human actions; rollback on sync failure.

### 5.5 UI/UX

- **FR-22**: Responsive layout: desktop Kanban board, mobile single-column stack.
- **FR-23**: Dark/light theme toggle.
- **FR-24**: Keyboard shortcuts for common actions (new note, save, cancel, delete).
- **FR-25**: Empty states and loading skeletons.

### 5.6 Data & Storage

- **FR-26**: Primary store: IndexedDB (via Dexie or similar) for offline-first local persistence.
- **FR-27**: Pluggable storage adapters: the app supports multiple save backends selectable in settings.
- **FR-28**: Local JSON: export board to JSON file and import from JSON file (download/save to disk).
- **FR-29**: SQLite: local browser-based SQLite (sql.js or WASM) for structured local storage with tables for boards, columns, notes.
- **FR-30**: Google Drive backup: OAuth sign-in, backup board JSON to Drive, restore from Drive, list backups, auto-backup toggle.
- **FR-31**: Firebase: Firestore cloud sync + Firebase Auth; board syncs across devices when signed in.
- **FR-32**: Storage adapter can be switched at runtime; data migrates between adapters via JSON export/import.
- **FR-33**: Data schema versioning with migration support across all adapters.

### 5.7 PWA (Progressive Web App)

- **FR-34**: Web app manifest (`manifest.json`) with name, icons, start URL, display mode `standalone`.
- **FR-35**: Service worker registered for offline caching of static assets and API shell.
- **FR-36**: App works fully offline (read/write notes) using IndexedDB; syncs to cloud adapters when reconnected.
- **FR-37**: Installable PWA: "Add to Home Screen" / install prompt supported on desktop and mobile.
- **FR-38**: Background sync for pending cloud writes when connectivity returns.
- **FR-39**: Cache-first strategy for shell, network-first or stale-while-revalidate for dynamic data.

## 6. Technical Requirements

- **TR-01**: React 18+ with TypeScript.
- **TR-02**: Vite as build tool.
- **TR-03**: State management: Zustand or React Context + useReducer.
- **TR-04**: Drag-and-drop: @dnd-kit or react-beautiful-dnd.
- **TR-05**: Styling: Tailwind CSS.
- **TR-06**: MCP SDK: `@modelcontextprotocol/sdk` for server and client.
- **TR-07**: Local DB: Dexie (IndexedDB wrapper).
- **TR-08**: SQLite: sql.js (WASM) for browser-based SQLite storage.
- **TR-09**: Markdown: react-markdown or remark + rehype.
- **TR-10**: Testing: Vitest + React Testing Library + Playwright (E2E).
- **TR-11**: Linting: ESLint + Prettier + TypeScript strict mode.
- **TR-12**: PWA: Vite PWA plugin (@vite-plugin-pwa) or Workbox for manifest + service worker.
- **TR-13**: Firebase: Firebase SDK (Auth + Firestore) for cloud sync.
- **TR-14**: Google Drive: Google Identity Services + Google Drive API v3 for backup/restore.

## 7. API Surface (MCP Tools)

```
read_board() -> Board
read_note(id) -> Note
create_note(input) -> Note
update_note(id, patch) -> Note
delete_note(id) -> void
move_note(id, columnId, position) -> void
create_column(input) -> Column
search_notes(query) -> Note[]
summarize_board() -> string
```

## 8. Acceptance Criteria

- [ ] Human can create a board with columns and notes.
- [ ] Agent can connect via MCP and read/write notes.
- [ ] Agent-authored notes are labeled and visually distinct.
- [ ] Drag-and-drop reordering persists across reloads.
- [ ] Board survives browser refresh (IndexedDB persistence).
- [ ] Connection status indicator works.
- [ ] Export/import JSON round-trips without data loss.
- [ ] Storage adapter can be switched (IndexedDB, SQLite, Firebase, Google Drive).
- [ ] Google Drive backup/restore works with OAuth.
- [ ] Firebase sync works across devices after sign-in.
- [ ] App installs as a PWA and works offline.
- [ ] App builds and passes lint/type-check.
- [ ] Core flows covered by unit + E2E tests.

## 9. Future Considerations

- Multi-board workspaces.
- Real-time multi-human collaboration (WebSockets/CRDT).
- File attachments and image notes.
- Agent action approval workflow UI.
- Templates and recurring notes.
- Additional cloud adapters (Dropbox, OneDrive, S3).
