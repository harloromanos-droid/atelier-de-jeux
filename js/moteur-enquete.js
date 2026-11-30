'use strict';
/* =====================================================================
   MOTEUR « ENQUÊTE » : type Mastermind / Cluedo.
   Une solution secrète (un élément par catégorie). Les joueurs proposent
   une combinaison à tour de rôle ; le retour indique combien d’éléments
   sont bons (ou lesquels). Trouver la solution avant épuisement des essais.
   ===================================================================== */

const ENQ_SECTIONS = [
{ titre: 'Partie', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 1, max: 6, def: 2, label: 'Nombre de joueurs', aide: '1 joueur = mode solo.' },
  { k: 'essaisMax', t: 'num', min: 3, max: 20, def: 8, label: 'Essais maximum à l’équipe' },
  { k: 'tempsTour', t: 'num', min: 0, max: 180, step: 5, def: 0, label: 'Secondes par proposition (0 = illimité)' },
]},
{ titre: 'Retour donné', icone: '🔍', items: [
  { k: 'retour', t: 'sel', def: 'detail', label: 'Ce que le retour indique', opts: [['nombre', 'Seulement le nombre d’éléments bons'], ['detail', 'Pour chaque catégorie : bon ou faux']] },
  { k: 'histoire', t: 'bool', def: true, label: 'Garder l’historique des propositions à l’écran' },
]},
];

const ENQ_CONTENU = [
  { k: 'elements', label: 'Éléments de l’enquête', rows: 18,
    aide: 'Une ligne par élément : catégorie | élément. Il faut au moins 2 éléments par catégorie. La solution contient un élément de chaque catégorie.',
    def: [
'Attaquant | Un hacker isolé', 'Attaquant | Un groupe organisé', 'Attaquant | Un employé mécontent', 'Attaquant | Un stagiaire distrait', 'Attaquant | Un faux technicien', 'Attaquant | Un concurrent',
'Moyen | Hameçonnage', 'Moyen | Clé USB piégée', 'Moyen | Faille non corrigée', 'Moyen | Mot de passe volé', 'Moyen | Rançongiciel', 'Moyen | Wi-Fi piégé',
'Cible | Messagerie', 'Cible | Serveur de fichiers', 'Cible | Site web', 'Cible | Poste du DRH', 'Cible | Base clients', 'Cible | Imprimante réseau',
'Lieu | Salle serveur', 'Lieu | Télétravail', 'Lieu | Café', 'Lieu | Open space', 'Lieu | Parking', 'Lieu | Data center',
    ].join('\n') },
];

const ENQ_FICHE = {
  description: 'Une attaque a eu lieu : qui, par quel moyen, sur quelle cible, depuis quel lieu ? Les joueurs proposent une combinaison, le retour indique ce qui est juste, et le groupe déduit la solution.',
  materiel: 'Les éléments de l’enquête (dans l’atelier), un écran partagé, un carnet pour noter les essais.',
  deroulement: '1. Une solution secrète est tirée. 2. Chacun propose une combinaison à son tour. 3. Le retour est affiché. 4. Les joueurs déduisent. 5. Trouver la solution avant la fin des essais.',
  actions: 'Proposer une combinaison, noter le retour, discuter de la stratégie.',
  objectif: 'Trouver la combinaison secrète avant d’épuiser les essais.',
  variantes: 'Retour par nombre ou par catégorie, nombre d’essais limité, chrono par proposition, solo.',
};

/* ---------- Données ---------- */
function enqCats(g) {
  const map = new Map();
  lines(g.contenu.elements).forEach(l => {
    const [cat, el] = parts(l, 2);
    if (!cat || !el) return;
    if (!map.has(cat)) map.set(cat, []);
    map.get(cat).push(el);
  });
  return [...map.entries()].map(([nom, els]) => ({ nom, els })).filter(c => c.els.length >= 2);
}

/* ---------- Logique ---------- */
function enqNew(g, names, R) {
  const cats = enqCats(g);
  if (cats.length < 2) throw new Error('il faut au moins 2 catégories d’éléments (avec 2 éléments chacune)');
  const sol = cats.map(c => rnd(R, c.els.length));
  return {
    cats, sol, essais: [], essaisMax: g.cfg.essaisMax,
    cur: 0, draft: cats.map(() => 0), fini: false, gagnant: null, log: [], nomJoueurs: names,
    trouve: false,
  };
}

function enqComparer(G, guess) {
  const detail = G.cats.map((c, k) => guess[k] === G.sol[k]);
  return { nb: detail.filter(Boolean).length, detail };
}

function enqSuivant(G) { G.cur = (G.cur + 1) % G.nomJoueurs.length; G.draft = G.cats.map(() => 0); }

