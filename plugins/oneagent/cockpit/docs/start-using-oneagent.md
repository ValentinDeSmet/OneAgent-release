# Start using OneAgent

This guide starts after OneAgent is installed. You only need an open folder in Visual Studio Code; no command line is required.

## Open your workspace

1. In Visual Studio Code, choose **File → Open Folder…**.
2. Select the folder that contains the work you want OneAgent to remember.
3. Click the **OneAgent** icon in the left activity bar.

By default, OneAgent keeps a separate local memory for each workspace. The first time it opens, it prepares that memory automatically.

To use an existing memory across several product repositories, set **OneAgent: Config Path** in VS Code **User Settings** to its absolute configuration path, then reload the window. Your notes and graph stay in that shared memory while the open folder identifies the product you are working on. This does not move or merge existing memories.

## Ask for help from VS Code Chat

Open VS Code Chat and select the OneAgent participant with `@memory`.

- Send `@memory /oneagent-help` to see the available guides.
- Add a question to receive an answer grounded in the bundled guides, for example:

  `@memory /oneagent-help How do I ingest a document from chat?`

The response includes a button that opens the most relevant guide directly inside OneAgent. This help command reads the documentation shipped with the extension; it does not need to search your workspace memory.

## Know the main screens

- **Today** is your day: what waits on you, your commitments this quarter by priority, your tasks, who waits for an answer, what is new and the outcomes to follow, each with its action.
- **Memory graph** shows entities and how they are related, one level at a time: double-click
  a team, a product or a work item to see what it holds, and the **Level** bar (or Esc) to go back up.
- **Settings → General → My products**: tick the products you carry. In Product, Tasks and
  Notes, every filter and group by product shows only them: the work of other products gathers
  under **Other products**. The Memory page is for exploring, so it keeps every product; there
  **Me** with **Products only** in the graph's Filters shows only yours. A work item belongs to the product that holds it: the one
  it is scoped to, directly or through its feature; a product it only impacts “also concerns” it.
- **Product** (◆) is your work hub: problems, requests, bugs, commitments and dependencies
  (what another team owes you, “waiting on them”), each following its workflow. **Waiting on me** shows what waits on your decision, in the order to take
  it, with why now and the action for each, and lets you triage in place the work items already
  in your memory; **All work items** lists every work item with its step, quarter, priority, impact, demand,
  effort and deadline (sort or filter any column, group by product, type or quarter);
  the **Board** shows every work item by phase, on the same board as Tasks: views **Board**, **My moves**,
  **By product** and **By priority**; columns by phase, priority, quarter or product, rows by product, type or priority;
  quick filters **Your move**, **Stuck 14+ days** (the days in the current phase), **P1** and **Overdue**. A card shows
  its type and priority, the step it is at (and **Your move** when it waits on you), its product, quarter, deadline,
  tasks done, ⏱ the days in its phase from 14, and who asked. **Not started** says how many items wait to be triaged
  and opens the first one; drag a card between priorities to change its level; the **Matrix** places them by impact and effort (drag a
  work item to change both); the **Roadmap** plans each item in a quarter
  with a priority level (P1 to P4), in two views with the same grouping, sort and filters:
  **Quarters**, a board you drag cards across, with the effort of each quarter against
  the capacity you set, and **Timeline**, where you move a bar or stretch its edges to set
  its start and end dates (the quarter follows the end date); **Goals** shows how you will
  know each problem is solved; **Shared sheets** follows the Google Sheets you share with another
  team (a sync sheet) or on a project (a follow-up sheet): the agent reads a sheet with your Google
  tools, OneAgent shows the new rows for you, what changed and what it changes (their date becomes
  the deadline, a row late or delivered), rows that may have been renamed (a sheet has no row ids:
  you confirm “same row?”) and rows gone from the tab; you decide, then **Send my updates** prepares
  the cells to write on your rows only (your step as their status word, a comment you wrote for the
  sheet), shows the conflicts when someone changed a cell meanwhile, and the agent writes exactly
  the cells you agreed to. **Prepare the meeting** gives the agenda from the sheet and your items.
  A sheet follows a team, a project or a product; its meeting is optional, and a work item does
  not need a sheet. The **Filter** menu (type, product, priority) and the search
  stay the same from one view to the next. A work item's page shows what was said, who asked,
  where it comes from and why (its **Source** link, and its row of a shared sheet with what is not
  in the sheet yet), then its **expected outcome** (what it will change once delivered
  and how you will measure it), then what to do now: a work item not started yet asks what it is
  (problem, request, bug or commitment) and which workflow it follows, then **Start**; once
  started, the step lists what is left. **How it got here** lists its evidence, newest first;
  **Collect evidence** there asks the agent to fetch what is new about it in your meetings, mail and
  chat since the last collection (see [Analyze and Inbox](analyze-and-inbox.md)). Its
  properties (state, type, product, who asked, quarter, priority, deadline, value, effort, links)
  sit in a column on the right, under the summary on a narrow screen: click a value to change it.
  Every ✦ button (triage, prepare the step, propose the why or the outcome) first shows its
  message to the agent: edit it, then **Send to the chat**, or **Copy** it. New items
  proposed by the agent arrive in the Inbox, where you check their type before validating;
  older items of the memory wait in **To triage**. **Settings → Product workflows** shows each
  workflow as cards, in reading order: turn an optional step off with its switch (items then go
  straight to the next step), or click a card to rename it, reword it, change who acts, turn a
  criterion off or choose the suggested study template. These are your settings, kept on top of
  the workflow, so a built-in one keeps OneAgent's improvements. **Edit as a graph** opens the
  canvas to change the steps and answers themselves; for a built-in workflow that makes your own
  copy. **Settings → Study templates** chooses the parts of each study template: untick a part
  you do not use, move them, add your own; the decision always ends a study. The same cards show
  on a work item, under **Whole workflow**, with where it stands and what is done.
