'use strict';
/* =====================================================================
   MOTEUR « QUESTIONS » : type Trivial Pursuit.
   Une catégorie tirée (dé ou choix), une question, une réponse que le
   joueur annonce ; une bonne réponse rapporte une pièce de la catégorie.
   ===================================================================== */

const QUE_SECTIONS = [
{ titre: 'Partie', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 2, max: 8, def: 3, label: 'Nombre de joueurs' },
  { k: 'mode', t: 'sel', def: 'pieces', label: 'Objectif', opts: [['pieces', 'Collecter des pièces (une par catégorie)'], ['points', 'Atteindre un nombre de points']] },
  { k: 'piecesVictoire', t: 'num', min: 1, max: 12, def: 6, label: 'Pièces (ou points) pour gagner', aide: 'En mode pièces, il ne peut y avoir plus de pièces que de catégories.' },
]},
{ titre: 'Tour de jeu', icone: '🎯', items: [
  { k: 'tirage', t: 'sel', def: 'choix', label: 'Choix de la catégorie', opts: [['choix', 'Le joueur choisit parmi celles qu’il n’a pas encore'], ['des', 'Un dé tiré au sort']] },
  { k: 'tempsQuestion', t: 'num', min: 0, max: 120, step: 5, def: 30, label: 'Secondes pour répondre (0 = illimité)' },
  { k: 'rejouerSiJuste', t: 'bool', def: true, label: 'Une bonne réponse permet de rejouer' },
  { k: 'sansRepetition', t: 'bool', def: true, label: 'Ne pas reposer une question déjà posée (tant qu’il en reste)' },
]},
];

const QUE_CONTENU = [
  { k: 'questions', label: 'Banque de questions', rows: 16,
    aide: 'Une question par ligne : catégorie | question | réponse. Les catégories apparaissent dans l’ordre de la première question.',
    def: [
'Mots de passe | Quel est le point faible d’un mot de passe « azerty123 » ? | Il est très courant et facile à deviner.',
'Mots de passe | Combien de comptes doivent avoir un mot de passe différent ? | Tous.',
'Mots de passe | Qu’est-ce qu’un gestionnaire de mots de passe ? | Un coffre-fort chiffré qui stocke et génère les mots de passe.',
'Mots de passe | Qu’apporte la double authentification ? | Un second facteur (code, application, clé) en plus du mot de passe.',
'Phishing | Comment appelle-t-on un message frauduleux qui imite une banque ? | Hameçonnage (phishing).',
'Phishing | Que faire d’un lien suspect reçu par mail ? | Ne pas cliquer, vérifier l’expéditeur, passer par le site officiel.',
'Phishing | Pourquoi un faux message crée-t-il de l’urgence ? | Pour empêcher la victime de réfléchir.',
'Phishing | Quel est le signe typique d’un faux mail ? | Fautes, expéditeur étrange, demande d’informations ou de paiement.',
'Réseaux | Que chiffre un VPN ? | La connexion entre l’appareil et le serveur du VPN.',
'Réseaux | Pourquoi éviter le Wi-Fi public pour une opération sensible ? | Le réseau peut être écouté ou usurpé.',
'Réseaux | Qu’est-ce qu’un pare-feu ? | Un filtre qui laisse passer ou bloque les flux réseau.',
'Réseaux | Que signifie « HTTPS » ? | Une connexion web chiffrée (HTTP sécurisé).',
'Données personnelles | Quel règlement européen protège les données personnelles ? | Le RGPD.',
'Données personnelles | Quel est le gendarme des données personnelles en France ? | La CNIL.',
'Données personnelles | Qu’est-ce qu’une donnée personnelle ? | Toute information qui permet d’identifier une personne.',
'Données personnelles | Quel est le droit d’obtenir la suppression de ses données ? | Le droit à l’effacement.',
'Mises à jour | Pourquoi installer les mises à jour ? | Elles corrigent les failles de sécurité.',
'Mises à jour | Quelle est la règle 3-2-1 ? | 3 copies, 2 supports différents, 1 copie hors site.',
'Mises à jour | Que faire avant une mise à jour importante ? | Faire une sauvegarde.',
'Mises à jour | Où télécharger une mise à jour ? | Depuis le site ou le magasin officiel de l’éditeur.',
'Vie numérique | Pourquoi limiter les informations publiques ? | Elles servent à l’ingénierie sociale et à l’usurpation.',
'Vie numérique | Que faire face au cyberharcèlement ? | Garder des preuves, signaler, et appeler le 3018 si besoin.',
'Vie numérique | Qu’est-ce que la séparation des usages ? | Ne pas mélanger usage professionnel et personnel.',
'Vie numérique | Qu’est-ce que l’ANSSI ? | L’agence nationale de la sécurité des systèmes d’information.',
    ].join('\n') },
];

