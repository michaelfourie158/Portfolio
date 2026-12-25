/* SA20 match rules 5: what happens on each ball, from real records. The browser and the leaderboard server must run exactly the same file:
   cricket/sa20/match5-core.js and functions/_shared/sa20-match5-core.js. Numbers come from tests/tools/cricket-ratings/sa20_*.py. */
;(function (root) {
  'use strict'
  const RULES = 5
  // Daily challenges before this date keep the rules they were played by.
  const DAILY_FROM = '2026-12-28'
  // Real SA20 balls since 2023, by powerplay, middle and last five overs: chance of a wide and of a no-ball.
  const WIDE = [0.0298, 0.0263, 0.0495], NO_BALL = [0.0039, 0.004, 0.0082]
  // Runs that came with a wide (1 to 5) and off the bat with a no-ball (0 to 6).
  const WIDE_RUNS = [0.919, 0.038, 0.008, 0.001, 0.035], NO_BALL_RUNS = [0.286, 0.368, 0.113, 0.016, 0.104, 0.035, 0.078]
  // How wickets fall against spin and pace at each stage. "behind" is a catch by the keeper.
  const KINDS = ['behind', 'caught', 'caught and bowled', 'bowled', 'lbw', 'stumped', 'run out']
  const HOW = {
    spin: [[0.042, 0.458, 0.046, 0.253, 0.116, 0.046, 0.038], [0.06, 0.475, 0.045, 0.218, 0.108, 0.056, 0.037], [0.05, 0.492, 0.03, 0.198, 0.065, 0.098, 0.067]],
    pace: [[0.155, 0.554, 0.015, 0.177, 0.064, 0.0, 0.034], [0.127, 0.581, 0.031, 0.165, 0.049, 0.0, 0.047], [0.098, 0.581, 0.024, 0.166, 0.035, 0.0, 0.095]],
  }
  // Of balls that brought 1, 2, 3 and 4 runs: the share that were byes, and leg byes.
  const BYES = { spin: [[0.0029, 0.0211], [0.0049, 0.0115], [0.0135, 0.024], [0.0133, 0.0057]], pace: [[0.0064, 0.0448], [0.0028, 0.0115], [0.0026, 0.014], [0.0052, 0.0125]] }
  // Each ground, from every T20 in the records there: scoring speed and chance of a wicket against spin, then pace. Logarithms: 0.1 is about 10% more.
  // In the order of the franchises. The first is the made-up Cape Oval, which is average.
  const GROUNDS = [[0, 0, 0, 0], [-0.021, -0.012, -0.014, -0.013], [0.06, 0.014, 0.065, 0.013], [0.091, -0.023, 0.073, -0.019], [-0.044, -0.066, -0.02, -0.068], [-0.026, 0.079, -0.016, 0.079], [-0.057, -0.039, -0.032, -0.038]]
  // Batters settling in: [balls faced, scoring speed, chance of getting out], joined by straight lines.
  const SETTLE = [[1, -0.318, -0.306], [4, -0.074, -0.06], [7.5, 0.041, 0.043], [12, 0.083, 0.048], [17, 0.08, 0.038], [24.5, 0.081, 0.079], [37, 0.13, 0.182], [52, 0.11, 0.189]]
  // Right- and left-handers against each kind of bowling.
  const HANDS = {r: {R: [0.002, 0.005], L: [-0.005, -0.012]}, l: {R: [0.007, -0.012], L: [-0.017, 0.028]}, off: {R: [0.028, 0.0], L: [-0.047, -0.0]}, leg: {R: [-0.009, -0.012], L: [0.023, 0.03]}, orth: {R: [-0.035, -0.0], L: [0.118, 0.0]}, wrist: {R: [0.024, -0.04], L: [-0.051, 0.085]}}
  // Each player who differs from the average: batting hand, scoring speed against spin and pace, chance of getting out to spin and pace
  // (thousandths), and catches in the field (100 is average).
  const PEOPLE = new Map('0:R,0,0,0,0,81 1:R,-35,15,0,0,78 2:R,-14,6,-5,2,100 3:R,-28,6,-4,1,67 4:R,-3,2,-1,1,162 5:L,15,-8,6,-3,56 6:L,0,0,0,0,70 7:R,-32,15,5,-2,94 8:L,-2,1,9,-4,56 9:R,0,0,0,0,82 10:R,-47,25,1,0,109 11:R,0,0,0,0,71 12:R,-5,4,6,-4,154 13:R,52,-43,-1,1,125 14:R,0,0,0,0,120 15:R,-5,4,0,0,64 16:R,-5,4,-4,3,100 17:L,0,0,0,0,81 18:L,0,0,0,0,85 19:L,1,-1,-3,3,88 20:R,-2,1,1,0,79 21:R,26,-17,-1,1,111 22:L,22,-16,-2,2,99 23:R,28,-22,4,-3,118 24:R,0,0,0,0,97 25:R,8,-8,-2,2,100 26:R,-43,16,-3,1,161 27:R,-25,6,3,-1,106 28:R,8,-6,4,-3,113 29:R,21,-18,1,0,100 30:R,0,0,0,0,72 31:R,45,-43,-10,9,128 32:L,4,-2,-11,7,94 33:R,-12,6,-4,2,100 34:R,-35,23,1,-1,111 35:R,-8,3,2,-1,217 36:R,30,-22,-17,12,118 37:R,0,0,0,0,80 38:R,-39,29,-6,5,100 39:L,0,0,0,0,100 40:R,0,0,0,0,73 41:R,0,0,0,0,61 42:R,-17,13,2,-1,83 43:L,2,-1,-2,1,184 44:R,-64,33,1,0,118 45:L,19,-13,8,-5,152 46:L,42,-27,1,0,118 47:R,0,0,0,0,99 48:L,-51,28,5,-3,77 49:L,62,-39,-9,6,100 50:R,51,-42,-21,17,159 51:R,0,0,0,0,96 52:L,-16,16,-2,2,121 53:R,16,-9,1,0,100 54:R,-17,11,10,-7,100 55:R,-31,17,-1,1,123 56:L,0,0,0,0,132 57:L,-21,20,1,-1,108 58:R,-13,9,10,-6,52 59:R,-7,4,-1,0,126 60:L,-11,8,11,-8,137 61:L,0,0,0,0,81 62:R,4,-3,-2,1,136 63:R,-3,2,4,-2,124 64:R,-74,51,-5,4,171 65:R,-29,13,-2,1,68 66:L,34,-18,0,0,102 67:L,40,-29,4,-3,86 68:R,5,-3,-2,1,67 69:R,0,0,0,0,69 70:R,-11,5,0,0,100 71:R,-3,1,4,-1,51 72:R,70,-55,-8,6,100 73:R,0,0,0,0,76 74:R,5,-2,-1,0,61 75:R,0,0,0,0,83 76:R,-2,2,1,-1,95 77:R,4,-4,4,-4,150 78:R,-10,4,-2,1,123 79:R,30,-16,-4,2,165 80:R,0,0,0,0,96 81:R,-110,66,15,-9,120 82:R,0,0,0,0,94 83:R,-44,28,9,-6,147 84:R,34,-16,16,-7,152 85:R,-2,2,0,0,98 86:L,3,-2,0,0,129 87:R,-23,16,2,-1,143 88:R,-10,2,-1,0,80 89:R,0,0,0,0,63 90:R,-7,3,1,-1,63 91:R,27,-21,2,-1,100 92:R,-58,39,-11,7,100 93:L,6,-7,-1,1,111 94:R,-17,11,2,-1,100 95:R,0,0,0,0,92 96:R,0,0,0,0,83 97:L,-7,2,1,0,89 98:R,-28,20,-19,14,139 99:R,-6,2,-6,2,87 101:R,8,-6,-2,2,118 102:R,0,0,0,0,137 103:R,-38,19,-6,3,91 104:R,48,-26,15,-8,163 105:R,15,-12,-15,12,100 106:L,0,0,0,0,93 107:L,-57,40,6,-4,90 108:L,0,0,0,0,75 109:R,-46,23,5,-3,100 110:L,-2,2,-3,3,158 111:R,-39,23,-13,8,127 112:L,37,-17,-1,0,100 113:R,-47,32,-10,7,117 114:R,-70,47,2,-1,127 115:L,0,0,0,0,61 116:R,0,0,0,0,49 117:R,0,0,0,0,116 118:R,-4,2,3,-1,56 119:L,0,0,0,0,70 120:R,24,-17,-1,1,150 121:R,25,-17,10,-7,76 122:L,-15,17,2,-3,134 123:R,0,0,0,0,68 124:R,0,0,0,0,73 125:R,0,0,0,0,112 126:R,-4,4,-1,1,111 127:R,0,0,0,0,105 128:L,-117,78,-23,16,100 130:R,40,-20,14,-7,100 131:R,0,0,0,0,54 132:R,5,-3,3,-1,137 133:R,8,-11,0,0,77 134:L,22,-15,9,-6,94 135:R,26,-14,-1,1,50 136:L,0,0,0,0,91 137:R,0,0,0,0,73 138:L,0,0,0,0,92 139:L,0,0,0,0,89 140:L,0,0,0,0,100 141:L,3,-2,0,0,100 142:R,-9,6,-4,2,66 143:R,0,0,0,0,82 144:R,0,0,0,0,84 145:R,0,0,0,0,41 146:L,0,0,0,0,56 147:R,-3,1,9,-4,97 148:R,0,0,0,0,102 149:R,0,0,0,0,81 150:R,-1,1,4,-2,140 151:R,48,-25,5,-3,83 152:R,-18,10,-12,7,100 153:R,0,0,0,0,58 154:L,-45,27,17,-10,100 155:R,-7,4,-3,2,100 156:L,0,0,0,0,65 157:R,5,-1,-9,2,103 158:R,-58,40,-4,3,98 159:R,0,0,0,0,71 160:R,23,-17,-6,5,136 161:R,0,0,0,0,68 162:L,-64,47,-13,10,129 164:R,8,-4,-6,3,119 165:R,-67,32,10,-5,70 167:R,0,0,0,0,90 168:R,-61,48,8,-6,158 169:L,0,0,0,0,100 170:L,-8,5,-12,7,100 171:R,0,0,0,0,75 172:L,7,-5,4,-3,123 173:R,-5,3,7,-5,145 174:L,0,0,0,0,124 175:L,-6,4,-1,0,95 176:L,9,-6,-2,1,110 177:R,33,-34,-8,8,100 178:R,0,0,0,0,124 179:L,-39,28,1,0,96 180:R,-18,12,-2,2,89 181:R,-21,20,-1,1,83 182:R,-48,36,1,-1,126 183:R,6,-3,-3,1,153 184:R,0,0,0,0,61 185:R,0,0,0,0,101 186:L,57,-29,14,-7,57 187:R,0,0,0,0,39 188:R,22,-13,-2,1,121 189:L,0,0,0,0,109 190:R,31,-18,8,-5,91 191:R,0,0,0,0,80 192:R,0,0,0,0,107 193:R,-4,3,-3,2,168 194:R,21,-18,6,-5,170 195:L,14,-15,0,0,100 196:L,8,-5,-1,1,113 197:L,39,-24,7,-4,83 198:R,47,-16,2,-1,97 199:R,0,0,0,0,88 200:R,27,-18,-3,2,100 201:R,0,0,0,0,44 202:R,0,0,0,0,101 203:R,0,0,0,0,42 204:R,66,-54,0,0,133 205:L,15,-9,-3,2,80 206:R,0,0,0,0,130 207:R,-8,7,-3,2,152 208:L,-29,23,0,0,84 209:R,-43,28,0,0,141 210:R,-36,19,0,0,141 211:L,0,0,0,0,45 212:R,-30,15,0,0,138 214:R,18,-8,-5,2,100 215:R,-1,1,1,-1,100 216:R,0,0,0,0,52 217:R,-33,14,10,-4,157 218:L,0,0,0,0,100 219:R,0,0,0,0,86 220:L,-29,21,2,-2,178 221:R,0,0,0,0,120 222:L,22,-20,4,-4,88 224:L,0,0,0,0,100 225:L,-13,20,1,-1,116 227:L,0,0,0,0,100 228:R,-32,18,7,-4,156 229:L,38,-29,4,-3,160 230:R,-33,22,2,-1,120 231:R,1,-1,5,-4,118'.split(' ').map((x) => { const [id, rest] = x.split(':'), v = rest.split(','); return [Number(id), { hand: v[0], vs: v.slice(1, 5).map((n) => n / 1000), catches: v[5] / 100 }] }))
  const AVERAGE = { hand: 'R', vs: [0, 0, 0, 0], catches: 1 }
  // Fitted so that the seven sides together give the real SA20 share of each kind of ball, by stage (sa20_fit.js).
  const FIT = root.SA20M5_FIT || { risk: [0.956, 0.94, 1.051], six: [0.942, 0.955, 0.837], four: [1.168, 0.899, 0.87], three: [0.982, 0.729, 1.311], two: [0.898, 0.869, 1.015], single: [0.917, 1.123, 1.169], home: 0.018 }
  const FIELD_FIRST = 0.56

  const cap = (v, l, h) => Math.max(l, Math.min(h, v))
  const about = (p) => PEOPLE.get(p.id) || AVERAGE
  const isSpin = (p) => /spin|break|orthodox/i.test(p.style || '')
  const kindOf = (p) => { const s = (p.style || '').toLowerCase(); return /^left.*(orthodox|break)|slow left/.test(s) ? 'orth' : /^left.*wrist/.test(s) ? 'wrist' : /leg|wrist/.test(s) ? 'leg' : isSpin(p) ? 'off' : /^left/.test(s) ? 'l' : 'r' }
  const draw = (shares, R) => { let v = R() * shares.reduce((a, b) => a + b, 0); const i = shares.findIndex((x) => (v -= x) < 0); return i < 0 ? 0 : i }
  function settling(faced) {
    const i = SETTLE.findIndex((k) => k[0] >= faced)
    if (i < 1) { const k = i ? SETTLE[SETTLE.length - 1] : SETTLE[0]; return [k[1], k[2]] }
    const a = SETTLE[i - 1], b = SETTLE[i], w = (faced - a[0]) / (b[0] - a[0])
    return [a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w]
  }
  function matchup(p, bow) {
    const me = about(p), hand = HANDS[kindOf(bow)][me.hand], k = isSpin(bow) ? 0 : 1
    return [hand[0] + me.vs[k], hand[1] + me.vs[k + 2]]
  }
  const INTENT = { attack: [1.15, 1.08, 0.92, 1, 1.16], rotate: [0.82, 0.95, 1.1, 1.04, 0.9] }
  const PLAN = { contain: [0.88, 0.94, 1.05, 1.03, 0.92], hunt: [1.05, 1.02, 0.93, 1, 1.14] }

  function odds({ p, bow, phase, ground, pitch, home, target, runs, wickets, balls, max, faced, free, superOver, intent, plan }) {
    const slow = isSpin(bow)
    let edge = ((p.bat || 50) - 70) * 0.007 - ((bow.bwl || 55) - 70) * 0.006 + pitch + (home ? FIT.home : 0) + cap((p.phase[phase][0] + bow.phase[phase][1]) * 0.24, -0.075, 0.075)
    edge += (slow ? pitch * 0.21 : -pitch * 0.12) + cap(((p.power || 55) - 70) * 0.0012, -0.035, 0.035) * (phase === 2 ? 1 : 0)
    edge += cap((70 - (bow.eco || 65)) * 0.0013, -0.025, 0.025)
    if (!superOver) {
      const batTrust = Math.min(1, p.games / 30), bowlTrust = Math.min(1, bow.games / 30)
      edge += cap((1 - batTrust) * (65 - (p.bat ?? 50)) * 0.003 + (1 - bowlTrust) * ((bow.bwl ?? 55) - 65) * 0.003, -0.035, 0.035)
      edge += [-0.024, -0.020, 0.074][phase]
      if (target) edge -= 0.019
    }
    const pressure = target ? cap(((target - runs) / (max - balls + 1) - 1.38) * 0.14, -0.06, 0.23) : 0
    const attack = pressure + (phase === 2 && wickets < 5 ? 0.025 : 0) + (superOver ? 0.18 : 0) - (wickets >= 5 && phase < 2 ? 0.06 : 0)
    const boost = edge + attack + (free ? 0.49 : 0), match = matchup(p, bow), set = settling(faced), here = GROUNDS[ground], k = slow ? 0 : 2
    const run = match[0] + set[0] + here[k], faster = Math.exp(1.25 * run), i = INTENT[intent] || [1, 1, 1, 1, 1], b = PLAN[plan] || [1, 1, 1, 1, 1]
    let risk = cap((target ? 0.005 : 0.0026) + [0.044, 0.046, 0.078][phase] + attack * 0.114 - edge * 0.043 + ((bow.bwl || 55) - 70) * 0.00036, 0.018, 0.145)
    risk = cap(risk * Math.exp(match[1] + set[1] + here[k + 1]) * FIT.risk[phase] * i[4] * b[4], 0.01, 0.25)
    let six = cap([0.051, 0.052, 0.098][phase] + boost * 0.175 + ((p.power || 50) - 70) * 0.0011, 0.012, 0.29) * faster * FIT.six[phase] * i[0] * b[0]
    let four = cap([0.142, 0.099, 0.134][phase] + boost * 0.127, 0.04, 0.24) * faster * FIT.four[phase] * i[1] * b[1]
    let single = [0.336, 0.426, 0.36][phase] * Math.exp(0.55 * run) * FIT.single[phase] * i[2] * b[2]
    let two = [0.055, 0.08, 0.1][phase] * FIT.two[phase] * i[3] * b[3], three = 0.004 * FIT.three[phase]
    const scale = Math.min(1, 0.96 / (six + four + two + three + single))
    return { risk, six: six * scale, four: four * scale, two: two * scale, three: three * scale, single: single * scale }
  }

  // One ball. R gives numbers in [0, 1); opp is the fielding side.
  function ball(c, R) {
    const extra = R()
    if (extra < WIDE[c.phase]) return { kind: 'Wd', runs: 1 + draw(WIDE_RUNS, R), bat: 0 }
    if (extra < WIDE[c.phase] + NO_BALL[c.phase]) { const bat = draw(NO_BALL_RUNS, R); return { kind: 'Nb', runs: 1 + bat, bat } }
    const o = odds(c), arm = isSpin(c.bow) ? 'spin' : 'pace'
    if (root.SA20M5_COUNT) root.SA20M5_COUNT(c, o)
    if (R() < o.risk * (c.free ? 0.08 : 1)) {
      const keeper = c.opp.find((q) => q.role === 'WK') || null
      let how = c.free ? 'run out' : KINDS[draw(HOW[arm][c.phase], R)], fielder = null
      if (!keeper && (how === 'behind' || how === 'stumped')) how = 'caught'
      if (how === 'behind' || how === 'stumped') fielder = keeper
      else if (how === 'caught and bowled') fielder = c.bow
      else if (how === 'caught') { const list = c.opp.filter((q) => q !== keeper && q.id !== c.bow.id); fielder = list[draw(list.map((q) => about(q).catches), R)] }
      const by = c.bow.n, out = how === 'behind' || how === 'caught' ? 'c ' + fielder.n + ' b ' + by : how === 'caught and bowled' ? 'c & b ' + by : how === 'stumped' ? 'st ' + fielder.n + ' b ' + by : how === 'lbw' ? 'lbw b ' + by : how === 'bowled' ? 'b ' + by : 'run out'
      return { kind: 'W', runs: 0, how, out }
    }
    const v = R(), a = o.six, b = a + o.four, d = b + o.two, e = d + o.three
    const runs = v < a ? 6 : v < b ? 4 : v < d ? 2 : v < e ? 3 : v < e + o.single ? 1 : 0
    if (!runs || runs === 6) return { kind: 'run', runs, bye: '' }
    const [bye, leg] = BYES[arm][runs - 1], x = R()
    return { kind: 'run', runs, bye: x < bye ? 'b' : x < bye + leg ? 'lb' : '' }
  }
  // Runs the batters actually ran, to know who faces next. A wide for five is four to the rope.
  const ran = (hit) => hit.kind === 'Wd' ? (hit.runs === 5 ? 0 : hit.runs - 1) : hit.kind === 'Nb' ? hit.bat : hit.runs
  // What the records say about a ground, in a few words.
  function describe(ground) {
    const g = GROUNDS[ground] || GROUNDS[0], speed = (g[0] + g[2]) / 2, out = (g[1] + g[3]) / 2
    return speed > 0.03 ? 'Fast scoring' : speed < -0.03 ? 'Slow scoring' : out > 0.05 ? 'Bowler-friendly' : 'Balanced'
  }
  root.SA20M5 = Object.freeze({ RULES, DAILY_FROM, FIELD_FIRST, GROUNDS, ball, odds, ran, describe, matchup, about, isSpin, rulesFor: (date) => (date >= DAILY_FROM ? RULES : 4) })
})(globalThis)
