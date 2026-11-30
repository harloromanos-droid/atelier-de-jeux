'use strict';
/* =====================================================================
   MOTEUR « PLATEAU » : type Monopoly.
   Plateau entièrement éditable (cases, prix, loyers, groupes), dés,
   prison, cartes chance/caisse, encheres, maisons, faillite.
   ===================================================================== */

const PLA_SECTIONS = [
{ titre: 'Partie', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 2, max: 8, def: 4, label: 'Nombre de joueurs' },
  { k: 'argentDepart', t: 'num', min: 500, max: 3000, step: 100, def: 1500, label: 'Argent de départ' },
  { k: 'salairePassage', t: 'num', min: 0, max: 500, step: 10, def: 200, label: 'Somme reçue en passant par le départ' },
  { k: 'victoireTours', t: 'num', min: 0, max: 300, def: 0, label: 'Nombre de tours maximum (0 = illimité)', aide: 'Au-delà, le joueur le plus riche (argent + propriétés) gagne.' },
  { k: 'faillite', t: 'bool', def: true, label: 'Faillite : un joueur qui passe sous zéro est éliminé' },
]},
{ titre: 'Dés', icone: '🎲', items: [
  { k: 'nbDes', t: 'sel', def: '2', label: 'Nombre de dés', opts: [['1', 'Un dé'], ['2', 'Deux dés']] },
  { k: 'doublesRejouer', t: 'bool', def: true, label: 'Un double permet de rejouer' },
  { k: 'prisonDoubles', t: 'num', min: 0, max: 6, def: 3, label: 'Nombre de doubles d’affilée menant en prison (0 = jamais)' },
]},
{ titre: 'Prison', icone: '🔒', items: [
  { k: 'prisonTours', t: 'num', min: 0, max: 5, def: 2, label: 'Tours en prison (0 = simple visite)' },
  { k: 'caution', t: 'num', min: 0, max: 1000, step: 10, def: 50, label: 'Caution pour sortir de prison' },
]},
{ titre: 'Achats et encheres', icone: '🏷️', items: [
  { k: 'encheres', t: 'bool', def: true, label: 'Enchères si on refuse d’acheter une propriété' },
]},
{ titre: 'Loyers et constructions', icone: '🏠', items: [
  { k: 'doubleGroupe', t: 'bool', def: true, label: 'Loyer doublé si on possède tout le groupe (sans maison)' },
  { k: 'maisons', t: 'bool', def: true, label: 'Constructions de maisons' },
  { k: 'maisonsMax', t: 'num', min: 0, max: 4, def: 4, label: 'Maisons maximum par propriété' },
  { k: 'coefMaison', t: 'num', min: 10, max: 200, step: 10, def: 50, label: 'Coût d’une maison (% du prix)' },
  { k: 'multMaison', t: 'num', min: 1, max: 10, def: 3, label: 'Multiplication du loyer par maison (+x)' },
  { k: 'loyerGare', t: 'num', min: 10, max: 200, step: 5, def: 25, label: 'Gare : loyer pour la première, doublé à chaque gare de plus' },
  { k: 'coefComp1', t: 'num', min: 1, max: 20, def: 4, label: 'Compagnie seule : loyer = dés × ' },
  { k: 'coefComp2', t: 'num', min: 1, max: 20, def: 10, label: 'Deux compagnies : loyer = dés × ' },
]},
{ titre: 'Cagnotte', icone: '💰', items: [
  { k: 'cagnotte', t: 'bool', def: false, label: 'Les taxes alimentent une cagnotte gagnée par le joueur qui tombe sur le Parc' },
]},
];

