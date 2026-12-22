# Analyze and Inbox

Analyze asks an agent to interpret saved source material. Inbox is the human review step that prevents suggestions from silently becoming trusted knowledge or graph changes.

## What Analyze does

For a note or capture, analysis can propose sourced information such as:

- a factual claim or insight;
- a decision;
- an open question;
- a task or a topic;
- a risk, metric, or relationship.

Each item should include an exact source excerpt. Analysis does not rewrite the original source.

Regular captures may be analyzed automatically when automatic curation is enabled. Notes are only analyzed when you give them to the agent (**Give it to the agent**, or **Give N notes to the agent** on the Notes page).

## How the Inbox works

1. **You give OneAgent a document**: meeting notes, a pasted text, a file or a Google Doc. It is kept as is; nothing is rewritten.
2. **The agent reads it** and proposes what it learned (topics, decisions, insights, tasks, links, new people…), each with the exact sentence it comes from and where it would go.
3. **You decide in the Inbox.** Accepted, it enriches the entity (a product, a topic…); refused, it stays in the document only. Page edits, new entities and links wait here too.

These three steps show at the top of the Inbox until you hide them with ×; **How it works** brings them back.

## Collect from your meetings, mail and chat

Instead of downloading a meeting report and giving it to OneAgent, ask the agent to fetch it. This works in the Copilot app when the agent also has a tool for your Google Workspace (for example the company plugin): OneAgent never reads your mail or chat itself, the agent does, and only on your request.

- **Ingest information**, at the top of the Inbox, gives the agent your context. **A document** takes a file (**Import a file**: OneAgent keeps a copy in the memory for the agent to read) or a text or a link (**Paste a text or a link**): a product vision, an org chart, a spec, meeting notes. Given alone, it is read alone; with sources ticked, the agent also searches them. Meetings, mail, chat and Drive are read from Google: the agent needs the Decathlon SDLC plugin in Copilot. Without a document, it looks for what concerns your work: your products, the items you follow, the people you work with. Without a subject the agent narrows the search by itself: the meetings you attended, mail written to you (lists, newsletters and notifications are set aside by their sender, unopened), chat direct messages and mentions. **About** can also target one product or one topic.
- **Collect evidence**, in **How it got here** on a topic, looks for that item only.

Both panels have the same settings:

- **Since**: by default, the last collection. Each source keeps its own date, so what was already searched is not read again and the agent spends less. A source never searched for this subject starts with the last 7 days (my work) or 30 days (an item). **7 days**, **30 days** or **Pick a date** search another period; documents already imported are still skipped.
- **Search in**: meetings (their Gemini notes), mail, chat, Drive.
- **Look for**: people, a chat space or mail thread link, words. The agent searches with them first, so it reads less. It is kept for the next collection of the same subject.
- **See the message** shows what goes to the agent; you can change it before **Send to the agent**.

The agent then works in the chat. It reads the subject line and first lines of everything, opens only what looks related, and keeps every document that brings something new (a decision, a request, a date, a figure, a risk, a commitment, someone’s position), with no fixed number. Before importing anything it shows you its list: what it found, opened and kept, each kept document with why, and what it left out grouped by reason. From the Inbox, the list has two groups: **possible new subjects** and documents that **add to items you follow**. You answer in the chat; only then does it import each kept document as it is (never a summary), analyse it, and record the collection, so the next one starts from there. While it works, the panel shows **Collecting · follow it in the chat**; **Cancel** clears that if nothing comes back.

A collected document shows where it comes from in the Inbox (meeting, mail thread, chat or document, with its date and people) and **Open the original ↗**. A possible new subject arrives as a proposed topic, never created on its own: **Review it →** opens it where you create it, attach it to an item you already follow, or refuse it. The same document is never imported twice; a thread with new messages brings only what is new.

## Find what needs review

The Inbox is split in two: the list on the left, the picked item on the right. Each proposal shows what it does to your memory, with its sign and colour: **↻ an update** of something that already exists (blue), **＋ something new** (green), **⇄ a link** (neutral). An update is never shown like a creation. The list is grouped by where things come from; the group changed last comes first, and each group lists its rows newest first:

