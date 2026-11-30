'use strict';
/* =====================================================================
   MOTEUR « DÉDUCTION » : Imposteur / Loup-garou.
   Chaque tour : carte contexte, cartes secrètes, indices à tour de rôle,
   discussion, vote d’élimination, éventuelle devinette, victoire.
   ===================================================================== */

const DED_SECTIONS = [
{ titre: 'Joueurs & tours', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 3, max: 12, def: 5, label: 'Nombre de joueurs', aide: 'Entre 3 et 12 joueurs autour de la table.' },
  { k: 'nbTours', t: 'num', min: 1, max: 30, def: 5, label: 'Nombre maximum de tours', aide: 'Un tour = distribution des cartes + indices + discussion + vote.' },
  { k: 'premierJoueur', t: 'sel', def: 'aleatoire', label: 'Premier joueur à donner un indice', opts: [['aleatoire', 'Tiré au sort'], ['fixe', 'Le premier de la liste']] },
  { k: 'victoireTimeout', t: 'sel', def: 'imposteur', label: 'Vainqueur si le temps limite est atteint', opts: [['imposteur', 'Les imposteurs'], ['majorite', 'Le camp majoritaire'], ['personne', 'Personne (égalité)']] },
]},
{ titre: 'Répartition des camps', icone: '🎭', items: [
  { k: 'repartition', t: 'sel', def: 'majorite', label: 'Mode de répartition', aide: 'Fixe, aléatoire, ou majorité / minorité (la minorité est à démasquer).', opts: [['fixe', 'Nombre fixe'], ['aleatoire', 'Nombre aléatoire'], ['majorite', 'Majorité / minorité']] },
  { k: 'nbImposteurs', t: 'num', min: 1, max: 11, def: 1, label: 'Mode fixe : nombre d’imposteurs' },
  { k: 'aleatoireMin', t: 'num', min: 1, max: 10, def: 1, label: 'Mode aléatoire : minimum' },
  { k: 'aleatoireMax', t: 'num', min: 1, max: 10, def: 2, label: 'Mode aléatoire : maximum' },
  { k: 'tailleMinorite', t: 'num', min: 1, max: 5, def: 1, label: 'Mode majorité : taille de la minorité' },
  { k: 'campMajoritaire', t: 'sel', def: 'aleatoire', label: 'Mode majorité : camp majoritaire', opts: [['aleatoire', 'Au hasard à chaque tour'], ['malveillant', 'Malveillant (chasse au bienveillant)'], ['bienveillant', 'Bienveillant (chasse au hacker)']] },
  { k: 'labelBienv', t: 'txt', def: 'Bienveillant', label: 'Nom du camp bienveillant' },
  { k: 'labelMalv', t: 'txt', def: 'Malveillant', label: 'Nom du camp malveillant' },
  { k: 'campVisibleSoi', t: 'bool', def: true, label: 'Le joueur voit son camp sur sa carte' },
  { k: 'revelerCamp', t: 'bool', def: true, label: 'Révéler le camp d’un joueur éliminé' },
  { k: 'imposteursSeConnaissent', t: 'bool', def: true, label: 'Les imposteurs se voient entre eux' },
]},
{ titre: 'Cartes', icone: '🃏', items: [
  { k: 'contexte', t: 'bool', def: true, label: 'Carte contexte piochée au début de chaque tour' },
  { k: 'imposteurRecoit', t: 'sel', def: 'voisin', label: 'Carte reçue par l’imposteur', opts: [['rien', 'Aucune carte (bluff total)'], ['voisin', 'Carte voisine (même catégorie)'], ['different', 'Carte différente au hasard']] },
  { k: 'cartesInfo', t: 'sel', def: 'tous', label: 'Qui peut lire la carte info', opts: [['tous', 'Tout le monde'], ['majoritaire', 'Seulement le camp majoritaire'], ['aucun', 'Personne']] },
  { k: 'carnet', t: 'bool', def: true, label: 'Carnet de notes par joueur' },
]},
{ titre: 'Indices', icone: '💬', items: [
  { k: 'passages', t: 'num', min: 1, max: 5, def: 1, label: 'Passages d’indices par tour' },
  { k: 'ordre', t: 'sel', def: 'aleatoire', label: 'Ordre de passage', opts: [['fixe', 'Toujours le même ordre'], ['aleatoire', 'Aléatoire à chaque passage'], ['inverse', 'Inversé'], ['alterne', 'Alterné']] },
  { k: 'format', t: 'sel', def: 'mot', label: 'Format des indices', opts: [['mot', 'Un seul mot'], ['phrase', 'Une phrase courte'], ['libre', 'Libre']] },
  { k: 'tempsIndice', t: 'num', min: 0, max: 180, def: 30, label: 'Secondes par indice (0 = illimité)' },
  { k: 'interdit', t: 'bool', def: true, label: 'Interdit de citer le nom de la carte' },
]},
{ titre: 'Discussion', icone: '🗣️', items: [
  { k: 'tempsDiscussion', t: 'num', min: 0, max: 900, step: 15, def: 180, label: 'Secondes de discussion (0 = illimité)' },
]},
{ titre: 'Vote', icone: '🗳️', items: [
  { k: 'votePasser', t: 'bool', def: true, label: 'Autoriser le vote blanc (passer)' },
  { k: 'votePeutSoi', t: 'bool', def: false, label: 'Un joueur peut voter pour lui-même' },
  { k: 'votesVisibles', t: 'sel', def: 'fin', label: 'Affichage des votes', opts: [['fin', 'Révélés à la fin du vote'], ['direct', 'Compteur en direct']] },
  { k: 'egalite', t: 'sel', def: 'revote', label: 'En cas d’égalité', opts: [['revote', 'Second vote entre les ex-aequo'], ['personne', 'Personne n’est éliminé'], ['aleatoire', 'Tirage au sort']] },
  { k: 'nbEliminations', t: 'num', min: 1, max: 3, def: 1, label: 'Éliminations par tour' },
  { k: 'devinette', t: 'bool', def: false, label: 'L’imposteur éliminé peut deviner la carte pour gagner' },
]},
{ titre: 'Victoire', icone: '🏆', items: [
  { k: 'victoireParite', t: 'bool', def: true, label: 'Les imposteurs gagnent s’ils sont aussi nombreux que les autres' },
]},
{ titre: 'Points', icone: '⭐', items: [
  { k: 'ptsMajorite', t: 'num', min: 0, max: 20, def: 2, label: 'Points par joueur du camp gagnant' },
  { k: 'ptsImposteur', t: 'num', min: 0, max: 20, def: 3, label: 'Points par imposteur quand les imposteurs gagnent' },
  { k: 'ptsVoteJuste', t: 'num', min: 0, max: 20, def: 1, label: 'Points pour avoir voté un imposteur éliminé' },
  { k: 'ptsBluff', t: 'num', min: 0, max: 20, def: 1, label: 'Points par imposteur qui échappe à un vote' },
  { k: 'ptsDevine', t: 'num', min: 0, max: 20, def: 2, label: 'Points bonus si l’imposteur devine la carte' },
]},
];

