# Problems, solutions and studies

The **Product** space follows how product work moves: you start from a **problem**, you learn with **studies**, you **decide** which **solutions** to do and when, then the problem waits for them and you measure the outcome. What people ask stays attached to the problem, with their words, until they get an answer.

## The kinds of work items

- **Problem**: the need in your perimeter, written as a statement. It is never built itself: it is studied, decided, then it waits for its solutions and is measured.
- **Solution**: one way to solve a problem. It is planned (quarter and priority), specified in BMAD and delivered. Solutions are what the Board and the Roadmap show.
- **Request**: an ask as someone said it. It is evidence for a problem, and the person gets an answer as soon as the problem decides. Once attached to a problem, it shows on that problem, not in the lists; it comes back in **Waiting on me** when its answer is due.
  Accept an ask as a Request in the Inbox when you do not know yet what it is. Its first step is **Sort it**: **a problem** (existing, or started from it: it stays one of its requests), **a solution** (a new or existing solution implements it; the request waits for its delivery), **a bug** or **a commitment** (it becomes that item, with its words and who asked: who asked becomes who reported the bug, or whose project it is), or **refuse** or **transfer** it.
  In **Waiting on me**, the **Requests** block lists them: **To sort** (oldest first, with who asked, their words and how long they wait; **Sort it** opens the same choice in place, and **Let the agent propose a sort** shows the agent's suggestion on each, which changes nothing until you **Use it**) and **Answers due** (their problem decided or their solution was delivered: **Draft the answer**, then **Answered** with how). All requests, answered ones included, are in **All work items** filtered by type.
- **Commitment**: your part in another team's project: agree what and when, study it if you are not sure you can (a feasibility), plan it before their deadline, deliver it, tell them.
- **Dependency**: what others owe you: agree what and when, then wait and follow their date until you received it.
- **Bug** keeps its workflow: triage, fix, verify, inform the reporters (a recurring bug starts a problem).

## A problem's page

From top to bottom, in the order the work happens:

1. **What to do now**: the current step. At **Decide**, a table lists the solutions: for each one choose **Go** (with its quarter and priority), **Study first**, **Later** or **Drop**, add why if you want (it is reused in the answers), then **Record the decision**. The problem then shows **Being solved** with how many of its chosen solutions are delivered.
2. **Requests**: who asked, in their words, and whether they got an answer. **Draft the answers** asks the agent for a draft you send yourself.
3. **Studies**: each study starts from a template: **Discovery** (the problem, its impact, the evidence, the expected outcome, hypotheses and options), **Simple**, **Experiment**, **Functional design** (exploratory: tracks, chosen direction, draft journeys and rules, before BMAD) or **Feasibility**. Every study ends with a decision. **Open** shows its parts: write each one, or **let the agent draft it** (it answers in the chat and saves the part once you agree). A discovery reads the problem's statement, **impact**, evidence, expected outcome and solutions from each problem it covers: you write them on the problem (the impact sits under the why, at the top), and a discovery that covers several problems shows each one. Text written in a study before is kept, with **Move it to the problem** when it covers one problem.
4. **Solutions**: where each one stands, its quarter and priority. **+ Add a solution** adds one by hand.
5. **Expected outcome**: what will change, in free text, the indicators (today, target, when, then what was measured) and what must not get worse. **Let the agent propose it** shows the message first; the agent answers in the chat with its sources and saves the outcome once you agree.
6. **Journey**: how the need moved, from the first signal to today, then the next steps.
7. **Evidence**: the documents and insights, newest first, with **Collect evidence**.

## A solution's page

1. **What to do now**: its step, as on a problem.
2. **What it answers**: the problem it solves (or the commitment, someone else's project, that asks for it), read from there: its statement, its impact and its expected outcome, with **Open the problem** to change them. The one thing written here is **this solution's part** of the outcome. When the same problem is linked twice (for example “addresses” and “part of”), **Keep “addresses” only** cleans it up.
   When it answers nothing yet: **Let the agent propose it** (the agent looks for an existing problem or project first, proposes one in English in the chat, and creates nothing before your OK), **Write it myself** (a problem or a commitment, created and linked at once, you stay on the solution) or **Link an existing one**.
3. **Its study**: **+ Start a functional design** (or a feasibility study, an experiment, a simple study) writes it right in the page, part by part. A study shared with other items, or the study of its problem, shows as **Also studied in**, with its own page.
4. **Journey** and **Evidence**, as on a problem.

Every block folds with the arrow before its title: folded, it keeps one line, and stays folded on the other items until you unfold it.

When a problem's linked “requests” came out of a study and nobody asked for them, the page offers to **turn them into solutions**: their priority, value, effort, links and history are kept.

## Present, copy, hand to BMAD

- **Present** (on a study, or at the top of the page) shows the study as one page to show in a meeting; **Back** returns to the work item.
- **Copy for a doc** copies the study as Markdown, titles, lists and the indicators' table included, to paste in a Google Doc. When the clipboard is not available, the text is shown to copy by hand.
- **Send to BMAD**, on a solution's study, asks the agent to start the BMAD brief or PRD from it. Once the BMAD document exists, the study shows **Continued in BMAD** with the document, and stays as it was sent: the spec lives in BMAD.

## The lists

Filters and groups by product (in All work items, the Board and the Roadmap) show only your products, from **Settings → General → My products**: a work item that belongs only to another team's product shows under **Other products**, and its card still names it. With no product ticked, every product counts.

**All work items** can be grouped **by problem**: each problem leads its group with where it stands and how many of its solutions are delivered, then its solutions; what is not tied to a problem comes last.

## Tracked in a shared sheet

A work item that comes from a shared Google Sheet shows **Tracked in** with the sheet and its row: the cells of the row, what waits to be sent, and the sheet's history. Selecting the sheet's name opens it in **Shared sheets**; **Open in the sheet** opens the Google Sheet.

When the agent reads a sheet, its updates wait in the Inbox (**From your shared sheets**), which opens their review in **Shared sheets**. Only live rows are proposed: rows already done or closed in the sheet are only counted, rows on hold wait unchecked in **On hold**. The review lists the rows that are items you already have first (the agent matches them by meaning), then your new rows and the rows you wait on; **Apply** stays at the bottom of the screen. Each row shows what accepting does with it (an update of an item you have, a new item, or nothing) and what it says in the sheet: its status coloured by how it reads, its owners, their date and its other columns. Each row asks whether it is something you already have: **Yes, it updates** the item you find by typing a few letters of its name (any of your open items; the ones found for the row come first), **No, create** it as a commitment (your part in their subject), a dependency (what they owe you), a request, a problem, a solution or a task, or **Not for me**; **Why this choice** explains what OneAgent proposes. A row that matches an item you already have shows **↻ Updates** with the item’s type and title (**Request · Settings Versioning**), and **Open it** to check it is the right one; choose another item or another way when it is not.

## Messages to the agent

Every agent button shows its message first: edit it, then **Send to the chat**. The box says **Sending…**, then **Sent**, or why the chat did not take it; **Copy** stays there to paste it yourself.

## Your workflows and study templates

In **Settings → Product workflows**, each workflow reads as cards. Turn an optional step off with its switch (a solution without its study, a commitment without Tell them…): items go straight to the next step, and an item already on it moves on. Click a card to rename the step, reword it, change who acts, turn a criterion off or choose the suggested study template. These settings stay on top of the workflow: a built-in workflow keeps getting OneAgent's improvements. **Edit as a graph** changes the steps and answers themselves on a canvas, and makes a built-in workflow your own copy.

In **Settings → Study templates**, choose the parts of each template: untick a part you do not use (Impact in a discovery, for example), move them, add your own. Your choice applies to every study made from the template; what was written in a part you turn off is kept and shows again if you turn it back on.
