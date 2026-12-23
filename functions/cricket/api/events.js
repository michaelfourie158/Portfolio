// Takes batches of anonymous game events. One database row per batch.
// Never reads, stores or logs the visitor's IP address, country or user agent.
const MAX_BYTES = 16384, MAX_EVENTS = 60, MAX_VISIT = 100, MAX_DAY = 10000, KEEP_DAYS = 180
const sa = ms => new Date(ms + 7200000).toISOString().slice(0, 10)

const en = (...list) => v => list.includes(v) ? v : undefined
const int = (min, max) => v => Number.isInteger(v) && v >= min && v <= max ? v : undefined
const text = (max, pattern = /^[\p{L}\p{M}\p{N} .'’()-]+$/u) => v => typeof v === 'string' && v.length > 0 && v.length <= max && pattern.test(v) ? v : undefined
const bool = v => typeof v === 'boolean' ? v : undefined
const name = text(40)
const names = v => Array.isArray(v) && v.length <= 11 && v.every(x => name(x) !== undefined) ? v : undefined

const play = en('practice', 'daily', 'friend')
const format = en('t20', 'odi', 'tests', 'sa20')
const stage = en('group', 'semi', 'final', 'test', 'playoff', 'season')
const result = en('won', 'lost', 'tied', 'drawn')
const mode = en('live', 'moments', 'instant')
const n = int(0, 5000)
const played = { mode, format, stage, play, minutes: int(0, 6000), live_balls: n }

export const EVENTS = {
  open: { from: en('direct', 'portfolio', 'search', 'social', 'other') },
  continue: { to: en('t20', 'odi', 'tests', 'sa20') },
  country: { team: text(30) },
  draft_start: { play },
  pick: { player: name, tier: text(16), pick: int(1, 11), slot: int(1, 11), play },
  reroll: { hold: bool, left: int(0, 20), play },
  draft_complete: { play },
  captain: { player: name, play },
  season_start: { captain: name, play },
  tab: { tab: text(20) },
  match_start: { mode, format, stage, play, sound: en('on', 'off'), pictures: en('cartoon', 'photos') },
  tactic: { side: en('bat', 'bowl'), plan: text(16), count: int(1, 5000), result, format, play },
  match_complete: { ...played, result, skip_over: n, skip_moment: n, skip_session: n, skip_instant: n, speeds: text(8, /^[124](,[124])*$/), xi: names },
  match_left: played,
  season_complete: { result: en('champion', 'runner_up', 'semi', 'group', 'series_won', 'series_lost', 'series_drawn', 'other'), format, play },
  title: { format, play },
  restart: { from: en('draft', 'season', 'match', 'over') },
  sound: { on: en('on', 'off') },
  pictures: { mode: en('cartoon', 'photos') },
  menu: {},
  share: { kind: text(16), play },
  leaderboard_published: { play },
  skip_match_click: { kind: text(16), play },
  error: { message: text(120, /^[^\u0000-\u001f]+$/), file: text(40, /^[\w.-]+$/), line: int(0, 100000) }
}

// Returns the clean batch, or null when the envelope itself is wrong.
export function clean(v) {
  if (!v || v.v !== 1 || !/^[0-9a-f]{32}$/.test(v.visit) || !Number.isInteger(v.seq) || v.seq < 1) return null
  if (!Array.isArray(v.events) || !v.events.length || v.events.length > MAX_EVENTS) return null
  const game = en('home', 't20', 'odi', 'tests', 'sa20')(v.game)
  const device = en('phone', 'tablet', 'desktop')(v.device)
  const returning = en('new', 'same-day', 'this-week', 'this-month', 'later')(v.returning)
  if (!game || !device || !returning || typeof v.installed !== 'boolean') return null
  const events = []
  for (const e of v.events) {
    if (!e || typeof e.n !== 'string' || !Object.hasOwn(EVENTS, e.n)) continue
    const p = {}
    for (const [key, check] of Object.entries(EVENTS[e.n])) {
      const value = e.p && Object.hasOwn(e.p, key) ? check(e.p[key]) : undefined
      if (value !== undefined) p[key] = value
    }
    events.push({ n: e.n, p })
  }
  return { visit: v.visit, seq: v.seq, game, device, returning, installed: v.installed ? 1 : 0, events }
}

export async function createTable(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS cricket_events (id INTEGER PRIMARY KEY, day TEXT NOT NULL, hour TEXT NOT NULL, visit TEXT NOT NULL, seq INTEGER NOT NULL, game TEXT NOT NULL, device TEXT NOT NULL, "returning" TEXT NOT NULL, installed INTEGER NOT NULL, events TEXT NOT NULL, UNIQUE (visit, seq))').run()
  await db.prepare('CREATE INDEX IF NOT EXISTS cricket_events_day ON cricket_events (day)').run()
}
export const prune = (db, now = Date.now()) => db.prepare('DELETE FROM cricket_events WHERE day < ?').bind(sa(now - KEEP_DAYS * 86400000)).run()

async function store(db, b, now) {
  const day = sa(now)
  // Ids only ever grow, so today's rows can be counted from two index lookups instead of a scan.
  const first = await db.prepare('SELECT id FROM cricket_events WHERE day = ? ORDER BY day, id LIMIT 1').bind(day).first()
  if (first) {
    const last = await db.prepare('SELECT max(id) AS id FROM cricket_events').first()
    if (last.id - first.id + 1 >= MAX_DAY) return
  } else await prune(db, now)
  await db.prepare('INSERT OR IGNORE INTO cricket_events (day, hour, visit, seq, game, device, "returning", installed, events) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(day, new Date(now).toISOString().slice(0, 13) + ':00Z', b.visit, b.seq, b.game, b.device, b.returning, b.installed, JSON.stringify(b.events)).run()
}

async function read(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > MAX_BYTES) return null
  const reader = request.body.getReader(), parts = []
  let size = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_BYTES) { await reader.cancel(); return null }
    parts.push(value)
  }
  return new Blob(parts).text()
}

const reply = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return reply(405)
  if (request.headers.get('Origin') !== new URL(request.url).origin || !request.headers.get('Content-Type')?.startsWith('application/json')) return reply(403)
  const body = await read(request)
  if (body === null) return reply(413)
  let value
  try { value = JSON.parse(body) } catch { return reply(400) }
  const batch = clean(value)
  if (!batch) return reply(400)
  const db = env.SA20_DB
  // Over the per-visit cap, or nothing to keep: accept and drop.
  if (!db || batch.seq > MAX_VISIT || !batch.events.length) return reply(204)
  const now = Date.now()
  try {
    try { await store(db, batch, now) } catch (error) {
      if (!/no such table/i.test(String(error?.message))) throw error
      await createTable(db)
      await store(db, batch, now)
    }
  } catch { /* counting is never worth an error */ }
  return reply(204)
}
