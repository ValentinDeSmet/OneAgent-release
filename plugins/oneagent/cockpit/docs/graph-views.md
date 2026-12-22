# Memory views: table and graph

**Memory** finds every known item and its documents. **All entities** opens a table without a filter. Saved views have a name and a type chosen when they are created: **Table** to find documents, **Graph** to explore their relations.

## Search and filter in the table

The general search covers titles, descriptions, file names, linked entities and URLs. It ignores accents and case; every word typed must match. It stays temporary and does not change the saved view.

The table reads like a product board. Each row's **Name** shows the type's shape and colour (the same as in the graph), the title, its type and where it lives (for example “OneFF › Smart Shipping”). The default columns are **Belongs to** (the product or team holding it; other products it concerns show as +1), **Status** (a topic's phase, a discovery's phase, whether an OKR is at risk, a task's status), **People** (owner, who asked, members), **Links** and **Updated** (“Yesterday”, “3 days ago”). **Columns ▾**, above the table, lists the shown columns, then **More columns**: tick a column to show or hide it, drag a line by its grip ⠿ to reorder it (dragged into the other group, it shows or hides too; Alt+↑ / Alt+↓ move the focused line); **More columns** are **Type**, **Linked entities**, **Quarter & priority**, **Deadline**, **Value · effort**, **Evidence**, **Created** and **Source / location**; **Reset to default** brings the default set back. Headers also move by drag and drop; their right edge sets the width. The choice is saved with the view; a list still on the former default columns moves to the new ones once.

**By level**, **By product**, **By type** or **Flat** groups the rows; a group's header folds it. **Filters** opens the graph's Filters column beside the list, and the list follows it: types by level, products (yours first), **Me**. Documents, notes, sources and captures always show in the list; narrow them with the **Type** column. On a narrow screen, each row becomes a small card.

- Click a data header to sort, then reverse the direction.
- Click its filter icon to filter that column.
- **Type**, **Linked entities** and **Status** offer a search and checkboxes. Values and counts come from the results, taking the other filters into account. Several values in a column combine with OR; columns combine with AND. A value already ticked stays available even with zero results.
- **Title** and **Location / source** take a text, then **Apply**. Date columns take a start and end period.
- The icon shows active filters. **Clear this column's filter** removes them, even when the table is empty. A filtered column stays visible until its filter is cleared.

Unknown dates show a dash, stay at the end of the sort and are excluded when a period is filtered. An import date does not replace an unknown creation or modification date. Results are paged by 80 rows; search, filters and sort cover the whole catalog.

## Select and open

Clicking anywhere on a row opens what it represents: its card, its task or its note, otherwise its file or its source. The checkbox (shown on hover) and Cmd/Ctrl-click select rows, kept while sorting and filtering; a bar then offers **Add to what the agent sees…**, **Show in the graph** and **Clear**. On hover, a row also shows its quiet actions: ↗ opens the document in the host, ⧉ its source, ▤ its card, note or task, ◎ shows it in the graph. An entity card opens above the table; **Back to results** or Escape closes it.

Opening or selecting never changes what the agent sees. **Add to what the agent sees…** opens the choice with these entities as starting points; nothing applies before **Apply**.

The catalog covers entities, Markdown pages, known sources (including Google Docs and Sheets), notes and tasks. It runs no remote search in Google Drive or in the full body of documents. Repositories are reachable when they are configured in the memory.

Representations that certainly point to the same file are grouped in one row, with their types and links. Their other titles stay searchable. Two distinct business cards or two files with the same title are not merged. This display grouping deletes no data.

## Create and save a view

The header fits on one line, for Copilot's narrow panel:

- the **view selector** (view name, “● Edited” when needed) opens the list of views with a search, **＋ New view**, the view actions (save as, rename, duplicate as table or graph, delete);
- **Save** appears only when the view is edited;
- a button says [what the agent sees](active-context.md);
- the **Table / Graph** switch changes the view's layout (to save);
- **⋯** gathers the table's grouping, or everything that sets how the whole graph is drawn;
- the operation status and the curation badge follow, without overlapping the views.

**＋ New view** asks for a name and a **Table** or **Graph** type. The new view starts without a filter. **Duplicate as table** or **Duplicate as graph** copies an existing view, keeping its filters and sort; the original view stays as it is.

Each view keeps its column filters, its sort and direction, the grouping, the visible columns, their order and width, as well as the graph settings. Changes stay temporary until **Save**. **Restore the view** brings back the saved settings. Renaming, duplicating or deleting a view deletes no item from the memory.

The view selector gives access to the saved views. Old views keep their settings and their type. An old view named “All” appears as **Overview — graph/table** to tell it apart from **All entities**; its stored name stays intact.

## A view is a way to look

Choosing a view, filtering or searching never changes what the agent sees. That is chosen apart, with the **Agent sees…** button: see [Manage the agent context](active-context.md) (the Active Context). A part of the memory saved in an older view is not lost: it is in **Quick picks**, under the view's name, when you choose what the agent sees.

## One level at a time (containment)

Entities live inside the ones that hold them: a person in their team, a product in the team or domain that owns it, a topic in its product (`scoped_to`), a sub-topic in its topic (`part_of`), a discovery in the topic it addresses, an insight in what it informs, a capture in its entity, a task in what it belongs to. The graph shows **one level at a time**: at the top, the domains and teams; **double-click** an entity (or **Go inside** in the right column) to see what it holds. Once inside, the **Level** bar at the top left takes you back up; so does **Esc**.

- **Detailed view** opens what a group holds without going inside: right-click the group, or **⋯ Display → Detailed view** for the whole graph. **Simple view** closes it again. With many entities at once, only the landmarks (domains, teams, products, projects) keep their name: zoom in, or point at one, to read the others.
- A node that holds others shows **their number** and, under its name, what they are (“2 teams · 3 products”). These counts follow the filters.
- An entity held by **two things you can see** comes out on its own, between them: a person in two teams, a discovery for two topics, a feature shared by two products. Most entities have one holder; several are always possible.
- Links of entities folded inside are **carried by what you see**: links between the same two nodes become one line with their number. Click the line to read each link; it is still stored once, on the entities that really carry it.
- Inside an entity, a frame shows its name; entities **outside** the level that something inside links to sit on the right, dashed. Double-click one to go where it lives.
- What nothing holds goes **with what it is linked to**: a person without a team shows in the topic they asked for, or between the two products they work with; a task shows in the topic it is about. Its right column says so, and that a person has no team yet: add it with **+ Also inside…**.
- What is not linked to anything it could go with waits in **To sort**: a new person, a topic without a product. Click it, or right-click it and choose **Ask the agent to place them**: untick what you want to leave there, add what you know, and the agent looks for where each one belongs. What a document says waits in the Inbox for your decision; the rest is asked in the chat. Nothing moves before. Your own person card is the exception: without a team, it stays at the top level with its links, once the agent knows it is you (tell it who you are). To sort is a waiting area, not a holder: it draws no line, and an entity held elsewhere never comes out because of it.
- A node's size says only how much it holds, on a gentle scale; the number of links does not count.
- Only a coarser type holds a finer one: organisation, then products and projects (on the same level), feature, topic, discovery, insight, then the rest (tasks, captures…). A topic holding its sub-topics is the one exception. A project is cross-product: a product and a project never hold each other, so link a product to a project it takes part in with `contributes_to`.
- **Sources and captures are hidden by default**: entities come from them, and each card lists its own. **Show sources and captures**, their own switch in Filters, brings them back; **All**, **Hide all** and the presets leave them as they are.

Clicking a node opens its details in the **right column**: where it is inside (with **+ Also inside…** to add a holder, or × to remove one, even the last: it then goes with what it is linked to, or waits in To sort), what it contains, its links, **Go inside**, **Show on its own** and **Open the card**. On the top level, with nothing selected, there is no column and the graph takes the whole width. **Filters** opens in the same column: the graph narrows instead of being covered.

**Links are edited from the graph.** In the right column, each link reads as a sentence, outgoing then incoming: its type is a menu (choose another type and the link is rewritten, its note and evidence kept), × deletes it after confirmation, and **+ Add a link** picks a type and searches the entity to link. Organisation links can only be deleted; links derived from a source or a capture change there. **Right-click** a node for its menu alone (the card never opens behind it): **Edit links…** opens the column on its links, **Go inside** and **Open the card** are there too.

Clicking a **line** opens it in the column and keeps it **highlighted** in the graph (the other lines step back) until you close it. The column shows its two ends, one chip per type of link (click one to keep only those links), then each link as a card: who carries it, its type (editable), the other end, and where folded entities live.

**Filters** lists the types by level, from the coarsest to the most detailed: 1 · Organization, 2 · Products, 3 · Topics, 4 · Discovery & evidence, then Goals & steering and Follow-up; **all · none** turns a whole level on or off. A sub-topic sits inside its topic, and a topic inside its product.

**⋯ Display** sets how the whole graph is drawn: simple or detailed view, colours and shapes, layout, your own links, what Filters leaves out (gone or faded), shared entities on their own, and one line for several links. A hidden type is **see-through**: what it holds moves up, so **Products only** shows the products straight at the top level. A saved view keeps the level it was saved at, these settings and the filters; going inside or up does not mark it as edited.

Each type has **one shape and one colour**, the same everywhere: hexagons for domains, octagons for teams, circles for people, rounded squares for products, features and tasks, diamonds for topics (drawn bigger: they are what you work on), triangles for discoveries, pentagons for goals, stars for insights. The **legend**, at the bottom of the graph, names the types you are looking at: click one to hide it, click it again to bring it back. **Colours and shapes…**, at its end or in **⋯**, lets you change them for the whole memory.

The graph loads every node and link, without a 500/1,000-item threshold. The canvas keeps positions, adapts labels and batches refreshes. The filters of a table duplicated as a graph stay visible as removable chips. What is shown is in **Filters**, how it is drawn in **⋯**.

See also: [entities and graph](entities-and-graph.md), [active context](active-context.md), [Context Packs](context-packs.md).
