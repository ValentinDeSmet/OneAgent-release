# Topics and studies

The **Product** space holds your **topics**: the subjects you work on, whatever they started from. There is one kind of topic. You never choose a type: you write what you know, and the rest stays empty for as long as you want.

## What a topic holds

- **Problem**: what goes wrong or is needed, and for whom.
- **Solution**: what will be done about it.
- **Good to know**, only when it is true. Several can be, and adding one never moves the item:
  - **Asked by**: who asked, with their words, and whether they got an answer.
  - **Promised to**: who counts on you for it, and for when.
  - **Waiting on**: who owes you something, what, and when you expect it.
  - **Bug**: something that does not work as expected, with its severity.
- **Sub-topics**, when there are several possible ways or several parts to follow on their own. Each has its own step, quarter and priority.

Only the title is needed. Nothing that is empty is asked, counted or shown as missing.

In the memory and in the graph, a topic is one entity, of the kind **topic**, bigger than the others in the graph. A sub-topic is a topic that is **part of** another one: in the graph, it sits inside its topic. Its text is its solution, and its problem is read from its topic. The agent and the cards name a topic by its reference, such as `topic:delivery-without-deposit`, made from its title, in English, like every text OneAgent writes.

## Steps

Every item follows the same path: **Problem, Study, Solution, Plan, Spec, Delivery, Follow-up**, then it is closed. An item starts with the four usual steps (Problem, Solution, Delivery, Follow-up). A sub-topic starts with Solution and Delivery. **Change the steps**, in the menu of a step, adds or leaves out any of them with a click.

You do not move an item from step to step: its step is **read from what it holds**. Write the problem, and the item is at its solution. Write the solution, and it is at its delivery. Say it is delivered, and it is at its follow-up. Choosing a quarter adds Plan, starting a study adds Study, linking a spec adds Spec.

Each step says where it is: **done** (a tick), **in progress** (half filled) or **to do**. When the reading is wrong, say it yourself:

- **Click a step**: done becomes not done (in progress), and a step not done becomes done. A solution that is written while the work on it goes on stays in progress until you say it is done.
- **Right-click a step** (or its menu key): **To do**, **In progress** or **Done**, what the step holds, and what can be done there (link the spec, answer who asked, draft the answer, open the study). **Back to automatic** forgets your word, and **Leave this step out** or **Change the steps** choose the steps it needs.

Several steps can be in progress at once, and a step further on can be done first: plan before the solution is settled, for example. The item is at the first step in progress. Your word stays until you go back to automatic: nothing the agent reads later changes it.

In **Settings → Topic steps**, click a step to rename it, or to change what it is for, who acts and what the agent does there.

## A topic's page

1. **Where it is**: its steps, each with where it is. **Closed**, at the end, closes the item. The **⋯** menu also closes it, makes it a sub-topic of another one, or makes a sub-topic a topic of its own.
2. **Documents and tickets**, right under the steps: its Jira tickets, its spec, its designs, the meeting notes or the document it was read from, as small chips. A click opens the original; **+ Link** adds one with a name, and **×** removes one you added. Ticket keys written in its texts show here too when OneAgent knows where your Jira is.
3. **Problem** and **Solution**, as you wrote them, in Markdown: titles, lists, links, tables, quotes, and code. JSON shows with its indentation and its colours, even when it was pasted without it or on one long line, and **Copy** takes it. A visual shows in the text, see below. A long text is folded: **Show all** opens it. **Their words**, under the problem, opens what the people who asked said, when it says more than the problem. The agent can propose either one.
4. **Sub-topics**: choose **Go** (with a quarter and a priority), **Study first**, **Later** or **Drop** for each, add why if you want (it is reused in the answers), then **Record the decision**. The item then waits for the ones you keep.
5. **Part of**, on a sub-topic: the topic it belongs to, read from there.
6. **Journey**: how it moved, from the first signal to today, the steps in progress, then what is still to do.
7. **Only if you need it**: a study, the expected outcome (what will change, the indicators, what must not get worse), the impact, the evidence.

**Every text is written where it is shown**: click the title, the problem, the solution, the impact, a part of a study, the expected outcome or a cell of its indicators, and write in it, with the same letters and its lists. It is saved when you leave it (Enter for a title or a cell, ⌘ Enter for a longer text); Esc gives it back as it was. Type “- ” or “1. ” to start a list, Tab to indent an item. Paste Markdown, a table or JSON: it takes its shape. In a table, Tab goes to the next cell, and adds a line after the last one. **Markdown**, beside **Save**, shows the same text as it is kept, to add a column or write code by hand; **Formatted** goes back. When a text cannot be saved, it stays there with why, and **Try again**.

