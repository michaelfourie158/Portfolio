// Saves the cricket home page, T20, ODI and Tests for offline play (see sw.js), and says in the menu whether that is done.
(() => {
  const TEXT = { ready: "Ready to play offline", saving: "Saving for offline play…", failed: "Not saved for offline play yet. Open this again with a connection.", none: "This browser can't save the games for offline play." };
  let state = "saving";
  const show = (next) => { state = next; for (const el of document.querySelectorAll("[data-offline]")) el.textContent = TEXT[state]; };
  window.CricketOffline = { text: () => TEXT[state] };
  if (!("serviceWorker" in navigator)) { state = "none"; return; }
  addEventListener("load", async () => {
    try {
      const saved = await navigator.serviceWorker.getRegistration("/cricket/");
      if (saved?.active && new URL(saved.scope).pathname === "/cricket/") show("ready");
      const reg = await navigator.serviceWorker.register("/cricket/sw.js", { scope: "/cricket/", updateViaCache: "none" });
      if (reg.active) return show("ready");
      // The worker only finishes installing once every file is saved.
      const worker = reg.installing || reg.waiting;
      worker?.addEventListener("statechange", () => { if (worker.state === "activated") show("ready"); else if (worker.state === "redundant" && !reg.active) show("failed"); });
    } catch { if (state !== "ready") show("failed"); }
  });
})();
