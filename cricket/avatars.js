/*
 * Player pictures for the cricket games: an animated cartoon for everyone, or a photo where one exists.
 *   CricketAvatar.cartoon(player, { mood: "idle" | "cheer" | "out" | "still", whites: true })
 *   CricketAvatar.picture(player, photo, options)   follows the player's Cartoon/Photos choice
 *   CricketAvatar.mode() / CricketAvatar.setMode("cartoon" | "photos")
 * Needs avatars.css for the movement. Looks are simple cartoon choices, in the same order as players.js:
 * skin 1 (light) to 5 (dark), hair colour, then 0 clean shaven, 1 beard, 2 moustache.
 */
(function (root) {
  "use strict";
  const looks = {
    "South Africa": "1b0 1d0 5k0 1b0 1b0 3k1 1d0 1r0 1b0 1b1 1y0 1b0 1b1 1b0 4k0 1b0 1y0 1y0 5k0 3k1",
    India: "3k1 3k1 3k0 4k1 3k1 3k0 3k1 3k0 3k0 3k1 3k0 3k2 3k0 3k0 3k0 3k0 3k2 4k1 4k1 3k0",
    Australia: "1b0 1b0 1y0 1b0 1b0 1b0 1y0 1b2 1b0 1b0 1b1 1b0 1b2 1d0 1y0 1y0 1b0 1b0 2k1 4k0",
    England: "1r1 1y0 1b0 1b1 1b0 1d0 1d0 1y0 1r0 1d2 1b2 1b0 1b0 1b0 1b0 1r0 3k1 1b0 5k1 1b0",
    "New Zealand": "1b1 1d2 1b0 1b1 1b0 1b1 3k0 1b0 1d0 1b0 1b0 1r0 1b0 1b0 1y0 1b0 1b0 1b0 1b0 1b1",
    Pakistan: "2k0 2k1 2k1 2k0 2k1 2k0 2k2 2k1 2k1 2k0 2k0 2k0 2k1 2k2 2k1 2k0 2k0 2k0 2k0 2k1",
    "Sri Lanka": "4k0 4k0 4k0 4y1 4k0 4k1 4k1 4k0 4k2 4k0 4k0 4k0 4k2 4k0 4k1 4k0 4k0 4k0 4k0 4k1",
    "West Indies": "5k0 5k1 5k0 5k1 5k1 4k1 4k0 5k1 5k0 5k0 5k2 3k0 4k0 5k2 5k0 4k1 5k0 5k0 5k2 5k1",
  };
  // shirt, trim, cap
  const kits = {
    "South Africa": ["#0b7a4c", "#ffd23f", "#0a5a3c"], India: ["#2b86ea", "#ffa24d", "#1457a6"], Australia: ["#f5c51b", "#0b5a3c", "#0b5a3c"], England: ["#29529c", "#ff6a5c", "#1b3a73"],
    "New Zealand": ["#23292d", "#dfe7ea", "#111518"], Pakistan: ["#13804f", "#f4e9b0", "#0b5a38"], "Sri Lanka": ["#2a5fc0", "#ffcf33", "#183f8a"], "West Indies": ["#8c1f3c", "#ffcf33", "#651229"],
  };
  const skins = ["", "#eab692", "#d6a077", "#c08659", "#96613f", "#6d432b"];
  const hairs = { k: "#1d1410", d: "#3f2a1c", b: "#6b4528", y: "#d9b25f", r: "#b5602c", g: "#a9aaa6" };
  const key = "cricket-pictures";
  const byName = {};
  const nations = root.CricketPlayers ? root.CricketPlayers.build("t20") : [];
  const seen = {};
  for (const p of nations) { const i = (seen[p.country] = (seen[p.country] ?? -1) + 1); byName[p.n] = looks[p.country].split(" ")[i]; }

  const escape = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const dark = 'fill="#04120f" opacity=".2"';

  function cartoon(player, { mood = "idle", whites = false } = {}) {
    const [skinNo, hairKey, face] = byName[player.n] || "3k0";
    const skin = skins[skinNo], hair = hairs[hairKey], [kitShirt, trim, cap] = player.colors || kits[player.country] || kits["South Africa"];
    const shirt = whites ? "#f6f3e8" : kitShirt, out = mood === "out";
    const bat = player.role === "BAT" || player.role === "AR", ball = player.role === "BWL" || player.role === "AR", gloves = player.role === "WK";
    return `<svg class="toon toon-${mood}" viewBox="0 0 270 210" aria-hidden="true" focusable="false"><g class="toon-body">${
      bat ? '<g class="toon-bat"><path d="M206 176H222L246 58 226 52Z" fill="#e8c88c"/><path d="M236 55L246 58 222 176H214Z" fill="#c79f5c"/><path d="M208 172H220L216 206H204Z" fill="#2b2115"/></g>' : ""}${
      ball ? `<g class="toon-ball"${bat ? ' transform="matrix(-1 0 0 1 270 0)"' : ""}><path d="M196 206Q222 180 220 142" fill="none" stroke="${skin}" stroke-width="22" stroke-linecap="round"/><circle cx="221" cy="118" r="20" fill="#c9321f"/><path d="M214 100Q226 118 214 136M221 98Q233 118 221 138" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 3"/></g>` : ""
    }<path d="M50 210Q52 160 104 152H166Q218 160 220 210Z" fill="${shirt}"/><path d="M166 152Q218 160 220 210H180Z" ${dark}/><path d="M106 152L135 182 164 152Z" fill="${trim}"/><path d="M116 132H154V154L135 172 116 154Z" fill="${skin}"/><path d="M116 140Q135 156 154 140V154L135 172 116 154Z" ${dark}/>${
      gloves ? `<g fill="${trim}" stroke="#04120f" stroke-width="3"><path d="M44 200Q30 168 48 158 58 150 64 162 74 146 84 158 98 156 96 178 98 200 84 210H54Z"/><path d="M174 178Q172 156 186 158 196 146 206 162 212 150 222 158 240 168 226 200L216 210H186Q172 200 174 178Z"/></g>` : ""
    }<circle cx="77" cy="96" r="12" fill="${skin}"/><circle cx="193" cy="96" r="12" fill="${skin}"/><path d="M78 78Q78 148 135 150 192 148 192 78 188 34 135 34 82 34 78 78Z" fill="${skin}"/>${
      face === "1" ? `<path d="M79 92Q84 150 135 152 186 150 191 92 184 112 164 110 150 104 135 106 120 104 106 110 86 112 79 92Z" fill="${hair}"/>` : ""
    }<path d="M77 66L78 88 86 84 88 62ZM193 66L192 88 184 84 182 62Z" fill="${hair}"/><g class="toon-eyes"><ellipse cx="112" cy="88" rx="11" ry="12" fill="#fff"/><ellipse cx="158" cy="88" rx="11" ry="12" fill="#fff"/><circle cx="115" cy="${out ? 94 : 90}" r="6" fill="#1d1712"/><circle cx="161" cy="${out ? 94 : 90}" r="6" fill="#1d1712"/></g><path d="${out ? "M99 66L124 74M146 74L171 66" : "M99 72Q112 65 124 72M146 72Q158 65 171 72"}" fill="none" stroke="${hair}" stroke-width="5.5" stroke-linecap="round"/>${
      face === "2" ? `<path d="M108 114Q120 102 135 108 150 102 162 114 148 116 135 113 122 116 108 114Z" fill="${hair}"/>` : ""
    }${out ? '<path d="M117 132Q135 116 153 132" fill="none" stroke="#6b1f1a" stroke-width="5" stroke-linecap="round"/>' : '<path d="M112 118Q135 142 158 118Z" fill="#6b1f1a"/><path d="M115 119H155L151 125H119Z" fill="#fff"/>'
    }<path d="M74 74Q74 14 135 12 196 14 196 74Q135 56 74 74Z" fill="${cap}"/><path d="M156 15Q196 22 196 74 180 66 166 64 172 34 156 15Z" ${dark}/><path d="M70 72Q135 48 200 72L206 82Q135 60 64 82Z" fill="${trim}"/><circle cx="135" cy="38" r="9" fill="${trim}"/></g></svg>`;
  }

  function mode() { try { return root.localStorage.getItem(key) === "photos" ? "photos" : "cartoon"; } catch { return "cartoon"; } }
  function setMode(value) { try { root.localStorage.setItem(key, value === "photos" ? "photos" : "cartoon"); } catch { /* private browsing: applies until the page closes */ } }
  // The cartoon always sits underneath, so a missing or failed photo never leaves a gap.
  function picture(player, photo, options) {
    const image = mode() === "photos" && photo?.url ? `<img class="toon-photo" src="${escape(photo.url)}" alt="${escape(player.n)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : "";
    return `<span class="toon-frame">${cartoon(player, image ? { ...options, mood: "still" } : options)}${image}</span>`;
  }
  root.CricketAvatar = Object.freeze({ cartoon, picture, mode, setMode, kits });
})(typeof globalThis !== "undefined" ? globalThis : this);
