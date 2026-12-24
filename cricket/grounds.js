/* Real grounds for T20, ODI and Tests: where each match is played and how the ground plays.
 * Browser global `CricketGrounds`; `module.exports` for node. The rows are generated from ball-by-ball records by
 * tests/tools/cricket-ratings (grounds.py, grounds_fit.py, grounds_export.py). Do not edit them by hand. */
(function (root) {
  "use strict";
  // key, name, city, country, 1 = hosts the final, then T20, ODI and Tests (0 = too few matches to judge):
  // [speed v spin, out v spin, speed v pace, out v pace (logarithms in thousandths, 0 = normal), % of captains who bat first,
  //  average first innings since 2015 (0 = under five), matches measured]
  const ROWS = [
    ["newlands","Newlands","Cape Town","South Africa",0,[-21,-12,-14,-13,48,164,79],[-20,-11,-20,17,46,293,24],[-11,-53,25,32,59,329,26]],
    ["centurion","SuperSport Park","Centurion","South Africa",0,[91,-23,73,-19,23,175,91],[48,-14,48,6,32,295,38],[70,-75,66,133,54,328,18]],
    ["wanderers","The Wanderers","Johannesburg","South Africa",1,[60,14,65,13,28,176,105],[63,12,63,9,28,274,33],[110,25,36,129,85,313,20]],
    ["kingsmead","Kingsmead","Durban","South Africa",0,[-26,79,-16,79,56,161,108],[-11,20,-11,8,51,288,24],[17,75,19,69,61,289,15]],
    ["st-georges","St George's Park","Gqeberha","South Africa",0,[-57,-39,-32,-38,50,152,95],[-37,-17,-37,-8,46,226,24],[-12,-2,11,4,71,339,11]],
    ["bloemfontein","Mangaung Oval","Bloemfontein","South Africa",0,[-66,-62,-65,-62,44,155,23],[37,-3,37,-8,48,305,10],0],
    ["paarl","Boland Park","Paarl","South Africa",0,[-44,-66,-20,-68,47,158,49],[-52,-8,-52,-6,57,282,7],0],
    ["wankhede","Wankhede Stadium","Mumbai","India",0,[39,-5,47,-5,22,181,142],[38,-3,38,19,53,331,13],[40,232,41,-76,72,0,7]],
    ["eden-gardens","Eden Gardens","Kolkata","India",0,[29,-22,45,-30,29,180,118],[-22,12,-22,10,56,277,11],[-28,57,-1,8,74,0,9]],
    ["dharamsala","HPCA Stadium","Dharamsala","India",0,[28,-2,29,-2,22,194,24],[15,3,15,2,29,0,6],0],
    ["chennai","Chepauk","Chennai","India",0,[-33,12,-15,10,50,165,102],[-33,18,-33,16,67,265,14],[13,24,-12,-141,75,0,7]],
    ["bengaluru","Chinnaswamy Stadium","Bengaluru","India",0,[60,19,53,19,11,181,112],[96,-6,96,4,43,285,12],[-2,103,-11,10,72,0,9]],
    ["ahmedabad","Narendra Modi Stadium","Ahmedabad","India",1,[75,32,28,34,24,185,56],[-23,-4,-23,1,30,260,9],[-46,35,-2,-77,75,0,4]],
    ["delhi","Arun Jaitley Stadium","Delhi","India",0,[44,-34,46,-38,36,179,109],[-38,35,-38,0,48,0,12],[-41,31,-23,-124,78,0,8]],
    ["hyderabad","Rajiv Gandhi Stadium","Hyderabad","India",0,[38,-39,8,-37,39,178,93],[31,-10,31,-6,64,0,8],[-54,15,-36,-44,77,0,5]],
    ["mohali","PCA Stadium","Mohali","India",0,[45,-43,26,-42,28,171,67],[19,-14,19,2,42,0,15],[-56,59,-14,-27,77,0,9]],
    ["nagpur","VCA Stadium","Nagpur","India",0,0,[29,-2,29,2,48,0,8],[-79,69,-77,-41,78,0,7]],
    ["mcg","Melbourne Cricket Ground","Melbourne","Australia",1,[-63,-51,-59,-49,28,158,95],[-25,-27,-25,-8,52,259,35],[-2,-58,-42,2,56,340,22]],
    ["scg","Sydney Cricket Ground","Sydney","Australia",0,[-21,-4,9,-2,35,162,88],[42,0,42,2,70,304,47],[77,-107,34,-87,80,414,23]],
    ["adelaide","Adelaide Oval","Adelaide","Australia",0,[16,-50,34,-46,48,171,90],[-30,-47,-30,0,54,268,32],[-2,-127,-15,-39,80,341,22]],
    ["gabba","The Gabba","Brisbane","Australia",0,[-1,-25,32,-20,36,170,78],[-1,-22,-1,6,72,0,26],[39,-78,31,-22,79,312,22]],
    ["perth","Perth Stadium","Perth","Australia",0,[3,11,-36,13,37,161,54],0,[-12,-53,-13,8,79,361,7]],
    ["hobart","Bellerive Oval","Hobart","Australia",0,[10,16,-16,20,39,168,78],[-4,-10,-4,-9,39,0,14],[7,2,-9,40,59,0,8]],
    ["lords","Lord's","London","England",1,[-69,6,-57,4,40,173,56],[-50,29,-50,7,46,282,38],[10,24,9,53,46,294,39]],
    ["oval","The Oval","London","England",0,[-19,-24,-24,-25,27,170,107],[23,9,23,-24,29,286,42],[63,75,71,16,50,316,24]],
    ["edgbaston","Edgbaston","Birmingham","England",0,[-15,68,-8,70,39,169,136],[-19,-11,-19,7,50,299,29],[93,66,92,12,60,330,20]],
    ["old-trafford","Old Trafford","Manchester","England",0,[-1,-24,-14,-25,66,168,94],[-25,16,-25,20,50,251,23],[26,-34,10,1,66,367,15]],
    ["trent-bridge","Trent Bridge","Nottingham","England",0,[-1,-5,-2,-9,39,171,104],[49,4,49,4,35,322,23],[51,14,22,52,61,331,17]],
    ["headingley","Headingley","Leeds","England",0,[22,24,17,23,59,186,85],[11,14,11,-9,53,271,18],[44,9,65,80,52,257,19]],
    ["southampton","The Rose Bowl","Southampton","England",0,[-50,-9,-56,-10,44,168,99],[14,5,14,-8,49,297,23],[8,73,-17,-21,68,297,7]],
    ["durham","Riverside Ground","Chester-le-Street","England",0,[-42,-45,-56,-48,38,162,94],[-31,19,-31,-9,38,277,18],[-2,41,4,18,71,0,4]],
    ["cardiff","Sophia Gardens","Cardiff","England",0,[-51,17,-61,19,35,161,95],[-18,19,-18,15,21,258,23],0],
    ["eden-park","Eden Park","Auckland","New Zealand",1,[81,73,61,73,28,180,37],[35,11,35,20,32,254,28],[-21,-52,-22,17,50,0,5]],
    ["basin-reserve","Basin Reserve","Wellington","New Zealand",0,[-33,-34,-33,-30,48,164,45],0,[-21,-57,37,-57,29,305,26]],
    ["wellington-stadium","Wellington Regional Stadium","Wellington","New Zealand",0,[2,33,2,30,34,173,17],[-13,-4,-13,5,57,258,21],0],
    ["hagley-oval","Hagley Oval","Christchurch","New Zealand",0,[-39,-12,-57,-11,41,165,57],[-6,4,-6,0,41,252,11],[46,-174,27,-27,31,264,14]],
    ["hamilton","Seddon Park","Hamilton","New Zealand",0,[42,27,5,28,36,177,40],[42,-17,42,-8,36,235,26],[-32,-59,15,-9,43,342,14]],
    ["bay-oval","Bay Oval","Mount Maunganui","New Zealand",0,[-8,-7,-25,-5,35,169,32],[38,-15,38,10,38,282,13],[-7,-98,2,-61,57,439,5]],
    ["dunedin","University Oval","Dunedin","New Zealand",0,[45,-73,43,-71,36,174,31],0,[-52,-85,0,-76,50,0,6]],
    ["napier","McLean Park","Napier","New Zealand",0,[-8,23,-27,24,35,184,20],[86,-2,86,-6,45,0,14],0],
    ["gaddafi","Gaddafi Stadium","Lahore","Pakistan",1,[39,-11,40,-11,40,176,107],[58,-40,58,-25,33,282,27],[-48,21,-24,-45,71,0,6]],
    ["karachi","National Stadium","Karachi","Pakistan",0,[39,-41,29,-43,23,175,107],[24,-30,24,-26,57,284,23],[-3,-37,4,-138,78,360,9]],
    ["rawalpindi","Rawalpindi Cricket Stadium","Rawalpindi","Pakistan",0,[127,-4,102,-5,27,188,48],[15,-19,15,-28,24,295,15],[18,-15,-17,-73,69,356,9]],
    ["multan","Multan Cricket Stadium","Multan","Pakistan",0,[15,5,1,6,37,172,16],[-14,6,-14,5,59,0,6],[14,117,-14,-24,77,319,7]],
    ["faisalabad","Iqbal Stadium","Faisalabad","Pakistan",0,0,[-63,5,-63,1,51,0,6],0],
    ["premadasa","R Premadasa Stadium","Colombo","Sri Lanka",1,[-46,90,-10,90,51,151,96],[-47,55,-47,8,80,257,73],0],
    ["pallekele","Pallekele Stadium","Kandy","Sri Lanka",0,[32,12,64,9,39,175,58],[4,12,4,22,57,244,30],[-13,98,13,-59,62,0,7]],
    ["galle","Galle International Stadium","Galle","Sri Lanka",0,0,0,[-7,160,20,-23,89,345,35]],
    ["ssc","Sinhalese Sports Club","Colombo","Sri Lanka",0,0,[-13,4,-13,-11,40,0,7],[-22,18,42,-167,70,376,18]],
    ["p-sara","P Sara Oval","Colombo","Sri Lanka",0,0,0,[-44,134,-15,11,79,0,10]],
    ["dambulla","Rangiri Dambulla Stadium","Dambulla","Sri Lanka",0,[49,47,40,46,25,179,25],[-67,26,-67,24,61,224,40],0],
    ["hambantota","Sooriyawewa Stadium","Hambantota","Sri Lanka",0,[-17,14,-11,15,48,168,37],[54,2,54,15,53,0,14],0],
    ["kensington","Kensington Oval","Bridgetown, Barbados","West Indies",1,[-23,52,-24,45,30,159,77],[-52,8,-52,15,31,244,27],[-47,-46,-83,13,77,292,13]],
    ["queens-park","Queen's Park Oval","Port of Spain, Trinidad","West Indies",0,[-44,2,0,-3,24,154,64],[-47,17,-47,3,44,0,21],[-114,-21,-68,-83,75,323,10]],
    ["sabina","Sabina Park","Kingston, Jamaica","West Indies",0,[-5,28,4,30,22,176,42],[-51,-8,-51,-6,31,0,15],[-62,59,-127,98,52,292,13]],
    ["antigua","Sir Vivian Richards Stadium","North Sound, Antigua","West Indies",0,[-24,-32,-9,-34,27,160,22],[-78,-8,-78,-22,34,260,22],[-68,-179,-82,-118,52,349,12]],
    ["st-lucia","Daren Sammy Stadium","Gros Islet, St Lucia","West Indies",0,[15,-17,26,-13,32,168,74],[10,-17,10,4,31,0,16],[-101,-50,-73,57,57,256,6]],
    ["st-kitts","Warner Park","Basseterre, St Kitts","West Indies",0,[25,45,71,47,24,170,103],[14,12,14,-8,48,0,10],0],
    ["guyana","Providence Stadium","Providence, Guyana","West Indies",0,[-78,-21,-13,-24,29,158,82],[-110,16,-110,-3,38,207,17],0],
    ["grenada","National Cricket Stadium","St George's, Grenada","West Indies",0,0,[6,11,6,-20,42,0,10],0],
  ];
  const AT = { t20: 5, odi: 6, tests: 7 };
  const build = (format) => ROWS.filter((r) => r[AT[format]]).map((r) => {
    const [rs, os, rp, op, batFirst, average, matches] = r[AT[format]];
    return { key: r[0], name: r[1], city: r[2], country: r[3], big: !!r[4], by: { spin: [rs / 1000, os / 1000], pace: [rp / 1000, op / 1000] }, batFirst: batFirst / 100, average, matches };
  });
  const cache = {};
  const all = (format) => cache[format] ||= build(format);
  const get = (format, key) => all(format).find((g) => g.key === key) || null;
  const hosts = (format) => [...new Set(all(format).map((g) => g.country))].sort();

  // `roll` is a number in [0, 1). Grounds already used come round again only when a country runs out.
  // The biggest ground is kept for the final.
  function choose(format, country, used, final, roll) {
    const home = all(format).filter((g) => g.country === country), big = home.find((g) => g.big);
    if (final && big) return big;
    const fresh = (list) => list.filter((g) => !used.includes(g.key)), last = used[used.length - 1];
    const small = format === "tests" ? home : home.filter((g) => !g.big);
    const from = [fresh(small), small.filter((g) => g.key !== last), home].find((list) => list.length);
    return from[Math.floor(roll * from.length)];
  }

  // What the records say, in a few words.
  function describe(ground) {
    const [rs, os] = ground.by.spin, [rp, op] = ground.by.pace, speed = (rs + rp) / 2, out = (os + op) / 2, turn = os - rs - (op - rp), says = [];
    if (speed > 0.03) says.push("fast scoring"); else if (speed < -0.03) says.push("slow scoring");
    if (out > 0.045) says.push("wickets fall often"); else if (out < -0.045) says.push("wickets are hard to get");
    if (turn > 0.07) says.push("helps spin"); else if (turn < -0.07) says.push("helps pace");
    const text = says.join(", ") || "fair to both sides";
    return { text: text[0].toUpperCase() + text.slice(1), surface: turn > 0.07 ? "dry" : turn < -0.07 ? "green" : "" };
  }

  const api = { all, get, hosts, choose, describe };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.CricketGrounds = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
