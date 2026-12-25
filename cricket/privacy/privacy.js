// The on/off switches on the privacy note: our own counts, and Google Analytics.
(() => {
  const S = window.CricketStats, $ = (id) => document.getElementById(id);
  let G = window.SiteCounting;
  addEventListener("sitecounting", () => { G = window.SiteCounting; render(); });
  function render() {
    if (S) {
      const signal = S.blocked() === "signal", on = S.on();
      $("state").textContent = signal ? "Your browser's privacy signal is on, so nothing is counted here." : on ? "Counting is on for this browser." : "Counting is off for this browser.";
      $("toggle").textContent = on ? "Turn counting off" : "Turn counting on";
      $("toggle").hidden = signal;
    }
    if (G) {
      const why = G.blocked(), on = !why && G.choice() === "yes";
      $("gstate").textContent = why === "signal" ? "Your browser's privacy signal is on, so Google Analytics is off." : why === "off" ? "Off, because counting is off for this browser." : on ? "Google Analytics is on for this browser." : "Google Analytics is off for this browser.";
      $("gtoggle").textContent = on ? "Turn Google off" : "Allow Google";
      $("gtoggle").hidden = why === "signal" || why === "off";
    } else $("gstate").textContent = "Google Analytics is not loaded here.";
  }
  $("toggle").addEventListener("click", () => {
    S.setOn(!S.on());
    if (!S.on()) G?.stop(); else if (G?.choice() === "yes") G.set(true);
    render();
  });
  $("gtoggle").addEventListener("click", () => { G.set(G.choice() !== "yes"); render(); });
  // The question at the bottom of the page can change the answer too.
  document.addEventListener("click", () => setTimeout(render), true);
  render();
})();
