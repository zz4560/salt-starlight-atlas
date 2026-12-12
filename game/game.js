'use strict';
/* Salt & Starlight Atlas — an original roguelike deckbuilder.
   You are Wren Halloway, cartographer of the salt sea. Chart nine rows of
   islands, build a deck of charts, tides and lantern-light, read every
   enemy's intent, and face Vesskar, the Unmapped Leviathan.
   Static and offline: no network, no assets, all art is inline SVG/CSS. */

/* ---------------- seeded RNG (deterministic per run) ---------------- */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const params=new URLSearchParams(location.search);
let seed=parseInt(params.get('seed')||'',10);
if(!Number.isFinite(seed))seed=(Math.random()*1e9)|0;
let rng=mulberry32(seed);
const R=()=>rng();
const ri=(lo,hi)=>lo+Math.floor(R()*(hi-lo+1));
const pick=a=>a[Math.floor(R()*a.length)];
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

/* ---------------- card catalogue ----------------
   fx fields: dmg, hits, block, draw, energy, heal, gold,
   vuln/weak/poison (on target), str/dex (self, lasting), regen, thorns,
   aoe (all enemies), exhaust, selfDmg.  up = upgraded overrides. */
const CARDS={
  harpoon:{name:'Harpoon Cast',type:'attack',cost:1,icon:'harpoon',rar:'start',fx:{dmg:7},up:{dmg:10},
    text:f=>`Deal <b>${f.dmg}</b> damage.`},
  lantern:{name:'Raise the Lantern',type:'skill',cost:1,icon:'lantern',rar:'start',fx:{block:6},up:{block:9},
    text:f=>`Gain <b>${f.block}</b> Block.`},
  gull:{name:'Gull Dive',type:'attack',cost:1,icon:'gull',rar:'common',fx:{dmg:5,draw:1},up:{dmg:7,draw:1},
    text:f=>`Deal <b>${f.dmg}</b> damage. Draw <b>${f.draw}</b> card.`},
  tidewall:{name:'Tidewall',type:'skill',cost:1,icon:'wave',rar:'common',fx:{block:8},up:{block:12},
    text:f=>`Gain <b>${f.block}</b> Block.`},
  saltbite:{name:'Saltbite',type:'attack',cost:1,icon:'shell',rar:'common',fx:{dmg:4,poison:3},up:{dmg:6,poison:4},
    text:f=>`Deal <b>${f.dmg}</b> damage. Apply <b>${f.poison}</b> Salt-Rot.`},
  chart:{name:'Fresh Chart',type:'skill',cost:0,icon:'map',rar:'common',fx:{draw:2},up:{draw:3},
    text:f=>`Draw <b>${f.draw}</b> cards.`},
  anchor:{name:'Drop Anchor',type:'attack',cost:2,icon:'anchor',rar:'common',fx:{dmg:13},up:{dmg:17},
    text:f=>`Deal <b>${f.dmg}</b> damage.`},
  squall:{name:'Sudden Squall',type:'attack',cost:1,icon:'storm',rar:'common',fx:{dmg:5,aoe:1},up:{dmg:8,aoe:1},
    text:f=>`Deal <b>${f.dmg}</b> damage to <b>ALL</b> enemies.`},
  compass:{name:'True Compass',type:'skill',cost:1,icon:'compass',rar:'common',fx:{block:4,draw:1},up:{block:7,draw:1},
    text:f=>`Gain <b>${f.block}</b> Block. Draw <b>${f.draw}</b> card.`},
  flare:{name:'Signal Flare',type:'skill',cost:1,icon:'star',rar:'common',fx:{vuln:2},up:{vuln:3},
    text:f=>`Apply <b>${f.vuln}</b> Exposed. (Takes 50% more damage.)`},
  foghorn:{name:'Foghorn Blast',type:'skill',cost:1,icon:'horn',rar:'common',fx:{weak:2,aoe:1},up:{weak:3,aoe:1},
    text:f=>`Apply <b>${f.weak}</b> Weak to <b>ALL</b> enemies. (They deal 25% less.)`},
  ration:{name:'Salted Rations',type:'skill',cost:1,icon:'fish',rar:'common',fx:{heal:5,exhaust:1},up:{heal:8,exhaust:1},
    text:f=>`Heal <b>${f.heal}</b> HP. Exhaust.`},
  rigging:{name:'Climb the Rigging',type:'skill',cost:0,icon:'rope',rar:'common',fx:{energy:1,exhaust:1},up:{energy:2,exhaust:1},
    text:f=>`Gain <b>${f.energy}</b> Energy. Exhaust.`},
  cutlass:{name:'Brine Cutlass',type:'attack',cost:1,icon:'sword',rar:'uncommon',fx:{dmg:6,hits:2},up:{dmg:8,hits:2},
    text:f=>`Deal <b>${f.dmg}</b> damage <b>${f.hits}</b> times.`},
  undertow:{name:'Undertow',type:'attack',cost:2,icon:'wave',rar:'uncommon',fx:{dmg:10,vuln:2},up:{dmg:13,vuln:2},
    text:f=>`Deal <b>${f.dmg}</b> damage. Apply <b>${f.vuln}</b> Exposed.`},
  lighthouse:{name:'Lighthouse Beam',type:'attack',cost:2,icon:'lantern',rar:'uncommon',fx:{dmg:16},up:{dmg:21},
    text:f=>`Deal <b>${f.dmg}</b> damage.`},
  brinearmor:{name:'Brine Armour',type:'power',cost:1,icon:'shield',rar:'uncommon',fx:{dex:1},up:{dex:2},
    text:f=>`Gain <b>${f.dex}</b> Dexterity. (Block cards give more.)`},
  stargazing:{name:'Stargazing',type:'power',cost:1,icon:'star',rar:'uncommon',fx:{str:1},up:{str:2},
    text:f=>`Gain <b>${f.str}</b> Strength. (Attacks deal more.)`},
  kelp:{name:'Kelp Poultice',type:'power',cost:1,icon:'leaf',rar:'uncommon',fx:{regen:2},up:{regen:3},
    text:f=>`Regenerate <b>${f.regen}</b> HP each turn.`},
  barnacles:{name:'Barnacle Coat',type:'power',cost:1,icon:'shell',rar:'uncommon',fx:{thorns:3},up:{thorns:5},
    text:f=>`Attackers take <b>${f.thorns}</b> damage.`},
  whirlpool:{name:'Whirlpool',type:'attack',cost:2,icon:'storm',rar:'uncommon',fx:{dmg:9,aoe:1,weak:1},up:{dmg:12,aoe:1,weak:1},
    text:f=>`Deal <b>${f.dmg}</b> damage and <b>${f.weak}</b> Weak to <b>ALL</b> enemies.`},
  secondwind:{name:'Second Wind',type:'skill',cost:1,icon:'sail',rar:'uncommon',fx:{energy:1,draw:1},up:{energy:1,draw:2},
    text:f=>`Gain <b>${f.energy}</b> Energy. Draw <b>${f.draw}</b> card${f.draw>1?'s':''}.`},
  moonchart:{name:'Moonlit Chart',type:'skill',cost:1,icon:'moon',rar:'uncommon',fx:{draw:3},up:{draw:4},
    text:f=>`Draw <b>${f.draw}</b> cards.`},
  broadside:{name:'Full Broadside',type:'attack',cost:3,icon:'cannon',rar:'rare',fx:{dmg:11,aoe:1,hits:2},up:{dmg:14,aoe:1,hits:2},
    text:f=>`Deal <b>${f.dmg}</b> damage <b>${f.hits}</b> times to <b>ALL</b> enemies.`},
  leviathan:{name:'Leviathan’s Wake',type:'attack',cost:2,icon:'whale',rar:'rare',fx:{dmg:20,selfDmg:3},up:{dmg:26,selfDmg:3},
    text:f=>`Deal <b>${f.dmg}</b> damage. Lose <b>${f.selfDmg}</b> HP.`},
  aurora:{name:'Aurora Blessing',type:'power',cost:2,icon:'aurora',rar:'rare',fx:{str:2,dex:1},up:{str:3,dex:1},
    text:f=>`Gain <b>${f.str}</b> Strength and <b>${f.dex}</b> Dexterity.`},
  perfectmap:{name:'The Perfect Map',type:'skill',cost:0,icon:'map',rar:'rare',fx:{draw:2,energy:1,exhaust:1},up:{draw:3,energy:1,exhaust:1},
    text:f=>`Draw <b>${f.draw}</b> cards. Gain <b>${f.energy}</b> Energy. Exhaust.`},
  glasssea:{name:'Glass Sea',type:'skill',cost:2,icon:'wave',rar:'rare',fx:{block:16},up:{block:22},
    text:f=>`Gain <b>${f.block}</b> Block.`},
};
const REWARD_POOL=Object.keys(CARDS).filter(k=>CARDS[k].rar!=='start');
let uid=1;
const mkCard=id=>({uid:uid++,id,up:false});
const fxOf=c=>Object.assign({},CARDS[c.id].fx,c.up?CARDS[c.id].up:{});
const cardName=c=>CARDS[c.id].name+(c.up?'+':'');

/* ---------------- enemies ----------------
   pattern: list of moves cycled in order; intent shown before it lands.
   move: {k:'atk',n} {k:'atk2',n,hits} {k:'block',n} {k:'buff',str}
         {k:'debuff',what:'weak'|'vuln'|'poison',n} {k:'heal',n} */
