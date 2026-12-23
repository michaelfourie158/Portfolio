// The on/off switch on the privacy note.
(() => {
  const S = window.CricketStats, state = document.getElementById("state"), button = document.getElementById("toggle");
  if (!S) return;
  function render() {
    const signal = S.blocked() === "signal", on = S.on();
    state.textContent = signal ? "Your browser's privacy signal is on, so nothing is counted here." : on ? "Counting is on for this browser." : "Counting is off for this browser.";
    button.textContent = on ? "Turn counting off" : "Turn counting on";
    button.hidden = signal;
  }
  button.addEventListener("click", () => { S.setOn(!S.on()); render(); });
  render();
})();
