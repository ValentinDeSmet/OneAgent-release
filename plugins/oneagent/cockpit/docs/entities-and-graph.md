# Entities and the memory graph

An entity is a real subject you want OneAgent to organize information around: a product, person, team, project, feature, initiative, repository, mission, or another type used in your workspace.

## Entities are the filing system

Notes, captures, tasks, decisions, risks, and questions can be linked to an entity. This answers a practical question: “What does this information concern?”

Use:

- one **primary entity** for the main subject;
- related entities when the same item also informs, impacts, supports, blocks, or concerns something else.

An accepted piece of sourced information can enrich an existing entity. It does not create a new entity automatically.

## Relationships form the graph

A relationship explains how two entities are connected, for example:

- a person **owns** a feature;
- a task **concerns** a product;
- a product **depends on** another product;
- an initiative **supports** a mission.

The graph is a map of these entities and relationships. It is not a folder tree, so the same entity can participate in several useful paths.

## Find an entity or a document

In **Memory → List**, search a title or a file name and filter by type or linked entity. The **Markdown** button opens the local page directly. The list stays complete even when the graph limits its visible nodes. See the [saved memory views](graph-views.md).

### Combine criteria in the search

The same search bar serves the table and the graph. A single word searches the name, aliases, description, tags and the parent chain: `bcp` also finds the teams and projects filed under BCP. Criteria combine, and a result must match all of them:

| Criterion | Keeps |
|---|---|
| `tag:bcp` | entities with a tag containing “bcp” |
| `type:person` | an entity type (team, project, person, task…) |
| `team:1FF`, `project:"Checkout redesign"`, `domain:BCP`… | the perimeter of that entity |
| `in:X` | the perimeter of any entity named X |
| `source:"BCP org chart"` | what comes from that document or is linked to it |
| `me:` | what concerns you |

A comma means “one or the other” (`team:1FF,2FF`), a `-` excludes (`-type:task`), quotes keep spaces. Example: `type:person tag:bcp team:1FF`. French keys (`équipe:`, `projet:`, `moi:`…) are still understood.

The **perimeter** of an entity is everything filed under it, at any depth (contains, part of, owns, attached to, parent), then what is directly linked to that set: people, decisions, risks, tasks. In the graph, a right-click on a node offers **Show the perimeter**, and on a capture **Show what comes from this document**.

While typing, the bar suggests existing tags, types, entities and documents. **Pin to the view** keeps the search as a filter of the saved view; it shows as a “Search” chip and is removed with a click.

## Work with the graph

1. Open **Memory** and choose a graph view (or switch the view to **Graph**).
2. Search or combine criteria in the bar, or open **Filters**.
3. Click a node to open its card; right-click for **Show the perimeter**.

### Filters

The **Filters** button opens and closes a drawer to the right of the graph (Escape or **See the graph** close it too). Its number shows the active filters.

- **Drawer search**: a group (“organization”) keeps that group, a type (“person”) offers to choose among its values, a value (“OneFF”) directly lists **Teams › OneFF**, **Products › OneFF**… to tick.
- **Shortcuts**: **All** shows everything, a second click hides everything so you can keep only a few types; **Me** keeps what concerns you (your tasks, your notes, your mission and its OKRs; your perimeter and what you own or contribute to if your identity is declared with `wm me set`), ticks the matching types and removes the focus, like the `me:` search. Your one-to-ones and your annual review are in your mission card (**Whole page**) and in the table; **Organization**, **Product & delivery**, **Steering**; **Without the noise** hides sources, questions, concepts and discoveries.
- **Types**: grouped chips. A click on the chip shows or hides the type; **›** opens its values (search, select all, clear all, only the search). A dotted “2/6” chip is partly filtered. **all · none** acts on a group.
- **Relations** and **Focus and depth** are folded at the bottom of the drawer.

### Entity card

A card opens in a window and shows what the memory knows about a person, a product, a team, a goal, an insight… **A block shows only when it has something to say, and its title says why it is there**: a developer's card has no topics, the card of someone who asks for things opens on **What Zoé asked for**.