**A visual shows what words explain badly**: a journey, an architecture, a before and after, the mockup of a screen. Click **draw a visual** under the solution, say what you want to see and send the message, or ask in the chat (“draw the customer journey of this topic”). The agent draws it in the text, in OneAgent's colours, light or dark. Click it, or **Full size**, to see it in large; **change it** asks the agent for a change; to take it away, write in the text and delete it. It is closed: it runs no program and loads nothing from the Internet. Visuals work in a problem, a solution and the parts of a study, and show in the Inbox too.

The column on the right holds its state, its product, what is good to know, its planning and its links. Click a value to change it. A list of people, products, projects or items has a **search**: type a few letters, in any order and without accents, then Enter; someone who is not there yet is added from the same field. Every block folds with the arrow before its title, and stays folded on the other items until you unfold it.

## Studies

A study is how you learn before you decide. It starts from a template: **Discovery** (is the problem real, for how many people, what it costs), **Simple**, **Experiment**, **Functional design** (tracks, chosen direction, draft journeys and rules, before BMAD) or **Feasibility**. Every study ends with a decision.

**Open** shows its parts: write each one, or let the agent draft it (it answers in the chat and saves the part once you agree). A discovery reads the problem, its impact, its evidence and its expected outcome from each item it covers: you write them on the item. Text written in a study before is kept.

In **Settings → Study templates**, choose the parts of each template: untick a part you do not use, move them, add your own. What was written in a part you turn off is kept, and shows again if you turn it back on.

- **Present** shows the study as one page to show in a meeting. **Back** returns to the topic.
- **Copy for a doc** copies it as Markdown, with its titles, lists and tables, to paste in a Google Doc.
- **Send to BMAD** asks the agent to start the BMAD brief or PRD from it. Once the BMAD document exists, the study shows **Continued in BMAD** and stays as it was sent: the spec lives in BMAD.

## The lists

**All topics** opens first: every topic, in roadmap order (quarter, then priority). **✦ What should I work on next?** asks the agent, which answers in the chat. What waits on you is on **Today**, under **Waiting on you**: its **All in Product →** link opens this list on those topics only, and the **Waiting on you ×** chip shows them all again.

Filters and groups by product show only your products, from **Settings → General → My products**. A topic that belongs only to another team's product shows under **Other products**. With no product ticked, every product counts.

**Filter** filters on any field of a topic: quarter, what the quarter commits to, deadline, priority, impact, effort, demand, step, product, parent topic, project, goal, shared sheet, when it was added, what is good to know (no solution yet, to answer, promised, waiting on someone, a bug), who asked, who it is promised to, who it waits on, and the severity of a bug. Choose a field on the left, then tick its values on the right: each value shows how many topics it would keep. Several values of a field keep a topic that has any of them; several fields keep a topic that matches all of them. The same filters apply on **All topics**, the **Board**, the **Matrix**, the **Roadmap** and **Goals**, and each column of **All topics** has its ▾ for the same filter.

The **quarter** is when you plan to do a topic: its column on the roadmap, your decision. It commits to the whole topic, up to its delivery, or only to its **Discovery**: choose it in the Quarter menu of the topic, under **What this quarter commits to**. A topic often has its discovery in one quarter and its delivery in the next: once its discovery is done, move it to the quarter of its delivery and choose **Up to delivery**. A Discovery shows on the cards and in the lists, its effort does not count in the capacity of the quarter (it is the effort of its delivery), and the Plan step waits for the quarter of its delivery. In a decision, **Study first** with a quarter plans its discovery there. The **deadline** is the date it must be done by: promised to someone, or given by a shared sheet. The roadmap flags a topic planned after its deadline (⚑ in red). In Filter, a deadline is **Overdue**, **Within 30 days**, in a quarter, or **Without a date** when it is approximate.

**All topics** can be grouped by **Topic**: each one leads its sub-topics.

## Tracked in a shared sheet

