# Requirements Specification: Human + AI Agent Collaborative Noteboard

## 1. Product Vision & Scope

This document defines the functional, technical, and integration requirements for a **React + TypeScript collaborative noteboard application** that combines the spatial workflow of **Trello** (boards, columns, draggable cards) with the rich structured writing of **Notion** (block-based Markdown notes, properties, backlinks).

Unlike traditional note apps built solely for people, this system treats **humans and AI agents as first-class co-authors**:

* **Human → Agent**: Humans write tasks, briefs, context notes, and instructions on cards, then assign or `@mention` an AI agent.

* **Agent → Human**: Any connected AI model or agent framework reads board state, claims work, writes research/drafts/updates directly onto notes, moves cards to review columns, and leaves structured handoff notes for humans.

* **Model-Agnostic Connectivity**: Any LLM or agent runtime (Claude, Gemini, GPT, local models via Ollama/vLLM, LangGraph, CrewAI, or custom scripts) connects via a standard **Model Context Protocol (MCP)** server or an equivalent **REST + Webhook API**.

* **Opt-In Coding Project Compatibility**: Software projects can optionally use isolated **Coding Project Spaces** (folders + boards + repo-linked context) without adding clutter or breaking changes to general-purpose noteboards.

* **Zero-Install Hosted-First PWA (GitHub Pages / Firebase Hosting)**: The React web app is deployed as a static, serverless PWA on **GitHub Pages** or **Firebase Hosting**. Users open the URL, click **Install App**, and run it natively on their device (desktop or mobile) with **no `git clone`, `npm install`, or local server required**—using **Browser/IndexedDB** by default and optionally connecting **Google Drive** or **Firebase** for cross-device sync.

* **Zero-Clone GitHub URL Install for AI Harnesses**: Users can paste this repository's GitHub URL into any AI coding harness (**Codex**, **Claude**, **VS Code**, **Antigravity**, **DeepSeek**, Cursor, Windsurf, Gemini CLI) and ask the AI to install or use it. The repo ships machine-readable install instructions and a zero-clone MCP bridge (`npx` from GitHub/npm or a remote MCP endpoint) so the harness configures MCP and storage automatically without cloning or building the web app.

* **Pluggable Local & Cloud Storage**: Data persistence is abstracted behind a unified `StorageAdapter` supporting **Zero-Server Browser/Cloud** backends (**IndexedDB** default, **Google Drive**, **Firebase Firestore**) and **Optional Local/Self-Hosted** backends (**Local JSON files**, **SQLite**, **PostgreSQL**), with lossless export/import migration between providers.

## 2. Actors, Roles & Permissions

Every action in the system is attributed to an **Actor**, which is explicitly typed as either `human` or `agent`.

| Role | Actor Type | Core Capabilities | Governance & Limits |
| ----- | ----- | ----- | ----- |
| **Workspace Owner** | Human | Manage workspaces, boards, human members, agent registrations, API tokens, approval policies, and audit logs. | Full administrative control; can instantly revoke any agent token. |
| **Collaborator** | Human | Create/edit boards and notes, drag cards, assign tasks to agents, review/approve/reject agent proposals, and `@mention` agents. | Scoped to assigned workspaces/boards. |
| **Autonomous Agent** | AI Agent | Read boards/notes, create/update notes, append output blocks, move cards, comment, and claim tasks via MCP or REST. | Scoped per board/column/project; subject to rate limits and optional approval gates. |
| **Propose-Only Agent** | AI Agent | Read boards/notes and submit draft notes, edits, or card moves as **Pending Proposals** requiring human approval. | Cannot mutate canonical note content directly without human sign-off. |
| **Read-Only Agent** | AI Agent | Read boards, search notes, and subscribe to events for indexing, summarization, or monitoring. | Zero write or move permissions. |

### Agent Principal Metadata

Each registered AI agent must store:

* `agentId` (UUID), `displayName` (e.g., `Research Agent`), and `handle` (e.g., `@researcher`).

* `modelProvider` and `modelName` (optional or self-reported per request, e.g., `gemini-2.5-pro`, `claude-sonnet`, `llama-3.3`).

* `capabilities` (free-form tags such as `research`, `coding`, `summarization`).

* `permissionProfile` (allowed workspaces/projects/boards, allowed actions, `requiresApproval: boolean`, rate limit).

## 3. Functional Requirements (React + TypeScript Frontend)

> **UI/UX Design Principle (Calm, Human-First Workspace)**: The main interface must look and feel like a clean **Trello / Notion** workspace. Do **not** surface overt "Human + Agent", "AI-controlled", or "Assigned to Agents" copy in the default board UI, sidebar filters, or starter content. Attribution (who created or owns a card) should be shown only as a **short label with a small subtle badge**. Full actor metadata (`human` | `agent`, model name, permissions) remains structured underneath in the domain model, MCP/API layer, and optional settings/audit screens.