const PLA_CONTENU = [
  { k: 'plateau', label: 'Plateau (24 cases)', rows: 14,
    aide: 'Une case par ligne, dans l’ordre du plateau. Format : type | nom | groupe | prix | loyer. Types : depart, propriete, gare, compagnie, chance, caisse, taxe, prison, parc, allez-prison. Pour une taxe, le prix est le montant à payer.',
    def: [
'depart | Départ | | 0 | 0',
'propriete | Rue du Mot-de-Passe | Brun | 60 | 2',
'caisse | Caisse de sécurité | | 0 | 0',
'propriete | Avenue du Phishing | Brun | 60 | 4',
'taxe | Taxe de connexion | | 200 | 0',
'gare | Gare du Réseau | | 200 | 0',
'propriete | Boulevard du Wi-Fi | Bleu | 100 | 6',
'chance | Chance | | 0 | 0',
'propriete | Quai des Mises à jour | Bleu | 100 | 6',
'prison | Prison (visite) | | 0 | 0',
'propriete | Rue des Sauvegardes | Rose | 140 | 10',
'compagnie | Compagnie électrique | | 150 | 0',
'propriete | Allée des Sauvegardes | Rose | 140 | 10',
'chance | Chance | | 0 | 0',
'propriete | Place du VPN | Rose | 160 | 12',
'gare | Gare du Cloud | | 200 | 0',
'propriete | Rue du Pare-feu | Orange | 180 | 14',
'parc | Parc des Droits | | 0 | 0',
'propriete | Avenue du Chiffrement | Orange | 180 | 14',
'caisse | Caisse de sécurité | | 0 | 0',
'propriete | Boulevard de la CNIL | Orange | 200 | 16',
'gare | Gare du Serveur | | 200 | 0',
'compagnie | Compagnie télécom | | 150 | 0',
'allez-prison | Allez en prison | | 0 | 0',
    ].join('\n') },
  { k: 'cartes', label: 'Cartes chance et caisse', rows: 8,
    aide: 'Une carte par ligne : texte | effet | valeur. Effets : gain (on reçoit la valeur), perte (on paie la valeur), reculer (on recule de la valeur de cases), aller (on va à la case numéro valeur, en comptant à partir de 0), prison.',
    def: [
'Audit de sécurité réussi : vous recevez 150 | gain | 150',
'Amende RGPD : vous payez 200 | perte | 200',
'Panne serveur : reculez de 3 cases | reculer | 3',
'Allez à la gare du Réseau | aller | 5',
'Faux mail : allez en prison | prison | 0',
'Sauvegarde réussie : vous recevez 100 | gain | 100',
'Frais de maintenance : vous payez 50 | perte | 50',
'Mise à jour urgente : allez à la case départ | aller | 0',
    ].join('\n') },
];

const PLA_FICHE = {
  description: 'Chacun lance les dés, avance sur un plateau de cyber-quartiers, achète des propriétés, paie les loyers et construit des maisons. Le dernier joueur solvable l’emporte.',
  materiel: 'Un plateau (généré par l’atelier), des dés (ou le dé de l’appli), l’argent de jeu, des pions.',
  deroulement: '1. Lancer les dés et avancer. 2. Case libre : acheter ou mettre aux encheres. 3. Case d’un autre joueur : payer le loyer. 4. Cartes chance et caisse. 5. Fin du tour, joueur suivant.',
  actions: 'Lancer les dés, acheter ou enchérir, construire des maisons sur un groupe complet, payer la caution pour sortir de prison.',
  objectif: 'Rester le dernier joueur qui n’est pas en faillite, ou être le plus riche à la limite de tours.',
  variantes: 'Cagnotte du Parc, loyers doublés, maisons, nombre de tours limité, plateau différent.',
};

/* ---------- Données ---------- */
function plBoard(g) {
  return lines(g.contenu.plateau).map(l => {
    const [type, nom, groupe, prix, loyer] = parts(l, 5);
    return { type: type || 'propriete', nom: nom || 'Case', groupe, prix: Number(prix) || 0, loyer: Number(loyer) || 0 };
  });
}
function plCartes(g) {
  return lines(g.contenu.cartes).map(l => {
    const [texte, effet, val] = parts(l, 3);
    return { texte: texte || '…', effet: effet || 'gain', v: Number(val) || 0 };
  });
}
const PROPRIETE = t => t === 'propriete' || t === 'gare' || t === 'compagnie';
const GROUPE_COL = g => COLORS[(norm(g).length + g.charCodeAt(0)) % COLORS.length];

