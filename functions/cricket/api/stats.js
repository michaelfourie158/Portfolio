// Totals for the private dashboard at /cricket/stats/. Counts only: no visit ids or raw rows leave.
import { prune } from './events.js'

const PAGE = 2000, MAX_PAGES = 40
const sa = ms => new Date(ms + 7200000).toISOString().slice(0, 10)
const GAMES = ['home', 't20', 'odi', 'tests', 'sa20']
const STEPS = ['open', 'draft_start', 'draft_complete', 'match_start', 'match_complete', 'season_complete']
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

// Compares digests, so the time taken says nothing about the key or its length.
async function same(a, b) {
  const [x, y] = await Promise.all([a, b].map(async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))))
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

const bump = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by)
const entry = (map, key, make) => map.get(key) || (map.set(key, make()), map.get(key))

function collector() {
  const visits = new Map(), daily = new Map(), funnel = new Map(), events = new Map()
  const modes = new Map(), lengths = new Map(), players = new Map(), tactics = new Map(), errors = new Map()
  const countries = new Map(), seasons = new Map(), toggles = new Map(), left = new Map(), used = new Map()
  const matches = { started: 0, finished: 0, left: 0, liveBalls: 0 }
  const player = key => entry(players, key, () => ({ player: key, picks: 0, matches: 0, wins: 0 }))
  function add(row) {
    let list
    try { list = JSON.parse(row.events) } catch { return }
    if (!Array.isArray(list)) return
    if (!visits.has(row.visit)) visits.set(row.visit, { device: row.device, returning: row.returning, installed: row.installed })
    entry(entry(daily, row.day, () => new Map()), row.game, () => new Set()).add(row.visit)
    for (const { n, p = {} } of list) {
      bump(events, n)
      if (STEPS.includes(n) && row.game !== 'home') entry(funnel, `${row.game}:${n}`, () => new Set()).add(row.visit)
      const game = entry(left, row.game, () => ({ started: 0, finished: 0, left: 0 }))
      if (n === 'match_start') {
        matches.started++; game.started++
        if (p.mode) bump(modes, p.mode)
        if (p.sound) bump(used, `sound:${p.sound}`)
        if (p.pictures) bump(used, `pictures:${p.pictures}`)
      } else if (n === 'match_complete') {
        matches.finished++; game.finished++; matches.liveBalls += p.live_balls || 0
        if (p.minutes !== undefined) entry(lengths, p.mode || 'unknown', () => []).push(p.minutes)
        for (const kind of ['over', 'moment', 'session', 'instant']) if (p[`skip_${kind}`]) bump(used, `skip:${kind}`)
        if (p.skip_over || p.skip_moment || p.skip_session || p.skip_instant) bump(used, 'skip:any')
        for (const speed of (p.speeds || '').split(',')) if (speed) bump(used, `speed:${speed}`)
        for (const who of p.xi || []) { const x = player(who); x.matches++; if (p.result === 'won') x.wins++ }
      } else if (n === 'match_left') { matches.left++; game.left++ }
      else if (n === 'pick' && p.player) player(p.player).picks++
      else if (n === 'tactic') {
        const x = entry(tactics, `${p.side}:${p.plan}`, () => ({ side: p.side, plan: p.plan, matches: 0, wins: 0 }))
        x.matches++; if (p.result === 'won') x.wins++
      } else if (n === 'country' && p.team) bump(countries, p.team)
      else if (n === 'season_complete' && p.result) bump(seasons, p.result)
      else if (n === 'sound') bump(toggles, `sound:${p.on}`)
      else if (n === 'pictures') bump(toggles, `pictures:${p.mode}`)
      else if (n === 'error') {
        const key = JSON.stringify([p.message || '', p.file || '', p.line || 0, row.game])
        bump(errors, key)
      }
    }
  }
  const counts = (field) => { const out = {}; for (const v of visits.values()) out[v[field]] = (out[v[field]] || 0) + 1; return out }
  const totals = () => ({ visits: visits.size, newVisits: counts('returning').new || 0, matchesStarted: matches.started, matchesFinished: matches.finished, drafts: events.get('draft_complete') || 0, errors: events.get('error') || 0 })
  const top = (map, limit = 50) => [...map].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([label, count]) => ({ label, count }))
  const median = list => { const s = list.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
  function result(days) {
    return {
      totals: totals(),
      daily: days.map(day => ({ day, ...Object.fromEntries(GAMES.map(g => [g, daily.get(day)?.get(g)?.size || 0])) })),
      funnel: Object.fromEntries(GAMES.slice(1).map(g => [g, STEPS.map(s => funnel.get(`${g}:${s}`)?.size || 0)])),
      modes: Object.fromEntries(modes),
      lengths: [...lengths].map(([mode, list]) => ({ mode, matches: list.length, median: median(list), buckets: [[0, 2], [2, 5], [5, 10], [10, 20], [20, Infinity]].map(([a, b]) => list.filter(x => x >= a && x < b).length) })),
      matches: { ...matches, byGame: Object.fromEntries(GAMES.slice(1).map(g => [g, left.get(g) || { started: 0, finished: 0, left: 0 }])) },
      used: Object.fromEntries(used),
      toggles: Object.fromEntries(toggles),
      players: [...players.values()].sort((a, b) => b.picks - a.picks || b.matches - a.matches).slice(0, 25),
      tactics: [...tactics.values()].sort((a, b) => b.matches - a.matches),
      countries: top(countries),
      seasons: top(seasons),
      events: top(events),
      returning: counts('returning'),
      device: counts('device'),
      installed: counts('installed')[1] || 0,
      errors: top(errors, 25).map(({ label, count }) => { const [message, file, line, game] = JSON.parse(label); return { message, file, line, game, count } })
    }
  }
  return { add, result, totals }
}

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return reply({}, 405)
  const key = env.STATS_KEY, db = env.SA20_DB
  if (typeof key !== 'string' || key.length < 16 || !db) return reply({ error: 'not_set_up' }, 503)
  const given = /^Bearer (.+)$/.exec(request.headers.get('Authorization') || '')?.[1] || ''
  if (!await same(given, key)) return reply({ error: 'wrong_key' }, 401)
  const asked = Number(new URL(request.url).searchParams.get('days'))
  const length = [7, 30, 90].includes(asked) ? asked : 30
  const now = Date.now()
  const span = (from, count) => Array.from({ length: count }, (_, i) => sa(now - (from - i) * 86400000))
  const days = span(length - 1, length), before = span(length * 2 - 1, length)
  const current = collector(), previous = collector()
  let truncated = false
  try {
    await prune(db, now)
    let day = before[0], id = 0
    for (let page = 0; ; page++) {
      if (page === MAX_PAGES) { truncated = true; break }
      const { results } = await db.prepare('SELECT id, day, visit, game, device, "returning", installed, events FROM cricket_events WHERE (day, id) > (?, ?) ORDER BY day, id LIMIT ?').bind(day, id, PAGE).all()
      for (const row of results) (row.day >= days[0] ? current : previous).add(row)
      if (results.length < PAGE) break
      ;({ day, id } = results.at(-1))
    }
  } catch (error) {
    if (!/no such table/i.test(String(error?.message))) return reply({ error: 'database' }, 500)
  }
  return reply({ days: length, from: days[0], to: days.at(-1), truncated, ...current.result(days), previous: previous.totals() })
}