### 3.1 Workspace & Navigation

* **Sidebar**: Collapsible sidebar listing workspaces, optional project folders, boards, and concise quick filters (`All Cards`, `In Review`, `Assigned`).

* **Command Palette (`Cmd/Ctrl + K`)**: Instant search across boards, notes, tags, collaborators, and quick actions (create note, switch view).

* **Review Inbox**: Dedicated view aggregating cards flagged for review, pending change proposals awaiting approval, and blocked cards.

### 3.2 Multi-View Board System

Each board must support switching between views over the same underlying data:

1. **Kanban View (Trello-style)**

   * Subtle tinted board canvas with horizontal scrollable list columns (editable board names, editable column titles, **Add Column** action, customizable colors, and optional WIP limits).

   * Smooth drag-and-drop for cards across/within columns and reordering columns (using `@dnd-kit`).

   * Hovering over any column or card reveals a small color icon to change its background/accent color (including resetting to default).

   * Compact Trello-style card previews showing colored label chips/tags, title, short status pill when relevant, and a quiet footer with a **short name/initials label + small badge** indicating who created or owns the card, plus comment/checklist counts.

   * **Floating Card (Picture-in-Picture)**: Each card offers an option to pop out into a floating always-on-top window outside the browser (via the Document Picture-in-Picture API, with popup window fallback) where users can view and edit the card title and note body live while working in other apps.

   * Optional swimlanes grouped by **Assignee** or **Priority**.

2. **Table / Database View (Notion-style)**

   * Sortable, filterable tabular view of all notes on a board.

   * Columns for Title, Status (Column), Author, Assignee, Target Audience (`For Human`, `For Agent`, `Shared`), Priority, Tags, Last Updated, and Approval State.

3. **Activity & Audit Feed**

   * Chronological stream of human and agent actions, filterable by actor type, agent handle, or event type.

### 3.3 Rich Note Editor (Card Detail & Full-Page Mode)

Opening a card launches a slide-over panel or expandable full-page Notion-style document editor:

* **Block-Based Markdown Editor** (e.g., TipTap / ProseMirror or BlockNote):

  * Supports headings, lists, task checklists, fenced code blocks with syntax highlighting, tables, callouts, and `[[Note Title]]` wiki-style backlinks.

  * Lossless Markdown import/export so AI agents always read and write clean, standard Markdown rather than proprietary editor JSON.

* **Structured Human ↔ Agent Blocks**:

  * **Instruction / Brief Block** (Human → Agent): Clearly demarcated block specifying goal, constraints, linked context notes, and expected output format.

  * **Agent Output Block** (Agent → Human): Visually distinct container displaying agent name, model identifier, timestamp, and inline action controls (**Accept into Note**, **Request Revision**, **Dismiss**).

* **Metadata & Properties Panel**:

  * Column/Status, Priority, Tags, Assignee (Human or Agent), Target Audience (`For Human` | `For Agent` | `Shared`), and custom key-value properties.

* **Threaded Comments & `@Mentions`**:

  * Humans and agents can hold threaded discussions on any card.

  * Typing `@agent-handle` in a note or comment offers autocomplete and emits a notification event to that agent.

### 3.4 Human-in-the-Loop, Real-Time Sync & History

* **Live Presence & Streaming Indicators**:

  * Display active human editors and active agents (e.g., *"`@planner` is writing..."* with an animated status pill).

  * Real-time updates via WebSocket or Server-Sent Events (SSE) so agent edits and card moves appear immediately without page reload.

* **Approval Mode (Proposals)**:

  * Boards or individual agent tokens can require human approval.

  * When enabled, agent mutations create a **Proposal** shown as a side-by-side Markdown diff with one-click **Approve**, **Edit & Approve**, or **Reject with Feedback** (feedback is sent back to the agent as a comment/event).

* **Version History & Rollback**:

  * Immutable revision snapshots on every save, clearly labeled with whether a human or an AI agent made the change, with diff view and one-click restore.

* **Agent Control Panel & Storage Settings**:

  * Register/edit agents, generate/revoke scoped API tokens, copy ready-to-use MCP server configuration snippets (JSON/TOML configs for MCP clients), copy a **GitHub URL one-prompt install command** for Codex, Claude, VS Code, Antigravity, and DeepSeek, inspect recent tool calls, and toggle a **Pause All Agents** emergency kill switch.

  * Configure, test, and switch the active **Storage Backend** (Browser/IndexedDB, Local JSON files, SQLite, Google Drive, Firebase), view sync health, and export/import full workspace bundles to migrate between backends.

