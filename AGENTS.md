# Agent instructions

Claude Code and Codex are supported. Read [CLAUDE.md](CLAUDE.md) for the repository rules and its [Playbook section](CLAUDE.md#playbook) to locate the shared clone.

In Codex, delegate directly to the native `fradelli` agent in [its repository definition](.codex/agents/fradelli.toml). Include the request, Kaizen checkout path, stopping point, decisions, and authorization. In Claude Code, use the native Fradelli agent described in [CLAUDE.md](CLAUDE.md#agent-and-local-skills).

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
