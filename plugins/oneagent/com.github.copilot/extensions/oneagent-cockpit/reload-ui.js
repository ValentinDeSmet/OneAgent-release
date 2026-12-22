(() => {
  const token = document.querySelector('meta[name="oneagent-token"]')?.content;
  if (!token) return;
  let locked = false, reporting = false, bar, label, retry, overlay;
  const roots = () => [document];
  // A text being written; an open window with nothing typed in it is not one.
  const unsaved = () => {
    if (window.oneagentCanReload) return !window.oneagentCanReload();
    return roots().some(root => root.querySelector('[data-manual-note-editor-dirty="true"]') || root.querySelector('[data-career-dirty="true"]')
      || [...root.querySelectorAll("textarea:not([readonly]), .field input:not([readonly]), .field select")].some(el => {
        // Editor dialogs keep their programmatically populated fields after
        // save or cancel. A closed dialog no longer owns an editable draft.
        // Do not ignore hidden panels in general: notes can still be unsaved there.
        if (el.closest?.("dialog:not([open])")) return false;
        if (el.disabled || el.type === "password" || el.type === "hidden") return false;
        if (["checkbox", "radio"].includes(el.type)) return el.checked !== el.defaultChecked;
        if (el.tagName === "SELECT") return [...el.options].some(option => option.selected !== option.defaultSelected) && [...el.options].some(option => option.defaultSelected);
        return el.value !== el.defaultValue;
      }));
  };
  const blocked = () => unsaved() || !window.oneagentCanReload && roots().some(root => Boolean(root.querySelector("dialog[open]")));
  window.oneagentUnsaved = unsaved;
  const api = async (route, input) => {
    const response = await fetch("/api/" + route, { method: "POST", headers: { "Content-Type": "application/json", "X-OneAgent-Token": token }, body: JSON.stringify(input) });
    if (!response.ok) throw new Error("Update unavailable"); return response.json();
  };
  const start = () => {
    bar = document.createElement("aside"); bar.id = "oneagent-update-progress"; bar.hidden = true; bar.setAttribute("role", "status");
    label = document.createElement("span"); retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Retry the reload"; retry.hidden = true;
    retry.addEventListener("click", async () => { retry.disabled = true; try { await api("update-retry", {}); } catch { label.textContent = "Copilot did not accept the reload. You can try again here without reinstalling."; } finally { retry.disabled = false; } });
    bar.append(label, retry); overlay = document.createElement("div"); overlay.id = "oneagent-update-lock"; overlay.hidden = true; document.body.append(overlay, bar);
    // The existing entry point becomes one action on Copilot. VS Code keeps its native updater.
    const relabel = () => { for (const button of document.querySelectorAll('[data-setting-action="checkForUpdates"], [data-documentation-action="checkForUpdates"]')) if (button.textContent !== "Update OneAgent") button.textContent = "Update OneAgent"; };
    new MutationObserver(relabel).observe(document.body, { childList: true, subtree: true }); relabel();
    const report = async () => {
      if (reporting) return; reporting = true;
      try {
        const state = await api("reload-ui", { action: "report", blocked: blocked(), unsaved: unsaved(), locked });
        locked = state.pause && !blocked(); overlay.hidden = !locked;
        bar.hidden = !state.message && !state.pause;
        label.textContent = state.message || "Preparing the update…";
        retry.hidden = !state.retry;
      } catch { /* Preserve editors and the last progress while the host replaces this process. */ }
      finally { reporting = false; }
    };
    document.addEventListener("keydown", event => { if (locked && !bar.contains(event.target)) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);
    document.addEventListener("input", () => { void report(); }, true);
    document.addEventListener("change", () => { void report(); }, true);
    const timer = setInterval(report, 500); window.addEventListener("pagehide", () => clearInterval(timer)); void report();
  };
  // A banner at the top of the cockpit while a newer OneAgent is published. "Update OneAgent" runs the
  // same update as Settings → Version; "Later" hides it for this version until OneAgent restarts.
  const banner = () => {
    const shell = document.querySelector(".app > .shell");
    if (!shell) return;
    const box = document.createElement("div"); box.id = "oneagent-update-banner"; box.className = "vp-banner"; box.setAttribute("role", "status"); box.toggleAttribute("data-hidden", true);
    const text = document.createElement("p"); text.className = "vp-banner__message";
    const update = document.createElement("button"); update.type = "button"; update.className = "vp-button vp-button--small vp-button--inverse"; update.textContent = "Update OneAgent";
    const later = document.createElement("button"); later.type = "button"; later.className = "vp-button vp-button--small vp-button--tertiary vp-button--inverse"; later.textContent = "Later";
    box.append(text, update, later); shell.prepend(box);
    let shown;
    const check = async () => {
      try {
        const state = await api("update-banner", {});
        shown = state.available ? state.latestVersion : undefined;
        if (shown) text.textContent = `OneAgent ${state.latestVersion} is available. You have ${state.currentVersion}.`;
        box.toggleAttribute("data-hidden", !shown);
      } catch { /* Keep the banner as it is while the host restarts. */ }
    };
    update.addEventListener("click", async () => {
      box.toggleAttribute("data-hidden", true);
      try { await api("message", { type: "checkForUpdates" }); } catch { box.toggleAttribute("data-hidden", false); }
    });
    later.addEventListener("click", () => { box.toggleAttribute("data-hidden", true); void api("update-banner", { action: "later", version: shown }).catch(() => {}); });
    void check(); const timer = setInterval(check, 3600_000); window.addEventListener("pagehide", () => clearInterval(timer));
  };
  const begin = () => { start(); banner(); };
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", begin, { once: true }); else begin();
})();
