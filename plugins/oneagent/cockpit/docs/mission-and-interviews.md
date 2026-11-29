# My mission, one-to-ones and annual review

The **My mission** page is shared by VS Code and Copilot. It has three tabs: Mission, One-to-ones and Annual review. Everything stays in the private memory bound to the plugin; nothing is submitted to an HR tool.

## Mission

Create a yearly mission or resume a mission already in OneAgent. Fill in the role, perimeter, dates, managers and additional role. Each objective holds key results/KPIs, success criteria and targets, actions and deliverables, a Must Win/Important/Complementary priority and a progress. Objectives and KPIs reuse OneAgent's native model; measured values are dated and can have a source URL.

**New version / perimeter** keeps the previous version with its period and the reason for the change. Objectives can then be adapted to the new role. Former expectations stay readable and must not be presented as failures of the new perimeter.

**Contributions outside the mission** keeps unplanned achievements, their impact, date and evidence, even without a linked objective. Enter them here, or use **To highlight in a one-to-one** on a task card, a note or a priority's menu. The original task or note stays the same; no priority change is implied.

## One-to-ones

Create a one-to-one with its date and the period it covers. OneAgent selects the applicable mission version, takes a dated snapshot of the indicators and carries over the decisions of the last completed meeting. Contributions entered in the mission during the period are offered in the one-to-one, with the same ids so they are not counted twice in the annual review.

The sections are: what I enjoyed and enjoyed less, how I feel overall, decisions and learnings, performance, new decisions and feedback after the meeting. You can comment on achievements and difficulties for each objective, follow the previous commitments and add decisions. **Create a task** turns a decision into an ordinary task, once; adding it to priorities stays a separate choice.

**Refresh the indicators** takes the period's measurements again, without replacing the objectives or the text already written. **Mark as done** keeps this meeting and its dated snapshot. To correct it later, **Add a correction** preserves the previous version before reopening the document.

## Writing and saving

Fields are saved automatically in the background. The status shows pending changes, saving, or its confirmation. A late answer does not replace what was typed in between.

On a conflict, the draft stays on screen. **Refresh** reads the saved version again and lets you choose explicitly to load it; cancel keeps the draft. A creation keeps its id if the connection drops, to avoid duplicates.

The writing help uses Copilot and a private context of the period: mission, one-to-ones, notes and tasks, and the recorded contributions. Proposals can be edited, applied or dismissed. The AI must not invent feelings, measurements or the manager's agreement; every available source is offered for reading. Existing fields are kept when a suggestion is applied. An AI pass is limited to writing and has no tool to change or share anything. Writes in the cockpit stay available while it is preparing.

## Annual review

Choose the year and the mission. The tracking shows the perimeter versions, the completed one-to-ones, the dated measurements, the achievements linked to objectives and the contributions outside the mission with their impact. Contributions shared by several one-to-ones are grouped by their id, with their meeting references. One-to-ones in preparation can be included explicitly.

The annual review outline can be edited, saved and copied, or enriched by an AI proposal. A written annual review stays a kept document; the tracking and the one-to-ones are the sources to make it evolve.

## Documents and agent

Structured documents and their readable text are kept as Markdown under `wiki/missions/<id>/`: `career.md`, `ei-<id>.md` and `bilan-<year>.md`. They are indexed for search and reachable from Memory. Saves use the documents' revisions to detect a change made in the other plugin.

The agent uses **OneAgent Career** in VS Code or `oneagent_career` in Copilot. Read `list` before a write and keep the ids/revisions. The main operations are `mission-save`, `mission-version`, `interview-create`, `interview-save`, `measure`, `contribution-save`, `decision-task`, `context`, `bilan` and `bilan-save`. The tools require an explicit portfolio; a strict agent context must be left explicitly before reaching this cross-cutting tracking.