- **At the top**: its type, where it belongs, its name, and since when it is known. **Ask the agent** opens a question with its name already written; **Show in the graph** centers the graph on it (a topic has **Open the topic** instead); **⋯** offers Edit, everything around it, its page as a file, its workspace, a note or a document.
- **On the left**: what it is in a few lines, then what matters for its type. A product: its topics in roadmap order, then its risks, questions and decisions. A person: what they asked for, what waits on them, what they were promised, their open tasks. An insight: what was said, by whom, and what it means. An OKR: its key results with their progress, then the topics that serve it. A KPI: its latest measurement. A discovery: what will conclude it. **History** lists the documents that name it, with what was learned in each; a click opens the document.
- **On the right**: what it is linked to, **each once**, with the reason in a word (contributes, owner, expert…). When there are several reasons, “contributes +2” opens the list: each link with its ×, then the documents that name both. A team or a manager that is **Not known** is one click away from being linked.
- **+ Link…** fills in like a sentence: “this entity · link · other entity”. Search the entity (by name or attachment, filter by type, suggestions first), choose one of the usual links between the two types (or “Other link type”), **⇄** reverses the direction. The summary reads as a sentence and flags a link that already exists. **Create and add another** chains them; a link draft never prevents closing.
- **Whole page**, at the bottom: the Markdown page, when it says more than the card.

You can add or edit entities and relationships from **Settings → Actions and diagnostics → Knowledge**. Deleting or merging can affect several linked items, so read the confirmation carefully.

## Create an entity from the Copilot chat

Since Copilot 0.6.26, a request like “Create an entity for this study with its content and link it to OneFF” can be carried out directly by the agent. It reads the available types and existing entities, creates the subject with its own Markdown page, then adds its relation to the product. A functional study can be filed as a `discovery`, with a `scoped_to` relation to the product. Do not replace this request with a plain note on OneFF.

The tools are `oneagent_get_taxonomy`, `oneagent_create_entity`, `oneagent_list_relations` and `oneagent_upsert_relation`. Creation refuses an id already in use. To revise the document of an existing entity, the agent can propose a document in the Inbox, to review before accepting it. A suggestion coming from a source never triggers an automatic creation. An agent access limited to a selection never blocks what you ask it to add (entity, link, note): it only limits what it reads, changes or deletes.

The graph and memory table use the full page width. A click on a node opens its details in the right column; **Open the card** there, or **Card** in the table, opens a large detail window. Close it with **Close** or Escape to return to the same view. Unsaved edits are protected. What the agent sees is chosen on the graph too, in its own mode.

## Keep the graph useful

- Reuse an existing entity instead of creating a near-duplicate.
- Give entities clear names and short descriptions.
- Choose a relationship that explains the connection, not just “related” when a precise option exists.
- Archive entities that are no longer operational rather than deleting useful history.

The graph helps you navigate knowledge. To save a reusable visual arrangement, use a [Graph View](graph-views.md). To choose what the agent sees, use the [Active Context](active-context.md).

## Memory types

**Settings → Memory types** lists the types of what your memory holds, grouped by what they are for:

- **Topics**: what you follow in Product, a sub-topic being a topic part of another one;
- **Products and organisation**: Product, Feature (a capability of a product, as its specs describe it), Repository, Project, Team, Domain, Subdomain and Person;
- **Objectives and progress**: Mission, OKR, KPI and Practice;
- **Knowledge**: Study, Insight, and General for what fits no other type yet;
- **Your types**: the ones you add with **+ New type**. Their description tells the agent when to use them;
- **Older types**: kept for the entities that still use them. Reading a document no longer proposes an **Initiative**; yours keep working, and **Merge…** moves them to Project or another type when you are ready.

Each row shows how many entities use the type. A 🔒 type is one OneAgent relies on: it cannot be merged or deleted. **Merge…** on another built-in type moves its entities to the type you choose; the old type then redirects to it, and **Un-alias** undoes that. The **Relation types** tab lists the kinds of links between entities.
