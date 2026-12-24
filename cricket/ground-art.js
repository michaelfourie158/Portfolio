/* Cartoon backdrops of well-known cricket grounds, plain canvas 2D.
   CricketGroundArt.paint(g, key, { w, horizon, mode, country }) draws sky and skyline from y=0 to just under
   horizon; the crowd bowl is painted over the bottom afterwards. Deterministic: no Math.random. */
(function (root) {
  "use strict";
  const SKY = { t20: ["#04120f", "#0c4a3a"], odi: ["#5bb4ee", "#cfeaf8"], tests: ["#e9dcb8", "#fbf5e3"] };
  const WHITE = "#ffffff", SHADE = "#b7c6cf", CONCRETE = "#c3bdb0", STEEL = "#6d7a82", BRICK = "#b4503a", DARKBRICK = "#8a3527";
  const LEAF = "#2f7d45", LEAF2 = "#236238", GRASS = "#5cab52", FAR = "#8db7b0", HILL = "#5d9a68", ROCK = "#77889a", SEA = "#2384b8";
  const DOTS = ["#ffd23f", "#e2503f", "#ffffff", "#1d5f7e", "#7fd0f0"];

  function prng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c) => `rgb(${c.map(Math.round).join(",")})`;

  // Scenes are written in daylight colours; night and Test days are worked out from them.
  function tone(mode) {
    const seen = new Map();
    return (hex) => {
      let out = seen.get(hex);
      if (out) return out;
      const c = rgb(hex), v = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
      if (mode === "t20") {
        const ramp = v < 0.6 ? mix(rgb("#021009"), rgb("#1b4638"), v / 0.6) : mix(rgb("#1b4638"), rgb("#b4d8c8"), (v - 0.6) / 0.4);
        out = css(mix(ramp, c, 0.12));
      } else if (mode === "tests") {
        const grey = v * 255;
        out = css(mix(mix(c, [grey, grey, grey], 0.18), rgb("#c6a265"), 0.22));
      } else out = hex;
      seen.set(hex, out);
      return out;
    };
  }

  /* ---------- A pen in landmark units: x from the centre, y upwards from the base line; 100 units is about the sky height. ---------- */
  function pen(g, w, horizon, mode, seed) {
    const small = horizon < 45;
    // On very low skylines the plinth sinks under the bowl and the silhouette widens.
    const u = small ? horizon / 80 : Math.min(horizon - Math.max(3, Math.min(20, horizon * 0.12)), w * 0.4) / 100, ux = small ? u * 2 : u;
    const base = small ? horizon + u * 12 : horizon - Math.max(3, Math.min(20, horizon * 0.12));
    const X = (x) => w / 2 + x * ux, Y = (y) => base - y * u;
    const col = tone(mode), rnd = prng(seed), night = mode === "t20";
    const L = -w / 2 / ux - 2, R = -L, F = -(horizon + 34 - base) / u, T = base / u;
    const k = { g, w, horizon, base, u, ux, X, Y, L, R, F, T, small, night, mode, rnd, col };

    const fill = (c, raw) => { g.fillStyle = raw ? c : col(c); g.fill(); };
    k.poly = (c, p, raw) => {
      g.beginPath(); g.moveTo(X(p[0]), Y(p[1]));
      for (let i = 2; i < p.length; i += 2) g.lineTo(X(p[i]), Y(p[i + 1]));
      g.closePath(); fill(c, raw);
    };
    k.box = (c, x, y, wd, h, raw) => k.poly(c, [x, y, x + wd, y, x + wd, y + h, x, y + h], raw);
    k.ell = (c, x, y, rx, ry, a0 = 0, a1 = Math.PI * 2, raw) => { g.beginPath(); g.ellipse(X(x), Y(y), Math.max(0.6, rx * ux), Math.max(0.6, ry * u), 0, a0, a1); fill(c, raw); };
    k.dome = (c, x, y, rx, ry) => k.ell(c, x, y, rx, ry, Math.PI, Math.PI * 2);
    k.line = (c, p, wd, raw) => {
      g.beginPath(); g.moveTo(X(p[0]), Y(p[1]));
      for (let i = 2; i < p.length; i += 2) g.lineTo(X(p[i]), Y(p[i + 1]));
      g.strokeStyle = raw ? c : col(c); g.lineWidth = Math.max(1.5, wd * u); g.lineJoin = "round"; g.stroke();
    };
    k.curve = (c, x0, y0, cx, cy, x1, y1, wd) => { g.beginPath(); g.moveTo(X(x0), Y(y0)); g.quadraticCurveTo(X(cx), Y(cy), X(x1), Y(y1)); g.strokeStyle = col(c); g.lineWidth = Math.max(1.5, wd * u); g.stroke(); };
    // A lit window at night, plain glass by day.
    k.window = (x, y, wd, h, day = "#33505e", share = 0.45) => {
      if (small) return;
      const on = night && rnd() < share;
      k.box(on ? "#ffd98a" : day, x, y, wd, h, on);
    };
    k.arch = (c, x, y, wd, h, raw) => {
      g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x), Y(y + h * 0.6));
      g.quadraticCurveTo(X(x), Y(y + h * 0.9), X(x + wd / 2), Y(y + h));
      g.quadraticCurveTo(X(x + wd), Y(y + h * 0.9), X(x + wd), Y(y + h * 0.6));
      g.lineTo(X(x + wd), Y(y)); g.closePath(); fill(c, raw);
    };

    /* ---------- Shared scenery ---------- */
    // Rolling ground across the whole width.
    k.ridge = (c, h, amp, step) => {
      const s = Math.max(step, 12);
      g.beginPath(); g.moveTo(X(L), Y(F)); g.lineTo(X(L), Y(h));
      let px = L, py = h;
      for (let x = L + s; px < R; x += s) {
        const y = h + (rnd() - 0.5) * 2 * amp;
        g.quadraticCurveTo(X(px), Y(py), X((px + x) / 2), Y((py + y) / 2));
        px = x; py = y;
      }
      g.lineTo(X(px), Y(py)); g.lineTo(X(px), Y(F)); g.closePath(); fill(c);
    };
    k.tree = (x, y, r, c = LEAF) => {
      k.box("#6b4a33", x - r * 0.14, F, r * 0.28, y - F + r * 0.6);
      k.ell(c, x, y + r * 0.95, r, r * 0.9);
      k.ell(c, x - r * 0.6, y + r * 0.55, r * 0.65, r * 0.6);
      k.ell(c, x + r * 0.62, y + r * 0.6, r * 0.62, r * 0.58);
    };
    k.trees = (x0, x1, y, r, gap, c = LEAF, c2 = LEAF2) => {
      for (let x = x0, i = 0; x <= x1; x += gap * (0.85 + rnd() * 0.3), i++) k.tree(x, y + (rnd() - 0.5) * r * 0.5, r * (0.8 + rnd() * 0.4), i % 2 ? c2 : c);
    };
    // Flat-crowned spreading tree (thorn, samaan).
    k.spread = (x, y, h, wd, c = LEAF) => {
      k.line("#6b4a33", [x, F, x, y + h * 0.5, x - wd * 0.3, y + h * 0.8], h * 0.09);
      k.line("#6b4a33", [x, y + h * 0.45, x + wd * 0.3, y + h * 0.8], h * 0.07);
      k.dome(c, x, y + h * 0.72, wd * 0.55, h * 0.34);
      k.ell(c, x - wd * 0.3, y + h * 0.73, wd * 0.28, h * 0.12);
      k.ell(c, x + wd * 0.28, y + h * 0.74, wd * 0.32, h * 0.13);
    };
    k.pine = (x, y, h, c = LEAF2) => {
      k.box("#6b4a33", x - h * 0.03, F, h * 0.06, y - F + h * 0.2);
      for (let i = 0; i < 3; i++) { const b = y + h * (0.12 + i * 0.24), half = h * (0.24 - i * 0.05); k.poly(c, [x - half, b, x + half, b, x, b + h * 0.42]); }
    };
    k.palm = (x, y, h, lean = 4) => {
      const tx = x + lean, ty = y + h;
      k.curve("#8a6844", x, F, x, y + h * 0.6, tx, ty, h * 0.075);
      for (const [dx, dy, ex, ey] of [[-12, 9, -22, -3], [12, 9, 22, -3], [-9, 1, -16, -12], [9, 1, 16, -12], [-3, 14, -9, 13], [4, 14, 12, 12]]) {
        const s = h / 55;
        g.beginPath(); g.moveTo(X(tx), Y(ty));
        g.quadraticCurveTo(X(tx + dx * s), Y(ty + (dy + 5) * s), X(tx + ex * s), Y(ty + ey * s));
        g.quadraticCurveTo(X(tx + dx * s * 0.8), Y(ty + (dy - 2) * s), X(tx), Y(ty - 3 * s));
        fill(dy > 5 ? LEAF : LEAF2);
      }
      k.ell("#6b4a33", tx, ty - h * 0.03, h * 0.045, h * 0.045);
    };
    k.people = (x0, x1, y0, y1, gap = 4.5) => {
      if (small) return;
      const n = Math.min(260, ((x1 - x0) * (y1 - y0)) / (gap * gap * 2));
      for (let i = 0; i < n; i++) k.ell(DOTS[(rnd() * DOTS.length) | 0], x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 1.1, 1.1);
    };
    k.umbrella = (x, y, c) => { k.line(STEEL, [x, y - 6, x, y + 2], 0.8); k.dome(c, x, y + 1, 5.5, 4.5); };
    // A plain stand: wall, bands of seats and a flat roof.
    k.stand = (x0, x1, h, o = {}) => {
      const wd = x1 - x0, wall = o.wall || CONCRETE, seat = o.seat || "#2d6a86";
      k.box(wall, x0, F, wd, h - F);
      k.box(seat, x0 + 1.5, h * 0.55, wd - 3, h * 0.29);
      k.box(seat, x0 + 1.5, h * 0.14, wd - 3, h * 0.29);
      k.people(x0 + 3, x1 - 3, h * 0.57, h * 0.82);
      k.people(x0 + 3, x1 - 3, h * 0.16, h * 0.41);
      if (o.roof) {
        if (!small) for (let x = x0 + 4; x < x1 - 2; x += 22) k.line(STEEL, [x, h, x, h + 7], 1.2);
        k.box(o.roof, x0 - 2, h + 6, wd + 4, 5);
      }
    };
    // Side stands repeating out to both edges from the landmark.
    k.wings = (from, draw, wd, gap = 3) => {
      for (let x = from, i = 0; x < R; x += wd + gap, i++) { draw(x, x + wd, i, 1); draw(-x - wd, -x, i, -1); }
    };
    k.pylon = (x, h, head = 14, tilt = 0) => {
      k.poly(STEEL, [x - 2.6, F, x + 2.6, F, x + 1, h, x - 1, h]);
      const hw = head / 2, hh = head * 0.56, d = tilt * head * 0.18;
      k.poly("#4d5a63", [x - hw, h - d, x + hw, h + d, x + hw, h + hh + d, x - hw, h + hh - d]);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        const lx = x - hw + (i + 0.5) * (head / 4);
        k.ell(night ? "#ffffff" : "#eef3f5", lx, h + hh * (0.28 + j * 0.44) + (d * (lx - x)) / hw, head * 0.085, head * 0.085, 0, 7, night);
      }
    };
    // Peaked fabric roof on a mast, lit half and shaded half.
    k.tent = (x, y, half, h, c = WHITE, c2 = SHADE) => {
      for (const [s, fc] of [[-1, c], [1, c2]]) {
        g.beginPath(); g.moveTo(X(x), Y(y + h)); g.quadraticCurveTo(X(x + s * half * 0.22), Y(y + h * 0.22), X(x + s * half), Y(y));
        g.quadraticCurveTo(X(x + s * half * 0.5), Y(y + h * 0.16), X(x), Y(y)); g.closePath(); fill(fc);
      }
      k.line(STEEL, [x, y + h - 2, x, y + h + 6], 1);
    };
    return k;
  }

  /* ---------- Grounds ---------- */
  const scenes = {
    newlands(k) {
      const { F } = k;
      const mountain = (c, p) => k.poly(c, p.map((v, i) => (i % 2 ? v : v * 1.2)));
      // Devil's Peak on the right of the flat top.
      mountain("#64778c", [30, F, 52, 48, 66, 62, 74, 82, 80, 75, 84, 68, 100, 46, 126, 22, 150, F]);
      mountain(ROCK, [-150, F, -112, 20, -88, 40, -76, 66, -68, 70, -52, 68, -30, 71, -8, 69, 14, 71, 34, 68, 42, 62, 56, 42, 78, 26, 96, F]);
      for (const [x, d] of [[-68, 17], [-55, 22], [-40, 15], [-25, 24], [-9, 17], [5, 23], [20, 16], [32, 20]]) mountain("#5d6d80", [x - 4, 69, x + 3, 69, x + 1, 69 - d, x - 2, 69 - d * 0.6]);
      k.line("#a9b8c4", [-90, 66, -82, 70, -62, 68, -36, 71, -10, 69, 17, 71, 41, 68, 49, 63], 1.8);
      k.ridge(HILL, 24, 6, 46);
      k.trees(k.L, k.R, 7, 9, 15);
      k.box(WHITE, -26, F, 40, 14 - F); k.poly("#a8432f", [-30, 14, 18, 14, 10, 23, -22, 23]);
      for (let x = -22; x < 10; x += 8) k.window(x, 4, 4, 6);
      k.trees(k.L, -40, -2, 9, 19, LEAF2, LEAF); k.trees(34, k.R, -2, 9, 19, LEAF2, LEAF);
    },
    centurion(k) {
      const { F, L, R } = k;
      k.trees(L, R, 26, 9, 13, LEAF2, "#2b6c40");
      k.pylon(-78, 66, 15); k.pylon(78, 66, 15);
      // Grass banks either side.
      for (const s of [-1, 1]) {
        k.poly(GRASS, [s * 36, F, s * 36, 8, s * 66, 33, s * 200, 36, s * 500, 36, s * 500, F]);
        k.poly("#4a9646", [s * 36, F, s * 36, 8, s * 66, 33, s * 70, 33, s * 45, F]);
      }
      k.people(54, R, 4, 32, 6); k.people(L, -54, 4, 32, 6);
      for (let x = 58, i = 0; x < R; x += 25, i++) {
        k.umbrella(x + k.rnd() * 6, 25 + (i % 2) * 7, ["#e2503f", "#ffd23f", WHITE, "#2b86ea"][i % 4]);
        k.umbrella(-x - k.rnd() * 6, 27 - (i % 2) * 7, ["#ffd23f", WHITE, "#2b86ea", "#e2503f"][i % 4]);
      }
      k.stand(-44, 44, 40, { wall: "#d8d2c4" });
      k.box("#d8d2c4", -44, 40, 88, 8);
      for (let x = -40; x < 38; x += 10) k.window(x, 42, 7, 4.5);
      k.poly("#8f3b2e", [-52, 52, 52, 52, 40, 64, -40, 64]); k.box(WHITE, -52, 49, 104, 4);
    },
    wanderers(k) {
      const { F } = k;
      k.pylon(-74, 79, 20); k.pylon(74, 79, 20); k.pylon(-28, 84, 16); k.pylon(28, 84, 16);
      const tier = (x0, x1, h0, h1) => {
        k.poly("#aaa294", [x0, F, x0, h0, x1, h1, x1, F]);
        for (const [a, b] of [[0.1, 0.34], [0.42, 0.66], [0.74, 0.92]]) k.poly("#2d6a86", [x0 + 1, h0 * a, x0 + 1, h0 * b, x1 - 1, h1 * b, x1 - 1, h1 * a]);
        for (let t = 0.2; t < 0.9; t += 0.25) { const x = x0 + (x1 - x0) * t; k.line(CONCRETE, [x, F, x, h0 + (h1 - h0) * t], 1.6); }
        k.people(x0 + 2, x1 - 2, 6, Math.min(h0, h1) * 0.9, 5);
        k.poly(WHITE, [x0, h0 + 2, x1, h1 + 2, x1, h1 + 7, x0, h0 + 7]);
      };
      tier(-30, 30, 42, 42);
      tier(-94, -33, 60, 46); tier(33, 94, 46, 60);
      k.wings(97, (a, b, i, s) => tier(a, b, s > 0 ? 58 - (i % 2) * 12 : 46 + (i % 2) * 8, s > 0 ? 46 + (i % 2) * 8 : 58 - (i % 2) * 12), 56);
      k.box("#e7e1d2", -18, 49, 36, 10);
      for (let x = -15; x < 14; x += 7.5) k.window(x, 51, 5, 6, "#33505e", 0.7);
    },
    wankhede(k) {
      const { F, L, R, rnd } = k;
      // Mumbai towers.
      for (let x = L, i = 0; x < R; x += 17 + rnd() * 12, i++) {
        const wd = 10 + rnd() * 8, h = (Math.abs(x) < 95 ? 56 : 42) + rnd() * 30, c = ["#8fa9bd", "#a9bccb", "#7d98ae"][i % 3];
        k.box(c, x, F, wd, h - F);
        if (i % 3 === 0) k.box(c, x + wd * 0.3, h, wd * 0.4, 6);
        for (let y = 36; y < h - 5; y += 7) for (let dx = 2; dx < wd - 3; dx += 4.5) k.window(x + dx, y, 2.4, 3.4, "#d5e3ec", 0.22);
      }
      k.stand(L, R, 31);
      // White fabric roofs cantilevered over the stands.
      const roof = (x) => {
        k.line(STEEL, [x, 27, x, 54, x + 22, 45], 1.6);
        k.line(STEEL, [x, 54, x - 13, 38], 1.4);
        k.poly(WHITE, [x - 15, 34, x - 10, 40, x + 8, 47, x + 26, 49, x + 30, 44, x + 16, 39, x - 4, 36]);
        k.poly(SHADE, [x - 15, 34, x - 4, 36, x + 16, 39, x + 30, 44, x + 26, 37, x + 8, 33]);
      };
      for (let x = -76; x < R + 20; x += 46) roof(x);
      for (let x = -122; x > L - 30; x -= 46) roof(x);
    },
    "eden-gardens"(k) {
      const { F, L, R } = k;
      // The High Court's Gothic tower, red with a slim spire.
      const brick = k.night ? "#e3a088" : BRICK, dark = k.night ? "#c08474" : "#6d3d38";
      k.box(brick, -34, F, 68, 49 - F); k.poly(dark, [-38, 49, 38, 49, 31, 57, -31, 57]);
      k.box(brick, -8, 40, 16, 36); k.box("#e8d2b0", -10, 74, 20, 3);
      for (const s of [-1, 1]) k.poly(dark, [s * 10, 77, s * 6, 77, s * 8, 88]);
      k.poly(dark, [-6.5, 76, 6.5, 76, 0, 98]);
      k.ell("#ffe9b8", 0, 67, 3.6, 3.6, 0, 7, k.night);
      // One huge curving tier all the way round, under one roof.
      const top = (x) => 39 + Math.min(1, (x * x) / 9000) * 11;
      const band = (c, lo, hi) => {
        const p = [];
        for (let i = 0; i <= 24; i++) { const x = L + ((R - L) * i) / 24; p.push(x, top(x) + hi); }
        for (let i = 24; i >= 0; i--) { const x = L + ((R - L) * i) / 24; p.push(x, lo === null ? F : top(x) + lo); }
        k.poly(c, p);
      };
      band(CONCRETE, null, -4);
      band("#2d6a86", -15, -6); band("#2d6a86", -29, -19);
      k.people(L, R, 12, 33, 5);
      for (let x = L + 8; x < R; x += 17) k.line(STEEL, [x, top(x) - 8, x, top(x) + 2], 1.3);
      band(WHITE, 0, 6); band(SHADE, -3, 0);
    },
    dharamsala(k) {
      const { F, L, R, rnd } = k;
      // The Dhauladhar range.
      const peaks = (c, base, h, gap, snow) => {
        for (let x = L - gap / 2; x < R + gap; x += gap * (0.75 + rnd() * 0.4)) {
          const t = h * (0.82 + rnd() * 0.3), wd = gap * 1.05;
          k.poly(c, [x - wd, F, x - wd * 0.8, base, x, t, x + wd * 0.8, base, x + wd, F]);
          if (snow) {
            const d = (t - base) * 0.46, s = (wd * 0.8 * d) / (t - base);
            k.poly("#f4f9ff", [x, t, x + s, t - d, x + s * 0.5, t - d * 0.7, x + s * 0.1, t - d * 1.15, x - s * 0.4, t - d * 0.7, x - s, t - d]);
            k.poly("#cddbea", [x, t, x + s, t - d, x + s * 0.5, t - d * 0.7, x + s * 0.25, t - d * 0.9]);
          }
        }
      };
      peaks("#6f86a3", 26, 82, 54, true);
      peaks("#4f7a68", 20, 40, 38);
      k.trees(L, R, 13, 6, 12, LEAF2, LEAF2);
      // The pavilion: red, yellow and blue roofs with upturned eaves.
      const roof = (x, y, half, h, c) => {
        k.poly(c, [x - half - 5, y + 3, x - half + 2, y, x + half - 2, y, x + half + 5, y + 3, x + half * 0.55, y + h, x - half * 0.55, y + h]);
        k.box("#ffd23f", x - half * 0.55, y + h - 1.5, half * 1.1, 2.5);
      };
      const house = (x, half, h, c) => {
        k.box("#f0e3c8", x - half, F, half * 2, h - F);
        for (let dx = -half + 3; dx < half - 4; dx += 7) k.window(x + dx, h - 11, 4, 8, "#7a3b2a");
        roof(x, h, half + 3, 11, c);
      };
      house(-42, 17, 23, "#2f66c4"); house(42, 17, 23, "#2f66c4");
      house(0, 24, 30, "#cc3a2b");
      k.box("#f0e3c8", -10, 41, 20, 8); k.window(-6, 42, 4, 5); k.window(2, 42, 4, 5);
      roof(0, 49, 15, 9, "#e8a81e");
      k.line("#8a6414", [0, 58, 0, 65], 1.5);
      for (let x = 72; x < R + 10; x += 17) { k.pine(x, 0, 30 + rnd() * 10); k.pine(-x, 0, 30 + rnd() * 10); }
    },
    chennai(k) {
      const { F, L, R } = k;
      k.trees(L, R, 30, 8, 15);
      k.stand(L, R, 34, { wall: "#cfc8b8" });
      const cone = (x) => {
        k.line(STEEL, [x - 17, 33, x - 17, 43], 1.5); k.line(STEEL, [x + 17, 33, x + 17, 43], 1.5);
        k.tent(x, 42, 20, 37);
      };
      cone(0);
      for (let x = 40; x < R + 20; x += 40) { cone(x); cone(-x); }
    },
    mcg(k) {
      const { F, L, R } = k;
      // Six light towers with tilted heads.
      for (const [x, h, t] of [[-90, 70, 1], [90, 70, -1], [-60, 80, 0.7], [60, 80, -0.7], [-23, 85, 0.3], [23, 85, -0.3]]) k.pylon(x, h, 18, t);
      const drum = (x, rx, h) => {
        k.box("#c9c5ba", x - rx, F, rx * 2, h - F - 8);
        k.ell("#c9c5ba", x, h - 8, rx, 10);
        k.ell(WHITE, x, h - 5, rx + 2, 10, Math.PI, Math.PI * 2);
        k.ell("#46606e", x, h - 8, rx - 4, 6.5);
        for (const [a, b] of [[0.55, 0.68], [0.34, 0.47], [0.13, 0.26]]) k.box("#2d6a86", x - rx + 2, h * a, rx * 2 - 4, h * (b - a));
        k.people(x - rx + 3, x + rx - 3, h * 0.14, h * 0.66, 5);
        for (let dx = -rx + 9; dx < rx - 4; dx += 14) k.line("#e8e4da", [x + dx, F, x + dx, h - 16], 1.5);
      };
      k.wings(84, (a, b) => drum((a + b) / 2, (b - a) / 2, 47), 70, -6);
      drum(0, 90, 62);
    },
    scg(k) {
      const { F, L, R } = k, green = "#1f7a55", cream = "#f2e6c6";
      k.wings(92, (a, b, i) => { k.stand(a, b, 30 + (i % 2) * 5, { roof: WHITE }); }, 52, 6);
      k.trees(L, -100, 36, 7, 30);
      const house = (x0, x1, h) => {
        const wd = x1 - x0;
        k.box(cream, x0, F, wd, h - F);
        // Two verandahs with iron lace arches.
        for (const y of [h * 0.14, h * 0.58]) {
          k.box("#5b4a3c", x0 + 2, y, wd - 4, h * 0.32);
          if (!k.small) for (let x = x0 + 2; x < x1 - 7; x += 8) {
            k.curve(WHITE, x, y + h * 0.18, x + 4, y + h * 0.4, x + 8, y + h * 0.18, 1.4);
            k.line(WHITE, [x, y, x, y + h * 0.3], 1.2);
          }
          k.box(WHITE, x0 + 1, y - 1, wd - 2, 3);
          if (k.night) for (let x = x0 + 5; x < x1 - 8; x += 16) k.box("#ffd98a", x, y + 3, 4, 4, true);
        }
        k.poly(green, [x0 - 4, h, x1 + 4, h, x1 - 6, h + 13, x0 + 6, h + 13]);
        k.box(WHITE, x0 - 4, h - 1, wd + 8, 2.5);
      };
      house(-88, -48, 32); house(52, 90, 28);
      house(-44, 46, 40);
      k.poly(green, [-21, 46, 23, 46, 1, 64]); k.line(cream, [-19, 47, 1, 63, 21, 47], 2);
      // Clock turret.
      k.box(cream, -9, 56, 20, 18); k.ell(WHITE, 1, 65, 6.5, 6.5); k.ell("#22343d", 1, 65, 6.5, 6.5, 0, 0.001);
      k.line("#22343d", [1, 69.5, 1, 65, 4.5, 65], 1.4);
      k.box(WHITE, -12, 73, 26, 3); k.dome(green, 1, 76, 11, 12); k.line(green, [1, 87, 1, 96], 1.6);
    },
    adelaide(k) {
      const { F, L, R } = k;
      // St Peter's Cathedral.
      const stone = k.night ? "#e0cdaa" : "#b59a78", slate = k.night ? "#98a4ae" : "#57606c";
      k.box(stone, -40, F, 40, 42 - F); k.poly(slate, [-42, 42, 2, 42, -6, 54, -34, 54]);
      for (const x of [-47, -15]) {
        k.box(stone, x, F, 14, 52 - F);
        k.poly(slate, [x - 1, 52, x + 15, 52, x + 7, 93]);
        k.line(slate, [x + 7, 90, x + 7, 98], 1.2);
        k.window(x + 4, 38, 6, 10, "#4a3d35", 0.9);
      }
      k.ell(k.night ? "#ffd98a" : "#4a3d35", -23, 35, 5, 5, 0, 7, k.night);
      // White roof shells of the western stands.
      const shell = (x, wd, h) => {
        k.box(CONCRETE, x + 3, F, wd - 6, h - 8 - F);
        k.box("#2d6a86", x + 4, 8, wd - 8, h - 20);
        k.poly(WHITE, [x - 2, h - 9, x + wd * 0.25, h + 4, x + wd * 0.55, h + 6, x + wd + 2, h - 6, x + wd * 0.55, h - 3, x + wd * 0.25, h - 4]);
        k.line(SHADE, [x - 2, h - 9, x + wd * 0.25, h - 4, x + wd * 0.55, h - 3, x + wd + 2, h - 6], 2);
      };
      for (let x = -90; x > L - 36; x -= 38) shell(x, 36, 38);
      for (let x = 82; x < R; x += 38) shell(x, 36, 38);
      // Park trees break up the long run of stands on wide screens.
      for (let x = 170; x < R + 20; x += 118) { k.tree(x, 6, 17, LEAF2); k.tree(-x, 6, 16, LEAF); }
      k.tree(-62, 12, 17, LEAF2); k.tree(6, 14, 13, LEAF);
      // The old scoreboard on the grass hill.
      k.dome(GRASS, 44, -8, 58, 30);
      k.box("#e9dfc2", 22, 17, 44, 32); k.poly("#8c3b2d", [19, 49, 69, 49, 57, 58, 31, 58]);
      k.box("#8c3b2d", 40, 56, 8, 7); k.poly("#8c3b2d", [38, 63, 50, 63, 44, 70]);
      for (let y = 21; y < 45; y += 8) { k.box("#1e3b33", 25, y, 16, 5.5); k.box("#1e3b33", 47, y, 16, 5.5); }
      k.people(2, 86, 1, 14, 5);
      k.tree(86, 9, 17, LEAF); k.tree(-90, 3, 13, LEAF);
    },
    lords(k) {
      const { F, L, R } = k;
      k.trees(L, R, 24, 9, 17);
      k.wings(96, (a, b) => { k.stand(a, b, 29, { roof: WHITE }); }, 48, 5);
      // The Victorian pavilion.
      const roofc = "#57504e", trim = "#f0dfc0";
      k.box(BRICK, -84, F, 80, 40 - F);
      k.poly(roofc, [-84, 40, -4, 40, -12, 50, -76, 50]);
      k.box(BRICK, -55, 40, 22, 13); k.poly(trim, [-58, 53, -30, 53, -44, 63]); k.poly(BRICK, [-53, 54, -35, 54, -44, 60]);
      for (const x of [-92, -16]) {
        k.box(BRICK, x, F, 18, 57 - F);
        k.box(trim, x - 1.5, 56, 21, 3.5);
        k.poly(roofc, [x - 1, 59.5, x + 19, 59.5, x + 12, 74, x + 6, 74]);
        k.line(roofc, [x + 9, 74, x + 9, 81], 1.4);
        for (const y of [8, 24, 42]) { k.window(x + 3, y, 4, 9, trim, 0.6); k.window(x + 11, y, 4, 9, trim, 0.6); }
      }
      k.box(trim, -84, 19, 80, 3); k.box(trim, -84, 38, 80, 3);
      for (let x = -70; x < -20; x += 9) { k.arch("#4c3b3c", x, 23, 6, 13); k.arch("#4c3b3c", x, 3, 6, 13); }
      // The Media Centre pod on its two legs.
      k.box(SHADE, 33, F, 9, 36 - F); k.box(SHADE, 66, F, 9, 36 - F);
      k.ell(WHITE, 54, 45, 42, 18);
      k.ell("#2a5570", 54, 46, 35, 10.5);
      if (k.night) k.ell("#ffd98a", 54, 46, 31, 7.5, 0, 7, true);
      if (!k.small) for (let x = 30; x < 84; x += 12) k.line(WHITE, [x, 37, x, 55], 1);
    },
    oval(k) {
      const { F, L, R, rnd } = k, iron = k.night ? "#e0a896" : "#7d3f36";
      // Brick terraces of Kennington.
      for (let x = L; x < R; x += 17) { const h = 22 + rnd() * 9; k.box("#b98a6a", x, F, 16, h - F); k.poly("#66565a", [x - 1, h, x + 17, h, x + 8, h + 9]); k.window(x + 5, h - 9, 5, 6); }
      // The gas holder frame.
      const H = 92, half = 50;
      for (let y = 36; y <= H; y += 18.6) k.curve(iron, -half, y, 0, y + 9, half, y, 2.2);
      for (let y = 36; y <= H; y += 18.6) k.curve(iron, -half, y, 0, y - 9, half, y, 1.2);
      const posts = [-50, -40, -19, 8, 33, 48];
      for (let i = 0; i < posts.length; i++) {
        const x = i === 5 ? 50 : posts[i];
        k.line(iron, [x, F, x, H + 3], 2.6);
        if (i < 5 && !k.small) { const x1 = i === 4 ? 50 : posts[i + 1]; for (let y = 36; y < H - 2; y += 18.6) { k.line(iron, [x, y, x1, y + 18.6], 1); k.line(iron, [x1, y, x, y + 18.6], 1); } }
      }
      k.wings(72, (a, b) => { k.stand(a, b, 29, { wall: "#d5cfc0" }); }, 54, 4);
      // The curved white stand roof.
      k.stand(-76, 70, 27, { wall: "#d5cfc0" });
      for (let x = -62; x < 66; x += 20) k.line(STEEL, [x, 27, x, 34], 1.3);
      k.g.beginPath(); k.g.moveTo(k.X(-84), k.Y(31)); k.g.quadraticCurveTo(k.X(-3), k.Y(63), k.X(78), k.Y(31)); k.g.quadraticCurveTo(k.X(-3), k.Y(41), k.X(-84), k.Y(31)); k.g.fillStyle = k.col(WHITE); k.g.fill();
      k.curve(SHADE, -84, 31, -3, 41, 78, 31, 2.4);
    },
    "basin-reserve"(k) {
      const { F, L, R, rnd } = k;
      k.ridge("#5f9c6a", 62, 12, 60);
      const house = (x, y) => {
        const c = ["#f4f1e8", "#f1d9a2", "#bcd6e6", "#e8b6a0"][(rnd() * 4) | 0];
        k.box(c, x, y, 10, 7); k.poly(["#b0432f", "#48596a", "#8f3b2e"][(rnd() * 3) | 0], [x - 1.5, y + 7, x + 11.5, y + 7, x + 5, y + 13]);
        k.window(x + 3, y + 2, 4, 3.5, "#40535f", 0.55);
      };
      for (let x = L + 4; x < R; x += 17) { house(x + rnd() * 6, 34 + rnd() * 6); if (rnd() < 0.7) house(x + 5 + rnd() * 6, 47 + rnd() * 5); }
      k.trees(L, R, 26, 6, 26, LEAF2, LEAF);
      k.ridge(LEAF2, 25, 4, 25);
      // Grass bank with a white picket fence along the top and the bottom.
      k.ridge("#6dbb58", 20, 1.5, 70);
      k.people(L, R, -2, 15, 8);
      k.box(WHITE, L, 24, R - L, 2.4);
      for (let x = L; x < R; x += 6) k.poly(WHITE, [x, 18, x + 3.2, 18, x + 3.2, 28, x + 1.6, 30.5, x, 28]);
    },
    "hagley-oval"(k) {
      const { F, L, R, rnd } = k;
      // Tall ring of park trees.
      for (let x = L, i = 0; x < R + 8; x += 13 + rnd() * 5, i++) {
        const h = 46 + rnd() * 26, c = [LEAF, LEAF2, "#3d8a4c"][i % 3];
        k.box("#6b4a33", x - 1.5, F, 3, 20 - F); k.ell(c, x, h * 0.55, 9 + rnd() * 3, h * 0.45);
      }
      k.box(GRASS, L, F, R - L, 11 - F);
      k.box("#e8e6dc", -68, F, 136, 24 - F);
      for (let x = -63; x < 62; x += 12) k.window(x, 6, 8, 13, "#3d5866", 0.6);
      k.box(WHITE, -72, 22, 144, 4);
      for (const [x, half, h] of [[-48, 27, 29], [48, 27, 29], [0, 31, 39]]) k.tent(x, 26, half, h);
      for (let x = 92; x < R + 10; x += 52) { k.tent(x, 8, 13, 17); k.tent(-x, 8, 13, 17); }
    },
    gaddafi(k) {
      const { F, L, R } = k;
      k.pylon(-76, 73, 16); k.pylon(76, 73, 16);
      const arches = (x0, x1, h) => {
        k.box(BRICK, x0, F, x1 - x0, h - F);
        const n = Math.max(1, Math.round((x1 - x0) / 18)), s = (x1 - x0) / n;
        for (let i = 0; i < n; i++) {
          const x = x0 + i * s + 2;
          k.arch("#e9c9a0", x - 1, 4, s - 2, h - 10);
          k.arch(k.night && k.rnd() < 0.55 ? "#e0a95a" : "#54231d", x + 1, 4, s - 6, h - 14, k.night && k.rnd() < 0.55);
        }
        k.box("#e9c9a0", x0, h - 3, x1 - x0, 3);
        if (!k.small) for (let x = x0; x < x1 - 3; x += 7) k.box(BRICK, x, h, 4, 4);
      };
      k.wings(34, (a, b) => arches(a, b, 37), 72, 0);
      arches(-34, 34, 37);
      // Central gateway with its great arch.
      k.box(BRICK, -23, 37, 46, 24); k.arch("#e9c9a0", -16, 23, 32, 34); k.arch("#54231d", -12, 23, 24, 29);
      k.box("#e9c9a0", -26, 60, 52, 4);
      for (const x of [-29, 23]) { k.box(DARKBRICK, x, 37, 6, 31); k.dome("#e9c9a0", x + 3, 68, 5, 8); }
    },
    karachi(k) {
      const { F, L, R } = k;
      k.pylon(-72, 68, 16); k.pylon(72, 68, 16);
      const dip = (x) => Math.min(1, (x * x) / 16000);
      // Round concrete bowl.
      const p = [L, F];
      for (let i = 0; i <= 24; i++) { const x = L + ((R - L) * i) / 24; p.push(x, 34 - dip(x) * 7); }
      p.push(R, F); k.poly("#c9bfa8", p);
      k.box("#8f8672", L, 17, R - L, 4);
      k.people(L, R, 3, 26, 5);
      for (let x = L + 5; x < R; x += 14) k.line("#e6ddc6", [x, F, x + (x < 0 ? -3 : 3), 27], 1.8);
      const canopy = (x) => {
        const y = 38 - dip(x) * 7;
        k.line(STEEL, [x, y - 10, x, y + 24], 1.5); k.line(STEEL, [x - 13, y + 5, x, y + 24, x + 13, y + 5], 1);
        k.g.beginPath(); k.g.moveTo(k.X(x - 16), k.Y(y)); k.g.quadraticCurveTo(k.X(x - 8), k.Y(y + 22), k.X(x), k.Y(y + 19)); k.g.quadraticCurveTo(k.X(x + 8), k.Y(y + 22), k.X(x + 16), k.Y(y)); k.g.quadraticCurveTo(k.X(x), k.Y(y + 10), k.X(x - 16), k.Y(y)); k.g.fillStyle = k.col(WHITE); k.g.fill();
        k.curve(SHADE, x - 16, y, x, y + 10, x + 16, y, 2.4);
      };
      canopy(0);
      for (let x = 34; x < R + 16; x += 34) { canopy(x); canopy(-x); }
    },
    galle(k) {
      const { F, L, R, rnd } = k;
      k.box(SEA, L, F, R - L, 34 - F);
      for (let x = L; x < R; x += 17) k.line("#a9dcef", [x + rnd() * 9, 16 + rnd() * 15, x + 9 + rnd() * 9, 16 + rnd() * 15], 1);
      // Fort ramparts with a round bastion, and the clock tower above them.
      const stone = "#a5967a", dark = "#877962";
      const wall = [-112, F, -100, 34, -56, 37, -46, 46, 36, 46, 44, 36, 92, 33, 106, F];
      k.poly(stone, wall); k.line("#cdbf9f", wall.slice(2, -2), 2.6);
      k.dome(stone, 46, 0, 26, 36); k.box(stone, 20, F, 52, -F); k.curve("#cdbf9f", 21, 16, 46, 48, 71, 16, 2);
      for (let y = 6; y < 36; y += 9) for (let x = -96 + (y % 2) * 7; x < 86; x += 17) k.box(dark, x + rnd() * 4, y, 9, 2.4);
      for (let x = -94; x < 90; x += 13) if (x < -58 || x > 40) k.box(stone, x, x < -58 ? 33 + (x + 100) * 0.07 : x < 46 ? 45 : 36 - (x - 44) * 0.06, 7, 5);
      k.ridge("#5cab52", 3, 2, 60);
      k.box(WHITE, -24, 44, 22, 41); k.box(SHADE, -7, 44, 5, 41);
      k.box(WHITE, -27, 66, 28, 3); k.box(WHITE, -27, 84, 28, 3.5);
      k.ell("#22343d", -14, 76, 6.5, 6.5); k.ell(k.night ? "#ffd98a" : "#fffbe8", -14, 76, 5, 5, 0, 7, k.night);
      k.line("#22343d", [-14, 79.5, -14, 76, -11.5, 76], 1.2);
      k.arch("#4c4a48", -18, 50, 8, 12);
      k.poly("#a8432f", [-27, 87.5, 1, 87.5, -13, 97]);
      k.palm(-118, 0, 46, -5); k.palm(100, 0, 40, 6);
      for (let x = 158; x < R + 20; x += 74) { k.palm(x, 0, 38, 5); k.palm(-x - 12, 0, 40, -5); }
    },
    pallekele(k) {
      const { F, L, R } = k;
      k.ridge("#7fae9a", 66, 16, 62); k.ridge("#4f8f5e", 48, 12, 48); k.ridge(LEAF, 30, 7, 30);
      k.pylon(-78, 57, 13); k.pylon(78, 57, 13);
      k.ridge("#74bd55", 21, 3, 58);
      k.people(L, R, 0, 17, 6);
      // One roofed stand.
      k.stand(-48, 48, 36, { wall: "#e6e0d0", seat: "#2a5fc0" });
      for (let x = -44; x <= 44; x += 22) k.line(STEEL, [x, 36, x, 46], 1.6);
      k.poly("#c9432f", [-58, 44, 58, 44, 46, 57, -46, 57]); k.box(WHITE, -58, 42, 116, 3.5);
    },
    kensington(k) {
      const { F, L, R } = k;
      k.box(SEA, L, F, R - L, 27 - F);
      k.wings(84, (a, b) => { k.stand(a, b, 22, { wall: "#e4ded0" }); }, 40, 16);
      k.stand(-70, 70, 34, { wall: WHITE, seat: "#1d5f9e" });
      for (const x of [-60, -30, 0, 30, 60]) k.line(STEEL, [x, 34, x + 6, 53], 1.8);
      // One long sweeping roof.
      const g = k.g;
      g.beginPath(); g.moveTo(k.X(-84), k.Y(40)); g.bezierCurveTo(k.X(-45), k.Y(74), k.X(10), k.Y(44), k.X(84), k.Y(66));
      g.lineTo(k.X(80), k.Y(57)); g.bezierCurveTo(k.X(10), k.Y(37), k.X(-45), k.Y(63), k.X(-84), k.Y(40)); g.fillStyle = k.col(WHITE); g.fill();
      g.beginPath(); g.moveTo(k.X(-84), k.Y(40)); g.bezierCurveTo(k.X(-45), k.Y(63), k.X(10), k.Y(37), k.X(80), k.Y(57)); g.strokeStyle = k.col("#2b86ea"); g.lineWidth = Math.max(1.8, 3 * k.u); g.stroke();
      k.palm(-96, 2, 62, -6); k.palm(92, 2, 46, 6); k.palm(-78, 0, 24, 3);
      for (let x = 134; x < R + 20; x += 66) { k.palm(x, 2, 48, 5); k.palm(-x - 8, 2, 44, -5); }
    },
    "queens-park"(k) {
      const { F, L, R } = k;
      // The Northern Range.
      k.ridge("#6da295", 72, 15, 62); k.ridge("#478458", 49, 11, 44); k.ridge(LEAF, 24, 4, 24);
      k.box(WHITE, -30, F, 60, 22 - F);
      for (let x = -26; x < 24; x += 10) k.window(x, 7, 6, 10, "#3d5866", 0.6);
      k.poly("#c2402f", [-36, 22, 36, 22, 24, 34, -24, 34]); k.poly("#c2402f", [-9, 33, 9, 33, 0, 42]);
      k.spread(-66, 3, 50, 68, LEAF2); k.spread(68, 1, 46, 62, "#1f5a34");
      for (let x = 146; x < R + 30; x += 82) { k.spread(x, 2, 40, 54, LEAF2); k.spread(-x, 2, 44, 58, "#1f5a34"); }
    },
  };

  /* ---------- Countries: a general stand and one regional touch ---------- */
  function general(k, o) {
    k.wings(56, (a, b, i) => { if (i % 2 === 0) k.stand(a, b, 24, { seat: o && o.seat }); }, 44, 8);
    k.stand(-52, 52, 33, { roof: (o && o.roof) || WHITE, seat: o && o.seat });
  }
  const countries = {
    "South Africa"(k) {
      k.ridge(FAR, 34, 8, 60);
      k.poly("#a98a63", [-140, 0, -108, 30, -96, 44, -54, 46, -34, 30, -4, 0]);
      // Stacked granite blocks on the crown.
      k.poly("#bd9d74", [-96, 44, -93, 56, -82, 58, -80, 50, -74, 52, -72, 65, -60, 66, -55, 55, -54, 46]);
      k.poly("#8f7352", [-80, 50, -78, 44, -71, 44, -74, 52]); k.poly("#8f7352", [-60, 66, -55, 55, -54, 46, -62, 46, -63, 58]);
      k.line("#8f7352", [-93, 50, -84, 51], 1.6); k.line("#8f7352", [-72, 58, -64, 58], 1.6);
      general(k);
      k.spread(-82, 4, 40, 46, LEAF2); k.spread(78, 3, 48, 54, LEAF2);
      for (let x = 150; x < k.R + 20; x += 96) { k.spread(x, 2, 34, 40); k.spread(-x, 2, 30, 36); }
    },
    India(k) {
      for (let x = k.L; x < k.R; x += 15 + k.rnd() * 10) {
        const wd = 12 + k.rnd() * 9, h = 36 + k.rnd() * 30;
        k.box(["#d9b391", "#c6d0cf", "#e4cf9e", "#b9a3a0"][(k.rnd() * 4) | 0], x, k.F, wd, h - k.F);
        for (let y = 36; y < h - 5; y += 8) for (let dx = 2; dx < wd - 3; dx += 5) k.window(x + dx, y, 2.6, 3.6, "#5a6d78", 0.25);
      }
      general(k);
      for (let x = -48, i = 0; x <= 48; x += 24, i++) {
        k.line(STEEL, [x, 44, x, 60], 1.2); k.poly(["#ff9a3c", WHITE, "#2f9e58", "#2b86ea"][i % 4], [x, 60, x + 13, 57, x, 53]);
      }
    },
    Australia(k) {
      k.ridge(FAR, 30, 6, 60);
      general(k, { roof: "#1f7a55" });
      // Gum trees: pale trunks and loose clumps.
      const gum = (x, h) => {
        k.line("#e6dccb", [x, k.F, x, h * 0.6, x - h * 0.14, h * 0.82], h * 0.055);
        k.line("#e6dccb", [x, h * 0.5, x + h * 0.17, h * 0.74], h * 0.035);
        for (const [dx, dy, r] of [[-0.16, 0.88, 0.17], [0.2, 0.78, 0.15], [0.03, 1, 0.14], [-0.28, 0.7, 0.11]]) k.ell("#4f7d5a", x + dx * h, dy * h, r * h, r * h * 0.66);
      };
      gum(-80, 66); gum(76, 58);
      for (let x = 132; x < k.R + 20; x += 66) { gum(x, 46 + k.rnd() * 16); gum(-x, 46 + k.rnd() * 16); }
    },
    England(k) {
      k.trees(k.L, k.R, 44, 9, 30);
      for (let x = k.L; x < k.R; x += 24) {
        k.box("#b96a4f", x, k.F, 24, 43 - k.F); k.poly("#5b5d68", [x, 43, x + 24, 43, x + 24, 49, x, 49]);
        k.poly("#b96a4f", [x + 4, 43, x + 20, 43, x + 12, 56]); k.line("#e8d8bc", [x + 3, 43, x + 12, 56, x + 21, 43], 1.2);
        k.box("#8a4636", x + 1, 46, 5, 11); k.window(x + 9, 39, 6, 7, "#40535f", 0.5);
      }
      general(k);
      k.tree(-78, 8, 15, LEAF); k.tree(78, 8, 16, LEAF2);
    },
    "New Zealand"(k) {
      k.ridge("#8fb5ae", 66, 16, 58); k.ridge("#4f8a5c", 44, 11, 46);
      for (let x = k.L; x < k.R; x += 14 + k.rnd() * 9) k.pine(x, 16, 26 + k.rnd() * 14);
      general(k, { roof: "#c9432f" });
    },
    Pakistan(k) {
      k.ridge("#c9ab84", 58, 15, 56); k.ridge("#b18d62", 40, 9, 40);
      k.trees(k.L, k.R, 18, 6, 34);
      k.pylon(-74, 62, 14); k.pylon(74, 62, 14);
      general(k, { roof: "#1c7a4d" });
    },
    "Sri Lanka"(k) {
      k.ridge("#7fae9a", 60, 15, 56); k.ridge(HILL, 40, 9, 40);
      general(k, { roof: "#c9432f" });
      k.palm(-84, 2, 58, -7); k.palm(-66, 0, 42, 4); k.palm(80, 2, 52, 7);
      for (let x = 132; x < k.R + 20; x += 62) { k.palm(x, 2, 40 + k.rnd() * 14, 5); k.palm(-x, 2, 40 + k.rnd() * 14, -5); }
    },
    "West Indies"(k) {
      k.box(SEA, k.L, k.F, k.R - k.L, 48 - k.F);
      for (let x = k.L; x < k.R; x += 17) k.line("#a9dcef", [x, 41 + k.rnd() * 4, x + 9, 41 + k.rnd() * 4], 1);
      general(k, { roof: "#ffcf33" });
      k.palm(-78, 2, 68, -9); k.palm(78, 2, 58, 9); k.palm(62, 0, 40, -3);
      for (let x = 132; x < k.R + 20; x += 68) { k.palm(x, 2, 42 + k.rnd() * 18, 6); k.palm(-x, 2, 42 + k.rnd() * 18, -6); }
    },
  };

  /* ---------- Sky ---------- */
  // Where the daytime sun sits (share of the width), clear of each landmark.
  const SUN = { wanderers: 0.33, newlands: 0.2, "eden-gardens": 0.27, mcg: 0.37, scg: 0.24, adelaide: 0.73, lords: 0.63, galle: 0.72, dharamsala: 0.3, oval: 0.18 };
  function sky(k, key) {
    const { g, w, horizon, mode, base, night } = k, rnd = prng(911);
    const f = g.createLinearGradient(0, 0, 0, horizon + 30), c = SKY[mode];
    f.addColorStop(0, c[0]); f.addColorStop(1, c[1]); g.fillStyle = f; g.fillRect(0, 0, w, horizon + 30);
    if (night) {
      g.fillStyle = "rgba(234,255,244,.55)";
      for (let i = Math.min(60, (w * horizon) / 2600); i > 0; i--) g.fillRect(rnd() * w, rnd() * base * 0.6, 1.5, 1.5);
      return;
    }
    const cloud = (x, y, r) => {
      g.fillStyle = mode === "odi" ? "rgba(255,255,255,.75)" : "rgba(255,255,255,.65)"; g.beginPath();
      g.moveTo(x - r * 2.2, y); g.arc(x - r, y, r * 0.75, Math.PI, 0); g.arc(x + r * 0.2, y - r * 0.2, r, Math.PI * 1.1, Math.PI * 1.95); g.arc(x + r * 1.3, y, r * 0.7, Math.PI * 1.4, 0); g.lineTo(x + r * 2.3, y); g.closePath(); g.fill();
    };
    const r = Math.max(3, Math.min(12, base * 0.11));
    for (let x = w * 0.08, i = 0; x < w; x += Math.max(230, w * 0.3), i++) cloud(x + rnd() * 50, base * (0.3 + (i % 2) * 0.12), r * (0.8 + rnd() * 0.4));
    if (mode !== "odi") return;
    g.fillStyle = "#fff3b0"; g.beginPath(); g.arc(w * (SUN[key] || 0.3), Math.max(r + 2, base * 0.2), r, 0, 7); g.fill();
  }

  function paint(g, key, o = {}) {
    const w = o.w, horizon = o.horizon, mode = SKY[o.mode] ? o.mode : "t20";
    if (!(w > 0) || !(horizon > 0)) return;
    const own = Object.prototype.hasOwnProperty, scene = own.call(scenes, key) ? scenes[key] : null;
    const land = own.call(countries, key) ? key : o.country;
    const k = pen(g, w, horizon, mode, hash(String(key || land)));
    g.save();
    g.beginPath(); g.rect(0, 0, w, horizon + 30); g.clip();
    sky(k, key);
    (scene || (own.call(countries, land) ? countries[land] : general))(k);
    g.restore();
  }

  const api = { paint, keys: Object.keys(scenes) };
  root.CricketGroundArt = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
