'use strict';
/* =====================================================================
   MOTEUR « COURSE » : type Mille Bornes.
   Parcourir une distance exacte en évitant les attaques (pannes, feux,
   accidents) et en les contrant avec des parades et des bonus.
   Paquet entièrement défini dans le contenu.
   ===================================================================== */

const COU_SECTIONS = [
{ titre: 'Partie', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 2, max: 6, def: 2, label: 'Nombre de joueurs' },
  { k: 'cible', t: 'num', min: 100, max: 2000, step: 100, def: 1000, label: 'Distance à parcourir (exacte, sans dépasser)' },
  { k: 'scoreFin', t: 'num', min: 100, max: 5000, step: 100, def: 2000, label: 'Score qui termine la partie (plusieurs manches)' },
  { k: 'bonusVainqueur', t: 'num', min: 0, max: 500, step: 25, def: 100, label: 'Points bonus pour la manche gagnée' },
  { k: 'mainMax', t: 'num', min: 3, max: 8, def: 6, label: 'Cartes en main' },
]},
{ titre: 'Règles de jeu', icone: '📜', items: [
  { k: 'limiteVitesse', t: 'num', min: 25, max: 100, step: 5, def: 50, label: 'Vitesse max sous « Limite de vitesse » (km par carte)' },
  { k: 'defausseObligatoire', t: 'bool', def: true, label: 'Il faut défausser une carte à la fin de son tour' },
  { k: 'attaquesActives', t: 'bool', def: true, label: 'Attaques possibles (sinon, pas de cartes attaque)' },
]},
];

const COU_CONTENU = [
  { k: 'cartes', label: 'Paquet de cartes', rows: 22,
    aide: 'Une ligne par type de carte : nom | type | valeur | quantité | contre. Types : km (distance), attaque, parade, bonus. Pour une attaque, « contre » est la parade qui la supprime. Pour un bonus, « contre » est l’attaque bloquée (* = toutes les attaques). Pour la carte « Limite de vitesse », l’attaque limite la vitesse au lieu de bloquer.',
    def: [
'Km 25 | km | 25 | 10 |',
'Km 50 | km | 50 | 10 |',
'Km 75 | km | 75 | 10 |',
'Km 100 | km | 100 | 12 |',
'Km 200 | km | 200 | 4 |',
'Feu rouge | attaque | 0 | 5 | Feu vert',
'Feu vert | parade | 0 | 14 |',
'Accident | attaque | 0 | 3 | Réparation',
'Réparation | parade | 0 | 6 |',
'Panne d’essence | attaque | 0 | 3 | Essence',
'Essence | parade | 0 | 6 |',
'Crevaison | attaque | 0 | 3 | Roue de secours',
'Roue de secours | parade | 0 | 6 |',
'Limite de vitesse | attaque | 0 | 4 | Fin de limite',
'Fin de limite | parade | 0 | 6 |',
'As du volant | bonus | 0 | 1 | *',
'Increvable | bonus | 0 | 1 | Crevaison',
'Citerne | bonus | 0 | 1 | Panne d’essence',
'Prioritaire | bonus | 0 | 1 | Feu rouge',
    ].join('\n') },
];

const COU_FICHE = {
  description: 'Chacun veut parcourir la distance exacte avant les autres. On avance avec des cartes km, on attaque les adversaires (feu rouge, accident, crevaison…) et on se protège avec des parades et des bonus.',
  materiel: 'Le paquet de cartes (généré par l’atelier), un écran partagé, une feuille de score.',
  deroulement: '1. Piocher une carte. 2. Jouer autant de cartes que possible (avancer, attaquer, parer). 3. Défausser une carte. 4. Joueur suivant. Une manche se termine quand une distance exacte est atteinte.',
  actions: 'Piocher, jouer une carte sur soi ou sur un adversaire, défausser.',
  objectif: 'Atteindre la distance exacte le premier, puis le score de fin de partie.',
  variantes: 'Distance cible, limite de vitesse, défausse obligatoire ou non, paquet différent.',
};

/* ---------- Données ---------- */
function couPaquet(g) {
  const cartes = [];
  let id = 0;
  lines(g.contenu.cartes).forEach(l => {
    const [nom, tipo, val, qte, contre] = parts(l, 5);
    if (!nom) return;
    const type = ['km', 'attaque', 'parade', 'bonus'].includes(tipo) ? tipo : 'km';
    const n = Math.max(0, Math.min(30, Number(qte) || 1));
    for (let i = 0; i < n; i++) cartes.push({ id: id++, nom, tipo: type, val: Number(val) || 0, contre: contre || '' });
  });
  return cartes;
}