const ENEMIES={
  gull:{name:'Salt Gull',hp:[16,20],art:'gull',gold:[8,14],
    pattern:[{k:'atk',n:5},{k:'atk',n:7},{k:'block',n:6}]},
  crab:{name:'Brine Crab',hp:[24,30],art:'crab',gold:[10,16],
    pattern:[{k:'block',n:8},{k:'atk',n:8},{k:'atk',n:6},{k:'block',n:10}]},
  eel:{name:'Lantern Eel',hp:[20,26],art:'eel',gold:[10,17],
    pattern:[{k:'debuff',what:'weak',n:1},{k:'atk',n:9},{k:'atk',n:6}]},
  jelly:{name:'Glass Jelly',hp:[18,24],art:'jelly',gold:[9,15],
    pattern:[{k:'debuff',what:'poison',n:2},{k:'atk',n:6},{k:'block',n:7}]},
  thief:{name:'Chart Thief',hp:[26,32],art:'thief',gold:[16,24],
    pattern:[{k:'atk',n:8},{k:'buff',str:2},{k:'atk2',n:4,hits:2}]},
  turtle:{name:'Reefback Turtle',hp:[36,44],art:'turtle',gold:[14,20],
    pattern:[{k:'block',n:12},{k:'atk',n:11},{k:'heal',n:6}]},
  kite:{name:'Storm Kite',hp:[22,28],art:'kite',gold:[12,18],
    pattern:[{k:'atk2',n:3,hits:3},{k:'debuff',what:'vuln',n:1},{k:'atk',n:10}]},
  bell:{name:'Drowned Bell',hp:[30,38],art:'bell',gold:[14,22],
    pattern:[{k:'atk',n:7},{k:'debuff',what:'weak',n:2},{k:'atk',n:12}]},
  /* elites */
  admiral:{name:'Admiral of Rust',hp:[64,72],art:'admiral',gold:[38,52],elite:1,
    pattern:[{k:'atk',n:11},{k:'block',n:14},{k:'atk2',n:6,hits:2},{k:'buff',str:2}]},
  mother:{name:'Mother of Tides',hp:[58,66],art:'jelly',gold:[38,52],elite:1,
    pattern:[{k:'debuff',what:'poison',n:3},{k:'atk',n:12},{k:'heal',n:10},{k:'atk2',n:5,hits:2}]},
  keeper:{name:'Keeper of the Ninth Light',hp:[68,76],art:'bell',gold:[42,56],elite:1,
    pattern:[{k:'buff',str:2},{k:'atk',n:13},{k:'block',n:16},{k:'debuff',what:'vuln',n:2}]},
  boss:{name:'Vesskar, the Unmapped',hp:[150,150],art:'leviathan',gold:[0,0],boss:1,
    pattern:[{k:'atk',n:14},{k:'debuff',what:'weak',n:2},{k:'atk2',n:7,hits:2},
             {k:'block',n:18},{k:'buff',str:3},{k:'atk',n:19},{k:'debuff',what:'poison',n:3}]},
};
const NORMAL_POOL=['gull','crab','eel','jelly','thief','turtle','kite','bell'];
const ELITE_POOL=['admiral','mother','keeper'];

/* ---------------- relics & potions ---------------- */
const RELICS={
  sextant:{name:'Brass Sextant',icon:'🧭',desc:'Start each combat with 1 extra Energy on turn 1.'},
  pearl:{name:'Tide Pearl',icon:'🦪',desc:'Heal 4 HP after every combat.'},
  hook:{name:'Gilded Hook',icon:'🪝',desc:'Gain 25% more gold.'},
  oilskin:{name:'Oilskin Coat',icon:'🧥',desc:'Start each combat with 8 Block.'},
  starjar:{name:'Jar of Starlight',icon:'🫙',desc:'Draw 1 extra card on turn 1.'},
  whetstone:{name:'Salt Whetstone',icon:'🪨',desc:'Start each combat with 1 Strength.'},
  compassrose:{name:'Compass Rose',icon:'✴️',desc:'+10 Max HP (heal 10 now).'},
  bellrope:{name:'Bell Rope',icon:'🔔',desc:'Enemies start combat with 1 Exposed.'},
};
const POTIONS={
  tonic:{name:'Brine Tonic',icon:'🧪',desc:'Heal 12 HP.'},
  flare:{name:'Flare Bottle',icon:'🍾',desc:'Deal 14 damage to a random enemy.'},
  mist:{name:'Mist Draught',icon:'🌫️',desc:'Gain 12 Block.'},
  surge:{name:'Surge Cordial',icon:'⚡',desc:'Gain 2 Energy and draw 2 cards.'},
};

/* ---------------- inline SVG art ---------------- */
const ICONS={
  harpoon:'<path d="M14 50 L44 12 M44 12 l-9 2 M44 12 l-2 9 M44 12 l6-6" stroke="#ffe9b0" stroke-width="4" fill="none" stroke-linecap="round"/>',
  lantern:'<rect x="22" y="18" width="20" height="30" rx="5" fill="#f0b84a"/><circle cx="32" cy="33" r="8" fill="#fff3c4"/><path d="M26 18 q6-10 12 0 M20 52 h24" stroke="#ffe9b0" stroke-width="4" fill="none" stroke-linecap="round"/>',
  gull:'<path d="M8 36 q14-16 26-4 q10-13 24-6 q-13 3-18 12 q-12 8-32-2z" fill="#fff"/><circle cx="46" cy="30" r="2.6" fill="#123a5c"/>',
  wave:'<path d="M4 42 q10-18 24-12 q16 6 10 18 q-4 8-14 5 M4 54 q14-8 28 0 q14 8 28 0" stroke="#a9f0e6" stroke-width="5" fill="none" stroke-linecap="round"/>',
  shell:'<path d="M32 12 a22 22 0 0 1 0 40 a22 22 0 0 1 0-40z" fill="#ffd9c9"/><path d="M32 14 v36 M18 22 q8 12 0 24 M46 22 q-8 12 0 24" stroke="#c97b5a" stroke-width="3" fill="none"/>',
  map:'<path d="M10 16 l14-5 16 5 14-5 v36 l-14 5-16-5-14 5z" fill="#f3e5c3"/><path d="M24 11 v36 M40 16 v36" stroke="#b58a3e" stroke-width="2.5"/><path d="M16 34 q8-10 16-4 q8 5 14-4" stroke="#c2543f" stroke-width="3" fill="none" stroke-dasharray="4 3"/><circle cx="48" cy="24" r="3.4" fill="#c2543f"/>',
  anchor:'<circle cx="32" cy="13" r="6" fill="none" stroke="#dfe9ee" stroke-width="4"/><path d="M32 19 v30 M16 30 h32 M14 40 q2 14 18 14 q16 0 18-14 M14 40 l-3 8 M14 40 l8 3 M50 40 l3 8 M50 40 l-8 3" stroke="#dfe9ee" stroke-width="4.5" fill="none" stroke-linecap="round"/>',
  storm:'<path d="M20 44 a12 12 0 1 1 6-22 a14 14 0 0 1 24 6 a10 10 0 0 1-4 16z" fill="#dfe9ee"/><path d="M34 40 l-8 14 h8 l-5 12 16-18 h-9 l6-8z" fill="#f0b84a"/>',
  compass:'<circle cx="32" cy="32" r="23" fill="#f3e5c3"/><path d="M32 12 l6 20-6 20-6-20z" fill="#c2543f"/><path d="M12 32 l20-6 20 6-20 6z" fill="#2b8aa5"/><circle cx="32" cy="32" r="4" fill="#7a5514"/>',
  star:'<path d="M32 6 l7 18 19 1-15 12 5 19-16-11-16 11 5-19L6 25l19-1z" fill="#ffdf8e"/>',
  horn:'<path d="M10 28 h10 l26-14 v36 L20 36 H10z" fill="#f0b84a"/><path d="M50 22 q8 10 0 20" stroke="#ffe9b0" stroke-width="4" fill="none" stroke-linecap="round"/>',
  fish:'<path d="M8 32 q16-16 34-8 l14-10 q-2 18 0 36 L42 40 q-18 8-34-8z" fill="#7ed491"/><circle cx="22" cy="29" r="3" fill="#0d2138"/>',
  rope:'<path d="M18 6 q14 12 0 24 q-14 12 0 24 M46 6 q-14 12 0 24 q14 12 0 24" stroke="#e8d3a2" stroke-width="5" fill="none" stroke-linecap="round"/>',
  sword:'<path d="M16 48 L46 14 q4-4 6-8 q1 8-4 14 L22 52z" fill="#dfe9ee"/><path d="M12 42 l10 10 M10 56 l8-8" stroke="#f0b84a" stroke-width="5" stroke-linecap="round"/>',
  shield:'<path d="M32 6 l20 7 v16 q0 20-20 29 q-20-9-20-29 V13z" fill="#8ecbff"/><path d="M32 12 v38 M17 18 q15 6 30 0" stroke="#2b6ea5" stroke-width="3.5" fill="none"/>',
  leaf:'<path d="M52 10 q4 30-22 40 q-14 5-20-2 q-2-24 20-34 q12-6 22-4z" fill="#7ed491"/><path d="M14 50 q14-20 34-36" stroke="#2c6e3e" stroke-width="3.5" fill="none"/>',
  sail:'<path d="M34 6 v44 M34 10 q20 8 18 30 H34z" fill="#fff"/><path d="M30 16 q-16 8-14 24 h14z" fill="#cfeef2"/><path d="M12 52 h42 l-6 8 H18z" fill="#8a5a2b"/>',
  moon:'<path d="M42 8 a26 26 0 1 0 14 40 a30 30 0 0 1-14-40z" fill="#ffdf8e"/><circle cx="50" cy="16" r="3" fill="#fff"/>',
  cannon:'<path d="M8 30 h34 l14-8 v16 l-14-2 H8z" fill="#3a3f4a"/><circle cx="20" cy="48" r="9" fill="#8a5a2b"/><circle cx="42" cy="48" r="9" fill="#8a5a2b"/>',
  whale:'<path d="M6 36 q6-20 32-20 q18 0 20 12 l6-8 q3 16-8 24 q-22 12-42 2 q-10-4-8-10z" fill="#5b8fd6"/><circle cx="20" cy="34" r="3" fill="#0d2138"/><path d="M30 14 q0-8 8-10 M38 14 q4-8 12-8" stroke="#a9f0e6" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  aurora:'<path d="M6 44 q14-30 26-32 q14-2 26 20 q-14-12-26-10 q-14 2-26 22z" fill="#3fd0c0" opacity=".85"/><path d="M10 52 q16-24 28-24 q12 0 20 14" stroke="#9a7bff" stroke-width="5" fill="none" stroke-linecap="round"/>',
};
const iconSvg=k=>`<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[k]||ICONS.star}</svg>`;