const DED_CONTENU = [
  { k: 'roles', label: 'Cartes rôles (thème commun)', rows: 14,
    aide: 'Une carte par ligne : icône | nom | catégorie | carte info. Une ligne commençant par # est ignorée (carte désactivée).',
    def: [
'🎣 | Hameçonnage (phishing) | Attaque | Message ou SMS qui imite une banque, un service ou un collègue pour voler des identifiants. Réflexe : vérifier l’expéditeur.',
'🔑 | Mot de passe faible | Risque | Mot de passe court, réutilisé ou facile à deviner. Réflexe : une phrase de passe longue et unique.',
'🔄 | Mise à jour | Bonne pratique | Les mises à jour corrigent les failles de sécurité. Réflexe : les installer dès qu’elles sont disponibles.',
'💾 | Sauvegarde | Bonne pratique | Une copie de ses données hors de l’appareil principal. Règle 3-2-1.',
'🔌 | Clé USB inconnue | Attaque | Une clé trouvée peut contenir un programme malveillant. Réflexe : ne jamais la brancher sur un poste pro.',
'📶 | Wi-Fi public | Risque | Un réseau ouvert peut être écouté ou usurpé. Réflexe : éviter les opérations sensibles, ou utiliser un VPN.',
'🔒 | Rançongiciel (ransomware) | Attaque | Un logiciel chiffre les fichiers et réclame une rançon. Réflexe : sauvegardes hors ligne testées.',
'🖥️ | Verrouillage de session | Bonne pratique | Verrouiller son poste dès qu’on s’éloigne. Réflexe : Windows + L.',
'🗝️ | Gestionnaire de mots de passe | Bonne pratique | Coffre-fort chiffré qui génère des mots de passe uniques.',
'📱 | Double authentification | Bonne pratique | Un second facteur en plus du mot de passe. Réflexe : l’activer partout.',
'📎 | Pièce jointe suspecte | Attaque | Document avec macros ou exécutable reçu sans contexte. Réflexe : confirmer par un autre canal.',
'🌐 | VPN | Bonne pratique | Tunnel chiffré vers le réseau de confiance, utile hors de l’entreprise.',
'💬 | Réseaux sociaux | Risque | Publier trop d’informations facilite l’ingénierie sociale.',
'🎭 | Faux support technique | Attaque | Un faux technicien prend la main sur le poste. Réflexe : ne jamais accorder d’accès à un inconnu.',
'📜 | Charte informatique | Organisation | Règles d’usage du système d’information en entreprise.',
'🛡️ | Antivirus | Bonne pratique | Détecte les programmes malveillants connus. Il ne remplace pas la vigilance.',
'📡 | Objets connectés | Risque | Caméras, assistants vocaux : chaque objet peut servir de porte d’entrée. Réflexe : changer le mot de passe par défaut.',
'🧱 | Séparation des usages | Bonne pratique | Ne pas mélanger usage pro et perso sur un même compte.',
'🚫 | Cyberharcèlement | Risque | Harcèlement en ligne répété. Réflexe : garder des preuves, signaler, appeler le 3018 si besoin.',
'🪪 | Usurpation d’identité | Attaque | Un faux profil ou un accès à vos comptes avec vos informations. Réflexe : limiter les infos publiques.',
'⚖️ | RGPD et CNIL | Organisation | Règlement européen sur les données personnelles. En France, la CNIL veille à son application.',
'🏛️ | NIS2 et ANSSI | Organisation | Directive européenne de cybersécurité. L’ANSSI conseille et reçoit les signalements.',
    ].join('\n') },
  { k: 'contextes', label: 'Cartes contexte', rows: 8,
    aide: 'Une carte par ligne : icône | nom | description.',
    def: [
'🏢 | En entreprise | Bureau, réseau de l’entreprise, charte informatique.',
'🏠 | Télétravail | Travail depuis chez soi, Wi-Fi de la box.',
'🚆 | Transports en commun | Trajet, ordinateur ou téléphone en public.',
'🛋️ | Vie personnelle | Réseaux sociaux, achats en ligne, messageries.',
'☕ | Lieu public | Café, bibliothèque, Wi-Fi partagé.',
'🎓 | Stage / alternance | Premier poste, découverte de la DSI.',
'✈️ | Voyage à l’étranger | Appareils dans un pays inconnu, réseaux inconnus.',
'🛰️ | Équipe IT (SOC) | Surveillance des incidents, alertes, analyse.',
    ].join('\n') },
];