## 4. MCP & Model-Agnostic Integration Requirements

The noteboard backend must expose an **MCP (Model Context Protocol) server** as the primary agent interface, backed by the same domain service layer as the React app and a standard **REST + OpenAPI 3.1 API** for non-MCP runtimes.

### 4.1 Supported Transports

1. **Streamable HTTP / SSE MCP Endpoint** (`/mcp`): Primary remote transport for web/cloud agents, multi-user deployments, and modern MCP clients, authenticated via Bearer token or OAuth 2.1.

2. **Local `stdio` MCP Bridge (CLI Package)**: Lightweight Node/TypeScript CLI wrapper (`npx noteboard-mcp`) that proxies `stdio` MCP calls to the noteboard API for local desktop clients (Claude Desktop, Cursor, Windsurf, Gemini CLI).

3. **REST API + OpenAPI 3.1** (`/api/v1/*`): Exposes identical operations with JSON Schema definitions so any LLM supporting tool/function calling can connect without an MCP client.

### 4.2 MCP Resources (Read-Only Context)

| Resource URI | Description | Format |
| ----- | ----- | ----- |
| `noteboard://workspaces` | Lists workspaces accessible to the authenticated agent. | JSON |
| `noteboard://boards/{boardId}` | Returns board metadata, columns, and compact card summaries. | JSON |
| `noteboard://notes/{noteId}` | Returns full note Markdown body, YAML-like frontmatter properties, version number, and recent comments. | Markdown + JSON metadata |
| `noteboard://inbox/agent/{agentId}` | Returns all cards assigned to, mentioning, or awaiting action from this agent. | JSON |
| `noteboard://projects/{projectSlug}/context` | *(Coding Extension)* Returns pinned project context docs (architecture, conventions, tech stack) and repo metadata. | Markdown + JSON metadata |

### 4.3 MCP Tools (Agent Actions)

| Tool Name | Key Parameters | Behavior & Constraints | Required Scope |
| ----- | ----- | ----- | ----- |
| `list_boards` | `workspaceId?`, `projectSlug?` | Lists accessible boards and their columns (optionally filtered to one project). | `boards:read` |
| `search_notes` | `query`, `boardId?`, `projectSlug?`, `columnId?`, `assigneeId?`, `audience?`, `tags?`, `limit?` | Full-text + metadata search across notes. | `notes:read` |
| `get_note` | `noteId`, `includeComments?`, `includeHistory?` | Fetches canonical Markdown, properties, optional `codeContext`, and `version` (for optimistic locking). | `notes:read` |
| `create_note` | `boardId`, `columnId`, `title`, `markdown`, `audience`, `assigneeId?`, `tags?`, `priority?`, `codeContext?` | Creates a new note card attributed to the calling agent (or submits as a proposal if approval mode is on). | `notes:write` or `notes:propose` |
| `update_note` | `noteId`, `expectedVersion`, `title?`, `markdown?`, `properties?`, `codeContext?`, `summary` | Updates note content/metadata. Rejects with `409 Conflict` if `expectedVersion` is stale. | `notes:write` or `notes:propose` |
| `append_agent_block` | `noteId`, `heading`, `markdown`, `status?` | Safely appends a structured **Agent Output Block** to a note without risking overwrites to human-written sections. | `notes:write` or `notes:propose` |
| `move_card` | `noteId`, `targetColumnId`, `position?`, `handoffNote?` | Moves a card to another column (e.g., `In Progress` → `Needs Human Review`) and optionally logs a handoff reason. | `cards:move` or `notes:propose` |
| `add_comment` | `noteId`, `body`, `mentions?`, `parentCommentId?` | Adds a threaded comment; mentioning a human or another agent triggers notifications. | `comments:write` |
| `claim_card` / `release_card` | `noteId`, `ttlSeconds?`, `statusMessage?` | Acquires or releases a time-bounded lease so multiple concurrent agents do not duplicate work on the same card. | `cards:claim` |
| `set_agent_presence` | `noteId`, `state` (`reading` \| `writing` \| `idle`), `detail?` | Broadcasts live status to the React UI so humans see what the agent is currently doing. | `notes:read` |

### 4.4 MCP Prompts (Reusable Server-Side Templates)

Expose standardized MCP prompts to help any model follow board conventions consistently:

* `triage_agent_inbox`: Guides an agent through reading its assigned cards, claiming one, and updating status.

* `write_human_handoff`: Structures an agent's output into Summary, Key Findings, Decisions Needed, and Next Steps.

* `summarize_board_status`: Produces an executive digest of human vs. agent progress across columns.

* `start_coding_task`: *(Coding Extension)* Loads project context docs, reads the assigned coding card's acceptance criteria and linked files, claims the card, and prompts the agent to post an implementation plan before editing code.

