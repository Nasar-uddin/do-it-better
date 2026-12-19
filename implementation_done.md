# Implementation Progress

## Completed

### Base Project Structure (Clean Architecture)
Established a layered Clean Architecture structure inside the React + TypeScript + Vite app (`apps/web/src/`):

- **Domain (`apps/web/src/domain/`)**: Re-exports canonical domain types from `@noteboard/shared`, typed errors (`DomainError`, `NotFoundError`, `VersionConflictError`, `PermissionError`), and the `StorageAdapter` port interface.
- **Application (`apps/web/src/application/`)**: Transport-agnostic `NoteboardService` wrapping `StorageAdapter` with optimistic version handling and `appendAgentBlock`.
- **Infrastructure (`apps/web/src/infrastructure/`)**: Working `InMemoryStorageAdapter` baseline implementation and seeded sample dataset (`sampleData.ts`).
- **Presentation (`apps/web/src/presentation/`)**: React DI root (`AppServicesProvider` / `useNoteboardService`), `useBoards` hook, shared components folder placeholder, and feature module placeholders (`workspace`, `board`, `note-editor`, `handoff-inbox`, `settings`).
- **App Shell (`apps/web/src/App.tsx`)**: Wired to `AppServicesProvider` and `useBoards` to display active storage capabilities and seeded boards.
- **Documentation (`ARCHITECTURE.md`)**: Layer rules, dependency direction, and mapping to the monorepo layout.

### P1.1 — Bootstrap TypeScript Monorepo (npm Workspaces + Turborepo)
Configured an **npm-only** monorepo (no `pnpm`, `bun`, or `yarn` required) with Turborepo:

- **Workspaces**: `apps/web`, `apps/server`, `apps/mcp-cli`, `packages/shared`, `packages/storage`.
- **Tooling**: `package.json` (`workspaces`, `packageManager: "npm@12.2.0"`), `turbo.json`, `tsconfig.base.json`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, placeholder `INSTALL.md` and `harness-install.json`.

### P1.2 — Define Shared Domain Schemas (`packages/shared`)
Authored canonical **Zod** schemas and inferred TypeScript types in `packages/shared/src/schemas/` (`zod ^4.6.7`):

- `actor.ts`: `ActorTypeSchema`, `AgentActionScopeSchema`, `ActorRefSchema`, `AgentPermissionProfileSchema`, `AgentProfileSchema`.
- `workspace.ts`: `WorkspaceSchema`, `ProjectSpaceSchema` (slug validation).
- `notePrimitives.ts`: `AudienceSchema`, `HandoffStateSchema`, `PrioritySchema`, `RelatedFileRefSchema`, `VerificationStatusSchema`, `CardCodeContextSchema`, `CardClaimSchema`.
- `board.ts`: `BoardKindSchema`, `ColumnSchema`, `BoardSchema` (defaults `kind` to `'general'`).
- `note.ts`: `NoteCardSchema`, `NoteRevisionSchema`.
- `collaboration.ts`: `ProposalActionTypeSchema`, `ProposalStatusSchema`, `AgentProposalSchema`, `CommentSchema`, `AuditChannelSchema`, `AuditLogEntrySchema`, `DomainEventTypeSchema`, `DomainEventSchema` (SSE envelope) + generic `DomainEvent<TPayload>`.
- **Single source of truth**: Replaced duplicate entity files in `apps/web/src/domain/entities/` with re-exports from `@noteboard/shared`, and imported `Board` & `NoteCard` directly from `@noteboard/shared` in `apps/server/src/index.ts`.
- **Unit tests**: Added `packages/shared/src/schemas/schemas.test.ts` (10 validation tests covering valid and invalid payloads).

### P1.3 — Define `StorageAdapter` & Implement Browser IndexedDB Default (`packages/storage`)
Moved the canonical persistence contract and errors into `@noteboard/storage` and implemented the zero-config browser backend:

- **Canonical port & errors (`packages/storage/src/`)**: `storageAdapter.ts` (`StorageAdapter`, `StorageCapabilities`, input types, `SeedDataset`), `errors.ts` (`DomainError`, `NotFoundError`, `VersionConflictError`, `PermissionError`), `utils.ts` (ID generation and note query/sort helpers).
- **Adapters**:
  - `InMemoryStorageAdapter` (`inMemoryAdapter.ts`) for unit tests and ephemeral environments.
  - `IndexedDbAdapter` (`indexedDbAdapter.ts`) powered by `idb` with atomic transactions (optimistic locking on `updateNote`, cascading board deletes, initial one-time seeding) and `BroadcastChannel` cross-tab live event sync.