- **Moved from Priorities**: the rows of the old Priorities page, each proposed as a topic with its priority and deadline. A row that is the same subject as an item you already have (the agent matches them, even with another title or language) is an update of that item; the others are new items. A row marked **≈** looks like an item you have: open it and choose **Add it to that one**, or create it on its own. These rows are left out when you accept the others at once. **Open the Inbox**, on the banner of **Waiting on me**, opens this group. Accepted, a row leaves Priorities and stays a task attached to its topic.
- **Read again**: the topics the agent sorted again into problem and solution at your request, shown with what changes.
- **Learned from your documents**: one row per document, with what was found in it (“2 decisions · 3 insights · 1 link”) and how much is decided.
- **Changes proposed by the agent**: page edits, graph changes, new topics, entities and links proposed outside a document.
- **Needs your help**: a reading the agent could not finish, explained in plain words.

Checks the agent did on its own and that bring nothing new to decide fold into one line, “N checks done automatically”; **See them** lists them and **Mark them all as seen** clears them. Documents already decided are in **All documents**; **Already decided**, at the bottom of the list, keeps the graph changes that come from no document.

### Find something in a long list

- **The groups, at the top**: **All**, then each group that holds something, with its number. Pick one to see only that group.
- **Search**: a title, a product, a person, a word of the text, or the original title of a document.
- **Filter**: by type (meeting, mail, new topic, update…), product, priority, and what is good to know (asked by, promised to, waiting on, bug). Several choices in one column add up; several columns narrow the list. Each choice shows below as a label: click it to remove it, or **Clear all**.
- **Sort**: by group (the usual order), newest first, oldest first, highest priority first, or by title. OneAgent keeps your choice.

While you search or filter, the numbers at the top count what matches, and **Accept the N shown** accepts only the rows you see.

### Always in English

Titles and content are in English, even when the meeting was in French. The exact quote stays as it was said, and the document keeps its own text; when its title was translated, the line under it shows the **original title**. If something written earlier is still in French, a line above the list says how many; **Put them in English** sends the request to the agent, which translates them without accepting or refusing anything. **Leave them** hides the line until there are more. My mission keeps the language of your one-to-one.