### 4.5 Webhooks & Event Stream (Reactive Agents)

To allow background or autonomous agents to wake up when a human writes them a note, the backend must emit signed webhook payloads (HMAC-SHA256) and SSE events for:

* `note.created` / `note.updated`

* `card.assigned_to_agent` / `card.moved`

* `comment.agent_mentioned`

* `proposal.approved` / `proposal.rejected`

### 4.6 One-Prompt GitHub URL Installation (Zero-Clone AI Harness Setup)

A user must be able to paste this repository's GitHub URL into an AI harness and say *"Install this"* or *"Use this"*, and the harness should be able to connect and use the noteboard **without manually cloning, installing dependencies, or building the React web app**.

#### Zero-Clone Execution Modes

1. **Direct Remote MCP / REST (Zero Local Setup)**: When the app is paired with a hosted backend (e.g., Firebase Functions / Cloud Run / self-hosted URL), the harness connects directly to `/mcp` (Streamable HTTP) or `/api/v1/openapi.json`.
2. **GitHub / `npx` `stdio` Bridge (No Repo Clone)**: For local harnesses (**Codex**, **Claude**, **VS Code**, **Antigravity**, **DeepSeek**), the harness runs the lightweight MCP package directly via `npx -y github:<org>/<repo>` (or published npm package `npx -y noteboard-mcp`), reading/writing the configured **Google Drive**, **Firebase**, **Local JSON**, **SQLite**, or remote API backend.
3. **Optional Local App Fallback**: Power users can still clone and run `apps/server` locally if they want a self-hosted HTTP server or full offline SQLite/JSON LAN sync.

#### Required Repository Artifacts for AI Installers

* **`INSTALL.md`** (root): Step-by-step, deterministic, agent-readable guide covering zero-clone MCP setup via GitHub URL, storage selection defaults, harness-specific MCP registration commands/config paths, verification steps, and rollback/uninstall instructions.
* **`AGENTS.md`** (root): Concise pointer directing AI coding agents to `INSTALL.md` when asked to install/connect the repo, plus repo conventions for development.
* **Installer CLI (`apps/mcp-cli`)**: Provides `noteboard-mcp install --harness <target> [--storage <backend>] [--scope user|project] [--dry-run]` runnable directly via `npx` from the GitHub URL.
* **Harness Manifest (`harness-install.json`)**: Machine-readable descriptor listing supported transports, default entrypoints, required env vars, storage defaults, hosted web app URL, and post-install health check commands.

#### Supported AI Harnesses

| Harness | Detection / Registration Method | Typical Config Target |
| :--- | :--- | :--- |
| **OpenAI Codex** | `codex mcp add` or TOML config merge | `~/.codex/config.toml` (or project `.codex/config.toml`) |
| **Claude (Claude Code / Desktop)** | `claude mcp add` or JSON merge | `~/.claude.json` (Code) / `claude_desktop_config.json` (Desktop) |
| **VS Code (GitHub Copilot)** | JSON merge (`servers` object) | `.vscode/mcp.json` (workspace) or VS Code user `mcp.json` |
| **Antigravity** | Antigravity MCP config / plugin JSON | Antigravity MCP configuration root (user or workspace) |
| **DeepSeek** | MCP client JSON or OpenAPI 3.1 tool-calling spec | Client MCP config / `NOTEBOARD_URL` + `/api/v1/openapi.json` |
| **Other MCP Clients** (Cursor, Windsurf, Gemini CLI) | Standard `mcpServers` JSON snippet | Client-specific `.mcp.json` / settings file |

#### Installation Safety & Idempotency Rules

* **Backup Before Write**: Any existing harness config file must be backed up (e.g., `*.bak.<timestamp>`) before modification.
* **Idempotent Merge**: Re-running install updates the existing `noteboard` entry without duplicating or clobbering unrelated MCP servers.
* **Dry-Run & Confirmation**: Support `--dry-run` to print exact planned file diffs before writing, and ask the user for confirmation before modifying global user-level configs or storing cloud credentials.
* **Zero Secret Leakage**: Never commit API tokens, Firebase service keys, or Google OAuth secrets into Git; write tokens only to user-local config/env files with restrictive permissions.
* **Post-Install Verification**: Run a lightweight check (start/probe MCP `list_boards` or `/health`) and print a concise status summary showing the selected harness, storage backend, and next action.

## 5. Core Data Model (TypeScript Domain Schema)

Share these canonical schemas (validated with **Zod**) across the React frontend, REST API, and MCP server via a shared workspace package:

