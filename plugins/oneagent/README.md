# OneAgent for the GitHub Copilot app

## Recent versions

- **0.6.76**: the rules that always hold come from one source and reach the agent three ways (the plugin's rule file com.github.copilot/rules/oneagent.mdc, the server instructions, each skill); propose_topic, create_topic and update_topic (was update_product_fields) take real fields instead of a JSON text, as do decide_topic, save_shared_sheet and put_in_english; every mistake in a call is said at once, with the expected format; a capture is filed under the subject of its first proposal; list_topics is a short list (the texts are in get_topic); entity pages are read again only when their file changed; topics and capture skills a third shorter; the conversion of memories from before 0.6.70, the leftovers of Priorities and the older workflows are removed (open such a memory once with 0.6.75 first).
- **0.6.75**: on the graph, an entity that nothing holds shows with what it is linked to (a person without a team in the topic they asked for, a task in the topic it is about), the right column says why, and To sort keeps only what no link can place; what the agent sees is unchanged; the legend of types is back at the bottom of the graph, to read, hide and show them; the graph's ⋯ button is named Display; a search result kept at another level opens there instead of an empty window.
- **0.6.74**: topic and study texts are shown and written as Markdown (title levels, tables, quotes, check boxes, code with Copy, JSON re-indented and coloured; the Markdown button shows the source; 200,000 characters); visuals in a text: tool draw_visual puts an HTML/SVG drawing in a solution, a problem or a part of a study, kept as a ```visual block, cleaned from a list of allowed elements and shown in its own shadow tree with the page's colours (cockpit/src/visual-view.js); a text written again keeps a visual named by an empty block.
- **0.6.73**: the cockpit in its own window beside Copilot on macOS (button at the bottom of the menu, extension tool oneagent_open_window; Google Chrome or Microsoft Edge with a temporary profile; own-window.mjs), which outlives its panel, closes with the conversation unless a text is being written, and reopens after an update; what the agent sees is chosen on the graph (starting points, distance around them, the graph's filters and one search, explicit Apply), never by looking; a strict choice now also holds for topics, collection, the curation queue, shared sheets and lint lists; simple and detailed graph views; To sort sent to the agent.
- **0.6.72**: a memory refused once config.yaml had passed 1 MB opens again (quotes and backslashes in the descriptions of teams, domains and products doubled at each save; they now come back as written, a damaged configuration, its entities, pages and search index are mended at the next opening, and the size limit is gone); the memory card becomes the entity card (cockpit/src/entity-card.js and .css), with the topic page's components, each linked entity once and a block only when it has content.
- **0.6.71**: one skill per workflow instead of one guide (oneagent-setup, -memory, -capture, -collect, -topics, -roadmap, -shared-sheets, -graph, -mission), each with the same Always rules, and a short server instruction that names the skill to follow; cockpit buttons name their skill in the message; a subject told in the chat is proposed in the Inbox (create_topic only when the user asks to create it); one recap after curation; the Priorities page, canvas and its 12 tools removed (migrate_priorities kept); a Filter on any field of a topic on every topic page; a quarter that commits to the discovery only (commitment discovery); shared sheets shown as a mirror, changes on followed rows taken into their topics, no Inbox entry, row updates drafted by the agent (decide_sheet_row, draft_sheet_row; apply_sheet_updates removed); an accepted task observation becomes a task; the GitHub backup accepts the new task catch-up setting.
- **0.6.70**: work items are topics everywhere (entity kind topic, refs topic:<id>; tools create_topic, propose_topic, get_topic, list_topics, list_topic_steps, move_topic, merge_topics, decide_topic), the memory converted by itself at the first start after a verified copy (convert_work_items removed; prepare_memory restore with copy goes back to it); Waiting on me and the All topics counter bar removed; a Set up OneAgent window (who you are, products or no product, backup) and a Get started guide on Today; a guided tour of the cockpit, page by page, its pictures in the bundle as base64 text; Ingest information (a file, a text or a link, or the user's meetings, mail, chat and Drive through the Decathlon SDLC plugin) replaces Collect what's new; a spec repository per product in Settings → General → My products; topics from a document decided in place in the Inbox (Create, Correct, Refuse); Ask the agent on a topic starts with the topic and the user's question.
- **0.6.69**: the agent declares who the user is (me tool: when they say who they are, or when setup_status reports me.declared false, without asking) and links their card to their products; the user's card stays at the top of the graph with its links instead of To sort; a new memory asks the name and products (finish_setup name, products); Settings → You; an update banner at the top of the cockpit (GitHub checked at most every six hours); page proposals no longer go stale when only the card fields OneAgent writes changed (a focus level ticked), older proposals included; the welcome page has the cockpit's styles.
- **0.6.68**: the GitHub backup buttons in Settings (Set up, Back up now, Turn off, Restore from GitHub) reach the app again instead of “Unknown action”; the last French messages are in English.
- **0.6.67**: the Inbox has its groups as tabs, a search, filters (type, product, priority, good to know) and a sort; titles and content are always in English, even from a French meeting (the tools refuse French, exact quotes aside; put_in_english translates what is already there, at the user's request); work items on the same subject are found (list_work gives sameSubjects, the Inbox says when a proposal looks like an item the user has) and merged with the fuller information of both (merge_work_items); work items are named by their title, never as a problem; the agent fills in every field a source gives, planning included (propose_work_item and create_work_item take quarter, dates, level, value, effort, impact, outcome and spec, read a quarter left in the texts and give back the dates they name), never over a value the user set; long texts show their lists and links, and every long list has a search; every text of a work item is written where it is shown; each step is done, in progress or to do, as the user says from the timeline or the source says (update_product_fields progress, propose_work_item inProgress; get_work_item gives progress and userSaid), several in progress at once; tickets, documents and designs show first on the item (links in proposals and updates, captureId shows the document it was read from).
- **0.6.66**: one kind of work item (problem, solution, what is good to know: asked by, promised to, waiting on, bug; sub-items), its step read from what it holds; only the title is needed; convert an older memory in one click or by asking (convert_work_items: a verified copy first, then the items, the Inbox, the old Priorities and the shared sheet rows), have the agent sort the texts (propose_work_item with reread, accepted together in the Inbox), and go back to the copy (prepare_memory restore with copy); get_work_item, list_work_steps and move_work_item replace the workflow tools.
- **0.6.65**: the GitHub backup works again (it was refused once a document had been read or a recent setting saved), as does the local backup after a type change or a merge; a type change or a merge keeps sheet rows, facts, proposals, views and pages attached, and a restart no longer puts the former workflow back; “check the conversion of my work items” (check_work_item_conversion, read only) says what items, the Inbox, Priorities rows and sheet rows become with one kind of work item.
- **0.6.64**: My mission reads the year first (objectives with key results start → now → target, the work items that serve them, achievements counted from their results with × to remove and a click to move; key results counted from work, a shared KPI or by hand); one-to-ones prepared from the facts in the template's order (your own words stay yours, the agent asks questions; decisions agreed become tasks on closing), presented as a clean page and copied as Markdown; the annual review built from the year; Today keeps one line on the mission; the agent tools gain work-link and achievement-set. Notes: a quick capture box, notes grouped by where they are, read by the agent only when you give them. Inbox: **All documents** lists every document with its readings (date, version, instruction, what each proposed); **Read again** one or several documents with an instruction, the agent getting what it proposed before, your decisions and what changed in OneAgent since (new tool read_again); the Sources page is replaced, indexed files are in Settings → System. A document is reviewed in the Inbox only: **Use what you accepted** asks the agent for a page (a draft to review) or a graph change (in plain words, nothing changed before you agree); cards show when another document agrees or disagrees; a decided card shows its history and can be corrected. Settings → Agent context reads **What the agent sees** (All of your memory, My products or A selection; Focus on it or Only this; Apply as the confirmation; the rest under Advanced, in plain words). Memory types are grouped by use (work items, products and organisation, objectives, knowledge, your types, older types). Tasks have four statuses (To do, In progress, Waiting, Done), show what each task is for with its step, open on My week, lose their Priorities filter and buttons, and the agent can turn a task that is really a work item into one, one task at a time; a task opens as a card (title in place, one-click status, priority and assignee, links as pills, where it comes from). Filters and groups by product in Product, Tasks and Notes show only your products (Settings → My products), the others under Other products; the Memory page keeps every product. Confirmations and questions open in a cleaner dialog.
- **0.6.63**: reading a document proposes work items first (a problem with the solutions the meeting sketched and the people who asked, by name, or an update of the existing item, its step included); they lead the document in the Inbox; tasks only for what the user must do personally; Inbox groups ordered by their latest change.
- **0.6.62**: each sheet row in the review shows what it holds (status coloured by how it reads, owners, dates, other columns, what is expected) and what accepting does; each row asks whether it is something you already have (yes: it updates the item you choose; no: create it as a commitment, dependency, request, problem, solution or task; or not for me), with why OneAgent proposes it; the page keeps its place.
- **0.6.61**: a shared sheet proposes only what is live (done rows are not proposed, rows on hold are set aside); the agent passes the rows it matched with your items (links), shown first as updates; Apply stays in view.
- **0.6.60**: a proposed work item reads at a glance in the Inbox (title in place, type chips, where it goes, folded context with links and next action, what creating does; an update shows the item, why it is the same and what changes); a Priorities row about a project can be accepted as a commitment (it contributes to the project); updates already read from a shared sheet show in the Inbox, whose first group they are.
- **0.6.59**: in the Inbox an update no longer looks like a creation (↻ update, ＋ new, ⇄ link; an update shows the item and what changes field by field); the agent matches Priorities rows with the items you already have (the row's values win, the step stays); updates read from a shared sheet wait in the Inbox and open their review.
- **0.6.58**: sort requests in Waiting on me: a Requests block lists what to sort (who asked, their words, how long they wait) and the answers due. Sort it says what a request is: a problem (it stays one of its requests), a solution that implements it, a bug or a commitment (it becomes that item), or refuse or transfer it; the agent can suggest a sort for each.
- **0.6.57**: workflows read as cards in Settings, with switches for optional steps and per-step settings kept on top of the built-ins; Settings → Study templates chooses the parts of each template; Request, Commitment and Dependency follow workflow v2.
- **0.6.56**: a solution shows what it answers (the problem or commitment above it, read from there) and its own part; when it answers nothing yet, the agent proposes it in the chat or you write it yourself. A solution's study is written in its page, a problem carries its impact, a discovery reads each problem it covers, and every block of a work item page folds. Inbox: keeps its scroll, groups the rows moved from Priorities, and changes a work item's type in place, keeping the original message.
- **0.6.55**: moving your Priorities shows what happened: the banner says how many rows wait for your check in the Inbox and opens it; personal actions kept in Priorities no longer keep the banner on screen. Solution proposals show their type in the Inbox, and the agent can read where a solution stands.
- **0.6.54**: Problems and solutions: a new Solution type, a decision per solution, problems that wait for their solutions, studies from templates (discovery, functional design, feasibility…) with Present, Copy for a doc and Send to BMAD, an expected outcome with several indicators, and the Journey of each work item. Fixed: the form buttons of the work item page (Send to the chat, Save) did nothing.
- **0.6.53**: Shared sheets: follow the Google Sheets you share with another team or on a project. The agent reads them, OneAgent shows what changed for you and prepares the cells to write on your rows only, and the agent writes exactly what you agreed to. New work item type Dependency (“waiting on them”), and work items keep their source link.
- **0.6.52**: much faster in the Copilot app: the cockpit, the Priorities tab and the agent’s tools keep one memory engine open instead of starting one per command, and your own actions reload the page once instead of twice.
- **0.6.51**: the cockpit updates by itself when the agent writes to the memory; in the Inbox a document keeps its own title and its possible new subject shows right under it; the agent leads with the main need, picks the right document type and never says a proposal was created.
- **0.6.50**: what you ask the agent to record or keep goes to the memory as a **document**, analysed into the Inbox, instead of a personal note; notes only when you ask for one, and a mistaken note can be turned into a document. New tools `oneagent_ingest_document` and `oneagent_note_to_document`.
- **0.6.49**: **Collect**: Collect evidence on a work item and Collect what’s new in the Inbox ask the agent to fetch meeting notes, mail and chat from your Google tools, only what is new since the last collection and narrowed by the people, spaces and words you give; it shows its list before importing, keeps what is relevant with no fixed number, and each collected document shows where it comes from. New tools `oneagent_collect_status`, `oneagent_import_document` and `oneagent_record_collection`.
- **0.6.48**: the **Inbox** by document, with quote cards to accept, correct (by the agent or yourself) or refuse, links and new entities validated there, and the notes highlighted; **Tasks and the Product board** share one board with views, columns, rows, filters and display; the memory list, Today, the work item page and link editing in the graph are redesigned.
- **0.6.47**: **My products** in Settings: your products come first in the Product filter, and Me with Products only in the graph shows exactly them. A work item belongs to the product that holds it (directly or through its feature); a product it only impacts “also concerns” it. Repositories owned by a product sit inside it in the graph.
- **0.6.46**: a lighter graph: sources and captures hidden by default behind their own switch in Filters, To sort no longer draws lines or pulls entities out, node size follows only what a node holds, and Filters lists the types by level (Organization, Products, Features, Work items, Discovery & evidence). **Work items** replaces “topics” in Product.
- **0.6.45**: the **memory graph shows one level at a time**: entities sit inside what holds them (people in teams, products in their organisation, topics in their product, discoveries and insights in their topic). Double-click to go inside, the Level bar or Esc to go back up; nodes show how many entities they hold, shared ones come out between their holders, and links are grouped one line per pair with their number. A right column shows what you click (or the Filters, without covering the graph). **Products only** in Filters, and one shape and one colour per type, changeable in **Colours and shapes…**.
- **0.6.44**: the **Roadmap** has two views with the same grouping, sort and filters: **Quarters**, a board you drag cards across, with each quarter's effort against the capacity you set, and **Timeline**, where you move a bar or stretch its edges to set its start and end dates (the quarter follows the end date). One **Filter** menu (type, product, priority) in every Product view, and blue segmented choices as in the mockups. New product fields `start` and `end`; `list_work` returns them with your capacity per quarter.
- **0.6.43**: workflows become **graphs edited on a canvas** in Settings → Product workflows (steps, decisions with several answers, waits, ends), and Settings shows one section at a time. **All topics** shows every topic with its step, quarter, priority (a coloured target), impact and effort bars, demand and deadline; every column sorts and filters. The **Matrix** places topics by impact and effort, Productboard-style: drag a topic to change both, or ask the agent to assess the ones without. **Waiting on me** is redrawn: counters, your move with why now and its action, triage in place.
- **0.6.42**: a new item card built around what to do now: the current step with an action for each criterion, **Move to …**, and **Ask the agent to prepare this step** (the agent fills what it can in the conversation). Planning by **quarter and priority level** (P1 to P4) replaces Now / Next / Later; the Roadmap shows one column per quarter with the planned effort and the deadlines to watch. Items not tied to a product now show in Product too.
- **0.6.41**: Waiting on me shows only what you took on; older requests and problems of the memory wait in **To triage** (choose a type and workflow, or **Not my work**). Change an item's type from its card (Problem / opportunity, Request, Bug, Commitment) without losing its links or tasks; edit its links there. Moving Priorities takes on the existing item instead of duplicating it. Workflows and the agent's instructions are edited in **Settings → Product workflows**.
- **0.6.40**: **Product** becomes your work hub, replacing Priorities: problems, requests, bugs and commitments, each with its own workflow; **Waiting on me** shows what waits on your decision in the order to take it, and the agent answers “what should I work on next?” from it; the roadmap (now, next, later, ordered) is the only priority; **Goals** shows how each problem will be measured. The agent proposes new work items in the Inbox, where you check their type; your Priorities rows can be moved there in one click.
- **0.6.39**: the whole tool is in English. New **Product** page (◆): problems with their evidence, decisions and expected outcome, a workflow chosen while qualifying each problem (full with discovery, direct delivery, fast track, or your own, editable in **Workflows**), a roadmap where every subject keeps its “why”, the requests waiting for an answer and the discoveries by phase. The agent reads where a problem stands in its workflow and proposes the next step. Private GitHub backup of the memory, set up from the settings or by asking the agent.
- **0.6.38**: what you ask the agent to add (entity, link, note) is no longer blocked when its access is limited to a selection; a banner shows this limited access on every cockpit page; “choose a link” opens and the entity search keeps the focus.
- **0.6.37**: “Curate” hands the curation to the conversation agent when the app cannot run it itself; redesigned Inbox, with direct validation from the list.
- **0.6.32**: memory maintenance by the agent (duplicates, isolated entities, contradictions, stale wiki, captures to curate), with a plan you validate before any change.
- **0.6.31**: capture curation by the conversation agent (automatic curation is not available in the app); mission, one-to-ones and annual review fully driven by the agent, including importing past one-to-ones.
- **0.6.30**: the agent can edit, merge (duplicates) and delete entities, and delete graph links, after explicit agreement.
- **0.6.29**: new design for every screen (Vitamin Play web styles: components, colors, icons, light and dark themes).
- **0.6.28**: republished without functional change, to validate automatic publishing.
- **0.6.27**: automatic detection of Node.js installations outside Copilot's PATH on macOS (Homebrew, nvm, fnm, Volta, asdf, mise, nodenv). Memory operations no longer need the app to inherit the Terminal's PATH. A compatible Node.js must still be installed.
- **0.6.26**: the agent can create an entity with its Markdown and link it to a product through MCP. The types available in the memory can be listed; existing ids and the strict context stay protected.
- **0.6.25**: new **My mission** page with Mission, One-to-ones and Annual review. Objectives and key results/KPIs, dated perimeter versions, one-to-ones with automatic saving and Copilot writing proposals to review. Contributions outside the mission are kept with their impact and evidence, then highlighted in the annual review. [Guide](cockpit/docs/mission-and-interviews.md).

The full cockpit opens in the app: memory, graph, product, tasks, notes and Inbox. Install from the GitHub catalog, update in the current conversation, and set up the memory **after installing, inside the plugin**.

The agent follows one skill per kind of work, and loads only the one it needs: `oneagent-setup` (set-up, updates, backup, the cockpit, who you are), `oneagent-memory` (searching the memory), `oneagent-capture` (recording a document or a note, curating it, deciding in the chat), `oneagent-collect` (meetings, mail and chat from your tools), `oneagent-topics`, `oneagent-roadmap` (what next, quarters, decisions, studies), `oneagent-shared-sheets`, `oneagent-graph` (entities, links, maintenance) and `oneagent-mission`.

## Install on the target Mac

Requirements: Node.js >=22.18 visible from Copilot, and the GitHub Copilot app. The CLI is useful for Terminal commands and the management MCP tools; the update button uses the app's APIs directly and does not depend on the CLI. The package includes the engine; no clone of the OneAgent repository or pnpm is needed on the target computer.

### Install from the URL (recommended)

In the app, open **Customize → Plugins** and add the catalog:

```text
https://github.com/ValentinDeSmet/OneAgent-release
```

Install **OneAgent** from this catalog. No ZIP to import and no memory setting to prepare. The catalog name is `oneagent`.

The equivalent with Copilot CLI:

```sh
copilot plugin marketplace add ValentinDeSmet/OneAgent-release
copilot plugin install oneagent@oneagent
copilot plugin list --json
```

### Fallback ZIP

Unzip `oneagent-copilot-<version>.zip` (attached to each release) into a durable folder. The package includes an `INSTALLATION.md` guide and the `plugins/oneagent` folder containing `plugin.json`. For a local installation (for example before the catalog is published):

```sh
copilot plugin install "/path/oneagent-copilot-<version>/plugins/oneagent"
copilot plugin list --json
```

An installation from a local folder does not follow the GitHub catalog automatically. To get future updates without importing a ZIP again, move once to the official catalog with the steps below.

After any installation, open a new **local** session in the app and check the OneAgent components in **Customize**.

## First start: “Set up OneAgent”

No settings file to prepare. After installing, tell Copilot:

> Set up OneAgent.

The `oneagent-setup` skill guides three choices:

1. **Create a memory on this Mac**: the suggested folder is `~/OneAgentMemory`. You can choose another new folder. The plugin creates the memory with the shared engine and saves the binding.
2. **Connect an existing memory**: give its folder or its configuration file. Connecting checks the file and that the database exists; it does not change the data. The engine's usual migrations may apply on first use: keep a backup of an old memory before using it.
3. **Restore a backup from GitHub**: see the agent's GitHub backup guide.

Copilot shows the chosen location. Once you have chosen, the tools are usable **in the same conversation**, without a restart. The choice is kept for the next sessions. A first search or note request can also start this flow when no memory is connected.

At the end, choose **automatic updates** or **manual updates**. This step is optional and does not block access to the memory. The plugin only saves the preference for the OneAgent catalog in the Copilot user settings; BMAD settings and other plugins are kept.

This is a conversational onboarding through the skill and the MCP tools; the plugin does not force a native window at install time. No memory folder is created on a plain start and no demo note is added.

To try it next:

> Create a private OneAgent note titled Installation test, with the content First use on this Mac, then read it back.

## Find content in Memory

Open **Memory**: **All entities** shows a full-width table. The search covers titles, descriptions, files, linked entities and known URLs. Click a header to sort; its filter icon searches and ticks several types or linked entities. Choices and counts come from the results, with OR inside a column and AND between columns.

**Columns** chooses, reorders and resizes the properties. Created, status and location/source are optional; an unknown date stays empty. The list includes entities, Markdown, sources (Google Docs/Sheets), notes and tasks without a catalog limit. It does not download Google documents.

Clicking a row selects it, without changing the agent's context or opening an empty panel. **Markdown/File**, **Source** and **Card/Note/Task** are the explicit open actions. Representations that are certainly the same file are grouped without deleting data; the same title is not enough.

**+ View** creates a **Table** or **Graph** view without a filter. The view menu duplicates it into the other layout, keeping its filters. Each view keeps its filters, sort, visible columns, order and width after **Save**. **Restore the view** brings back the saved state. The general search stays temporary.

Views, filters and search never change what the agent sees. That is chosen apart: the **Agent sees everything** button opens the graph in its own mode, where you pick a starting point (a product, for example), how far around it the agent may look, and what to leave out. Nothing changes before **Apply**, and the button says on every page when the agent does not see everything.

## OneAgent in its own window

On a Mac, the **Open in its own window** button (bottom of the cockpit's menu), or “Open OneAgent in its own window” in the chat, opens the whole cockpit in a separate window, to keep beside Copilot. The panel in Copilot can then be closed.

- The window belongs to the conversation that opened it: **Ask agent** writes there, and the window closes when that conversation ends. A text being written keeps it open, so that it can be copied.
- Links open in your usual browser, with your sign-ins; Markdown files open as a Copilot tab.
- It uses Google Chrome, or Microsoft Edge, with a separate temporary profile that is removed when the window closes. It does not see your browser's accounts, history or extensions, and shows that browser's icon in the Dock.
- An update waits for the drafts of the window like those of the panels, then opens it again.

## Open Markdown files

From the cockpit, the open buttons of a `.md` file open a document tab in Copilot, named after the file. A second click finds the same tab. **Reading** mode shows the formatted Markdown (headings, lists, tables and code blocks). **Edit** and **Save** work on the original file; opening the document does not change it.

A concurrent change refuses the save and keeps the draft. Links to other allowed Markdown files open another tab. The renderer is embedded in the plugin and works without downloading from a CDN. The plugin's own files stay read-only.

This tab is a document Canvas provided by OneAgent, opened in Copilot. The public API used gives no access to the app's internal file editor. It needs a local session that supports Canvases.

## Update without downloading a file

When a newer version is published, a banner at the top of the cockpit shows it, with **Update OneAgent** and **Later** (hidden for that version until OneAgent restarts). The check asks GitHub at most every six hours on a computer. In **Settings → Version**, click **Update OneAgent**. The button refreshes the official catalog, installs OneAgent, reloads the tools and extensions in **the same conversation**, then reopens its tabs automatically. It uses the Copilot app's APIs with its account, network and company rules. No CLI in the Terminal, ZIP or message to the agent is needed. Progress stays visible during the operation.

### Reload without restarting the chat

The button waits for the chat's turn and the memory operations to finish. Open editors are checked before installing: if a draft remains, save or discard it. The installation then resumes automatically. The text is neither sent to the agent nor saved on your behalf. Once the editors are ready, typing is paused during the update.

After installing, the plugin asks the SDK to refresh the installed paths, skills, MCP servers and extensions. The new process resumes its tabs in this chat, with the same ids and documents. The resume receipt is private and specific to the session; it holds no note, draft or conversation text. Navigation and temporary filters may go back to their opening state; saved views are kept.

If the reload fails, **Retry the reload** in OneAgent repeats only that step, without reinstalling. An uncertain installation is never repeated automatically. `oneagent_update_status` checks that `currentVersion` matches `installedVersion` and that `reloadRequired` is false.

The `session.rpc.plugins.update`, `plugins.reload` and `canvas` APIs are experimental. A compatible Copilot app is needed. The reload API may also restart the chat's other extensions and MCP connections; settings, hooks, custom agents, memory and history are not changed. If the host does not provide these APIs, the plugin says so before installing.

Official reference checked on 8 October 2026: [Copilot SDK — plugin management and Canvas](https://github.com/github/copilot-sdk/blob/main/nodejs/src/generated/rpc.ts).

Chat requests still work: “Check for OneAgent updates” uses the GitHub check; “Update OneAgent” calls the CLI manager through MCP. That path still needs the CLI. Prefer the button for the built-in flow. Terminal equivalent:

```sh
copilot plugin marketplace update oneagent
copilot plugin update oneagent
```

### If an old version shows “fetch failed”

The catalog can be reachable by Copilot while Node.js's direct access to `api.github.com` fails on the computer. A new chat does not fix this network problem. If `copilot --version` works in this computer's Terminal, run the commands above, then `copilot plugin list --json` to check the version. After an effective update, reload the plugins in the current chat to load the new engine and its tools. If the catalog refresh also fails, note its exact error: the computer's network/proxy or certificates need a diagnosis. Do not change the BMAD settings, the memory binding or TLS validation to fix this message.

The automatic option relies on `extraKnownMarketplaces.oneagent.autoUpdate` in `~/.copilot/settings.json` (or the folder set by `COPILOT_HOME`). GitHub documents it at the start of interactive CLI and `-p` sessions, not SDK/server sessions. **Automatic triggering in the macOS app is still to validate.** Company policies and a global switch-off take precedence; OneAgent does not change these restrictions.

### Move from an old ZIP to the official catalog

Close the active OneAgent sessions. Check with `copilot plugin list --json` that the `oneagent` entry is the old local installation to replace. The memory must be in its own folder, as the onboarding sets it up. Then:

```sh
copilot plugin marketplace add ValentinDeSmet/OneAgent-release
copilot plugin uninstall oneagent
copilot plugin install oneagent@oneagent
```

Open a new session. The binding `~/.config/oneagent/copilot.json` stays available: the onboarding does not recreate the memory. This is a one-time change of installation source; the next updates use the catalog. The plugin never uninstalls an old local installation automatically.

### If the cockpit shows “OneAgent worker stopped (1)”

This message from old versions means the engine process stopped; it does not show a lock or a memory corruption. Since 0.6.3 the engine checks Node.js before starting: the plugin picks a compatible Node.js (≥ 22.18, TypeScript on and `node:sqlite`), then waits for the engine to be ready before sending it a request. Errors tell a failure before any request apart from an uncertain result after sending. No write is repeated automatically.

Since 0.6.27 the engine also looks outside the `PATH`: Homebrew Intel/Apple Silicon (including unlinked versions in `opt`), nvm, fnm, Volta, asdf, mise and nodenv. It does not load `.zshrc`/`.zprofile`, does not run the app as Node and downloads no engine. If Node is missing or incompatible, installing Node.js ≥ 22.18 with TypeScript and SQLite is still needed; refreshing the cockpit runs the detection again. For a managed host, `ONEAGENT_NODE_PATH` accepts an absolute path and takes precedence: an invalid value is reported without silently switching engines.

## Memory and several computers

The package holds only the code. The memory is backed up to a private GitHub repository from the cockpit settings, and restored on a new computer from that backup. There is no live synchronization between computers yet.

The plugin keeps the local choice in `~/.config/oneagent/copilot.json`, written automatically by the onboarding. For advanced use, `ONEAGENT_CONFIG` or `--config` take precedence and cannot be replaced by the onboarding; `ONEAGENT_COPILOT_SETTINGS` sets another location for the binding file.

A memory already connected is not replaced by the onboarding. A change of the binding by another session asks for a new session rather than switching memory mid-conversation. Malformed configurations are not overwritten. After a forced stop during the onboarding, a `copilot.json.setup-lock` file may remain: check that the set-up processes are stopped before removing only that lock.

Several sessions of the app can work at the same time on **the same memory of the same computer**. The lock protects each operation on SQLite and the Markdown files, then is released. Concurrent operations wait up to 30 seconds. After a crash, the engine recovers a lock automatically only when the system confirms its local process no longer exists. If a block persists, note the exact message (path, PID and date), update OneAgent, close the app once and start it again. Never delete the SQLite database or its `-wal` and `-shm` files.

## If it cannot start

If Copilot does not find `node`, check its PATH. You can also add a custom server in **Customize → MCP**, with the absolute path of the Node.js binary as the command and the arguments `--disable-warning=ExperimentalWarning`, then the absolute path of the package's `oneagent/start.mjs`. The same onboarding stays available. Avoid two active OneAgent MCP connections if this one replaces the plugin's.

## Build from source

From the OneAgent repository:

```sh
pnpm copilot:prepare
pnpm copilot:package
```

The result is `dist/copilot-marketplace/plugins/oneagent`, with the catalog `dist/copilot-marketplace/marketplace.json`. The `apps/copilot-plugin` source folder alone is not installable: the engine is added by the build. The build embeds no personal memory or computer settings. The local `oneagent-local` catalog is for development; the stable public catalog is named `oneagent` and pins each version on a precise commit of the releases repository.

`copilot:package` also produces `dist/oneagent-copilot-<version>.zip` and its `.sha256`. The release pipeline publishes this ZIP with the installable catalog. Maintainer steps are in `docs/copilot-distribution.md` of the development repository.

## Scope and validation

Onboarding tools read the state, prepare the choice and finish it. The work tools cover entities, relations, search, context, sources, private notes, product work and mission tracking. Other tools handle the update state, check, choice and installation. The onboarding checks destinations and concurrent changes; a creation never reuses an existing folder, even empty, and refuses Git repositories, the plugin folder and nested memories.

Tests cover a start without settings, creation/connection, persistence, immediate use, session conflicts, the protocol and the standalone package. They use only temporary memories on macOS. Update tests use a simulated HTTP catalog and plugin manager; they do not replace a try with the real Copilot host.

A new note waits for its ingestion/curation before showing in the search; it is available right away through the note tools. The local memory is not available automatically in cloud sessions.

Official references checked on 1 October 2026:

- [Customize the Copilot app](https://docs.github.com/en/copilot/how-tos/github-copilot-app/customize-github-copilot-app)
- [Copilot plugin reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference)
- [Agent Plugins 1.0 specification](https://github.com/agentplugins/agent-plugins-spec/blob/main/spec/1.0.0.md)

## The cockpit

Ask **“Open the OneAgent cockpit”** to open **OneAgent · Cockpit**. The first opening offers to create or connect a memory if needed. The plugin and the memory stay separate.

| View | Features |
| --- | --- |
| Memory | Table and graph, filters, entities, relations, saved views, and what the agent sees |
| Product | Problems and their workflows, roadmap, requests, discoveries and editable workflow templates |
| Notes | Creation, editing, questions, archives, attachment and curation |
| Tasks | Deadlines, statuses, links and assignments |
| Inbox | Proposals to decide, evidence and human validation; all documents with their readings, read again with an instruction |
| Today | Daily board, missions, OKRs, KPIs and measurements |
| Settings and help | Theme, organization, diagnostics, documentation, backup and updates |

In Copilot, dialogs and file previews show in the canvas. Markdown/text files of the memory and its configured repositories can be edited with revision control. A clone that needs interactive authentication offers the command to run in Terminal. The update button uses the Copilot catalog.

SDK references checked on 2 October 2026: [canvas](https://github.com/github/copilot-sdk/blob/main/nodejs/src/canvas.ts), [session](https://github.com/github/copilot-sdk/blob/main/nodejs/src/session.ts), [tool restriction](https://github.com/github/copilot-sdk/blob/main/nodejs/src/types.ts).
