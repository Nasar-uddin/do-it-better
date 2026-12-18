# Plan — Do It Better Noteboard

## Phase 0 — Project Setup & Foundation

- [ ] 0.1 Initialize Vite + React + TypeScript project
- [ ] 0.2 Install dependencies (Tailwind, Dexie, Zustand, @dnd-kit, react-markdown, @modelcontextprotocol/sdk, Vitest, RTL, Playwright)
- [ ] 0.3 Configure ESLint, Prettier, TypeScript strict mode, Vitest
- [ ] 0.4 Set up folder structure (src/components, src/store, src/db, src/mcp, src/types, src/pages)
- [ ] 0.5 Define TypeScript domain types (Board, Column, Note, Author, AgentAction)
- [ ] 0.6 Create Dexie database schema with versioning and migrations
- [ ] 0.7 Add seed data and reset utility for development

## Phase 1 — Core Board & Note CRUD (Human Only)

- [ ] 1.1 Build Board layout container (columns sidebar + main board area)
- [ ] 1.2 Build Column component (title, add-note button, note list)
- [ ] 1.3 Build Note card component (title, markdown content, author badge, timestamps)
- [ ] 1.4 Build Note composer (create/edit, markdown textarea, preview toggle, save/cancel)
- [ ] 1.5 Implement Zustand store with board CRUD actions (add/remove column, add/edit/archive/delete note)
- [ ] 1.6 Wire store to Dexie persistence (load on init, save on change)
- [ ] 1.7 Hydrate board from IndexedDB on app load
- [ ] 1.8 Add column rename/reorder and note archive/restore
- [ ] 1.9 Unit tests for store actions and Dexie helpers

## Phase 2 — Drag & Drop & Persistence

- [ ] 2.1 Integrate @dnd-kit for note drag-and-drop within and across columns
- [ ] 2.2 Persist note position and columnId on drop (optimistic update + DB write)
- [ ] 2.3 Reorder columns and persist column order
- [ ] 2.4 Add empty-state illustrations for empty columns and empty board
- [ ] 2.5 Add keyboard shortcuts (n = new note, Enter = save, Esc = cancel, Del = archive)
- [ ] 2.6 Unit + integration tests for drag-and-drop flows

## Phase 3 — Human ↔ Agent Authoring

- [ ] 3.1 Extend Note type with `author` ("human" | "agent") and `model` fields
- [ ] 3.2 Add agent badge/icon on agent-authored notes
- [ ] 3.3 Add "Ask agent" action on columns/notes (opens agent request dialog)
- [ ] 3.4 Add agent action metadata (`agentAction`, `requiresApproval`) to notes
- [ ] 3.5 Human approval UI for agent-proposed actions (approve/reject buttons)
- [ ] 3.6 Unit tests for authoring rules and approval flow

## Phase 4 — MCP Agent Connectivity

- [ ] 4.1 Scaffold MCP server using @modelcontextprotocol/sdk (stdio transport)
- [ ] 4.2 Implement MCP tools: read_board, read_note, create_note, update_note, delete_note
- [ ] 4.3 Implement MCP tools: move_note, create_column, search_notes, summarize_board
- [ ] 4.4 Expose MCP tools backed by the same Zustand/Dexie layer used by the UI
- [ ] 4.5 Add HTTP/SSE MCP endpoint for remote agents
- [ ] 4.6 Build fallback REST/WebSocket agent gateway mirroring MCP tools
- [ ] 4.7 Connection settings UI (MCP command/args/env, endpoint URL, API key)
- [ ] 4.8 Connection status indicator (connected / disconnected / error) with reconnect
- [ ] 4.9 MCP client test harness to verify tool round-trips

## Phase 5 — Real-Time Sync

- [ ] 5.1 Agent-to-UI push: MCP notification or polling fallback for board changes
- [ ] 5.2 UI-to-agent push: notify agent of human changes via MCP resource change or polling
- [ ] 5.3 Optimistic UI updates for human actions with rollback on sync failure
- [ ] 5.4 Conflict resolution: last-write-wins with timestamp merge
- [ ] 5.5 E2E tests (Playwright) for human ↔ agent round-trip

## Phase 6 — UI/UX Polish

- [ ] 6.1 Dark/light theme toggle (Tailwind dark mode)
- [ ] 6.2 Responsive layout: Kanban on desktop, stacked columns on mobile
- [ ] 6.3 Markdown rendering with live preview toggle on notes
- [ ] 6.4 Loading skeletons and error boundaries
- [ ] 6.5 Export board to JSON and import from JSON
- [ ] 6.6 Accessibility audit (keyboard navigation, ARIA labels, color contrast)

## Phase 7 — Multi-Adapter Storage (JSON, SQLite, Firebase, Google Drive)

- [ ] 7.1 Define storage adapter interface (save, load, list, delete, sync status)
- [ ] 7.2 Implement IndexedDB/Dexie adapter (default, offline-first)
- [ ] 7.3 Implement local JSON adapter (export/import to file system)
- [ ] 7.4 Implement SQLite adapter (sql.js WASM, local browser tables)
- [ ] 7.5 Implement Firebase adapter (Auth + Firestore cloud sync)
- [ ] 7.6 Implement Google Drive adapter (OAuth + Drive API v3 backup/restore)
- [ ] 7.7 Storage settings UI: select adapter, configure credentials, view sync status
- [ ] 7.8 Data migration between adapters via JSON round-trip
- [ ] 7.9 Unit tests for each storage adapter

## Phase 8 — PWA (Progressive Web App)

- [ ] 8.1 Add Vite PWA plugin (@vite-plugin-pwa) or Workbox
- [ ] 8.2 Generate web app manifest (name, icons, start_url, display: standalone)
- [ ] 8.3 Register service worker for offline caching of static assets
- [ ] 8.4 Cache strategies: cache-first for shell, stale-while-revalidate for data
- [ ] 8.5 Offline read/write support using IndexedDB as local fallback
- [ ] 8.6 Background sync for pending cloud writes on reconnect
- [ ] 8.7 Install prompt UI ("Add to Home Screen" / install PWA)
- [ ] 8.8 Test PWA installability and offline behavior (Lighthouse audit)
- [ ] 8.9 E2E tests for PWA offline flows

## Phase 9 — Testing, Linting, Build & Ship

- [ ] 9.1 Run full unit test suite (Vitest + RTL)
- [ ] 9.2 Run E2E suite (Playwright) against production build
- [ ] 9.3 Fix lint and type-check errors
- [ ] 9.4 Add README with setup, MCP connection instructions, storage adapter guide, and PWA install steps
- [ ] 9.5 Production build (vite build) and preview verification
- [ ] 9.6 Tag v1.0.0 release

## Notes

- Each phase should be verified before starting the next.
- MCP server can be run in-process (dev) or as a separate stdio process (production).
- Agent gateway is optional if the target model supports native MCP.
- Storage adapters share the same Zustand store layer; swapping adapters persists via JSON export/import.
- PWA must be validated last since it depends on the storage layer being offline-capable.