```typescript
export type ActorType = 'human' | 'agent';
export type Audience = 'human' | 'agent' | 'shared';
export type BoardKind = 'general' | 'coding_project';
export type HandoffState =
  | 'none'
  | 'needs_agent'
  | 'agent_working'
  | 'needs_human_review'
  | 'blocked'
  | 'approved';

export interface ActorRef {
  id: string;
  type: ActorType;
  displayName: string;
  handle: string;           // e.g. "@alice" or "@research-agent"
  modelName?: string;       // e.g. "gemini-2.5-pro", "claude-sonnet-4"
  avatarUrl?: string;
}

export interface Board {
  id: string;
  workspaceId: string;
  projectSpaceId?: string;  // Undefined for standard general noteboards
  kind: BoardKind;          // Defaults to 'general'
  title: string;
  description?: string;
  requireAgentApproval: boolean;
  columns: Column[];
  createdAt: string;
  updatedAt: string;
}

export interface Column {
  id: string;
  boardId: string;
  title: string;
  order: number;
  wipLimit?: number;
  defaultHandoffState?: HandoffState; // e.g., moving here marks "needs_human_review"
}

export interface NoteCard {
  id: string;
  boardId: string;
  columnId: string;
  order: number;
  title: string;
  markdown: string;         // Canonical content format for both UI and MCP
  version: number;          // Incremented on every write for optimistic locking
  author: ActorRef;
  assignee?: ActorRef;
  audience: Audience;       // Who this note is primarily written for
  handoffState: HandoffState;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  color?: string;           // Optional customizable card color key
  tags: string[];
  claimedBy?: {
    agentId: string;
    expiresAt: string;
  };
  linkedNoteIds: string[];
  codeContext?: CardCodeContext; // Optional; populated only on coding project cards
  createdAt: string;
  updatedAt: string;
}

export interface AgentProposal {
  id: string;
  noteId: string;
  agent: ActorRef;
  actionType: 'create_note' | 'update_note' | 'append_block' | 'move_card';
  baseVersion: number;
  proposedPayload: Record<string, unknown>;
  rationale: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: ActorRef;
  reviewFeedback?: string;
  createdAt: string;
}
```

### Concurrency & Conflict Handling

* **Optimistic Locking**: Every `update_note` request (from React UI or MCP) must include `expectedVersion`. If a human edited the note while an agent was thinking, the server returns `409 Conflict` along with the latest note content so the agent can re-read and merge—or fall back to `append_agent_block`.

* **Safe Appends**: `append_agent_block` operates atomically at the end of a note (or inside a designated agent section) to minimize merge friction during active human editing.

## 6. Recommended Tech Stack & Monorepo Architecture

A TypeScript monorepo keeps types, validation schemas, and API contracts strictly synchronized.

| Layer | Recommended Stack | Rationale |
| ----- | ----- | ----- |
| **Monorepo** | `pnpm` Workspaces + Turborepo | Fast builds; shared `packages/shared` for Zod schemas and TypeScript types. |
| **Frontend** | React 19 + TypeScript (strict), Vite | Fast dev loop, strong type safety, wide ecosystem. |
| **Styling & UI** | Tailwind CSS + shadcn/ui + Lucide Icons | Accessible primitives, clean Notion/Linear aesthetic, easy theming (light/dark). |
| **Board & Editor** | `@dnd-kit/core` + TipTap (or BlockNote) | Keyboard-accessible drag-and-drop; extensible block editor with Markdown serialization. |
| **State & Sync** | TanStack Query + Zustand + WebSocket/SSE | Clean separation of server cache vs. UI state; instant live updates from agents. |
| **Backend & MCP** | Node.js + TypeScript, Fastify or Hono, `@modelcontextprotocol/sdk` | First-party TypeScript MCP SDK; unified domain logic for REST and MCP. |
| **Hosting & Delivery** | **GitHub Pages** or **Firebase Hosting** (static PWA bundle) | Zero-clone user experience: open URL → click **Install App** → run natively on-device. |
| **Database / Storage** | Pluggable `StorageAdapter`: **Browser/IndexedDB** (default zero-server), **Google Drive**, **Firebase Firestore**, plus optional **Local JSON**, **SQLite**, and **PostgreSQL** | Zero-backend browser PWA, BYO Google Drive, managed Firebase real-time sync, or optional local/self-hosted DB. |
| **Harness Installer** | `INSTALL.md` + `AGENTS.md` + `harness-install.json` + `noteboard-mcp install` | Lets Codex, Claude, VS Code, Antigravity, DeepSeek, and other harnesses install directly from a pasted GitHub URL. |
| **Auth** | JWT/Session for Humans; OAuth 2.0 (Google Drive / Firebase Auth); Scoped API Keys / OAuth 2.1 for Agents | Clear separation of human sessions, BYO cloud storage auth, and revocable machine credentials. |