/* Character art: hand-drawn inline SVG silhouettes, one per creature. */
const ART={
  hero:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="196" rx="66" ry="10" fill="rgba(0,0,0,.35)"/>
    <path d="M40 178 q60 20 120 0 l-14 18 H54z" fill="#8a5a2b"/><path d="M40 178 q60 20 120 0" stroke="#c98f4e" stroke-width="5" fill="none"/>
    <path d="M100 30 v140" stroke="#6b4423" stroke-width="6"/><path d="M104 38 q44 20 40 74 H104z" fill="#f3e5c3"/>
    <path d="M104 38 q44 20 40 74" stroke="#c9a45c" stroke-width="3" fill="none"/>
    <path d="M96 52 q-34 14-30 52 h30z" fill="#cfeef2" opacity=".9"/>
    <circle cx="100" cy="24" r="4" fill="#f0b84a"/>
    <path d="M74 176 q-4-52 8-78 l18-6 18 6 q12 26 8 78z" fill="#14586e"/>
    <path d="M82 98 l18 10 18-10 v22 l-18 10-18-10z" fill="#f0b84a"/>
    <circle cx="100" cy="76" r="19" fill="#f2c49b"/>
    <path d="M80 74 q2-24 20-24 q18 0 20 24 q-8-12-20-12 q-12 0-20 12z" fill="#4a2c14"/>
    <path d="M76 60 q24-14 48 0 l-4 8 q-20-10-40 0z" fill="#7e2b3a"/>
    <circle cx="93" cy="77" r="2.6" fill="#241408"/><circle cx="107" cy="77" r="2.6" fill="#241408"/>
    <path d="M93 88 q7 5 14 0" stroke="#8a4a2b" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M122 104 q26 6 34 30" stroke="#14586e" stroke-width="13" fill="none" stroke-linecap="round"/>
    <circle cx="158" cy="140" r="17" fill="rgba(240,184,74,.28)"/><rect x="148" y="126" width="20" height="28" rx="5" fill="#f0b84a"/>
    <circle cx="158" cy="140" r="7" fill="#fff3c4"/><path d="M152 126 q6-9 12 0" stroke="#7a5514" stroke-width="4" fill="none"/>
    <path d="M78 106 q-22 16-24 42" stroke="#14586e" stroke-width="13" fill="none" stroke-linecap="round"/>
    <rect x="38" y="142" width="30" height="22" rx="3" fill="#f3e5c3" transform="rotate(-14 53 153)"/>
    <path d="M44 152 q8-7 16-2" stroke="#c2543f" stroke-width="2.5" fill="none" stroke-dasharray="3 3"/></svg>`,
  gull:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="192" rx="52" ry="9" fill="rgba(0,0,0,.35)"/>
    <path d="M30 96 q-22-44 14-66 q6 34 34 48z" fill="#dfe9ee"/><path d="M170 96 q22-44-14-66 q-6 34-34 48z" fill="#dfe9ee"/>
    <ellipse cx="100" cy="118" rx="46" ry="58" fill="#ffffff"/><ellipse cx="100" cy="136" rx="32" ry="40" fill="#eef6f8"/>
    <circle cx="100" cy="62" r="30" fill="#fff"/><circle cx="88" cy="58" r="4.5" fill="#c73e37"/><circle cx="112" cy="58" r="4.5" fill="#c73e37"/>
    <path d="M100 66 l-9 26 h18z" fill="#f0b84a"/><path d="M84 172 v14 M116 172 v14 M74 190 h20 M106 190 h20" stroke="#f0b84a" stroke-width="5" stroke-linecap="round"/></svg>`,
  crab:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="192" rx="70" ry="10" fill="rgba(0,0,0,.35)"/>
    <path d="M34 150 l-24 26 M52 162 l-14 28 M166 150 l24 26 M148 162 l14 28" stroke="#b5442f" stroke-width="9" stroke-linecap="round"/>
    <ellipse cx="100" cy="132" rx="64" ry="46" fill="#d95f43"/><ellipse cx="100" cy="120" rx="52" ry="34" fill="#e87a5a"/>
    <path d="M60 108 q40-18 80 0 M56 134 q44-16 88 0" stroke="#b5442f" stroke-width="4" fill="none"/>
    <path d="M42 104 q-34-6-36-38 q26-10 40 12 q8 14-4 26z" fill="#d95f43"/><path d="M158 104 q34-6 36-38 q-26-10-40 12 q-8 14 4 26z" fill="#d95f43"/>
    <path d="M84 92 v-26 M116 92 v-26" stroke="#b5442f" stroke-width="7" stroke-linecap="round"/>
    <circle cx="84" cy="60" r="11" fill="#fff"/><circle cx="116" cy="60" r="11" fill="#fff"/>
    <circle cx="84" cy="62" r="5" fill="#241408"/><circle cx="116" cy="62" r="5" fill="#241408"/></svg>`,
  eel:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="194" rx="58" ry="9" fill="rgba(0,0,0,.35)"/>
    <path d="M62 190 q-24-60 16-84 q44-26 30-70" stroke="#2b8aa5" stroke-width="34" fill="none" stroke-linecap="round"/>
    <path d="M62 190 q-24-60 16-84 q44-26 30-70" stroke="#3fb6cf" stroke-width="18" fill="none" stroke-linecap="round"/>
    <ellipse cx="112" cy="34" rx="26" ry="20" fill="#2b8aa5"/><circle cx="120" cy="30" r="5" fill="#fff3c4"/>
    <path d="M126 44 q10 4 16-2" stroke="#0d3a4a" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M108 16 q-4-12-16-14" stroke="#2b8aa5" stroke-width="5" fill="none"/><circle cx="90" cy="4" r="8" fill="#f0b84a"/><circle cx="90" cy="4" r="15" fill="rgba(240,184,74,.3)"/>
    <circle cx="76" cy="120" r="5" fill="#a9f0e6"/><circle cx="92" cy="92" r="4" fill="#a9f0e6"/><circle cx="66" cy="156" r="4" fill="#a9f0e6"/></svg>`,
  jelly:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="196" rx="46" ry="8" fill="rgba(0,0,0,.3)"/>
    <path d="M52 96 q-8 44 6 84 M78 104 q-4 40 4 78 M104 104 q4 40-2 80 M130 102 q8 42 0 80 M152 92 q10 40 2 76"
      stroke="rgba(201,178,255,.75)" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M34 98 a66 62 0 0 1 132 0 q-16 14-33 2 q-16 14-33 0 q-17 14-33 0 q-17 12-33-2z" fill="rgba(154,123,255,.82)"/>
    <path d="M52 78 a50 44 0 0 1 60-40" stroke="rgba(255,255,255,.65)" stroke-width="9" fill="none" stroke-linecap="round"/>
    <circle cx="82" cy="72" r="5" fill="#2a1a5e"/><circle cx="118" cy="72" r="5" fill="#2a1a5e"/>
    <ellipse cx="100" cy="56" rx="16" ry="10" fill="rgba(255,223,142,.85)"/></svg>`,
  thief:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="194" rx="54" ry="9" fill="rgba(0,0,0,.35)"/>
    <path d="M64 190 q-6-70 12-104 l24-10 24 10 q18 34 12 104z" fill="#3d2a5e"/>
    <path d="M76 86 l24 14 24-14 v30 l-24 14-24-14z" fill="#241640"/>
    <circle cx="100" cy="58" r="22" fill="#d99e73"/>
    <path d="M70 52 q30-30 60 0 l6 10 q-36-14-72 0z" fill="#241640"/>
    <rect x="78" y="52" width="44" height="13" rx="6" fill="#17102c"/>
    <circle cx="90" cy="58" r="3.4" fill="#ffdf8e"/><circle cx="110" cy="58" r="3.4" fill="#ffdf8e"/>
    <path d="M126 100 q30 2 42 26" stroke="#3d2a5e" stroke-width="14" fill="none" stroke-linecap="round"/>
    <rect x="150" y="118" width="36" height="26" rx="3" fill="#f3e5c3" transform="rotate(16 168 131)"/>
    <path d="M156 130 q10-8 22-2" stroke="#c2543f" stroke-width="2.5" fill="none" stroke-dasharray="3 3"/>
    <path d="M74 102 q-26 14-28 44" stroke="#3d2a5e" stroke-width="14" fill="none" stroke-linecap="round"/>
    <path d="M46 146 l-8 26 M46 146 l12 8" stroke="#dfe9ee" stroke-width="5" stroke-linecap="round"/></svg>`,
  turtle:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="194" rx="72" ry="10" fill="rgba(0,0,0,.35)"/>
    <path d="M28 168 q-16 10-8 22 h30z M172 168 q16 10 8 22 h-30z" fill="#2c6e5e"/>
    <path d="M22 168 a80 74 0 0 1 156 0z" fill="#2c6e5e"/><path d="M38 162 a64 58 0 0 1 124 0z" fill="#3a8a72"/>
    <path d="M100 92 l26 22-10 34 h-32 l-10-34z M74 114 l-34 10 12 30 M126 114 l34 10-12 30" fill="none" stroke="#1e4d40" stroke-width="4"/>
    <path d="M62 92 q6-20 24-24 M120 74 q16-14 30-8" stroke="#7ed491" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="168" cy="128" r="19" fill="#3a8a72"/><circle cx="174" cy="124" r="4" fill="#0d2138"/>
    <path d="M176 138 q8 3 12-2" stroke="#1e4d40" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M52 66 l8-16 8 16z M84 52 l8-16 8 16z" fill="#c2543f"/></svg>`,
  kite:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="196" rx="44" ry="8" fill="rgba(0,0,0,.3)"/>
    <path d="M100 178 q-6-30 8-52 M100 178 q14-24 34-34 M100 178 q-20-18-40-22" stroke="#e4574f" stroke-width="5" fill="none"/>
    <path d="M100 16 l52 62-52 62-52-62z" fill="#7e2b3a"/><path d="M100 16 l52 62 H48z" fill="#c2543f"/>
    <path d="M48 78 h104 M100 16 v124" stroke="#f0b84a" stroke-width="4"/>
    <circle cx="84" cy="66" r="6" fill="#fff"/><circle cx="116" cy="66" r="6" fill="#fff"/>
    <circle cx="84" cy="68" r="3" fill="#241408"/><circle cx="116" cy="68" r="3" fill="#241408"/>
    <path d="M84 104 q16 12 32 0 l-6 14 h-20z" fill="#fff"/></svg>`,
  bell:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="194" rx="56" ry="9" fill="rgba(0,0,0,.35)"/>
    <path d="M100 22 v-12" stroke="#7a5514" stroke-width="7" stroke-linecap="round"/><circle cx="100" cy="8" r="7" fill="none" stroke="#c98f2e" stroke-width="5"/>
    <path d="M100 24 q44 8 46 62 l8 62 H46 l8-62 q2-54 46-62z" fill="#b58a3e"/>
    <path d="M66 40 q-12 44-8 96" stroke="rgba(255,243,196,.7)" stroke-width="10" fill="none" stroke-linecap="round"/>
    <path d="M46 148 h108" stroke="#7a5514" stroke-width="8"/>
    <circle cx="82" cy="92" r="6" fill="#241408"/><circle cx="118" cy="92" r="6" fill="#241408"/>
    <path d="M80 122 q20-12 40 0" stroke="#241408" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M58 60 q10 8 4 20 M140 56 q-8 12-2 24" stroke="#2c6e5e" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="100" cy="168" r="13" fill="#7a5514"/></svg>`,
  admiral:`<svg viewBox="0 0 200 210"><ellipse cx="100" cy="194" rx="58" ry="9" fill="rgba(0,0,0,.35)"/>
    <path d="M58 192 q-8-76 10-112 l32-12 32 12 q18 36 10 112z" fill="#5e3a2a"/>
    <path d="M68 80 l32 16 32-16 v34 l-32 16-32-16z" fill="#8a5a3a"/>
    <circle cx="84" cy="128" r="5" fill="#f0b84a"/><circle cx="84" cy="146" r="5" fill="#f0b84a"/><circle cx="116" cy="128" r="5" fill="#f0b84a"/><circle cx="116" cy="146" r="5" fill="#f0b84a"/>
    <circle cx="100" cy="50" r="23" fill="#e8b48c"/>
    <path d="M72 44 q28-26 56 0 l10 12 q-38-16-76 0z" fill="#33231a"/><path d="M88 26 q12-10 24 0" stroke="#f0b84a" stroke-width="5" fill="none"/>
    <path d="M80 66 q20 16 40 0 q-4 22-20 22 q-16 0-20-22z" fill="#6b4a35"/>
    <circle cx="90" cy="50" r="3.4" fill="#241408"/><circle cx="110" cy="50" r="3.4" fill="#241408"/>
    <path d="M132 92 q32 4 44 34" stroke="#5e3a2a" stroke-width="15" fill="none" stroke-linecap="round"/>
    <path d="M176 126 l14-34 M176 126 l-16 6" stroke="#dfe9ee" stroke-width="6" stroke-linecap="round"/>
    <path d="M68 94 q-28 12-32 44" stroke="#5e3a2a" stroke-width="15" fill="none" stroke-linecap="round"/>
    <circle cx="34" cy="146" r="14" fill="none" stroke="#c98f2e" stroke-width="6"/></svg>`,
  leviathan:`<svg viewBox="0 0 240 240"><ellipse cx="120" cy="224" rx="86" ry="11" fill="rgba(0,0,0,.4)"/>
    <path d="M30 210 q-16-90 44-128 q66-42 104 6 q30 38 10 122z" fill="#173a5e"/>
    <path d="M52 206 q-8-72 40-102 q52-32 82 6 q22 30 8 96z" fill="#1f4d78"/>
    <path d="M74 96 l-22-44 34 26z M118 74 l-6-50 30 38z M164 88 l16-44 16 42z" fill="#3fd0c0" opacity=".8"/>
    <circle cx="92" cy="128" r="13" fill="#ffdf8e"/><circle cx="92" cy="128" r="6" fill="#241408"/>
    <circle cx="152" cy="122" r="10" fill="#ffdf8e"/><circle cx="152" cy="122" r="4.6" fill="#241408"/>
    <path d="M66 168 q56 34 112 2 l-10 26 q-46 22-92-2z" fill="#0a1626"/>
    <path d="M78 176 l8 18 9-14 M104 184 l8 18 9-15 M130 185 l8 17 9-15 M154 178 l8 15 8-13" fill="#fff"/>
    <path d="M40 150 q-30 8-34 40 M204 146 q28 12 28 44" stroke="#173a5e" stroke-width="17" fill="none" stroke-linecap="round"/>
    <circle cx="70" cy="108" r="4" fill="#a9f0e6"/><circle cx="182" cy="104" r="4" fill="#a9f0e6"/><circle cx="128" cy="92" r="3.4" fill="#fff"/>
    <path d="M96 60 q24-18 48-4" stroke="#f0b84a" stroke-width="4" fill="none" stroke-dasharray="5 5"/></svg>`,
};

