'use strict';
/* =====================================================================
   MOTEUR « CARTES » : type Uno.
   Cartes de couleurs (chiffres, passer, inverser, +2), jokers, +4,
   défausse, cartes à empiler, dire UNO, manches jusqu’à un score cible.
   ===================================================================== */

const CAR_SECTIONS = [
{ titre: 'Partie', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 2, max: 10, def: 4, label: 'Nombre de joueurs' },
  { k: 'mainDepart', t: 'num', min: 3, max: 12, def: 7, label: 'Cartes distribuées au départ' },
  { k: 'scoreCible', t: 'num', min: 100, max: 1000, step: 50, def: 500, label: 'Score qui termine la partie', aide: 'Le premier à atteindre ce score (ou plus) met fin à la partie.' },
  { k: 'sensDepart', t: 'sel', def: 'horaire', label: 'Sens de jeu au départ', opts: [['horaire', 'Horaire'], ['antihoraire', 'Antihoraire']] },
]},
{ titre: 'Composition du paquet', icone: '🃏', items: [
  { k: 'valeursMax', t: 'num', min: 0, max: 9, def: 9, label: 'Chiffre le plus haut', aide: '0 est unique par couleur ; chaque autre chiffre existe en deux exemplaires par couleur.' },
  { k: 'cartesAction', t: 'bool', def: true, label: 'Cartes action (passer, inverser, +2) présentes' },
  { k: 'copiesAction', t: 'num', min: 1, max: 4, def: 2, label: 'Exemplaires de chaque carte action, par couleur' },
  { k: 'joker', t: 'bool', def: true, label: 'Jokers (changement de couleur) présents' },
  { k: 'copiesJoker', t: 'num', min: 0, max: 8, def: 4, label: 'Nombre de jokers' },
  { k: 'plus4', t: 'bool', def: true, label: 'Jokers +4 présents' },
  { k: 'copiesPlus4', t: 'num', min: 0, max: 8, def: 4, label: 'Nombre de jokers +4' },
]},
{ titre: 'Règles de jeu', icone: '📜', items: [
  { k: 'empilement', t: 'bool', def: false, label: 'On peut empiler un +2 sur un +2 (et un +4 sur un +4)' },
  { k: 'piocheJouable', t: 'bool', def: true, label: 'Une carte piochée jouable peut être jouée tout de suite' },
  { k: 'direUno', t: 'bool', def: true, label: 'Il faut dire « UNO » avant de finir à une carte' },
  { k: 'penaliteUno', t: 'num', min: 0, max: 6, def: 2, label: 'Pénalité si on oublie UNO (cartes piochées)' },
]},
{ titre: 'Points', icone: '⭐', items: [
  { k: 'ptsNumero', t: 'bool', def: true, label: 'Une carte chiffre vaut son chiffre' },
  { k: 'ptsAction', t: 'num', min: 0, max: 100, def: 20, label: 'Points d’une carte action' },
  { k: 'ptsJoker', t: 'num', min: 0, max: 100, def: 50, label: 'Points d’un joker (+4 compris)' },
]},
];

const CAR_CONTENU = [
  { k: 'couleurs', label: 'Couleurs du jeu', rows: 6,
    aide: 'Une couleur par ligne : nom | couleur (code hexadécimal). Une ligne commençant par # est ignorée.',
    def: 'Rouge | #ff4b4b\nBleu | #1cb0f6\nVert | #58cc02\nJaune | #ffc800' },
];

const CAR_FICHE = {
  description: 'Chacun pose à tour de rôle une carte de même couleur ou de même symbole que la carte visible. Le premier à vider sa main marque les points des autres.',
  materiel: 'Un paquet de cartes généré par l’atelier, un écran partagé, une feuille de score.',
  deroulement: '1. Distribution. 2. Chacun pose une carte correspondante ou pioche. 3. Les cartes action ont un effet. 4. La manche se termine quand une main est vide. 5. Points, puis manche suivante jusqu’au score cible.',
  actions: 'Poser une carte jouable, piocher, dire UNO avant de finir à une carte, attraper un joueur qui a oublié UNO.',
  objectif: 'Être le premier à atteindre le score cible, en vidant sa main le plus souvent.',
  variantes: 'Empilement des +2, pioche jouable, pénalités UNO, score cible plus haut ou plus bas.',
};