/* ---------- Logique ---------- */
function plNew(g, names, R) {
  const c = g.cfg, b = plBoard(g);
  const cartes = plCartes(g);
  const G = {
    board: b, cartesList: cartes,
    j: names.map((nom, i) => ({ nom, argent: c.argentDepart, pos: 0, prison: 0, doublesN: 0, vivant: true, proprietes: [] })),
    owner: b.map(() => null), maisons: b.map(() => 0),
    cur: 0, phase: 'lancer', dice: [0, 0], rejoue: false, tour: 1, jackpot: 0,
    carte: null, enchere: null, gagnant: null, fini: false, log: [], ordreCartes: shuffle(cartes.map((_, i) => i), R), ptr: 0,
  };
  G.log.push('Tour 1 : ' + names[0] + ' commence.');
  return G;
}

function plPaye(G, c, p, montant, creancier) {
  const j = G.j[p];
  j.argent -= montant;
  if (creancier != null) G.j[creancier].argent += montant;
  if (j.argent < 0 && c.faillite) plFaillite(G, p);
}

function plFaillite(G, p) {
  const j = G.j[p];
  if (!j.vivant) return;
  j.vivant = false;
  G.owner = G.owner.map(o => (o === p ? null : o));
  G.maisons = G.maisons.map((h, k) => (G.owner[k] === null ? 0 : h));
  j.proprietes = [];
  G.log.push(j.nom + ' est en faillite et sort du jeu.');
}

function plAller(G, c, p, k, passerDepart) {
  const j = G.j[p];
  const N = G.board.length;
  if (passerDepart && k < j.pos) { j.argent += c.salairePassage; G.log.push(j.nom + ' passe par le départ : +' + c.salairePassage + '.'); }
  j.pos = ((k % N) + N) % N;
}

function plPrison(G, c, p) {
  const b = G.board, j = G.j[p];
  const idx = b.findIndex(x => x.type === 'prison');
  j.pos = idx >= 0 ? idx : 0;
  if (c.prisonTours > 0) { j.prison = c.prisonTours; G.log.push(j.nom + ' va en prison.'); }
  else G.log.push(j.nom + ' est envoyé en prison (simple visite).');
  G.rejoue = false;
}

function plLoyer(G, c, k) {
  const b = G.board, cs = b[k], p = G.owner[k];
  if (cs.type === 'gare') { const n = G.owner.filter((o, i) => o === p && b[i].type === 'gare').length; return c.loyerGare * Math.pow(2, n - 1); }
  if (cs.type === 'compagnie') { const n = G.owner.filter((o, i) => o === p && b[i].type === 'compagnie').length; return G.dice[0] + G.dice[1] > 0 ? (G.dice[0] + G.dice[1]) * (n >= 2 ? c.coefComp2 : c.coefComp1) : 0; }
  const h = G.maisons[k] || 0;
  let r = cs.loyer * (1 + c.multMaison * h);
  if (h === 0 && c.doubleGroupe && plGroupeComplet(G, b, p, cs.groupe)) r *= 2;
  return r;
}

function plGroupeComplet(G, b, p, groupe) {
  const idx = b.map((x, i) => i).filter(i => b[i].type === 'propriete' && b[i].groupe === groupe);
  return idx.length > 0 && idx.every(i => G.owner[i] === p);
}

function plValeurNette(G, c, p) {
  const b = G.board;
  let v = G.j[p].argent;
  b.forEach((x, k) => { if (G.owner[k] === p) v += x.prix + (G.maisons[k] || 0) * x.prix * c.coefMaison / 100; });
  return v;
}

