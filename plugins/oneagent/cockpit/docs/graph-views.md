# Memory views: table and graph

**Memory** finds every known item and its documents. **Whole memory** opens a table without a filter. Saved views have a name and a type chosen when they are created: **Table** to find documents, **Graph** to explore their relations.

## Search and filter in the table

The general search covers titles, descriptions, file names, linked entities and URLs. It ignores accents and case; every word typed must match. It stays temporary and does not change the saved view.

The table uses the full width. The default columns are **Title**, **Type**, **Linked entities**, **Last modified** and **Open**. **Columns** adds **Created**, **Status** and **Location / source**, hides properties you do not need and reorders the columns. Headers also move by drag and drop; their right edge sets the width. Buttons and the keyboard arrows offer the same settings.

- Click a data header to sort, then reverse the direction.
- Click its filter icon to filter that column.
- **Type**, **Linked entities** and **Status** offer a search and checkboxes. Values and counts come from the results, taking the other filters into account. Several values in a column combine with OR; columns combine with AND. A value already ticked stays available even with zero results.
- **Title** and **Location / source** take a text, then **Apply**. Date columns take a start and end period.
- The icon shows active filters. **Clear this column's filter** removes them, even when the table is empty. A filtered column stays visible until its filter is cleared.

Unknown dates show a dash, stay at the end of the sort and are excluded when a period is filtered. An import date does not replace an unknown creation or modification date. Results are paged by 80 rows; search, filters and sort cover the whole catalog.

## Select and open

Clicking a row's **title** opens what it represents: its card, its task or its note, otherwise its file or its source. Clicking elsewhere on the row selects it. Checkboxes and Cmd/Ctrl-click select several rows, kept while sorting and filtering. **Markdown/File** opens the document in the host; **Source** opens its URL. **Card**, **Note** or **Task** explicitly opens the matching details. No empty panel takes room on the right. An entity card opens above the table; **Back to results** or Escape closes it.

These selections and openings never change the agent's context.

The catalog covers entities, Markdown pages, known sources (including Google Docs and Sheets), notes and tasks. It runs no remote search in Google Drive or in the full body of documents. Repositories are reachable when they are configured in the memory.

Representations that certainly point to the same file are grouped in one row, with their types and links. Their other titles stay searchable. Two distinct business cards or two files with the same title are not merged. This display grouping deletes no data.

## Create and save a view

The header fits on one line, for Copilot's narrow panel:

- the **view selector** (view name, “● Edited” when needed) opens the list of views with a search, **＋ New view**, the view actions (save as, rename, duplicate as table or graph, compare, delete) and the agent's access;
- **Save** appears only when the view is edited;
- the **Table / Graph** switch changes the view's layout (to save);
- **⋯** gathers the table's columns, or the graph's display settings;
- the operation status and the curation badge follow, without overlapping the views.

**＋ New view** asks for a name and a **Table** or **Graph** type. The new view starts without a filter, with access to the whole memory. **Duplicate as table** or **Duplicate as graph** copies an existing view, keeping its filters, sort and explicit context; the original view stays as it is.

Each view keeps its column filters, its sort and direction, the grouping, the visible columns, their order and width, as well as the graph settings and its context. Changes stay temporary until **Save**. **Restore the view** brings back the saved settings. Renaming, duplicating or deleting a view deletes no item from the memory.

The view selector gives access to the saved views. Old views keep their settings and their type. An old view named “All” appears as **Overview — graph/table** to tell it apart from **Whole memory**; its stored name and context stay intact.

## View and agent context (Active Context)

**Whole memory** removes the filters, the search, the focus, manual groupings and the active context. The agent gets the whole connected memory back from its next calls, in the same conversation. New documents stay reachable; no frozen list of nodes acts as a permission. Saved views stay intact.

Choosing a view applies its saved context. A view without context never keeps the previous restriction. Old strict views keep their restriction. **Context**, in the view menu, prepares a selection, then limits it explicitly and saves it.

**Agent access: whole memory / limited to…** describes the engine's real context, independently of the draft. Resetting waits for its confirmation; on error, the previous restriction stays shown. The context is shared between the hosts connected to the same memory. Resetting it does not remove information already present in the chat history.

The graph loads every node and link, without a 500/1,000-item threshold. The canvas keeps positions, adapts labels and batches refreshes. The filters of a table duplicated as a graph stay visible as removable chips. Graph settings are in **Display** and **Filters**.

The **Automatic** budget replaces the default fixed ceiling. A **Manual** budget stays possible in Context's advanced settings. Positive budgets of old views are kept. The model's capacity and the host's transport limits always apply; a whole document can be read by sections.

See also: [entities and graph](entities-and-graph.md), [active context](active-context.md), [Context Packs](context-packs.md).