const COU_CLASSE = { km: '#1cb0f6', attaque: '#ff4b4b', parade: '#58cc02', bonus: '#ffc800' };

/* ---------- Logique ---------- */
function couZone() { return { attaques: [], protections: [], bornes: 0, limite: false }; }

function couNew(g, names, R, scores) {
  const pioche = shuffle(couPaquet(g), R);
  const G = {
    nom: names, pioche, defausse: [], mains: names.map(() => []), zones: names.map(() => couZone()),
    cur: 0, pioche_fait: false, pendingCarte: null, modeDefausse: false, log: [],
    scores: scores || names.map(() => 0), manche: 1, fini: false, gagnant: null, finPartie: null,
  };
  names.forEach((_, p) => { for (let k = 0; k < g.cfg.mainMax; k++) G.mains[p].push(couTirer(G, R)); });
  G.mains.forEach((m, p) => { m.forEach(x => {}); });
  G.log.push('Manche ' + G.manche + ' : ' + names[0] + ' commence.');
  return G;
}

function couTirer(G, R) {
  if (!G.pioche.length) { const top = G.defausse.pop(); G.pioche = shuffle(G.defausse, R); G.defausse = top ? [top] : []; }
  return G.pioche.shift() || null;
}

/* Retourne null si la carte peut être jouée, sinon un message d’erreur */
function couVerif(G, c, p, card, cible) {
  const Z = G.zones[p];
  if (card.tipo === 'km') {
    if (Z.attaques.length) return 'Vous êtes bloqué : parez d’abord l’attaque.';
    if (Z.limite && card.val > c.limiteVitesse) return 'Limite de vitesse : ' + c.limiteVitesse + ' km maximum.';
    if (Z.bornes + card.val > c.cible) return 'Vous dépasseriez la distance cible.';
    return null;
  }
  if (card.tipo === 'attaque') {
    if (!c.attaquesActives) return 'Les attaques sont désactivées.';
    if (cible == null || cible === p) return 'Choisissez un adversaire.';
    const T = G.zones[cible];
    if (T.protections.includes(card.nom) || T.protections.includes('*')) return G.nom[cible] + ' est protégé.';
    if (card.nom === 'Limite de vitesse') { if (T.limite) return 'Déjà limité.'; return null; }
    if (T.attaques.includes(card.nom)) return 'Déjà attaqué de cette façon.';
    return null;
  }
  if (card.tipo === 'parade') {
    if (card.nom === 'Fin de limite') return Z.limite ? null : 'Vous n’êtes pas limité.';
    if (Z.attaques.some(a => couContre(card.nom, a))) return null;
    return 'Rien à parer avec cette carte.';
  }
  if (card.tipo === 'bonus') return null;
  return null;
}

// La parade `parade` contre l’attaque `attaque` ?
function couContre(parade, attaque) {
  const card = (G_CONTRE_TABLE || []).find(x => x.nom === attaque);
  return card ? card.contre === parade : false;
}
let G_CONTRE_TABLE = null;

function couJouer(g, G, c, p, idx, cible, R) {
  const card = G.mains[p][idx];
  const err = couVerif(G, c, p, card, cible);
  if (err) { G.log.push('⛔ ' + err); return false; }
  G.mains[p].splice(idx, 1);
  const Z = G.zones[p];
  if (card.tipo === 'km') { Z.bornes += card.val; G.log.push(G.nom[p] + ' avance de ' + card.val + ' km (total ' + Z.bornes + ').'); }
  else if (card.tipo === 'attaque') {
    const T = G.zones[cible];
    if (card.nom === 'Limite de vitesse') { T.limite = true; G.log.push(G.nom[p] + ' impose une limite de vitesse à ' + G.nom[cible] + '.'); }
    else { T.attaques.push(card.nom); G.log.push(G.nom[p] + ' joue « ' + card.nom + ' » sur ' + G.nom[cible] + '.'); }
  }
  else if (card.tipo === 'parade') {
    if (card.nom === 'Fin de limite') Z.limite = false;
    else Z.attaques = Z.attaques.filter(a => !couContre(card.nom, a));
    G.log.push(G.nom[p] + ' joue « ' + card.nom + ' ».');
  }
  else if (card.tipo === 'bonus') { Z.protections.push(card.contre); G.log.push(G.nom[p] + ' joue le bonus « ' + card.nom + ' ».'); }
  G.defausse.push(card);
  return true;
}

function couFinTour(G, c, R) {
  G.pioche_fait = false; G.pendingCarte = null; G.modeDefausse = false;
  G.cur = (G.cur + 1) % G.nom.length;
}

