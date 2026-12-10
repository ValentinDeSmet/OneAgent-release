# Tasks and Today

Tasks record actions. Today brings the most relevant actions, questions, reviews, outcomes, and warnings into one operational screen.

## Create a useful task

1. Open **Tasks** and select **Add task**: the card opens on its title.
2. Write a clear action as the title, and a description under it if needed.
3. Choose its status (**To do**, **In progress**, **Waiting** or **Done**), its priority and who does it (**Me** or **Agent**) in one click each.
4. Add a due date when time matters (**No date** removes it).
5. Under **What it is for**, **+ Link it to a work item, a product or a person**; a link is removed with ×.
6. **Create the task**.

A task opens as the same card: its title written in place, its fields in one block, then its notes, and at the bottom where it comes from (added by you, by the agent, accepted in the Inbox…) and when it last changed. **Save** keeps your changes; **Archive** and **To highlight in a one-to-one** sit beside it.

Entity links make the task visible in the right entity workspace and allow focused filtering. Use a precise relationship such as **blocked by**, **needed for**, or **supports** when it adds meaning.

The task board uses the full page width. Click a card (or press Enter on a focused card) to open its full detail window. Long descriptions are shortened on the board and remain complete in the editor. Background refreshes preserve edits; closing or pressing Escape asks you to save or explicitly discard unsaved changes. A successful save closes the window and returns focus to the board.

## Organize the task board

Tasks and the Product **Board** share the same board. Its bar reads from left to right:

- the **view**: **My week** (your tasks by due date: Overdue, Today, This week, Next week, Later, No date; the page opens on it), **All tasks** (by status) or **By product** (one row per product of yours, from **Settings → General → My products**, then **Other products** and **No product**); “· edited” shows that you changed it, and the view menu resets it;
- the **search** and **Filters**: what it is for, product (yours, **Other products** or none), priority and who it is assigned to; several values combine with OR, several filters with AND;
- **Columns**: status, due date, priority or what it is for; **Rows**: none, product, what it is for or priority. A row folds from its header, which shows how many tasks it holds and how many are done;
- **Display**: what the cards show (what it is for, due date, priority, description, links, assignee), comfortable or compact cards, empty columns folded, shown or hidden, the done tasks kept (the last 7 or 14 days, or all), and the order inside a column (due date, priority, recently updated);
- the quick filters, with their count: **Me**, **Overdue**, **Due this week**.

Everything is saved for the page. A card shows its round **check**: one click marks the task done (or open again) without opening it. It then shows what the task is for: the work item first (with its current step, such as “· Study”), otherwise the product or person, with its shape and colour from the graph; hover it to read the whole sentence. Then the due date (red when overdue, orange today or tomorrow), a flag only for high and critical priorities, and who it is assigned to when it is not you.

**Drag a card** to another column to change that field: its status, its priority, or its due date (Today, the end of this week, the end of next week, or no date). An empty column folds into a narrow strip and still takes a card. In the narrow Copilot panel the board shows one column at a time; the buttons above choose which.

- **To do**: not started yet;
- **In progress**: work has started and stays visible in Today;
- **Waiting**: something or someone holds it; say what in its notes;
- **Done**: out of active work, without erasing its history.

Tasks from earlier versions marked pending or ready show under **To do** and keep their value until you change their status.

## A task that is really a work item

A task is an action someone does. A problem, a solution, a request, a bug, a commitment or a
dependency is a work item: it is followed in Product, with its workflow. When a task is really one
of them, open it and choose **Ask the agent to turn it into one**: the agent asks you which kind
it should be and why, and changes nothing before your answer. On your yes it creates the work item
with the task's description and links, then archives the task. **Find the tasks that are work
items**, at the top of the page, does the same for the whole list, one task at a time.

## Follow personal requests in Priorities

**Priorities** is being replaced by Product: what you follow there now lives in work items.
Ordinary tasks stay outside it, and the Tasks page no longer adds to it.
The list contains only the requests created there and the tasks added to it earlier.

Open **Priorities** in the cockpit navigation for a table of subject, description,
primary product, partner products/teams, requester, priority, deadline,
documentation URL, source URL and status. The linked entity appears
under the subject. Every new or edited request needs an existing entity; requests
from earlier versions without one stay visible under **No entity · to attach**.
A product is optional when the request is attached to a different entity type.

