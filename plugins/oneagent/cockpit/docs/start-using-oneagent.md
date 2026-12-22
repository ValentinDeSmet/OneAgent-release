# Start using OneAgent

This guide starts after OneAgent is installed in the GitHub Copilot app and its memory is ready. Open
OneAgent from the app; no command line is needed.

## Set up OneAgent

The first time it opens, and while one of them is missing, OneAgent asks for three settings in a
**Set up OneAgent** window. Each one is saved at once:

1. **Who you are**: your card in the memory. OneAgent proposes the person card named like this
   computer's account (**I am …**); choose another card, or type your name for a new one. The agent
   links you to your products and your work, and **Me** in the graph shows your perimeter.
2. **Your products**: tick the products you work on, or add them. Today, the filters and the agent's
   proposals start from them; the others stay in the memory. If you work on no product, as a project
   manager or a manager, tick **I don't work on a product**: everything in your memory is shown, and
   the step is done.
3. **Back up your memory**: a private GitHub repository keeps a copy of your memory (see
   [Back up your memory to GitHub](#back-up-your-memory-to-github)). **Not now** leaves it for later.

**Later** puts the window off until tomorrow; **Finish setup** in the top bar opens it again, and
**Settings → General** keeps every one of these settings. You can also tell the agent in the chat:
“I am Ana Martin, the PM of Home delivery and Click & Collect” sets your card and your products.

## Take the guided tour

Once the set-up is done, OneAgent offers a **guided tour**: why each page exists and how to use it,
part after part (Get started, Give context, Decide in the Inbox, Work on your topics, Everyday
helpers, Your memory and settings). Each page starts with the whole window, its icon lit in the
menu, then goes inside to its parts. The pictures show an example memory, not yours. Leave it
whenever you want: **Take the tour** in **Get started** on Today and in **Settings → General →
Guided tour** takes it again.

## Your first four steps

**Today** shows **Get started with OneAgent**, from your first document to your first topic:

1. **Give OneAgent your documents**: a product overview, a roadmap, meeting notes. **Ask the agent to
   read them** opens the chat, where you give your files, links or texts; or **ingest information**
   in the Inbox: a file, a text, a link, or what your tools hold. The agent reads each document and
   proposes what it learned.
2. **Review what the agent proposes** in the **Inbox**: topics, facts, people and links, each with
   the sentence it comes from. Nothing enters your memory until you accept it.
3. **Find your topics** in **Product → All topics**: a topic is a subject you manage on a
   product (a problem to solve, a request, an idea), with its step, its priority and its quarter.
4. **Work on a topic**: open one, mark its steps on the timeline, write its problem and solution
   in place, or **Ask the agent** about it.

Each step ticks itself once done. **Hide** puts the guide away; **Settings → General → Getting
started** shows it again.

## Know the main screens

- **Today** is your day: what waits on you, what you planned this quarter by priority, your tasks, who waits for an answer, what is new and the outcomes to follow, each with its action.
- **Memory graph** shows entities and how they are related, one level at a time: double-click
  a team, a product or a topic to see what it holds, and the **Level** bar (or Esc) to go back up.
- **Settings → General → My products**: tick the products you carry. In Product, Tasks and
  Notes, every filter and group by product shows only them: the work of other products gathers
  under **Other products**. The Memory page is for exploring, so it keeps every product; there
  **Me** with **Products only** in the graph's Filters shows only yours. Under each of your
  products, **Link a spec repository** gives the agent its product knowledge (briefs, PRDs,
  architecture): it reads it when it works on that product. A topic belongs to the product that holds it: the one
  it is scoped to, directly or through its feature; a product it only impacts “also concerns” it.
- **Product** (◆) is your work hub: your **topics**, the subjects you work on. There is one kind:
  each holds its problem, its solution, and what is good to know about it (asked by, promised to,
  waiting on, bug). Only the title is needed, and its step is read from what it holds (see
  [Topics and studies](product-work.md)). A sub-topic is a topic that is part of another one.
  Texts are shown as **Markdown**: titles, lists, tables, quotes, and code or JSON with its
  indentation and a **Copy** button. Click a text to write in it; **Markdown**, beside **Save**,
  shows it as it is kept, to add a column or paste code by hand.
  **draw a visual**, under a solution, has the agent draw a journey, an architecture or a screen in it.
  **All topics** opens first and lists every topic with its step, quarter, priority, impact, demand,
  effort and deadline (sort or filter any column, group by topic, product, good to know or quarter);
  **Filter** filters any field of a topic (quarter, deadline, priority, step, product, goal, who asked…),
  with the same filters on every page of topics;
  the **Board** shows every topic by step, on
  the same board as Tasks, with quick filters (**Your move**, **Stuck 14+ days**, **P1**, **Overdue**):
  drag a card between priorities to change its level; the **Matrix** places them by impact and effort
  (drag a topic to change both); the **Roadmap** plans each item in a quarter with a priority level
  (P1 to P4), the whole topic or its **Discovery** only, in two views with the same grouping, sort and filters: **Quarters**, a board you drag
  cards across, with the effort of each quarter against the capacity you set, and **Timeline**, where
  you move a bar or stretch its edges to set its start and end dates (the quarter follows the end
  date); **Goals** shows the outcomes you expect and the OKRs they support; **Shared sheets** follows the
  Google Sheets you share with another team (a sync sheet) or on a project (a follow-up sheet): the
  agent reads a sheet with your Google tools and OneAgent shows it as it is, each row with its topic;
  what changed on a followed row goes into its topic at once (their date becomes the deadline, a row
  late or delivered), rows that may have been renamed ask “same row?” (a sheet has no row ids) and you
  follow, link or set aside the other rows one by one; **Update the row**, on the row or on its topic,
  has the agent draft what to write on your rows only (the status, a comment, the date), you correct
  it, and the agent writes exactly those cells, stopping if someone changed one meanwhile. **Prepare the meeting** gives the agenda from the sheet and
  your items. A sheet follows a team, a project or a product; its meeting is optional, and a topic
  does not need a sheet. The **Filter** menu (good to know, product, priority) and the search stay the
  same from one view to the next. **Collect evidence** on a topic asks the agent to fetch what is
  new about it in your meetings, mail and chat since the last collection (see
  [Analyze and Inbox](analyze-and-inbox.md)). Every ✦ button first shows its message to the agent: edit
  it, then **Send to the chat**, or **Copy** it. New items proposed by the agent arrive in the Inbox,
  where you can change anything before accepting.
- **Tasks** is your linked work list.
- **Notes** keeps manual thoughts and open questions.
- **Inbox** holds information and changes that need your review, and, under **All documents**, every document you gave OneAgent with what was learned from it.
- **Settings** has one tab per area: General, Topic steps, Study templates, Memory types,
  Agent context and System.

## Keep OneAgent open beside Copilot

In the Copilot app on a Mac, the **Open in its own window** button, at the bottom of the menu, opens
OneAgent in a window of its own, to place next to the chat or on another screen. You can also ask in
the chat: “Open OneAgent in its own window”.

- You can close the OneAgent panel in Copilot: the window stays. It closes with the conversation that
  opened it, unless you are writing something in it.
- **Ask agent** still writes in that conversation. A link opens in your usual browser, and a Markdown
  file opens in Copilot.
- It comes back at the size and place you gave it. After an update, it opens again by itself.
- It needs Google Chrome or Microsoft Edge, and shows that browser's icon in the Dock.

## Save something useful

Choose the action that matches your need:

- For a quick thought or question, open **Notes**, write it in the box at the top (type **@** to link it to your work) and press ⌘↵; give your notes to the agent when you want.
- For an action, open **Tasks** and select **Add task**.
- For a meeting summary, document, feedback, or larger piece of information, open **Settings → Quick actions → Capture memory**.
- To give the agent a file, a text or a link, or to bring in your meeting notes, mail and chat from the Copilot app (with the Decathlon SDLC plugin), use **Ingest information** in the Inbox, or **Collect evidence** on a topic.
- To capture without leaving VS Code Chat, use `@memory /ingest` with pasted text, an attached file, selected editor text, or the open document.

Linking an entity is important. It tells OneAgent what the item concerns and makes entity filters and focused searches useful later.

## In Visual Studio Code

OneAgent also runs in Visual Studio Code: choose **File → Open Folder…**, select the folder that
contains the work you want OneAgent to remember, then click the **OneAgent** icon in the left activity
bar. By default, OneAgent keeps a separate local memory for each workspace and prepares it the first
time it opens. To use an existing memory across several product repositories, set **OneAgent: Config
Path** in VS Code **User Settings** to its absolute configuration path, then reload the window.

In VS Code Chat, select the OneAgent participant with `@memory`: `@memory /oneagent-help` lists the
guides, and a question after it (`@memory /oneagent-help How do I ingest a document from chat?`) gets
an answer from them, with a button that opens the most relevant guide inside OneAgent.

## Check that it worked

- A note appears in **Notes**.
- A task appears in **Tasks**.
- A capture appears in **Inbox → All documents**, with where its reading stands.
- The linked entity can show the new item in its detail panel.

Use the refresh button at the bottom of the OneAgent navigation bar if a recent change is not visible yet.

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
