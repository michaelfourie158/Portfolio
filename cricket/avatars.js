/*
 * Player pictures for the cricket games: an animated cartoon for everyone, or a photo where one exists.
 *   CricketAvatar.cartoon(player, { mood: "idle" | "cheer" | "out" | "still", whites: true })
 *   CricketAvatar.picture(player, photo, options)   follows the player's Cartoon/Photos choice
 *   CricketAvatar.mode() / CricketAvatar.setMode("cartoon" | "photos")
 * Needs avatars.css for the movement. Looks are simple cartoon choices, by player name:
 * skin 1 (light) to 5 (dark), hair colour, then 0 clean shaven, 1 beard, 2 moustache.
 */
(function (root) {
  "use strict";
  // "Name look", one line per country.
  const looks = [
    "AB de Villiers 1b0, Jacques Kallis 1d0, Kagiso Rabada 5k0, Quinton de Kock 1b0, Dale Steyn 1b0, Hashim Amla 3k1, Graeme Smith 1d0, Shaun Pollock 1r0, Mark Boucher 1b0, Faf du Plessis 1b1, Jonty Rhodes 1y0, Morne Morkel 1b0, Heinrich Klaasen 1b1, Gary Kirsten 1b0, Herschelle Gibbs 4k0, Aiden Markram 1b0, Lance Klusener 1y0, Allan Donald 1y0, Makhaya Ntini 5k0, Keshav Maharaj 3k1, Imran Tahir 3k1, Dewald Brevis 1b0, Graeme Pollock 1b0, Chris Morris 1y0, Albie Morkel 1b0, Ottneil Baartman 3k1, Jean-Paul Duminy 3k1, Farhaan Behardien 3k1, David Miller 1b1",
    "Virat Kohli 3k1, Rohit Sharma 3k1, MS Dhoni 3k0, Jasprit Bumrah 4k1, Ravindra Jadeja 3k1, Sachin Tendulkar 3k0, Yuvraj Singh 3k1, Rahul Dravid 3k0, Zaheer Khan 3k0, Harbhajan Singh 3k1, Suresh Raina 3k0, Anil Kumble 3k2, Rishabh Pant 3k0, Virender Sehwag 3k0, Sourav Ganguly 3k0, Gautam Gambhir 3k0, Kapil Dev 3k2, Ravichandran Ashwin 4k1, Mohammed Shami 4k1, Javagal Srinath 3k0, Kuldeep Yadav 3k1, Abhishek Sharma 3k1, Suryakumar Yadav 3k1, Hardik Pandya 3k1, Varun Chakravarthy 4k1, KL Rahul 3k1, Rinku Singh 3k1, Axar Patel 3k1",
    "Adam Gilchrist 1b0, Ricky Ponting 1b0, Shane Warne 1y0, Glenn McGrath 1b0, Steve Smith 1b0, Pat Cummins 1b0, Brett Lee 1y0, Allan Border 1b2, Mitchell Starc 1b0, Matthew Hayden 1b0, Glenn Maxwell 1b1, Ian Healy 1b0, David Warner 1b2, Mark Waugh 1d0, Michael Clarke 1y0, Shane Watson 1y0, Nathan Lyon 1b0, Josh Hazlewood 1b0, Jason Gillespie 2k1, Andrew Symonds 4k0, Tim David 2k1, Michael Hussey 1b0, Marcus Stoinis 2k1, Josh Inglis 1b0, Matthew Short 1b1, James Faulkner 1b0, Cameron Green 1b0, Adam Zampa 1b1, Mitchell Marsh 1b1",
    "Ben Stokes 1r1, Joe Root 1y0, James Anderson 1b0, Jos Buttler 1b1, Andrew Flintoff 1b0, Kevin Pietersen 1d0, Alastair Cook 1d0, Stuart Broad 1y0, Eoin Morgan 1r0, Graham Gooch 1d2, Ian Botham 1b2, Bob Willis 1b0, Alec Stewart 1b0, Marcus Trescothick 1b0, Andrew Strauss 1b0, Ian Bell 1r0, Moeen Ali 3k1, Graeme Swann 1b0, Jofra Archer 5k1, Darren Gough 1b0, Harry Brook 1b0, Jamie Overton 1b1, Liam Livingstone 1b1, Ravi Bopara 3k1, Alex Hales 1b0, Mark Wood 1b0, Will Jacks 1b1, Adil Rashid 3k1, Jonny Bairstow 1r1, David Willey 1r1",
    "Kane Williamson 1b1, Richard Hadlee 1d2, Trent Boult 1b0, Brendon McCullum 1b1, Martin Crowe 1b0, Daniel Vettori 1b1, Ross Taylor 3k0, Chris Cairns 1b0, Stephen Fleming 1d0, Tim Southee 1b0, Shane Bond 1b0, BJ Watling 1r0, Martin Guptill 1b0, Nathan Astle 1b0, Tom Latham 1y0, Jacob Oram 1b0, Kyle Jamieson 1b0, Neil Wagner 1b0, Mitchell Santner 1b0, Corey Anderson 1b1, Finn Allen 1y0, Lockie Ferguson 1b2, Rachin Ravindra 3k1, Glenn Phillips 1b0, Glenn Turner 1b0, Doug Bracewell 1b1, Luke Ronchi 1b0, Michael Bracewell 1b1, Scott Styris 1b0, Nathan McCullum 1b0",
    "Wasim Akram 2k0, Babar Azam 2k1, Shahid Afridi 2k1, Imran Khan 2k0, Inzamam-ul-Haq 2k1, Shoaib Akhtar 2k0, Younis Khan 2k2, Saqlain Mushtaq 2k1, Mohammad Rizwan 2k1, Waqar Younis 2k0, Abdul Razzaq 2k0, Moin Khan 2k0, Saeed Anwar 2k1, Javed Miandad 2k2, Misbah-ul-Haq 2k1, Shoaib Malik 2k0, Shaheen Afridi 2k0, Saeed Ajmal 2k0, Umar Gul 2k0, Shadab Khan 2k1, Abrar Ahmed 2k1, Imad Wasim 2k1, Mohammad Hafeez 2k1, Abbas Afridi 2k1, Hassan Nawaz 2k1, Sahibzada Farhan 2k1, Khushdil Shah 2k1, Hasan Ali 2k1, Mohammad Amir 2k1, Faheem Ashraf 2k1, Imran Nazir 2k0, Usman Khan 2k1",
    "Kumar Sangakkara 4k0, Muttiah Muralitharan 4k0, Mahela Jayawardene 4k0, Lasith Malinga 4y1, Sanath Jayasuriya 4k0, Tillakaratne Dilshan 4k1, Angelo Mathews 4k1, Chaminda Vaas 4k0, Aravinda de Silva 4k2, Rangana Herath 4k0, Marvan Atapattu 4k0, Romesh Kaluwitharana 4k0, Arjuna Ranatunga 4k2, Dinesh Chandimal 4k0, Dimuth Karunaratne 4k1, Thisara Perera 4k0, Nuwan Kulasekara 4k0, Maheesh Theekshana 4k0, Dushmantha Chameera 4k0, Wanindu Hasaranga 4k1, Pathum Nissanka 4k1, Bhanuka Rajapaksa 3k1, Dasun Shanaka 4k1, Kamindu Mendis 4k1, Dhananjaya de Silva 4k1, Ajantha Mendis 4k0, Jeevan Mendis 4k0, Matheesha Pathirana 4k1, Sachithra Senanayake 4k0, Kusal Mendis 4k1, Kamil Mishara 4k0",
    "Brian Lara 5k0, Viv Richards 5k1, Curtly Ambrose 5k0, Chris Gayle 5k1, Andre Russell 5k1, Sunil Narine 4k1, Shivnarine Chanderpaul 4k0, Dwayne Bravo 5k1, Desmond Haynes 5k0, Courtney Walsh 5k0, Gordon Greenidge 5k2, Jeffrey Dujon 3k0, Denesh Ramdin 4k0, Clive Lloyd 5k2, Richie Richardson 5k0, Ramnaresh Sarwan 4k1, Jason Holder 5k0, Malcolm Marshall 5k0, Joel Garner 5k2, Michael Holding 5k1, Samuel Badree 4k0, Evin Lewis 5k0, Daren Sammy 5k0, Kieron Pollard 5k1, Sherfane Rutherford 5k1, Rovman Powell 5k1, Sheldon Cottrell 5k1, Gudakesh Motie 4k1, Nicholas Pooran 4k1, Akeal Hosein 4k1, Garry Sobers 5k0, Romario Shepherd 5k1, Shimron Hetmyer 4k1, Roston Chase 5k1, Marlon Samuels 5k1, Fabian Allen 5k1, Ravi Rampaul 4k1",
  ];
  // shirt, trim, cap
  const kits = {
    "South Africa": ["#0b7a4c", "#ffd23f", "#0a5a3c"], India: ["#2b86ea", "#ffa24d", "#1457a6"], Australia: ["#f5c51b", "#0b5a3c", "#0b5a3c"], England: ["#29529c", "#ff6a5c", "#1b3a73"],
    "New Zealand": ["#23292d", "#dfe7ea", "#111518"], Pakistan: ["#13804f", "#f4e9b0", "#0b5a38"], "Sri Lanka": ["#2a5fc0", "#ffcf33", "#183f8a"], "West Indies": ["#8c1f3c", "#ffcf33", "#651229"],
  };
  const skins = ["", "#eab692", "#d6a077", "#c08659", "#96613f", "#6d432b"];
  const hairs = { k: "#1d1410", d: "#3f2a1c", b: "#6b4528", y: "#d9b25f", r: "#b5602c", g: "#a9aaa6" };
  const key = "cricket-pictures";
  const byName = Object.fromEntries(looks.join(", ").split(", ").map((t) => [t.slice(0, -4), t.slice(-3)]));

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
