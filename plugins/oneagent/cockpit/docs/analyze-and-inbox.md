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

## How the Inbox works

1. **You give OneAgent a document**: meeting notes, a pasted text, a file or a Google Doc. It is kept as is; nothing is rewritten.
2. **The agent reads it** and proposes what it learned (decisions, insights, requests, tasks, links, new people…), each with the exact sentence it comes from and where it would go.
3. **You decide in the Inbox.** Accepted, it enriches the entity (a product, a work item…); refused, it stays in the document only. Page edits, new entities and links wait here too.

These three steps show at the top of the Inbox until you hide them with ×; **How it works** brings them back.

## Collect from your meetings, mail and chat

Instead of downloading a meeting report and giving it to OneAgent, ask the agent to fetch it. This works in the Copilot app when the agent also has a tool for your Google Workspace (for example the company plugin): OneAgent never reads your mail or chat itself, the agent does, and only on your request.

- **Collect what’s new**, at the top of the Inbox, looks for what concerns your work: your products, the items you follow, the people you work with. Without a subject the agent narrows the search by itself: the meetings you attended, mail written to you (lists, newsletters and notifications are set aside by their sender, unopened), chat direct messages and mentions. **About** can also target one product or one work item.
- **Collect evidence**, in **How it got here** on a work item, looks for that item only.

Both panels have the same settings:

- **Since**: by default, the last collection. Each source keeps its own date, so what was already searched is not read again and the agent spends less. A source never searched for this subject starts with the last 7 days (my work) or 30 days (an item). **7 days**, **30 days** or **Pick a date** search another period; documents already imported are still skipped.
- **Search in**: meetings (their Gemini notes), mail, chat, Drive.
- **Look for**: people, a chat space or mail thread link, words. The agent searches with them first, so it reads less. It is kept for the next collection of the same subject.
- **See the message** shows what goes to the agent; you can change it before **Send to the agent**.

The agent then works in the chat. It reads the subject line and first lines of everything, opens only what looks related, and keeps every document that brings something new (a decision, a request, a date, a figure, a risk, a commitment, someone’s position), with no fixed number. Before importing anything it shows you its list: what it found, opened and kept, each kept document with why, and what it left out grouped by reason. From the Inbox, the list has two groups: **possible new subjects** and documents that **add to items you follow**. You answer in the chat; only then does it import each kept document as it is (never a summary), analyse it, and record the collection, so the next one starts from there. While it works, the panel shows **Collecting · follow it in the chat**; **Cancel** clears that if nothing comes back.

A collected document shows where it comes from in the Inbox (meeting, mail thread, chat or document, with its date and people) and **Open the original ↗**. A possible new subject arrives as a proposed request or bug, never created on its own: **Review it →** opens it where you create it, attach it to an item you already follow, or refuse it. The same document is never imported twice; a thread with new messages brings only what is new.

## Find what needs review

The Inbox is split in two: the list on the left, the picked item on the right. Each proposal shows what it does to your memory, with its sign and colour: **↻ an update** of something that already exists (blue), **＋ something new** (green), **⇄ a link** (neutral). An update is never shown like a creation. The list is grouped by where things come from; the group changed last comes first, and each group lists its rows newest first:

- **Moved from Priorities**: the rows of the old Priorities page, each proposed as a work item with its priority and deadline. A row that is the same subject as an item you already have (the agent matches them, even with another title or language) is an update of that item; the others are new items. **Open the Inbox**, on the banner of **Waiting on me**, opens this group. Accepted, a row leaves Priorities and stays a task attached to its work item.
- **From your shared sheets**: the updates the agent read from a shared sheet (“Updates from DKT FF sync”). It lists what the read found: the rows that are items you already have (with their type and title, to check), your new rows and what you wait on. **Review and apply ↗** opens their review in **Product → Shared sheets**, where you choose and apply them.
- **Learned from your documents**: one row per document, with what was found in it (“2 decisions · 3 insights · 1 link”) and how much is decided.
- **Changes proposed by the agent**: page edits, graph changes, new work items, entities and links proposed outside a document.
- **Needs your help**: a reading the agent could not finish, explained in plain words.

Checks the agent did on its own and that bring nothing new to decide fold into one line, “N checks done automatically”; **See them** lists them and **Mark them all as seen** clears them. **All**, **Learned**, **Changes** and **Needs you**, at the top, filter the list. **Already decided**, at the bottom of the list, keeps the reviewed documents and graph changes.

The first item opens beside the list. ↗ on a row (or **Review in full ↗**) opens the full review window, with every field, the graph change composer and the wiki decision. Closing it never accepts or rejects anything. On a narrow screen the list and the detail take turns; **← All** goes back to the list.

## Review what was learned

A document opens on the **work items** it brings, first: they are what you manage, and the rest of what it learned feeds them. **Work items from this document** lists each one (a new problem with the solutions the meeting sketched and the people who asked, or an update of an item you already have); **Review →** opens it to decide. A problem proposed with its solutions is created with them, each at Candidate and addressing it; untick a solution you do not want. The people who asked are linked when you accept, found by their name or created when your memory does not have them yet (their card from the same document is accepted with it).

