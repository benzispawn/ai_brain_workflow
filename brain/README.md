# PR Review Brain

`brain/` is the version-controlled operational knowledge base. YAML and Markdown are the source of truth; `brain/runtime/brain.db` and reports are rebuildable generated state.

The workflow composes specialized tasks horizontally, while each task resolves its prompt, tools, data, and evaluation nodes vertically.

```mermaid
flowchart TD
 W[Pull Request Review Workflow] --> A[Architecture Task]
 W --> T[Testing Task]
 W --> S[Security Task]
 W --> M[Maintainability Task]
 W --> D[Documentation Task]
 A --> AP[Prompt + Rules]
 T --> TP[Prompt + Standards]
 S --> SP[Prompt + Standards]
 A --> AG[Aggregator]
 T --> AG
 S --> AG
 M --> AG
 D --> AG
 AG --> R[JSON and Markdown Reports]
```

Run `brain validate`, `brain index`, and `brain review --diff <file>`. Add a reviewer by adding a task node, prompt/data references, and an executor branch. Add deterministic rules as modular checks in `src/checks.ts`.

The default provider is deterministic fake mode. An external command provider can be used when the command reads the structured request from stdin and writes JSON findings to stdout:

```bash
brain review --provider command --command 'your-review-command' --diff tests/fixtures/security-regression.diff
```

The adapter enforces a timeout and output-size limit. Its input includes the assembled task prompt, diff, changed files, untrusted-content constraints, and the required finding schema.

The MVP uses a deterministic fake provider, bounded diff input, and local SQLite indexing. It does not execute tests, call hosted models, comment on GitHub, or modify source files.

GitHub Actions integration is provided in `.github/workflows/pr-review-brain.yml`. Add an `OPENAI_API_KEY` repository or organization secret to enable hosted reviews. Without that secret, the workflow runs deterministic checks only. Reports are uploaded as workflow artifacts; the workflow does not post comments or approve pull requests.

```mermaid
sequenceDiagram
 actor User
 participant CLI
 participant Loader
 participant Checks
 participant Provider
 participant Aggregator
 participant Store
 User->>CLI: brain review --base main --head HEAD
 CLI->>Loader: Resolve workflow graph
 CLI->>Checks: Run deterministic checks
 CLI->>Provider: Run specialized adapters
 Checks-->>Aggregator: Findings
 Provider-->>Aggregator: Findings
 Aggregator->>Store: Save reports and history
```
