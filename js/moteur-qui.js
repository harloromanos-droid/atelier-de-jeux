'use strict';
/* =====================================================================
   MOTEUR « QUI EST-CE ? » : type Guess Who.
   Chaque manche, un personnage secret est tiré au sort. Un Oracle le
   connaît ; les autres joueurs posent des questions sur ses
   caractéristiques (« Le personnage porte des lunettes ? »). L’app
   répond automatiquement. Les joueurs éliminent les personnages sur le
   plateau et tentent de deviner. Qui trouve marque le point ; sinon,
   l’Oracle marque quand les questions sont épuisées.
   ===================================================================== */

const QUI_SECTIONS = [
{ titre: 'Partie', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 2, max: 8, def: 2, label: 'Nombre de joueurs', aide: 'Un joueur est Oracle à chaque manche, les autres posent les questions. L’Oracle tourne.' },
  { k: 'victoire', t: 'num', min: 1, max: 15, def: 3, label: 'Points pour gagner la partie' },
  { k: 'tempsTour', t: 'num', min: 0, max: 180, step: 5, def: 0, label: 'Secondes par tour (0 = illimité)', aide: 'Au bout du temps, le tour passe au joueur suivant.' },
]},
{ titre: 'Questions', icone: '❓', items: [
  { k: 'questionsMax', t: 'num', min: 3, max: 30, def: 12, label: 'Questions maximum par manche', aide: 'Si personne ne trouve à temps, l’Oracle marque le point.' },
  { k: 'fausseDevinette', t: 'sel', def: 'exclu', label: 'Après une mauvaise devinette', opts: [['exclu', 'Le joueur est exclu de la manche'], ['tour', 'Le joueur perd seulement son tour']] },
]},
];

const QUI_CONTENU = [
  { k: 'personnages', label: 'Personnages', rows: 18,
    aide: 'Une ligne par personnage : nom | emoji | caractéristique ; caractéristique ; … Écrivez les caractéristiques à la troisième personne (« porte des lunettes »), car la question affichée est « Le personnage porte des lunettes ? ». Il faut au moins 4 personnages, et des caractéristiques différentes d’un personnage à l’autre.',
    def: [
'Léa, la stagiaire | 🧑‍🎓 | réutilise ses mots de passe ; clique sur les liens reçus ; laisse sa session ouverte ; travaille en télétravail',
'Marc, le comptable | 👨‍💼 | a une barbe ; réutilise ses mots de passe ; partage ses codes par SMS ; a un badge d’accès',
'Inès, la développeuse | 👩‍💻 | porte un sweat à capuche ; utilise un gestionnaire de mots de passe ; active la double authentification ; met à jour son ordinateur',
'Karim, l’admin système | 🧑‍🔧 | gère les serveurs ; active la double authentification ; met à jour son ordinateur ; a un badge d’accès',
'Sofia, la DRH | 👩‍💼 | porte des lunettes ; répond aux messages inconnus ; partage ses codes par SMS ; travaille en télétravail',
'Théo, le hacker | 🥷 | a une barbe ; porte un sweat à capuche ; télécharge des logiciels piratés ; utilise le Wi-Fi public',
'Nadia, la commerciale | 👩 | réutilise ses mots de passe ; clique sur les liens reçus ; répond aux messages inconnus ; utilise le Wi-Fi public',
'Youssef, le livreur | 🚴 | répond aux messages inconnus ; partage ses codes par SMS ; télécharge des logiciels piratés',
'Chloé, la RH | 🧑‍🦰 | travaille en télétravail ; utilise un gestionnaire de mots de passe ; active la double authentification ; laisse sa session ouverte',
'Paul, le technicien | 👷 | a une barbe ; gère les serveurs ; laisse sa session ouverte ; met à jour son ordinateur',
'Rosa, la juriste | 👩‍⚖️ | porte des lunettes ; utilise un gestionnaire de mots de passe ; laisse sa session ouverte ; a un badge d’accès',
'Hugo, le community manager | 📱 | travaille en télétravail ; clique sur les liens reçus ; répond aux messages inconnus ; utilise le Wi-Fi public',
    ].join('\n') },
];