/* ---------------- run state ---------------- */
const $=s=>document.querySelector(s);
let G=null;
function newRun(){
  G={screen:'title',hp:72,maxHp:72,gold:60,floor:0,
     deck:[...Array(5)].map(()=>mkCard('harpoon'))
        .concat([...Array(4)].map(()=>mkCard('lantern')),[mkCard('gull'),mkCard('chart')]),
     relics:[],potions:[null,null],map:null,at:null,visited:new Set(),walked:new Set(),
     combat:null,reward:null,shop:null,event:null,log:'',kills:0,seed};
}
function hasRelic(id){return G.relics.includes(id)}
function gainGold(n){if(hasRelic('hook'))n=Math.round(n*1.25);G.gold+=n;return n}
function heal(n){G.hp=clamp(G.hp+n,0,G.maxHp)}
function gainRelic(id){if(!hasRelic(id)){G.relics.push(id);
  if(id==='compassrose'){G.maxHp+=10;heal(10)}}}
function randomRelic(){const left=Object.keys(RELICS).filter(r=>!hasRelic(r));
  return left.length?pick(left):null}
function randomPotion(){return pick(Object.keys(POTIONS))}
function rewardCards(n){const out=[];const seen=new Set();
  while(out.length<n){const roll=R();
    const pool=REWARD_POOL.filter(k=>roll<0.62?CARDS[k].rar==='common':roll<0.9?CARDS[k].rar==='uncommon':CARDS[k].rar==='rare');
    const id=pick(pool.length?pool:REWARD_POOL);
    if(seen.has(id))continue;seen.add(id);out.push(mkCard(id))}return out}

/* ---------------- the chart (map) ----------------
   8 rows of islands, then the boss. Each node links to 1-2 nodes in the
   next row; you may only sail along a drawn route. */
const NODE_META={
  combat:{icon:'⚔️',label:'Battle'},elite:{icon:'💀',label:'Elite'},
  rest:{icon:'🏕️',label:'Harbour'},shop:{icon:'🪙',label:'Trader'},
  event:{icon:'❓',label:'Strange Isle'},treasure:{icon:'🧰',label:'Cache'},
  boss:{icon:'🐋',label:'Vesskar'}};
function genMap(){
  const rows=[];const ROWS=8;
  for(let r=0;r<ROWS;r++){
    const n=r===0?3:ri(3,4);const row=[];
    for(let i=0;i<n;i++){
      let type='combat';
      if(r===0)type='combat';
      else if(r===3)type=pick(['treasure','event','combat']);
      else if(r===6)type=pick(['rest','shop','elite','combat']);
      else if(r===7)type=pick(['rest','elite','shop']);
      else{const roll=R();
        type=roll<0.44?'combat':roll<0.58?'event':roll<0.7?'elite':roll<0.82?'rest':roll<0.93?'shop':'treasure'}
      row.push({id:r+'-'+i,row:r,col:i,type,x:0,y:0,next:[]});
    }
    rows.push(row);
  }
  rows.push([{id:'boss',row:ROWS,col:0,type:'boss',x:0,y:0,next:[]}]);
  for(let r=0;r<ROWS;r++){
    const cur=rows[r],nxt=rows[r+1];
    cur.forEach((node,i)=>{
      const frac=nxt.length===1?0:(i/(cur.length-1))*(nxt.length-1);
      const near=[...nxt.keys()].sort((a,b)=>Math.abs(a-frac)-Math.abs(b-frac));
      node.next=[nxt[near[0]].id];
      if(nxt.length>1&&R()<0.55&&near[1]!==undefined)node.next.push(nxt[near[1]].id);
    });
    // every next-row node must be reachable from somewhere
    nxt.forEach((node,j)=>{
      if(!cur.some(c=>c.next.includes(node.id))){
        const frac=cur.length===1?0:(j/Math.max(1,nxt.length-1))*(cur.length-1);
        const src=cur[Math.round(frac)];src.next.push(node.id);
      }});
  }
  const W=1180,H=584;
  rows.forEach((row,r)=>row.forEach((node,i)=>{
    node.x=row.length===1?W/2:140+(W-280)*(i/(row.length-1))+ri(-30,30);
    node.y=H-44-(H-92)*(r/ROWS);
  }));
  return {rows,byId:Object.fromEntries(rows.flat().map(n=>[n.id,n]))};
}
function openNodes(){
  if(!G.at)return G.map.rows[0].map(n=>n.id);
  return G.map.byId[G.at].next;
}

/* ---------------- chrome: top bar, hints, floaters ---------------- */
function renderTop(){
  const relics=G.relics.map(r=>`<span class="relic" title="${RELICS[r].name} — ${RELICS[r].desc}">${RELICS[r].icon}</span>`).join('');
  const pots=G.potions.map((p,i)=>p
    ?`<span class="potion" data-potion="${i}" title="${POTIONS[p].name} — ${POTIONS[p].desc} (click to use)">${POTIONS[p].icon}</span>`
    :`<span class="potion empty" title="Empty potion slot">·</span>`).join('');
  $('#topbar').innerHTML=`
    <span class="brand">✦ Salt &amp; Starlight Atlas</span>
    <span class="stat">❤️ ${G.hp}<small>/${G.maxHp}</small>
      <span class="hpbar"><i style="width:${100*G.hp/G.maxHp}%"></i></span></span>
    <span class="stat">🪙 ${G.gold} <small>gold</small></span>
    <span class="stat">🗺️ <small>Row</small> ${Math.min(G.floor+1,9)}<small>/9</small></span>
    <span class="stat">🃏 ${G.deck.length} <small>cards in deck</small></span>
    <span class="spacer"></span>
    <span class="relicrow">${relics}</span>
    <span class="relicrow">${pots}</span>
    <button class="btn ghost small" id="deckBtn">Deck (D)</button>
    <button class="btn ghost small" id="mapBtn">Chart (M)</button>`;
  $('#deckBtn').onclick=()=>showDeck(G.deck,'Your deck',`${G.deck.length} cards — this is the deck you draw from in battle.`);
  $('#mapBtn').onclick=()=>{if(G.screen!=='title'&&G.screen!=='map'&&G.map){lastScreen=G.screen;renderMap(true)}};
  document.querySelectorAll('[data-potion]').forEach(el=>el.onclick=()=>usePotion(+el.dataset.potion));
}
function setHints(html){$('#hintbar').innerHTML=html}
function floater(x,y,text,color){
  const el=document.createElement('div');el.className='floater';el.textContent=text;
  el.style.left=x+'px';el.style.top=y+'px';el.style.color=color||'#ffd9d4';
  $('#floaters').appendChild(el);setTimeout(()=>el.remove(),1100);
}
function floaterOver(sel,text,color){
  const el=$(sel);if(!el)return;const r=el.getBoundingClientRect();
  floater(r.left+r.width/2+(Math.random()*40-20),r.top+r.height*0.32,text,color);
}
function makeStars(){
  const box=$('#stars');let html='';
  const sr=mulberry32(12345);
  for(let i=0;i<150;i++){const s=sr()*2.2+0.6;
    html+=`<i style="left:${sr()*100}%;top:${sr()*72}%;width:${s}px;height:${s}px;animation-delay:${sr()*3}s"></i>`}
  box.innerHTML=html;
}