function couFinManche(G, c) {
  const p = G.zones.findIndex(Z => Z.bornes === c.cible);
  const gagnant = p;
  G.scores = G.scores.map((s, q) => s + G.zones[q].bornes + (q === gagnant ? c.bonusVainqueur : 0));
  G.gagnant = gagnant;
  G.log.push(G.nom[gagnant] + ' termine la distance : manche gagnée !');
  const max = Math.max(...G.scores);
  if (max >= c.scoreFin) {
    G.fini = true; G.finPartie = G.scores.indexOf(max);
    G.log.push('Fin de partie : ' + G.nom[G.finPartie] + ' gagne !');
  } else G.phase = 'manche';
}

/* ---------- Vue ---------- */
function couVue(g) {
  const G = g.etat, c = g.cfg;
  G_CONTRE_TABLE = couPaquet(g).filter(x => x.tipo === 'attaque');
  if (G.fini) {
    return `<div class="card center pop"><div class="emo bounce">🏁</div><h2>${esc(G.nom[G.finPartie])} gagne la partie !</h2>
      <p>${G.scores.map((s, p) => esc(G.nom[p]) + ' : ' + s).join(' · ')}</p>
      <button class="btn green big" data-a="co-rejouer">Nouvelle partie</button></div>`;
  }
  if (G.phase === 'manche') {
    return `<div class="card center pop"><div class="emo">🏁</div><h2>Manche ${G.manche} gagnée</h2>
      <p>${esc(G.nom[G.gagnant])} atteint ${c.cible} km.</p>
      <div class="gridcard" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr));margin:12px 0">${G.nom.map((n, p) => `<div class="cell">${esc(n)}<b style="display:block;font-size:20px">${G.scores[p]}</b></div>`).join('')}</div>
      <button class="btn green big" data-a="co-manche">Manche suivante →</button></div>`;
  }
  const p = G.cur;
  const main = G.mains[p];
  const boards = G.nom.map((n, q) => {
    const Z = G.zones[q];
    const pct = 100 * Z.bornes / c.cible;
    return `<div class="pl ${q === p ? 'cur' : ''}"><div class="grow"><b>${esc(n)}</b> <span class="help">${Z.bornes} / ${c.cible} km</span>
      <div class="bar" style="margin-top:4px"><i style="width:${pct}%"></i></div>
      <div style="margin-top:4px">${Z.attaques.map(a => `<span class="tag red">${esc(a)}</span>`).join(' ')}${Z.limite ? '<span class="tag yellow">Limite 50</span>' : ''}${Z.protections.map(x => `<span class="tag green">🛡 ${esc(x)}</span>`).join(' ')}</div></div>
      <b>${G.scores[q]}</b></div>`;
  }).join('');
  const cibleBtns = G.pendingCarte != null
    ? `<div class="card" style="background:#fff0f0"><h3>« ${esc(main[G.pendingCarte].nom)} » : sur quel adversaire ?</h3>
       <div class="choices">${G.nom.map((n, q) => q !== p ? `<button class="btn red" data-a="co-cible" data-p="${q}">${esc(n)}</button>` : '').join('')}
       <button class="btn ghost" data-a="co-annuler">Annuler</button></div></div>` : '';
  return `<div class="row" style="margin-bottom:10px"><b>Manche ${G.manche}</b><span class="tag">Score à atteindre : ${c.scoreFin}</span></div>
  <div class="gamegrid"><div>
    <div class="card"><h2>🏁 ${esc(G.nom[p])}, à vous</h2>
      <div class="row" style="margin-bottom:10px">
        ${!G.pioche_fait ? '<button class="btn blue" data-a="co-piocher">Piocher une carte</button>' : '<span class="tag green">Carte piochée</span>'}
        ${G.pioche_fait ? `<button class="btn ghost small" data-a="co-mode-defausse">${G.modeDefausse ? 'Annuler la défausse' : 'Défausser une carte…'}</button>` : ''}
        ${G.pioche_fait && !G.modeDefausse ? '<button class="btn purple" data-a="co-fin">Fin du tour →</button>' : ''}
      </div>
      ${G.modeDefausse ? '<p class="help">Cliquez sur la carte à défausser.</p>' : '<p class="help">Cliquez sur une carte pour la jouer. Attaque : choisissez la cible.</p>'}
      <div class="hand">${main.map((card, i) => `<div class="card-u" style="background:${COU_CLASSE[card.tipo]};color:${card.tipo === 'bonus' ? '#3c3c57' : '#fff'};width:100px;min-height:120px;height:auto;padding:8px 4px;${G.pendingCarte === i ? 'outline:4px solid var(--orange)' : ''}" data-a="${G.modeDefausse ? 'co-defausse' : 'co-jouer'}" data-i="${i}">${esc(card.nom)}<small>${card.tipo === 'km' ? card.val + ' km' : esc(card.tipo)}</small></div>`).join('')}</div>
      ${cibleBtns}
      </div>
  </div>
  <aside><div class="card"><h3>Plateaux</h3>${boards}</div>
    <div class="card"><h3>Journal</h3><ul class="log">${G.log.slice(-18).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div></aside></div>`;
}

