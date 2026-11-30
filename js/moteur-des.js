'use strict';
/* =====================================================================
   MOTEUR « DÉS » : type Le Cochon (Pig) / jeux de dés à risque.
   On lance, on accumule des points du tour, et on décide de « garder »
   ses points avant qu’un piège (un 1) ne les fasse perdre.
   ===================================================================== */

const DES_SECTIONS = [
{ titre: 'Partie', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 1, max: 6, def: 2, label: 'Nombre de joueurs (1 = solo, on bat son score)' },
  { k: 'nbDes', t: 'num', min: 1, max: 5, def: 2, label: 'Nombre de dés lancés à chaque tour' },
  { k: 'objectif', t: 'num', min: 20, max: 1000, step: 10, def: 100, label: 'Score à atteindre pour gagner' },
  { k: 'toursMax', t: 'num', min: 0, max: 50, def: 0, label: 'Nombre de tours maximum (0 = illimité)', aide: 'Au-delà, le plus haut score gagne.' },
]},
{ titre: 'Pièges et bonus', icone: '⚠️', items: [
  { k: 'unUn', t: 'bool', def: true, label: 'Un 1 sur un dé fait perdre les points du tour' },
  { k: 'deuxUns', t: 'bool', def: false, label: 'Deux 1 dans le même lancer remettent le total à zéro' },
  { k: 'bonusSix', t: 'num', min: 0, max: 50, def: 0, label: 'Bonus de points pour chaque 6' },
  { k: 'banqueMin', t: 'num', min: 0, max: 50, def: 0, label: 'Points minimum du tour pour pouvoir les garder' },
]},
];

const DES_CONTENU = [];

const DES_FICHE = {
  description: 'À tour de rôle, on lance les dés et on accumule des points. On peut garder ses points à tout moment, mais un 1 fait tout perdre : il faut savoir s’arrêter à temps.',
  materiel: 'Des dés (l’atelier les lance), un écran partagé, une feuille de score.',
  deroulement: '1. Lancer les dés. 2. Si un 1 sort : les points du tour sont perdus. 3. Sinon, on ajoute les points. 4. On peut garder ses points ou relancer. 5. Premier à l’objectif gagne.',
  actions: 'Lancer les dés, garder ses points du tour, passer la main.',
  objectif: 'Atteindre le score à atteindre avant les autres.',
  variantes: 'Nombre de dés, pièges à deux 1, bonus de 6, tours limités.',
};

const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

/* ---------- Logique ---------- */
function desNew(g, names) {
  return {
    nom: names, total: names.map(() => 0), cur: 0, tour: 1, turnPts: 0, dice: [], phase: 'jeu',
    fini: false, gagnant: null, log: [], dernier: '',
  };
}

function desSuivant(G, c) {
  G.turnPts = 0; G.dice = [];
  const n = G.nom.length;
  G.cur = (G.cur + 1) % n;
  if (G.cur === 0) {
    G.tour++;
    if (c.toursMax && G.tour > c.toursMax) return desFinTours(G);
  }
}

function desFinTours(G) {
  const max = Math.max(...G.total);
  const best = G.total.map((t, i) => t === max ? i : -1).filter(i => i >= 0);
  G.fini = true; G.phase = 'fin';
  if (best.length === 1) { G.gagnant = best[0]; G.log.push('Temps limite : ' + G.nom[best[0]] + ' gagne avec ' + max + ' points.'); }
  else { G.gagnant = null; G.log.push('Temps limite : égalité.'); }
}

function desLancer(g, G, c, R) {
  const dice = []; for (let i = 0; i < c.nbDes; i++) dice.push(rnd(R, 6) + 1);
  G.dice = dice;
  const p = G.cur, nom = G.nom[p];
  const uns = dice.filter(d => d === 1).length;
  const sum = dice.reduce((a, b) => a + b, 0);
  const sixes = dice.filter(d => d === 6).length * c.bonusSix;
  if (c.deuxUns && uns >= 2) {
    G.log.push(nom + ' fait deux 1 : perd tout son score (' + G.total[p] + ').');
    G.total[p] = 0; G.turnPts = 0; desSuivant(G, c); return;
  }
  if (c.unUn && uns >= 1) {
    G.log.push(nom + ' fait un 1 : perd ' + G.turnPts + ' points du tour.');
    G.turnPts = 0; desSuivant(G, c); return;
  }
  G.turnPts += sum + sixes;
  G.log.push(nom + ' lance ' + dice.join(' + ') + ' : +' + (sum + sixes) + ' (tour : ' + G.turnPts + ').');
}