function plAtterrir(G, c, p, R) {
  const b = G.board, j = G.j[p], k = j.pos, cs = b[k];
  G.phase = 'fin';
  switch (cs.type) {
    case 'allez-prison': plPrison(G, c, p); break;
    case 'taxe':
      plPaye(G, c, p, cs.prix, null);
      if (c.cagnotte) G.jackpot += cs.prix;
      G.log.push(j.nom + ' paie la taxe : ' + cs.prix + '.');
      break;
    case 'parc':
      if (c.cagnotte && G.jackpot > 0) { j.argent += G.jackpot; G.log.push(j.nom + ' gagne la cagnotte du Parc : ' + G.jackpot + '.'); G.jackpot = 0; }
      break;
    case 'chance': case 'caisse': plCarte(G, c, p, R, cs.type); break;
    case 'depart': case 'prison': break;
    default:
      if (PROPRIETE(cs.type)) {
        const o = G.owner[k];
        if (o === null) { if (j.argent >= cs.prix || c.encheres) { G.phase = 'achat'; } else G.log.push(cs.nom + ' est libre mais trop cher.'); }
        else if (o !== p && G.j[o].vivant) {
          const l = plLoyer(G, c, k);
          G.log.push(j.nom + ' paie ' + l + ' à ' + G.j[o].nom + ' (' + cs.nom + ').');
          plPaye(G, c, p, l, o);
        }
      }
  }
  if (!j.vivant) G.phase = 'fin';
}

function plCarte(G, c, p, R, type) {
  const list = G.cartesList;
  if (!list.length) { G.log.push('Aucune carte ' + type + ' à piocher.'); return; }
  if (G.ptr >= G.ordreCartes.length) { G.ordreCartes = shuffle(list.map((_, i) => i), R); G.ptr = 0; }
  const carte = list[G.ordreCartes[G.ptr++]];
  const j = G.j[p];
  const N = G.board.length;
  switch (carte.effet) {
    case 'gain': j.argent += carte.v; break;
    case 'perte': plPaye(G, c, p, carte.v, null); break;
    case 'reculer': j.pos = ((j.pos - carte.v) % N + N) % N; break;
    case 'aller': plAller(G, c, p, carte.v, true); break;
    case 'prison': plPrison(G, c, p); break;
  }
  G.log.push((type === 'chance' ? 'Chance' : 'Caisse') + ' pour ' + j.nom + ' : ' + carte.texte);
  G.carte = { type, texte: carte.texte };
  G.phase = 'carte';
}