const QUI_FICHE = {
  description: 'Un personnage secret est tiré au sort. Les joueurs posent des questions oui / non sur ses caractéristiques, éliminent les personnages qui ne correspondent pas et tentent de deviner.',
  materiel: 'Les personnages (dans l’atelier), un écran partagé, éventuellement un carnet pour noter les questions.',
  deroulement: '1. Un Oracle est désigné et voit le personnage secret. 2. Les autres posent une question à leur tour. 3. L’Oracle répond automatiquement. 4. Les joueurs éliminent les personnages sur le plateau. 5. Qui devine juste marque le point ; sinon, l’Oracle le marque quand les questions sont épuisées.',
  actions: 'Poser une question, éliminer un personnage, deviner le personnage secret.',
  objectif: 'Être le premier à atteindre le nombre de points fixé.',
  variantes: 'Nombre de questions par manche, sanction d’une mauvaise devinette, chrono par tour.',
};

/* ---------- Données ---------- */
function quiPersonnages(g) {
  return lines(g.contenu.personnages).map(l => {
    const [nom, icone, tr] = parts(l, 3);
    const traits = String(tr || '').split(';').map(s => s.trim()).filter(Boolean);
    return { nom, icone: icone || '👤', traits };
  }).filter(p => p.nom && p.traits.length);
}

function quiTraits(pers) {
  return [...new Set(pers.flatMap(p => p.traits))].sort((a, b) => a.localeCompare(b, 'fr'));
}

/* Caractéristiques pas encore demandées dans la manche */
function quiLibres(G) {
  const demandees = new Set(G.questions.filter(q => q.type === 'q').map(q => q.texte));
  return G.traits.map((t, i) => ({ t, i })).filter(x => !demandees.has(x.t));
}

/* Caractéristique choisie (la sélection, ou la première libre si elle est déjà demandée) */
function quiTraitChoisi(G) {
  const libres = quiLibres(G);
  const ok = libres.find(x => x.i === G.draftTrait);
  if (ok) return ok.t;
  return libres.length ? libres[0].t : null;
}

/* ---------- Logique ---------- */
function quiNew(g, names, R) {
  const pers = quiPersonnages(g);
  if (pers.length < 4) throw new Error('il faut au moins 4 personnages avec une caractéristique chacun');
  const G = {
    pers, traits: quiTraits(pers), nomJoueurs: names, points: names.map(() => 0),
    manche: 1, oracle: 0, secret: 0, elim: [], questions: [], hors: [], cur: 0,
    draftTrait: 0, draftCible: 0, vuSecret: false, mancheFin: null,
    fini: false, gagnant: null, victoire: g.cfg.victoire,
  };
  quiManche(G, R);
  return G;
}

function quiManche(G, R) {
  const n = G.nomJoueurs.length;
  G.oracle = (G.manche - 1) % n;
  G.secret = rnd(R, G.pers.length);
  G.elim = G.pers.map(() => false);
  G.questions = [];
  G.hors = G.nomJoueurs.map(() => false);
  G.cur = G.oracle;
  quiNext(G);
  G.vuSecret = false;
  G.mancheFin = null;
  G.draftTrait = 0;
  G.draftCible = 0;
}

/* Passe au joueur actif suivant (ni l’Oracle, ni un joueur exclu) */
function quiNext(G) {
  const n = G.nomJoueurs.length;
  for (let k = 1; k <= n; k++) {
    const i = (G.cur + k) % n;
    if (i !== G.oracle && !G.hors[i]) { G.cur = i; return true; }
  }
  return false;
}

function quiFinManche(G, gagnant, texte) {
  G.points[gagnant]++;
  G.mancheFin = { gagnant, texte };
  if (G.points[gagnant] >= G.victoire) { G.fini = true; G.gagnant = gagnant; }
}

function quiTempsEcoule(g, G) {
  if (g.etat !== G || G.fini || G.mancheFin) return;
  if (!quiNext(G)) quiFinManche(G, G.oracle, 'Personne n’a pu jouer : l’Oracle marque le point.');
  saveLib();
  render();
}