- **Tasks** is your linked work list.
- **Notes** keeps manual thoughts and open questions.
- **Inbox** holds information and changes that need your review, and, under **All documents**, every document you gave OneAgent with what was learned from it.
- **Settings** has one tab per area: General, Product workflows, Study templates, Memory types,
  Agent context and System.

## Save something useful

Choose the action that matches your need:

- For a quick thought or question, open **Notes**, write it in the box at the top (type **@** to link it to your work) and press ⌘↵; give your notes to the agent when you want.
- For an action, open **Tasks** and select **Add task**.
- For a meeting summary, document, feedback, or larger piece of information, open **Settings → Quick actions → Capture memory**.
- To bring in your meeting notes, mail and chat from the Copilot app (with a Google tool available to the agent), use **Collect what’s new** in the Inbox, or **Collect evidence** on a work item.
- To capture without leaving VS Code Chat, use `@memory /ingest` with pasted text, an attached file, selected editor text, or the open document.

Linking an entity is important. It tells OneAgent what the item concerns and makes entity filters and focused searches useful later.

## Check that it worked

- A note appears in **Notes**.
- A task appears in **Tasks**.
- A capture appears in **Inbox → All documents**, with where its reading stands.
- The linked entity can show the new item in its detail panel.

Use the refresh button at the bottom of the OneAgent navigation bar if a recent change is not visible yet.

## A good first session

1. Add or confirm the main entities you work with.
2. Save one note or question.
3. Create one linked task.
4. Capture one useful document or summary.
5. Open **Today** to see what OneAgent brings together.

Next: [learn how a capture becomes trusted knowledge](capture-and-ingestion.md), or [understand entities and the graph](entities-and-graph.md).

## Back up your memory to GitHub

Your memory lives on this computer. To keep a copy you can restore on another one, ask the OneAgent agent “back up my memory to GitHub”, or open **Settings › GitHub backup › Set up** in the cockpit. You need no SSH key, token or command line:

1. **Create a private repository dedicated to the backup**: OneAgent opens GitHub with “oneagent-memory” proposed. Your usual account is fine; the backup gets its own repository, separate from your code.
2. **Install OneAgent Backup on that repository only** (“Only select repositories”). OneAgent can then reach this repository and nothing else on your account.
3. **Connect with a code**: OneAgent shows a short code; sign in on GitHub, type it and authorize. The connection is kept in the macOS Keychain, never in the memory.
4. **Pick the repository** from the list and how often to back up (every day is a good default).

OneAgent sends a first backup at once, then backs up automatically while a session is open, only when the memory changed. The card shows the last backup, the next one, and the reason of a failure. A public repository, or one that already holds other files such as code, is refused. A repository that is renamed, recreated or made public stops the backup instead of following it.

To recover the memory on a new computer: in the GitHub Copilot app, choose **restore from GitHub** when OneAgent asks you to set up a memory; connect with a code and pick the backup. Then turn the backup on again.

## Private memory and product repositories

Linked repositories are reference sources. Accepting a wiki proposal writes and indexes the page in your private memory; it no longer copies the page into a product repository. Adding a product does not generate wiki or BMAD folders in the linked clone. Existing projected files remain unchanged for explicit review.

The legacy wiki `sync` action is blocked. The development CLI can prepare, verify and restore a structured private archive with `memory export-private`, `memory verify-private` and `memory restore-private`; retention of cited evidence and Context Pack history is explicit. A future private backup repository is configured separately from products, and is never selected from entity links. The development CLI command `memory destinations` inspects these bindings without changing them. The development CLI also provides `memory preview-private` and `memory publish-private`: publication requires a verified private GitHub destination and the exact reviewed digest. The automatic GitHub backup above is built on this same verified publication. Local recovery backups remain available and are not intended for Git publication.

### External reference indexing (development CLI)

`reindex --entity repository:<id> --include bmad --branch main --json` selects a reference branch on its first successful scan. Later scans reuse that choice. The index retains historical citations, records Git provenance and local drafts, and marks confirmed missing documents without deleting their evidence. A failed or incomplete scan retains the previous index. Existing repository maintenance surfaces report a reindex failure until the initial branch is selected; this increment does not change their Git update policy. These changes are available in source and are not installed by editing the repository.