/* ---------- Vue ---------- */
function plVue(g) {
  const G = g.etat, c = g.cfg, b = plBoard(g);
  if (G.fini) {
    const w = G.j[G.gagnant];
    return `<div class="card center pop"><div class="emo bounce">🏆</div><h2>${esc(w.nom)} remporte la partie !</h2>
      <ul class="log" style="max-height:200px;margin:12px 0">${G.log.slice(-15).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <button class="btn green big" data-a="p-rejouer">Nouvelle partie</button></div>`;
  }
  const p = G.cur, j = G.j[p];
  let zone = '';
  if (G.phase === 'lancer') {
    const enPrison = j.prison > 0;
    zone = `<h3>🎲 ${esc(j.nom)}, à vous</h3>
      ${enPrison ? `<p class="help">En prison (encore ${j.prison} tour(s)). Un double vous libère.</p>
        ${j.argent >= c.caution ? `<button class="btn yellow" data-a="p-caution">Payer la caution (${c.caution})</button>` : ''}` : ''}
      <button class="btn green big" data-a="p-lancer">Lancer les dés</button>`;
  } else if (G.phase === 'achat') {
    const cs = b[j.pos];
    zone = `<h3>${esc(cs.nom)} est libre</h3><p>Prix : <b>${cs.prix}</b> · Votre argent : ${j.argent}</p>
      <div class="choices">
        <button class="btn green" data-a="p-acheter" ${j.argent >= cs.prix ? '' : 'disabled'}>Acheter</button>
        ${c.encheres ? '<button class="btn orange" data-a="p-enchere-start">Mettre aux encheres</button>' : ''}
      </div>`;
  } else if (G.phase === 'enchere') {
    const E = G.enchere, cs = b[E.k], actif = E.actifs[E.idx];
    const jj = G.j[actif];
    zone = `<h3>Enchère : ${esc(cs.nom)}</h3><p>Offre actuelle : <b>${E.prix}</b> ${E.meilleur >= 0 ? '(' + esc(G.j[E.meilleur].nom) + ')' : ''}</p>
      <p>À <b>${esc(jj.nom)}</b> (argent ${jj.argent})</p>
      <div class="choices">
        ${[10, 50, 100].map(m => `<button class="btn blue" data-a="p-mise" data-m="${m}" ${jj.argent >= E.prix + m ? '' : 'disabled'}>+${m}</button>`).join('')}
        <button class="btn ghost" data-a="p-passe">Passer</button>
      </div>`;
  } else if (G.phase === 'carte') {
    zone = `<h3>${G.carte.type === 'chance' ? '❓ Chance' : '🗂️ Caisse'}</h3><p style="font-size:18px">${esc(G.carte.texte)}</p>
      <button class="btn green" data-a="p-ok">OK</button>`;
  } else {
    zone = `<h3>Fin du tour de ${esc(j.nom)}</h3>
      ${G.rejoue ? '<p class="help">Double : ' + esc(j.nom) + ' rejoue.</p>' : ''}
      <button class="btn purple big" data-a="p-fin">${G.rejoue ? 'Rejouer →' : 'Joueur suivant →'}</button>`;
  }
  // grille du plateau
  const cells = b.map((cs, k) => {
    const o = G.owner[k];
    const toks = G.j.map((jj, q) => (jj.pos === k && jj.vivant) ? `<span class="av" style="width:22px;height:22px;font-size:11px;background:${col(q)}">${esc(init(jj.nom))}</span>` : '').join('');
    const h = G.maisons[k] || 0;
    return `<div class="cell ${k === j.pos ? 'on' : ''} ${o !== null ? 'own' : ''}" style="min-height:92px;text-align:left;position:relative;border-top:6px solid ${PROPRIETE(cs.type) ? GROUPE_COL(cs.groupe || cs.nom) : '#ccc'}">
      <div style="font-size:12px;line-height:1.2">${esc(cs.nom)}</div>
      ${PROPRIETE(cs.type) ? `<div class="help" style="font-size:11px">${cs.prix}${o !== null ? ' · ' + esc(G.j[o].nom) : ''}${h ? ' · 🏠' + h : ''}</div>` : `<div class="help" style="font-size:11px">${esc(cs.type)}</div>`}
      <div class="row" style="gap:3px;margin-top:4px">${toks}</div></div>`;
  }).join('');
  // constructions possibles pour le joueur courant
  const maisonBtns = [];
  if (c.maisons) b.forEach((cs, k) => {
    if (cs.type === 'propriete' && G.owner[k] === p && plGroupeComplet(G, b, p, cs.groupe) && (G.maisons[k] || 0) < c.maisonsMax) {
      const cout = Math.round(cs.prix * c.coefMaison / 100);
      maisonBtns.push(`<button class="btn ghost small" data-a="p-maison" data-k="${k}" ${j.argent >= cout ? '' : 'disabled'}>🏠 ${esc(cs.nom)} (${cout})</button>`);
    }
  });
  return `<div class="row" style="margin-bottom:10px"><b>Tour ${G.tour}${c.victoireTours ? ' / ' + c.victoireTours : ''}</b>
    <span class="tag">Cagnotte : ${G.jackpot}</span><span class="tag">Dés : ${G.dice[0] || '–'} ${c.nbDes >= 2 ? G.dice[1] : ''}</span></div>
  <div class="gamegrid"><div>
    <div class="card"><div class="gridcard" style="grid-template-columns:repeat(6,1fr);gap:6px">${cells}</div></div>
    <div class="card center">${zone}</div>
    ${maisonBtns.length ? `<div class="card"><h3>Constructions</h3><div class="row">${maisonBtns.join('')}</div></div>` : ''}
  </div>
  <aside>
    <div class="card"><h3>Joueurs</h3>${G.j.map((jj, q) => `<div class="pl ${q === p ? 'cur' : ''} ${jj.vivant ? '' : 'out'}">
      <span class="av" style="background:${col(q)}">${esc(init(jj.nom))}</span><span class="grow">${esc(jj.nom)}${jj.prison > 0 ? ' 🔒' : ''}</span>
      <b>${jj.argent}</b></div>`).join('')}</div>
    <div class="card"><h3>Journal</h3><ul class="log">${G.log.slice(-25).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>
  </aside></div>`;
}