/* ---------- Vue ---------- */
function quiVue(g) {
  const G = g.etat, c = g.cfg;
  const pers = G.pers;
  const scores = G.nomJoueurs.map((nm, i) => `<span class="tag ${G.points[i] ? 'green' : ''}">${esc(nm)} : ${G.points[i]} pt${G.points[i] > 1 ? 's' : ''}</span>`).join(' ');

  if (G.fini) {
    return `<div class="card center pop"><div class="emo bounce">🏆</div>
      <h2>${esc(G.nomJoueurs[G.gagnant])} gagne la partie !</h2>
      <p>${scores}</p>
      <button class="btn green big" style="margin-top:12px" data-a="q-rejouer">Nouvelle partie</button></div>`;
  }
  if (G.mancheFin) {
    const s = pers[G.secret];
    return `<div class="card center pop"><div class="emo bounce">${G.mancheFin.gagnant === G.oracle ? '🧙' : '🎯'}</div>
      <h2>${esc(G.mancheFin.texte)}</h2>
      <p>Le personnage était : <b style="font-size:20px">${esc(s.icone)} ${esc(s.nom)}</b></p>
      <p>${scores}</p>
      <button class="btn green big" style="margin-top:12px" data-a="q-suivante">Manche suivante</button></div>`;
  }

  const oracle = G.nomJoueurs[G.oracle];
  const questeur = G.nomJoueurs[G.cur];
  const libres = quiLibres(G);
  const dt = quiTraitChoisi(G);
  const dtIndex = libres.find(x => x.t === dt);
  const nbQ = G.questions.filter(q => q.type === 'q').length;

  const grille = pers.map((p, i) => `<div class="card" data-a="q-elim" data-i="${i}" role="button" tabindex="0"
      style="margin:0;padding:10px 6px;text-align:center;cursor:pointer;${G.elim[i] ? 'opacity:.35;filter:grayscale(1)' : ''}">
      <div style="font-size:34px;line-height:1.1">${esc(p.icone)}</div>
      <div style="font-weight:700;font-size:14px;${G.elim[i] ? 'text-decoration:line-through' : ''}">${esc(p.nom)}</div></div>`).join('');

  const secret = G.vuSecret
    ? `<div style="margin-top:10px;padding:10px;border-radius:12px;background:#fff7d6"><div style="font-size:34px">${esc(pers[G.secret].icone)}</div>
       <b>${esc(pers[G.secret].nom)}</b><ul class="sum" style="margin-top:6px">${pers[G.secret].traits.map(t => `<li><span>${esc(t)}</span></li>`).join('')}</ul></div>`
    : '';

  const hist = G.questions.slice().reverse().map(q => q.type === 'q'
    ? `<li><b>${esc(G.nomJoueurs[q.par])}</b> : Le personnage ${esc(q.texte)} ? <span class="tag ${q.rep ? 'green' : 'red'}">${q.rep ? 'Oui' : 'Non'}</span></li>`
    : `<li><b>${esc(G.nomJoueurs[q.par])}</b> devine ${esc(pers[q.cible].nom)} : <span class="tag ${q.juste ? 'green' : 'red'}">${q.juste ? 'Trouvé !' : 'Raté'}</span></li>`).join('');

  return `<div class="row" style="margin-bottom:10px;flex-wrap:wrap"><b>Manche ${G.manche}</b>
    <span class="tag">Oracle : ${esc(oracle)}</span>
    <span class="tag">Questions : ${nbQ} / ${c.questionsMax}</span> ${scores}</div>
  <div class="gamegrid"><div>
    <div class="card"><h2>Plateau</h2>
      <p class="help">Touchez un personnage pour l’éliminer, touchez-le encore pour le rétablir.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px">${grille}</div></div>
  </div>
  <aside>
    <div class="card"><h2>Au tour de ${esc(questeur)}</h2>
      ${chronoHTML(c.tempsTour)}
      ${libres.length ? `
        <label style="display:block;margin:8px 0"><b>Poser une question</b>
          <select data-field="trait" style="max-width:none;width:100%">${libres.map(x => `<option value="${x.i}" ${dtIndex && x.i === dtIndex.i ? 'selected' : ''}>Le personnage ${esc(x.t)} ?</option>`).join('')}</select></label>
        <button class="btn green big" data-a="q-poser">Poser la question</button>`
        : '<p class="help">Toutes les caractéristiques ont déjà été demandées.</p>'}
      <label style="display:block;margin:16px 0 8px"><b>Deviner le personnage</b>
        <select data-field="cible" style="max-width:none;width:100%">${pers.map((p, i) => `<option value="${i}" ${i === G.draftCible ? 'selected' : ''}>${esc(p.icone)} ${esc(p.nom)}</option>`).join('')}</select></label>
      <button class="btn blue" data-a="q-deviner">Je devine</button>
    </div>
    <div class="card"><h3>Oracle : ${esc(oracle)}</h3>
      <p class="help">Le secret ne doit être vu que par l’Oracle.</p>
      <button class="btn ghost small" data-a="q-voir">${G.vuSecret ? 'Cacher le secret' : 'Voir le secret'}</button>
      ${secret}</div>
    <div class="card"><h3>Questions de la manche</h3>
      <ul class="log" style="max-height:300px">${hist || '<li class="help">Aucune question pour l’instant.</li>'}</ul></div>
  </aside></div>`;
}