/* ---------- Vue ---------- */
function enqVue(g) {
  const G = g.etat, c = g.cfg;
  const nb = G.cats.length;
  const restants = G.essaisMax - G.essais.length;
  if (G.fini) {
    const sol = G.cats.map((cat, k) => `<b>${esc(cat.nom)} :</b> ${esc(cat.els[G.sol[k]])}`).join('<br>');
    return `<div class="card center pop"><div class="emo bounce">${G.trouve ? '🏆' : '💥'}</div>
      <h2>${G.trouve ? esc(G.nomJoueurs[G.gagnant]) + ' a trouvé la solution !' : 'Enquête échouée'}</h2>
      <p>La solution était :</p><p style="font-size:17px">${sol}</p>
      <button class="btn green big" style="margin-top:12px" data-a="e-rejouer">Nouvelle enquête</button></div>`;
  }
  const p = G.nomJoueurs[G.cur];
  const selects = G.cats.map((cat, k) => `<label style="display:block;margin:8px 0"><b>${esc(cat.nom)}</b>
    <select data-field="choix" data-k="${k}" style="max-width:none;width:100%">${cat.els.map((el, i) => `<option value="${i}" ${G.draft[k] === i ? 'selected' : ''}>${esc(el)}</option>`).join('')}</select></label>`).join('');
  const hist = G.essais.map((e, i) => {
    const txt = c.retour === 'detail'
      ? e.detail.map((ok, k) => `<span class="tag ${ok ? 'green' : 'red'}">${esc(G.cats[k].nom)} ${ok ? '✓' : '✗'}</span>`).join(' ')
      : `<span class="tag ${e.nb === nb ? 'green' : 'yellow'}">${e.nb} / ${nb} bons</span>`;
    return `<li><b>#${i + 1} ${esc(e.par)}</b> : ${e.guess.map((x, k) => esc(G.cats[k].els[x])).join(' · ')}<br>${txt}</li>`;
  }).reverse().join('');
  return `<div class="row" style="margin-bottom:10px"><b>Essais restants : ${restants} / ${G.essaisMax}</b>
    <span class="tag">${G.nomJoueurs.length > 1 ? 'Au tour de ' + esc(p) : 'Mode solo'}</span></div>
  <div class="gamegrid"><div>
    <div class="card"><h2>Proposer une combinaison</h2>
      ${chronoHTML(c.tempsTour)}
      ${selects}
      <button class="btn green big" data-a="e-proposer" style="margin-top:10px">Proposer</button></div>
  </div>
  <aside><div class="card"><h3>Historique</h3>${c.histoire ? `<ul class="log" style="max-height:460px">${hist || '<li class="help">Aucune proposition.</li>'}</ul>` : '<p class="help">Historique masqué.</p>'}</div></aside></div>`;
}

/* ---------- Moteur ---------- */
const ENQ = {
  id: 'enquete',
  nom: 'Enquête (Mastermind / Cluedo)',
  icone: '🔎',
  famille: 'Déduction',
  desc: 'Trouver la combinaison secrète (qui, par quel moyen, sur quelle cible, depuis quel lieu) grâce aux retours.',
  sections: ENQ_SECTIONS,
  contenu: ENQ_CONTENU,
  fiche: ENQ_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g, names) { return enqNew(g, names, Math.random); },

  vue: enqVue,

  after(g) { const G = g.etat; if (G && !G.fini) startChrono(g.cfg.tempsTour, () => { /* le temps est écoulé : le joueur suivant */ }); },

  field(k, el, g) {
    if (k === 'choix') g.etat.draft[Number(el.dataset.k)] = Number(el.value);
  },

  act(a, el, g) {
    const G = g.etat, c = g.cfg;
    switch (a) {
      case 'e-proposer': {
        const guess = G.draft.slice();
        const res = enqComparer(G, guess);
        G.essais.push({ guess, nb: res.nb, detail: res.detail, par: G.nomJoueurs[G.cur] });
        if (res.nb === G.cats.length) { G.fini = true; G.trouve = true; G.gagnant = G.cur; G.log = G.log; return; }
        if (G.essais.length >= G.essaisMax) { G.fini = true; G.trouve = false; return; }
        enqSuivant(G);
        break;
      }
      case 'e-rejouer': g.etat = this.start(g, G.nomJoueurs); break;
    }
  },

  resume(g) {
    const c = g.cfg, cats = enqCats(g);
    return [
      ['Joueurs', c.nbJoueurs > 1 ? String(c.nbJoueurs) : 'solo'],
      ['Catégories', cats.length + ' (' + cats.map(x => x.nom).join(', ') + ')'],
      ['Essais maximum', String(c.essaisMax)],
      ['Retour', c.retour === 'detail' ? 'par catégorie' : 'nombre seulement'],
      ['Temps par proposition', c.tempsTour ? c.tempsTour + ' s' : 'illimité'],
    ];
  },

  check(g) {
    const w = [], cats = enqCats(g);
    if (cats.length < 2) w.push('Il faut au moins 2 catégories avec 2 éléments chacune.');
    const combis = cats.reduce((a, c) => a * c.els.length, 1);
    if (cats.length >= 2 && combis < g.cfg.essaisMax) w.push('Peu de combinaisons possibles : l’enquête sera vite résolue.');
    return w;
  },
};

registerMoteur(ENQ);