const DED_FICHE = {
  description: 'À chaque tour, les joueurs reçoivent une carte secrète sur un thème commun et donnent à tour de rôle un indice lié à leur carte. Un ou plusieurs imposteurs ne connaissent pas la carte : ils doivent bluffer. Le groupe vote pour éliminer le joueur suspect.',
  materiel: 'Un écran partagé (ou un PC), les cartes rôles et contexte de l’atelier, un carnet de notes, un chronomètre.',
  deroulement: '1. Carte contexte piochée. 2. Distribution secrète des cartes. 3. Indices à tour de rôle. 4. Discussion. 5. Vote d’élimination. 6. Résultat, puis tour suivant.',
  actions: 'À tout moment : consulter sa carte pendant la distribution, noter dans son carnet, donner son indice quand c’est son tour, voter quand c’est son tour.',
  objectif: 'Le groupe démasque tous les imposteurs. Les imposteurs gagnent s’ils sont aussi nombreux que les autres, ou s’ils devinent la carte.',
  variantes: 'Majorité / minorité, devinette finale, second vote en cas d’égalité, points, carte info réservée à certains joueurs.',
};

/* ---------- Contenu → données ---------- */
function dedDeck(g) { return lines(g.contenu.roles).map((l, i) => { const [icone, nom, categorie, info] = parts(l, 4); return { id: 'r' + i, icone: icone || '⭐', nom: nom || ('Carte ' + (i + 1)), categorie: categorie || 'Autre', info }; }); }
function dedCtx(g) { return lines(g.contenu.contextes).map((l, i) => { const [icone, nom, desc] = parts(l, 3); return { id: 'c' + i, icone: icone || '📍', nom: nom || ('Contexte ' + (i + 1)), desc }; }); }

/* ---------- Moteur : logique pure (partagée avec la simulation) ---------- */
const actifIds = G => G.joueurs.filter(j => j.vivant).map(j => j.id);

function dedNewGame(cfg, names, deck, contexts) {
  return {
    joueurs: names.map((nom, id) => ({ id, nom, camp: '', imposteur: false, enJeu: true, vivant: true, role: null, vu: false, score: 0, note: '', elimTour: 0 })),
    deck, contexts, tour: 0, fini: false, winner: null, raison: '', phase: '',
    contexte: null, labels: { maj: '', imp: '' }, passage: 1, ordre: [], ordreIdx: 0,
    votants: [], vIdx: 0, votes: {}, candidats: null, tie: null, revoteDone: false,
    elims: [], devinetteFor: null, log: [], see: null,
  };
}

function assignRound(G, cfg, R) {
  const act = G.joueurs.filter(j => j.vivant), a = act.length;
  G.joueurs.forEach(j => { j.enJeu = j.vivant; j.imposteur = false; j.vu = false; });
  const maxImp = Math.max(1, a - 1);
  let m, labImp = cfg.labelMalv, labMaj = cfg.labelBienv;
  if (cfg.repartition === 'fixe') m = Math.min(cfg.nbImposteurs, maxImp);
  else if (cfg.repartition === 'aleatoire') {
    const lo = Math.min(cfg.aleatoireMin, maxImp), hi = Math.max(lo, Math.min(cfg.aleatoireMax, maxImp));
    m = lo + rnd(R, hi - lo + 1);
  } else {
    m = Math.min(cfg.tailleMinorite, Math.max(1, Math.floor((a - 1) / 2)));
    let maj = cfg.campMajoritaire;
    if (maj === 'aleatoire') maj = R() < 0.5 ? 'malveillant' : 'bienveillant';
    labMaj = maj === 'malveillant' ? cfg.labelMalv : cfg.labelBienv;
    labImp = maj === 'malveillant' ? cfg.labelBienv : cfg.labelMalv;
  }
  const impIds = new Set(shuffle(act.map(j => j.id), R).slice(0, m));
  act.forEach(j => { j.imposteur = impIds.has(j.id); j.camp = j.imposteur ? labImp : labMaj; });
  G.labels = { maj: labMaj, imp: labImp };
  const deck = G.deck;
  const main = deck.length ? deck[rnd(R, deck.length)] : null;
  let fake = null;
  if (main && cfg.imposteurRecoit !== 'rien') {
    const autres = deck.filter(r => r.id !== main.id);
    if (autres.length) {
      let pool = autres;
      if (cfg.imposteurRecoit === 'voisin') { const v = autres.filter(r => r.categorie === main.categorie); if (v.length) pool = v; }
      fake = pool[rnd(R, pool.length)];
    }
  }
  act.forEach(j => { j.role = j.imposteur ? fake : main; });
  G.contexte = (cfg.contexte && G.contexts.length) ? G.contexts[rnd(R, G.contexts.length)] : null;
}

function checkWin(G, cfg) {
  const vivants = G.joueurs.filter(j => j.vivant);
  const impV = vivants.filter(j => j.imposteur).length;
  const autres = vivants.length - impV;
  if (impV === 0) return { vainqueur: 'majorite', raison: 'Tous les imposteurs ont été démasqués.' };
  if (cfg.victoireParite && impV >= autres) return { vainqueur: 'imposteur', raison: 'Les imposteurs sont aussi nombreux que les autres.' };
  return null;
}

function endGame(G, cfg, w) {
  G.fini = true; G.phase = 'fin';
  G.winner = w ? w.vainqueur : null;
  G.raison = w ? w.raison : '';
  if (G.winner === 'majorite') G.joueurs.forEach(j => { if (j.enJeu && !j.imposteur) j.score += cfg.ptsMajorite; });
  if (G.winner === 'imposteur') G.joueurs.forEach(j => { if (j.enJeu && j.imposteur) j.score += cfg.ptsImposteur; });
  G.log.push(G.winner ? 'Fin de partie : ' + (G.winner === 'majorite' ? 'victoire de la majorité' : 'victoire des imposteurs') : 'Fin de partie : match nul');
}

