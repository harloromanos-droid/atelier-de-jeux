'use strict';
/* =====================================================================
   MOTEUR « PARTY » : type Time’s Up / Devine le mot.
   Par équipes, un joueur fait deviner des mots pendant un temps limité,
   sans prononcer les mots interdits de la carte.
   ===================================================================== */

const PAR_SECTIONS = [
{ titre: 'Équipes', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 2, max: 10, def: 4, label: 'Nombre de joueurs' },
  { k: 'equipes', t: 'num', min: 2, max: 4, def: 2, label: 'Nombre d’équipes', aide: 'Les joueurs sont répartis à tour de rôle entre les équipes.' },
  { k: 'victoirePoints', t: 'num', min: 5, max: 200, step: 5, def: 30, label: 'Points pour gagner' },
]},
{ titre: 'Tours', icone: '⏱️', items: [
  { k: 'tempsTour', t: 'num', min: 20, max: 180, step: 5, def: 60, label: 'Secondes par tour' },
  { k: 'cartesParTour', t: 'num', min: 0, max: 20, def: 0, label: 'Cartes maximum par tour (0 = jusqu’à la fin du temps)' },
  { k: 'passesMax', t: 'num', min: 0, max: 10, def: 2, label: 'Passes autorisées par tour' },
]},
{ titre: 'Points', icone: '⭐', items: [
  { k: 'pointsCarte', t: 'num', min: 1, max: 5, def: 1, label: 'Points par mot trouvé' },
  { k: 'penaliteInterdit', t: 'num', min: 0, max: 3, def: 1, label: 'Points perdus si un mot interdit est dit' },
]},
];

const PAR_CONTENU = [
  { k: 'mots', label: 'Cartes à faire deviner', rows: 16,
    aide: 'Une carte par ligne : mot | mots interdits (séparés par des virgules). Le joueur qui fait deviner ne doit dire ni le mot, ni les interdits.',
    def: [
'Phishing | mail, hameçon, arnaque, pêche',
'Mot de passe | secret, code, mdp, connexion',
'Pare-feu | mur, réseau, filtre, feu',
'Virus | maladie, informatique, contagion, malade',
'Sauvegarde | copie, backup, données, sécurité',
'Clé USB | usb, clé, stick, port',
'Hacker | pirate, ordinateur, code, informatique',
'RGPD | données, règlement, europe, loi',
'Wi-Fi | sans fil, réseau, internet, box',
'VPN | tunnel, réseau, privé, chiffrement',
'Cookie | biscuit, navigateur, site, trace',
'Antivirus | virus, logiciel, protection, scan',
'Chiffrement | code, secret, cryptage, crypter',
'Mise à jour | update, version, nouvelle, installer',
'Rançongiciel | rançon, argent, virus, chiffrer',
'Cyberharcèlement | harcèlement, internet, insultes, réseaux',
    ].join('\n') },
];

const PAR_FICHE = {
  description: 'Deux équipes s’affrontent : un joueur fait deviner des mots à son équipe, sans dire le mot ni les mots interdits. Chaque mot trouvé rapporte des points.',
  materiel: 'Les cartes (dans l’atelier), un écran partagé ou un téléphone pour le chronomètre, de quoi noter les points.',
  deroulement: '1. Une équipe désigne son joueur. 2. Le temps part. 3. Il fait deviner les mots. 4. Les mots interdits font perdre des points. 5. Fin du temps : l’autre équipe joue.',
  actions: 'Faire deviner un mot, passer un mot difficile, valider les mots trouvés.',
  objectif: 'Être la première équipe à atteindre le nombre de points demandé.',
  variantes: 'Nombre d’équipes, temps par tour, passes, pénalités, cartes plus difficiles.',
};

/* ---------- Données ---------- */
function parCartes(g) {
  return lines(g.contenu.mots).map(l => {
    const [mot, interdits] = parts(l, 2);
    return { mot: mot || '…', interdits: (interdits || '').split(',').map(s => s.trim()).filter(Boolean) };
  });
}

