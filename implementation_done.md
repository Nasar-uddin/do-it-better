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

## Verification
- Build (all 5 workspaces in dependency order): passed (`@noteboard/shared`, `@noteboard/storage`, `@noteboard/server`, `@noteboard/mcp-cli`, `@noteboard/web`).
- `npm run typecheck --workspaces --if-present` — 5/5 packages passed.
- `npm run test --workspaces --if-present` — 5/5 packages passed (15 tests total, including 11 in `@noteboard/shared`).
- `npm run lint` (`eslint .`) — passed with 0 errors and 0 warnings.

*(Note: `turbo run` hit a sandbox read error on `%APPDATA%\turborepo\config.json` after the server restart, so workspace verification was run directly via `npm run ... --workspace`.)*

## Next Steps
- **P1.3**: Define `StorageAdapter` contract tests and implement `IndexedDbAdapter` (with `BroadcastChannel` cross-tab sync) in `packages/storage`.
- **P1.4**: Move/share `NoteboardService` backed strictly by `@noteboard/storage`.