/* ---------------- card rendering ---------------- */
function cardHtml(c,opts){
  opts=opts||{};const def=CARDS[c.id];const f=fxOf(c);
  const rar=def.rar==='rare'?'◆◆◆':def.rar==='uncommon'?'◆◆':def.rar==='common'?'◆':'';
  return `<div class="card ${def.type} ${opts.cls||''}" ${opts.attrs||''}
      ${opts.style?`style="${opts.style}"`:''} title="${def.name} — ${def.type}">
    <div class="cost">${def.cost}</div>
    <div class="cname">${cardName(c)}</div>
    <div class="cart">${iconSvg(def.icon)}</div>
    <div class="ctype">${def.type}</div>
    <div class="ctext">${def.text(f)}</div>
    <div class="rar" style="color:#b58a3e">${rar}</div>
    ${opts.key?`<div class="key">${opts.key}</div>`:''}
  </div>`;
}
function showDeck(cards,title,sub){
  const sorted=[...cards].sort((a,b)=>CARDS[a.id].cost-CARDS[b.id].cost||cardName(a).localeCompare(cardName(b)));
  const ov=$('#overlay');ov.hidden=false;
  ov.innerHTML=`<div class="sheet"><h2>${title}</h2><div class="sub">${sub}</div>
    <div class="deckgrid">${sorted.map(c=>cardHtml(c,{cls:'static'})).join('')||'<p>No cards.</p>'}</div>
    <div class="closeRow"><button class="btn" id="closeOv">Close (Esc)</button></div></div>`;
  $('#closeOv').onclick=()=>{ov.hidden=true;ov.innerHTML=''};
  ov.onclick=e=>{if(e.target===ov){ov.hidden=true;ov.innerHTML=''}};
}

/* ---------------- combat ---------------- */
function spawnEnemy(id,row){
  const def=ENEMIES[id];
  const hp=ri(def.hp[0],def.hp[1])+Math.floor(row*1.2);
  return {id,name:def.name,art:def.art,hp,maxHp:hp,block:0,str:0,
    vuln:0,weak:0,poison:0,pattern:def.pattern,moveIdx:ri(0,def.pattern.length-1),
    gold:def.gold,elite:!!def.elite,boss:!!def.boss,dead:false};
}
function startCombat(kind){
  const row=G.floor;let ids=[];
  if(kind==='boss')ids=['boss'];
  else if(kind==='elite')ids=[pick(ELITE_POOL)];
  else{
    const n=row<1?ri(1,2):row<4?ri(2,3):ri(2,3);
    for(let i=0;i<n;i++)ids.push(pick(NORMAL_POOL));
    if(ids.filter(x=>x==='turtle').length>1)ids[ids.lastIndexOf('turtle')]='gull';
  }
  const C=G.combat={kind,enemies:ids.map(id=>spawnEnemy(id,row)),
    draw:shuffle(G.deck.map(c=>({...c}))),hand:[],discard:[],exhaust:[],
    energy:3,block:0,str:0,dex:0,regen:0,thorns:0,vuln:0,weak:0,poison:0,
    turn:0,selected:-1,busy:false,over:false};
  if(hasRelic('oilskin'))C.block+=8;
  if(hasRelic('whetstone'))C.str+=1;
  if(hasRelic('bellrope'))C.enemies.forEach(e=>e.vuln+=1);
  G.screen='combat';
  G.log=kind==='boss'?'Vesskar rises. Finish the chart — or be erased from it.'
    :kind==='elite'?'An elite guards these waters. Riches, if you survive.'
    :'Sails up. Read their intents, then play your hand.';
  beginTurn(true);
}
function drawCards(n){
  const C=G.combat;
  for(let i=0;i<n;i++){
    if(C.hand.length>=10)return;
    if(!C.draw.length){if(!C.discard.length)return;
      C.draw=shuffle(C.discard);C.discard=[]}
    C.hand.push(C.draw.pop());
  }
}
function beginTurn(first){
  const C=G.combat;C.turn++;C.selected=-1;
  C.block=0;
  C.energy=3+(first&&hasRelic('sextant')?1:0);
  if(C.regen>0&&!first)heal(C.regen);
  if(C.poison>0){G.hp-=C.poison;floaterOver('#heroFig','-'+C.poison+' ☠','#b7f0a0');C.poison--}
  if(checkDeath())return;
  drawCards(5+(first&&hasRelic('starjar')?1:0));
  renderCombat();
}
function intentOf(e){
  const m=e.pattern[e.moveIdx%e.pattern.length];
  const atk=n=>Math.max(0,Math.floor((n+e.str)*(e.weak>0?0.75:1)));
  if(m.k==='atk')return{cls:'',icon:'⚔️',label:`Attack ${atk(m.n)}`,move:m};
  if(m.k==='atk2')return{cls:'',icon:'⚔️',label:`Attack ${atk(m.n)}×${m.hits}`,move:m};
  if(m.k==='block')return{cls:'def',icon:'🛡️',label:`Block ${m.n}`,move:m};
  if(m.k==='buff')return{cls:'buff',icon:'⬆️',label:`Strength +${m.str}`,move:m};
  if(m.k==='heal')return{cls:'def',icon:'💚',label:`Heal ${m.n}`,move:m};
  const names={weak:'Weak',vuln:'Exposed',poison:'Salt-Rot'};
  return{cls:'buff',icon:'☠️',label:`${names[m.what]} ${m.n}`,move:m};
}
function statusChips(o,isPlayer){
  const chips=[];
  if(o.block>0)chips.push(`<span class="chip block">🛡️ ${o.block} Block</span>`);
  if(o.str>0)chips.push(`<span class="chip good">💪 ${o.str} Strength</span>`);
  if(isPlayer&&o.dex>0)chips.push(`<span class="chip good">🪶 ${o.dex} Dexterity</span>`);
  if(isPlayer&&o.regen>0)chips.push(`<span class="chip good">🌿 ${o.regen} Regen</span>`);
  if(isPlayer&&o.thorns>0)chips.push(`<span class="chip good">🐚 ${o.thorns} Thorns</span>`);
  if(o.vuln>0)chips.push(`<span class="chip bad">🎯 ${o.vuln} Exposed</span>`);
  if(o.weak>0)chips.push(`<span class="chip bad">🌀 ${o.weak} Weak</span>`);
  if(o.poison>0)chips.push(`<span class="chip bad">☠ ${o.poison} Salt-Rot</span>`);
  return chips.join('');
}
function fighterHtml(e,i){
  const it=intentOf(e);
  return `<div class="fighter ${e.boss?'boss':''} ${e.dead?'dead':''}" id="enemy-${i}" data-enemy="${i}"
      style="right:${e.boss?64:36+i*248}px">
    <div class="intent ${it.cls}" title="Intent: what ${e.name} will do next">${it.icon} ${it.label}</div>
    <div class="art">${ART[e.art]}</div>
    <div class="name">${e.name}</div>
    <div class="ehp hpbar" style="width:178px"><i style="width:${100*Math.max(0,e.hp)/e.maxHp}%"></i></div>
    <div style="font-weight:800;text-shadow:0 2px 4px #000">❤️ ${Math.max(0,e.hp)}/${e.maxHp}</div>
    <div class="chips">${statusChips(e,false)}</div>
  </div>`;
}
function renderCombat(){
  const C=G.combat;renderTop();
  const n=C.hand.length;
  const hand=C.hand.map((c,i)=>{
    const def=CARDS[c.id];const mid=(n-1)/2;
    const rot=(i-mid)*4.2, lift=Math.abs(i-mid)*7;
    const playable=def.cost<=C.energy&&!C.busy;
    return cardHtml(c,{key:i+1,attrs:`data-hand="${i}"`,
      cls:(playable?'':'unplayable ')+(C.selected===i?'selected':''),
      style:`transform:rotate(${rot}deg) translateY(${lift}px);z-index:${i+1}`});
  }).join('');
  $('#screen').innerHTML=`<div class="combat">
    <div class="arena"><div class="sealine"></div>
      <div class="turnbanner">${C.kind==='boss'?'🐋 Final Battle':C.kind==='elite'?'💀 Elite Battle':'⚔️ Battle'} · Turn ${C.turn}</div>
      ${G.log?`<div class="logline">${G.log}</div>`:''}
      <div class="fighter" id="heroFig" style="left:52px">
        <div class="art">${ART.hero}</div>
        <div class="name">Wren Halloway, Cartographer</div>
        <div class="ehp hpbar" style="width:178px"><i style="width:${100*G.hp/G.maxHp}%"></i></div>
        <div style="font-weight:800;text-shadow:0 2px 4px #000">❤️ ${G.hp}/${G.maxHp}</div>
        <div class="chips">${statusChips(C,true)}</div>
      </div>
      ${C.enemies.map(fighterHtml).join('')}
    </div>
    <div class="handzone">
      <div class="energy" title="Energy: spend it to play cards. Refills each turn.">
        <div class="num">${C.energy}<span style="font-size:19px">/3</span></div><div class="cap">ENERGY</div></div>
      <div class="pile draw" id="drawPile" title="Draw pile — click to view"><div class="n">${C.draw.length}</div><div class="cap">DRAW</div></div>
      <div class="pile discard" id="discardPile" title="Discard pile — click to view"><div class="n">${C.discard.length}</div><div class="cap">DISCARD</div></div>
      <div class="hand">${hand||'<div style="color:#bfe3ec;font-family:var(--serif);font-style:italic;padding-bottom:90px">Your hand is empty — end the turn.</div>'}</div>
      <button class="btn endturn" id="endTurn" ${C.busy?'disabled':''}>End Turn ⏎</button>
    </div></div>`;
  setHints(C.selected>=0
    ?'Now click a highlighted enemy to strike — or press <kbd>Esc</kbd> to put the card back.'
    :'<span><kbd>1</kbd>–<kbd>9</kbd> or click: play a card</span><span><kbd>Enter</kbd>: end turn</span><span>⚔️ above an enemy = its <b>intent</b> next turn</span>');
  document.querySelectorAll('[data-hand]').forEach(el=>el.onclick=()=>clickCard(+el.dataset.hand));
  document.querySelectorAll('[data-enemy]').forEach(el=>{
    const e=C.enemies[+el.dataset.enemy];
    if(C.selected>=0&&!e.dead){el.classList.add('targetable');
      el.onclick=()=>playCard(C.selected,+el.dataset.enemy)}
  });
  $('#endTurn').onclick=endTurn;
  $('#drawPile').onclick=()=>showDeck(C.draw,'Draw pile',`${C.draw.length} cards left to draw this shuffle.`);
  $('#discardPile').onclick=()=>showDeck(C.discard,'Discard pile',`${C.discard.length} cards. Shuffled back in when the draw pile runs out.`);
}
function needsTarget(c){
  const f=fxOf(c);const def=CARDS[c.id];
  return (def.type==='attack'&&!f.aoe)||f.vuln!==undefined&&!f.aoe&&def.type==='skill';
}
function clickCard(i){
  const C=G.combat;if(C.busy||C.over)return;
  const c=C.hand[i];if(!c)return;
  if(CARDS[c.id].cost>C.energy){G.log='Not enough Energy for that card.';renderCombat();return}
  if(C.selected===i){C.selected=-1;renderCombat();return}
  const alive=C.enemies.filter(e=>!e.dead);
  if(needsTarget(c)&&alive.length>1){C.selected=i;renderCombat();return}
  playCard(i,alive.length?C.enemies.indexOf(alive[0]):-1);
}
function damageEnemy(e,raw){
  let dmg=raw;
  if(e.vuln>0)dmg=Math.floor(dmg*1.5);
  const blocked=Math.min(e.block,dmg);e.block-=blocked;dmg-=blocked;
  e.hp-=dmg;
  const idx=G.combat.enemies.indexOf(e);
  floaterOver('#enemy-'+idx,'-'+(dmg+blocked)+(blocked?' 🛡️':''),'#ffd9d4');
  const el=$('#enemy-'+idx);if(el){el.classList.remove('hit');void el.offsetWidth;el.classList.add('hit')}
  if(e.hp<=0&&!e.dead){e.dead=true;G.kills++}
  return dmg;
}
function damagePlayer(raw){
  const C=G.combat;let dmg=raw;
  if(C.vuln>0)dmg=Math.floor(dmg*1.5);
  const blocked=Math.min(C.block,dmg);C.block-=blocked;dmg-=blocked;
  G.hp-=dmg;
  floaterOver('#heroFig',dmg>0?'-'+dmg:'Blocked!','#ffb3ab');
  const el=$('#heroFig');if(el){el.classList.remove('hit');void el.offsetWidth;el.classList.add('hit')}
}
function playCard(i,targetIdx){
  const C=G.combat;const c=C.hand[i];if(!c)return;
  const def=CARDS[c.id];const f=fxOf(c);
  if(def.cost>C.energy)return;
  C.energy-=def.cost;C.selected=-1;
  C.hand.splice(i,1);
  (f.exhaust?C.exhaust:C.discard).push(c);
  const targets=f.aoe?C.enemies.filter(e=>!e.dead)
    :(targetIdx>=0&&C.enemies[targetIdx]&&!C.enemies[targetIdx].dead?[C.enemies[targetIdx]]:[]);
  if(f.dmg)for(const e of targets)for(let h=0;h<(f.hits||1);h++)
    if(!e.dead)damageEnemy(e,Math.max(0,f.dmg+C.str-(C.weak>0?Math.ceil((f.dmg+C.str)*0.25):0)));
  for(const e of targets){
    if(f.vuln)e.vuln+=f.vuln;
    if(f.weak)e.weak+=f.weak;
    if(f.poison)e.poison+=f.poison;
  }
  if(f.block){C.block+=f.block+C.dex;floaterOver('#heroFig','+'+(f.block+C.dex)+' 🛡️','#cfe9ff')}
  if(f.str){C.str+=f.str;floaterOver('#heroFig','+'+f.str+' 💪','#a9f0e6')}
  if(f.dex)C.dex+=f.dex;
  if(f.regen)C.regen+=f.regen;
  if(f.thorns)C.thorns+=f.thorns;
  if(f.energy)C.energy+=f.energy;
  if(f.heal){heal(f.heal);floaterOver('#heroFig','+'+f.heal+' ❤️','#b7f0a0')}
  if(f.selfDmg)G.hp-=f.selfDmg;
  if(f.draw)drawCards(f.draw);
  G.log=`Played ${cardName(c)}.`;
  if(checkDeath())return;
  if(C.enemies.every(e=>e.dead))return winCombat();
  renderCombat();
}
function endTurn(){
  const C=G.combat;if(C.busy||C.over)return;
  C.busy=true;C.selected=-1;
  C.discard.push(...C.hand);C.hand=[];
  renderCombat();
  let delay=350;
  for(const e of C.enemies){
    if(e.dead)continue;
    setTimeout(()=>enemyAct(e),delay);delay+=620;
  }
  setTimeout(()=>{
    if(G.screen!=='combat'||C.over)return;
    C.enemies.forEach(e=>{e.block=0;
      if(e.vuln>0)e.vuln--;if(e.weak>0)e.weak--});
    if(C.vuln>0)C.vuln--;if(C.weak>0)C.weak--;
    C.busy=false;G.log='';
    beginTurn(false);
  },delay+250);
}
function enemyAct(e){
  const C=G.combat;if(C.over||e.dead)return;
  if(e.poison>0){e.hp-=e.poison;floaterOver('#enemy-'+C.enemies.indexOf(e),'-'+e.poison+' ☠','#b7f0a0');e.poison--;
    if(e.hp<=0){e.dead=true;G.kills++;renderCombat();
      if(C.enemies.every(x=>x.dead))winCombat();return}}
  const m=e.pattern[e.moveIdx%e.pattern.length];e.moveIdx++;
  const atk=n=>Math.max(0,Math.floor((n+e.str)*(e.weak>0?0.75:1)));
  if(m.k==='atk'||m.k==='atk2'){
    const hits=m.k==='atk2'?m.hits:1;
    for(let h=0;h<hits;h++){damagePlayer(atk(m.n));
      if(C.thorns>0&&!e.dead){e.hp-=C.thorns;
        floaterOver('#enemy-'+C.enemies.indexOf(e),'-'+C.thorns+' 🐚','#ffe9b0');
        if(e.hp<=0){e.dead=true;G.kills++}}}
    G.log=`${e.name} attacks!`;
  }else if(m.k==='block'){e.block+=m.n;G.log=`${e.name} braces behind ${m.n} Block.`}
  else if(m.k==='buff'){e.str+=m.str;G.log=`${e.name} grows stronger (+${m.str} Strength).`}
  else if(m.k==='heal'){e.hp=Math.min(e.maxHp,e.hp+m.n);G.log=`${e.name} mends itself for ${m.n}.`}
  else if(m.k==='debuff'){
    if(m.what==='weak')C.weak+=m.n;
    if(m.what==='vuln')C.vuln+=m.n;
    if(m.what==='poison')C.poison+=m.n;
    G.log=`${e.name} afflicts you: ${{weak:'Weak',vuln:'Exposed',poison:'Salt-Rot'}[m.what]} ${m.n}.`;
  }
  renderCombat();
  if(checkDeath())return;
  if(C.enemies.every(x=>x.dead))winCombat();
}
function checkDeath(){
  if(G.hp<=0&&G.screen!=='dead'){G.hp=0;G.combat&&(G.combat.over=true);renderDead();return true}
  return false;
}
function winCombat(){
  const C=G.combat;if(C.over)return;C.over=true;
  const gold=C.enemies.reduce((s,e)=>s+ri(e.gold[0],e.gold[1]),0);
  const gained=gainGold(gold);
  if(hasRelic('pearl'))heal(4);
  G.reward={gold:gained,cards:rewardCards(3),
    relic:(C.kind==='elite')?randomRelic():null,
    potion:R()<0.35?randomPotion():null,kind:C.kind};
  setTimeout(()=>{if(C.kind==='boss')renderVictory();else renderReward()},650);
}
function usePotion(i){
  const p=G.potions[i];if(!p)return;
  if(G.screen!=='combat'&&p!=='tonic'){return}
  G.potions[i]=null;
  const C=G.combat;
  if(p==='tonic'){heal(12);floaterOver('#heroFig','+12 ❤️','#b7f0a0')}
  if(p==='mist'&&C){C.block+=12;floaterOver('#heroFig','+12 🛡️','#cfe9ff')}
  if(p==='surge'&&C){C.energy+=2;drawCards(2)}
  if(p==='flare'&&C){const alive=C.enemies.filter(e=>!e.dead);
    if(alive.length){const e=pick(alive);damageEnemy(e,14);
      if(C.enemies.every(x=>x.dead)){renderCombat();return winCombat()}}}
  if(G.screen==='combat')renderCombat();else renderTop();
}