function startTour(G, cfg, R) {
  G.tour++;
  G.candidats = null; G.tie = null; G.revoteDone = false;
  G.votes = {}; G.votants = []; G.vIdx = 0; G.elims = []; G.devinetteFor = null;
  G.passage = 1; G.ordre = []; G.ordreIdx = 0;
  assignRound(G, cfg, R);
  G.log.push('— Tour ' + G.tour + ' —' + (G.contexte ? ' Contexte : ' + G.contexte.nom : ''));
  const w = checkWin(G, cfg);
  if (w) return endGame(G, cfg, w);
  G.phase = G.contexte ? 'contexte' : 'roles';
}

function ordreFor(G, cfg, p, R) {
  let o = actifIds(G);
  if (cfg.ordre === 'inverse' || (cfg.ordre === 'alterne' && p % 2 === 0)) o = o.slice().reverse();
  else if (cfg.ordre === 'aleatoire') o = shuffle(o, R);
  if (p === 1 && cfg.premierJoueur === 'aleatoire' && o.length) { const k = rnd(R, o.length); o = o.slice(k).concat(o.slice(0, k)); }
  return o;
}

function countVotes(votes) {
  const c = {};
  for (const v in votes) { const t = votes[v]; if (t === 'pass' || t == null) continue; c[t] = (c[t] || 0) + 1; }
  return c;
}

function decideElims(counts, cfg, R, revoteDone) {
  let ents = Object.keys(counts).map(k => [Number(k), counts[k]]);
  const ids = [];
  for (let p = 0; p < cfg.nbEliminations && ents.length; p++) {
    ents.sort((a, b) => b[1] - a[1]);
    const top = ents[0][1];
    const tied = ents.filter(e => e[1] === top).map(e => e[0]);
    let pk;
    if (tied.length > 1) {
      if (cfg.egalite === 'revote' && !revoteDone) return { ids, tie: tied };
      if (cfg.egalite === 'aleatoire') pk = tied[rnd(R, tied.length)];
      else break;
    } else pk = tied[0];
    ids.push(pk);
    ents = ents.filter(e => e[0] !== pk);
  }
  return { ids, tie: null };
}

function applyElims(G, ids) { ids.forEach(id => { const j = G.joueurs[id]; j.vivant = false; j.elimTour = G.tour; }); }

function roundScores(G, cfg, votes, ids) {
  const elimImp = new Set(ids.filter(id => G.joueurs[id].imposteur));
  for (const v in votes) { const t = votes[v]; if (t !== 'pass' && elimImp.has(Number(t))) G.joueurs[Number(v)].score += cfg.ptsVoteJuste; }
  G.joueurs.forEach(j => { if (j.imposteur && j.vivant) j.score += cfg.ptsBluff; });
}

function finishRound(G, cfg) {
  const w = checkWin(G, cfg);
  if (w) return endGame(G, cfg, w);
  if (G.tour >= cfg.nbTours) return endGame(G, cfg, { vainqueur: cfg.victoireTimeout === 'personne' ? null : cfg.victoireTimeout, raison: 'Le nombre maximum de tours est atteint.' });
  G.phase = 'suite';
}

function devinette(G, cfg, imp, roleId) {
  const ok = imp.role && String(imp.role.id) === String(roleId);
  if (ok) {
    imp.score += cfg.ptsDevine;
    G.log.push(imp.nom + ' devine la carte !');
    endGame(G, cfg, { vainqueur: 'imposteur', raison: imp.nom + ' a deviné la carte et remporte la partie.' });
  } else {
    G.log.push(imp.nom + ' se trompe de carte.');
    finishRound(G, cfg);
  }
}

function dedSimuler(cfg, n, deck, contexts, R) {
  const G = dedNewGame(cfg, Array.from({ length: n }, (_, i) => 'J' + (i + 1)), deck, contexts);
  let guard = 0;
  startTour(G, cfg, R);
  while (!G.fini && guard++ < 80) {
    let cands = null, revoteDone = false, res = null, votes = {};
    for (let essai = 0; essai < 2; essai++) {
      votes = {};
      const act = actifIds(G);
      act.forEach(v => {
        const liste = (cands || act).filter(id => id !== v || cfg.votePeutSoi);
        if (!liste.length || (cfg.votePasser && R() < 0.15)) votes[v] = 'pass';
        else votes[v] = liste[rnd(R, liste.length)];
      });
      res = decideElims(countVotes(votes), cfg, R, revoteDone);
      if (!res.tie) break;
      cands = res.tie; revoteDone = true;
    }
    G.votes = votes;
    applyElims(G, res.ids);
    roundScores(G, cfg, votes, res.ids);
    const impE = res.ids.filter(id => G.joueurs[id].imposteur);
    if (cfg.devinette && impE.length) {
      const imp = G.joueurs[impE[0]];
      const guess = (imp.role && R() < 1 / Math.max(1, deck.length)) ? imp.role.id : 'faux';
      devinette(G, cfg, imp, guess);
    } else finishRound(G, cfg);
    if (G.fini) break;
    startTour(G, cfg, R);
  }
  return G;
}

/* ---------- Chronomètre partagé (fonctions du noyau) ---------- */
// (stopTick / startChrono / chronoHTML sont définis dans js/core.js)

