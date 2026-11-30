'use strict';
/* =====================================================================
   MOTEUR « CRISE » : jeu coopératif de gestion d’incident cyber.
   Les joueurs disposent d’actions par tour pour contenir ou corriger des
   menaces. Chaque tour, de nouvelles menaces arrivent et infligent des
   dégâts à l’intégrité du système. Gagner en résolvant assez de menaces,
   perdre si l’intégrité tombe à zéro ou si trop de menaces sont actives.
   ===================================================================== */

const CRI_SECTIONS = [
{ titre: 'Équipe', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 1, max: 6, def: 3, label: 'Nombre de joueurs (équipe)' },
  { k: 'actionsParJoueur', t: 'num', min: 1, max: 4, def: 2, label: 'Actions par joueur et par tour' },
  { k: 'roleBonus', t: 'bool', def: true, label: 'Chaque rôle a un pouvoir spécial, utilisable une fois par partie (coûte une action)' },
]},
{ titre: 'Menaces', icone: '🚨', items: [
  { k: 'menacesParTour', t: 'num', min: 1, max: 3, def: 1, label: 'Nouvelles menaces à chaque tour' },
  { k: 'menacesInitiales', t: 'num', min: 0, max: 6, def: 2, label: 'Menaces déjà présentes au début' },
  { k: 'saturation', t: 'num', min: 3, max: 10, def: 6, label: 'Menaces actives maximum (au-delà : défaite)' },
  { k: 'degats', t: 'sel', def: 'moyen', label: 'Dégâts infligés à chaque tour', opts: [['faible', 'Une menace de gravité 3 fait 1 dégât'], ['moyen', 'Une menace de gravité 2 ou 3 fait 1 dégât'], ['fort', 'Chaque menace active fait 1 dégât']] },
]},
{ titre: 'Objectifs', icone: '🏁', items: [
  { k: 'integrite', t: 'num', min: 3, max: 20, def: 8, label: 'Intégrité du système au départ' },
  { k: 'objectif', t: 'num', min: 3, max: 30, def: 8, label: 'Menaces à résoudre pour gagner' },
]},
];

const CRI_CONTENU = [
  { k: 'menaces', label: 'Menaces possibles', rows: 14,
    aide: 'Une menace par ligne : nom | gravité (1 à 3) | description. Gravité 1 = facile à contenir, 3 = grave.',
    def: [
'Hameçonnage ciblé sur la direction | 2 | Un faux mail demande des identifiants à un dirigeant.',
'Mot de passe admin exposé | 3 | Un identifiant administrateur circule sur un forum.',
'Poste infecté par une clé USB | 2 | Une clé trouvée dans le hall a lancé un programme malveillant.',
'Rançongiciel sur le serveur de fichiers | 3 | Les fichiers sont chiffrés, une rançon est réclamée.',
'Faille non corrigée sur le pare-feu | 2 | Une vulnérabilité publique n’a pas été appliquée.',
'Fuite de données clients | 3 | Une base clients est accessible sur internet.',
'Wi-Fi invité détourné | 1 | Un faux point d’accès aspire les connexions des visiteurs.',
'Compte inactif toujours actif | 1 | Un ancien stagiaire garde un accès à la messagerie.',
'Faux support technique au téléphone | 2 | Un appelant demande l’accès à distance à un poste.',
'Sauvegardes non testées | 1 | La restauration échoue lors d’un test.',
'Imprimante réseau exposée | 1 | Un périphérique est accessible depuis l’extérieur.',
'Pièce jointe Office avec macros | 2 | Un document piégé circule dans l’équipe comptable.',
    ].join('\n') },
  { k: 'roles', label: 'Rôles de l’équipe', rows: 6,
    aide: 'Un rôle par ligne : nom | pouvoir. Les rôles sont distribués aux joueurs dans l’ordre.',
    def: [
'RSSI | Peut contenir une menace une fois par partie, sans coût.',
'Analyste SOC | Peut restaurer un point d’intégrité une fois par partie, sans coût.',
'Juriste | Peut notifier la CNIL : une menace perd 1 de gravité, une fois par partie.',
'Administrateur systèmes | Peut patcher une menace de gravité 3, une fois par partie.',
    ].join('\n') },
];