/* ---------- Données ---------- */
function carCouleurs(g) {
  const c = lines(g.contenu.couleurs).map(l => { const [nom, hex] = parts(l, 2); return { nom: nom || 'Couleur', hex: /^#[0-9a-f]{3,6}$/i.test(hex) ? hex : '#888' }; });
  return c.length ? c : [{ nom: 'Rouge', hex: '#ff4b4b' }, { nom: 'Bleu', hex: '#1cb0f6' }];
}

function carPaquet(g, R) {
  const c = g.cfg, cols = carCouleurs(g).length;
  const deck = []; let id = 0;
  const add = (col, v, n) => { for (let i = 0; i < n; i++) deck.push({ c: col, v, id: id++ }); };
  for (let k = 0; k < cols; k++) {
    add(k, 'n0', 1);
    for (let n = 1; n <= c.valeursMax; n++) add(k, 'n' + n, 2);
    if (c.cartesAction) { add(k, 'skip', c.copiesAction); add(k, 'rev', c.copiesAction); add(k, 'd2', c.copiesAction); }
  }
  if (c.joker) add(-1, 'joker', c.copiesJoker);
  if (c.plus4) add(-1, 'plus4', c.copiesPlus4);
  return shuffle(deck, R);
}

const symLabel = v => v[0] === 'n' ? v.slice(1) : ({ skip: '⊘', rev: '⇄', d2: '+2', joker: 'Joker', plus4: '+4' }[v] || v);
const symNom = v => ({ skip: 'Passer', rev: 'Inverser', d2: '+2', joker: 'Joker', plus4: 'Joker +4' }[v] || ('' + v.slice(1)));

function carPoints(card, c) {
  if (card.v === 'joker' || card.v === 'plus4') return c.ptsJoker;
  if (card.v[0] === 'n') return c.ptsNumero ? Number(card.v.slice(1)) : 0;
  return c.ptsAction;
}

/* ---------- Logique ---------- */
function carNew(g, names, R) {
  const cols = carCouleurs(g);
  const c = g.cfg;
  const G = {
    nom: names, cols, pioche: carPaquet(g, R), defausse: [], mains: names.map(() => []),
    cur: c.sensDepart === 'antihoraire' ? names.length - 1 : 0, sens: 1,
    couleur: 0, pending: { type: null, n: 0 }, phase: 'jeu', aPioche: false,
    scores: names.map(() => 0), manche: 1, log: [], dit: names.map(() => false), montre: false, gagnant: null, finPartie: null,
  };
  if (c.sensDepart === 'antihoraire') G.sens = -1;
  const besoin = names.length * c.mainDepart + 1;
  if (G.pioche.length < besoin) throw new Error('le paquet ne contient que ' + G.pioche.length + ' cartes, il en faut ' + besoin + ' (réduisez la main ou augmentez le paquet)');
  // distribution
  for (let t = 0; t < c.mainDepart; t++) names.forEach((_, p) => G.mains[p].push(carTirer(G, R)));
  // première carte : pas d’action au départ
  let first = carTirer(G, R);
  let guard = 0;
  while (first && first.v[0] !== 'n' && guard++ < 200) { G.pioche.unshift(first); G.pioche = shuffle(G.pioche, R); first = carTirer(G, R); }
  G.defausse.push(first);
  G.couleur = first.c >= 0 ? first.c : 0;
  G.log.push('Manche 1 : carte de départ ' + (first.c >= 0 ? cols[first.c].nom + ' ' : '') + symLabel(first.v));
  return G;
}

function carTirer(G, R) {
  if (!G.pioche.length) {
    const top = G.defausse.pop();
    G.pioche = shuffle(G.defausse, R); G.defausse = top ? [top] : [];
  }
  return G.pioche.shift() || null;
}

function carTop(G) { return G.defausse[G.defausse.length - 1]; }

function carJouable(G, c, card) {
  if (G.pending.n > 0) {
    if (!c.empilement) return false;
    return card.v === G.pending.type;
  }
  if (card.v === 'joker' || card.v === 'plus4') return true;
  const top = carTop(G);
  return card.c === G.couleur || card.v === top.v;
}

function carSuivant(G, p, n, steps = 1) { const N = G.mains.length; return ((p + steps * G.sens) % N + N * 10) % N; }

function carFinTour(G, cfg, R, pasSuivant) {
  G.aPioche = false; G.montre = false;
  G.cur = carSuivant(G, G.cur, G.mains.length, pasSuivant ? 2 : 1);
}

function carJouer(G, cfg, p, idx, R) {
  const card = G.mains[p].splice(idx, 1)[0];
  G.defausse.push(card);
  G.aPioche = false; G.montre = false;
  G.log.push(G.nom[p] + ' joue ' + (card.c >= 0 ? G.cols[card.c].nom + ' ' : '') + symNom(card.v));
  if (G.mains[p].length === 1 && !G.dit[p]) G.log.push(G.nom[p] + ' a une carte : pensez à dire UNO.');
  if (G.mains[p].length === 0) return carFinManche(G, cfg, p, R);
  if (G.mains[p].length !== 1) G.dit[p] = false;
  if (card.v === 'joker' || card.v === 'plus4') {
    if (card.v === 'plus4') G.pending = { type: 'plus4', n: G.pending.n + 4 };
    G.phase = 'couleur'; G.pendingPlayer = p; return;
  }
  G.couleur = card.c;
  if (card.v === 'd2') G.pending = { type: 'd2', n: G.pending.n + 2 };
  let saut = false;
  if (card.v === 'skip') saut = true;
  if (card.v === 'rev') { if (G.mains.length === 2) saut = true; else G.sens = -G.sens; }
  carFinTour(G, cfg, R, saut);
}

function carChoisirCouleur(G, cfg, couleur, R) {
  G.couleur = couleur;
  G.phase = 'jeu';
  G.log.push('Couleur choisie : ' + G.cols[couleur].nom);
  carFinTour(G, cfg, R, false);
}

function carPiocher(G, cfg, p, R) {
  if (G.pending.n > 0) {
    const n = G.pending.n;
    for (let k = 0; k < n; k++) { const c = carTirer(G, R); if (c) G.mains[p].push(c); }
    G.log.push(G.nom[p] + ' pioche ' + n + ' cartes.');
    G.pending = { type: null, n: 0 };
    carFinTour(G, cfg, R, false);
    return;
  }
  const c = carTirer(G, R);
  if (!c) return;
  G.mains[p].push(c);
  G.log.push(G.nom[p] + ' pioche une carte.');
  if (cfg.piocheJouable && carJouable(G, cfg, c)) { G.aPioche = true; return; }
  carFinTour(G, cfg, R, false);
}

function carFinManche(G, cfg, gagnant, R) {
  let total = 0;
  G.mains.forEach((m, p) => { if (p !== gagnant) m.forEach(c => { total += carPoints(c, cfg); }); });
  G.scores[gagnant] += total;
  G.gagnant = gagnant;
  G.log.push(G.nom[gagnant] + ' remporte la manche : +' + total + ' points.');
  const max = Math.max(...G.scores);
  if (max >= cfg.scoreCible) {
    const best = G.scores.indexOf(max);
    G.finPartie = best; G.phase = 'fin';
    G.log.push('Fin de partie : ' + G.nom[best] + ' gagne !');
  } else G.phase = 'manche';
}

function carNouvelleManche(g, R) {
  const old = g.etat;
  const nm = carNew(g, old.nom, R);          // nouveau paquet, mains et couleurs du jeu
  nm.scores = old.scores;                     // on garde score et journal
  nm.log = old.log;
  nm.manche = old.manche + 1;
  nm.cur = old.gagnant;                       // celui qui a vidé sa main commence
  nm.log.push('Manche ' + nm.manche + ' commence.');
  g.etat = nm;
}

/* ---------- Vue ---------- */
function carCarte(G, card, i, jouable, actif) {
  const bg = card.c >= 0 ? G.cols[card.c].hex : '';
  const cls = (card.c < 0 ? 'wild' : '') + (jouable ? '' : ' dis');
  const attrs = jouable ? `data-a="${actif}" data-i="${i}"` : '';
  return `<div class="card-u ${cls}" style="${bg ? 'background:' + bg : ''}" ${attrs} title="${esc(symNom(card.v))}">${esc(symLabel(card.v))}<small>${card.c >= 0 ? esc(G.cols[card.c].nom) : 'Joker'}</small></div>`;
}

function carVue(g) {
  const G = g.etat, c = g.cfg;
  if (G.phase === 'fin') {
    const best = G.finPartie;
    return `<div class="card center pop"><div class="emo bounce">🏆</div><h2>${esc(G.nom[best])} gagne la partie !</h2>
      <p>Score final : ${G.scores.map((s, p) => esc(G.nom[p]) + ' ' + s).join(' · ')}</p>
      <ul class="log" style="max-height:220px;margin:12px 0">${G.log.slice(-20).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <button class="btn green big" data-a="c-rejouer">Nouvelle partie</button></div>`;
  }
  if (G.phase === 'manche') {
    return `<div class="card center pop"><div class="emo">🎉</div><h2>Manche ${G.manche} terminée</h2>
      <p>${esc(G.nom[G.gagnant])} a vidé sa main.</p>
      <div class="gridcard" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr));margin:12px 0">${G.nom.map((n, p) => `<div class="cell">${esc(n)}<b style="display:block;font-size:20px">${G.scores[p]}</b></div>`).join('')}</div>
      <button class="btn green big" data-a="c-manche">Manche suivante →</button></div>`;
  }
  const p = G.cur;
  const top = carTop(G);
  const pilePt = top ? carCarte(G, top, -1, false, '') : '';
  const phaseCouleur = G.phase === 'couleur';
  const main = G.mains[p];
  const pendingTxt = G.pending.n > 0 ? `<span class="tag red">+${G.pending.n} à piocher</span>` : '';
  const corps = phaseCouleur
    ? `<h3>${esc(G.nom[G.pendingPlayer])} choisit la couleur</h3><div class="choices">${G.cols.map((co, k) => `<button class="btn" style="background:${co.hex};box-shadow:0 5px 0 rgba(0,0,0,.25)" data-a="c-couleur" data-k="${k}">${esc(co.nom)}</button>`).join('')}</div>`
    : `<h3>🎴 À ${esc(G.nom[p])} de jouer</h3>
       ${G.montre
         ? `<div class="hand">${main.map((card, i) => carCarte(G, card, i, G.pending.n > 0 ? carJouable(G, c, card) : carJouable(G, c, card), 'c-jouer')).join('')}</div>
            <div class="row" style="justify-content:center">
              <button class="btn blue" data-a="c-piocher">Piocher ${G.pending.n > 0 ? '(+' + G.pending.n + ')' : ''}</button>
              ${G.aPioche ? '<button class="btn ghost" data-a="c-passer">Ne pas jouer la carte piochée</button>' : ''}
              ${main.length === 1 && c.direUno && !G.dit[p] ? '<button class="btn yellow" data-a="c-uno">UNO !</button>' : ''}
              <button class="btn ghost small" data-a="c-cacher">Cacher ma main</button>
            </div>`
         : `<p class="help">Passez l’écran. Quand c’est votre tour, appuyez ci-dessous pour voir votre main.</p>
            <button class="btn purple big" data-a="c-montrer">Voir ma main (${main.length} cartes)</button>`}`;
  const attrapables = c.direUno ? G.mains.map((m, q) => (m.length === 1 && !G.dit[q] && q !== p) ? q : -1).filter(q => q >= 0) : [];
  return `<div class="row" style="margin-bottom:10px"><b>Manche ${G.manche}</b> <span class="tag">${G.sens > 0 ? '↻ sens horaire' : '↺ sens antihoraire'}</span>
     <span class="tag">Couleur : ${esc(G.cols[G.couleur].nom)} <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${G.cols[G.couleur].hex};vertical-align:middle"></span></span> ${pendingTxt}</div>
    <div class="gamegrid"><div>
      <div class="card center"><div class="row" style="justify-content:center;gap:28px;align-items:center">
        <div><div class="help">Défausse</div><div class="pile">${pilePt}</div></div>
        <div><div class="help">Pioche</div><div style="font-size:30px;font-weight:900">${G.pioche.length}</div></div></div>
        <div style="margin-top:14px">${corps}</div>
        ${attrapables.length ? `<div class="row" style="justify-content:center;margin-top:12px">${attrapables.map(q => `<button class="btn red small" data-a="c-attraper" data-p="${q}">Attraper ${esc(G.nom[q])} (pas de UNO)</button>`).join('')}</div>` : ''}
      </div></div>
    <aside>
      <div class="card"><h3>Joueurs</h3>${G.nom.map((n, q) => `<div class="pl ${q === p ? 'cur' : ''}"><span class="av" style="background:${col(q)}">${esc(init(n))}</span>
        <span class="grow">${esc(n)} ${G.mains[q].length === 1 && G.dit[q] ? '<span class="tag yellow">UNO</span>' : ''}</span>
        <span class="tag">${G.mains[q].length} cartes</span><b>${G.scores[q]}</b></div>`).join('')}</div>
      <div class="card"><h3>Journal</h3><ul class="log">${G.log.slice(-20).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>
    </aside></div>`;
}

/* ---------- Moteur ---------- */
const CAR = {
  id: 'cartes',
  nom: 'Jeu de cartes (Uno)',
  icone: '🃏',
  famille: 'Cartes',
  desc: 'Poser ses cartes de même couleur ou de même symbole, avec des cartes action et des jokers. Premier à vider sa main.',
  sections: CAR_SECTIONS,
  contenu: CAR_CONTENU,
  fiche: CAR_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  // une variante n’est retenue que si le paquet peut distribuer toutes les mains
  valide: g => carPaquet(g, () => 0.5).length >= g.cfg.nbJoueurs * g.cfg.mainDepart + 1,

  start(g, names) { return carNew(g, names, Math.random); },

  vue: carVue,

  act(a, el, g) {
    const G = g.etat, c = g.cfg, p = G.cur;
    switch (a) {
      case 'c-montrer': G.montre = true; break;
      case 'c-cacher': G.montre = false; break;
      case 'c-jouer': {
        const i = Number(el.dataset.i);
        if (G.phase !== 'jeu' || !carJouable(G, c, G.mains[p][i])) break;
        if (G.aPioche && G.mains[p][i] === undefined) break;
        carJouer(G, c, p, i, Math.random);
        break;
      }
      case 'c-piocher': carPiocher(G, c, p, Math.random); break;
      case 'c-passer': carFinTour(G, c, Math.random, false); break;
      case 'c-couleur': carChoisirCouleur(G, c, Number(el.dataset.k), Math.random); break;
      case 'c-uno': G.dit[p] = true; G.log.push(G.nom[p] + ' dit UNO !'); break;
      case 'c-attraper': {
        const q = Number(el.dataset.p);
        for (let k = 0; k < c.penaliteUno; k++) { const card = carTirer(G, Math.random); if (card) G.mains[q].push(card); }
        G.dit[q] = true;
        G.log.push(G.nom[q] + ' a oublié UNO et pioche ' + c.penaliteUno + ' cartes.');
        break;
      }
      case 'c-manche': carNouvelleManche(g, Math.random); break;
      case 'c-rejouer': g.etat = this.start(g, G.nom); break;
    }
  },

  resume(g) {
    const c = g.cfg;
    return [
      ['Joueurs', String(c.nbJoueurs)],
      ['Cartes par main', String(c.mainDepart)],
      ['Paquet', (carCouleurs(g).length) + ' couleurs · chiffres 0 à ' + c.valeursMax + (c.cartesAction ? ' · actions ×' + c.copiesAction : '') + (c.joker ? ' · ' + c.copiesJoker + ' jokers' : '') + (c.plus4 ? ' · ' + c.copiesPlus4 + ' +4' : '')],
      ['Empilement des +2', c.empilement ? 'oui' : 'non'],
      ['UNO', c.direUno ? 'à dire (pénalité ' + c.penaliteUno + ')' : 'pas de règle'],
      ['Score cible', String(c.scoreCible)],
    ];
  },

  check(g) {
    const w = [];
    const n = carPaquet(g, () => 0.5).length;
    if (n < g.cfg.nbJoueurs * g.cfg.mainDepart + 5) w.push('Le paquet est trop petit pour distribuer les mains : augmentez les cartes ou réduisez le nombre de joueurs.');
    if (g.cfg.mainDepart * g.cfg.nbJoueurs > n) w.push('Il manque des cartes pour toutes les mains.');
    return w;
  },
};

registerMoteur(CAR);