const QUE_FICHE = {
  description: 'Chacun tire une catégorie, répond à une question et annonce sa réponse. Chaque bonne réponse rapporte une pièce de la catégorie. Le premier à réunir assez de pièces gagne.',
  materiel: 'La banque de questions (dans l’atelier), un écran partagé, un chronomètre, un dé si le tirage se fait au dé.',
  deroulement: '1. Choisir une catégorie (ou lancer le dé). 2. Lire la question. 3. Le joueur répond à voix haute. 4. Vérifier la réponse affichée. 5. Bonne réponse : une pièce, et rejouer ; sinon, joueur suivant.',
  actions: 'Choisir une catégorie, répondre à la question, annoncer si la réponse est juste ou fausse.',
  objectif: 'Réunir toutes les pièces demandées (une par catégorie) ou atteindre le nombre de points demandé.',
  variantes: 'Tirage au dé ou au choix, rejouer ou non, équipes, questions plus difficiles, temps limité.',
};

/* ---------- Données ---------- */
function queBanque(g) {
  return lines(g.contenu.questions).map(l => {
    const [cat, q, r] = parts(l, 3);
    return { cat: cat || 'Divers', q: q || '…', r: r || '' };
  });
}
function queCategories(banque) {
  const cats = [];
  banque.forEach(x => { if (!cats.includes(x.cat)) cats.push(x.cat); });
  return cats;
}
const CAT_COL = i => COLORS[(i + 2) % COLORS.length];

/* ---------- Logique ---------- */
function queNew(g, names, R) {
  const banque = queBanque(g);
  const cats = queCategories(banque);
  return {
    banque, cats,
    joueurs: names.map((nom, i) => ({ nom, pieces: [], points: 0 })),
    cur: 0, phase: 'categorie', cat: -1, q: null, used: [], log: [],
    gagnant: null, fini: false, tour: 1,
  };
}

function queQuestion(G, cfg, cat, R) {
  const pool = G.banque.map((x, i) => ({ x, i })).filter(o => o.x.cat === G.cats[cat]);
  let avail = pool.filter(o => !G.used.includes(o.i));
  if (cfg.sansRepetition === false) avail = pool;
  if (!avail.length) { G.used = G.used.filter(i => !pool.some(o => o.i === i)); avail = pool; }
  if (!avail.length) return null;
  const o = avail[rnd(R, avail.length)];
  G.used.push(o.i);
  return o.x;
}

function queRoll(G, R) { return rnd(R, G.cats.length); }

function queGagne(G, cfg) {
  const p = G.joueurs[G.cur];
  if (cfg.mode === 'points') return p.points >= cfg.piecesVictoire;
  return p.pieces.length >= cfg.piecesVictoire;
}

function queSuivant(G) {
  G.cur = (G.cur + 1) % G.joueurs.length;
  G.tour += G.cur === 0 ? 1 : 0;
  G.phase = 'categorie'; G.cat = -1; G.q = null;
}

/* ---------- Vue ---------- */
function queVue(g) {
  const G = g.etat, c = g.cfg;
  if (G.fini) {
    const w = G.joueurs[G.gagnant];
    return `<div class="card center pop"><div class="emo bounce">🏆</div><h2>${esc(w.nom)} gagne !</h2>
      <ul class="log" style="max-height:200px;margin:12px 0">${G.log.slice(-15).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <button class="btn green big" data-a="q-rejouer">Nouvelle partie</button></div>`;
  }
  const p = G.joueurs[G.cur];
  let zone = '';
  if (G.phase === 'categorie') {
    if (c.tirage === 'des') zone = `<h3>🎲 ${esc(p.nom)}, lancez le dé</h3><button class="btn green big" data-a="q-des">Lancer le dé</button>`;
    else {
      const libres = G.cats.map((_, i) => i).filter(i => !p.pieces.includes(i));
      zone = `<h3>🎯 ${esc(p.nom)}, choisissez une catégorie</h3><div class="choices">${libres.map(i => `<button class="btn" style="background:${CAT_COL(i)};box-shadow:0 5px 0 rgba(0,0,0,.2)" data-a="q-choisir" data-k="${i}">${esc(G.cats[i])}</button>`).join('')}</div>`;
    }
  } else if (G.phase === 'question') {
    zone = `<div class="pill" style="display:inline-block;padding:4px 14px;border-radius:99px;background:${CAT_COL(G.cat)};color:#fff;font-weight:900">${esc(G.cats[G.cat])}</div>
      <h2 style="margin-top:14px">${esc(G.q.q)}</h2>
      ${chronoHTML(c.tempsQuestion)}
      <p class="help">${esc(p.nom)} répond à voix haute.</p>
      <button class="btn purple big" data-a="q-reveler">Voir la réponse</button>`;
  } else if (G.phase === 'reponse') {
    zone = `<div style="display:inline-block;padding:4px 14px;border-radius:99px;background:${CAT_COL(G.cat)};color:#fff;font-weight:900">${esc(G.cats[G.cat])}</div>
      <h2 style="margin-top:14px">${esc(G.q.q)}</h2>
      <div class="card" style="background:#f1fbe6;border-color:#bfe89a;margin:12px 0"><b>Réponse :</b> ${esc(G.q.r)}</div>
      <p>${esc(p.nom)} avait-il/elle la bonne réponse ?</p>
      <div class="choices"><button class="btn green big" data-a="q-juste">✓ Bonne réponse</button><button class="btn red big" data-a="q-faux">✗ Mauvaise</button></div>`;
  }
  return `<div class="row" style="margin-bottom:10px"><b>Tour ${G.tour}</b>
    <span class="tag">${c.mode === 'points' ? 'Objectif : ' + c.piecesVictoire + ' points' : 'Objectif : ' + c.piecesVictoire + ' pièces'}</span></div>
  <div class="gamegrid"><div>
    <div class="card center">${zone}</div>
    <div class="card"><h3>Catégories</h3><div class="row">${G.cats.map((cn, i) => `<span class="tag" style="background:${CAT_COL(i)};color:#fff">${esc(cn)}</span>`).join('')}</div>
      <p class="help" style="margin-top:8px">${G.banque.length} questions · ${G.used.length} posées</p></div>
  </div>
  <aside><div class="card"><h3>Joueurs</h3>${G.joueurs.map((jj, q) => `<div class="pl ${q === G.cur ? 'cur' : ''}">
      <span class="av" style="background:${col(q)}">${esc(init(jj.nom))}</span><span class="grow">${esc(jj.nom)}</span>
      <span>${c.mode === 'points' ? '<b>' + jj.points + ' pts</b>' : jj.pieces.map(i => `<span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${CAT_COL(i)};margin-left:2px"></span>`).join('')}</span></div>`).join('')}</div>
    <div class="card"><h3>Journal</h3><ul class="log">${G.log.slice(-20).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>
  </aside></div>`;
}

