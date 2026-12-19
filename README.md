# Do It Better (A note board for Human & AI Agents)

A **React + TypeScript** collaborative noteboard combining **Trello-style Kanban boards** with **Notion-style Markdown notes**, built so humans and AI agents act as first-class co-authors.

- **Zero-backend default**: Runs in the browser using a pluggable `StorageAdapter` (planned default: IndexedDB, plus optional Google Drive, Firebase Firestore, Local JSON, SQLite, and PostgreSQL).
- **Model-agnostic AI connectivity**: Planned MCP server (`stdio` bridge + Streamable HTTP `/mcp`) and REST API so any LLM or agent harness can read, claim, update, and hand off notes.
- **Opt-in Coding Project Mode**: Isolated project spaces with pinned context docs and optional `.noteboard/` Git sync without cluttering general boards.

## Repository Structure

This is an **npm workspaces + Turborepo** monorepo.

```text
├── apps/
│   ├── web/         # @noteboard/web — React 19 + TypeScript + Vite PWA (Clean Architecture)
│   ├── server/      # @noteboard/server — Optional self-hosted REST API, SSE hub & HTTP MCP server
│   └── mcp-cli/     # @noteboard/mcp-cli — Zero-clone stdio MCP bridge, installer & .noteboard/ sync
├── packages/
│   ├── shared/      # @noteboard/shared — Canonical Zod schemas & inferred TypeScript types
│   └── storage/     # @noteboard/storage — Unified StorageAdapter interface & backend adapters
├── ARCHITECTURE.md  # Clean architecture layers and dependency rules
├── Requirements.md  # Full product & technical specification
├── implementation_plan.md  # Phased implementation roadmap (P1–P6)
├── implementation_done.md  # Completed milestones & verification log
├── INSTALL.md       # Placeholder for Phase 3 zero-clone AI harness setup
└── harness-install.json    # Placeholder machine-readable harness manifest
```

## Prerequisites

- **Node.js** (v20+ recommended; developed on v24)
- **npm** (included with Node.js)

## Getting Started

```bash
# Install workspace dependencies
npm install

# Run the React web app in development mode
npm run dev
```

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the `@noteboard/web` Vite dev server. |
| `npm run build` | Builds all workspaces via Turborepo (`turbo run build`). |
| `npm run typecheck` | Type-checks all workspaces (`turbo run typecheck`). |
| `npm run test` | Runs Vitest across all workspaces (`turbo run test`). |
| `npm run lint` | Runs ESLint across the entire monorepo. |
| `npm run format` | Formats files with Prettier. |
| `npm run format:check` | Checks Prettier formatting without modifying files. |

You can also target a single workspace directly, for example:

```bash
npm run test --workspace=@noteboard/shared
npm run build --workspace=@noteboard/web
```

## Documentation

- [Requirements.md](./Requirements.md) — Functional, MCP, storage, security, and non-functional requirements
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Layer boundaries, dependency rules, and monorepo mapping
- [implementation_plan.md](./implementation_plan.md) — Phased checklist (Phases 1–6)
- [implementation_done.md](./implementation_done.md) — Completed work & verification notes
- [Agents.md](./Agents.md) — Development rules and conventions for AI coding agents