/* ---------------- screens ---------------- */
function renderTitle(){
  G.screen='title';renderTop();
  $('#screen').innerHTML=`<div class="titlewrap">
    <div style="font-size:30px">✦ 🧭 ✦</div>
    <h1>Salt <span class="amp">&amp;</span> Starlight<br>Atlas</h1>
    <p class="sub">You are Wren Halloway, cartographer of the salt sea. Sail nine rows of
      starlit islands, grow a deck of charts, tides and lantern-light, and chart the
      one thing no map has ever held: <b>Vesskar, the Unmapped Leviathan</b>.</p>
    <div class="howto">
      <div class="box"><h3>🗺️ Chart your route</h3><p>Pick your path across the map — battles,
        elites, harbours, traders and strange isles. Every route ends at the boss.
        Die, and the run is over.</p></div>
      <div class="box"><h3>🃏 Play your hand</h3><p>Each turn you draw 5 cards and get
        <b>3 Energy</b>. Attacks, Block, Salt-Rot, Exposed, Weak — build combos as your
        deck grows with every victory.</p></div>
      <div class="box"><h3>⚔️ Read their intents</h3><p>The badge above each enemy is exactly
        what it will do next: attack for how much, block, buff or curse. Plan around it.</p></div>
    </div>
    <button class="btn" id="startBtn">⛵ Set Sail — New Run</button>
    <div class="seedline">Mouse or keyboard: <kbd>1</kbd>–<kbd>9</kbd> play cards · <kbd>Enter</kbd> end turn ·
      <kbd>D</kbd> deck · <kbd>M</kbd> chart · seed ${seed}</div>
  </div>`;
  setHints('A complete roguelike deckbuilder in one page — no downloads, works offline.');
  $('#startBtn').onclick=()=>{G.map=genMap();renderMap(false)};
}
function renderMap(viewOnly){
  G.screen='map';renderTop();
  const open=new Set(openNodes());
  const nodes=G.map.rows.flat();
  const edges=nodes.flatMap(n=>n.next.map(id=>{
    const t=G.map.byId[id];
    const walked=G.walked.has(n.id+'>'+id);
    return `<path class="edge ${walked?'walked':''}" d="M${n.x} ${n.y} Q${(n.x+t.x)/2} ${(n.y+t.y)/2-14} ${t.x} ${t.y}"/>`;
  })).join('');
  const circles=nodes.map(n=>{
    const meta=NODE_META[n.type];
    const cls=n.id===G.at?'now':G.visited.has(n.id)?'done':open.has(n.id)&&!viewOnly?'open':'locked';
    const r=n.type==='boss'?33:23;
    return `<g class="node ${cls} ${n.type==='boss'?'boss':''}" data-node="${n.id}">
      <circle class="face" cx="${n.x}" cy="${n.y}" r="${r}"/>
      <text x="${n.x}" y="${n.y+1}">${meta.icon}</text>
      <text class="lbl" x="${n.x}" y="${n.y+r+13}">${meta.label}</text></g>`;
  }).join('');
  $('#screen').innerHTML=`<div class="mapwrap">
    <h2>🗺️ The Salt Sea Chart</h2>
    <div class="mapsub">${viewOnly?'Your route so far, in gold. Close with the button below.'
      :G.at?'Choose the next island along a dashed route.':'Choose your first island to begin the run.'}
      The boss waits at the top — the run ends there, one way or the other.</div>
    <svg id="mapsvg" viewBox="0 0 1180 584" preserveAspectRatio="xMidYMid meet">${edges}${circles}</svg>
    <div class="legend">${Object.values(NODE_META).map(m=>`<span>${m.icon} ${m.label}</span>`).join('')}
      ${viewOnly?'<button class="btn small" id="backBtn">Back</button>':''}</div>
  </div>`;
  setHints(viewOnly?'Press <kbd>Esc</kbd> or Back to return.'
    :'Gold-ringed islands are reachable. Elites 💀 pay relics; harbours 🏕️ heal or upgrade.');
  if(viewOnly)$('#backBtn').onclick=()=>resumeScreen();
  document.querySelectorAll('[data-node]').forEach(el=>el.onclick=()=>{
    const id=el.dataset.node;
    if(viewOnly||!open.has(id))return;
    sailTo(id);
  });
}
let lastScreen='title';
function resumeScreen(){
  if(lastScreen==='combat'&&G.combat&&!G.combat.over)return renderCombat();
  if(lastScreen==='reward')return renderReward();
  if(lastScreen==='rest')return renderRest();
  if(lastScreen==='shop')return renderShop();
  if(lastScreen==='event')return renderEvent();
  if(lastScreen==='treasure')return renderTreasure();
  renderMap(false);
}
function sailTo(id){
  const node=G.map.byId[id];
  if(G.at)G.walked.add(G.at+'>'+id);
  G.at=id;G.visited.add(id);G.floor=node.row;
  if(node.type==='combat'||node.type==='elite'||node.type==='boss')startCombat(node.type);
  else if(node.type==='rest')renderRest();
  else if(node.type==='shop')renderShop();
  else if(node.type==='event')renderEvent();
  else if(node.type==='treasure')renderTreasure();
}
function afterNode(){lastScreen='map';renderMap(false)}
function renderReward(){
  G.screen='reward';lastScreen='reward';renderTop();
  const r=G.reward;
  const extras=[r.relic?`<div style="font-size:17px">Relic found: <span class="relic" style="display:inline-grid;vertical-align:middle">${RELICS[r.relic].icon}</span>
      <b style="color:var(--gold2)">${RELICS[r.relic].name}</b> — ${RELICS[r.relic].desc}</div>`:'',
    r.potion?`<div style="font-size:17px">Potion found: ${POTIONS[r.potion].icon} <b style="color:var(--gold2)">${POTIONS[r.potion].name}</b> — ${POTIONS[r.potion].desc}</div>`:''].join('');
  $('#screen').innerHTML=`<div class="centerwrap">
    <h2>${r.kind==='elite'?'💀 Elite Slain!':'⚓ Victory!'}</h2>
    <p class="flavor">The water settles. You ink the island onto your chart and salvage
      <b style="color:var(--gold)">🪙 ${r.gold} gold</b>.</p>
    ${extras}
    <div style="font-family:var(--serif);font-size:20px;color:var(--gold2)">Add one card to your deck:</div>
    <div class="rewardRow">${r.cards.map((c,i)=>cardHtml(c,{attrs:`data-reward="${i}"`,key:i+1})).join('')}</div>
    <button class="btn ghost" id="skipBtn">Skip — keep the deck lean</button>
  </div>`;
  setHints('Click a card (or press <kbd>1</kbd>–<kbd>3</kbd>) to add it to your deck forever, or skip.');
  const take=c=>{
    if(c)G.deck.push(c);
    if(r.relic)gainRelic(r.relic);
    if(r.potion){const slot=G.potions.indexOf(null);if(slot>=0)G.potions[slot]=r.potion}
    G.reward=null;afterNode();
  };
  document.querySelectorAll('[data-reward]').forEach(el=>el.onclick=()=>take(r.cards[+el.dataset.reward]));
  $('#skipBtn').onclick=()=>take(null);
  G._rewardTake=take;
}
function renderRest(){
  G.screen='rest';renderTop();
  const upgradable=G.deck.filter(c=>!c.up);
  $('#screen').innerHTML=`<div class="centerwrap">
    <h2>🏕️ A Quiet Harbour</h2>
    <p class="flavor">Lanterns, hot tea, and a flat rock to spread your charts on.
      Rest here — but only one way.</p>
    <div class="choiceRow">
      <div class="choice" id="restHeal"><div class="big">🛏️</div><h3>Rest</h3>
        <p>Heal <b>${Math.round(G.maxHp*0.3)} HP</b> (30% of max).<br>Currently ${G.hp}/${G.maxHp}.</p></div>
      <div class="choice" id="restUp"><div class="big">✒️</div><h3>Annotate a Chart</h3>
        <p>Upgrade one card in your deck, permanently.<br>${upgradable.length} cards can be improved.</p></div>
    </div></div>`;
  setHints('Harbour: heal, or make one card stronger for the rest of the run.');
  $('#restHeal').onclick=()=>{heal(Math.round(G.maxHp*0.3));afterNode()};
  $('#restUp').onclick=()=>{
    if(!upgradable.length)return;
    const ov=$('#overlay');ov.hidden=false;
    ov.innerHTML=`<div class="sheet"><h2>✒️ Upgrade which card?</h2>
      <div class="sub">The upgraded version is shown. Click to annotate it.</div>
      <div class="deckgrid">${upgradable.map((c,i)=>{
        const preview={...c,up:true};
        return cardHtml(preview,{attrs:`data-up="${i}"`})}).join('')}</div>
      <div class="closeRow"><button class="btn ghost" id="cancelUp">Never mind</button></div></div>`;
    document.querySelectorAll('[data-up]').forEach(el=>el.onclick=()=>{
      upgradable[+el.dataset.up].up=true;ov.hidden=true;ov.innerHTML='';afterNode()});
    $('#cancelUp').onclick=()=>{ov.hidden=true;ov.innerHTML=''};
  };
}
function renderShop(){
  G.screen='shop';renderTop();
  if(!G.shop||G.shop.node!==G.at){
    G.shop={node:G.at,cards:rewardCards(3).map(c=>({card:c,price:ri(45,85),sold:false})),
      relic:randomRelic(),relicPrice:150,potion:randomPotion(),potionPrice:45,removePrice:60,removed:false};
  }
  const s=G.shop;
  $('#screen').innerHTML=`<div class="centerwrap">
    <h2>🪙 The Salt Trader</h2>
    <p class="flavor">“Charts, charms and bottled weather, captain. You have
      <b style="color:var(--gold)">🪙 ${G.gold}</b>.”</p>
    <div class="shopgrid">
      ${s.cards.map((it,i)=>`<div class="shopitem ${it.sold?'sold':''}">
        ${cardHtml(it.card,{attrs:`data-buy="${i}"`})}
        <div class="price">${it.sold?'Sold':'🪙 '+it.price}</div></div>`).join('')}
      ${s.relic?`<div class="choice" id="buyRelic" style="width:210px"><div class="big">${RELICS[s.relic].icon}</div>
        <h3>${RELICS[s.relic].name}</h3><p>${RELICS[s.relic].desc}</p>
        <div class="price">🪙 ${s.relicPrice}</div></div>`:''}
      <div class="choice" id="buyPotion" style="width:210px"><div class="big">${POTIONS[s.potion].icon}</div>
        <h3>${POTIONS[s.potion].name}</h3><p>${POTIONS[s.potion].desc}</p>
        <div class="price">🪙 ${s.potionPrice}</div></div>
      <div class="choice" id="buyRemove" style="width:210px"><div class="big">✂️</div>
        <h3>Trim the Atlas</h3><p>Remove one card from your deck, forever. A lean deck draws its best cards more often.</p>
        <div class="price">${s.removed?'Done':'🪙 '+s.removePrice}</div></div>
    </div>
    <button class="btn" id="leaveShop">Sail On →</button>
  </div>`;
  setHints('Click to buy. Removing weak starting cards is often the strongest purchase.');
  document.querySelectorAll('[data-buy]').forEach(el=>el.onclick=()=>{
    const it=s.cards[+el.dataset.buy];
    if(it.sold||G.gold<it.price)return;
    G.gold-=it.price;it.sold=true;G.deck.push(it.card);renderShop()});
  const br=$('#buyRelic');if(br)br.onclick=()=>{
    if(G.gold<s.relicPrice)return;G.gold-=s.relicPrice;gainRelic(s.relic);s.relic=null;renderShop()};
  $('#buyPotion').onclick=()=>{
    const slot=G.potions.indexOf(null);
    if(G.gold<s.potionPrice||slot<0)return;
    G.gold-=s.potionPrice;G.potions[slot]=s.potion;s.potion=randomPotion();renderShop()};
  $('#buyRemove').onclick=()=>{
    if(s.removed||G.gold<s.removePrice)return;
    const ov=$('#overlay');ov.hidden=false;
    ov.innerHTML=`<div class="sheet"><h2>✂️ Remove which card?</h2>
      <div class="sub">It leaves your deck for good. Cost: 🪙 ${s.removePrice}.</div>
      <div class="deckgrid">${G.deck.map((c,i)=>cardHtml(c,{attrs:`data-rm="${i}"`})).join('')}</div>
      <div class="closeRow"><button class="btn ghost" id="cancelRm">Never mind</button></div></div>`;
    document.querySelectorAll('[data-rm]').forEach(el=>el.onclick=()=>{
      G.deck.splice(+el.dataset.rm,1);G.gold-=s.removePrice;s.removed=true;
      ov.hidden=true;ov.innerHTML='';renderShop()});
    $('#cancelRm').onclick=()=>{ov.hidden=true;ov.innerHTML=''};
  };
  $('#leaveShop').onclick=()=>{G.shop=null;afterNode()};
}
const EVENTS=[
  {title:'The Singing Buoy',icon:'🔔',
   text:'A buoy bobs where no channel is charted, tolling a tune you almost remember. Something glints inside its bell.',
   a:{label:'Reach inside',desc:'Gain a random relic, but lose 8 HP to rusted teeth.',
      run:()=>{G.hp=Math.max(1,G.hp-8);const r=randomRelic();if(r)gainRelic(r);
        return r?`You pull free the ${RELICS[r].name}! It cost some skin.`:'Only seaweed. The tolling stops.'}},
   b:{label:'Sail wide around it',desc:'Heal 10 HP in calm water.',
      run:()=>{heal(10);return 'You give it a wide berth and rest under kind stars. +10 HP.'}}},
  {title:'A Message in a Bottle',icon:'🍾',
   text:'The note inside is a chart fragment in your own handwriting — dated next week. The ink is still wet.',
   a:{label:'Follow the fragment',desc:'Upgrade a random card in your deck.',
      run:()=>{const pool=G.deck.filter(c=>!c.up);
        if(!pool.length)return 'Every chart is already annotated. The bottle drifts on.';
        const c=pick(pool);c.up=true;return `${cardName(c)} is now permanently improved.`}},
   b:{label:'Sell it to a collector',desc:'Gain 70 gold.',
      run:()=>{gainGold(70);return 'A collector in the next port pays handsomely for impossible things.'}}},
  {title:'The Drowned Library',icon:'📚',
   text:'At low tide, shelves rise from the shallows. One book is dry. Its title is your name.',
   a:{label:'Read your ending',desc:'Gain a rare card. Lose 6 Max HP.',
      run:()=>{G.maxHp-=6;G.hp=Math.min(G.hp,G.maxHp);
        const rare=pick(REWARD_POOL.filter(k=>CARDS[k].rar==='rare'));
        G.deck.push(mkCard(rare));return `You learn ${CARDS[rare].name} — and something you wish you hadn't.`}},
   b:{label:'Close the book',desc:'Gain 40 gold from the salvage.',
      run:()=>{gainGold(40);return 'Some charts are better left blank. The salvage still sells.'}}},
  {title:'Gulls With Opinions',icon:'🕊️',
   text:'A parliament of gulls has seized your mast. Their speaker demands tribute, in the ancient gull manner.',
   a:{label:'Pay the tribute',desc:'Lose 30 gold. Gain a potion and their respect.',
      run:()=>{G.gold=Math.max(0,G.gold-30);
        const slot=G.potions.indexOf(null);const p=randomPotion();
        if(slot>=0)G.potions[slot]=p;
        return `The gulls accept, and leave you a ${POTIONS[p].name}. Fair trade.`}},
   b:{label:'Shout them off',desc:'Lose 6 HP. Gain 55 gold they were hoarding.',
      run:()=>{G.hp=Math.max(1,G.hp-6);gainGold(55);
        return 'A brief, loud war. You win, minus some dignity and blood.'}}},
];
function renderEvent(){
  G.screen='event';renderTop();
  if(!G.event||G.event.node!==G.at)G.event={node:G.at,ev:pick(EVENTS),done:null};
  const {ev,done}=G.event;
  $('#screen').innerHTML=`<div class="centerwrap">
    <div style="font-size:56px">${ev.icon}</div>
    <h2>${ev.title}</h2>
    <p class="flavor">${done||ev.text}</p>
    ${done?'<button class="btn" id="evGo">Sail On →</button>':`
    <div class="choiceRow">
      <div class="choice" id="evA"><h3>${ev.a.label}</h3><p>${ev.a.desc}</p></div>
      <div class="choice" id="evB"><h3>${ev.b.label}</h3><p>${ev.b.desc}</p></div>
    </div>`}
  </div>`;
  setHints('Strange isles: every choice costs something, and pays something.');
  if(done)$('#evGo').onclick=()=>{G.event=null;afterNode()};
  else{
    $('#evA').onclick=()=>{G.event.done=ev.a.run();renderEvent()};
    $('#evB').onclick=()=>{G.event.done=ev.b.run();renderEvent()};
  }
}
function renderTreasure(){
  G.screen='treasure';renderTop();
  if(!G.treasure||G.treasure.node!==G.at){
    const relic=randomRelic();const gold=gainGold(ri(35,60));
    if(relic)gainRelic(relic);
    G.treasure={node:G.at,relic,gold};
  }
  const t=G.treasure;
  $('#screen').innerHTML=`<div class="centerwrap">
    <div style="font-size:64px">🧰</div>
    <h2>A Sunken Cache</h2>
    <p class="flavor">Salt-crusted, star-sealed — and yours. Inside:
      <b style="color:var(--gold)">🪙 ${t.gold} gold</b>
      ${t.relic?`and the <b style="color:var(--gold2)">${RELICS[t.relic].name}</b> ${RELICS[t.relic].icon} — ${RELICS[t.relic].desc}`:''}</p>
    <button class="btn" id="trGo">Sail On →</button>
  </div>`;
  setHints('Free treasure. The sea is rarely this kind twice.');
  $('#trGo').onclick=()=>{G.treasure=null;afterNode()};
}
function renderVictory(){
  G.screen='victory';renderTop();
  $('#screen').innerHTML=`<div class="centerwrap">
    <div style="font-size:64px">🐋 ✦ 🗺️</div>
    <h2>The Atlas Is Complete</h2>
    <p class="flavor">Vesskar surfaces one last time, regards your finished chart —
      every island, every tide, and now, itself — and bows beneath the starlit salt.
      You sail home the first cartographer of the whole sea.</p>
    <p style="font-size:17px">❤️ ${G.hp}/${G.maxHp} HP left · 🪙 ${G.gold} gold ·
      🃏 ${G.deck.length} cards · ${G.relics.length} relics · ${G.kills} foes charted · seed ${seed}</p>
    <button class="btn" id="againBtn">⛵ New Run (new seed)</button>
  </div>`;
  setHints('You won the run. Every seed charts a different sea.');
  $('#againBtn').onclick=()=>location.search='?seed='+((Math.random()*1e9)|0);
}
function renderDead(){
  G.screen='dead';renderTop();
  $('#screen').innerHTML=`<div class="centerwrap">
    <div style="font-size:64px">🌊</div>
    <h2>The Sea Keeps This Chart</h2>
    <p class="flavor">Your lantern gutters out on row ${Math.min(G.floor+1,9)} of 9.
      Somewhere, a gull is already telling the story wrong.</p>
    <p style="font-size:17px">🃏 ${G.deck.length} cards · ${G.relics.length} relics ·
      ${G.kills} foes charted · seed ${seed}</p>
    <button class="btn" id="againBtn">⛵ New Run (new seed)</button>
    <button class="btn ghost" id="retryBtn">Retry this seed</button>
  </div>`;
  setHints('Permadeath: the deck, relics and route are gone. The lesson stays.');
  $('#againBtn').onclick=()=>location.search='?seed='+((Math.random()*1e9)|0);
  $('#retryBtn').onclick=()=>location.search='?seed='+seed;
}