/* ---------- Vues ---------- */
function ctxView(g) {
  const G = g.etat, c = G.contexte;
  return `<div class="card center pop"><h2>Carte contexte — tour ${G.tour}</h2>
    ${c ? `<div class="flip" id="ctx"><div class="flip-in"><div class="face back">❔</div><div class="face front"><div class="emo">${c.icone}</div><h3>${esc(c.nom)}</h3><p>${esc(c.desc)}</p></div></div></div>` : '<p>Aucune carte contexte pour ce tour.</p>'}
    <p class="help">Lisez le contexte à voix haute, puis distribuez les cartes.</p>
    <button class="btn green big" data-a="g-distribuer">Distribuer les cartes →</button></div>`;
}

function rolesView(g) {
  const G = g.etat;
  const vivants = G.joueurs.filter(j => j.vivant);
  const tous = vivants.every(j => j.vu);
  return `<div class="card"><h2>Distribution des cartes</h2>
    <p class="help">Chaque joueur clique sur son nom, regarde sa carte en secret, puis la cache. Ne montrez l’écran à personne.</p>
    <div class="pgrid" style="margin-top:12px">${vivants.map(j => `
      <button class="pbtn ${j.vu ? 'seen' : ''}" data-a="see" data-id="${j.id}">
        <span class="av big" style="background:${col(j.id)}">${esc(init(j.nom))}</span>
        <span><b>${esc(j.nom)}</b></span><small>${j.vu ? '✔ carte vue' : '👁 Voir ma carte'}</small></button>`).join('')}</div>
    <div class="row" style="margin-top:16px"><button class="btn green" data-a="g-indices" ${tous ? '' : 'disabled'}>Lancer les indices →</button>
    ${tous ? '' : '<span class="help">Tout le monde n’a pas encore vu sa carte.</span>'}</div></div>`;
}

function indicesView(g) {
  const G = g.etat, cfg = g.cfg;
  const cur = G.joueurs[G.ordre[G.ordreIdx]];
  const FORMAT = { mot: 'Un seul mot', phrase: 'Une phrase courte', libre: 'Libre' };
  return `<div class="card"><h2>Indices — passage ${G.passage} / ${cfg.passages}</h2>
    <p class="help">Format : <b>${FORMAT[cfg.format]}</b>${cfg.interdit ? ' · Interdit de citer le nom de la carte' : ''}</p>
    ${chronoHTML(cfg.tempsIndice)}
    <div class="names" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${G.ordre.map((id, i) => {
      const j = G.joueurs[id];
      return `<div class="pl ${i === G.ordreIdx ? 'cur' : ''} ${i < G.ordreIdx ? 'done' : ''}"><span class="av" style="background:${col(id)}">${esc(init(j.nom))}</span><span class="grow">${esc(j.nom)}</span>${i < G.ordreIdx ? '✔' : i === G.ordreIdx ? '🎤' : ''}</div>`;
    }).join('')}</div>
    <p class="center" style="font-size:19px">🎤 À <b>${esc(cur ? cur.nom : '')}</b> de donner son indice</p>
    <div class="center"><button class="btn green big" data-a="g-indice">Indice donné ✓</button></div></div>`;
}

function discussionView(g) {
  return `<div class="card center"><h2>Discussion</h2>
    <p class="help">Débattez, accusez, défendez-vous. ${g.cfg.tempsDiscussion ? '' : 'Pas de limite de temps.'}</p>
    ${chronoHTML(g.cfg.tempsDiscussion)}
    <button class="btn purple big" data-a="g-vote-start">Passer au vote →</button></div>`;
}

function candidatsPour(G, cfg, vid) {
  const base = G.candidats || actifIds(G);
  return base.filter(id => G.joueurs[id].vivant && (id !== vid || cfg.votePeutSoi));
}

function tallyHTML(g) {
  const G = g.etat, c = countVotes(G.votes);
  const total = Object.values(c).reduce((a, b) => a + b, 0) || 1;
  const cibles = G.candidats || actifIds(G);
  return `<div style="margin-top:12px"><b>Compteur en direct</b>${cibles.map(id => {
    const n = c[id] || 0;
    return `<div class="tl"><span>${esc(G.joueurs[id].nom)}</span><div class="bar"><i style="width:${100 * n / total}%"></i></div><b>${n}</b></div>`;
  }).join('')}</div>`;
}

function voteView(g) {
  const G = g.etat, cfg = g.cfg;
  const v = G.joueurs[G.votants[G.vIdx]];
  if (!v) return '';
  const cands = candidatsPour(G, cfg, v.id);
  return `<div class="card"><h2>${G.revoteDone ? 'Second vote (ex-aequo)' : 'Vote d’élimination'}</h2>
    <p class="help">Vote ${G.vIdx + 1} / ${G.votants.length}</p>
    <div class="center"><h3>🗳️ ${esc(v.nom)}, à toi de voter</h3>
      <p class="help">Passez l’écran : les autres ne doivent pas voir votre choix.</p>
      <div class="choices">
        ${cands.map(id => `<button class="btn blue" data-a="g-vote" data-t="${id}">${esc(G.joueurs[id].nom)}</button>`).join('')}
        ${(cfg.votePasser || !cands.length) ? '<button class="btn ghost" data-a="g-vote" data-t="pass">Vote blanc</button>' : ''}
      </div></div>
    ${cfg.votesVisibles === 'direct' ? tallyHTML(g) : ''}</div>`;
}

function egaliteView(g) {
  const G = g.etat;
  return `<div class="card center pop"><div class="emo">⚖️</div><h2>Égalité !</h2>
    <p>${G.tie.map(id => '<b>' + esc(G.joueurs[id].nom) + '</b>').join(' et ')} sont à égalité.</p>
    <p class="help">Second vote entre eux uniquement.</p>
    <button class="btn yellow big" data-a="g-revote">Second vote →</button></div>`;
}

