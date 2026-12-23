/*
 * International player pool for the T20, ODI and Test games.
 * Ratings are game values chosen by hand, not official statistics.
 *
 * Name | role | batting | bowling | power | economy | bowling style | tags
 * style: F fast, M medium, S spin, - does not bowl
 * tags:  O powerplay batter, A anchor, D finisher, n new ball, m middle overs, d death bowling
 */
(function (root) {
  'use strict';
  const squads = {
    'South Africa': `AB de Villiers|BAT|95|-|94|-|-|AD
Jacques Kallis|AR|94|82|72|76|F|A
Kagiso Rabada|BWL|38|91|52|74|F|nd
Quinton de Kock|WK|86|-|86|-|-|O
Dale Steyn|BWL|34|95|50|76|F|nd
Hashim Amla|BAT|92|-|70|-|-|OA
Graeme Smith|BAT|89|-|72|-|-|O
Shaun Pollock|AR|66|91|72|92|F|nm
Mark Boucher|WK|74|-|72|-|-|D
Faf du Plessis|BAT|85|-|78|-|-|A
Jonty Rhodes|BAT|79|-|68|-|-|A
Morne Morkel|BWL|28|85|46|72|F|n
Heinrich Klaasen|WK|80|-|94|-|-|D
Gary Kirsten|BAT|86|-|56|-|-|A
Herschelle Gibbs|BAT|84|-|85|-|-|O
Aiden Markram|BAT|81|-|76|-|-|O
Lance Klusener|AR|74|79|91|74|F|d
Allan Donald|BWL|28|94|40|80|F|n
Makhaya Ntini|BWL|22|85|36|72|F|n
Keshav Maharaj|BWL|46|81|58|80|S|m`,
    India: `Virat Kohli|BAT|95|-|82|-|-|A
Rohit Sharma|BAT|89|-|91|-|-|O
MS Dhoni|WK|84|-|92|-|-|D
Jasprit Bumrah|BWL|18|96|34|92|F|nd
Ravindra Jadeja|AR|78|86|74|86|S|m
Sachin Tendulkar|BAT|97|-|80|-|-|OA
Yuvraj Singh|AR|80|69|91|70|S|D
Rahul Dravid|BAT|93|-|54|-|-|A
Zaheer Khan|BWL|28|85|46|73|F|n
Harbhajan Singh|BWL|44|83|66|78|S|m
Suresh Raina|BAT|77|-|85|-|-|D
Anil Kumble|BWL|38|92|40|80|S|m
Rishabh Pant|WK|82|-|90|-|-|D
Virender Sehwag|BAT|90|-|95|-|-|O
Sourav Ganguly|BAT|84|-|80|-|-|O
Gautam Gambhir|BAT|83|-|72|-|-|O
Kapil Dev|AR|75|89|86|82|F|n
Ravichandran Ashwin|BWL|56|90|56|80|S|m
Mohammed Shami|BWL|28|88|54|70|F|n
Javagal Srinath|BWL|30|84|44|72|F|n`,
    Australia: `Adam Gilchrist|WK|90|-|94|-|-|O
Ricky Ponting|BAT|94|-|80|-|-|A
Shane Warne|BWL|54|96|66|84|S|m
Glenn McGrath|BWL|14|96|22|93|F|n
Steve Smith|BAT|94|-|72|-|-|A
Pat Cummins|BWL|52|91|68|78|F|n
Brett Lee|BWL|46|88|64|71|F|nd
Allan Border|BAT|90|-|60|-|-|A
Mitchell Starc|BWL|46|91|66|72|F|nd
Matthew Hayden|BAT|91|-|88|-|-|O
Glenn Maxwell|AR|75|68|96|70|S|D
Ian Healy|WK|71|-|62|-|-|A
David Warner|BAT|87|-|91|-|-|O
Mark Waugh|BAT|86|-|74|-|-|O
Michael Clarke|BAT|89|-|68|-|-|A
Shane Watson|AR|80|77|91|74|F|O
Nathan Lyon|BWL|28|88|36|74|S|m
Josh Hazlewood|BWL|16|90|26|87|F|n
Jason Gillespie|BWL|34|85|34|78|F|n
Andrew Symonds|AR|79|71|91|72|S|D`,
    England: `Ben Stokes|AR|82|80|90|70|F|D
Joe Root|BAT|94|-|68|-|-|A
James Anderson|BWL|18|92|24|80|F|n
Jos Buttler|WK|80|-|95|-|-|OD
Andrew Flintoff|AR|74|86|88|78|F|d
Kevin Pietersen|BAT|89|-|88|-|-|A
Alastair Cook|BAT|91|-|48|-|-|A
Stuart Broad|BWL|38|90|56|74|F|n
Eoin Morgan|BAT|77|-|87|-|-|D
Graham Gooch|BAT|89|-|68|-|-|O
Ian Botham|AR|80|90|88|76|F|n
Bob Willis|BWL|14|87|24|78|F|n
Alec Stewart|WK|83|-|70|-|-|O
Marcus Trescothick|BAT|84|-|82|-|-|O
Andrew Strauss|BAT|84|-|56|-|-|A
Ian Bell|BAT|84|-|60|-|-|A
Moeen Ali|AR|73|76|86|74|S|m
Graeme Swann|BWL|46|88|58|82|S|m
Jofra Archer|BWL|32|87|62|79|F|nd
Darren Gough|BWL|30|85|48|77|F|d`,
    'New Zealand': `Kane Williamson|BAT|94|-|68|-|-|A
Richard Hadlee|AR|70|96|72|92|F|n
Trent Boult|BWL|24|90|46|77|F|n
Brendon McCullum|WK|81|-|96|-|-|O
Martin Crowe|BAT|91|-|66|-|-|A
Daniel Vettori|AR|68|86|60|89|S|m
Ross Taylor|BAT|88|-|80|-|-|A
Chris Cairns|AR|76|83|91|74|F|D
Stephen Fleming|BAT|84|-|68|-|-|A
Tim Southee|BWL|42|87|76|72|F|n
Shane Bond|BWL|18|91|32|79|F|nd
BJ Watling|WK|77|-|44|-|-|A
Martin Guptill|BAT|78|-|91|-|-|O
Nathan Astle|BAT|79|-|82|-|-|O
Tom Latham|BAT|82|-|62|-|-|A
Jacob Oram|AR|72|79|84|80|F|d
Kyle Jamieson|BWL|46|86|64|75|F|n
Neil Wagner|BWL|28|85|36|70|F|m
Mitchell Santner|BWL|54|80|66|86|S|m
Corey Anderson|AR|71|71|93|66|F|D`,
    Pakistan: `Wasim Akram|BWL|56|96|78|89|F|nd
Babar Azam|BAT|89|-|72|-|-|A
Shahid Afridi|AR|66|82|96|81|S|D
Imran Khan|AR|78|94|76|86|F|n
Inzamam-ul-Haq|BAT|91|-|80|-|-|A
Shoaib Akhtar|BWL|22|90|44|74|F|nd
Younis Khan|BAT|91|-|64|-|-|A
Saqlain Mushtaq|BWL|28|89|36|82|S|d
Mohammad Rizwan|WK|81|-|73|-|-|O
Waqar Younis|BWL|24|94|42|76|F|d
Abdul Razzaq|AR|73|79|90|75|F|D
Moin Khan|WK|70|-|76|-|-|D
Saeed Anwar|BAT|88|-|84|-|-|O
Javed Miandad|BAT|93|-|66|-|-|A
Misbah-ul-Haq|BAT|83|-|74|-|-|A
Shoaib Malik|AR|76|71|78|74|S|A
Shaheen Afridi|BWL|28|88|54|76|F|n
Saeed Ajmal|BWL|18|90|26|85|S|md
Umar Gul|BWL|24|84|48|78|F|d
Shadab Khan|AR|64|78|78|77|S|m`,
    'Sri Lanka': `Kumar Sangakkara|WK|94|-|78|-|-|A
Muttiah Muralitharan|BWL|20|97|44|91|S|m
Mahela Jayawardene|BAT|90|-|76|-|-|OA
Lasith Malinga|BWL|18|89|38|82|F|d
Sanath Jayasuriya|AR|83|76|94|77|S|O
Tillakaratne Dilshan|AR|85|66|84|72|S|O
Angelo Mathews|AR|81|74|79|78|F|D
Chaminda Vaas|BWL|46|89|50|85|F|n
Aravinda de Silva|BAT|88|-|79|-|-|A
Rangana Herath|BWL|30|89|32|82|S|m
Marvan Atapattu|BAT|82|-|56|-|-|A
Romesh Kaluwitharana|WK|68|-|82|-|-|O
Arjuna Ranatunga|BAT|81|-|66|-|-|A
Dinesh Chandimal|BAT|79|-|68|-|-|A
Dimuth Karunaratne|BAT|85|-|50|-|-|A
Thisara Perera|AR|66|72|93|70|F|D
Nuwan Kulasekara|BWL|36|80|60|81|F|n
Maheesh Theekshana|BWL|22|80|38|85|S|n
Dushmantha Chameera|BWL|22|79|40|70|F|n
Wanindu Hasaranga|AR|60|84|80|83|S|m`,
    'West Indies': `Brian Lara|BAT|96|-|84|-|-|A
Viv Richards|BAT|95|-|95|-|-|AD
Curtly Ambrose|BWL|20|96|34|94|F|n
Chris Gayle|BAT|86|-|98|-|-|O
Andre Russell|AR|68|79|98|72|F|Dd
Sunil Narine|BWL|56|85|86|95|S|md
Shivnarine Chanderpaul|BAT|91|-|54|-|-|A
Dwayne Bravo|AR|70|82|80|78|F|d
Desmond Haynes|BAT|88|-|68|-|-|O
Courtney Walsh|BWL|10|92|20|87|F|n
Gordon Greenidge|BAT|90|-|84|-|-|O
Jeffrey Dujon|WK|75|-|58|-|-|A
Denesh Ramdin|WK|69|-|68|-|-|D
Clive Lloyd|BAT|89|-|89|-|-|D
Richie Richardson|BAT|86|-|74|-|-|O
Ramnaresh Sarwan|BAT|82|-|64|-|-|A
Jason Holder|AR|70|83|76|76|F|n
Malcolm Marshall|BWL|46|97|56|87|F|n
Joel Garner|BWL|30|95|50|96|F|nd
Michael Holding|BWL|26|94|44|85|F|n`,
  };
  const styles = { F: 'Right arm fast', M: 'Medium pace', S: 'Spin', '-': null };
  const number = (v) => (v === '-' ? null : Number(v));
  const mixOf = (a, b, share) => (a === null ? null : Math.round(a * (1 - share) + b * share));
  // How much power hitting and economy count towards ability in each format.
  const weight = { t20: { power: 0.35, eco: 0.4 }, odi: { power: 0.18, eco: 0.25 }, tests: { power: 0, eco: 0 } };

  function build(format) {
    const w = weight[format], pool = [];
    for (const [country, text] of Object.entries(squads)) for (const line of text.split('\n')) {
      const [n, role, bat0, bwl0, power0, eco0, style, tags] = line.split('|');
      const power = Number(power0), eco = number(eco0), specialist = role !== 'BWL';
      const bat = specialist ? mixOf(Number(bat0), power, w.power) : Number(bat0);
      const bwl = mixOf(number(bwl0), eco, w.eco);
      // Overall is spread wider than the skills so tiers separate legends from squad players.
      const skill = role === 'BWL' ? bwl : role === 'AR' ? Math.max(bat, bwl) * 0.6 + Math.min(bat, bwl) * 0.4 + 5 : bat;
      const ov = Math.min(97, Math.round(1.3 * skill - 30));
      const has = (tag, value) => (tags.includes(tag) ? value : 0);
      pool.push({
        id: pool.length, n, role, country, ov, rating: ov, bat, bwl, power, eco, field: 70, style: styles[style],
        regular: role === 'AR' || role === 'BWL', games: 100, tags,
        phase: [[has('O', 0.09), has('n', 0.05)], [has('A', 0.06), has('m', 0.05)], [has('D', 0.09), has('d', 0.07)]],
      });
    }
    return pool;
  }
  root.CricketPlayers = Object.freeze({ build, nations: Object.keys(squads) });
})(typeof globalThis !== 'undefined' ? globalThis : this);
