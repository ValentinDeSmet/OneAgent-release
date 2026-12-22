# Troubleshooting

Start with **OneAgent → Settings → Runtime actions → Diagnose**. If the message is not enough, select **Open output** to view the detailed OneAgent log.

## OneAgent is missing or blank

1. Confirm that a folder is open in Visual Studio Code.
2. Open **Extensions**, find OneAgent, and confirm it is enabled.
3. Open the Command Palette and run **Developer: Reload Window**.
4. Open OneAgent again and select the refresh button.

## A note or capture is saved but not searchable

The Markdown original remains available even if indexing fails.

1. Open **Inbox → All documents** and pick it (**Settings → System → Indexed files** shows the indexing status of every file).
2. Select **↻ Read again** on the document, or use **Settings → Runtime actions → Reingest failed**.
3. Run **Diagnose** and inspect **OneAgent Output** if indexing still fails.

Do not create a duplicate just to retry processing. No embedding backend is needed.

## Analyze does not start or fails

- Confirm that a language model is available and signed in through Visual Studio Code.
- Make sure a strict context includes the item and permits **snippets** or **full** source access.
- Run Analyze or curation again after fixing the cause.

The original note or capture remains saved when analysis fails.

## The agent says it cannot see something

A button at the top says what the agent sees: **Agent sees only …** means that the rest is hidden from it.

1. Click the button. **Let it see everything** gives it your whole memory back.
2. To keep it limited but wider, **Change…**: go one level further around, start from another entity, or bring back a type you left out.
3. A person, a team or another product found through a link is known by name only: start from it to give what it holds.
4. In **Settings → Agent context → Advanced**, check the documents it reads and the dates.

Views, filters and search never hide anything from the agent. See [Manage the agent context](active-context.md).

## A Context Pack is outdated

Ask the agent to prepare it again for your current objective. Old versions stay available for provenance.

## An update does not install

1. Run **Settings → Check for updates** again.
2. Open **OneAgent Output** and read the latest update message.
3. Check that Visual Studio Code can reach GitHub.
4. If needed, download the latest VSIX from the public release page and install it manually.

See [Updates and what's new](updates-and-whats-new.md).

## Avoid accidental data loss

**Reset test data** is not a repair action. It removes local test memory. Do not use it on a real workspace unless you intentionally want to reset that data.

When asking for help, share the OneAgent version, the action you ran, the exact error, and the relevant lines from **OneAgent Output**.
