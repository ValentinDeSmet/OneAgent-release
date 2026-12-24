# Changelog

## 0.1.199

- Copilot 0.6.76 and VS Code 0.1.199: **the agent follows OneAgent's rules more closely.** The rules that always hold are now also given to Copilot in a rule file, the guides for topics and for documents are about a third shorter, and each field of a topic says what it is for. When the agent gets something wrong, it is told everything to correct at once. After the update, start a new conversation in Copilot.
- **A document is filed under what it is about**, by itself, as soon as the agent proposes something from it. A document that had no product no longer ends as “failed”.
- **Faster with a large memory.** Only the pages that changed are read again: opening a memory of 1,000 entities takes about 20 ms instead of 180. The list of topics the agent reads is about ten times shorter.
- **What no longer exists is gone**: the conversion of older memories, what was left of the Priorities page, and the older workflows. A memory or a backup last opened before 0.1.193 has to be opened once with 0.1.198 first; Product says so when it finds one. Tasks that came from Priorities show as ordinary tasks, and **Accept all** leaves the Inbox with the two groups that used it.

## 0.1.198

- Copilot 0.6.75 and VS Code 0.1.198: **what is linked to something no longer waits in To sort.** On the graph, a person without a team shows in the topic they asked for, or between the two products they work with, and a task shows in the topic it is about. The right column says why it is there, and that a person has no team yet. **To sort** keeps only what no link can place, such as a topic without a product. What the agent sees does not change.
- **The legend is back** at the bottom of the graph: the colour and the shape of each type you are looking at. Click a type to hide it, click it again to bring it back; **Colours and shapes…** is beside it.
- **⋯ Display**: the button that sets how the graph is drawn now has a frame and its name.
- **A search result opens where it lives.** On the graph, choosing a result kept at another level could open an empty “No selection” window; the graph now takes you to it.

## 0.1.197

- Copilot 0.6.74 and VS Code 0.1.197: **the texts of a topic are shown as Markdown**, for the problem, the solution and the studies, in the Inbox too: titles, tables, quotes, check boxes and code. **JSON gets its indentation and its colours**, even when it was pasted without them, and **Copy** takes it. The topics you already have show this way, there is nothing to do.
- **Written where they are shown**, tables and code included: paste Markdown, a table or JSON and it takes its shape; Tab goes to the next cell of a table and adds a line at the end. **Markdown**, beside Save, shows the text as it is kept, to write it by hand. Save stays in sight under a long text, and a text can hold 200,000 characters instead of 20,000.
- **Visuals in a topic.** **draw a visual**, under a solution, or a sentence in the chat (“draw the customer journey of this topic”), has the agent draw a journey, an architecture, a before and after or the mockup of a screen right in the text, in OneAgent's colours, light or dark. Click it to see it in large, **change it** asks the agent for a change. A visual runs no program and loads nothing from the Internet.

## 0.1.196

- Copilot 0.6.73 and VS Code 0.1.196: **OneAgent in its own window, beside Copilot.** On a Mac, **Open in its own window**, at the bottom of the menu, or “Open OneAgent in its own window” in the chat, opens all of OneAgent in a separate window. You can then close its panel in Copilot: the window stays as long as the conversation. **Ask agent** still writes in that conversation, links open in your usual browser, and the window comes back at the size and place you gave it. It needs Google Chrome or Microsoft Edge.
- **Choose what the agent sees, on the graph.** The **Agent sees everything** button starts it: pick where to start (a product, a topic, a person), how far around it, then what to leave out, with the graph's own filters and one search. The graph shows what the agent will see in colour and the rest pale, and nothing changes before **Apply**. When the agent does not see everything, the button says it on every page.
- **Looking never changes what the agent sees.** Views, filters, search and clicks on the Memory page are only for you.
- **Hidden from the agent really is hidden**: topics, information to collect, what waits to be sorted, shared sheets and memory checks no longer list what you left out.
- **Simple or detailed graph**, in the **⋯** menu of the graph, and **Ask the agent to place them** on **To sort**: the agent looks for where each one belongs and proposes it in the Inbox.

## 0.1.195

- Copilot 0.6.72 and VS Code 0.1.195: **a memory that no longer opened opens again.** If you saw “Choose a OneAgent JSON or YAML configuration file”, a quote in the description of a team, a domain or a product was the cause: OneAgent added backslashes to it at each save, until its configuration file was too big to be accepted. Texts are now kept exactly as you write them, and a damaged memory repairs itself the next time it opens: there is nothing to click.
- **The entity card** replaces the memory card. A person, a product, a team, a goal or an insight now has a card that looks like a topic's page, and **what it is linked to shows once**: a product linked to someone in three ways is one line, with its reason and **+2** to see the others.
- **A block shows only when it has something to say**, and its title says why it is there. A developer's card has no topics; the card of someone who asks for things starts with **What Zoé asked for**; a product's card shows its topics first, then its risks, questions and decisions.
- From the card, **Ask the agent** opens a question with the name already written, a document opens in the Inbox with what was learned from it, and a team or a manager that is not known can be added in one click.
- A goal's progress bars show the real progress of each key result, and the lines of a topic's **⋯** menu no longer look like large buttons.

## 0.1.194

- Copilot 0.6.71 and VS Code 0.1.194: **the agent behaves the same way for the same request.** Its instructions were one long guide; they are now nine short ones, one per kind of work (set-up, searching the memory, recording a document, collecting, topics, planning, shared sheets, the graph, your mission), and it reads only the one it needs. Each button of the cockpit tells it which one to follow.
- **A subject goes through the Inbox first.** When you tell the agent that someone asked you something (“Claire asked me for the slot API by Friday”), it records what you said and proposes the topic in the Inbox, with who asked, their words and the deadline: you validate it in one click instead of correcting a topic afterwards. Ask it to create the topic and it creates it at once.
- **One way to show what the agent proposes** after reading a document: the topics first, then what feeds them, numbered, then the people to add, and what waits in the Inbox.
- **The old Priorities page is gone**, with its tab in the Copilot app and its agent tools. Rows still there are moved to your topics from the banner on Product, as before.
- **Filter on any field of a topic**: one **Filter** on All topics, Board, Matrix, Roadmap and Goals, by quarter, what the quarter commits to, deadline, priority, impact, effort, step, product, goal, shared sheet, who asked, what is good to know… The Matrix goal and quarter choices moved into it. The menu says what each field means: the **quarter** is when you plan to do it, the **deadline** the date it must be done by.
- **A quarter can commit to the discovery only.** In a topic's Quarter menu, **What this quarter commits to**: the whole topic, or its **Discovery**. A Discovery tag shows on the cards and lists, its effort is not counted in the quarter's capacity, and the agent fills it when a document says “discovery in Q1, delivery in Q2”.
- **Shared sheets show the sheet as it is**, row by row, each with what it is in OneAgent: the topic it follows, **Looks like** a topic you have, **Not followed**, or **Set aside**. Reading a sheet puts nothing in the Inbox: what changed on a followed row goes into its topic at once, marked **from the sheet** (never its quarter or priority). **Update the row**, on the row or on its topic, has the agent draft what to write on your row; you correct it, and it writes only those cells.
- **An accepted task becomes a task.** When you accept, in the Inbox, something you must do yourself, it shows on the Tasks page, linked to what it is about, with its document as source. Tasks accepted before are added once.
- **Correct** on a topic proposed from a document asks how, as on the other cards: tell the agent what is wrong, or edit it yourself; on an update, you can change or leave out each change first.
- **✦ Ask the agent**, beside *To assess* on the Matrix, leaves a topic there when its documents do not say its impact or effort, for you to place, instead of asking you for more.

## 0.1.193

- Copilot 0.6.70 and VS Code 0.1.193: **work items are now called topics.** A topic is what you prioritise and move forward: its problem, its solutions, its planning and what is good to know. The name changes everywhere: the pages, the Inbox, the agent and the memory itself. Your memory is converted by itself the first time OneAgent opens it after the update, after a verified copy beside it: there is nothing to click. If the conversion fails, the memory stays as it was, Product says why, and the next start tries again. Old links to your items keep opening the right topic.
- **Product opens on All topics.** The *Waiting on me* tab and the counter bar above the list (Your move, To answer, Overdue…) are gone. **All in Product →** on Today still opens the topics waiting on you, as a **Waiting on you ×** chip you can remove.
- **Set up OneAgent in a minute.** Until it knows who you are, your products and your backup, a **Set up OneAgent** window asks for them, one step at a time. **I don't work on a product** ends the products step. **Later** hides it until tomorrow, and **Finish setup** at the top shows what is left.
- **Get started with OneAgent** on Today walks you through your first documents, the Inbox, All topics and a topic, with **Take the tour**. Hide it when you are done; **Settings → General → Getting started** brings it back.
- **A guided tour of OneAgent**, page by page, with pictures of an example memory: chat or interface, giving your context, the Inbox, topics, Roadmap and Matrix, Notes, Tasks, My mission, the memory and Settings. Each page is shown whole first, then part by part. It opens once after your first set-up; **Settings → General → Guided tour** or **Take the tour** opens it again.
- **Ingest information** replaces *Collect what's new* at the top of the Inbox: give the agent a file (**Import a file**), a text or a link (**Paste a text or a link**), a vision, an org chart, a spec or meeting notes, or have it look in your meetings, mail, chat and Drive (with the Decathlon SDLC plugin in Copilot).
- **A spec repository for each product**: under each of your products in **Settings → General → My products**, **Link a spec repository** gives the agent its product knowledge (briefs, PRDs, architecture), read when it works on that product.
- **Topics from a document are decided where they are.** Each topic the agent proposes from a document now has **Create the topic** (or **Update the topic**), **Correct** and **Refuse** on its card, without leaving the document. **Correct** unfolds the topic in its card: title, product, planning, problem and solution, or say it is a topic you already have. A topic chosen in the list opens in its document, unfolded.
- **Ask the agent** on a topic starts with the topic and your question, instead of asking for a summary.

## 0.1.192