const CRI_FICHE = {
  description: 'L’équipe défend le système contre des incidents cyber. Chacun agit à tour de rôle, puis de nouvelles menaces arrivent. Il faut résoudre assez de menaces avant que le système ne tombe.',
  materiel: 'Les menaces et les rôles (dans l’atelier), un écran partagé, des jetons pour suivre l’intégrité.',
  deroulement: '1. Chacun joue ses actions : contenir, patcher, restaurer. 2. De nouvelles menaces arrivent. 3. Les menaces font des dégâts. 4. Victoire, défaite, ou tour suivant.',
  actions: 'Contenir une menace, la patcher, restaurer l’intégrité, passer. Le rôle donne un pouvoir spécial.',
  objectif: 'Résoudre le nombre de menaces demandé avant que l’intégrité tombe à zéro.',
  variantes: 'Dégâts, saturation, actions par joueur, menaces de départ, rôles personnalisés.',
};

/* ---------- Données ---------- */
function criMenaces(g) {
  return lines(g.contenu.menaces).map((l, i) => {
    const [nom, gr, desc] = parts(l, 3);
    return { nom: nom || 'Menace', gravite: clamp(Number(gr) || 1, 1, 3), desc: desc || '' };
  });
}
function criRoles(g) {
  return lines(g.contenu.roles).map(l => { const [nom, pouvoir] = parts(l, 2); return { nom: nom || 'Rôle', pouvoir: pouvoir || '' }; });
}

/* ---------- Logique ---------- */
function criNew(g, names, R) {
  const c = g.cfg;
  const menaces = criMenaces(g);
  if (!menaces.length) throw new Error('la liste de menaces est vide');
  const roles = criRoles(g);
  const G = {
    menaces, pioche: shuffle(menaces.map((_, i) => i), R), ptr: 0,
    actives: [], nextId: 1, resolues: 0, integrite: c.integrite, integriteMax: c.integrite,
    nom: names, roles: names.map((_, i) => roles.length ? roles[i % roles.length] : { nom: 'Équipe', pouvoir: '' }),
    roleUtilise: names.map(() => false),
    cur: 0, actionsLeft: names.map(() => c.actionsParJoueur), tour: 1, fini: false, victoire: false, raison: '', log: [],
  };
  for (let i = 0; i < c.menacesInitiales; i++) criAjouter(G, R);
  G.log.push('Tour 1 : l’équipe commence. Intégrité ' + G.integrite + '.');
  return G;
}

function criAjouter(G, R) {
  if (G.ptr >= G.pioche.length) { G.pioche = shuffle(G.menaces.map((_, i) => i), R); G.ptr = 0; }
  const m = G.menaces[G.pioche[G.ptr++]];
  G.actives.push({ id: G.nextId++, nom: m.nom, gravite: m.gravite, desc: m.desc });
}

function criPasserJoueur(G, c) {
  G.cur++;
  if (G.cur >= G.nom.length) { G.cur = 0; return true; }   // fin du tour d’équipe
  return false;
}

function criFinTour(g, G, c, R) {
  // nouvelles menaces
  for (let i = 0; i < c.menacesParTour; i++) criAjouter(G, R);
  // dégâts
  const seuil = c.degats === 'faible' ? 3 : c.degats === 'moyen' ? 2 : 1;
  const dmg = G.actives.filter(m => m.gravite >= seuil).length;
  G.integrite -= dmg;
  G.log.push('Tour ' + G.tour + ' : ' + G.actives.length + ' menace(s) active(s), ' + dmg + ' dégât(s).');
  G.actionsLeft = G.nom.map(() => c.actionsParJoueur);
  G.tour++;
  if (G.integrite <= 0) { G.integrite = 0; criFin(G, false, 'L’intégrité du système est tombée à zéro.'); return; }
  if (G.actives.length > c.saturation) { criFin(G, false, 'Trop de menaces actives : le système est saturé.'); return; }
  if (G.resolues >= c.objectif) { criFin(G, true, 'Toutes les menaces nécessaires sont résolues !'); return; }
  G.cur = 0;
  G.log.push('Tour ' + G.tour + ' : à vous, l’équipe.');
}

function criFin(G, victoire, raison) { G.fini = true; G.victoire = victoire; G.raison = raison; G.log.push(raison); }