- **Contract tests**: Reusable `runStorageAdapterContractTests` (`src/testing/storageAdapterContract.ts`) run against both `InMemoryStorageAdapter` and `IndexedDbAdapter` (via `fake-indexeddb/auto`), plus IndexedDB persistence-across-reopen and cross-tab `BroadcastChannel` tests.
- **Web app wiring**: Added `@noteboard/storage` dependency to `apps/web`, re-exported errors/ports/adapters from `@noteboard/storage`, and switched `AppServicesProvider` default to `new IndexedDbAdapter({ seed: createSeedDataset() })`.

### P1.4 — Implement Transport-Agnostic `NoteboardService` & Optimistic Locking
Moved the canonical `NoteboardService` into `@noteboard/storage` so it is reused identically across `apps/web`, `apps/mcp-cli`, and `apps/server`:

- **Shared service (`packages/storage/src/noteboardService.ts`)**: Backed strictly by `StorageAdapter`, enforces `expectedVersion` on `updateNote` and `appendAgentBlock` (throwing `VersionConflictError` with `latestNote` snapshot), exposes `listProposals` / `saveProposal`, and emits internal `DomainEvent`s on service-level mutations (`board.updated`, `card.assigned_to_agent`, `comment.added`, `comment.agent_mentioned`) alongside storage-emitted events.
- **Web app wiring**: Re-exported `NoteboardService` and `AppendAgentBlockInput` from `@noteboard/storage` in `apps/web/src/application/services/noteboardService.ts`.
- **Unit tests**: Added `packages/storage/src/noteboardService.test.ts` (7 tests covering CRUD, column reordering, optimistic locking, `appendAgentBlock`, revisions, comments, and subscriptions).

### P1.5 — Scaffold React + Tailwind + shadcn/ui App Shell (`apps/web`)
Configured a clean **Trello / Notion-style** UI shell in `apps/web` backed by `NoteboardService` / `IndexedDbAdapter` with calm, human-first copy (no overt "Human + Agent" or "AI" branding on the default board surface):

- **Styling & UI primitives**: Configured Tailwind CSS v4 (`@tailwindcss/vite`), shadcn-style `components.json`, light/dark CSS tokens (including `--board` and `--list` Trello canvas tokens) in `apps/web/src/index.css`, `cn()` utility (`presentation/lib/utils.ts`), and minimal UI primitives (`Button`, `Badge`, `Separator`) with `lucide-react` icons.
- **State management**:
  - **Zustand UI store** (`presentation/stores/uiStore.ts`) for `theme`, `sidebarCollapsed`, `activeWorkspaceId`, `activeBoardId`, and `activeFilter` (`all` | `in_review` | `assigned`), plus `useThemeSync` hook syncing `.dark` class and `localStorage`.
  - **TanStack Query** (`QueryClientProvider` in `AppServicesProvider` and hooks in `presentation/hooks/useNoteboardQueries.ts`: `useWorkspacesQuery`, `useBoardsQuery`, `useNotesQuery`).
- **App Shell & Sample Data**:
  - Collapsible `AppSidebar` (workspaces, boards, neutral views: `All Cards`, `In Review`, `Assigned` with counts).
  - Trello-style `AppShell` board canvas with rounded list columns, colored label chips, compact card layout, subtle `ActorChip` (initials badge + short name), and `+ Add a card` footer slot (wired in P1.6).
  - Updated `sampleData.ts` to natural workspace/board/column/card copy (`Personal` → `Project Board` with 4 starter cards across `Backlog`, `To Do`, `In Review`, `Done`).
- **Docs updated**: Added the calm/human-first UI/UX principle to `Requirements.md` and updated P1.5 / P1.6 in `implementation_plan.md`.
- **Tests**: Added `apps/web/src/presentation/stores/uiStore.test.ts` (4 tests covering theme toggle, sidebar collapse, workspace switching, and filter updates).

## Verification
- `npm run build --workspace=@noteboard/web` — passed (`dist/assets/index-BeTJ_r5K.css 20.72 kB`, `dist/assets/index-GE4oWUV5.js 326.07 kB`).
- `npm run typecheck --workspace=@noteboard/web` — passed.
- `npm run test --workspace=@noteboard/web` — passed (2 test files, 5 tests).
- `npm run lint` (`eslint .`) — passed with 0 errors and 0 warnings.

*(Previous full workspace verification after P1.4: 5/5 packages built, typechecked, and passed 40 tests.)*

## Next Steps
- **P1.6**: Build Kanban Board View with Drag-and-Drop (`@dnd-kit/core`, `@dnd-kit/sortable`).