Below come its cards, one per thing learned, which feed these work items or the product. Each card shows its type, the statement, the exact quote from the document, and where it goes: **Adds to** an entity, **Creates a link** between two entities, or **Creates the person** (or team, product…) when the memory does not have it yet.

- **✓ Accept**: the information enriches the entity, with the quote as its source. An accepted link is created between the two entities; an accepted new entity is created.
- **✕ Refuse**: it stays in the document only, and the agent does not propose it again.
- **✎ Correct**, in two ways:
  - **✦ Ask the agent**, for a larger correction: write what is wrong and how it should be, then **Send to the agent**. The message goes to the chat; the agent rewrites the card from the document and it comes back here, marked **Corrected by the agent**, with what it **Was**. Leave **Remember it for the next documents** ticked and the agent keeps your correction as a rule (a note titled “Curation rule: …”) that it follows on the next documents.
  - **✎ Edit myself**, for a quick fix: change the type, the statement, the details or the entity it adds to, then **Save and accept** or **Save**. The quote stays the source.
- A **link** card changes in place: pick another type in the sentence, **⇄ Swap** the direction, or change its two ends with **Correct**, then accept.

**Accept the N left** accepts every card not decided yet. Decided cards fold into a short list under the cards. **A** accepts, **C** corrects, **R** refuses and **↓** / **↑** move between cards, when no field has the focus.

**▤ Read the notes** shows the document's text with what was learned highlighted in place, in the colour of its type. Click a highlight to go to its card; “see it in place”, under a quote, does the opposite. A quote that is no longer in the text is counted, not highlighted.

## Review change proposals

A change opens beside the list in plain words: a page edit shows only its changed lines (“2 lines changed · nothing else on the page moves”), a graph change lists its links, a new work item opens as what it is and where it goes: its title, written in place (from the old Priorities page, with how it was written there), its type as chips that say where it starts, **Where it goes** (product, project, who asked, quarter, priority, deadline), its **Context** folded (**Show all**), with its links as chips and its **Next action** apart, and **When you create it**, what accepting does. An update of a work item names the item (**Open it ↗**) and shows, field by field, what it has **now** and what it has **after**: added, replaced, or kept when yours stays. A row from the old Priorities page replaces the item's priority, quarter and deadline (it was your real follow-up); an update found in a document only fills what the item does not have yet. The item's step never moves. **Not the same after all?** creates a new item instead, titled as the row was written. **✓ Apply** or **✓ Accept** decides it; **✕ Refuse** on a graph change opens the full review, where a reason is required. A new work item's type (**It is a**) and title change right there, before **✓ Accept as …**. Accepted as a problem, a request keeps the message and the person who said it as the problem's first request, in their words: they get an answer when the problem is decided. A question or a complaint without a specific solution asked for is usually a problem, not a request.

A wiki page is optional. OneAgent should suggest one only when a durable synthesis is useful and accepted evidence supports it.

## When the agent needs your help

When the agent could not tell which product or team a document is about, it stops before proposing anything. The Inbox says so plainly: pick what the document is **mostly about**, add anything the agent should know, then **Ask the agent to continue**; what it learns then comes back as cards. **▤ Read the notes** shows the document; **Not worth it: dismiss** removes it from the Inbox.

When the chat cannot be opened, the message to the agent is shown instead, with **Copy**.

## Propose and edit a Markdown document

You can also ask the agent directly: **“Propose a document in the Inbox for this entity; I want to review it before it is published.”** Resolve an existing entity first. This explicit drafting request does not require an accepted curation package.

1. The agent submits a complete Markdown draft to **Inbox**. The entity document remains unchanged.
2. Pick the **Document to validate** proposal to see its changed lines, then **Review in full ↗** to read its formatted preview and verify its private wiki target.
3. Select **Edit**, edit the Markdown, then **Save changes**. Saving changes only the proposal. You can also ask the agent to revise it.
4. Select **Validate** and confirm **Publish** to write the reviewed document into your private memory. Rejecting leaves the existing document intact.

Publication uses Markdown files and SQLite full-text search; no embedding service is needed. Replacing a page requires a complete document preserving relevant existing content. If the draft or target file has changed since review, publication is refused: reread and reconcile before preparing a new proposal. Failed saves preserve your local draft; uncertain writes are never replayed automatically. Full document access is required for editing and acceptance under a strict Context.

The same editor is shared by VS Code and Copilot. Company BMAD documents stay in their own repositories. Automatic source analysis still requires accepted observations before proposing a wiki synthesis.

## Understand the history

Reviewed, rejected, corrected, and superseded items remain available for provenance. Stale evidence is clearly marked and cannot be newly accepted as current.

If analysis fails, the saved note or capture remains intact. Check [Troubleshooting](troubleshooting.md), then run **Analyze note**, **Curate**, or **Curate Pending Captures** again.

For the earlier steps, see [From capture to trusted knowledge](capture-and-ingestion.md).