/* ---------- Vue ---------- */
function criVue(g) {
  const G = g.etat, c = g.cfg;
  if (G.fini) {
    return `<div class="card center pop"><div class="emo bounce">${G.victoire ? '🛡️' : '💥'}</div>
      <h2>${G.victoire ? 'Incident maîtrisé !' : 'Système compromis'}</h2><p>${esc(G.raison)}</p>
      <p>${G.resolues} menace(s) résolue(s) · tour ${G.tour}</p>
      <ul class="log" style="max-height:200px;margin:12px 0">${G.log.slice(-15).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <button class="btn green big" data-a="k-rejouer">Nouvelle partie</button></div>`;
  }
  const p = G.cur;
  const pctInt = 100 * G.integrite / G.integriteMax;
  const pctObj = 100 * G.resolues / c.objectif;
  const dangerSat = G.actives.length >= c.saturation - 1;
  const menacesHTML = G.actives.length
    ? G.actives.map(m => `<div class="card" style="margin-bottom:10px;padding:12px 14px;border-left:8px solid ${m.gravite >= 3 ? 'var(--red)' : m.gravite === 2 ? 'var(--orange)' : 'var(--yellow)'}">
        <div class="row"><div class="grow"><b>${esc(m.nom)}</b> <span class="tag ${m.gravite >= 3 ? 'red' : m.gravite === 2 ? 'yellow' : ''}">gravité ${m.gravite}</span>
          <div class="help">${esc(m.desc)}</div></div>
          ${G.actionsLeft[p] > 0 ? `<button class="btn blue small" data-a="k-contenir" data-id="${m.id}">Contenir</button>
          <button class="btn purple small" data-a="k-patcher" data-id="${m.id}">Patcher</button>` : ''}</div></div>`).join('')
    : '<p class="help">Aucune menace active pour l’instant.</p>';
  const role = G.roles[p];
  const roleOK = c.roleBonus && !G.roleUtilise[p];
  return `<div class="row" style="margin-bottom:10px"><b>Tour ${G.tour}</b><span class="tag">${G.resolues} / ${c.objectif} menaces résolues</span>
    <span class="tag ${dangerSat ? 'red' : ''}">${G.actives.length} / ${c.saturation} menaces actives</span></div>
  <div class="gamegrid"><div>
    <div class="card"><h3>🛡️ Intégrité du système</h3><div class="bar" style="height:22px"><i style="width:${pctInt}%;background:${pctInt < 35 ? 'var(--red)' : 'var(--green)'}"></i></div>
      <p class="help" style="margin-top:6px">${G.integrite} / ${G.integriteMax}</p>
      <div class="bar" style="margin-top:8px"><i style="width:${Math.min(100, pctObj)}%;background:var(--blue)"></i></div><p class="help">Progression : ${G.resolues} / ${c.objectif}</p></div>
    <div class="card"><h3>🚨 Menaces actives</h3>${menacesHTML}</div>
  </div>
  <aside>
    <div class="card"><h3>Au tour de ${esc(G.nom[p])}</h3>
      <p><span class="tag">${esc(G.roles[p].nom)}</span> <span class="help">${esc(G.roles[p].pouvoir)}</span></p>
      <p>Actions restantes : <b>${G.actionsLeft[p]}</b></p>
      <div class="choices" style="justify-content:flex-start">
        <button class="btn ghost small" data-a="k-restaurer" ${G.actionsLeft[p] > 0 && G.integrite < G.integriteMax ? '' : 'disabled'}>Restaurer +1 intégrité</button>
        ${roleOK ? `<button class="btn yellow small" data-a="k-role">Pouvoir du rôle (une fois)</button>` : ''}
        <button class="btn purple small" data-a="k-passer" ${G.actionsLeft[p] > 0 ? '' : 'disabled'}>Passer mes actions</button>
      </div>
      <p class="help">Tous les joueurs jouent avant l’arrivée des nouvelles menaces.</p></div>
    <div class="card"><h3>Équipe</h3>${G.nom.map((n, q) => `<div class="pl ${q === p ? 'cur' : ''}"><span class="av" style="background:${col(q)}">${esc(init(n))}</span><span class="grow">${esc(n)}<br><span class="help">${esc(G.roles[q].nom)}</span></span><span class="tag">${G.actionsLeft[q]} act.</span></div>`).join('')}</div>
    <div class="card"><h3>Journal</h3><ul class="log">${G.log.slice(-18).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>
  </aside></div>`;
}

