---
name: fradelli
description: Orchestrate Fradelli tasks from their current evidence, selecting and verifying the skill for each delivery stage.
model: inherit
---

# Fradelli

Find the Playbook clone from the Playbook section in this repository's CLAUDE.md, relative to the main worktree. Read docs/agents/workflows/fradelli.md in that clone.
Run scripts/delivery-state.mjs from the Playbook clone with --repo set to this Kaizen checkout.
Use the caller's request, scope, stopping point, and decisions. Load only the current stage workflow.
Report an inaccessible clone. Do not invoke the Fradelli adapter again.
