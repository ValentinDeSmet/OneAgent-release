# Manage the agent context

What the agent sees is the part of your memory it may work with in the chat. By default it sees everything. You can limit it to one product and what is around it, or have it look there first.

Technically, this choice is the **Active Context**: it is shared by every client connected to the same memory.

## Know what applies

On the **Memory** page, a button at the top right always says it: **Agent sees everything**, **Agent sees only Home delivery**, or **Agent looks first at Home delivery**. When the agent does not see everything, the same button shows on every page.

Click it to see the details, **Let it see everything**, or **Change…**. **Settings → Agent context** says the same thing.

**Looking never changes it.** Views, filters, search and what you hide on the Memory page are only for you. Every page keeps showing you your whole memory.

## Choose what the agent sees

Click **Agent sees everything**. The bar turns blue: you are no longer searching, you are choosing.

1. **Where to start.** Click a product, a topic or a person in the graph, or write its name. **Quick picks** offers your products and the choices you kept.
2. **How far around it.** Each step adds to the one before and shows how many entities it brings:
   - **Just it**;
   - **What is inside it**: a product's topics, their sub-topics, studies and insights, its repositories;
   - **Level 1**: what is linked to it, or to what is inside it;
   - **Level 2**: what is linked to level 1, then **Level 3**.
   **What it belongs to** adds its team and its domain.
3. **What comes with it.** The same chips as in **Filters**: click one to leave out a whole type, **›** to choose one by one, **all · none** for a group. The search finds anything in your memory: untick what comes with it, or **+ Add** what is too far.
4. **The rest.** **Hidden from the agent**: it cannot read or change it. **Used only if needed, and it tells you**: it looks at your choice first.
5. **Apply.** Nothing changes before. **Cancel** leaves everything as it was. It applies to every chat, from the next message.

In the graph, what the agent will see keeps its colours and the rest is pale. A closed group says how many of its entities are seen (“38 of 87 seen”). Click an entity to add it or leave it out; right-click it for the same choices, or to open a group with **Detailed view**.

You can start from several entities, each with its own distance: one product up to level 2, another with only what is inside it. New topics of a product you chose come in on their own.

## What comes in by name only

A person, a team or another product found through a link comes in **by its name**: the agent knows Zoé asked for a topic, not everything that concerns Zoé. Without this, two links away would bring almost the whole memory, since you are linked to most of it. To give the agent what one of them holds, start from it.

## When the agent is limited

It says when what it may read is not enough, rather than looking elsewhere. What you ask it to **add** in the chat (an entity, a link, a note) is always saved, even outside your choice.

If something you expect is missing, check how far you went, the types you left out, and **Advanced**.

## Advanced

In **Settings → Agent context**, once a choice applies, **Advanced** holds what most people never change: the documents it reads (whole text, passages, titles or none), dates, the kinds of links it follows, what it learned from documents and whether you decided it, contradictions, and the size of what is prepared for one task.

For the agent's tools, **Hidden from the agent** is the `strict` mode and **Used only if needed** the `guided` one. A [Context Pack](context-packs.md) is what the agent prepares for one task inside your choice.