function resultatView(g) {
  const G = g.etat, cfg = g.cfg;
  const elimTxt = G.elims.length
    ? G.elims.map(id => { const j = G.joueurs[id];
        const camp = cfg.revelerCamp ? ` — camp : <b>${esc(j.camp)}</b>${j.imposteur ? ' <span class="tag red">imposteur</span>' : ''}` : '';
        return `<div><b>${esc(j.nom)}</b> est éliminé(e)${camp}</div>`; }).join('')
    : '<div><b>Personne</b> n’est éliminé(e) ce tour.</div>';
  const votesTxt = cfg.votesVisibles === 'fin'
    ? `<ul class="log" style="max-height:200px">${G.votants.map(vid => { const t = G.votes[vid];
        return `<li>${esc(G.joueurs[vid].nom)} → ${t === 'pass' || t == null ? 'vote blanc' : esc(G.joueurs[t].nom)}</li>`; }).join('')}</ul>` : '';
  return `<div class="card center pop"><h2>Résultat du vote</h2>
    <div style="font-size:18px;margin:12px 0">${elimTxt}</div>${votesTxt}
    <button class="btn green big" data-a="g-continuer" style="margin-top:12px">${G.devinetteFor != null ? 'Dernière chance →' : 'Continuer →'}</button></div>`;
}

function devinetteView(g) {
  const G = g.etat, imp = G.joueurs[G.devinetteFor];
  return `<div class="card center pop"><div class="emo">🕵️</div><h2>Dernière chance</h2>
    <p><b>${esc(imp.nom)}</b> a été démasqué(e). Peut-il ou elle deviner la carte ?</p>
    <div class="choices">${G.deck.map(r => `<button class="btn purple" data-a="g-devine" data-r="${esc(r.id)}">${esc(r.icone)} ${esc(r.nom)}</button>`).join('')}</div>
    <button class="btn ghost" data-a="g-devine" data-r="">Ne pas deviner</button></div>`;
}

function suiteView(g) {
  return `<div class="card center pop"><h2>Tour ${g.etat.tour} terminé</h2><p>Pas encore de vainqueur. On continue !</p>
    <button class="btn green big" data-a="g-tour-suivant">Tour suivant →</button></div>`;
}

function finView(g) {
  const G = g.etat;
  const titre = G.winner === 'majorite' ? '🎉 Le camp majoritaire gagne !' : G.winner === 'imposteur' ? '🕵️ Les imposteurs gagnent !' : '🤝 Match nul';
  const scores = G.joueurs.slice().sort((a, b) => b.score - a.score);
  const reveal = G.joueurs.filter(j => j.enJeu && j.imposteur);
  return `<div class="card center pop"><div class="emo bounce">🏆</div><h2>${titre}</h2><p>${esc(G.raison)}</p>
    <div class="grid2" style="text-align:left;margin-top:14px">
      <div><h3>Scores</h3>${scores.map((j, i) => `<div class="pl"><b>${i + 1}.</b><span class="av" style="background:${col(j.id)}">${esc(init(j.nom))}</span><span class="grow">${esc(j.nom)}</span><b>${j.score} pts</b></div>`).join('')}</div>
      <div><h3>Imposteurs du dernier tour</h3>${reveal.length ? reveal.map(j => `<div class="pl"><span class="av" style="background:${col(j.id)}">${esc(init(j.nom))}</span><span class="grow">${esc(j.nom)}</span><span class="tag red">${esc(j.camp)}</span></div>`).join('') : '<p class="help">Aucun.</p>'}</div>
    </div>
    <div class="row" style="justify-content:center;margin-top:16px"><button class="btn green" data-a="g-rejouer">Rejouer avec les mêmes joueurs</button></div></div>`;
}

function carteHTML(g, j) {
  const G = g.etat, cfg = g.cfg;
  let h = '';
  if (cfg.campVisibleSoi) h += `<p class="camp">Votre camp : ${esc(j.camp)}</p>`;
  if (j.imposteur && cfg.imposteursSeConnaissent) {
    const autres = G.joueurs.filter(x => x.enJeu && x.imposteur && x.id !== j.id).map(x => x.nom);
    h += autres.length ? `<p>Vos complices : <b>${esc(autres.join(', '))}</b></p>` : '<p>Vous êtes seul(e) imposteur.</p>';
  }
  if (!j.role) h += `<div class="center"><div class="emo">🫥</div><h3>Aucune carte</h3><p>Bluffez ! Écoutez les indices et restez crédible.</p></div>`;
  else {
    const infoOK = cfg.cartesInfo === 'tous' || (cfg.cartesInfo === 'majoritaire' && !j.imposteur);
    h += `<div class="center"><div class="emo">${esc(j.role.icone)}</div><h3>${esc(j.role.nom)}</h3><small>${esc(j.role.categorie)}</small>
      ${infoOK ? `<div class="info"><b>📇 Carte info</b><p>${esc(j.role.info)}</p></div>` : '<p class="help">Pas de carte info pour vous.</p>'}</div>`;
  }
  return h;
}

/* ---------- Actions du moteur ---------- */
function dedAfter(g) {
  const G = g.etat; if (!G) return;
  if (G.phase === 'contexte') setTimeout(() => { const f = $('#ctx'); if (f) f.classList.add('show'); }, 350);
  if (G.phase === 'indices') startChrono(g.cfg.tempsIndice);
  if (G.phase === 'discussion') startChrono(g.cfg.tempsDiscussion);
  if (G.see != null) setTimeout(() => { const f = $('#seeFlip'); if (f) f.classList.add('show'); }, 250);
}

function startVote(G) { G.phase = 'vote'; G.votants = actifIds(G); G.vIdx = 0; G.votes = {}; }

