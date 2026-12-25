# Integration design notes

## Notion
- OAuth authorization code flow; store tokens encrypted at rest.
- Let user choose which databases map to Projects, Tasks, Content Ideas or Notes.
- Keep external page/database IDs on mapped records.
- Process webhooks idempotently; verify event authenticity where supported.
- Start with user-triggered sync and clear status; add scheduled/background sync later.
- Define conflict rules before two-way sync. Never silently overwrite edits.

## GitHub
- OAuth or GitHub App installation.
- Subscribe to push, pull_request, issues and release events.
- Store normalized activity references, not entire repository contents.
- Allow users to choose repositories.
- Never send private code or logs to an AI provider without explicit consent.

## AI
- Use a provider interface so the user can configure a supported provider.
- Pass only user-selected source notes.
- Return structured drafts and source links.
- Keep approval and publishing separate.