### Suggested Directory Structure

```text
noteboard/
├── INSTALL.md              # Agent-readable zero-clone GitHub URL setup guide
├── AGENTS.md               # Entry point instructions for AI coding harnesses
├── harness-install.json    # Machine-readable harness & storage setup manifest
├── apps/
│   ├── web/                # Primary deployable React + TS PWA (GitHub Pages / Firebase Hosting)
│   ├── mcp-cli/            # Zero-clone `npx` stdio MCP bridge + `install` CLI + `.noteboard/` sync
│   └── server/             # Optional self-hosted REST API, SSE hub, Streamable HTTP MCP (SQLite/JSON/PG)
└── packages/
    ├── shared/             # Shared TypeScript types, Zod schemas, Markdown/block utilities
    └── storage/            # Unified StorageAdapter + IndexedDB, Google Drive, Firebase, JSON & SQLite adapters
```

## 7. Security, Safety & Governance

* **Scoped Least-Privilege Tokens**: Every agent token is scoped to specific workspaces, projects, or boards and actions (`notes:read`, `notes:write`, `notes:propose`, `cards:move`). Tokens are stored hashed (SHA-256) and shown only once upon creation.

* **XSS & Content Sanitization**: Agent-generated Markdown/HTML must be sanitized before rendering in React (e.g., via `rehype-sanitize` / DOMPurify); disallow raw `<script>`, inline event handlers, and unsafe `javascript:` URLs.

* **Prompt Injection Awareness**: Visually distinguish external/untrusted clipped content from human instructions, and wrap untrusted note content with clear metadata boundaries in MCP responses.

* **Rate Limiting & Runaway Protection**: Enforce per-agent request and write quotas (e.g., max 60 tool calls/min, max 20 card creations/hour) and provide a one-click **Pause Agent** / **Revoke Token** button in the React UI.

* **Immutable Audit Trail**: Log every mutation with `actorId`, `actorType`, `modelName`, `channel` (`web` | `mcp` | `rest` | `repo_sync`), `ip/client`, and revision diff.

## 8. Non-Functional Requirements

* **Performance**:

  * Initial board render `< 100ms` for boards with up to 200 cards; virtualized column lists for larger boards.

  * Real-time propagation of agent edits to connected React clients within `< 300ms` over WebSocket/SSE.

* **Accessibility (WCAG 2.1 AA)**:

  * Full keyboard navigation for Kanban drag-and-drop, editor blocks, and approval actions.

  * Human vs. Agent authorship must be conveyed via both icon/label badges and color (never color alone).

* **Testing & Quality**:

  * **Unit Tests** (Vitest): Markdown round-trip serialization, optimistic locking, permission checks, and Zod validators.

  * **Component & E2E Tests** (React Testing Library + Playwright): Drag-and-drop workflows, note editing, proposal approve/reject flows.

  * **MCP Protocol Tests**: Automated integration suite verifying all MCP resources, tools, project isolation, conflict errors (`409`), and scope enforcement against a real MCP client SDK.

## 9. Phased Implementation Roadmap

### Phase 1 — Core MVP (Human + Agent Foundations)

* Monorepo setup (`apps/web`, `apps/server`, `packages/shared`) with SQLite or PostgreSQL.

* Kanban board (columns, draggable cards) + Markdown note editor modal.

* Distinct Human vs. Agent actor badges, `audience` (`For Human` / `For Agent`), and `handoffState`.

* Streamable HTTP MCP server + `stdio` CLI bridge implementing `list_boards`, `search_notes`, `get_note`, `create_note`, `update_note`, `append_agent_block`, and `move_card`.

* Agent Settings UI to create/revoke scoped API keys and copy MCP client config.

* SSE/WebSocket live board updates when an agent writes or moves a card.

### Phase 2 — Human-in-the-Loop & Notion-Style Depth

* Table/Database view, saved filters, and `Cmd/Ctrl + K` command palette.

* Structured **Instruction** and **Agent Output** editor blocks.

* **Approval Mode** with side-by-side Markdown diffing, Approve/Reject workflow, and version history rollback.

* Threaded comments with `@agent` mentions and signed outbound webhooks to wake up reactive agents.

* Live agent presence indicators (`reading` / `writing`).

### Phase 2.5 — Optional Coding Project Mode (Isolated Extension)

* Sidebar **Project Spaces** (folders grouping project-specific boards and pinned context docs).

* Conditional `codeContext` metadata on cards (file paths, branch, PR/commit links, test verification status).

* Project-scoped MCP sessions (`--project <slug>` / `X-Project-Id`) and `noteboard://projects/{projectSlug}/context` resource.

* Optional `.noteboard/` two-way Markdown + YAML frontmatter sync via `apps/mcp-cli` so project boards can live inside Git repositories.