/* ---------- Logique ---------- */
function parNew(g, names, R) {
  const c = g.cfg;
  const cartes = parCartes(g);
  if (!cartes.length) throw new Error('la liste de cartes est vide');
  const eq = [];
  for (let t = 0; t < c.equipes; t++) eq.push({ nom: 'Équipe ' + (t + 1), score: 0, joueurs: [], prochain: 0 });
  names.forEach((n, i) => eq[i % c.equipes].joueurs.push(i));
  const G = {
    noms: names, eq, cartes, pioche: shuffle(cartes.map((_, i) => i), R), ptr: 0,
    t: 0, phase: 'pret', carte: null, trouves: 0, passes: 0, pointsTour: 0, cartesTour: 0, log: [],
    fini: false, gagnant: null, dernierTour: '',
  };
  G.log.push('Première équipe : ' + eq[0].nom);
  return G;
}

function parCarteSuivante(G, R) {
  if (G.ptr >= G.pioche.length) { G.pioche = shuffle(G.cartes.map((_, i) => i), R); G.ptr = 0; }
  G.carte = G.cartes[G.pioche[G.ptr++]];
}

function parGiver(G) { const e = G.eq[G.t]; return e.joueurs[e.prochain % e.joueurs.length]; }

function parFinTour(G, c) {
  const e = G.eq[G.t];
  e.score += G.pointsTour;
  G.dernierTour = e.nom + ' : ' + G.trouves + ' mot(s), ' + G.pointsTour + ' point(s) (' + G.passes + ' passe(s)).';
  G.log.push(G.dernierTour);
  e.prochain = (e.prochain + 1) % e.joueurs.length;
  G.phase = 'bilan';
  G.carte = null;
  if (e.score >= c.victoirePoints) { G.fini = true; G.gagnant = G.t; G.phase = 'fin'; G.log.push(e.nom + ' gagne la partie !'); }
}

function parProchainTour(G) {
  G.t = (G.t + 1) % G.eq.length;
  G.trouves = 0; G.passes = 0; G.pointsTour = 0; G.cartesTour = 0;
  G.phase = 'pret';
}

/* ---------- Vue ---------- */
function parVue(g) {
  const G = g.etat, c = g.cfg;
  if (G.fini) {
    const e = G.eq[G.gagnant];
    return `<div class="card center pop"><div class="emo bounce">🏆</div><h2>${esc(e.nom)} gagne !</h2>
      <p>${G.eq.map(x => esc(x.nom) + ' : ' + x.score + ' pts').join(' · ')}</p>
      <button class="btn green big" data-a="par-rejouer">Nouvelle partie</button></div>`;
  }
  const e = G.eq[G.t];
  const giverId = parGiver(G);
  const giver = G.noms[giverId];
  let zone = '';
  if (G.phase === 'pret') {
    zone = `<h2>${esc(e.nom)} joue</h2><p>Le joueur qui fait deviner : <b>${esc(giver)}</b></p>
      <button class="btn green big" data-a="par-commencer">▶ Commencer le temps</button>`;
  } else if (G.phase === 'tour') {
    zone = `${chronoHTML(c.tempsTour)}
      <div class="card" style="background:#fff;border-width:4px;border-color:var(--yellow);margin:8px 0">
        <h1 style="font-size:40px;margin:6px 0">${esc(G.carte.mot)}</h1>
        <p class="help">Interdits : ${G.carte.interdits.map(x => '<span class="tag red">' + esc(x) + '</span>').join(' ') || '—'}</p></div>
      <div class="choices">
        <button class="btn green big" data-a="par-trouve">✓ Trouvé</button>
        <button class="btn ghost" data-a="par-passe" ${G.passes >= c.passesMax ? 'disabled' : ''}>Passer (${c.passesMax - G.passes} restante(s))</button>
        <button class="btn red" data-a="par-interdit">✗ Mot interdit dit</button>
      </div>
      <p class="help">Trouvés ce tour : ${G.trouves} · Points du tour : ${G.pointsTour}</p>`;
  } else if (G.phase === 'bilan') {
    zone = `<h2>Bilan du tour</h2><p>${esc(G.dernierTour)}</p>
      <button class="btn purple big" data-a="par-suite">Équipe suivante →</button>`;
  }
  return `<div class="row" style="margin-bottom:10px">${G.eq.map((x, i) => `<span class="tag ${i === G.t ? 'green' : ''}">${esc(x.nom)} : <b>${x.score}</b> / ${c.victoirePoints}</span>`).join(' ')}</div>
  <div class="gamegrid"><div>
    <div class="card center">${zone || '<p>…</p>'}</div>
  </div>
  <aside>
    <div class="card"><h3>Équipes</h3>${G.eq.map((x, i) => `<div class="pl ${i === G.t ? 'cur' : ''}"><div class="grow"><b>${esc(x.nom)}</b><br>${x.joueurs.map(q => esc(G.noms[q])).join(', ')}</div><b>${x.score}</b></div>`).join('')}</div>
    <div class="card"><h3>Journal</h3><ul class="log">${G.log.slice(-15).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>
  </aside></div>`;
}