- Copilot 0.6.69 and VS Code 0.1.192: **OneAgent knows who you are, without you having to say it again.** When you tell the agent who you are (“I am Ana and these are my products”), in the chat or in a document, it marks that person card as you and links it to your products, without asking. A memory where this was not done yet is fixed at the next conversation: the agent finds your card, from what your documents say or from this computer's account name. Your card no longer waits in **To sort**: without a team, it stays at the top of the graph with its links to your products; other people without a team still wait there.
- **Who you are, from the start.** When you create a memory, **About you** asks your name (filled in from this computer's account) and your products, both optional: your card is created as you, and your products are ticked as yours and linked to you. The agent asks the same when you set up OneAgent in the chat. **Settings → General → You** shows your card and lets you choose another one, or a new name.
- **A banner says when a new version is out**, at the top of the cockpit, with **Update OneAgent** (the same update as Settings → Version) and **Later** (hidden for that version until OneAgent restarts). GitHub is asked at most every six hours on a computer; when it does not answer, no banner shows.
- **A page proposal is no longer blocked by your own settings.** Ticking a product as yours (or renaming it) changed the top of its page, and the page proposal waiting in the Inbox could no longer be accepted, even though the text had not changed. These fields are written again from the card when the page is published, so they no longer block, proposals already waiting included. When the text itself changed, the agent prepares a new proposal that keeps both changes and removes the old one.
- **The welcome page has the cockpit's look**: the page shown before a memory exists had no styles and some French words.

## 0.1.191

- Copilot 0.6.68 and VS Code 0.1.191: **the GitHub backup can be set up in the Copilot app.** The buttons of the GitHub backup in Settings were refused with “Unknown action”. **Set up** now opens the guide (private repository, OneAgent Backup, sign-in with a code, then the repository and how often); Back up now, Turn off and Restore from GitHub answer too. The last messages that were still in French are in English.

## 0.1.190

- Copilot 0.6.67 and VS Code 0.1.190: **find what you look for in the Inbox.** The groups are now the tabs at the top (Moved from Priorities, Learned from documents, Proposed changes…), each with its number. Above the list: a **search** (title, product, person, words), a **Filter** by type, product, priority and what is good to know, and a **Sort** (by group, newest, oldest, highest priority, title) that OneAgent remembers. While you search or filter, accepting several at once takes only the rows you see.
- **Titles and content are in English, even when the meeting was in French.** The agent can no longer save a title or a text in French; only exact quotes stay as they were said. For what is already there, the Inbox says how many are still in French: **Put them in English** asks the agent to translate them, and accepts or refuses nothing. A document keeps its own text, and shows its original title.
- **Duplicate work items are found and merged.** A Priorities row that was about an item you already had became a second item when its title was different. Now the Inbox says it first (**≈**), with **Add it to that one**, and leaves these rows out when you accept the others at once. For the items you already have, **Waiting on me** and **All work items** show the pairs that may be the same subject, with why: merge them, or keep both.
- **A merge keeps the fuller information.** Each field takes what is filled on either item, and the longer text when both are; before, the fields of the item that went away were lost unless the agent copied them first. People, links, studies, tasks and sub-items of both stay. You are told what was completed and what was different, and a text that was not kept stays at the bottom of the page.
- **The agent speaks of work items**, by their title, and no longer shows “problem” as if it were a type.
- **The agent fills in everything your text says**: quarter, deadline, planned dates, priority, impact, expected outcome, value, effort, people, spec and links. It used to leave the planning empty until you decided; now it fills it in and you correct it. It never replaces a value you set. When a new item's texts name only one quarter (“targeted for Q1 2027”) and it was left out, OneAgent fills it in. The Inbox shows all of it before you accept.
- **Long texts can be read.** The problem, the solution and the impact show their lists, titles and links, on the page and in the Inbox. A text saved on one long line, after a merge for example, gets its lists back on screen; a long one folds, with **Show all**.
- **Long lists can be searched.** Asked by, Promised to, Waiting on, Product, links and evidence open with a search (any word, no accents needed), and you can add someone new from there. Any other list of more than 15 choices has a search too.
- **Every text of a work item is written where it is shown.** Click the title, the problem, the solution, the impact, a part of a study or a cell of the expected outcome and write in it, whole, with its lists and links: no small box under it any more. It is saved when you leave it; Esc gives it back as it was. In the Inbox, the problem, solution and impact of a proposed work item are written the same way before you create it.
- **Each step says where it is: done, in progress or to do.** A click on a step says done or not done: a solution that is written while the work goes on stays in progress until you say it is done. A right-click opens its menu: **To do**, **In progress**, **Done**, **Back to automatic**, and what can be done there. Several steps can be in progress, and one further on can be done first. The line of actions under the steps is gone.
- **Documents and tickets show first.** Jira tickets, the spec, designs, the meeting notes or document it was read from show as small chips right under the steps, each opening its original; **+ Link** adds one. The agent adds the ones a source names.
- **Their words** open under the problem, when they say more than it: the separate “What they asked” block is gone.
- The **Impact** of a work item can be saved again, and the round initials of people have their right colours.

## 0.1.189

- Copilot 0.6.66 and VS Code 0.1.189: **one kind of work item.** You no longer choose between a problem, a solution, a request, a bug, a commitment and a dependency. A work item holds its **problem**, its **solution** and what is **good to know** about it: asked by, promised to, waiting on, bug. Several can be true at once, and adding one never sends the item back to the start. Several possible ways, or several parts, are its **sub-items**.
- **Only the title is needed.** What you do not know stays empty: it is never asked, counted or shown as missing.
- **The step is read from what the item holds.** One path for all: Problem, Study, Solution, Plan, Spec, Delivery, Follow-up. An item starts with the four usual ones; **Change the steps** adds or leaves out any with a click. Nothing to move by hand: write the solution, and the item is at its delivery.
- **Convert your work items in one click.** Product opens on **One kind of work item** with what will happen: a copy of your memory is made first and checked, then every work item is converted with its texts, links, tasks, dates and history. A problem and its only solution become one item with both texts; untick a pair to keep both.
- **What waits is converted too, and still waits for you**: the proposals of the Inbox, the old Priorities not accepted yet, and the rows of your shared sheets. Nothing is accepted for you.
- **The agent can then sort the texts.** The conversion keeps them as you wrote them. **Read them again with the agent** reads each item and proposes what is the problem, what is the solution, who asked and who you wait for. Each change waits in the Inbox under **Read again by the agent**, with what it replaces crossed out: accept them one by one, or all at once.
- **You can go back.** Tell the agent “go back to the copy made before the conversion”: it opens in a new folder and becomes your memory; the converted one stays on disk.
- **The Inbox proposes work items without a type.** A new one shows its problem, its solution, what is good to know and where it goes, and you can change any of it before you create it. **Already in your items?** puts it on one you have.
- **Shared sheets** ask one question per row: do you already have it? What is good to know is filled from the row (promised to the other team for your rows, waiting on them for theirs).
- **Everywhere else too**: the Board, the Matrix, the Roadmap, the lists, the graph, the cards, Today, My mission and Settings read the same item. **Settings → Work item steps** replaces Product workflows: rename a step, or change who acts and what the agent does there.
- A Priorities row that was only linked to a work item no longer updates it when it is another subject: it becomes its own item, linked to it.

## 0.1.188

- Copilot 0.6.65 and VS Code 0.1.188: **the GitHub backup works again.** It was refused as soon as the agent had read a document, or as soon as the app had saved one of its recent settings (always since 0.1.187). Check the date of your last backup in Settings, and back up once after the update.
- **The local backup works after a type change or a merge.** The former page of the item stayed listed and blocked it.
- **A type change or a merge keeps everything attached.** Shared sheet rows, accepted facts, pending proposals, saved views and the pages that mention the item now follow it, and a restart no longer puts the former workflow back. If something fails on the way, nothing is changed. A memory already affected is repaired once, at the first start.
- **See what your work items would become with one kind of work item.** Ask the agent to “check the conversion of my work items”: it counts what converts with certainty and what needs a word from you, across your items, the Inbox, the Priorities rows not validated yet and the rows read from shared sheets. It reads only: nothing is converted.

## 0.1.187

- Copilot 0.6.64 and VS Code 0.1.187: **My mission reads your year first.** Each objective shows its priority and progress, its key results from where they started to their target (a measure older than four weeks says so), the work items that serve it (**Link a work item** finds a problem, solution, study, commitment or dependency in Product; a dependency waiting for two weeks shows as stuck) and its achievements. The mission and an objective are edited in place and saved with **Save**; **Help me word it** proposes a clearer objective and key results.
- **Achievements are counted for you.** When a work item that serves an objective reaches a result (a study decided, a solution delivered, a problem solved, a commitment delivered), it counts as an achievement of that objective, dated by the day it got there; work that serves no objective lands in **Outside the mission**. Nothing to confirm: **×** removes one that is not yours, a click on its objective moves it. A key result can be **counted from your work** (studies decided, solutions delivered, problems solved), follow a **shared KPI** (the same as Product → Goals) or be measured **by hand**.
- **A one-to-one is prepared from the facts, in your template.** **Since last time** gathers, by objective, the achievements, decisions, key results that moved and stuck work of the period; **What you committed to** shows the state of last time's decisions from their tasks; **In your words** keeps what you enjoyed, enjoyed less and how you feel yours alone (**Ask me a few questions** helps, the agent never writes them) while decisions and learnings and your performance can be **drafted from the facts**; **My new decisions** suggests a few and carries over those still open. **The meeting happened** opens your manager's feedback; **Close the one-to-one** freezes your objectives as they were that day and turns the decisions marked **Becomes a task if agreed** into tasks. The agent writes in the language of your one-to-ones.
- **Present and copy a clean page.** **Present** shows the one-to-one in the template's order, with **How I feel overall** hidden unless you choose; **Copy for a doc** copies it as Markdown. The **One-to-ones** tab shows your objectives meeting after meeting and the agenda to copy into the invite.
- **The annual review is built from the year.** Your perimeter, each objective month after month with its achievements, what got in the way and its key results at the end, what you did outside the mission, and your review text (Results, Beyond the mission, What I learned, Next year), saved as you write; **Draft my review** proposes the facts and leaves the rest to you. The page works in a narrow panel and on a phone.
- **Today keeps one line on the mission** (objectives at risk, KPIs not measured lately) that opens My mission, instead of the OKR and KPI dashboard.
- **Notes: get a thought out of your head, then decide when the agent reads it.** The Notes page opens on a box to write a note at once (first line as title, **@** to link your work, Note or Question), groups notes by where they are (waiting for the agent, in the Inbox, filed, archived) and opens each in a large window that shows what the agent took from it. **Give N notes to the agent** sends the unread ones; nothing is read automatically.
- **Every document you gave OneAgent is in the Inbox.** **All documents**, beside **To decide**, lists your meeting notes, texts, files and collected mail and chat, newest first by month, each with where it stands (not read yet, being read, N to review, N kept · M refused, failed) and how many times it was read. A document opens on what was learned from it, decided or not, the work items it brought, and its **Readings**: each time the agent read it, with the date, the OneAgent version, your instruction and what it proposed. The **Sources** page is gone; its list of indexed files is in **Settings → System**.
- **Read a document again, with what to do differently.** **↻ Read again** sends a document back to the agent with your instruction (“look for the problems and their solutions now”). The agent gets what it already proposed and what you decided, and what changed in OneAgent since it last read it: it proposes only what is new or better, never again what you refused, and what you kept comes back as an update. **Select several** reads many at once (for example all those last read before a version), each with what changed since its own last reading. In the Copilot app they go to the chat agent, which gains the `read_again` tool.
- **A document is reviewed in the Inbox only.** The full review window of a document is gone; what it offered is in the document view. **Use what you accepted** asks the agent to **write a page from it** (pick the entity; the draft comes to your Inbox to review before it is published) or to **change the graph from it**, in plain words instead of JSON (the agent shows its plan and changes nothing before you agree). When another document says the same thing or the opposite, the card shows it, and once both are accepted you say whether they really match. A decided card shows its **History** in words and can be **corrected**: your version comes back as a new card that replaces the old one once accepted.
- **The Memory page counts the documents not read, and only them.** Its badge (**▤ 2 not read · 1 failed**) no longer counts your notes and questions, and no longer starts a reading: it opens them in **Inbox → All documents**, where you choose what the agent reads. Notes are read when you give them, from Notes.
- **Choose what the agent sees in three words.** **Settings → Agent context** now reads **What the agent sees**: the line on top says what applies right now, then **All of your memory**, **My products** (the products you ticked as yours, with what is linked to them) or **A selection** (type a name, or take what the Memory page shows). For the last two, **Focus on it** or **Only this**. **Apply** is the confirmation; nothing changes before it, and **Cancel changes** goes back. Depth, source access, dates, links followed, what was learned from documents, disagreements, refresh and size are folded under **Advanced**, in plain words. The French “automatique” left in the Context panel and its packs reads **automatic**, and the confirmation that remains on the Memory page speaks plainly.
- **Memory types are grouped by what they are for.** **Work items** (Problem, Solution, Request, Bug, Commitment, Dependency), **Products and organisation**, **Objectives and progress**, **Knowledge**, **Your types**, then **Older types**: Initiative, which reading a document no longer proposes. Each type says what it is in one line and how many entities use it (or none yet); the CORE and BUILT-IN badges are gone, 🔒 marks what cannot be merged, and **Merge…** moves the entities of a type to another.
- **Tasks: four statuses, what each task is for, no more Priorities.** A task is **To do**, **In progress**, **Waiting** or **Done** (pending and ready read as To do and keep their value). A card shows what the task is for, the work item first with its current step (“· Study”), and the page opens on **My week**. The **In priorities** filter, the ★ and the Priorities buttons of a task are gone. **Ask the agent to turn it into one**, on a task, and **Find the tasks that are work items**, for the whole list, have the agent ask you, one task at a time, whether it is a problem, a solution, a request, a bug, a commitment or a dependency; on your yes it creates the work item and archives the task.
- **Filters and groups by product show your products only.** In Product (the **Product** filter, the groups of All work items, the Board's columns and rows, the Roadmap's lanes), Tasks (**By product**, a new **Product** filter, **For**) and Notes (**About**), the products listed are the ones ticked in **Settings → General → My products**; a work item, task or note that concerns only another team's product gathers under **Other products**, and its card still names it. A task takes the product of the work item it serves. With no product ticked, every product counts. The Memory page is for exploring and keeps every product, linked to yours or not.
- **A task opens as a card, not a form.** Its title is written in place; status, priority and who does it are chosen in one click; the due date has **No date**; **What it is for** shows its links as pills, removed with ×, and **+ Link it to a work item, a product or a person** adds one. The card ends with where the task comes from (added by you, by the agent, accepted in the Inbox, found in a document) and when it last changed, then **Save**. A new task opens the same card on its title, with **Create the task**.
- **Clean confirmations in the Copilot app.** Questions and confirmations (leaving a boundary, deleting, choosing in a list, typing a value) open in a dialog with a title, the explanation apart, **Cancel** first and the main action highlighted; choices in a list read as rows, and on a phone the buttons stack.

## 0.1.186

- Copilot 0.6.63 and VS Code 0.1.186: **reading a meeting brings work items first.** When a document holds something to do at product level, the agent now proposes a work item for it before anything else: a problem (who has it, what goes wrong, the words said), with the solutions the same meeting sketched (each created at Candidate, addressing it), or an update of the item that already exists (the people who asked, the solutions, the step it moves to, like a study decided). Facts, decisions, risks and people then feed these work items or the product. A request is kept for an ask whose need nobody explains; a task only for something you must do yourself that is not a work item (another team's action is a dependency, a study is a step of its work item).
- **The work items lead the document in the Inbox.** **Work items from this document** comes first, with each problem, its solutions and who asked; **What it learned** follows, as what feeds them. The proposal shows **Solutions it brings** (untick one you do not want) and **Asked by**; accepting creates the problem **and its solutions**.
- **Who asked is filled in.** The agent can name the people who asked even when they are only proposed from the same meeting: accepting the work item links them, found by name, or creates them (and accepts their card).
- **The Inbox shows what changed last first.** Its groups keep their categories, ordered by their latest change, each listing its rows newest first.

## 0.1.185

- Copilot 0.6.62 and VS Code 0.1.185: **each row of a shared sheet says what it holds.** In the review, a row shows what accepting does with it (**↻ Updates Request · Settings Versioning**, **＋ New commitment**, **Not created**, **Left for later**) and a summary of the row as the sheet writes it: its status, coloured by how it reads (done, late, on hold, in progress, to do), its owners, their date, its priority and other columns (links as chips), its comment and what is expected.
- **Each row asks one question: is it something you already have?** **Yes, it updates** an item you find by typing a few letters of its name or type (the items found for the row are shown first, each result with its type and step; **Open it** to check, **Change** to pick another); **No, create** it as a commitment (your part in their subject), a dependency (what they owe you, before shown as “Waiting on them”), a request, a problem, a solution or just a task, each with what it means; or **Not for me**. **Why this choice** says why OneAgent proposes it (the row is yours, they owe it to you, the agent recognised the item…).
- **The page keeps its place.** Ticking a row, changing its type or its item no longer sends you back to the top of the page.

## 0.1.184

- Copilot 0.6.61 and VS Code 0.1.184: **a shared sheet proposes only what is live.** Rows already done or closed in the sheet (their status says Done, Closed, Livré…, or one of the sheet's own words for delivered) are no longer proposed as new work: they are only counted. Rows on hold (Standby, On hold, En pause…) are set aside in a folded **On hold** group, unchecked (**Not now**), and come back at the next read until they move.
- **The rows the agent recognises are updates.** When it reads a sheet, the agent pairs your rows with the items you already have by meaning (“Versionning settings study” is the request “Settings Versioning”) and passes them along: they show first, in **Items you already have**, marked “matched by the agent”.
- **The review says where to decide.** Rows are grouped in the order to check them: items you already have, your new rows, the rows you wait on; each shows its status in the sheet. **Apply** stays at the bottom of the screen while you scroll through the rows. The Inbox entry counts the rows on hold and the rows already done.

## 0.1.183

- Copilot 0.6.60 and VS Code 0.1.183: **a proposed work item reads at a glance in the Inbox.** No more one block of text under a type list: its title is written in place (with how it was written in Priorities), its type is chosen with chips that say where it starts, **Where it goes** shows its product, project, who asked, quarter, priority and deadline, its **Context** is folded with numbered deliverables as a list, its links as chips (“Confluence · …”) and its **Next action** apart, and **When you create it** says what accepting does. The button says it: **Create the commitment**. An update shows the item (**Open it**), why the agent thinks it is the same, what changes line by line, and **Not the same after all?** creates it as a new item instead, titled as the row was written. An entry from a shared sheet lists what the read found: the rows that are items you already have (with their type and title), your new rows, what you wait on.
- **A Priorities row about a project can be accepted.** Accepting such a row as a commitment failed with “Invalid contributes_to relation”: a commitment (or a product) that takes part in a project now contributes to it, as OneAgent proposes; only the link to an OKR keeps its strict shape. Nothing was half created by the failed attempts.
- **Updates already read from a shared sheet show in the Inbox.** A sheet read before 0.1.182 (or with an older version) now gets its “Updates from …” entry as soon as the Inbox opens, without reading the sheet again. **From your shared sheets** is now the first group of the list: sheets come back at every read, the move from Priorities happens once.

## 0.1.182

- Copilot 0.6.59 and VS Code 0.1.182: **in the Inbox, an update no longer looks like a creation.** Each proposal shows what it does with its sign and colour: **↻ an update** of something you already have (blue), **＋ something new** (green), **⇄ a link**. This holds for work items, what the agent learned from a document (“↻ Adds to OneFF” next to “＋ New product”), entities, links and graph changes. An update of a work item is titled with the item's name, opens it (**Open it ↗**) and shows field by field what it has **now** and **after**: added, replaced, or kept.
- **Priorities rows matched with the items you already have.** Moving Priorities can now update the items you created by hand, even with another title or in English: ask the agent, it compares each row with your work items by meaning and turns the matching proposals into updates. As agreed for this one-time move, the row's priority, quarter and deadline replace the item's (it was your real follow-up); the item's step does not move. An update found in a document only fills what the item does not have yet.
- **Updates read from a shared sheet wait in the Inbox**, in **From your shared sheets** (“Updates from DKT FF sync”): **Review the updates ↗** opens their review in Product → Shared sheets. The entry leaves the Inbox when they are applied, left for later or read again. The agent now tells you exactly where to review them.
- In a sheet's review, a row that matches an item you already have shows **↻ Updates** with the item's type and title (“Request · Settings Versioning”) and **Open it**, so you can check it is the right one before applying.

## 0.1.181

- Copilot 0.6.58 and VS Code 0.1.181: **sort requests in Waiting on me.** Accept an ask as a **Request** in the Inbox when you do not know yet what it is. **Waiting on me** now has a **Requests** block (and counter): **To sort**, oldest first, with who asked, their words and how long they wait, and **Answers due**, when their problem decided or their solution was delivered (**Draft the answer**, then **Answered** with how). **Your move** no longer lists requests one by one.
- **Sort it** (the first step of a request, before called Route) asks what it is: **a problem** (existing, or started from it: it stays one of its requests), **a solution** (a new or existing solution implements it; the request waits for its delivery), **a bug** or **a commitment** (it becomes that item, with its words and who asked: who asked becomes who reported the bug), or **refuse** or **transfer** it. The same choice opens in place in Waiting on me and on the request's page.
- **Let the agent propose a sort** asks the agent for a suggestion on each request to sort, shown on its row with its reason; nothing changes until you **Use it**.
- Inbox: a row moved from Priorities and accepted as a problem no longer promises a separate first request (it has no quote): its text becomes the problem's context and who asked stays on it.

## 0.1.180

- Copilot 0.6.57 and VS Code 0.1.180: **workflows read as cards, and you choose their steps.** Settings → Product workflows shows each workflow in reading order, a card per step, decisions with their answers. An optional step has a switch: turn off the study of a commitment or of a solution, Measure on a problem, Specify, Verify or Tell them, and items go straight to the next step (an item already on it moves on, and comes back if you turn the step on again). Click a card to rename the step, reword it, change who acts, turn a criterion off or choose the suggested study template. These are your settings, kept on top of the workflow: a built-in workflow keeps getting OneAgent's improvements. **Edit as a graph** opens the canvas to change the steps and answers themselves; a built-in workflow you changed there is your own copy, and **Back to the built-in** brings the improvements back. The same cards show on a work item under Whole workflow, with where it stands and what is done.
- **Settings → Study templates**: choose the parts of each study template, for every study made from it. Untick a part you do not use (Impact in a discovery, for example), move the parts, add your own; the decision always ends a study. What was written in a part you turn off is kept and shows again if you turn it back on.
- **Request, Commitment and Dependency follow workflow v2.** A request is routed first (to a problem, as a small change that becomes a solution, refused or transferred), then waits to be answered. A commitment: agree what and when, study it if needed, plan it, deliver it, tell them. A dependency: agree what and when, wait, received. A problem's last step is called Measure. Items on a step that no longer exists read at the step that replaced it.

## 0.1.179

- Copilot 0.6.56 and VS Code 0.1.179: **a solution shows what it answers.** Under its step card, **What it answers** sums up the problem it solves (or the commitment, someone else's project, that asks for it), read from there: its statement, its impact and its expected outcome, with **Open the problem**. The one thing written on the solution is **its part** of the outcome; the separate Why line and the Solves chip are gone. A problem linked twice to the same solution (for example “addresses” and “part of”) is cleaned up with **Keep “addresses” only**.
- A solution that answers nothing yet offers **Let the agent propose it** (the agent looks for an existing problem or project first, proposes one in English in the chat, and creates nothing before your OK), **Write it myself** (a problem or a commitment, created and linked at once) or **Link an existing one**. The small “Start a problem from it” link, which copied the solution's title or its why, is gone from solutions; starting a problem from an item now always links it the right way (a solution addresses it).
- **A solution's study is written in its page**: **+ Start a functional design** (or a feasibility study, an experiment, a simple study) shows its parts as sections of the page. A study shared with other items, or the study of its problem, shows as **Also studied in**.
- **A problem carries its impact**, under its why. A discovery reads the statement, the impact, the evidence, the expected outcome and the solutions from each problem it covers, several problems included; text written in a study before is kept, with **Move it to the problem**.
- **Every block of a work item page folds** with the arrow before its title, to one line, and stays folded on the other items until you unfold it.
- **Inbox**: the page keeps its scroll position when it refreshes, and the arrow keys only move between cards while the card you review is on screen. The rows moved from Priorities wait together in **Moved from Priorities**, at the top, and **Open the Inbox** on the banner opens that group. A new work item's type and title change right in the Inbox; accepted as a problem, a request keeps the message and its author as the problem's first request.
- The agent proposes a question or a complaint without a specific solution asked for as a problem, not a request, writes everything it saves in English (rewriting a field still in another language when it updates it), and links a solution to its problem with “addresses”.

## 0.1.178

- Copilot 0.6.55 and VS Code 0.1.178: **moving your Priorities now shows what happened.** After **Move them here**, the banner of Waiting on me says how many rows wait for your check in the Inbox, with **Open the Inbox**: confirm the type of each there and accept it, the row then leaves Priorities and becomes a work item. It also tells the rows still to move apart from those you refused, and a row that could not be proposed is named with its reason. The banner now counts only the subjects the move takes: personal actions kept in Priorities no longer keep it on screen for good.
- In the Inbox, a proposal for a **Solution** shows its type and Solution can be chosen when you review a work item; the agent can read where a solution stands in its workflow.

## 0.1.177

- Copilot 0.6.54 and VS Code 0.1.177: **problems and solutions.** A new work item type, **Solution**: what is done to solve a problem, planned (quarter, priority), specified in BMAD and delivered. The problem is the umbrella: Qualify → Study → **Decide** → **Being solved** → Follow up. At **Decide**, a table lists its solutions: go (with quarter and priority), study first, later or drop, with why (reused in the answers). The problem then waits for its solutions and shows how many are delivered; it comes back to you to measure the outcome. Problems on the older steps keep their place.
- **The work item page follows the work**: the current step, then the requests (who asked, in their words, and whether they got an answer), the studies, the solutions, the expected outcome, the **Journey** (from the first signal to today, then the next steps) and the evidence. The links in the side panel stay. Requests that came out of a study and that nobody asked for are offered to become solutions in one click.
- **Studies** start from a template, **Discovery**, **Simple**, **Experiment**, **Functional design** (exploratory, before BMAD) or **Feasibility**, and open with their parts: write each one, or let the agent draft it. **Present** shows a study as one page, **Copy for a doc** copies it for a Google Doc, and **Send to BMAD** asks the agent to start the brief or PRD from it; the study then shows “Continued in BMAD”.
- **The expected outcome** is free text with as many indicators as needed (today, target, when, measured) and what must not get worse; the agent saves it once you agree in the chat.
- **Lists**: requests attached to a problem show on their problem, not in the lists, and come back in Waiting on me when their answer is due. All work items groups **by problem**. Board phases: Study, Decide, Planned, Specify.
- **Fixed: “Send to the chat”, “Save the outcome”, “Create” and the other form buttons of the work item page did nothing when clicked.** They now send their form, and a message to the agent says “Sending…”, then “Sent”, or why the chat did not take it, where you clicked.
- **Tracked in**: a work item from a shared sheet shows the sheet it is tracked in; its name opens it in Shared sheets.
- Also fixed: retyping an item with no product left its page with the old type; the cockpit raised an error on every mouse move since 0.1.171.
- For the agent: new tools oneagent_decide_problem and oneagent_update_study; the outcome as outcomeSummary and outcomeIndicators; `feature` is a work item type (solution).

## 0.1.176

- Copilot 0.6.53 and VS Code 0.1.176: **Shared sheets.** Product → **Shared sheets** follows the Google Sheets you share with another team (a sync sheet, often reviewed in a meeting) or on a project (a follow-up sheet with several owners). Connect one by pasting its link: the agent reads it with your Google tools and proposes what each column means, which rows are yours (by their owner), what you wait on, which columns OneAgent writes on your rows (the status, a comment) and the word your steps become in their status column. **Get updates** compares what the agent read with what OneAgent knew: new rows for you (a commitment, a request, waiting on them, a task, or an existing item it matches), what changed and what it changes (their date becomes the deadline, a row shows as late or delivered), rows that may have been renamed (sheets have no row ids: you confirm “same row?”), rows gone from the tab (keep, close, or stop following); nothing changes before you apply, and a step, a quarter or a priority never changes from a sheet. **Send my updates** prepares only the cells of your rows that differ from where your items stand, shows a conflict when someone changed a cell since the last read, and the agent writes exactly the cells you agreed to, nothing else. **Prepare the meeting** gives the agenda from the sheet and your items. Rows not about you stay as context, with no work item. Everything is optional: a sheet's meeting, and a sheet for a work item.
- **A new work item type, Dependency** (“waiting on them”): what another team or person owes you, with their date, followed until you received it and checked it works for you. A work item shows what it waits on, and flags a dependency whose date is after its own deadline.
- **Work items keep their source**: the link to where an item comes from, shown in its properties (“Google Sheet · row 14”). The items moved from Priorities get back the source sheet they had, which the move had left in their description. On a work item, **its row of a shared sheet** shows what the row says, which columns are yours, what is not in the sheet yet, and a comment to write at the next send.
- For the agent: new tools oneagent_list_shared_sheets, oneagent_save_shared_sheet, oneagent_read_shared_sheet, oneagent_apply_sheet_updates, oneagent_plan_sheet_send, oneagent_record_sheet_send and oneagent_update_sheet_row; `source` on work items.

## 0.1.175

- Copilot 0.6.52 and VS Code 0.1.175: **the Copilot app answers right away.** The cockpit, the Priorities tab and the agent’s OneAgent tools now keep one memory engine open instead of starting a new one for every command; opening the cockpit, switching pages and accepting in the Inbox take a fraction of a second instead of several seconds. The engine still releases the memory between two commands, so the agent and VS Code keep writing at the same time, and it stops by itself after a few minutes unused.
- **After your own action, the page reloads once**: accepting, refusing or editing no longer triggers a second reload a moment later. What the agent writes still shows without a refresh.

## 0.1.174

- Copilot 0.6.51 and VS Code 0.1.174: **in the Copilot app, the cockpit updates by itself** when the agent writes to the memory (a document saved, proposals filed, a collection recorded), as in VS Code: no more Refresh to see what the agent just did.
- **In the Inbox, a document is named by its own title**, not by the first thing the agent found in it, and **a new subject found in a document sits right under it** (“✦ Possible new subject · from this document”), instead of further down with the other changes.
- **The agent leads with what matters**: a saved document is titled with the need in your words, the main ask, problem or decision is proposed first and the supporting facts after, its type says what the document is (a colleague’s question is feedback, a request a feature request, research only for a study run on purpose), and its summary in the chat never says that proposed people, products or links were created.

## 0.1.173

- Copilot 0.6.50 and VS Code 0.1.173: **what you ask the agent to keep goes to the Inbox, not to your notes.** “Enregistre ces problématiques dans OneAgent”, “garde ça en mémoire” or “ingère ce compte rendu” now saves a **document**: the agent analyses it at once and its suggestions wait in the Inbox, so once accepted they are part of the memory it reads later. Notes stay yours: the agent creates one only when you ask for a note.
- A note the agent created by mistake can be turned into a document: ask the agent, it leaves Notes and is analysed.
- For the agent: `oneagent_ingest_document` and `oneagent_note_to_document`, and stricter rules for `oneagent_create_note` in the skill.

## 0.1.172

- Copilot 0.6.49 and VS Code 0.1.172: **collect from your meetings, mail and chat.** Instead of downloading a meeting report and giving it to OneAgent, ask the agent to fetch it: **Collect evidence** in **How it got here** on a work item looks for that item; **Collect what’s new** at the top of the Inbox looks for what concerns your work (your products, the items you follow, the people you work with). It works in the Copilot app when the agent also has a tool for your Google Workspace; OneAgent never reads mail or chat itself.
- **Only what is new is searched**: each subject remembers when each source (meetings, mail, chat, Drive) was last searched, and what to look for (people, a chat space or mail thread link, words), so the next collection starts there and the agent reads less. **7 days**, **30 days** or **Pick a date** search another period.
- **The agent sorts before importing**: it reads the subject line and first lines, opens only what looks related, keeps every document that brings something new (no fixed number), and shows you its list in the chat (kept with why, left out by reason, and from the Inbox the possible new subjects apart) before importing anything. Each kept document is imported as it is, never twice, then analysed into the Inbox; a possible new subject arrives as a proposed request or bug.
- **A collected document says where it comes from**: meeting, mail thread, chat or document, with its date and people, **Open the original ↗** and the subject it was collected for, in the Inbox and on the work item. **How it got here** lists the evidence newest first, with a line for each collection (“Collected: 19 found, 4 kept”).
- For the agent: `oneagent_collect_status`, `oneagent_import_document` and `oneagent_record_collection`, and the Collect rules in the skill.

## 0.1.171

- Copilot 0.6.48 and VS Code 0.1.171: **the Inbox is organised by the document things come from.** Learned from your documents, Changes proposed by the agent and Needs your help sit on the left; the picked one opens on the right. A document shows one card per thing learned, with the exact quote and where it goes (Adds to an entity, Creates a link, Creates a person or a team), and **Accept**, **Correct** or **Refuse**. **Correct** either asks the agent to rewrite it from the document (and to keep your correction as a rule for the next documents) or lets you edit the type, the statement and the entity yourself. Links and new entities found in a document are validated here too: change the link type or swap its direction, then accept, and the link or the entity is created with the quote as its source. **Read the notes** shows the document with what was learned highlighted in place. A page edit shows only its changed lines, and checks with nothing new fold into one line.
- **Tasks and the Product board share one board**: a view (All tasks, My week, By product; Board, My moves, By product, By priority), the search and filters, **Columns** and **Rows** to group by status, due date, priority, phase, quarter or product, **Display** for what the cards show, and quick filters (Me, Overdue, Due this week, In priorities; Your move, Stuck 14+ days, P1, Overdue). Empty columns fold, rows fold, Done keeps the last 14 days, and the choices are saved for each page. A task is done in one click from its card; dragging a card changes its status, priority or due date. A work item card shows its step and **Your move**, and Not started says how many items wait to be triaged. Work items now record the day they enter a phase (`stateSince`), shown as ⏱ days from 14. In the Copilot panel, the board shows one column at a time.
- **The memory list reads like a product board**: each row shows the type's shape, the title and where it lives; the default columns are Belongs to, Status, People, Links and Updated; group by level, product or type; the graph's Filters column works on the list; a click anywhere on a row opens it; **Columns** shows, hides and reorders columns by drag and drop.
- **Today** starts with what waits on you, then the quarter's commitments by priority, your tasks, who waits for your answer and what is new, each with an action; Mission and OKRs fold at the bottom. **Edit the page** moves, hides and brings back its blocks.
- **The work item page**: **Start** a workflow in one click, choose how to handle an item in one card (type and workflow), read the request up front, and every work item has an **expected outcome**. A message to the agent shows first and can be edited before **Send**.
- **Links are edited from the graph**: right-click a node for its menu alone (Edit links…, Go inside, Open the card); its links read as sentences whose type is a menu, with × to delete and **+ Add a link**. A clicked line stays highlighted.

## 0.1.170

- Copilot 0.6.47 and VS Code 0.1.170: **your products.** Settings → General → **My products** lists every product with a box for the ones you carry (their focus level becomes primary). They come first in the Product filter, with a line between them and the others, and **Me** with **Products only** in the graph's Filters now shows exactly your products.
- **A work item belongs to the product that holds it**: the one it is scoped to or part of, directly or through the feature, project or problem that holds it, as in the graph. A product it only impacts or depends on no longer counts as its product: its card shows it as “Also concerns”, and `list_work` returns it under `otherProducts`.
- In the graph, a repository owned by a product (`owns` or `owned_by`), such as its BMAD specification repository, sits inside the product; a product or project owned by an organisation sits inside it.

## 0.1.169

- Copilot 0.6.46 and VS Code 0.1.169: **the graph is lighter by default.** Sources and captures are hidden: entities come from them, and each card lists its own. **Show sources and captures**, their own switch in Filters, brings them back; All, Hide all and the presets leave them as they are.
- **To sort is a waiting area, not a holder**: it draws no line, and an entity held elsewhere never comes out because of it (features, insights and requests of a product stay inside it). A node's size now says only how much it holds, on a gentle scale; the number of links no longer counts.
- **Filters lists the types by level**, from the coarsest to the most detailed: 1 · Organization, 2 · Products, 3 · Features, 4 · Work items, 5 · Discovery & evidence, then Goals & steering and Follow-up; all · none turns a whole level on or off. A level is not a container: a request in a feature moves up to its product when Features is off. The Containment switches move below the types.
- **Work items** replaces “topics” everywhere: All work items, New work item, Search work items, the Matrix, the Roadmap and the agent's instructions.

## 0.1.168

- Copilot 0.6.45 and VS Code 0.1.168: **the memory graph shows one level at a time.** Entities live inside the ones that hold them: a person in their team, a product in the team or domain that owns it, a topic in its product, a discovery in the topic it addresses, an insight in what it informs, a capture or a task in its entity. At the top you see the domains and teams; **double-click** to go inside, the **Level** bar or **Esc** to go back up. A node shows how many entities it holds and what they are; an entity held by two things you can see comes out between them (a person in two teams, a discovery for two topics); links of folded entities are carried by what you see, **one line per pair with their number** (click it to read each link). Inside an entity a frame gives its name, and the entities outside the level that it links to sit on the right. What nothing holds waits in **To sort**.
- **A right column** shows what you click: where it is inside (**+ Also inside…** adds a holder, × removes one), what it contains, its links, **Go inside**, **Show on its own** and **Open the card**. On the top level with nothing selected there is no column and the graph takes the whole width; **Filters** opens in the same column, so the graph narrows instead of being covered.
- **Filters** gets a **Containment** section (fold entities, bring shared ones out, group lines) and a **Products only** preset: a hidden type is see-through, so what it holds moves up. Views keep the level they were saved at; going inside or up does not mark a view as edited.
- **One shape and one colour per type**, the same everywhere (hexagon for domains, octagon for teams, circle for people, rounded square for products, features and tasks, diamond for topics, triangle for discoveries, pentagon for goals, star for insights); products are turquoise instead of black. **Colours and shapes…** in the new legend changes them for the whole memory. Fit no longer zooms in too far on a level with few nodes, and a double-click no longer zooms the canvas.
- The agent links at the most specific level and does not repeat what a holder already says (the request carries who asked, not its discovery).

## 0.1.167

- Copilot 0.6.44 and VS Code 0.1.167: **the Roadmap has two views, in the manner of Productboard**, with the same **Group by** (priority, product or type), **Sort** (your order, deadline, start date, effort, demand) and **Colour** in both. **Quarters** is a board: one column per quarter (not planned, the current one and the next three, later) and one lane per group. Drag a card to another quarter, or to another priority lane to change its level; grouped by priority and in your order, drop it between two cards to order it by hand (the order the agent follows). Each quarter shows its **effort against your capacity** (click it to set the capacity in effort points) and the deadlines that fall in it for topics planned elsewhere; ⚑ turns red when a topic is planned after its deadline. **Timeline** draws a bar per topic over the months: drag a bar to move it, stretch either edge to change its start or its end (by day, or by week when zoomed out to quarters); the quarter follows the end date. A topic planned in a quarter without dates shows as a dashed bar; drop a topic from **Not planned or later** onto the timeline to give it dates, their length from its effort. Every move shows at once, with **Undo**; the keyboard works too (← → change the quarter or move a bar, ↑ ↓ the order).
- **One Filter menu in every Product view** replaces the row of type chips: type, product and priority, with the active filters as blue chips you remove and **Clear all**. It stays the same when you change view. The Matrix keeps its goal and quarter filters; its product filter moved into the menu. Every view has one toolbar as in the mockups: single choices (group by, colour, zoom, closed) are segmented controls with the chosen option in blue, and any other chosen pill on the Product page is blue too.
- **Planned dates** (`start`, `end`) are new product fields, distinct from the deadline: the quarter follows the end date, a move to another quarter carries the dates into it, and Later or Not planned drops them. `plannedAfterDue` now compares the end date with the deadline. The agent can set them on your decision (`update_product_fields` start/end, `clear: dates`), and `list_work` returns them with your capacity per quarter. New command `wm work capacity --quarter 2027-Q1 --points 10|none`.

## 0.1.166

- Copilot 0.6.43 and VS Code 0.1.166: **Waiting on me is redrawn.** Counters you can click (your move, overdue, due this week, to triage, not planned, planned after the deadline) replace the agent's summary, and **✦ What should I work on next?** asks the agent in the chat. **Your move** is numbered in the order to take it, split into deadlines, blocking bugs and the roadmap order; each row says **why now** in colour (deadline passed, your decision, ready to move on, the agent proposes, your step) and carries its action: **Decide**, **Move on →**, **✦ Prepare** or **Open**. The move of Priorities is a one-line notice you can put off. **To triage** is decided in place: choose the type, then **Take on** (it starts the type's workflow) or **Not my work**. **Waiting on others** says what each topic waits on; **Your other tasks** can be attached to a topic from the list (`wm work attach-task`, the task's other links stay).
- **Workflows become graphs, edited on a canvas.** A workflow is now made of steps, **decisions** with several answers (you decide, or the data does, like the conclusion of a discovery), waits and ends, joined by links; loops are allowed. The built-in workflows are redrawn with their real branches: “Worth investigating?” and “Discovery outcome” for problems (a different problem goes back to Qualify, no real problem ends as refused), the Route of a request, “Recurring?” and “Fixed?” for bugs, “Can you commit?” with a negotiation loop for commitments.
- **Settings → Product workflows** is a canvas editor: drag the nodes, pull a wire from an answer to the next node, add steps, decisions, waits and ends from the palette, and edit in the side panel what happens at each node, who acts, the criteria and the instructions the agent follows. Older list workflows are read as straight graphs.
- **On an item card**, arriving at a decision you decide, the card asks the question with one button per answer; a decision from the data says which answer it takes. The path taken is kept (“Back to…”), and “Whole workflow” shows the canvas with the current node and the path in blue. Reaching an end closes the item with that end's closure.
- **All topics** replaces the List view (work items are called *topics* in the page): one row per topic with its step, quarter, **priority** as a coloured target icon (P1 red to P4 grey), **impact** and **effort** as bars of four segments (low to very high), **demand** (how many people asked plus the evidence, with their initials) and the deadline. Every column sorts (click its title: ascending, descending, off) and filters (the ▾ next to the title: tick the values to keep); group by product, type or quarter; “Clear all filters” and “Roadmap order” bring the default back. On a narrow panel the rows become cards with a sort menu.
- **The Matrix is redrawn in the manner of Productboard**: impact up, effort across, in four levels each, over three diagonal zones (quick wins in the light corner, time sinks in the dark one). Each topic is a bubble whose **colour** is its priority level (or its type) and whose **size** is its demand. Hovering or clicking a bubble shows its card (type, product, priority, quarter, step, impact, effort, demand) with **Open topic** and **Ask the agent**, and lights its level on both axes. **Drag a bubble** to another cell, or use the arrow keys, to change its impact and effort, with Undo. Topics without impact or effort wait in **To assess**: drag them onto the matrix, or ask the agent to propose them with its sources. Filter by goal (OKR, KPI or problem goal), quarter, product, type or text: what is left out is dimmed.
- **Settings** shows one section at a time: General, Product workflows, Memory types, Agent context, System.
- The agent reads the moves from the current node (`get_work_workflow`: moves, trail) and saves workflows as graphs.

## 0.1.165

- Copilot 0.6.42 and VS Code 0.1.165: **a new item card, built around what to do now.** The title and one line of facts, then the current step with a progress bar and **To move on**: each criterion has its action right there (add who asked, set the deadline, choose the quarter and level, write the context, route a request, link evidence…). Criteria you judge yourself are ticked and remembered. Then **Move to …**, and **✦ Ask the agent to prepare this step**: the request goes to the chat, the agent fills what is missing and well supported and tells you what is left to decide. Rare actions (change type, open the memory card, not my work, close) are in the ⋯ menu; evidence, discovery, solutions, goal, tasks and the whole workflow are folded below.
- **Planning by quarter and priority level**, replacing Now / Next / Later: each item is planned for a quarter (or Later) and gets a level, P1 critical to P4 low. The **Roadmap** shows one column per quarter (the current one first), grouped by level, with the planned effort and the deadlines falling in the quarter for work planned elsewhere; items planned after their deadline are flagged. Older Now / Next / Later placements read as the current, next quarter and Later, and become quarters when the item is edited.
- “What should I work on next?”: deadlines and blocking bugs first, then the current quarter by level and order. Moving Priorities keeps each row's level (critical → P1…) and plans it in its deadline's quarter.
- The agent may fill an item when you ask it to prepare a step; it never moves the step, changes the type, the quarter or the level, or ticks a criterion you judge. New tool fields `quarter`, `level`, `tick`; `reorder_roadmap` orders a quarter.

## 0.1.164

- Copilot 0.6.41 and VS Code 0.1.164: **Waiting on me** shows only what you took on. Requests and problems already in the memory but never taken on wait in a folded **To triage** group: open one to choose its type and workflow, or set it aside with **Not my work** (it leaves Product and stays in the memory).
- **Change the type** of an item from its card (Request, Bug, Commitment, Problem / opportunity): its links, captures, tasks and page follow, and it restarts at the first step of that type's workflow. The agent can do it on your decision (`change_work_item_type`).
- **Links editable from the card**: remove a link, add who asked, link a product, project or problem.
- **Moving Priorities no longer duplicates**: a row about an existing request, problem, bug or commitment takes that item on (order, deadline, requester, task), and changing its type in the Inbox converts it. Proposals filed before are refreshed when you move again.
- **Settings → Product workflows**: the workflow templates and the instructions the agent follows at each step, editable there; the Workflows button in Product opens it. The workflow choice on a card draws each workflow.

## 0.1.163

- Copilot 0.6.40 and VS Code 0.1.163: **Product becomes the work hub**, replacing Jira Product Discovery and the Priorities page. Four kinds of work item, each with its own workflow: **Problem** (full with discovery, or direct), **Request** (understand → route → small change or wait for the problem → answer the requester), **Bug** (triage → fix → verify → inform; new kind with a severity) and **Commitment** (your part in another team's project: understand → assess → commit → deliver → hand over; new kind). Fast track is retired for new items. A workflow step can apply only when a condition is met.
- One priority: the roadmap position (now, next, later and the order inside each). Deadlines (a day or a quarter), value, effort and severity are inputs to the decision.
- New views: **Waiting on me** (default: what waits on your decision, in the order to take it, with the reasons, your tasks and what waits on others), List, Board by phase, Matrix, Roadmap with ↑/↓ ordering, and **Goals** (problem goals, OKRs and KPIs they support). One card for every kind; the discovery tab writes hypotheses, phase, conclusion and decision date. Workflows open from the Workflows button and declare the kinds they apply to.
- Inbox: the agent proposes work items found in a document; you check the type and title, then validate, and the item starts its workflow.
- Priorities move to Product: “Move my Priorities here” (or ask the agent) proposes each open row in the Inbox with its order, deadline and requester; a validated row leaves Priorities and stays a task attached to its item.
- New agent tools: `list_work` (“what should I work on next?”), `reorder_roadmap`, `propose_work_item`, `create_work_item`, `migrate_priorities`, `get_work_workflow`; `update_product_fields` gains `due`, `severity` and `route`. New CLI commands `wm work …` and `wm entity discovery`.

## 0.1.162

- Copilot 0.6.39 and VS Code 0.1.162: the whole tool is in English — cockpit, Product, Priorities and My mission pages, Copilot host, engine messages, generated mission documents and the built-in help. Search keys are English (`team:`, `project:`, `person:`, `me:`, `in:`); the French keys still work.
- New **Product** page (◆): problems with their evidence, decisions (value, effort, horizon) and expected outcome (indicator, baseline, target, measurement dates, guardrails); list, board by state and value × effort matrix; a roadmap (now, next, later) where problems and commitments sit together, each with its “why”; the requests waiting for an answer; the discoveries by phase.
- Product workflows: while qualifying a problem, choose the workflow it follows — Full (qualify → problem discovery → define → prioritize → solution design → delivery → measure), Direct delivery (no discovery) or Fast track (bug or obvious fix). The state follows the current step, and the step's criteria are checked when OneAgent can. During discovery the state follows the linked discovery's phase; its outcome proposes the next move. Workflows are editable in **Workflows** (steps, problem state, who acts, agent instructions, criteria), with a canvas preview.
- New agent tools: `update_product_fields` (why, horizon, request answer, workflow, step, state, value, effort, outcome), `list_product_workflows`, `get_problem_workflow` and `save_product_workflow`. The agent never moves a step without your decision, and never proposes solutions before the discovery has validated the problem.
- Private GitHub backup of the memory (OneAgent Backup app, sign-in with a code, no key or token to copy): set up and run it from the settings or by asking the agent, and restore it on a new computer.
- Fixes: “2 selecteds” and “0 node shown” labels.

## 0.1.161

- Copilot 0.6.38 et VS Code 0.1.161 : quand l'accès de l'agent est limité à une sélection, ce que tu lui demandes d'ajouter dans le chat (entité, lien, note) est quand même enregistré, même hors de la sélection. La lecture, la modification et la suppression restent limitées.
- Un bandeau « Accès de l'agent limité à … » reste en haut de toutes les pages du cockpit tant que l'accès est limité ; « Toute la mémoire » le rétablit. L'agent explique un blocage avec les noms des entités, sans jargon.
- Fiche d'entité, ajout de lien : « choisir un lien » ouvre la liste de tous les liens même avant de choisir l'entité, le sens habituel est appliqué ensuite ; la recherche ne déborde plus de la fiche et garde le focus pendant la saisie.

## 0.1.160

- Copilot 0.6.37 : dans l'application Copilot, « Curate » sur une capture confie la curation à l'agent de la conversation (un message est envoyé dans le chat) au lieu de la remettre silencieusement en attente ; la carte l'indique. Le badge « N to curate » envoie une seule demande pour toutes les captures en attente.
- Inbox refondue : chaque proposition montre son type en clair et en couleur, son titre, un résumé, la date et le document concerné. Valider ou refuser directement depuis la liste (la publication d'un document et l'application d'un changement du graphe restent confirmées) ; un changement du graphe ne se refuse qu'avec un motif ; une curation bloquée s'écarte d'un clic.
- Relecture d'une proposition en français, sans l'en-tête YAML du document, avec « Valider » et « Refuser avec instructions ».

## 0.1.159

- Copilot 0.6.36 et VS Code 0.1.159 : fiche d'entité — une fiche longue défile de nouveau jusqu'à ses boutons, et la croix la ferme même quand un lien est en cours de saisie (l'avertissement des vraies modifications reste visible).
- Création de lien en phrase : « cette entité · lien · autre entité », ⇄ pour inverser le sens. Recherche d'entité par nom ou rattachement, filtre par type, suggestions en tête ; liens habituels proposés selon les deux types (équipe et personne : « a pour membre », « a pour manager »…), liste complète en français. Le récapitulatif se lit en phrase et signale un lien existant. La fiche reste ouverte ; « Créer et en ajouter un autre » enchaîne.
- Onglet Liens : liens regroupés par sens, en français, avec leur raison ; chaque nom ouvre sa fiche, suppression au survol.
- Filtres du graphe : « Moi » coche les types de ce qui te concerne (tâches, mission, OKR…), retire le focus et indique ce qu'il a trouvé ; il signale une identité non déclarée.

## 0.1.158

- Copilot 0.6.35 et VS Code 0.1.158 : écrans repensés pour un panneau étroit (la moitié de l'écran dans Copilot).
- Fiche priorité : panneau latéral pleine hauteur avec de vraies marges, sujet et pastilles de résumé (priorité, avancement, échéance, entité), prochaine action en tête, grande description, champs regroupés (Planification, Rattachement, Liens), autres produits et équipes en pastilles, boutons toujours visibles.
- Mémoire : en-tête sur une ligne — sélecteur de vue (recherche, nouvelle vue, actions, accès de l'agent), « Enregistrer » seulement si la vue est modifiée, bascule Tableau / Graphe, menu ⋯ ; l'état de curation ne recouvre plus les vues. Le titre d'une ligne du tableau ouvre sa fiche.
- Filtres du graphe dans un tiroir : le bouton Filtres l'ouvre et le referme (Échap aussi) et compte les filtres actifs ; recherche par groupe, type ou valeur (« OneFF » → Équipes › OneFF, Produits › OneFF) ; raccourcis Tout (un second clic masque tout), Moi, Organisation, Produit & delivery, Pilotage, Sans le bruit ; types en pastilles groupées, › pour choisir des valeurs ; relations et focus repliés.
- Recherche : nouveau critère `moi:` (ton périmètre, ce dont tu es responsable ou contributeur, ta mission, tes tâches et tes notes).
- Fiche d'entité : même structure pour tous les types — en-tête (type, statut, description entière, faits clés, actions), Synthèse ouverte par le bloc du type (résultats clés d'un OKR, mesure d'un KPI, besoin d'une demande, ce que porte une équipe…), liens regroupés par sens et cliquables, à faire, points d'attention, décisions ; onglets Liens, Activité, Document (sans l'en-tête YAML) ; compteurs en pied.
- Les cases à cocher (filtres, listes) affichent de nouveau leur état coché.
- Copilot : la curation automatique démarre de nouveau ; le SDK de l'application exige désormais un mode explicite (« mode is required »).

## 0.1.157

- Copilot 0.6.34 et VS Code 0.1.157 : recherche combinée dans la mémoire, pour le tableau comme pour le graphe. Un mot seul cherche aussi dans les tags, les alias, la description et la chaîne des parents (`bcp` trouve tout ce qui est rangé sous BCP). Les critères se combinent et doivent tous être respectés : `tag:`, `type:`, `équipe:`, `projet:`, `domaine:`, `dans:` (n'importe quelle entité), `source:` (ce qui vient d'un document) ; `,` pour « l'un ou l'autre », `-` pour exclure. La barre propose les tags, types, entités et documents existants.
- Périmètre d'une entité : tout ce qui est rangé sous elle à toute profondeur, puis ce qui y est directement relié (personnes, décisions, tâches…). Clic droit sur un nœud : **Afficher le périmètre** ; sur une capture : **Afficher ce qui vient de ce document**.
- **Épingler dans la vue** garde une recherche comme filtre d'une vue enregistrée, pour retrouver un périmètre en un clic.

## 0.1.156

- Graphe : les nœuds se sélectionnent et se déplacent de nouveau ; des fenêtres fermées (détail, revue Inbox) restaient invisibles au-dessus du graphe et captaient les clics.

- Copilot 0.6.33 : validation des observations dans la conversation. Après une curation, l'agent présente ses propositions (extrait exact, entité, date) et applique ta décision : accepter, refuser ou corriger puis accepter (`oneagent_review_observation`, `oneagent_list_observations`). Il ne décide jamais seul ; ce qui n'est pas tranché reste dans l'Inbox, qui devient le reste à traiter et l'historique. Le bilan de santé compte les propositions en attente.
- Copilot 0.6.33 : « Reingest » sur une capture affiche « indexée et en attente de curation » au lieu d'une erreur quand la curation automatique n'est pas disponible dans l'application Copilot ; la capture quitte l'état d'échec.
- Curation par l'agent : une ancienne capture est rédigée comme un historique daté et ses désaccords avec une connaissance plus récente sont signalés, jamais présentés comme l'état actuel.

## 0.1.155

- Copilot 0.6.32 : maintenance de la mémoire par l'agent. `oneagent_memory_health` produit, sans rien modifier, un bilan de santé : doublons probables (libellé, identifiant ou alias identiques ou quasi identiques, y compris entre types), entités isolées, contradictions entre observations, pages wiki obsolètes ou références cassées, captures à curer, indicateurs non mesurés. L'agent vérifie, propose un plan, n'applique que ce que l'utilisateur valide, puis relance le bilan.

## 0.1.154

- Copilot 0.6.31 : la curation des captures se fait par l'agent de la conversation (`oneagent_list_curation_queue`, `oneagent_reingest_capture`, `oneagent_resolve_entities`, `oneagent_propose_observation`, `oneagent_finish_curation`). Dans l'application Copilot, la curation automatique ne peut pas démarrer de moteur séparé : les captures restent « à curer » avec une consigne claire, au lieu d'échouer avec une erreur technique.
- L'agent gère toute la mission : création et modification de la mission, des entretiens individuels (import d'entretiens passés compris) et du bilan, avec le format exact de chaque opération ; suppression d'un entretien ou d'une contribution (`oneagent_career_delete`).

## 0.1.153

- Copilot 0.6.30 : l'agent peut modifier, fusionner et supprimer les entités et supprimer les liens du graphe (`oneagent_update_entity`, `oneagent_merge_entities`, `oneagent_delete_entity`, `oneagent_delete_relation`). La fusion d'un doublon transfère ses liens, notes et pages wiki vers l'entité conservée.
- Les suppressions et fusions sont signalées comme destructives : l'agent présente le plan et attend l'accord avant de les exécuter. Une entité encore citée par des notes n'est supprimée que si ses notes sont réaffectées à OneAgent.

## 0.1.152

- Copilot 0.6.29 et VS Code 0.1.152 : le nouveau design des écrans (styles web Vitamin Play, Apache-2.0) arrive dans les deux plugins, avec mise à jour automatique. Composants, couleurs, espacements, icônes, thèmes clair et sombre ; police du système.
- Sans polices ni logos Decathlon, qui ont leurs propres licences, et sans dépendance à un registre privé. La diffusion redevient publique, comme avant 0.1.151.

## 0.1.151

- Toutes les pages suivent Vitamin Play, le design system de Decathlon : composants, couleurs, typographie, icônes et symbole Decathlon officiels, thèmes clair (wonder-light) et sombre (wonder-dark). Cockpit VS Code et Copilot, écran Priorités, fenêtres de détail et lecteur de documents.
- Diffusion privée uniquement : le VSIX se télécharge depuis les releases du dépôt privé OneAgent. Les polices Decathlon étant sous licence, cette version n'est pas publiée dans le dépôt public de releases.

## 0.1.150

- Copilot 0.6.28 et VS Code 0.1.150 : la détection de Node.js hors du PATH (Copilot 0.6.27) arrive aussi dans l’extension VS Code. Aucun autre changement fonctionnel.
- Publication automatique réparée : le script appelait l’API GitHub avec une barre oblique finale (`repos/…/OneAgent-release/`), refusée en 404. Aucune release VSIX n’avait été publiée depuis 0.1.124 ; 0.1.125 à 0.1.149 n’ont pas de release.

## 0.1.148

- Copilot 0.6.26 expose la création d’entités avec leur contenu Markdown, la lecture du vocabulaire du workspace et la création/lecture des relations. Le skill ne demande plus de remplacer une entité par une note ou de la créer manuellement.
- Les écritures du moteur renvoient leur résultat JSON aux outils ; une relation vers une entité inexistante est refusée. IDs existants, Markdown complet et contexte strict couverts par les tests.

## 0.1.147

- Nouvelle page Ma mission : objectifs et résultats clés/KPIs, missions par versions de périmètre, entretiens individuels et bilan annuel. Interface identique dans Copilot 0.6.25.
- EI avec rubriques de ressenti, décisions, apprentissages, performance par objectif et retours du manager ; point daté des objectifs et indicateurs, correction explicite des entretiens réalisés.
- Contributions hors mission conservées avec date, impact et preuves, depuis un EI, la mission ou une note/tâche/priorité ; valorisation dans le bilan sans double comptage.
- Enregistrement automatique avec protection des brouillons et révisions ; décisions transformables en tâches ordinaires sur demande. Documents Markdown privés indexés dans Mémoire.
- Propositions de rédaction Copilot à relire avant application ; le passage IA reste en lecture seule et ne bloque pas la file des sauvegardes.

## 0.1.146

- Sauvegardes suivies d’une actualisation ciblée de la page active, sans chargement global ni reconstruction des pages masquées. Les pages concernées sont actualisées à leur prochaine ouverture, y compris après les changements détectés par VS Code.
- Classement des priorités immédiat dans le tableau : déplacements successifs enregistrés dans l’ordre, sans relecture de la liste ; conservation du focus et des accordéons.
- Révisions des lignes mises à jour dès la confirmation du classement. En cas d’échec, retour au dernier classement confirmé et annulation des déplacements suivants, sans réessai automatique.
- Même interface partagée avec Copilot 0.6.24 ; confirmations de sauvegarde et protection des brouillons conservées.

## 0.1.145

- Tâches, Notes et Mémoire utilisent toute la largeur : les fiches s’ouvrent dans une grande fenêtre au clic, comme l’Inbox. Réglages propose un bouton Actions et diagnostics. Même interface dans Copilot 0.6.23.
- Fermeture par bouton ou Échap, avec protection des brouillons ; les actualisations conservent les modifications et la fenêtre se ferme après confirmation de l’enregistrement.
- Cartes de tâches plus compactes : descriptions limitées à trois lignes, contenu complet dans la fiche.
- Capture corrigée : les champs sont transmis avant la fermeture du formulaire.

## 0.1.144

- Toutes les propositions en attente (Markdown, wiki, graphe et informations sourcées) rejoignent To review, les plus récentes en premier. Other proposals ne masque plus les documents à relire.
- Inbox en pleine largeur, historique repliable et grande fenêtre de relecture au clic, commune à Copilot 0.6.22.
- Édition Markdown et instructions de correction conservées pendant les actualisations ; fermeture protégée et abandon explicite des modifications locales.

## 0.1.143

- Le filtre Sujet liste les priorités par titre avec recherche et sélection multiple, distinctes des entités rattachées.
- Réinitialiser efface la sélection et la recherche du menu. Un second clic retire le tri actif et retrouve le classement manuel.
- Recherche, boutons et sélecteurs alignés sur une hauteur commune. Même interface dans Copilot 0.6.21.

## 0.1.142

- Priorités adopte le tableau et les vues de Mémoire, avec les mêmes contrôles de colonnes et styles partagés avec Copilot 0.6.19.
- Colonnes masquables, ordre par glisser-déposer ou clavier, largeur réglable, filtres recherchables dans les en-têtes et présentation enregistrée par vue.
- Onglets, sélecteur Toutes les vues, création sans filtre et Enregistrer sous pour copier les réglages courants ; anciennes vues conservées.
- Classement manuel, révisions des écritures, tâches en accordéon et retrait sans suppression de tâche conservés. L’agent et les exports privés préservent les réglages de colonnes.

## 0.1.141

- Tableau Mémoire pleine largeur partagé avec Copilot 0.6.18 : en-têtes triables, filtres de colonnes recherchables à cases multiples, compteurs contextuels, dates et texte.
- Colonnes optionnelles, largeur réglable et ordre par glisser-déposer ou clavier, conservés avec les filtres et le tri dans chaque vue.
- Création de vues Tableau/Graphe et duplication entre affichages ; Toute la mémoire distincte des anciennes vues All/Tout conservées.
- Sélection de lignes indépendante du contexte, ouvertures explicites des Markdown, liens et fiches, sans panneau vide permanent.
- Regroupement des représentations certaines d’un même fichier sans fusion par titre ni suppression ; dates inconnues laissées vides et pagination du catalogue complet.

## 0.1.140

- Tout et Réinitialiser effacent aussi le contexte actif ; création d’une vue avec accès à toute la mémoire et indicateur de l’accès réel de l’agent.
- Sélection d’une vue avec application de son contexte enregistré ; anciennes vues strictes conservées, erreurs de changement signalées sans faux succès.
- Graphe sans plafonds de nœuds/liens ni repli automatique ; Canvas prioritaire, positions conservées, rafraîchissements regroupés et facettes progressives.
- Budget automatique par défaut, réglage manuel explicite, découverte et lecture des Markdown/notes/sources par sections avec curseur et contrôle de révision, sur les deux hôtes.

## 0.1.139

- Espace Mémoire commun avec Copilot 0.6.16 : graphe et liste, vues enregistrées par affichage, filtres multiples par type et entité liée, tri, regroupement et propriétés visibles.
- Catalogue indépendant des limites du graphe : entités, pages Markdown, sources et liens Google Docs/Sheets, notes et tâches. Recherche textuelle dans les titres, descriptions, chemins et liens connus.
- Ouverture directe des fichiers dans l’éditeur de chaque hôte ; les liens source utilisent leur URL. Les recherches ponctuelles restent temporaires et les anciennes vues sont conservées.
- Barre allégée, menus de réglages et sélecteur de vues compact. La fiche devient un panneau superposé avec retour sur fenêtre étroite.

## 0.1.138

- Vues enregistrées des priorités, communes à Copilot 0.6.14 : onglets, filtres multiples, recherche, tri et sens du tri.
- Création, mise à jour explicite, renommage, duplication, suppression de la vue seule et choix d’une vue d’ouverture par défaut.
- Indicateur Modifiée pour les filtres temporaires ; réapplication des critères sauvegardés. Les listes restent dynamiques et Mon classement conserve le rang global.
- Révisions partagées contre les modifications concurrentes, maintien des brouillons après une erreur et conservation des vues dans les sauvegardes/exports privés. Outils agent identiques dans les deux plugins.

## 0.1.137

- Priorités communes avec Copilot 0.6.13 : périodes Q1–Q4 et année en listes déroulantes, sans nouvelles périodes libres. Conservation des anciennes périodes ambiguës jusqu’à conversion explicite.
- Colonne Type de travail triable et filtres multiples Type de travail, Trimestre et Année issus des sollicitations affichées.
- Accordéon Tâches par priorité : création, rattachement d’une tâche existante, édition et détachement. La même tâche reste visible dans Tâches, sans duplication ni inscription automatique aux priorités.
- Gestion des priorités liées depuis la fiche Tâches, outils agent identiques dans les deux hôtes, contrôle transactionnel des révisions et préservation des liens lors des éditions ordinaires.

## 0.1.136

- Priorités explicites dans VS Code et Copilot 0.6.12 : une tâche ordinaire reste hors de la liste, des compteurs, des filtres et du classement, même avec une urgence élevée ou une échéance.
- Action **Ajouter aux priorités** dans la fiche d’une tâche personnelle : rattachement à une entité existante, conservation de la même tâche, de ses informations et de tous ses liens.
- Action inverse **Retirer des priorités** sans suppression ni archivage de la tâche. Les priorités déjà créées et les éléments précédemment retirés restent disponibles.
- Outils agent pour lire les tâches et ajouter explicitement une tâche existante aux priorités, avec contrôle de révision et respect du contexte strict.

## 0.1.135

- Inbox Markdown (Copilot 0.6.10) : proposition d’un document par l’agent, aperçu formaté, édition et acceptation explicite dans le cockpit partagé.
- Publication privée et recherche SQLite FTS, sans embeddings. La proposition ne modifie aucun fichier avant validation.
- Contrôle des révisions du brouillon et du document cible ; conservation des corrections lors d’un échec d’enregistrement.
- Nouveaux outils pour proposer, lister, lire et corriger les documents en attente. La curation automatique reste soumise à la validation des observations.

## 0.1.134

- Correction du retrait des priorités (Copilot 0.6.9) : la tâche native reste dans
  Tâches avec son état, ses informations et tous ses liens.
- Indicateur de présence indépendant du statut, exclu des compteurs, facettes
  et du classement. Les éditions ordinaires ne réactivent pas la priorité.
- Actions de ligne compactes : crayon et menu ⋯, avec confirmation de retrait.
- Vue « Retirées des priorités » et remise en liste de la même tâche, disponible
  aussi pour l’agent avec contrôle de révision.

## 0.1.133

- Priorités communes à VS Code et Copilot 0.6.8 : filtres à cases à cocher,
  sélection multiple et recherche dans les choix présents dans les sollicitations.
- Choix et compteurs calculés avant pagination, en tenant compte des autres
  filtres. Les choix de création conservent toutes les entités disponibles.
- Suppression explicite d’une sollicitation depuis la ligne ou la fiche, sans
  la marquer terminée. L’entité, les sources et les notes liées sont conservées.
- Suppression transactionnelle avec contrôle de révision, disponible aussi
  pour l’agent sur demande explicite, et sans répétition automatique en cas d’erreur.

## 0.1.132

- Suppression de BMAD Readiness dans les deux plugins (Copilot 0.6.6) : score
  dans l’en-tête, indicateur et carte Today, outil agent, commande et calcul CLI.
- Nettoyage des styles, exemples, prototypes et instructions associés. Les
  questions, risques, tâches, priorités et imports BMAD restent disponibles.

## 0.1.131

- Classement manuel des priorités par glisser-déposer, affiché par défaut et
  commun à VS Code et Copilot 0.6.5. Les filtres et tris par colonne ne l’effacent pas.
- Poignée avec rang, repère avant/après, déplacement au clavier avec ↑ / ↓ et
  bouton Mon classement pour retrouver cet ordre après un tri.
- Réordonnancement transactionnel protégé contre les déplacements simultanés,
  sans modifier priorité, échéance, avancement, sources ou rattachements.
- Outil agent de classement explicite avec révision globale, conservé dans la
  mémoire et l’export privé. Les nouvelles lignes sont ajoutées en fin de liste
  après un premier classement manuel.
- Les outils Priorités MCP respectent le contexte strict de l’agent ; les vues
  manuelles conservent leur périmètre portfolio explicite.

## 0.1.130

- Priorités communes à VS Code et Copilot 0.6.4 : produit principal et plusieurs
  produits ou équipes partenaires, avec un filtre portant sur toutes les
  participations et des filtres distincts pour le principal et les partenaires.
- URL source séparée du lien de documentation, conservée à l’édition et
  exploitable par l’agent pour retrouver le Google Sheet d’origine.
- État En cours reconnu dans Priorités, Tasks, Today et les fiches d’entités.
- Nature Sujet / Tâche modifiable, filtre permettant de séparer les listes,
  bouton Modifier visible et compteurs respectant les filtres de champ.
- Tous les nouveaux champs peuvent être créés et modifiés par les deux agents,
  avec conservation des champs omis et des liens préexistants.

## 0.1.129

- Fiches des entités corrigées dans le graphe commun à VS Code et Copilot 0.6.3 :
  la consultation manuelle fonctionne aussi hors du contexte strict de l’agent,
  sans modifier ce contexte ni ses droits de lecture.
- Diagnostic et bouton Retry dans la fiche et l’espace de travail en cas
  d’échec, de réponse invalide ou d’absence de réponse, avec protection contre
  les réponses obsolètes après une nouvelle tentative.

## 0.1.128

- Écran Priorités intégré au thème du cockpit commun à VS Code et Copilot 0.6.0,
  avec sujet, description, produit concerné, attendu par, priorité, deadline et URL.
- Rattachement obligatoire à une entité existante lors de la création ou de
  l’édition ; les anciennes tâches sans rattachement restent visibles à corriger.
- Tri ascendant/descendant par colonne et filtres combinables par champ, appliqués
  avant la pagination ; conservation des estimations et des dates à préciser.
- Création et modification de tous les champs par les agents des deux hôtes,
  avec détection des conflits sur la tâche et ses liens ; actualisation des autres
  vues après un enregistrement dans le cockpit.

## 0.1.127

- Partage d’une même mémoire locale avec Copilot 0.5.1 : récupération automatique
  des verrous dont le processus propriétaire est confirmé arrêté, attente des
  opérations actives et diagnostic du propriétaire en cas de blocage.
- Arrêt du daemon par fermeture de son entrée : les opérations en cours se
  terminent et libèrent la mémoire avant la fermeture. Une réponse perdue ou un
  délai dépassé ne déclenche plus une deuxième écriture automatique.

## 0.1.126

- Cockpit partagé avec le plugin Copilot 0.5.0 : graphe 2D/3D, notes, Inbox,
  sources, Today, contextes, aide et réglages utilisent le même renderer et
  le même contrôleur métier dans les deux hôtes.
- Ajout de l’écran Priorités dans le cockpit VS Code, avec le même tableau,
  les mêmes formulaires et la même protection contre les éditions obsolètes.
- Adaptateurs Copilot pour dialogues, aperçus de fichiers, onboarding après
  installation et curation avec les règles de validation communes.

## 0.1.124

- Show newly saved notes in the Notes list as soon as local storage confirms the write, while search indexing and cockpit refresh continue.
- Keep the saved note visible across older background snapshots and prevent repeated Save clicks from creating duplicates.

## 0.1.123

- Show progress immediately when checking for updates and stop network requests that do not respond.
- Report a manually requested result even when an automatic update check is already running, and log failures in OneAgent Output.

## 0.1.122

- Keep the Notes editor and its keyboard focus intact when background note details or cockpit state refreshes arrive.

## 0.1.121

- Add an Open Markdown action to the selected entity in the graph, opening its primary page directly in the VS Code editor when the file is accessible.

## 0.1.120

- Give the agent a dedicated action to save notes and open questions directly in the Notes page.
- Add `@memory /note` for quick capture and route generic note captures through the same path, without starting curation or building a context pack.
- Refresh and index saved notes so they appear promptly in OneAgent.

## 0.1.119

- Store entity knowledge in Markdown pages while keeping links, tasks, provenance, and full-text indexes in SQLite.
- Replace local embedding and vector search with SQLite full-text search; no local embedding server is required.
- Migrate existing workspaces automatically after the VSIX update and reload, with a backup and a one-time migration marker.
- Let the agent create and update entity pages through explicit Organization actions.

## 0.1.118

- Make entity groups in the Notes picker expandable and scrollable while searching, so a different linked entity can be selected.

## 0.1.117

- Document every supported `@memory /ingest` shortcut for pasted text, file attachments, editor selections, and complete open documents.
- Add `@memory /oneagent-help` so users can ask questions grounded in the English guides bundled with OneAgent, independently of the workspace runtime.
- Link each chat help answer to its most relevant built-in guide and keep model context bounded with a useful fallback when Copilot is unavailable.

## 0.1.116

- Add a dedicated Notes workspace to create, edit, filter, resolve, archive, and restore entity-linked notes and open questions.
- Index manual notes locally for search and agent context, while keeping saved content safe when the embedding service is temporarily unavailable.
- Add searchable, built-in English guides for ingestion, entities, Graph views, agent context, Context Packs, daily work, review, updates, and the complete oMLX/BGE-M3 setup.
- Distinguish a first installation, the first use of each workspace, and an extension update so OneAgent shows the right welcome or What's new experience.
- Make capture revisions atomic and let deferred embedding backfill discover chunks created while indexing is already running.

## 0.1.115

- Publish a validation release for the corrected in-app VSIX update flow and the new Settings update button.

## 0.1.114

- Install downloaded updates from an explicit local or remote VSIX file URI accepted by VS Code, instead of the extension's unsupported internal storage URI.
- Distinguish update lookup failures from VSIX installation failures and explain the `No Servers` compatibility error clearly.
- Add a Check for updates button to the OneAgent cockpit Settings screen.

## 0.1.113

- Validate the complete public GitHub release and in-app VSIX automatic update path introduced in 0.1.112.

## 0.1.112

- Check the public `OneAgent-release` repository daily and install newer stable VSIX releases automatically from inside VS Code.
- Verify every downloaded VSIX against its published SHA-256 checksum before installation and keep a manual update command plus an opt-out setting.
- Publish versioned VSIX and checksum assets to the dedicated public release repository while keeping the development repository private.

## 0.1.111

- Replace product-scoped agent Inbox reads with typed `kind:id` entity filters and apply the same generic boundary to curation-package discovery.
- Retire the ambiguous Wiki `list` action, compact entity/package responses, and return the exact proposal id and next action from Wiki writes.
- Make Inbox accept/reject responses valid JSON on first execution and idempotent retries so a successful publication is never reported as a parsing failure.
- Automatically resolve compatible single- and multi-source Wiki evidence without requiring agents to inspect conversation files, SQLite or shell output.

## 0.1.110

- Unify capture ingestion, observations and Wiki synthesis on typed graph entity references; agent tools no longer accept or infer `productId` for these workflows.
- Resolve repository Wiki scans and projections from generic repository entities and graph relations, including products created only in the Knowledge Graph.
- Migrate source associations to `source_entities`, backfill observation subjects and keep entity-scoped search, cards and Context retrieval consistent.
- Run the daily dependency and GitHub repository refresh from generic entities and `depends_on` relations, then reindex updated repository entities.

## 0.1.109

- Treat products and repositories as ordinary graph entity kinds rather than requiring dedicated creation actions.
- Route every agent-requested entity creation through a pending Inbox graph-change proposal; direct Organization upserts update existing entities only.
- Show related database-backed product entities in Cockpit filters while keeping external product subgraphs outside the selected portfolio boundary.

## 0.1.108

- Check configured product dependencies and linked GitHub repositories once every 24 hours or at the next VS Code startup.
- Fast-forward only clean repositories, preserve dirty or divergent worktrees, and reindex products whose repositories changed.
- Add a manual repository sync command and an opt-out setting for daily synchronization.

## 0.1.107

- Resolve Node from the configured path, the extension environment, or VS Code's embedded runtime so packaged installs work when GUI applications do not inherit a shell PATH.
- Report daemon startup only after the process has actually spawned, avoiding misleading `pid undefined` messages.

## 0.1.106

- Allow individual or batch observation rejection without entering a reason, while keeping optional audit notes and requiring rationale for corrective operations.

## 0.1.105

- Replace per-tool confirmation dialogs during bounded autonomous curation with one consolidated completion notification, while preserving confirmations for ordinary interactive tool calls.

## 0.1.104

- Raise the default Context Pack budget from 12,000 to 64,000 tokens and expose it as a VS Code setting.
- Remove the hidden 5,000-token participant cap and size Context delivery against the selected model.
- Explain the active context specifically during ingestion, and require an explicit target in strict mode.
- Diagnose curation failures per turn and tool call, persist the reason on the capture card, and open the OneAgent output directly from the error notification.
- Keep bounded internal curation tool calls free of automatic Context Pack injection.

## 0.1.103

- Detect legacy research pages stored under `products/<product>/discovery/` during Wiki migration and lint.
- Move pages automatically only when controlled metadata binds them to an existing product-scoped Discovery.
- Keep unbound interviews and research notes in review with explicit guidance to re-ingest them as captures instead of inventing graph entities.

## 0.1.102

- Resolve hyphenated entity identifiers safely in SQLite FTS and Context suggestions.
- Enforce canonical entity-owned Wiki paths and reject path-only writes and proposals.
- Detect and migrate flat legacy `discovery/<id>.md` pages into product-scoped `discoveries/<id>/index.md` slices.
- Prevent canonical and legacy Wiki copies from being merged silently in Discovery context.
- Make agents fail closed when structured mutations fail instead of editing SQLite or Markdown directly.

## 0.1.101

- Clarify that Inbox observations add sourced information to existing entities, with quantitative results presented as evidence rather than entities.
- Fix saved Graph views remaining dirty after a successful update and show explicit update progress and confirmation.
- Automatically select accepted target-compatible evidence for Wiki decisions and writes, with precise subject diagnostics when evidence is incompatible.
- Block legacy placeholder Wiki proposals that cannot publish a durable page.

## 0.1.100

- Add Discovery as a core, product-scoped entity with a validated research lifecycle and outcomes.
- Keep user interviews as source captures while aggregating interviews, evidence, insights and feature requests around their Discovery.
- Open a dedicated Discovery view in the Graph side panel with its synthesis, sources, observations, decisions, risks and next steps.
- Teach curation, Copilot tools and wiki layout rules how to create, relate and document Discoveries consistently.

## 0.1.99

- Add Mission → OKR → KPI outcome steering while keeping key results inside their OKR.
- Turn Today into an outcome dashboard with KPI trends, sparklines, alerts and expected work contributions.
- Add immutable KPI measurements, before/after comparisons, archival and provenance-aware export/import.
- Expose outcome operations consistently through the Cockpit, CLI and Copilot Outcomes tool.
- Add contextual search planes and enriched entity spaces under the active Context boundary.

## 0.1.98

- Turn capture interpretations into exact, revision-aware sourced observations.
- Review observations by source package with partial accept, correction, merge, rejection and audit history.
- Surface accepted knowledge, weak signals, corroborations, contradictions and stale evidence in entities and Context Packs.
- Keep wiki pages optional and require accepted observations plus an explicit durable-documentation reason.
- Expose the same review workflow in the Cockpit, CLI and Copilot tools under the active strict context boundary.

## 0.1.97

- Send the complete versioned Context Pack to the agent with a stable session identity.
- Include relevant tasks and Inbox weak signals in Context Packs under the same scope and token budget.
- Refresh monitored Context Views when memory changes while keeping suggestions reviewable.
- Show each Context suggestion's reason, confidence and estimated token cost in the Graph panel.

## 0.1.96

- Preserve the local Context draft when an automatic cockpit refresh arrives before activation.

## 0.1.95

- Open a floating Context control panel directly over the Graph when switching from Navigate to Context.
- Activate or update the current Context View without leaving the Graph.
- Prepare, inspect and revisit versioned Context Packs with token budget, entries and provenance.

## 0.1.94

- Fix extension activation after the Context control plane release.
- Add a module-load smoke check so startup-time reference errors fail packaging.

## 0.1.93

- Add persistent, versioned context views with explicit inclusion, proposal and exclusion roles.
- Compile context packs for agent interactions with source, relation, time, validation and token-budget policies.
- Expose the context control plane consistently through the cockpit, CLI and Copilot tools.

## 0.1.91

- Add `@memory /migrate-wiki` to preview the canonical wiki migration.
- Add `@memory /migrate-wiki apply` with explicit confirmation, automatic backup and post-migration lint.

## 0.1.83

- Keep the Graph side panel focused on inspecting and editing the selected entity or explicit relation.
- Remove the Graph side panel from Today, Captures/Sources and other unrelated views.
- Move Agent Context and runtime diagnostics to Settings, and explain planning readiness in Today.

## 0.1.82

- Raise the cockpit graph capacity to 500 visible nodes and 1,200 visible edges.
- Preload larger graph slices for search and filtering, with explicit truncation diagnostics.
- Increase graph repulsion to improve readability in dense views.

## 0.1.81

- Prepare OneAgent for Visual Studio Marketplace distribution.
- Use the Marketplace as the update channel.
