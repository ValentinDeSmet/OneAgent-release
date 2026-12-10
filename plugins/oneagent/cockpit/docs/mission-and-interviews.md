# My mission, one-to-ones and annual review

The **My mission** page is shared by VS Code and Copilot. It has three tabs: Mission, One-to-ones and Annual review. Everything stays in the private memory bound to the plugin; nothing is submitted to an HR tool. The page reads the same way in a narrow side panel and on a phone.

## Mission

Write the mission of the year once: its name, role, perimeter, dates and managers. **Edit the mission** opens it in place; **Save** or **Cancel**. **Help me write it** proposes a description and objectives from your memory; nothing is saved until you choose.

Each objective shows, at a glance:

- its priority (Must win, Important, Complementary) and its progress (On track, At risk, Off track, Achieved). The progress is your judgement; the key results show the numbers.
- its **key results**, with where they started, where they are and their target. A key result is measured one of three ways: **by hand** (Add a measure, dated, with an optional source link), by a **shared KPI** (the same KPI as in Product → Goals) or **counted from your work** (studies decided, solutions delivered, problems solved, or all achievements of the objective). A measure older than four weeks says so.
- **Your work for it**: the problems, solutions, studies, commitments and dependencies that contribute to it. **Link a work item** finds one in the Product space; a work item opens on its page. A dependency waiting for more than two weeks is shown as stuck.
- how many achievements it has, and what the last one-to-one decided for it.

The pencil edits an objective in place: title, priority, progress, why and how, its key results (unit, start, target, better when higher or lower, due date, how it is measured) and the work linked to it. **Help me word it** proposes a clearer wording and key results. Removing an objective closes it in your memory; past one-to-ones keep it as it was.

**The perimeter changed…** (in the menu or the mission editor) keeps the previous perimeter with its period and the reason for the change. Former objectives stay readable and are never presented as failures of the new perimeter. **History** shows every version.

### Achievements, counted for you

When a work item linked to an objective reaches a result, OneAgent counts it as an achievement: a study decided, a solution delivered, a problem solved, a commitment delivered, a bug fixed. A work item that serves a problem linked to an objective counts for that objective too. Each achievement is dated by the day the work item reached its result.

**New achievements** lists those since your last one-to-one. Nothing to confirm: **×** removes one that is not yours, and a click on its objective moves it to another objective or outside the mission.

**Outside the mission** keeps what you did beyond your objectives: help to another team, a workshop, an onboarding. Counted achievements of work that serves no objective land there; **Add one** records another with its impact, date and evidence. **To highlight in a one-to-one** on a task card, a note or a priority's menu does the same from where you are. The original task or note stays the same.

## One-to-ones

The tab shows the next one-to-one with what is ready, your objectives one-to-one after one-to-one (their status at each meeting, and where the perimeter changed) and the past one-to-ones with their decisions and achievements.

**Prepare the next one-to-one** asks for its date and the period it covers. The preparation follows the order of your template:

1. **Since last time**: the facts of the period, by objective. Achievements, decisions taken on problems, key results that moved, work that is stuck, and what happened outside the mission. The status each objective had at the last one-to-one is shown beside it. **Rebuild** reads your work again.
2. **What you committed to**: the decisions of the last one-to-one. A decision that became a task shows the task's state; for the others, answer Done, Still open, Postponed or Dropped.
3. **In your words**: what you enjoyed, what you enjoyed less and how you feel are yours alone. **Ask me a few questions** helps you find the words; the agent never writes them. The latest decisions and learnings and your performance can be drafted from the facts: **Draft from the facts**, then **Keep it**, **Edit** or **Discard**.
4. **My new decisions**, and what you want to raise. **Suggest** proposes a few from the facts; a decision still open since last time can be carried over. **Becomes a task if agreed** marks a decision to turn into an ordinary task when you close the one-to-one; adding it to Priorities stays a separate choice.
5. **After the meeting** opens once **The meeting happened**: your manager's feedback, as you noted it. **Close the one-to-one** freezes it with the status and measures of your objectives that day, and creates the tasks of the decisions you agreed on. The next one-to-one starts from them. To correct a closed one-to-one, **Add a correction** keeps the previous version before reopening it.

The side shows what is ready, an **Agenda** to copy into the meeting invite, and what the agent read for the period.

The agent writes the texts of a one-to-one in its language: the language of your previous one-to-ones, else of your mission. The page itself stays in English.

### Presenting

**Present** shows a clean page to share during the meeting, in the template's order: objectives with their key results, last commitments, outside the mission, your sections and your new decisions. **How I feel overall** is hidden while presenting unless you turn the toggle off. **Copy for a doc** copies the same page as Markdown, without what is hidden. **Stop presenting** or Escape goes back.

## Writing and saving

The one-to-one and the annual review are saved automatically as you write. The status shows pending changes, saving, or its confirmation. A late answer does not replace what was typed in between. The mission and its objectives are saved when you click **Save**; leaving the page asks you to save or cancel first.

When a save fails, the draft stays on screen: keep writing to try again, or **compare with the saved version** and choose explicitly to load it. A creation keeps its id if the connection drops, to avoid duplicates.

The writing help uses Copilot and a private context of the period: the mission, the results of your work items, the KPI measures, the one-to-ones, notes and tasks. It must not invent feelings, measurements or your manager's agreement, and it has no tool to change or share anything. Proposals are shown before anything changes.

## Annual review

Choose the year. The review shows your perimeter over the year, each objective with its status month after month (from your closed one-to-ones), its achievements, what got in the way and its key results at the end of the year, and what you did outside the mission.

**Your review** is a text you own, saved as you write. It starts from four headings: Results, Beyond the mission, What I learned, Next year. **Draft my review** proposes the facts in the language of your one-to-ones and leaves questions for the last two headings; **Replace my text with it** or **Discard**. **Copy for the HR form** copies your text.

## Documents and agent

The mission, the one-to-ones and the annual review are kept as Markdown under `wiki/missions/<id>/`: `career.md`, `ei-<id>.md` and `bilan-<year>.md`. They are indexed for search and reachable from Memory. Saves use the documents' revisions to detect a change made in the other plugin. Objectives are kept as OKRs and key results as KPIs in your memory, so Today and Product → Goals read the same objectives; Today shows one line on the mission that opens this page.

The agent uses **OneAgent Career** in VS Code or `oneagent_career` in Copilot. Read `list` before a write and keep the ids and revisions. The main operations are `mission-save`, `mission-version`, `work-link`, `achievement-set`, `measure`, `contribution-save`, `interview-create`, `interview-save`, `decision-task`, `context`, `bilan` and `bilan-save`. The tools require an explicit portfolio; a strict agent context must be left explicitly before reaching this cross-cutting tracking.
