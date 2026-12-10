# Notes and questions

Use **Notes** to get a thought out of your head right away, even half-formed: an idea, a point to clarify, a reminder, a question that should not be lost. The agent reads your notes later, proposes in the **Inbox** what to keep in your memory and links each note to the work it concerns.

Notes are yours. In the chat, the agent creates one only when you ask for a note. When you ask it to record, remember or keep something for later (“enregistre ces problématiques dans OneAgent”), it saves a **document** instead, analyses it at once and its suggestions wait in the **Inbox**: once accepted, they are part of the memory the agent reads later. If the agent created a note by mistake, ask it to turn the note into a document: it leaves Notes and is analysed.

## Write a note

1. Open **Notes** and click the box at the top: *What's on your mind?*
2. Write the first line: it becomes the title. Press Enter to write the rest, if you want.
3. Type **@** to link a product, a work item, a person or anything in your memory: ↑ ↓ to choose, Enter or Tab to link. Under the text, **Looks related** suggests what your note names; click one to link it. A note without a link is fine: the agent finds what it concerns.
4. Choose **Note** or **Question**. **Show in Today** brings a note back to Today; a question stays in Today until it is answered.
5. Select **Save note** or press ⌘↵ (Ctrl+Enter). The box empties and stays ready for the next thought.

The box keeps what you write when you leave the page. **⤢** opens the note in a larger window; **Clear** empties the box. Saving stores the note locally and indexes it for search; it does not send it to the agent.

In VS Code Chat, use `@memory /note Your note text` to save a note immediately. In Agent mode, ask to save a note in OneAgent Notes; the **Create OneAgent Note** tool can link it to an existing entity when you name one. Both paths show the note in **Notes**, waiting for the agent. A strict context requires full source access; with several selected entities, name the entity the note is about.

## Give your notes to the agent

- At the top of the page, **Give N notes to the agent** gives it every note it has not read yet. In a note, **Give it to the agent** gives only that one.
- The agent reads each note and proposes in the **Inbox** what to keep: something new (＋), an update of what you already have (↻), a link (⇄). It also links the note to the work it concerns. Nothing enters your memory before you accept it.
- When OneAgent cannot read notes itself (in the GitHub Copilot app, for example), it hands them to the agent of the conversation: the note shows **With the agent in the chat**.

## Follow a note

The page groups notes by where they are:

- **Waiting for the agent**: not read yet. **Changed since it was read** means you edited it after the agent read it; **Not read: give it again** means the reading failed.
- **In the Inbox**: read by the agent; **2 of 4 to review** says how many of its proposals wait for your decision. **Open the Inbox →** shows them.
- **Filed**: everything decided; **3 kept** says what entered your memory. The note stays as you wrote it, and what was kept points back to it.
- **Archived**: out of the way, still searchable, under the **Archived** tab.

The tabs show one group, or **Questions** only. The search reads titles, text, links and tags; **About** shows the notes linked to one entity, or those **Not linked yet**; among products it lists only yours, and **Other products** gathers the notes about the others.

## Open a note

Select a note to open it in a large window:

- **What the agent took from it** lists each proposal it made from the note, with **✓ Accepted**, **✕ Refused** or **To review**; **Review the N left in the Inbox** opens them.
- **About** shows what the note is linked to: remove a link with ×, add one with **Link to your work…**.
- **Where it is** shows its path: written, read by the agent, decided in the Inbox, filed.
- **Ask the agent about it** opens the chat with this note.
- **Mark answered** closes a question; **To highlight in a one-to-one** keeps it for your career notes; **Archive** puts the note away; **Restore** makes an answered or archived note active again.

Refreshes keep what you are writing; **Close** or Escape protects unsaved changes. The window closes once the note is saved; an error leaves your text in place.

If you change a note after the agent read it, give it again so that what it learned follows your changes. The earlier proposals are kept as history.

If saving succeeds but indexing reports a problem, your note is still safe locally. Fix the local search service and reingest it rather than recreating it.

See [Analyze and Inbox](analyze-and-inbox.md) for review and [Tasks and Today](tasks-and-today.md) for daily follow-up.