/* ---------- Moteur ---------- */
const QUE = {
  id: 'questions',
  nom: 'Questions (Trivial Pursuit)',
  icone: '❓',
  famille: 'Questions',
  desc: 'Tirer une catégorie, répondre à une question, gagner une pièce. Premier à réunir assez de pièces.',
  sections: QUE_SECTIONS,
  contenu: QUE_CONTENU,
  fiche: QUE_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g, names) { return queNew(g, names, Math.random); },

  vue: queVue,

  after(g) {
    const G = g.etat; if (!G || G.phase !== 'question') return;
    startChrono(g.cfg.tempsQuestion);
  },

  act(a, el, g) {
    const G = g.etat, c = g.cfg, p = G.joueurs[G.cur];
    const choisir = cat => {
      G.cat = cat;
      G.q = queQuestion(G, c, cat, Math.random);
      G.phase = 'question';
      G.log.push(p.nom + ' tire la catégorie « ' + G.cats[cat] + ' ».');
    };
    switch (a) {
      case 'q-des': choisir(queRoll(G, Math.random)); break;
      case 'q-choisir': choisir(Number(el.dataset.k)); break;
      case 'q-reveler': G.phase = 'reponse'; stopTick(); break;
      case 'q-juste': {
        if (c.mode === 'points') p.points += 1;
        else if (!p.pieces.includes(G.cat)) p.pieces.push(G.cat);
        G.log.push(p.nom + ' gagne : ' + (c.mode === 'points' ? '1 point' : 'une pièce « ' + G.cats[G.cat] + ' »') + '.');
        if (queGagne(G, c)) { G.fini = true; G.gagnant = G.cur; G.log.push('Fin de partie : ' + p.nom + ' gagne !'); break; }
        if (c.rejouerSiJuste) { G.phase = 'categorie'; G.cat = -1; G.q = null; G.log.push(p.nom + ' rejoue.'); }
        else queSuivant(G);
        break;
      }
      case 'q-faux':
        G.log.push(p.nom + ' se trompe.');
        queSuivant(G);
        break;
      case 'q-rejouer': g.etat = this.start(g, G.joueurs.map(x => x.nom)); break;
    }
  },

  resume(g) {
    const c = g.cfg, b = queBanque(g), cats = queCategories(b);
    return [
      ['Joueurs', String(c.nbJoueurs)],
      ['Catégories', cats.length + ' (' + cats.join(', ') + ')'],
      ['Questions', String(b.length)],
      ['Objectif', (c.mode === 'points' ? 'points' : 'pièces') + ' : ' + c.piecesVictoire],
      ['Tirage', c.tirage === 'des' ? 'au dé' : 'au choix'],
      ['Temps par question', c.tempsQuestion ? c.tempsQuestion + ' s' : 'illimité'],
      ['Bonne réponse', c.rejouerSiJuste ? 'on rejoue' : 'tour suivant'],
    ];
  },

  check(g) {
    const w = [], cats = queCategories(queBanque(g));
    if (g.cfg.mode === 'pieces' && g.cfg.piecesVictoire > cats.length) w.push('Il y a plus de pièces demandées que de catégories.');
    if (queBanque(g).length < 3) w.push('Banque de questions très courte.');
    return w;
  },
};

registerMoteur(QUE);