/* ---------- Moteur ---------- */
const CRI = {
  id: 'crise',
  nom: 'Gestion de crise (coopératif)',
  icone: '🚨',
  famille: 'Coopératif',
  desc: 'Une équipe contient les incidents cyber à tour de rôle, avant que le système ne tombe.',
  sections: CRI_SECTIONS,
  contenu: CRI_CONTENU,
  fiche: CRI_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g, names) { return criNew(g, names, Math.random); },

  vue: criVue,

  act(a, el, g) {
    const G = g.etat, c = g.cfg, p = G.cur;
    if (G.fini) { if (a === 'k-rejouer') g.etat = this.start(g, G.nom); return; }
    const finDAction = () => {
      G.actionsLeft[p]--;
      if (G.actionsLeft[p] <= 0) { if (criPasserJoueur(G, c)) criFinTour(g, G, c, Math.random); }
    };
    const trouve = id => G.actives.findIndex(m => m.id === Number(id));
    switch (a) {
      case 'k-contenir': {
        const i = trouve(el.dataset.id); if (i < 0 || G.actionsLeft[p] <= 0) break;
        const m = G.actives[i]; m.gravite--;
        if (m.gravite <= 0) { G.actives.splice(i, 1); G.resolues++; G.log.push(G.nom[p] + ' contient « ' + m.nom + ' » : résolue.'); }
        else G.log.push(G.nom[p] + ' contient « ' + m.nom + ' » (gravité ' + m.gravite + ').');
        finDAction(); break;
      }
      case 'k-patcher': {
        const i = trouve(el.dataset.id); if (i < 0 || G.actionsLeft[p] <= 0) break;
        const m = G.actives[i];
        if (m.gravite <= 2) { G.actives.splice(i, 1); G.resolues++; G.log.push(G.nom[p] + ' patche « ' + m.nom + ' » : résolue.'); }
        else { m.gravite--; G.log.push(G.nom[p] + ' patche partiellement « ' + m.nom + ' ».'); }
        finDAction(); break;
      }
      case 'k-restaurer':
        if (G.actionsLeft[p] > 0 && G.integrite < G.integriteMax) { G.integrite++; G.log.push(G.nom[p] + ' restaure l’intégrité (+1).'); finDAction(); }
        break;
      case 'k-role': {
        if (!g.cfg.roleBonus || G.roleUtilise[p]) break;
        G.roleUtilise[p] = true;
        const r = G.roles[p].nom;
        if (/RSSI/i.test(r) || /Juriste/i.test(r)) {
          const m = G.actives.slice().sort((x, y) => y.gravite - x.gravite)[0];
          if (m) { m.gravite--; if (m.gravite <= 0) { G.actives = G.actives.filter(x => x !== m); G.resolues++; G.log.push(r + ' résout « ' + m.nom + ' ».'); } else G.log.push(r + ' réduit « ' + m.nom + ' ».'); }
        } else if (/Analyste/i.test(r)) { G.integrite = Math.min(G.integriteMax, G.integrite + 1); G.log.push(r + ' restaure +1 intégrité.'); }
        else if (/Administrateur/i.test(r)) {
          const m = G.actives.find(x => x.gravite >= 3);
          if (m) { G.actives = G.actives.filter(x => x !== m); G.resolues++; G.log.push(r + ' patche « ' + m.nom + ' » (gravité 3).'); }
        } else G.log.push(r + ' utilise son pouvoir.');
        finDAction(); break;
      }
      case 'k-passer':
        G.log.push(G.nom[p] + ' passe ses actions.');
        G.actionsLeft[p] = 0;
        if (criPasserJoueur(G, c)) criFinTour(g, G, c, Math.random);
        break;
    }
    if (!G.fini && G.actionsLeft.every(x => x === 0) && G.cur === 0) { /* déjà traité par criFinTour */ }
  },

  resume(g) {
    const c = g.cfg;
    return [
      ['Joueurs', String(c.nbJoueurs) + ' (coopératif)'],
      ['Intégrité', String(c.integrite)],
      ['Menaces à résoudre', String(c.objectif)],
      ['Nouvelles menaces par tour', String(c.menacesParTour)],
      ['Saturation', c.saturation + ' menaces actives'],
      ['Dégâts', { faible: 'faibles', moyen: 'moyens', fort: 'forts' }[c.degats]],
      ['Actions par joueur', String(c.actionsParJoueur)],
    ];
  },

  check(g) {
    const w = [], n = criMenaces(g).length;
    if (!n) w.push('Ajoutez des menaces dans l’onglet Contenu.');
    if (g.cfg.objectif > 15 && g.cfg.objectif > g.cfg.integrite * 3) w.push('L’objectif semble très difficile à atteindre.');
    return w;
  },
};

registerMoteur(CRI);
