# Work items and studies

The **Product** space holds your **work items**: the subjects you work on, whatever they started from. There is one kind of work item. You never choose a type: you write what you know, and the rest stays empty for as long as you want.

## What a work item holds

- **Problem**: what goes wrong or is needed, and for whom.
- **Solution**: what will be done about it.
- **Good to know**, only when it is true. Several can be, and adding one never moves the item:
  - **Asked by**: who asked, with their words, and whether they got an answer.
  - **Promised to**: who counts on you for it, and for when.
  - **Waiting on**: who owes you something, what, and when you expect it.
  - **Bug**: something that does not work as expected, with its severity.
- **Sub-items**, when there are several possible ways or several parts to follow on their own. Each has its own step, quarter and priority.

Only the title is needed. Nothing that is empty is asked, counted or shown as missing.

## Steps

Every item follows the same path: **Problem, Study, Solution, Plan, Spec, Delivery, Follow-up**, then it is closed. An item starts with the four usual steps (Problem, Solution, Delivery, Follow-up). A sub-item starts with Solution and Delivery. **Change the steps**, under the line, adds or leaves out any of them with a click.

You do not move an item from step to step: its step is **read from what it holds**. Write the problem, and the item is at its solution. Write the solution, and it is at its delivery. Say it is delivered, and it is at its follow-up. Choosing a quarter adds Plan, starting a study adds Study, linking a spec adds Spec.

If the reading is wrong, click a step to set it yourself. It stays there until something new is filled in, or until you choose **Back to automatic**.

In **Settings → Work item steps**, click a step to rename it, or to change what it is for, who acts and what the agent does there.

## A work item's page

1. **Where it is**: its steps, then **Next** with what to do now. The **⋯** menu closes the item, makes it a sub-item of another one, or makes a sub-item a work item of its own.
2. **Problem** and **Solution**, as you wrote them. The agent can propose either one.
3. **Sub-items**: choose **Go** (with a quarter and a priority), **Study first**, **Later** or **Drop** for each, add why if you want (it is reused in the answers), then **Record the decision**. The item then waits for the ones you keep.
4. **Part of**, on a sub-item: the item it belongs to, read from there.
5. **Journey**: how it moved, from the first signal to today, then what comes next.
6. **Only if you need it**: a study, the expected outcome (what will change, the indicators, what must not get worse), the impact, the evidence.

The column on the right holds its state, its product, what is good to know, its planning and its links. Click a value to change it. Every block folds with the arrow before its title, and stays folded on the other items until you unfold it.

## Studies

A study is how you learn before you decide. It starts from a template: **Discovery** (is the problem real, for how many people, what it costs), **Simple**, **Experiment**, **Functional design** (tracks, chosen direction, draft journeys and rules, before BMAD) or **Feasibility**. Every study ends with a decision.

**Open** shows its parts: write each one, or let the agent draft it (it answers in the chat and saves the part once you agree). A discovery reads the problem, its impact, its evidence and its expected outcome from each item it covers: you write them on the item. Text written in a study before is kept.

In **Settings → Study templates**, choose the parts of each template: untick a part you do not use, move them, add your own. What was written in a part you turn off is kept, and shows again if you turn it back on.

- **Present** shows the study as one page to show in a meeting. **Back** returns to the work item.
- **Copy for a doc** copies it as Markdown, with its titles, lists and tables, to paste in a Google Doc.
- **Send to BMAD** asks the agent to start the BMAD brief or PRD from it. Once the BMAD document exists, the study shows **Continued in BMAD** and stays as it was sent: the spec lives in BMAD.

## The lists

Filters and groups by product show only your products, from **Settings → General → My products**. A work item that belongs only to another team's product shows under **Other products**. With no product ticked, every product counts.

**Filter → Good to know** keeps the items with no solution yet, those to answer, promised, waiting on someone, or the bugs. **All work items** can be grouped by **Main item**: each one leads its sub-items.

## Tracked in a shared sheet

A work item that comes from a shared Google Sheet shows **Tracked in** with the sheet and its row: the cells of the row, what waits to be sent, and the sheet's history. Selecting the sheet's name opens it in **Shared sheets**; **Open in the sheet** opens the Google Sheet.

When the agent reads a sheet, its updates wait in the Inbox (**From your shared sheets**), which opens their review in **Shared sheets**. Only live rows are proposed: rows already done or closed in the sheet are only counted, rows on hold wait unchecked in **On hold**. The review lists the rows that are items you already have first (the agent matches them by meaning), then your new rows and the rows you wait on; **Apply** stays at the bottom of the screen.

Each row shows what accepting does with it and what it says in the sheet. It asks one question, whether it is something you already have: **Yes, it updates** the item you find by typing a few letters of its name, **No, create it**, with what is good to know about it already filled from the row, or **Not for me**. **Why this choice** explains what OneAgent proposes.

## Messages to the agent

Every agent button shows its message first: edit it, then **Send to the chat**. The box says **Sending…**, then **Sent**, or why the chat did not take it; **Copy** stays there to paste it yourself.

## Convert a memory that still has types

Versions before this one gave each work item a type (problem, solution, request, bug, commitment, dependency). Product then opens on **One kind of work item**, with one button: **Convert my work items**.

- A copy of your whole memory is made first, beside it, and checked. Without it, nothing is converted. To go back, tell the agent “go back to the copy made before the conversion”: it opens in a new folder and becomes your memory, and the converted one stays on disk.
- Every work item is converted with its texts, links, tasks, dates and history. What the type meant becomes what is good to know: who asked, who it is promised to, who you wait on, a bug.
- A problem and its only solution become one item with both texts. What someone asked about a problem becomes their words on it. Untick a pair to keep both.
- What waits for your answer is converted too, and still waits: the proposals of the Inbox, the old Priorities, the rows of your shared sheets. Nothing is accepted for you.
- What is missing stays empty.

The texts stay as they were written. If you want, **Read them again with the agent** sorts each one: what is the problem, what is the solution, who asked, who you wait for. Each change waits in the Inbox, under **Read again by the agent**, with what it replaces crossed out. Accept them one by one, or all at once.