A topic that follows a row of a shared Google Sheet shows **Tracked in** with the sheet and its row: the cells of the row and what changed in it. On your rows, **Update the row** prepares what to write: **✦ Let the agent draft it** (the agent reads what moved on the topic and drafts the status, a comment and the date), or **Write it myself**. You correct the draft, then **Write it in the sheet**: the agent writes exactly those cells, and stops if someone changed one meanwhile. **Read it again** asks the agent to read the sheet; selecting the sheet's name opens it in **Shared sheets**; **Open the row** opens the Google Sheet at that row. A topic not in a sheet can be linked to one of its rows: **Track it in a sheet…**, then type a few letters of the row.

**Shared sheets** shows each sheet as it is, row by row, with what each row is in OneAgent: the topic it follows, **Set aside** (not for you), **Looks like** a topic you have, **Not followed**, or **Same row?** when a followed row may have been renamed. The filters keep **Yours**, **Waiting on them**, **Changed**, **Not followed** or **Done**; the search finds a row by any of its cells. Selecting a row opens it whole: their cells and the ones OneAgent writes, its topic, what changed at the last read, and what you can do: **Follow it** as a new topic (with what is good to know already filled from the row), **It is a topic I have** (type a few letters of its name), **Not for me**, or, for a followed row, **Stop following**.

Reading a sheet puts nothing in the Inbox. What changed on a followed row is taken into its topic at once, marked **from the sheet**: their date becomes its deadline (or when it is expected from them), and on your rows a status word that stands for a step moves the topic there, one that says done closes it. The quarter and the priority never change from a sheet. The **Shared sheets** tab counts what the last read brought that you have not looked at yet.

## What the agent fills in

The agent fills in **everything your text or your document says**: the quarter (“targeted for Q1 2027”), the deadline, the planned dates, the priority, who asked and who waits, the impact, the expected outcome, the value, the effort, the spec and the links. You correct what is wrong: it never replaces a value you set, and never asks for what nobody said.

When the texts of a new item name only one quarter and it was left out, OneAgent fills it in itself. For the items you already have, ask: “fill in what my topics already say”.

## Messages to the agent

Every agent button shows its message first: edit it, then **Send to the chat**. The box says **Sending…**, then **Sent**, or why the chat did not take it; **Copy** stays there to paste it yourself.

## Two items on the same subject

The same subject is often written twice: a problem first, then a Priorities row or a meeting, with another title or in another language. When two items share something (the same Priorities row, the same ticket, the same origin, close titles), **All topics** says how many pairs **may be the same subject**. Nothing is joined on its own:

- **Merge, with this title** keeps one item, with the title you picked. Each field keeps what is filled on either one, and the fuller text when both are. People, their words, links, studies, tasks and sub-topics of both stay. When the two said something different, such as two priorities, OneAgent tells you which one it kept. A text that was not kept stays at the bottom of the page, under **Merged with**.
- **Two different subjects** keeps both, and the pair is not shown again.

A merge cannot be undone. Two titles with nothing in common, such as one in French and one in English, are for the agent to find: ask it “find my duplicate topics”. It shows the pairs and merges only the ones you confirm.

## A memory written before topics

Versions before this one kept a topic as a problem and its parts as features, and before that gave each one a type (problem, solution, request, bug, commitment, dependency). The first time OneAgent opens such a memory after the update, it converts it by itself: there is nothing to click, and Product opens on **All topics** as usual.

- A copy of your whole memory is made first, beside it, and checked. Without it, nothing is converted. To go back, tell the agent “go back to the copy made before the conversion”: it opens in a new folder and becomes your memory, and the converted one stays on disk.
- Every topic is converted with its texts, links, tasks, dates and history. What the type meant becomes what is good to know: who asked, who it is promised to, who you wait on, a bug.
- A problem and its only solution become one topic with both texts. What someone asked about a problem becomes their words on it.
- A part of a topic becomes its sub-topic.
- Each reference follows the title as it is written today, so a reference made from an old French title becomes English: `problem:livraison-sans-consigne` becomes `topic:delivery-without-deposit`. The old reference still leads to it, from the agent, a link or a text that names it, and its page moves with the topics.
- What waits for your answer is converted too, and still waits: the proposals of the Inbox, the old Priorities, the rows of your shared sheets. Nothing is accepted for you.
- What is missing stays empty.

If the conversion cannot run, for example because the copy cannot be written, your memory is not changed: Product says why, the topics read as they are, and OneAgent tries again the next time it starts.

The texts stay as they were written. If you want, the agent reads them again and sorts each one: what is the problem, what is the solution, who asked, who you wait for. **All topics** offers it with **Ask the agent**. Each change waits in the Inbox, under **Read again by the agent**, with what it replaces crossed out. Accept them one by one, or all at once.