### Phase 3 — Multi-Agent Orchestration & Scale

* Card claiming/leasing (`claim_card` / `release_card`) to coordinate multiple concurrent agents safely.

* Semantic search across notes (`pgvector` embeddings) exposed via MCP `search_notes`.

* Custom board properties, reusable human-agent workflow templates (e.g., *Research Pipeline*, *Bug Triage*, *Content Studio*), and OAuth 2.1 multi-tenant authentication.

## 10. Optional Coding Project Mode (Non-Invasive Extension)

To support software engineering workflows without changing or cluttering standard noteboards, coding support is designed as an **opt-in Project Space & Metadata Adapter** layered cleanly on top of the core domain model.

### 10.1 Isolation & Zero-Impact Guarantee

* **General Boards Remain Untouched**: Standard boards use `kind: 'general'` and `projectSpaceId: undefined`. No code-specific fields, panels, or Git controls appear in the UI unless a board belongs to a `ProjectSpace` (`kind: 'coding_project'`).

* **No Separate App or Schema Fork**: Coding boards reuse the exact same `Board`, `Column`, `NoteCard`, `AgentProposal`, editor, and MCP tools—only enabling optional `codeContext` metadata and project-scoped filtering.

### 10.2 Project Space Hierarchy (Folder-Based Organization)

Each coding project is represented as a collapsible **Project Folder** in the sidebar containing three distinct layers:

1. **Pinned Project Context Docs (Notion-style)**: Persistent reference notes shared with every coding agent working on the repo (e.g., `Architecture`, `Coding Conventions`, `Tech Stack`, `Environment & Test Commands`, `Decision Log / ADRs`).

2. **Project Boards (Trello-style)**: One or more Kanban/Table boards scoped to the project (e.g., *Feature Roadmap*, *Bug Triage*, *Agent Refactoring Queue*) with coding-friendly default columns (`Backlog`, `Ready for Agent`, `Agent Coding`, `PR / Human Review`, `Done`).

3. **Card-Level Code Context**: Optional structured links attached to individual cards pointing to repository files, line ranges, branches, commits, PRs, and verification commands.

### 10.3 Recommended Storage: Database + Optional `.noteboard/` Repo Sync

For coding projects, combine the live database with an **optional repo-synced folder** managed by the CLI bridge (`apps/mcp-cli`):

```text
my-coding-project/
├── src/
├── package.json
└── .noteboard/                    # Optional, Git-trackable project folder
    ├── project.yaml               # Project slug, linked board IDs, repo metadata
    ├── context/
    │   ├── architecture.md        # Synced with Pinned Project Context Docs
    │   └── conventions.md
    └── boards/
        └── sprint-board/
            ├── board.yaml         # Columns & ordering
            └── cards/
                └── 001-auth-flow.md  # YAML frontmatter + canonical Markdown body
```

* **Why this pattern works best**:
  * Humans get the rich React Kanban/Notion UI, real-time presence, and approval diffs.
  * Coding agents (Claude Code, Cursor, Gemini CLI, Codex, etc.) can either call the **Project-Scoped MCP** over HTTP/`stdio` *or* read `.noteboard/` directly in the repository—and project specs/ADRs can be versioned in Git alongside code changes.
  * Sync is strictly opt-in per `ProjectSpace`; general noteboards stay purely in the app database.

### 10.4 Coding Extension Data Model (TypeScript)

```typescript
export interface ProjectSpace {
  id: string;
  workspaceId: string;
  slug: string;                    // e.g. "my-react-app" (used for MCP scoping)
  name: string;
  description?: string;
  repoUrl?: string;                // e.g. "https://github.com/org/repo"
  localSyncPath?: string;          // Optional local path for `.noteboard/` sync
  syncEnabled: boolean;
  defaultBranch?: string;          // e.g. "main"
  contextDocIds: string[];         // Pinned Notion-style project context notes
  boardIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CardCodeContext {
  branch?: string;                 // e.g. "feat/mcp-project-scope"
  relatedFiles?: Array<{
    path: string;                  // Repo-relative path, e.g. "src/api/mcp.ts"
    startLine?: number;
    endLine?: number;
  }>;
  commitShas?: string[];
  prUrl?: string;
  verificationCommand?: string;    // e.g. "pnpm test --filter web"
  verificationStatus?: 'untested' | 'passing' | 'failing';
}
```

### 10.5 Project-Scoped MCP Isolation & UI Features

* **Strict Project Scoping for Coding Agents**: When connecting an IDE or CLI coding agent inside a repository, configure the MCP bridge with a project flag (e.g., `npx noteboard-mcp --project my-react-app`) or `X-Project-Slug` header. The server automatically scopes all tool queries and permissions to that `ProjectSpace`, preventing coding agents from seeing or modifying unrelated personal/general boards.

