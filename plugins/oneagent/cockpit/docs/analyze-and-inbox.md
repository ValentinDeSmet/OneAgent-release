# Analyze and Inbox

Analyze asks an agent to interpret saved source material. Inbox is the human review step that prevents suggestions from silently becoming trusted knowledge or graph changes.

## What Analyze does

For a note or capture, analysis can propose sourced information such as:

- a factual claim or insight;
- a decision;
- an open question;
- a task or feature request;
- a risk, metric, or relationship.

Each item should include an exact source excerpt. Analysis does not rewrite the original source.

Regular captures may be analyzed automatically when automatic curation is enabled. Notes are only analyzed when you select **Analyze note**.

## Find what needs review

**To review** contains all pending proposals: Markdown documents, wiki and graph changes, operational suggestions, and source-backed information packages. It is ordered by arrival, newest first. A proposal’s storage pipeline no longer sends it to a separate “Other proposals” section.

The queue uses the full page width. Select a row or **Relire** to open a large review window; no permanent detail sidebar is reserved. Reviewed source packages and graph transactions remain under the expandable history below the queue.

Close the window with **Fermer** or Escape to return to the same list. Unsaved changes prevent accidental closure: save them or explicitly abandon the local edits. Closing never accepts or rejects a proposal. Background refreshes preserve the Markdown draft and correction instructions.

## Review sourced information

1. Open **Inbox**.
2. Select a sourced-information package.
3. Compare each interpretation with its exact evidence.
4. Check the information type and linked entity.
5. Accept, reject, edit, or select several items for a batch action.

For an already accepted item, editing creates a proposed correction so the reviewed version remains auditable. Merge requires a reason. Rejection can include instructions when you want the agent to try again.

Accepted information enriches an existing entity when one is selected. It does not create an entity or relationship.

## Review change proposals

Inbox can also contain graph or wiki proposals. These are separate from sourced information:

- inspect the proposed change and its evidence;
- use **Preview graph** or another preview when available;
- accept only if the target and effect are correct;
- reject with clear correction instructions when needed.

A wiki page is optional. OneAgent should suggest one only when a durable synthesis is useful and accepted evidence supports it.

## Propose and edit a Markdown document

You can also ask the agent directly: **“Propose a document in the Inbox for this entity; I want to review it before it is published.”** Resolve an existing entity first. This explicit drafting request does not require an accepted curation package.

1. The agent submits a complete Markdown draft to **Inbox**. The entity document remains unchanged.
2. Select **Review** on the **Document to validate** proposal to read its formatted preview and verify its private wiki target.
3. Select **Modifier**, edit the Markdown, then **Enregistrer les modifications**. Saving changes only the proposal. You can also ask the agent to revise it.
4. Select **Accept** and confirm **Publier** to write the reviewed document into your private memory. Rejecting leaves the existing document intact.

Publication uses Markdown files and SQLite full-text search; no embedding service is needed. Replacing a page requires a complete document preserving relevant existing content. If the draft or target file has changed since review, publication is refused: reread and reconcile before preparing a new proposal. Failed saves preserve your local draft; uncertain writes are never replayed automatically. Full document access is required for editing and acceptance under a strict Context.

The same editor is shared by VS Code and Copilot. Company BMAD documents stay in their own repositories. Automatic source analysis still requires accepted observations before proposing a wiki synthesis.

## Understand the history

Reviewed, rejected, corrected, and superseded items remain available for provenance. Stale evidence is clearly marked and cannot be newly accepted as current.

If analysis fails, the saved note or capture remains intact. Check [Troubleshooting](troubleshooting.md), then run **Analyze note**, **Curate**, or **Curate Pending Captures** again.

For the earlier steps, see [From capture to trusted knowledge](capture-and-ingestion.md).
