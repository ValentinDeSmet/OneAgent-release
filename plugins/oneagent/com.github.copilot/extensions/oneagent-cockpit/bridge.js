(() => {
  "use strict";
  const token = document.querySelector('meta[name="oneagent-token"]').content;
  const api = async (route, input = {}) => {
    const response = await fetch(`/api/${route}`, { method: "POST", headers: { "Content-Type": "application/json", "X-OneAgent-Token": token }, body: JSON.stringify(input) });
    const value = await response.json();
    if (!response.ok) throw new Error(value.error || "The request failed.");
    return value;
  };
  let viewState, connected = false, ready = false;
  const queued = [], dialogs = new Map();
  // "panel": a Copilot canvas that can open the window; "own": the cockpit in its own window.
  const place = document.querySelector('meta[name="oneagent-window"]')?.content;
  let lost;
  const element = (tag, text, className) => { const item = document.createElement(tag); if (text !== undefined) item.textContent = text; if (className) item.className = className; return item; };
  const banner = (message, error = false) => {
    if (!ready) { queued.push({ type: "host", kind: "notice", message, level: error ? "error" : "info" }); return; }
    const target = document.getElementById("oneagent-host-status");
    target.textContent = message; target.hidden = !message; target.dataset.error = String(error);
  };
  const post = (value) => api("message", value).catch((error) => {
    banner(`${error.message} Check the memory’s state before trying to write again.`, true);
    if (["createManualNote", "updateManualNote"].includes(value.type)) window.dispatchEvent(new MessageEvent("message", { data: { type: "manualNoteSaveFailed" } }));
  });
  window.acquireVsCodeApi = () => ({ postMessage: post, getState: () => viewState, setState: (value) => { viewState = value; return value; } });
  // The bridge lays its dialogs out itself (data-vp-native): a title, the text, then the buttons on the right.
  const modal = (title, wide = false) => {
    const dialog = element("dialog", undefined, "oneagent-host-dialog" + (wide ? " oneagent-host-wide" : ""));
    dialog.setAttribute("data-vp-native", "");
    const heading = element("h2", title, "oneagent-host-title vp-subtitle-m"), content = element("div", undefined, "oneagent-host-body"), actions = element("div", undefined, "oneagent-host-actions");
    dialog.setAttribute("aria-label", title);
    dialog.append(heading, content, actions); document.body.append(dialog);
    dialog.addEventListener("close", () => dialog.remove()); dialog.showModal();
    return { dialog, content, actions };
  };
  const button = (text, action, kind = "secondary") => {
    const item = element("button", text, "vp-button vp-button--small" + (kind === "primary" ? "" : " vp-button--" + kind));
    item.type = "button"; item.addEventListener("click", action); return item;
  };
  // One choice of a list: a plain row, not a button pattern.
  const choiceRow = (text, action) => { const item = element("button", text, "oneagent-host-choice"); item.type = "button"; item.dataset.vp = "1"; item.addEventListener("click", action); return item; };
  async function handle(message) {
    if (!ready) { queued.push(message); return; }
    if (message.type !== "host") { window.dispatchEvent(new MessageEvent("message", { data: message })); return; }
    if (message.kind === "dialog") {
      if (dialogs.has(message.id)) return;
      const { dialog, content, actions } = modal(message.title);
      dialogs.set(message.id, dialog);
      if (message.detail) content.append(element("p", message.detail));
      const error = element("p", message.error || "", "oneagent-host-error"); content.append(error);
      const respond = async (value) => {
        for (const item of dialog.querySelectorAll("button")) item.disabled = true;
        try { await api("answer", { id: message.id, value }); dialogs.delete(message.id); dialog.close(); }
        catch (failure) { error.textContent = failure.message; for (const item of dialog.querySelectorAll("button")) item.disabled = false; }
      };
      dialog.addEventListener("cancel", (event) => { event.preventDefault(); void respond(null); });
      if (message.mode === "input") {
        const form = element("form"), input = element("input");
        input.type = message.password ? "password" : "text"; input.value = message.value || ""; input.placeholder = message.placeholder || "";
        input.setAttribute("aria-label", message.title); input.autocomplete = "off";
        form.append(input); content.append(form);
        form.addEventListener("submit", (event) => { event.preventDefault(); void respond(input.value); });
        actions.append(button("Cancel", () => respond(null)), button("Validate", () => respond(input.value), "primary")); input.focus(); input.select();
      } else if (message.mode === "multiple") {
        const inputs = message.choices.map((choice, index) => { const label = element("label"), input = element("input"); input.type = "checkbox"; input.checked = message.picked?.includes(index); label.append(input, document.createTextNode(choice)); content.append(label); return input; });
        actions.append(button("Cancel", () => respond(null)), button("Validate", () => respond(inputs.flatMap((input, index) => input.checked ? [index] : [])), "primary"));
      } else if (message.mode === "confirm") {
        // A question with its answers: Cancel, then the answers, the first one as the main action.
        actions.append(button("Cancel", () => respond(null)), ...message.choices.map((choice, index) => button(choice, () => respond(index), index === 0 ? "primary" : "secondary")));
      } else {
        const search = element("input"); search.type = "search"; search.placeholder = "Filter the choices…"; search.setAttribute("aria-label", "Filter the choices");
        const choices = message.choices.map((choice, index) => choiceRow(choice, () => respond(index)));
        if (choices.length > 8) { content.append(search); search.addEventListener("input", () => choices.forEach((item) => { item.hidden = !item.textContent.toLowerCase().includes(search.value.toLowerCase()); })); }
        const list = element("div", undefined, "oneagent-host-choices"); list.append(...choices); content.append(list);
        actions.append(button("Cancel", () => respond(null)));
      }
      return;
    }
    if (message.kind === "dismiss") { dialogs.get(message.id)?.close(); dialogs.delete(message.id); return; }
    if (message.kind === "document") {
      const { dialog, content, actions } = modal(message.title, true);
      if (message.html) {
        const frame = element("iframe"); frame.setAttribute("sandbox", ""); frame.title = message.title;
        frame.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">${message.html}`;
        content.append(frame);
      } else {
        const text = element("textarea"); text.value = message.content; text.readOnly = !message.editable; text.setAttribute("aria-label", message.title); content.append(text);
        if (message.editable) {
          const save = button("Save", async () => {
            save.disabled = true;
            try { const result = await api("document", { file: message.file, revision: message.revision, content: text.value }); message.revision = result.revision; banner("File saved."); }
            catch (error) { banner(error.message, true); }
            finally { save.disabled = false; }
          }, "primary"); actions.append(save);
        }
      }
      actions.append(button("Close", () => dialog.close())); return;
    }
    if (message.kind === "link") {
      const url = new URL(message.url);
      if (!["http:", "https:"].includes(url.protocol)) return;
      const { dialog, content, actions } = modal("Open the link");
      const link = element("a", url.href); link.href = url.href; link.target = "_blank"; link.rel = "noopener noreferrer"; content.append(link);
      actions.append(button("Close", () => dialog.close())); return;
    }
    if (message.kind === "focus") { window.focus(); return; }
    banner(message.message || "", message.level === "error");
  }
  const events = new EventSource(`/events?token=${token}`);
  events.onmessage = (event) => { try { void handle(JSON.parse(event.data)); } catch { banner("Unreadable OneAgent answer.", true); } };
  events.onopen = () => { clearTimeout(lost); lost = undefined; if (connected) banner("Connection restored. Refresh to check the latest changes."); connected = true; };
  events.onerror = () => {
    banner("Connection to the plugin interrupted. Writes are not retried automatically.", true);
    if (place === "own") lost ??= setTimeout(ended, 15_000);
  };
  // The conversation that opened this window is over: nothing can be saved from here any more.
  const ended = () => {
    events.close();
    banner("The Copilot conversation that opened this window has ended. Copy the text you were writing, then close the window.", true);
    if (!window.oneagentUnsaved?.()) window.close();
  };
  window.addEventListener("pagehide", () => events.close());
  // The welcome page, before a memory exists: Vitamin Play classes set here, as the cockpit's enhancer is not loaded.
  const field = (tag, className, containerClass) => {
    const item = element(tag, undefined, className), container = element("div", undefined, containerClass);
    container.append(item);
    if (tag === "select") container.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="24" height="24" stroke-width="1.5" aria-hidden="true" class="vp-select-indicator" data-part="indicator"><path d="M6 9L12 15L18 9" stroke="currentColor"></path></svg>');
    return { item, container };
  };
  async function onboard() {
    const root = document.getElementById("onboarding");
    if (!root) return;
    root.className = "oneagent-onboarding vp-body-m";
    root.append(element("p", "OneAgent", "vp-overline"), element("h1", "Welcome to your work memory", "vp-title-m"), element("p", "Find your graph, notes, topics and tasks. Choose where to keep your memory on this Mac."));
    try {
      const status = await api("status");
      if (status.status === "ready") { location.reload(); return; }
      // The generic welcome repeats the text above; any other message (a memory not found, a fixed configuration) shows.
      const message = element("p", status.status === "needs_setup" ? "" : status.message, "oneagent-onboarding-message"); root.append(message);
      if (status.managed) return;
      const form = element("form"), { item: mode, container: modeBox } = field("select", "vp-select", "vp-select-container"), { item: locationInput, container: locationBox } = field("input", "vp-input", "vp-input-container");
      for (const [value, text] of [["create", "Create a memory"], ["connect", "Connect an existing memory"]]) { const option = element("option", text); option.value = value; mode.append(option); }
      const modeLabel = element("label", "Memory", "vp-body-s"), pathLabel = element("label", "Local location", "vp-body-s"); modeLabel.append(modeBox); pathLabel.append(locationBox);
      locationInput.value = status.suggestedLocation || ""; locationInput.required = true;
      // Who the user is, for a new memory: their card stays at the top of the graph, linked to their products.
      const { item: nameInput, container: nameBox } = field("input", "vp-input", "vp-input-container"), { item: productsInput, container: productsBox } = field("input", "vp-input", "vp-input-container");
      nameInput.value = status.suggestedName || ""; nameInput.autocomplete = "name"; productsInput.placeholder = "Home delivery, Click & Collect";
      const nameLabel = element("label", "Your name", "vp-body-s"), productsLabel = element("label", "Your products", "vp-body-s"); nameLabel.append(nameBox); productsLabel.append(productsBox);
      const about = element("fieldset", undefined, "oneagent-onboarding-about"); about.append(element("legend", "About you", "vp-body-s"), nameLabel, productsLabel, element("p", "Optional. Separate products with commas. The agent fills in the rest from your documents.", "vp-caption oneagent-onboarding-hint"));
      const submit = element("button", "Continue", "vp-button"); submit.type = "submit";
      form.append(modeLabel, pathLabel, about, submit); root.append(form);
      root.append(element("p", "To restore a backup from GitHub, write “Set up OneAgent” in the chat and choose to restore.", "vp-body-s oneagent-onboarding-hint"));
      mode.addEventListener("change", () => { locationInput.value = mode.value === "create" ? status.suggestedLocation || "" : ""; about.hidden = mode.value !== "create"; });
      form.addEventListener("submit", async (event) => {
        event.preventDefault(); submit.disabled = true;
        try {
          const plan = await api("setup", { name: "oneagent_prepare_memory", input: { mode: mode.value, location: locationInput.value } });
          const { dialog, content, actions } = modal("Set up this memory"); content.append(element("p", plan.message));
          actions.append(button("Back", () => dialog.close()), button("Confirm", async () => {
            for (const item of actions.querySelectorAll("button")) item.disabled = true;
            const you = mode.value !== "create" ? {} : { ...(nameInput.value.trim() ? { name: nameInput.value.trim() } : {}), ...(productsInput.value.trim() ? { products: productsInput.value.split(",").map((item) => item.trim()).filter(Boolean) } : {}) };
            try { await api("setup", { name: "oneagent_finish_setup", input: { setupId: plan.setupId, ...you } }); location.reload(); }
            catch (error) { content.append(element("p", error.message)); actions.replaceChildren(button("Close", () => dialog.close())); }
          }, "primary"));
        } catch (error) { message.textContent = error.message; }
        finally { submit.disabled = false; }
      });
    } catch (error) { root.append(element("p", error.message)); }
  }
  const windowButton = () => {
    const open = element("button", undefined, "vp-icon-button vp-icon-button--small vp-icon-button--ghost vp-icon-button--icon");
    open.type = "button"; open.id = "oneagent-own-window"; open.title = "Open in its own window"; open.setAttribute("aria-label", open.title); open.dataset.vp = "1";
    open.innerHTML = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="24" height="24" stroke-width="1.5" aria-hidden="true" class="vp-icon"><path d="M14.6 3.70001H20.3V9.40001M11 13L20.0108 3.98928M11.8 5.20001H5.80005C5.20005 5.20001 4.80005 5.60001 4.80005 6.20001V18.2C4.80005 18.8 5.20005 19.2 5.80005 19.2H17.8C18.4 19.2 18.8 18.8 18.8 18.2V12.2" stroke="currentColor"></path></svg>';
    open.addEventListener("click", async () => {
      open.disabled = true;
      try {
        const { message } = await api("window"); banner(message);
        setTimeout(() => { const status = document.getElementById("oneagent-host-status"); if (status.textContent === message) banner(""); }, 10_000);
      } catch (error) { banner(error.message, true); }
      finally { open.disabled = false; }
    });
    document.querySelector(".rail-foot")?.prepend(open);
  };
  // The window opens again where the user left it, at the size they gave it.
  const rememberSize = () => {
    const read = () => ({ width: window.outerWidth, height: window.outerHeight, left: window.screenX, top: window.screenY });
    let saved = JSON.stringify(read());
    setInterval(() => { const now = read(), text = JSON.stringify(now); if (text === saved) return; saved = text; void api("window", now).catch(() => {}); }, 1000);
  };
  const boot = () => {
    const status = element("div", "", "oneagent-host-status"); status.id = "oneagent-host-status"; status.setAttribute("role", "status"); status.hidden = true; document.body.append(status);
    if (place === "panel") windowButton(); else if (place === "own") rememberSize();
    ready = true; for (const value of queued.splice(0)) void handle(value); void onboard();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true }); else boot();
})();