The Inbox has two views, at the top: **To decide**, described here, and **All documents**: every document you gave OneAgent, decided or not (see [All your documents](#all-your-documents)).

The first item opens beside the list. A document is reviewed there entirely. For a change proposed by the agent, ↗ on its row (or **Review in full ↗**) opens the full review window, with its formatted preview; closing it never accepts or rejects anything. On a narrow screen the list and the detail take turns; **← All** goes back to the list.

## Review what was learned

A document opens on the **topics** it brings, first: they are what you manage, and the rest of what it learned feeds them. **Topics from this document** lists each one (a new one, with its problem, the solution the meeting sketched and the people who asked, or an update of a topic you already have), and each is decided right there, without leaving the document: **✓ Create the topic** (or **✓ Update the topic**), **✕ Refuse**, or **✎ Correct**, which asks how, as on the other cards: **✦ Ask the agent** (write what is wrong; the agent reads the document again and the topic comes back in its place, marked **Corrected by the agent** with what it **Was**; leave **Remember it for the next documents** ticked to keep it as a rule) or **✎ Edit myself**, which unfolds it in its card as the agent understood it: change its title, product, quarter, priority, deadline, problem or solution in place, or say it is a topic you already have, then create it. For an update, **✎ Correct** shows each change it makes on your topic: write a text again, choose another quarter, priority, deadline or product, or **Leave out** a change (**Put it back** undoes it); what the topic already has stays. A topic chosen in the list on the left opens in its document, unfolded. When the meeting gave several possible solutions, each becomes a sub-topic; untick the ones you do not want. Everything the meeting says about it is filled in, and shown before you accept: the quarter, the deadline, the priority, the impact, the expected outcome, the value, the effort, the spec. The people who asked are linked when you accept, found by their name or created when your memory does not have them yet (their card from the same document is accepted with it).

Below come its cards, one per thing learned, which feed these topics or the product. Each card shows its type, the statement, the exact quote from the document, and where it goes: **Adds to** an entity, **Creates a link** between two entities, or **Creates the person** (or team, product…) when the memory does not have it yet.

- **✓ Accept**: the information enriches the entity, with the quote as its source. An accepted link is created between the two entities; an accepted new entity is created.
- **✕ Refuse**: it stays in the document only, and the agent does not propose it again.
- **✎ Correct**, in two ways:
  - **✦ Ask the agent**, for a larger correction: write what is wrong and how it should be, then **Send to the agent**. The message goes to the chat; the agent rewrites the card from the document and it comes back here, marked **Corrected by the agent**, with what it **Was**. Leave **Remember it for the next documents** ticked and the agent keeps your correction as a rule (a note titled “Curation rule: …”) that it follows on the next documents.
  - **✎ Edit myself**, for a quick fix: change the type, the statement, the details or the entity it adds to, then **Save and accept** or **Save**. The quote stays the source.
- A **link** card changes in place: pick another type in the sentence, **⇄ Swap** the direction, or change its two ends with **Correct**, then accept.

**Accept the N left** accepts every card not decided yet. Decided cards fold into a short list under the cards. **A** accepts, **C** corrects, **R** refuses and **↓** / **↑** move between cards, when no field has the focus.

When another document says the same thing, or the opposite, the card shows it: **Also said in** or **Says the opposite of**, with that document and what it says. Once both are accepted, you say whether they really match: **✓ Same fact** or **✕ Not the same**, **✓ They disagree** or **✕ No conflict**.

A decided card keeps two links:

- **History**: what happened to it, in words (proposed by the agent, corrected, accepted by you…).
- **Correct**: change its type, statement, details or entity, then **Save the correction**. Your version comes back above as a new card, marked **Corrects an accepted one** with what it **Was**: once you accept it, it replaces the old one. A refused card can be corrected the same way, to decide it again. A link or a new entity already changed the memory: correct it on its card in the memory.

### Use what you accepted

Under the decided cards, **Use what you accepted** puts the document to work, with the agent in the chat:

- **✎ Write a page from it**: pick the entity the page is about (the entities of this document are offered first), say what the page should say or leave out if you want, then **Ask the agent to write it**. The agent reads the current page, keeps what is still right and drafts the complete page from what you accepted. The draft comes to your Inbox, to read, change, then publish or not (see [Propose and edit a Markdown document](#propose-and-edit-a-markdown-document)). **Worth a page** shows when several documents or decisions now say things about the same subject.
- **⇄ Change the graph from it**: say what should change (a new feature, a link between two products…), or leave it empty and the agent proposes. The agent shows its plan in the chat, each change with the information behind it, and changes nothing before you agree.

When the chat cannot be opened, the message is shown to copy into it.

**▤ Read the notes** shows the document's text with what was learned highlighted in place, in the colour of its type. Click a highlight to go to its card; “see it in place”, under a quote, does the opposite. A quote that is no longer in the text is counted, not highlighted.

## Review change proposals

A change opens beside the list in plain words: a page edit shows only its changed lines (“2 lines changed · nothing else on the page moves”), a graph change lists its links, a new topic opens as what it holds and where it goes: its title (from the old Priorities page, with how it was written there), its **Problem**, its **Solution** and its **Impact**, each written where it is shown (click it, write, leave it; Esc gives it back), what is **Good to know** (asked by, promised to, waiting on, bug) and its steps, with the ones still in progress, **Where it goes** (product, project, who asked, quarter, priority, deadline, its documents and tickets), its **Context** folded (**Show all**), with its links as chips and its **Next action** apart, and **When you create it**, what accepting does. An update of a topic names the item (**Open it ↗**) and shows, field by field, what it has **now** and what it has **after**: added, replaced, or kept when yours stays. A row from the old Priorities page replaces the item's priority, quarter and deadline (it was your real follow-up); an update found in a document only fills what the item does not have yet. The item's step never moves. **Not the same after all?** creates a new item instead, titled as the row was written. **✓ Apply** or **✓ Accept** decides it; **✕ Refuse** on a graph change opens the full review, where a reason is required. Everything on a new topic can be changed right there, before you create it. What the document does not say stays empty. The words people said are kept with the item. After a conversion, **Read again by the agent** gathers your own items with their texts sorted; **Accept the …** takes them all at once.

A wiki page is optional. OneAgent should suggest one only when a durable synthesis is useful and accepted evidence supports it.

## When the agent needs your help

When the agent could not tell which product or team a document is about, it stops before proposing anything. The Inbox says so plainly: pick what the document is **mostly about**, add anything the agent should know, then **Ask the agent to continue**; what it learns then comes back as cards. **▤ Read the notes** shows the document; **Not worth it: dismiss** removes it from the Inbox.

When the chat cannot be opened, the message to the agent is shown instead, with **Copy**.

## All your documents

**All documents**, at the top of the Inbox, lists every document you gave OneAgent: meeting notes, pasted texts, files, collected mail and chat. Your personal notes and questions stay in **Notes**. The list has the same layout as **To decide**: the documents on the left, newest first and grouped by month, the picked one on the right.

Each row says where the document is: **Not read yet**, **The agent is reading it**, **Waiting to be read again**, **With the agent in the chat**, **N to review**, **N kept · M refused**, **Nothing proposed** or **Reading failed**, and how many times it was read. Search by title, kind or product; the chips keep only the documents to review, not read, being read, decided, failed or archived. **Last read before** keeps those the agent last read with an older version of OneAgent.

A document opens on what the agent learned from it, decided or not: what waits is decided here as in **To decide**, and the topics it brought are listed with what you decided. **Readings** lists each time the agent read it, newest first: the date, the version of OneAgent, the instruction you gave, and what that reading proposed (kept, refused, to review). **Archive it** sets aside a document that brought something; a document that brought nothing can be deleted.

### Read a document again

OneAgent improves: it may now propose things it could not before (topics with their problem and solution, the people who asked…). **↻ Read again** asks the agent to read a document once more:

1. Write, if you want, what it should do differently: “OneAgent can now propose topics with their problem and their solution: look for them, and say who asked.”
2. **Read it again**. The row shows **Waiting to be read again**, then the new proposals come to **To decide** and to the document.

The agent gets what it already proposed from the document and what you decided, your instruction, and what changed in OneAgent since it last read it (the headlines of the release notes). It proposes only what is new or better now: what you refused stays refused unless your instruction asks otherwise, and what you kept comes back as an update, never twice. A document never read is simply read (**Read it**).

### Read several documents again

**Select several**, at the top of the list, adds a box to each row; **Select the N shown** takes every document the search and the chips keep (for example all those last read before a version). **Read again…** opens the same instruction for all of them; each is read with what changed since its own last reading.

In VS Code the agent reads them one after the other. In the Copilot app, they go to the chat agent in one message.

## Propose and edit a Markdown document

You can also ask the agent directly: **“Propose a document in the Inbox for this entity; I want to review it before it is published.”** Resolve an existing entity first. This explicit drafting request does not require an accepted curation package.

1. The agent submits a complete Markdown draft to **Inbox**. The entity document remains unchanged.
2. Pick the **Document to validate** proposal to see its changed lines, then **Review in full ↗** to read its formatted preview and verify its private wiki target.
3. Select **Edit**, edit the Markdown, then **Save changes**. Saving changes only the proposal. You can also ask the agent to revise it.
4. Select **Validate** and confirm **Publish** to write the reviewed document into your private memory. Rejecting leaves the existing document intact.

Publication uses Markdown files and SQLite full-text search; no embedding service is needed. Replacing a page requires a complete document preserving relevant existing content. If the draft or target file has changed since review, publication is refused: reread and reconcile before preparing a new proposal. Failed saves preserve your local draft; uncertain writes are never replayed automatically. Full document access is required for editing and acceptance under a strict Context.

The same editor is shared by VS Code and Copilot. Company BMAD documents stay in their own repositories. A page drafted from a document uses only what you accepted from it (see [Use what you accepted](#use-what-you-accepted)).

## Understand the history

Reviewed, rejected, corrected, and superseded items remain available for provenance. Stale evidence is clearly marked and cannot be newly accepted as current.

If analysis fails, the saved note or capture remains intact. Check [Troubleshooting](troubleshooting.md), then give the note to the agent again, or open the document in **Inbox → All documents** and select **↻ Read again**.

For the earlier steps, see [From capture to trusted knowledge](capture-and-ingestion.md).