function depouille(g) {
  const G = g.etat, cfg = g.cfg;
  const res = decideElims(countVotes(G.votes), cfg, Math.random, G.revoteDone);
  if (res.tie) { G.tie = res.tie; G.phase = 'egalite'; G.log.push('Égalité entre ' + res.tie.map(id => G.joueurs[id].nom).join(' et ') + '.'); return; }
  G.elims = res.ids;
  applyElims(G, res.ids);
  roundScores(G, cfg, G.votes, res.ids);
  res.ids.forEach(id => { const j = G.joueurs[id]; G.log.push('Éliminé : ' + j.nom + (cfg.revelerCamp ? ' (' + j.camp + (j.imposteur ? ', imposteur' : '') + ')' : '')); });
  if (!res.ids.length) G.log.push('Aucune élimination ce tour.');
  const impE = res.ids.filter(id => G.joueurs[id].imposteur);
  G.devinetteFor = (cfg.devinette && impE.length) ? impE[0] : null;
  G.phase = 'resultat';
}

const DED = {
  id: 'deduction',
  nom: 'Déduction (Loup-garou / Imposteur)',
  icone: '🕵️',
  famille: 'Déduction',
  desc: 'Un ou plusieurs imposteurs se mêlent au groupe. Indices à tour de rôle, puis vote pour les démasquer.',
  sections: DED_SECTIONS,
  contenu: DED_CONTENU,
  fiche: DED_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g, names) {
    const deck = dedDeck(g), ctx = dedCtx(g);
    if (deck.length < 2) throw new Error('il faut au moins 2 cartes rôles dans l’onglet Contenu');
    const G = dedNewGame(g.cfg, names, deck, ctx);
    startTour(G, g.cfg, Math.random);
    return G;
  },

  vue(g) {
    const G = g.etat;
    const pct = Math.min(100, (G.tour / g.cfg.nbTours) * 100);
    const titres = { contexte: 'Carte contexte', roles: 'Distribution', indices: 'Indices', discussion: 'Discussion', vote: 'Vote', egalite: 'Égalité', resultat: 'Résultat', devinette: 'Dernière chance', suite: 'Fin du tour', fin: 'Partie terminée' };
    let center;
    switch (G.phase) {
      case 'contexte': center = ctxView(g); break;
      case 'roles': center = rolesView(g); break;
      case 'indices': center = indicesView(g); break;
      case 'discussion': center = discussionView(g); break;
      case 'vote': center = voteView(g); break;
      case 'egalite': center = egaliteView(g); break;
      case 'resultat': center = resultatView(g); break;
      case 'devinette': center = devinetteView(g); break;
      case 'suite': center = suiteView(g); break;
      default: center = finView(g);
    }
    return `<div class="row" style="margin-bottom:12px"><div class="grow"><b>Tour ${G.tour} / ${g.cfg.nbTours}</b> · <span class="help">${titres[G.phase] || ''}</span></div><div class="bar" style="width:220px"><i style="width:${pct}%"></i></div></div>
    <div class="gamegrid"><div>${center}</div><aside>${dedSidebar(g)}</aside></div>`;
  },

  act(a, el, g) {
    const G = g.etat, cfg = g.cfg;
    switch (a) {
      case 'see': G.see = Number(el.dataset.id); break;
      case 'close-see': if (G.see != null) G.joueurs[G.see].vu = true; G.see = null; break;
      case 'g-distribuer': G.phase = 'roles'; break;
      case 'g-indices': G.phase = 'indices'; G.passage = 1; G.ordre = ordreFor(G, cfg, 1, Math.random); G.ordreIdx = 0; G.log.push('Indices : passage 1'); break;
      case 'g-indice':
        G.ordreIdx++;
        if (G.ordreIdx >= G.ordre.length) {
          if (G.passage < cfg.passages) { G.passage++; G.ordre = ordreFor(G, cfg, G.passage, Math.random); G.ordreIdx = 0; G.log.push('Indices : passage ' + G.passage); }
          else G.phase = 'discussion';
        }
        break;
      case 'g-vote-start': startVote(G); break;
      case 'g-vote': {
        const v = G.votants[G.vIdx]; const t = el.dataset.t;
        G.votes[v] = t === 'pass' ? 'pass' : Number(t);
        G.vIdx++;
        if (G.vIdx >= G.votants.length) depouille(g);
        break;
      }
      case 'g-revote':
        G.revoteDone = true; G.candidats = G.tie.slice(); G.tie = null;
        G.log.push('Second vote entre les ex-aequo.');
        G.votes = {}; G.votants = actifIds(G); G.vIdx = 0; G.phase = 'vote';
        break;
      case 'g-continuer': if (G.devinetteFor != null) G.phase = 'devinette'; else finishRound(G, cfg); break;
      case 'g-devine': {
        const imp = G.joueurs[G.devinetteFor]; G.devinetteFor = null;
        if (!el.dataset.r) { G.log.push(imp.nom + ' ne tente rien.'); finishRound(G, cfg); }
        else devinette(G, cfg, imp, el.dataset.r);
        break;
      }
      case 'g-tour-suivant': startTour(G, cfg, Math.random); break;
      case 'g-rejouer': {
        const names = G.joueurs.map(j => j.nom);
        g.etat = this.start(g, names);
        break;
      }
    }
  },

  field(k, el, g) { if (k === 'note') g.etat.joueurs[Number(el.dataset.id)].note = el.value; },

  after: dedAfter,

  modal(g) {
    if (!g.etat || g.etat.see == null) return '';
    const j = g.etat.joueurs[g.etat.see];
    if (!j) return '';
    return `<div class="overlay"><div class="modal pop">
      <p class="help center">Carte secrète de <b>${esc(j.nom)}</b> : à lire seulement par ${esc(j.nom)}.</p>
      <div class="flip" id="seeFlip"><div class="flip-in"><div class="face back">🔒</div><div class="face front">${carteHTML(g, j)}</div></div></div>
      <div class="center"><button class="btn purple big" data-a="close-see">J’ai vu, je cache ✓</button></div></div></div>`;
  },

  resume(g) {
    const c = g.cfg;
    const rep = { fixe: `Fixe : ${c.nbImposteurs} imposteur(s)`, aleatoire: `Aléatoire : de ${c.aleatoireMin} à ${c.aleatoireMax}`, majorite: `Majorité / minorité : minorité de ${c.tailleMinorite}` }[c.repartition];
    const lab = k => { const it = itemOf(DED, k); const o = it.opts.find(x => x[0] === c[k]); return o ? o[1] : c[k]; };
    return [
      ['Joueurs', String(c.nbJoueurs)],
      ['Répartition', rep],
      ['Tours maximum', String(c.nbTours)],
      ['Durée max estimée', dedDuree(c) + ' min'],
      ['Carte contexte', c.contexte ? 'Oui' : 'Non'],
      ['Passages d’indices', c.passages + ' · ' + lab('ordre')],
      ['Temps', (c.tempsIndice ? c.tempsIndice + ' s / indice' : 'indices illimités') + ' · ' + (c.tempsDiscussion ? c.tempsDiscussion + ' s de discussion' : 'discussion libre')],
      ['Vote', (c.votePasser ? 'vote blanc autorisé' : 'vote blanc interdit') + ' · égalité : ' + lab('egalite')],
      ['Devinette', c.devinette ? 'oui' : 'non'],
      ['Si temps limite', lab('victoireTimeout')],
    ];
  },

  check(g) {
    const c = g.cfg, w = [];
    if (dedDeck(g).length < 2) w.push('Il faut au moins 2 cartes rôles (onglet Contenu).');
    if (c.repartition === 'fixe' && c.nbImposteurs * 2 >= c.nbJoueurs) w.push('Avec ce nombre d’imposteurs, les imposteurs sont majoritaires dès le départ.');
    if (c.repartition === 'majorite' && c.tailleMinorite * 2 >= c.nbJoueurs) w.push('La minorité est aussi grande que la majorité.');
    if (c.nbEliminations >= c.nbJoueurs - 1) w.push('Trop d’éliminations par tour.');
    return w;
  },

  simuler(g) {
    const deck = dedDeck(g), ctx = dedCtx(g);
    const st = { N: 1000, maj: 0, imp: 0, nul: 0, tours: 0, elims: 0 };
    for (let i = 0; i < st.N; i++) {
      const G = dedSimuler(g.cfg, g.cfg.nbJoueurs, deck, ctx, Math.random);
      if (G.winner === 'majorite') st.maj++; else if (G.winner === 'imposteur') st.imp++; else st.nul++;
      st.tours += G.tour; st.elims += G.joueurs.filter(j => !j.vivant).length;
    }
    return st;
  },
  simDesc: 'Joue 1000 parties avec des votes aléatoires (les indices ne sont pas simulés).',
  simHTML(r) {
    const pct = x => (100 * x / r.N).toFixed(1) + ' %';
    const w = [];
    if (r.imp / r.N > 0.65) w.push('Les imposteurs gagnent trop souvent.');
    if (r.maj / r.N > 0.85) w.push('La majorité gagne presque toujours.');
    return `<div class="gridcard" style="grid-template-columns:repeat(3,1fr)">
      <div class="cell">Majorité<b style="display:block;font-size:22px">${pct(r.maj)}</b></div>
      <div class="cell">Imposteurs<b style="display:block;font-size:22px">${pct(r.imp)}</b></div>
      <div class="cell">Tours moyens<b style="display:block;font-size:22px">${(r.tours / r.N).toFixed(1)}</b></div></div>
      ${w.map(x => `<div class="warn" style="margin-top:10px">⚠️ ${esc(x)}</div>`).join('') || '<p class="tag green" style="margin-top:10px">Équilibre correct pour ces règles</p>'}`;
  },
};

