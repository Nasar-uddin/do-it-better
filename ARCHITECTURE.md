# Architecture Overview

This project follows **Clean Architecture** inside the existing Vite + React + TypeScript setup, aligned with `Requirements.md` and `implementation_plan.md`.

## Layers & Dependency Rule

Dependencies strictly point **inward**:

```text
presentation  ->  application  ->  domain
infrastructure ------------------>  domain
```

| Layer | Directory | Responsibility | Allowed Imports |
| :--- | :--- | :--- | :--- |
| **Domain** | `src/domain/` | Core entities (`ActorRef`, `Workspace`, `ProjectSpace`, `Board`, `Column`, `NoteCard`, `AgentProposal`, `Comment`, `AuditLogEntry`, `DomainEvent`), typed domain errors, and the `StorageAdapter` port. | None (pure TypeScript) |
| **Application** | `src/application/` | Transport-agnostic `NoteboardService` orchestrating domain rules, optimistic locking, and safe agent-block appends. | `domain/` only |
| **Infrastructure** | `src/infrastructure/` | Concrete `StorageAdapter` implementations (`InMemoryStorageAdapter` baseline; ready for `IndexedDbAdapter`, `GoogleDriveAdapter`, `FirebaseAdapter`, REST) and seed data. | `domain/` only |
| **Presentation** | `src/presentation/` | React DI root (`AppServicesProvider`), hooks, shared UI primitives, and feature modules (`workspace`, `board`, `note-editor`, `handoff-inbox`, `settings`). | `application/`, `domain/` (`infrastructure/` only in the composition root) |

## Mapping to Future Monorepo Roadmap

When ready to add `apps/server` or `apps/mcp-cli`:
- `src/domain/` moves cleanly to `packages/shared`.
- `src/domain/ports/` + `src/infrastructure/storage/` move cleanly to `packages/storage`.
- `src/application/` is reused unchanged across the React PWA, REST API, and MCP server.
