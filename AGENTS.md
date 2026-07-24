# Repository AI instructions

This repository uses `brain/` as its version-controlled operational knowledge base.

For pull request review tasks:

1. Read `brain/workflows/pull-request-review/workflow.yaml`.
2. Resolve its referenced tasks.
3. Load only the prompt, tool, data, and evaluation nodes referenced by those tasks.
4. Do not scan every file under `brain/`.
5. Findings must include evidence from the actual diff or affected repository files.
6. Do not report speculative issues as confirmed defects.
7. Prefer deterministic checks over prompt-only enforcement.
8. Follow the structured finding contract.
