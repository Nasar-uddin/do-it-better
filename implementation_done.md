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

## Verification
- Build (all 5 workspaces in dependency order): passed (`@noteboard/shared`, `@noteboard/storage`, `@noteboard/server`, `@noteboard/mcp-cli`, `@noteboard/web`).
- `npm run typecheck --workspaces --if-present` — 5/5 packages passed.
- `npm run test --workspaces --if-present` — 5/5 packages passed (40 tests total, including 26 in `@noteboard/storage`).
- `npm run lint` (`eslint .`) — passed with 0 errors and 0 warnings.

*(Note: `turbo run` hit a sandbox read error on `%APPDATA%\turborepo\config.json` after the server restart, so workspace verification was run directly via `npm run ... --workspace`.)*

## Next Steps
- **P1.5**: Scaffold React + Tailwind + shadcn/ui App Shell (`apps/web`).
