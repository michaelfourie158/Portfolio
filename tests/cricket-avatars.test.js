const test = require("node:test");
const assert = require("node:assert/strict");
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
require("../cricket/players.js");
require("../cricket/avatars.js");
const players = CricketPlayers.build("t20");

test("every player has a cartoon, with nothing missing in it", () => {
  for (const p of players)
    for (const mood of ["idle", "cheer", "out", "still"]) assert.doesNotMatch(CricketAvatar.cartoon(p, { mood }), /undefined|NaN|null/, `${p.n} ${mood}`);
});
test("every player in every format has a look of their own", () => {
  const source = require("node:fs").readFileSync("cricket/avatars.js", "utf8");
  for (const format of ["t20", "odi", "tests"]) for (const p of CricketPlayers.build(format)) assert.match(source, new RegExp(`${p.n} [1-5][kdbyrg][012][,"]`), p.n);
});
test("photos only show when chosen and available, over a cartoon", () => {
  const photo = { url: 'https://example.com/a.jpg?x="1"' };
  assert.doesNotMatch(CricketAvatar.picture(players[0], photo), /<img/);
  CricketAvatar.setMode("photos");
  assert.equal(CricketAvatar.mode(), "photos");
  const html = CricketAvatar.picture(players[0], photo);
  assert.match(html, /<svg[\s\S]*<img/);
  assert.match(html, /x=&quot;1&quot;/);
  assert.doesNotMatch(CricketAvatar.picture(players[0], null), /<img/);
});