function desGarder(g, G, c) {
  const p = G.cur, nom = G.nom[p];
  if (G.turnPts < c.banqueMin) { G.log.push('Il faut au moins ' + c.banqueMin + ' points du tour pour garder.'); return; }
  G.total[p] += G.turnPts;
  G.log.push(nom + ' garde ' + G.turnPts + ' points (total ' + G.total[p] + ').');
  if (G.total[p] >= c.objectif) {
    G.fini = true; G.gagnant = p; G.phase = 'fin';
    G.log.push('Fin de partie : ' + nom + ' atteint ' + c.objectif + ' points !');
    return;
  }
  desSuivant(G, c);
}

/* ---------- Vue ---------- */
function desVue(g) {
  const G = g.etat, c = g.cfg;
  if (G.fini) {
    const titre = G.gagnant !== null ? esc(G.nom[G.gagnant]) + ' gagne !' : 'Égalité';
    return `<div class="card center pop"><div class="emo bounce">🏆</div><h2>${titre}</h2>
      <div class="gridcard" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr));margin:12px 0">${G.nom.map((n, i) => `<div class="cell ${i === G.gagnant ? 'own' : ''}">${esc(n)}<b style="display:block;font-size:22px">${G.total[i]}</b></div>`).join('')}</div>
      <ul class="log" style="max-height:200px">${G.log.slice(-15).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <button class="btn green big" data-a="d-rejouer" style="margin-top:12px">Nouvelle partie</button></div>`;
  }
  const p = G.cur;
  const dice = G.dice.length ? G.dice.map(d => `<span style="font-size:58px;line-height:1;margin:0 6px;${d === 1 ? 'color:var(--red)' : ''}">${FACES[d]}</span>`).join('') : '<span class="help">Lancez les dés</span>';
  const lancer = `<button class="btn green big" data-a="d-lancer">🎲 Lancer les dés</button>`;
  const garder = `<button class="btn yellow big" data-a="d-garder" ${G.turnPts < c.banqueMin ? 'disabled' : ''}>Garder ${G.turnPts} points</button>`;
  return `<div class="row" style="margin-bottom:10px"><b>Tour ${G.tour}${c.toursMax ? ' / ' + c.toursMax : ''}</b><span class="tag">Objectif : ${c.objectif}</span></div>
  <div class="gamegrid"><div>
    <div class="card center"><h2>🎲 ${esc(G.nom[p])}, à vous</h2>
      <div style="min-height:80px;margin:14px 0">${dice}</div>
      <p style="font-size:20px">Points du tour : <b>${G.turnPts}</b></p>
      <div class="choices">${lancer}${G.dice.length || G.turnPts ? garder : ''}</div>
      ${c.unUn ? '<p class="help">Attention : un 1 fait perdre les points du tour.</p>' : ''}</div>
  </div>
  <aside><div class="card"><h3>Scores</h3>${G.nom.map((n, i) => `<div class="pl ${i === p ? 'cur' : ''}"><span class="av" style="background:${col(i)}">${esc(init(n))}</span><span class="grow">${esc(n)}</span><b>${G.total[i]}</b></div>`).join('')}</div>
    <div class="card"><h3>Journal</h3><ul class="log">${G.log.slice(-20).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div></aside></div>`;
}

/* ---------- Moteur ---------- */
const DES = {
  id: 'des',
  nom: 'Dés (Le Cochon)',
  icone: '🎲',
  famille: 'Dés',
  desc: 'Accumuler des points en lançant les dés, et les garder avant qu’un 1 ne fasse tout perdre.',
  sections: DES_SECTIONS,
  contenu: DES_CONTENU,
  fiche: DES_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g, names) { return desNew(g, names); },

  vue: desVue,

  act(a, el, g) {
    const G = g.etat, c = g.cfg;
    switch (a) {
      case 'd-lancer': if (!G.fini) desLancer(g, G, c, Math.random); break;
      case 'd-garder': if (!G.fini) desGarder(g, G, c); break;
      case 'd-rejouer': g.etat = this.start(g, G.nom); break;
    }
  },

  resume(g) {
    const c = g.cfg;
    return [
      ['Joueurs', c.nbJoueurs === 1 ? 'solo' : String(c.nbJoueurs)],
      ['Dés', String(c.nbDes)],
      ['Objectif', c.objectif + ' points'],
      ['Un 1', c.unUn ? 'fait perdre le tour' : 'sans effet'],
      ['Deux 1', c.deuxUns ? 'remettent le total à zéro' : 'sans effet'],
      ['Bonus de 6', c.bonusSix ? '+' + c.bonusSix + ' par 6' : 'aucun'],
      ['Tours maximum', c.toursMax ? String(c.toursMax) : 'illimité'],
    ];
  },

  check(g) {
    const w = [];
    if (g.cfg.unUn && g.cfg.banqueMin > 0) w.push('Un seuil minimum pour garder peut bloquer les joueurs prudents.');
    if (g.cfg.objectif < 3 * g.cfg.nbDes * 6) w.push('L’objectif est très bas : la partie finira au premier tour.');
    return w;
  },
};

registerMoteur(DES);