/* ---------- Moteur ---------- */
const COU = {
  id: 'course',
  nom: 'Course (Mille Bornes)',
  icone: '🏁',
  famille: 'Cartes',
  desc: 'Parcourir la distance exacte en évitant les attaques et en les contrant avec des parades.',
  sections: COU_SECTIONS,
  contenu: COU_CONTENU,
  fiche: COU_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g, names) { return couNew(g, names, Math.random, null); },

  vue: couVue,

  act(a, el, g) {
    const G = g.etat, c = g.cfg, p = G.cur;
    G_CONTRE_TABLE = couPaquet(g).filter(x => x.tipo === 'attaque');
    switch (a) {
      case 'co-piocher': if (!G.pioche_fait) { const card = couTirer(G, Math.random); if (card) G.mains[p].push(card); G.pioche_fait = true; } break;
      case 'co-mode-defausse': G.modeDefausse = !G.modeDefausse; G.pendingCarte = null; break;
      case 'co-jouer': {
        const i = Number(el.dataset.i), card = G.mains[p][i];
        if (!card) break;
        if (card.tipo === 'attaque') { G.pendingCarte = i; break; }
        if (couJouer(g, G, c, p, i, null, Math.random)) { G.pendingCarte = null; couVerifManche(g, G, c); }
        break;
      }
      case 'co-cible': {
        if (G.pendingCarte == null) break;
        const q = Number(el.dataset.p), i = G.pendingCarte;
        // attaque refusée (message dans le journal) : on annule la sélection
        G.pendingCarte = null;
        if (couJouer(g, G, c, p, i, q, Math.random)) couVerifManche(g, G, c);
        break;
      }
      case 'co-annuler': G.pendingCarte = null; break;
      case 'co-defausse': {
        const i = Number(el.dataset.i);
        const card = G.mains[p].splice(i, 1)[0];
        if (card) G.defausse.push(card);
        couFinTour(G, c, Math.random);
        G.modeDefausse = false;
        break;
      }
      case 'co-fin': {
        if (c.defausseObligatoire) { G.log.push('Il faut défausser une carte avant de finir.'); break; }
        couFinTour(G, c, Math.random);
        break;
      }
      case 'co-manche': {
        const ng = couNew(g, G.nom, Math.random, G.scores);
        ng.manche = G.manche + 1; ng.cur = G.gagnant; ng.log.push('Manche ' + ng.manche + ' : ' + G.nom[G.gagnant] + ' commence.');
        g.etat = ng;
        break;
      }
      case 'co-rejouer': g.etat = this.start(g, G.nom); break;
    }
    // la main doit toujours être pleine après une défausse (pioche auto au tour suivant)
  },

  resume(g) {
    const c = g.cfg;
    const cartes = couPaquet(g);
    return [
      ['Joueurs', String(c.nbJoueurs)],
      ['Distance à parcourir', c.cible + ' km exactement'],
      ['Fin de partie', c.scoreFin + ' points'],
      ['Paquet', cartes.length + ' cartes'],
      ['Cartes en main', String(c.mainMax)],
      ['Limite de vitesse', c.limiteVitesse + ' km'],
      ['Défausse obligatoire', c.defausseObligatoire ? 'oui' : 'non'],
    ];
  },

  check(g) {
    const w = [], cartes = couPaquet(g);
    const km = cartes.filter(x => x.tipo === 'km').reduce((a, x) => a + x.val, 0);
    if (km < g.cfg.cible * 2) w.push('Il y a peu de km dans le paquet pour atteindre la distance cible.');
    if (cartes.length < g.cfg.nbJoueurs * g.cfg.mainMax + 10) w.push('Le paquet est trop petit pour toutes les mains.');
    return w;
  },
};

function couVerifManche(g, G, c) {
  const p = G.cur;
  if (G.zones[p].bornes === c.cible) couFinManche(G, c);
}

registerMoteur(COU);