The default **Mon classement** order is shared with Copilot. Drag the ⠿ handle
before or after another row, or focus it and use Arrow Up / Down. Filters hide
rows without replacing the shared order. Column headings cycle ascending,
descending, then back to manual order; **Mon classement** restores it directly.
Dragging is available only in manual order. Newly added rows append once an
order has been established. Rank changes leave all task fields and links intact.

Click any column heading to apply an explicit sort. Open **Filtres par champ**
to combine text, entity, product, requester, priority, date range and URL filters.
The visible product/team filter matches primary or partner involvement. Nature
can show enrolled subjects and tasks, subjects only or tasks only; it never includes
ordinary tasks automatically. Each priority can be reclassified. The editor offers a searchable multi-select
for partners, a separate original Google Sheet URL, and **En cours** for work
that has started. Click the title or **Modifier** to edit any row. An entity that
is itself a product fixes the primary product; change that attachment to replace
it or add other products as partners.

Sorting and filtering cover all results before pagination. The counters follow
the field filters and nature selection. Estimated dates are
never flagged as firm overdue commitments. Open a subject to edit its full details.
The screen follows the cockpit theme and saves the same tasks and graph links.

Ask the agent to create or update a priority using **OneAgent Priorities** tools.
The agent can change every field; edits require the current task ID and revision.
Concurrent changes are reported rather than overwritten. An unknown entity must
be clarified or created through the existing graph workflow.

## Use Today

Open **Today** at the start of a work session: it is your day as a PM, and every line has its action button.

On the left, what you have to do:

- **Waiting on you**: the first work items from Product → Waiting on me, in the order to take them (deadlines first, then blocking bugs, then the roadmap), each with why now and its next move: **Start**, **Decide**, what is missing at its step (write the outcome, set the severity…), **Move to …**, or **Prepare with the agent**;
- **your commitments this quarter**: the work items planned in the current quarter, by priority (P1 first), with how many are delivered, in delivery, being shaped or not started, the weeks left, and what is at risk (planned after its deadline, overdue, a P1 or P2 with no change for two weeks); **Show the delivered** lists those already done;
- **Your tasks this week**: tasks due within seven days, late or blocked; tick one to mark it done.

On the right, who waits and what changed:

- **Waiting for your answer**: people who asked for a request now at its answer step, oldest first, with **Draft the answer** (the agent drafts it; you send it);
- **New since** your last working day: the proposals waiting in the Inbox, then new meeting notes, requests, bugs and insights;
- **Outcomes to follow**: the expected outcomes of your work items, and the P1 and P2 of the quarter that have none yet.

**Edit the page** lets you organise it: drag a block to another place, column or full-width area (top or bottom), or use its arrows and its area menu; **Hide** keeps a block off the page and **+** brings it back; **Reset the layout** returns to the default. The layout is kept with your memory, the same in VS Code and Copilot; a new kind of block appears in its default place until you move it.

**Plan my day with the agent** shows its message first: edit it, then send it to the chat. At the bottom, one line on **My mission** (objectives at risk, KPIs not measured lately) opens My mission, and **Also to review**, folded, lists notes to revisit, contradictions and Context Views. A work item opens on its page in Product.

Today follows the active OneAgent context. In strict mode, it only shows permitted work.

## A simple daily routine

1. Open **Today** and take the first line of **Waiting on you**.
2. Check your commitments for the quarter: act on what is at risk.
3. Answer the people who wait for you.
4. Review the Inbox proposals.
5. Prepare a fresh Context Pack before a substantial agent session.

See [Notes and questions](notes-and-questions.md) and [Context Packs](context-packs.md).


### Tasks supporting a priority

In Priorities, **Tasks**
opens an accordion with progress counts; create a native task, attach an existing
one, edit it or detach it. The same task can support several priorities and its
progress is shared with Tasks. Attaching never promotes the task itself, and
detaching or removing the parent priority never deletes it.

Priority periods use fixed Q1–Q4 quarter and year dropdowns, while firm dates
use the calendar. Work types are Discovery, technical study, implementation,
validation, documentation, other or unspecified. Work type, quarter and year
have multi-select filters based on the values present in the list. Ambiguous
legacy periods remain available until explicitly converted.


### Saved priority views

Tabs above the filters store live query criteria: multi-select filters, search,
active/done/excluded rows and sort direction. **+** creates a named view; temporary
changes show **Edited** until **Update**, while **Restore the view** restores
the saved criteria. The view menu offers rename, duplicate, default opening and
delete. Deleting a view retains priorities, tasks and the current filters.
**Mon classement** is the shared global rank, not a separate rank per view.
Saved views belong to the common memory and survive private archive restoration.
