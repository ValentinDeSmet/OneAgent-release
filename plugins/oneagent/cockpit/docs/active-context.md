# Manage the agent context

The Active Context tells OneAgent which part of memory matters for agent work. It starts from selected entities, expands through allowed relationships and depth, then applies policies such as dates and source access.

## Choose what the agent sees

Open **Settings → Agent context**. The first line says what applies right now. Then choose:

- **All of your memory**: every product, work item, note and document;
- **My products**: the products you ticked in **Settings → General → My products**, with what is linked to them;
- **A selection**: the products, work items or people you pick. Type a name and choose it in the list, or **Take what the Memory page shows**.

For My products and A selection, choose how the agent uses it:

- **Focus on it**: the agent prefers this part. It may use the rest of your memory, and tells you when it does;
- **Only this**: the agent cannot read or change anything else. What you ask it to add in the chat stays allowed.

Nothing changes until you select **Apply**; until then the page says that the agent still works as before, and **Cancel changes** goes back. The new choice applies to every chat with the agent, from its next message. **Apply** is your confirmation: OneAgent does not ask again, even when you leave **Only this**.

**Advanced**, folded, holds the rest in plain words:

- **How far around it**: only what you picked, or up to one, two or three links away;
- **Documents it reads**: the whole text, the relevant passages, their titles only, or no documents. Reading documents again or checking a quote needs the passages or the whole text;
- **Dates**: only what falls between two dates;
- **Links it follows**: the families of links that widen the context (structure, work, people, practice and mission);
- **What it learned from documents**: everything, what you accepted and what waits in the Inbox, or only what you accepted;
- **When documents disagree**: keep everything, leave out what another document contradicts, or keep only what another document confirms;
- **When your memory changes**: suggest what to add, follow it on its own, or keep this context as it is;
- **Size**: **Automatic**, or a limit in tokens. Only the packs prepared for one task are cut to this size; what the agent can read does not change.

## Create a context from the Memory page

1. Open **Memory graph**.
2. Switch from **Navigate** to **Context**.
3. Click nodes to include them, or select **Use visible nodes**.
4. Review the selected entities in the context panel.
5. Choose a mode, depth, and source access.
6. Select **Activate draft** or **Activate view**.

If you change the draft after activation, activate it again. Until then, the previous context remains active.

## Choose the right mode

- **Whole memory** (`guided`): the agent prefers the selected area. It may use relevant information outside it, but must identify that information as outside the context.
- **Limit to this selection** (`strict`): the selection is a hard boundary. Reads, changes and deletions outside it are blocked, and the agent must say when the permitted information is insufficient. What you ask the agent to add in the chat (an entity, a link, a note) is never blocked, even outside the selection.

While the agent's access is limited, a banner “Agent access limited to …” stays at the top of every cockpit page. Its **Whole memory** button gives the agent the whole memory back.

Start with **guided** for exploration. Use **strict** when isolation matters, such as work limited to one customer, product, confidential topic, or approval boundary.

## Choose source access

Source access matters most in strict mode:

- **none**: do not expose source documents or source text;
- **metadata**: allow details such as source title and status, but not its text;
- **snippets**: allow relevant excerpts with provenance;
- **full**: allow complete in-scope source content when needed.

Analysis and evidence review normally need **snippets** or **full**. If a strict context uses **none** or **metadata**, OneAgent may correctly refuse a content-based action.

## Other useful policies

- **Depth** controls how many graph-neighbor levels can be included.
- **Allowed relations** limits which links may expand the context.
- **From / To** limits information by date.
- **Observation validation** and **Evidence status** filter the quality of included knowledge.
- **Context budget** defaults to **Automatic**. A **Manual** value limits a Context Pack, not which documents can be read. Existing positive budgets stay manual.
- **Refresh policy** controls whether a view is frozen, monitored for suggestions, or dynamically recalculated.

## The important distinction

A [Graph View](graph-views.md) is a reusable visual preset. The **Active Context** is the live behavioral policy. A [Context Pack](context-packs.md) is a versioned selection of actual content prepared for one objective inside that policy.

If strict mode hides an expected item, check the selected entity, depth, allowed relationships, date range, and source access before widening the boundary.

## Reset and saved views

**All** and **Reset** clear both display filters and the active context,
without deleting saved views or restarting the chat. **+ Vue** starts with full
memory access. Selecting a saved view applies its stored context; older strict
views retain their explicit restriction. The access indicator shows the actual
engine state, including while an activation is pending or has failed.
The active context is shared by clients connected to the same memory.
