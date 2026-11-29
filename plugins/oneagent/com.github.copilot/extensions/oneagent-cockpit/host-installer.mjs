/** Use the joined app's account, network and policy; no terminal CLI is needed. */
export function createHostInstaller(session) {
  const invoke = async (operation, message) => {
    try { return await operation(); }
    catch (error) {
      const unsupported = error?.code === -32601 || /method not found|unknown method/i.test(error?.message || "");
      throw Object.assign(new Error("Copilot management request failed"), { userMessage: unsupported
        ? "The Copilot app does not support this update API yet. Update Copilot before trying again."
        : message });
    }
  };
  return async (args) => {
    const plugins = (await session()).rpc?.plugins;
    if (![plugins?.list, plugins?.update, plugins?.marketplaces?.refresh, plugins?.reload].every(value => typeof value === "function")) {
      throw Object.assign(new Error("Host update API unavailable"), { userMessage: "This version of Copilot does not provide the built-in update APIs. Update the Copilot app; no OneAgent installation was started." });
    }
    switch (args.join(" ")) {
      case "plugin list --json": {
        const result = await invoke(() => plugins.list(), "Copilot could not read the installed plugins. Check the plugin manager; no installation was started.");
        if (!Array.isArray(result?.plugins)) throw new Error("Copilot did not provide the list of installed plugins.");
        return JSON.stringify(result.plugins);
      }
      case "plugin marketplace update oneagent": {
        const result = await invoke(() => plugins.marketplaces.refresh({ name: "oneagent" }), "Copilot could not refresh the OneAgent catalog. Check its GitHub access; no installation was started.");
        if (result?.results?.length !== 1 || result.results[0].name !== "oneagent" || result.results[0].success !== true) throw new Error("Copilot did not confirm the refresh of the OneAgent catalog. No installation was started.");
        return "";
      }
      case "plugin update oneagent":
        await invoke(() => plugins.update({ name: "oneagent@oneagent" }), "Copilot did not confirm the installation. Use Retry the reload to load the files already there; the installation is not run again.");
        return "";
      default: throw new Error("Unknown update operation.");
    }
  };
}