* **Conditional React UI Components** (rendered only when `board.kind === 'coding_project'`):
  * **File & Branch Chips**: Compact badges on cards showing linked file paths, branch name, PR link, and test status (`passing` / `failing`).
  * **Implementation Plan & Diff Blocks**: Specialized agent output blocks for displaying proposed file changes, unified diffs, and test execution summaries.
  * **One-Click Context Copy**: Button on any coding card to copy its MCP URI (`noteboard://notes/{id}`) or structured prompt bundle for pasting into any external coding agent.

* **Security Boundary**: The noteboard web app and backend server must **never** execute arbitrary shell commands or write directly to source code files on disk; code edits and test runs remain strictly inside the user's coding agent/IDE, while `.noteboard/` sync is restricted solely to Markdown and YAML files inside the explicitly configured `.noteboard/` directory.

## 11. Pluggable Storage Backends & Data Portability

To support every workflow—from zero-server static PWA usage to local-first file sync to user-owned or managed cloud sync—all persistence in `apps/web`, `apps/server`, and `apps/mcp-cli` must go through a single **`StorageAdapter`** contract in `packages/storage`.

### 11.1 Supported Storage Options

| Category | Backend | Best For | Real-Time Sync | Requires Backend Server? |
| :--- | :--- | :--- | :--- | :--- |
| **Local (Browser)** | **IndexedDB** (`idb` / Dexie) | Instant zero-setup PWA, offline-first personal use, static hosting | Cross-tab (`BroadcastChannel`) | No (also doubles as offline cache) |
| **Local (Files)** | **Local JSON Files** | Human-readable backups, Git-versioned workspaces, scripting | File watcher (`chokidar`) / SSE | Local CLI / `apps/server` only |
| **Local (DB)** | **SQLite** (Drizzle + FTS5) | Fast default single-file database for local server + MCP | SSE / WebSocket | Local `apps/server` (or local MCP) |
| **Cloud (BYO)** | **Google Drive** (OAuth 2.0 `drive.file` / `appDataFolder`) | User-owned cloud sync across devices without hosting a server | Polling / Drive Changes API | No (direct browser OAuth) or optional proxy |
| **Cloud (Managed)** | **Firebase** (Firestore + Firebase Auth) | Multi-device, multi-user real-time collaboration with minimal ops | Native Firestore `onSnapshot` | No (serverless) |
| **Self-Hosted (Optional)** | **PostgreSQL** (`tsvector` + optional `pgvector`) | Team deployments, semantic search, high concurrency | SSE / WebSocket | Yes |

### 11.2 Canonical `StorageAdapter` Interface

Every storage provider implements the same typed operations (validated by `@noteboard/shared` Zod schemas):

* **Workspaces, Boards & Columns**: `listWorkspaces`, `getBoard`, `saveBoard`, `deleteBoard`, `reorderColumns`.
* **Notes & Revisions**: `searchNotes`, `getNote`, `createNote`, `updateNote` (enforcing `expectedVersion` optimistic locking and returning `409`-equivalent conflict objects), `appendAgentBlock`, `moveCard`, `listRevisions`, `restoreRevision`.
* **Collaboration & Governance**: `listComments`, `addComment`, `listProposals`, `saveProposal`, `listAuditLogs`, `appendAuditLog`.
* **Change Subscription**: `subscribe(boardId, callback)` (implemented via SSE, `BroadcastChannel`, file watcher, Drive polling, or Firestore `onSnapshot` depending on provider).
* **Capabilities Descriptor**: Reports `{ mode: 'local' | 'cloud', supportsRealtime, supportsFullTextSearch, supportsMultiUser, requiresAuth }` so the UI can cleanly show/hide provider-specific controls.

### 11.3 Portability, Migration & Conflict Safety

* **Universal Export / Import Bundle**: Any adapter can export and import a versioned `.noteboard-bundle.json` (or Markdown + YAML ZIP) containing workspaces, boards, columns, notes, revisions, comments, and proposals.
* **Non-Destructive Switching**: Switching storage backends in Settings validates/tests the target connection first, offers optional one-click migration from the current backend, and never deletes source data automatically.
* **Credential Hygiene**:
  * **Google Drive**: Uses least-privilege OAuth 2.0 scopes (`drive.file` or `appDataFolder`) with tokens stored securely in browser session/OS keychain (never in repo files).
  * **Firebase**: Enforces per-user/workspace Firestore Security Rules so unauthenticated or cross-tenant reads/writes are denied.
  * **Local JSON**: Uses atomic temp-file-then-rename writes to prevent partial/corrupted JSON during concurrent UI/MCP updates.