# OneAgent

OneAgent is a work memory for product managers, inside the **GitHub Copilot app**. It keeps what you learn from meetings, documents, mail and chat (your topics, products, people, decisions, tasks and notes) in a private memory on your Mac. The Copilot agent uses it to answer you with the context of your work, and you see it all in the OneAgent cockpit.

You decide what goes in: what the agent learns from a document waits in the Inbox until you accept it.

## What you need

- A Mac with the **GitHub Copilot app**.
- **Node.js 22.18 or later**. To check, run `node --version` in Terminal. To install it, take the LTS version from [nodejs.org](https://nodejs.org) or run `brew install node`.
- Optional: a **GitHub account**, to back up your memory to a private repository.
- Optional: the tools you already connected to Copilot (Google Workspace, for example), so that the agent can collect your meeting notes, mail and chat.

## 1. Install OneAgent

1. In the Copilot app, open **Customize → Plugins**.
2. Add this catalog:

   ```text
   https://github.com/ValentinDeSmet/OneAgent-release
   ```

3. Install **OneAgent** from it.
4. Open a new **local** session. OneAgent shows in **Customize**.

<details>
<summary>The same with Copilot CLI</summary>

```sh
copilot plugin marketplace add ValentinDeSmet/OneAgent-release
copilot plugin install oneagent@oneagent
```

</details>

## 2. Set up your memory

In the new session, write:

> Set up OneAgent

The agent asks you to choose one of these:

- **Create a memory on this Mac**: it suggests `~/OneAgentMemory`. You can choose another new folder. It also asks your name and your products, if you want: your card then sits at the top of the graph, linked to your products.
- **Connect an existing memory**: give its folder or its configuration file.
- **Restore a backup from GitHub**: for a new or repaired Mac, see [Back up your memory](#5-back-up-your-memory-to-github).

Then it asks whether you want **automatic or manual updates**. You can skip this question. OneAgent is ready in the same conversation, with no restart.

## 3. Open the cockpit

Write:

> Open the OneAgent cockpit

The cockpit opens in a tab of the Copilot app. Its menu on the left:

| Page | What you do there |
| --- | --- |
| **Today** | What waits on you today, what you planned this quarter, who waits for an answer, what is new |
| **Memory** | Explore everything, as a graph or a table, with a search |
| **Product** | Your topics and their sub-topics: *All topics*, Board, Matrix, Roadmap, Goals, Shared sheets |
| **My mission** | Your objectives, one-to-ones and annual review |
| **Tasks** | Your actions |
| **Notes** | Quick thoughts and open questions |
| **Inbox** | What the agent learned from your documents, to accept, edit or refuse; all your documents |
| **Help** | The guides, with a search |
| **Settings** | Your products, the version, the GitHub backup, diagnostics |

## 4. Your first ten minutes

1. **Pick your products.** Open **Settings → General → My products** and tick the products you carry. Filters and groups then show your work first.
2. **Give OneAgent a meeting.** Paste meeting notes or attach a document in the chat, and write *“Save this meeting in OneAgent.”* The agent reads it and writes everything in English, even when the meeting was in another language.
3. **Review it in the Inbox.** Each proposal shows what it adds or changes. Correct a text right where it is shown, then accept or refuse the proposal. What the agent learned goes into your memory only when you accept it.
4. **Open your topics.** In **Product**, open a topic. Click a step to mark it done or in progress, or right-click it for more choices. The documents and tickets it is about show under the steps.
5. **Ask what comes next.** Write *“What should I work on next?”* The agent answers with two or three suggestions, each with its reason.
6. **Bring in what is new.** In the Inbox, **Ingest information** gives the agent a file, a text or a link, or asks it to look in your meetings, mail and chat since the last time (with the Decathlon SDLC plugin in Copilot).

To see what each page is for, take the guided tour: **Take the tour** in *Get started* on Today, or **Settings → General → Guided tour**.

## 5. Back up your memory to GitHub

Your memory lives only on your Mac. Back it up to a **private** GitHub repository dedicated to it: if your Mac is lost or replaced, you get everything back.

Open **Settings → General → GitHub backup → Set up**, or write *“Back up my OneAgent memory to GitHub.”* The guide has three steps:

1. **Create the private repository**, for example `oneagent-memory`. It must be empty or hold only a README.
2. **Install OneAgent Backup** on that repository only (*Only select repositories*).
3. **Connect your account**: OneAgent gives you a short code to type on GitHub. There is no key or password to copy.

Then choose the repository and how often to back up (every day is recommended). The first backup is sent right away. After that, OneAgent backs up while the Copilot app is open, and only when your memory changed. To check it, write *“Is my memory backed up?”*

On a new Mac, install OneAgent, write *“Set up OneAgent”* and choose **Restore a backup from GitHub**.

## Update OneAgent

When a new version is out, a banner at the top of the cockpit says so: click **Update OneAgent** there, or open **Settings → Version → Update OneAgent**. The update installs in the same conversation, and the OneAgent tabs reopen on their own. You can also write *“Update OneAgent.”*

To see what changed, open the [releases](https://github.com/ValentinDeSmet/OneAgent-release/releases) or **Help** in the cockpit.

## If something goes wrong

- **OneAgent does not start, or says Node.js is missing**: install Node.js 22.18 or later (see [What you need](#what-you-need)), then refresh the cockpit. OneAgent also finds Node.js installed with Homebrew, nvm, fnm, Volta, asdf, mise or nodenv.
- **An update fails with “fetch failed”**: OneAgent cannot reach GitHub directly from your network. Run these two commands in Terminal, then reload the plugins in your conversation:

  ```sh
  copilot plugin marketplace update oneagent
  copilot plugin update oneagent
  ```

- **Anything else**: open **Settings → Actions and diagnostics → Diagnose**. When you report a problem, share the error message, not your work data.

## Your data stays yours

- Your memory is a folder on your Mac, with Markdown files and a database. OneAgent has no server of its own.
- OneAgent sends your memory nowhere, except to your private GitHub repository when you set up the backup.
- What the Copilot agent reads to answer you goes through GitHub Copilot, like the rest of your conversation, under your organization’s Copilot rules.
- This repository holds only the plugin to install. It contains no user data.

## More

- [Full guide for the Copilot app](docs/copilot.md): advanced installation, updates, troubleshooting
- [Releases](https://github.com/ValentinDeSmet/OneAgent-release/releases)

OneAgent is proprietary software. Using, redistributing or modifying it needs the permission of its rights holder.