/* ---------------- keyboard ---------------- */
document.addEventListener('keydown',e=>{
  const ov=$('#overlay');
  if(e.key==='Escape'){
    if(!ov.hidden){ov.hidden=true;ov.innerHTML='';return}
    if(G.screen==='combat'&&G.combat.selected>=0){G.combat.selected=-1;renderCombat();return}
    if(G.screen==='map')resumeScreen();
    return;
  }
  if(!ov.hidden)return;
  const k=e.key.toLowerCase();
  if(k==='d'){showDeck(G.deck,'Your deck',`${G.deck.length} cards in your deck.`);return}
  if(k==='m'&&G.screen!=='title'&&G.screen!=='map'){lastScreen=G.screen;renderMap(true);return}
  if(G.screen==='title'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();$('#startBtn').click();return}
  if(G.screen==='combat'){
    if(e.key==='Enter'||e.key===' '){e.preventDefault();endTurn();return}
    const n=parseInt(e.key,10);
    if(n>=1&&n<=9&&G.combat.hand[n-1])clickCard(n-1);
    return;
  }
  if(G.screen==='reward'){
    const n=parseInt(e.key,10);
    if(n>=1&&n<=3&&G.reward&&G._rewardTake)G._rewardTake(G.reward.cards[n-1]);
  }
});