/* ---------- Moteur ---------- */
function plLancerDes(g, G, c, R) {
  const d1 = rnd(R, 6) + 1, d2 = c.nbDes >= 2 ? rnd(R, 6) + 1 : 0;
  const dbl = c.nbDes >= 2 && d1 === d2;
  G.dice = [d1, d2];
  const p = G.cur, j = G.j[p];
  G.log.push(j.nom + ' lance ' + (c.nbDes >= 2 ? d1 + ' + ' + d2 + ' = ' + (d1 + d2) : d1) + (dbl ? ' (double)' : '') + '.');
  if (j.prison > 0) {
    if (dbl) { j.prison = 0; G.log.push(j.nom + ' sort de prison grâce au double.'); }
    else { j.prison--; G.log.push(j.nom + ' reste en prison.'); G.rejoue = false; G.phase = 'fin'; return; }
  }
  if (dbl) {
    j.doublesN = (j.doublesN || 0) + 1;
    if (c.prisonDoubles > 0 && j.doublesN >= c.prisonDoubles) { j.doublesN = 0; plPrison(G, c, p); G.phase = 'fin'; return; }
  } else j.doublesN = 0;
  plAller(G, c, p, j.pos + d1 + d2, true);
  G.rejoue = dbl && c.doublesRejouer;
  plAtterrir(G, c, p, R);
  if (G.phase === 'fin' && !j.vivant) G.rejoue = false;
}

function plFinTour(g, G, c) {
  const N = G.j.length;
  const vivants = G.j.filter(x => x.vivant);
  if (vivants.length <= 1) { plTerminer(g, G, vivants.length ? G.j.indexOf(vivants[0]) : -1); return; }
  if (c.victoireTours && G.tour >= c.victoireTours) {
    let best = -1, bv = -Infinity;
    G.j.forEach((x, q) => { if (x.vivant) { const v = plValeurNette(G, c, q); if (v > bv) { bv = v; best = q; } } });
    plTerminer(g, G, best); return;
  }
  G.phase = 'lancer';
  if (G.rejoue && G.j[G.cur].vivant) { G.log.push(G.j[G.cur].nom + ' rejoue (double).'); return; }
  G.rejoue = false;
  let n = G.cur;
  do { const prev = n; n = (n + 1) % N; if (n <= prev) { G.tour++; G.log.push('Tour ' + G.tour + '.'); } } while (!G.j[n].vivant);
  G.cur = n;
}

function plTerminer(g, G, gagnant) {
  G.fini = true; G.gagnant = gagnant; G.phase = 'fin';
  G.log.push(gagnant >= 0 ? 'Fin de partie : ' + G.j[gagnant].nom + ' gagne !' : 'Fin de partie : égalité.');
}

function plAchat(g, G, c) {
  const p = G.cur, j = G.j[p], k = j.pos, cs = plBoard(g)[k];
  if (j.argent < cs.prix) return;
  G.owner[k] = p; j.argent -= cs.prix; j.proprietes.push(k);
  G.log.push(j.nom + ' achète ' + cs.nom + ' (' + cs.prix + ').');
  G.phase = 'fin';
}