/* ---------- Moteur ---------- */
const QUI = {
  id: 'qui',
  nom: 'Qui est-ce ? (Guess Who)',
  icone: '🖼️',
  famille: 'Déduction',
  desc: 'Deviner le personnage secret grâce aux questions oui / non et aux éliminations.',
  sections: QUI_SECTIONS,
  contenu: QUI_CONTENU,
  fiche: QUI_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g, names) { return quiNew(g, names, Math.random); },

  vue: quiVue,

  after(g) {
    const G = g.etat;
    if (G && !G.fini && !G.mancheFin) startChrono(g.cfg.tempsTour, () => quiTempsEcoule(g, G));
  },

  field(k, el, g) {
    if (k === 'trait') g.etat.draftTrait = Number(el.value);
    if (k === 'cible') g.etat.draftCible = Number(el.value);
  },

  act(a, el, g) {
    const G = g.etat, c = g.cfg;
    const fin = G.fini || !!G.mancheFin;
    switch (a) {
      case 'q-voir': G.vuSecret = !G.vuSecret; break;
      case 'q-elim': {
        if (fin) break;
        const i = Number(el.dataset.i);
        G.elim[i] = !G.elim[i];
        break;
      }
      case 'q-poser': {
        if (fin) break;
        const t = quiTraitChoisi(G);
        if (t === null) break;
        G.questions.push({ type: 'q', texte: t, rep: G.pers[G.secret].traits.includes(t), par: G.cur });
        if (G.questions.filter(q => q.type === 'q').length >= c.questionsMax) {
          quiFinManche(G, G.oracle, 'Plus de questions : l’Oracle marque le point.');
          break;
        }
        quiNext(G);
        break;
      }
      case 'q-deviner': {
        if (fin) break;
        const i = G.draftCible;
        G.questions.push({ type: 'd', cible: i, par: G.cur, juste: i === G.secret });
        if (i === G.secret) { quiFinManche(G, G.cur, G.nomJoueurs[G.cur] + ' a trouvé le personnage !'); break; }
        if (c.fausseDevinette === 'exclu') G.hors[G.cur] = true;
        if (!quiNext(G)) quiFinManche(G, G.oracle, 'Toutes les fausses pistes ont échoué : l’Oracle marque le point.');
        break;
      }
      case 'q-suivante':
        if (G.mancheFin && !G.fini) { G.manche++; quiManche(G, Math.random); }
        break;
      case 'q-rejouer': g.etat = QUI.start(g, G.nomJoueurs); break;
    }
  },

  resume(g) {
    const pers = quiPersonnages(g);
    return [
      ['Joueurs', String(g.cfg.nbJoueurs)],
      ['Personnages', pers.length + ' (' + quiTraits(pers).length + ' caractéristiques)'],
      ['Questions par manche', String(g.cfg.questionsMax)],
      ['Points pour gagner', String(g.cfg.victoire)],
      ['Après une mauvaise devinette', g.cfg.fausseDevinette === 'exclu' ? 'exclu de la manche' : 'perd son tour'],
      ['Temps par tour', g.cfg.tempsTour ? g.cfg.tempsTour + ' s' : 'illimité'],
    ];
  },

  check(g) {
    const w = [], pers = quiPersonnages(g), tr = quiTraits(pers);
    if (pers.length < 4) w.push('Il faut au moins 4 personnages, chacun avec au moins une caractéristique.');
    if (tr.length < 3) w.push('Il faut au moins 3 caractéristiques différentes.');
    const vus = new Map();
    pers.forEach(p => {
      const k = p.traits.slice().sort().join('|');
      if (vus.has(k)) w.push(`${p.nom} et ${vus.get(k)} ont exactement les mêmes caractéristiques : impossible à distinguer.`);
      else vus.set(k, p.nom);
    });
    return w;
  },
};

registerMoteur(QUI);