function dedDuree(c) {
  const parTour = c.passages * c.nbJoueurs * (c.tempsIndice || 20) + (c.tempsDiscussion || 120) + c.nbJoueurs * 10;
  return Math.round(c.nbTours * parTour / 60);
}

function dedSidebar(g) {
  const G = g.etat, cfg = g.cfg;
  let h = `<div class="card"><h3>Joueurs</h3>${G.joueurs.map(j => `
    <div class="pl ${j.vivant ? '' : 'out'}"><span class="av" style="background:${col(j.id)}">${esc(init(j.nom))}</span>
      <span class="grow">${esc(j.nom)}${j.vivant ? '' : ' <small>(éliminé)</small>'}</span><b>${j.score}</b></div>`).join('')}</div>`;
  if (cfg.carnet) h += `<div class="card"><h3>📒 Carnet de notes</h3>${G.joueurs.map(j => `
    <details style="margin-bottom:6px"><summary><b>${esc(j.nom)}</b></summary>
    <textarea data-field="note" data-id="${j.id}" rows="3" style="margin-top:6px">${esc(j.note)}</textarea></details>`).join('')}</div>`;
  if (cfg.cartesInfo === 'tous') h += `<div class="card"><h3>📚 Fiches info</h3>${g.etat.deck.map(r => `
    <details style="margin-bottom:5px"><summary>${esc(r.icone)} ${esc(r.nom)}</summary><p>${esc(r.info)}</p></details>`).join('')}</div>`;
  h += `<div class="card"><h3>📜 Journal</h3><ul class="log">${G.log.slice(-30).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
  return h;
}

registerMoteur(DED);