/* ---------- Moteur ---------- */
const PAR = {
  id: 'party',
  nom: 'Devine le mot (Time’s Up)',
  icone: '⏱️',
  famille: 'Party',
  desc: 'Par équipes, faire deviner des mots en 60 secondes sans prononcer les mots interdits.',
  sections: PAR_SECTIONS,
  contenu: PAR_CONTENU,
  fiche: PAR_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g, names) { return parNew(g, names, Math.random); },

  vue: parVue,

  after(g) {
    const G = g.etat;
    if (!G || G.phase !== 'tour') return;
    startChrono(g.cfg.tempsTour, () => { parFinTour(G, g.cfg); render(); });
  },

  act(a, el, g) {
    const G = g.etat, c = g.cfg;
    const carteSuivante = () => {
      if (c.cartesParTour && G.cartesTour >= c.cartesParTour) { stopTick(); parFinTour(G, c); return; }
      parCarteSuivante(G, Math.random);
      G.cartesTour++;
    };
    switch (a) {
      case 'par-commencer': G.phase = 'tour'; G.trouves = 0; G.passes = 0; G.pointsTour = 0; G.cartesTour = 0; parCarteSuivante(G, Math.random); G.cartesTour = 1; break;
      case 'par-trouve': if (G.phase === 'tour') { G.trouves++; G.pointsTour += c.pointsCarte; carteSuivante(); } break;
      case 'par-passe': if (G.phase === 'tour' && G.passes < c.passesMax) { G.passes++; carteSuivante(); } break;
      case 'par-interdit': if (G.phase === 'tour') { G.pointsTour -= c.penaliteInterdit; G.log.push('Mot interdit dit : −' + c.penaliteInterdit + '.'); carteSuivante(); } break;
      case 'par-suite': parProchainTour(G); break;
      case 'par-rejouer': stopTick(); g.etat = this.start(g, G.noms); break;
    }
    if (G.phase === 'bilan' || G.phase === 'pret') stopTick();
  },

  resume(g) {
    const c = g.cfg;
    return [
      ['Joueurs', String(c.nbJoueurs)],
      ['Équipes', String(c.equipes)],
      ['Temps par tour', c.tempsTour + ' s'],
      ['Passes par tour', String(c.passesMax)],
      ['Points', c.pointsCarte + ' par mot · −' + c.penaliteInterdit + ' par interdit'],
      ['Victoire', c.victoirePoints + ' points'],
      ['Cartes', String(parCartes(g).length)],
    ];
  },

  check(g) {
    const w = [];
    if (g.cfg.nbJoueurs < g.cfg.equipes) w.push('Il faut au moins un joueur par équipe.');
    if (parCartes(g).length < 5) w.push('Ajoutez des cartes (au moins 5).');
    return w;
  },
};

registerMoteur(PAR);
