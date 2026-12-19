Project requirements is on `Requirements.md` and implentation plan is on `IMPLEMENTATION.md` and architecture is on `ARCHITECTURE.md`. Always refer to these files for implementation details.

## Core Principles
- **Before you Start** Think before you code. If you have any questions or query or doubts, ask me and wait for my response.
- **Minimalism:** Write the simplest, most readable code that solves the problem. Avoid premature abstractions, unnecessary dependencies, and speculative features.
- **Scope Discipline:** Modify only files directly relevant to the task. Do not refactor unrelated code, change formatting in untouched sections, or rename existing public APIs unless explicitly requested.
- **Root-Cause Fixes:** Fix underlying issues rather than applying superficial workarounds or suppressing errors/warnings.

## Workflow
- **Inspect First:** Read existing code, types, and neighboring files before writing code to match established patterns, naming conventions, and architecture.

## Code Quality & Safety
- **Explicit Error Handling:** Handle edge cases and errors explicitly; never leave empty `catch` blocks or silently swallow exceptions.
- **Type Safety:** Maintain strict typing. Avoid `dynamic`, unsafe type casts, or disabling compiler/linter checks unless strictly justified with a brief comment.
- **Security:** Never hardcode secrets, API keys, or credentials. Sanitize external inputs and follow parameterized query patterns.
- **Self-Documenting Code:** Favor clear variable and function names over excessive comments. Add comments only to explain *why* non-obvious decisions were made.

## Communication
- Keep explanations concise. Summarize what changed, why, and how it was verified.
- If requirements are ambiguous or have major architectural trade-offs, state your assumptions or ask before implementing.