/* ---------------- deterministic screenshot states (?shot=) ----------------
   Fixed seed + preset scenes so store screenshots are reproducible. */
function shotSetup(kind){
  seed=20261213;rng=mulberry32(seed);uid=1;
  newRun();
  G.map=genMap();
  G.hp=54;G.gold=137;
  G.relics=['sextant','pearl','oilskin'];
  G.potions=['flare','tonic'];
  G.deck.push(mkCard('cutlass'),mkCard('squall'),mkCard('flare'),mkCard('stargazing'));
  G.deck[0].up=true;
  // pretend we sailed a few rows so the chart shows a walked route
  let cur=G.map.rows[0][1];G.visited.add(cur.id);G.at=cur.id;
  for(let r=0;r<3;r++){const nxt=G.map.byId[cur.next[0]];
    G.walked.add(cur.id+'>'+nxt.id);G.visited.add(nxt.id);G.at=nxt.id;cur=nxt}
  G.floor=3;
  if(kind==='map'){renderMap(false);return}
  if(kind==='reward'){
    G.reward={gold:24,kind:'elite',relic:'starjar',potion:null,
      cards:[mkCard('broadside'),mkCard('moonchart'),mkCard('whirlpool')]};
    renderReward();return;
  }
  // combat / boss: hand-picked, representative mid-fight state
  startCombat(kind==='boss'?'boss':'combat');
  const C=G.combat;
  if(kind==='combat'){
    C.enemies=[spawnEnemy('crab',3),spawnEnemy('kite',3),spawnEnemy('jelly',3)];
    C.enemies[0].hp=19;C.enemies[0].block=8;C.enemies[0].moveIdx=1; // attack 8
    C.enemies[1].hp=23;C.enemies[1].vuln=2;C.enemies[1].moveIdx=0;  // attack 3x3
    C.enemies[2].hp=14;C.enemies[2].poison=3;C.enemies[2].moveIdx=1; // attack 6
  }else{
    G.floor=8;C.enemies[0].hp=96;C.enemies[0].maxHp=150;C.enemies[0].str=3;C.enemies[0].moveIdx=5; // attack 19+3
    G.hp=41;
  }
  C.turn=kind==='boss'?6:3;C.energy=2;C.block=9;C.str=1;
  C.hand=[mkCard('harpoon'),mkCard('cutlass'),mkCard('tidewall'),mkCard('flare'),mkCard('squall')];
  C.hand[0].up=true;
  C.draw=G.deck.slice(0,8).map(c=>({...c}));
  C.discard=G.deck.slice(8,12).map(c=>({...c}));
  G.log=kind==='boss'
    ?'Vesskar rears up — its intent says 22 damage. Block, or end it now.'
    :'Three foes, three intents. Squall hits them all; the Kite is Exposed.';
  renderCombat();
}

/* ---------------- boot ---------------- */
makeStars();
newRun();
const shot=params.get('shot');
if(shot&&['combat','map','reward','boss'].includes(shot))shotSetup(shot);
else renderTitle();
