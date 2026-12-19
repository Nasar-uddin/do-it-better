# Implementation Progress

## Completed

### Base Project Structure (Clean Architecture)
Established a layered Clean Architecture structure inside the React + TypeScript + Vite app (now located at `apps/web/src/`):

- **Domain (`apps/web/src/domain/`)**: Core entities (`ActorRef`, `AgentProfile`, `Workspace`, `ProjectSpace`, `Board`, `Column`, `NoteCard`, `NoteRevision`, `AgentProposal`, `Comment`, `AuditLogEntry`, `DomainEvent`), typed errors (`DomainError`, `NotFoundError`, `VersionConflictError`, `PermissionError`), and the `StorageAdapter` port interface.
- **Application (`apps/web/src/application/`)**: Transport-agnostic `NoteboardService` wrapping `StorageAdapter` with optimistic version handling and `appendAgentBlock`.
- **Infrastructure (`apps/web/src/infrastructure/`)**: Working `InMemoryStorageAdapter` baseline implementation and seeded sample dataset (`sampleData.ts`).
- **Presentation (`apps/web/src/presentation/`)**: React DI root (`AppServicesProvider` / `useNoteboardService`), `useBoards` hook, shared components folder placeholder, and feature module placeholders (`workspace`, `board`, `note-editor`, `handoff-inbox`, `settings`).
- **App Shell (`apps/web/src/App.tsx`)**: Wired to `AppServicesProvider` and `useBoards` to display active storage capabilities and seeded boards.
- **Documentation (`ARCHITECTURE.md`)**: Layer rules, dependency direction, and mapping to the monorepo layout.

### P1.1 — Bootstrap TypeScript Monorepo (npm Workspaces + Turborepo)
Configured an **npm-only** monorepo (no `pnpm`, `bun`, or `yarn` required) with Turborepo:

- **Workspaces**:
  - `apps/web` (`@noteboard/web`) — migrated existing React 19 + Vite + TypeScript app and Clean Architecture `src/`.
  - `apps/server` (`@noteboard/server`) — TypeScript scaffold depending on `@noteboard/shared` and `@noteboard/storage`.
  - `apps/mcp-cli` (`@noteboard/mcp-cli`) — TypeScript scaffold depending on `@noteboard/shared` and `@noteboard/storage`.
  - `packages/shared` (`@noteboard/shared`) — TypeScript package scaffold.
  - `packages/storage` (`@noteboard/storage`) — TypeScript package scaffold depending on `@noteboard/shared`.
- **Root Config & Tooling**:
  - `package.json`: `workspaces: ["apps/*", "packages/*"]`, `packageManager: "npm@12.2.0"`, scripts (`dev`, `build`, `typecheck`, `test`, `lint`, `format`, `format:check`).
  - `turbo.json`: Task pipeline for `build`, `typecheck`, `lint`, `test`, and `dev`.
  - `tsconfig.base.json` & `tsconfig.json`: Strict shared TypeScript 6 base config (`strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUncheckedIndexedAccess`) and project references.
  - `eslint.config.js`: Flat ESLint config scoped for browser/React in `apps/web` and Node in server/CLI/packages.
  - `.prettierrc` & `.prettierignore`: Shared Prettier formatting config.
  - `INSTALL.md` & `harness-install.json`: Placeholders for Phase 3 zero-clone harness setup (existing `Agents.md` preserved untouched).
  - Baseline Vitest tests added in all 5 workspace packages.

## Verification
- `npm run build` (`turbo run build`) — 5/5 packages passed.
- `npm run typecheck` (`turbo run typecheck`) — 5/5 packages passed.
- `npm run test` (`turbo run test`) — 5/5 packages passed (5 tests).
- `npm run lint` (`eslint .`) — passed with 0 errors and 0 warnings.

## Next Steps
- **P1.2**: Define canonical Zod schemas and inferred TypeScript types in `packages/shared`.
- **P1.3**: Define `StorageAdapter` contract tests and implement `IndexedDbAdapter` in `packages/storage`.
- **P1.4**: Implement/share `NoteboardService` backed strictly by `@noteboard/storage`.