const PLA = {
  id: 'plateau',
  nom: 'Plateau (Monopoly)',
  icone: '🏠',
  famille: 'Plateau',
  desc: 'Acheter des quartiers, payer les loyers, construire des maisons, et ruiner les autres.',
  sections: PLA_SECTIONS,
  contenu: PLA_CONTENU,
  fiche: PLA_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g, names) {
    return plNew(g, names, Math.random);
  },

  vue: plVue,

  act(a, el, g) {
    const G = g.etat, c = g.cfg;
    const p = G.cur, j = G.j[p];
    switch (a) {
      case 'p-lancer': if (G.phase === 'lancer') plLancerDes(g, G, c, Math.random); break;
      case 'p-caution':
        if (j.prison > 0 && j.argent >= c.caution) { j.argent -= c.caution; j.prison = 0; G.log.push(j.nom + ' paie la caution et sort de prison.'); }
        break;
      case 'p-acheter': if (G.phase === 'achat') plAchat(g, G, c); break;
      case 'p-enchere-start': {
        const k = j.pos;
        const actifs = []; for (let q = 1; q <= G.j.length; q++) { const x = (p + q) % G.j.length; if (G.j[x].vivant) actifs.push(x); }
        G.enchere = { k, prix: 0, meilleur: -1, actifs, idx: 0 };
        G.phase = 'enchere';
        G.log.push('Enchère sur ' + plBoard(g)[k].nom + '.');
        break;
      }
      case 'p-mise': {
        const E = G.enchere, q = E.actifs[E.idx], m = Number(el.dataset.m);
        if (G.j[q].argent >= E.prix + m) { E.prix += m; E.meilleur = q; G.log.push(G.j[q].nom + ' enchérit à ' + E.prix + '.'); E.idx = (E.idx + 1) % E.actifs.length; }
        break;
      }
      case 'p-passe': {
        const E = G.enchere, q = E.actifs[E.idx];
        E.actifs.splice(E.idx, 1);
        G.log.push(G.j[q].nom + ' passe.');
        if (E.idx >= E.actifs.length) E.idx = 0;
        if (E.actifs.length <= 1) {
          const w = E.meilleur;
          if (w >= 0 && E.prix > 0) { const cs = plBoard(g)[E.k]; G.owner[E.k] = w; G.j[w].argent -= E.prix; G.j[w].proprietes.push(E.k); G.log.push(G.j[w].nom + ' remporte ' + cs.nom + ' pour ' + E.prix + '.'); }
          else G.log.push('Personne n’achète la propriété.');
          G.enchere = null; G.phase = 'fin';
        }
        break;
      }
      case 'p-maison': {
        const k = Number(el.dataset.k), cs = plBoard(g)[k];
        const cout = Math.round(cs.prix * c.coefMaison / 100);
        if (G.owner[k] === p && j.argent >= cout && (G.maisons[k] || 0) < c.maisonsMax) { j.argent -= cout; G.maisons[k] = (G.maisons[k] || 0) + 1; G.log.push(j.nom + ' construit une maison à ' + cs.nom + '.'); }
        break;
      }
      case 'p-ok': if (G.phase === 'carte') { G.carte = null; G.phase = 'fin'; } break;
      case 'p-fin': plFinTour(g, G, c); break;
      case 'p-rejouer': g.etat = this.start(g, G.j.map(x => x.nom)); break;
    }
    // faillite : si le joueur courant est éliminé pendant son tour, on passe la main
    if (G.phase === 'fin' && !G.j[G.cur].vivant && !G.fini) plFinTour(g, G, c);
  },

  resume(g) {
    const c = g.cfg, b = plBoard(g);
    return [
      ['Joueurs', String(c.nbJoueurs)],
      ['Argent de départ', String(c.argentDepart)],
      ['Passage du départ', '+' + c.salairePassage],
      ['Cases du plateau', String(b.length) + ' (' + b.filter(x => x.type === 'propriete').length + ' propriétés)'],
      ['Dés', c.nbDes >= 2 ? 'deux dés' : 'un dé'],
      ['Prison', c.prisonTours ? c.prisonTours + ' tours (caution ' + c.caution + ')' : 'simple visite'],
      ['Constructions', c.maisons ? 'maisons jusqu’à ' + c.maisonsMax : 'aucune'],
      ['Tours maximum', c.victoireTours ? String(c.victoireTours) : 'illimité'],
    ];
  },

  check(g) {
    const w = [], b = plBoard(g);
    if (b.length < 8) w.push('Le plateau est très court : ajoutez des cases.');
    if (!b.some(x => x.type === 'prison')) w.push('Aucune case prison : le joueur ne pourra pas être emprisonné.');
    if (!b.some(x => x.type === 'propriete')) w.push('Aucune propriété : le jeu n’a pas d’enjeu d’achat.');
    return w;
  },
};

registerMoteur(PLA);
