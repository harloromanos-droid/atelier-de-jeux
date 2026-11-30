'use strict';
/* =====================================================================
   MOTEUR « ÉNIGMES » : type escape game.
   Une équipe résout des énigmes contre la montre. Indices et erreurs
   coûtent du temps. Réponses comparées sans accents ni majuscules.
   ===================================================================== */

const ENI_SECTIONS = [
{ titre: 'Partie', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 1, max: 8, def: 3, label: 'Nombre de joueurs (une équipe)' },
  { k: 'tempsTotal', t: 'num', min: 5, max: 120, step: 5, def: 30, label: 'Temps total (minutes)' },
  { k: 'nbEnigmes', t: 'num', min: 1, max: 30, def: 6, label: 'Nombre d’énigmes dans la partie', aide: 'Tirées au hasard dans la liste si elle est plus longue.' },
  { k: 'ordre', t: 'sel', def: 'libre', label: 'Ordre des énigmes', opts: [['libre', 'Dans un ordre aléatoire'], ['fixe', 'Dans l’ordre de la liste']] },
]},
{ titre: 'Erreurs et indices', icone: '⏱️', items: [
  { k: 'penaliteEchec', t: 'num', min: 0, max: 300, step: 15, def: 60, label: 'Secondes perdues par mauvaise réponse' },
  { k: 'tentativesMax', t: 'num', min: 1, max: 10, def: 3, label: 'Tentatives par énigme (ensuite on passe)' },
  { k: 'indices', t: 'bool', def: true, label: 'Indices disponibles' },
  { k: 'penaliteIndice', t: 'num', min: 0, max: 600, step: 30, def: 120, label: 'Secondes perdues par indice' },
]},
];

const ENI_CONTENU = [
  { k: 'enigmes', label: 'Énigmes', rows: 16,
    aide: 'Une énigme par ligne : énigme | réponse | indice. Plusieurs réponses acceptées : séparez-les par / (ex. : rgpd / r.g.p.d).',
    def: [
'Je suis au début de presque tous les mots de passe faibles, sur la rangée supérieure du clavier. Quel mot de 6 lettres ? | azerty | Il se tape à gauche du clavier, de haut en bas.',
'En anglais, on appelle « pêche » l’envoi de faux messages pour voler des identifiants. Quel mot ? | phishing / hameconnage | Il commence par ph.',
'Je suis le règlement européen qui protège les données personnelles. Mon sigle ? | rgpd / r.g.p.d | Règlement général sur la protection des données.',
'Je suis l’autorité française qui veille sur les données personnelles. Mon sigle en 5 lettres ? | cnil | Commission nationale de l’informatique et des libertés.',
'Je suis le tunnel chiffré qui protège votre connexion sur un Wi-Fi public. Mon sigle en 3 lettres ? | vpn | Virtual Private Network.',
'Je chiffre vos fichiers et réclame une rançon. Mon nom anglais ? | ransomware / rancongiciel | Logiciel de rançon, 10 lettres.',
'On corrige une faille en appliquant un correctif. En anglais, comment appelle-t-on ce correctif ? | patch / patche | Cinq lettres.',
'Avec un gestionnaire de mots de passe, il faut retenir un seul mot de passe. Comment s’appelle-t-il ? | maitre / master | Il ouvre le coffre-fort.',
'Règle de sauvegarde : 3 copies, 2 supports différents, 1 copie hors site. Quel est le chiffre le plus grand de la règle ? | 3 / trois | Le premier chiffre de la règle.',
'Je suis une méthode qui ajoute un second code à votre mot de passe. Mon sigle en 2 lettres ? | 2fa / mfa | Deux facteurs ou multi-facteurs.',
    ].join('\n') },
];

const ENI_FICHE = {
  description: 'Une équipe est enfermée dans une salle serveur et doit résoudre les énigmes avant la fin du temps. Chaque erreur et chaque indice coûte du temps.',
  materiel: 'Les énigmes (dans l’atelier), un écran partagé, un minuteur affiché à l’écran.',
  deroulement: '1. Lire l’énigme à voix haute. 2. L’équipe discute, saisit une réponse. 3. Bonne réponse : énigme suivante. 4. Mauvaise : temps perdu. 5. Plus de temps : défaite.',
  actions: 'Saisir une réponse, demander un indice (au prix du temps), passer une énigme après trop d’échecs.',
  objectif: 'Résoudre toutes les énigmes avant la fin du temps.',
  variantes: 'Temps total, pénalités, nombre d’énigmes tirées au sort, indices désactivés.',
};

/* ---------- Données ---------- */
function eniListe(g) {
  return lines(g.contenu.enigmes).map(l => {
    const [q, r, h] = parts(l, 3);
    return { q: q || '…', r: r || '', h: h || '' };
  });
}

function eniNorm(s) { return norm(s).replace(/ /g, ''); }
function eniBonne(saisie, reponse) {
  const s = eniNorm(saisie);
  if (!s) return false;
  return reponse.split('/').some(x => eniNorm(x) === s);
}

/* ---------- Logique ---------- */
function eniNew(g, R) {
  const c = g.cfg;
  let liste = eniListe(g);
  if (!liste.length) throw new Error('la liste d’énigmes est vide');
  if (c.ordre === 'libre') liste = shuffle(liste, R);
  liste = liste.slice(0, Math.max(1, Math.min(c.nbEnigmes, liste.length)));
  return {
    enigmes: liste, idx: 0, restant: c.tempsTotal * 60,
    tentatives: 0, indiceVu: false, saisie: '', resolues: 0, rates: 0,
    fini: false, trouve: false, log: ['Le temps part : ' + c.tempsTotal + ' minutes.'],
  };
}

function eniPasser(G, c, raison) {
  G.rates++;
  G.log.push('Énigme ' + (G.idx + 1) + ' abandonnée' + (raison ? ' (' + raison + ')' : '') + '.');
  G.idx++; G.tentatives = 0; G.indiceVu = false; G.saisie = '';
  eniVerifFin(G);
}

function eniVerifFin(G) {
  if (G.idx >= G.enigmes.length) { G.fini = true; G.trouve = G.resolues === G.enigmes.length; G.log.push(G.trouve ? 'Toutes les énigmes sont résolues !' : 'Fin : certaines énigmes ne sont pas résolues.'); }
}

/* ---------- Vue ---------- */
function eniVue(g) {
  const G = g.etat, c = g.cfg;
  if (G.fini) {
    return `<div class="card center pop"><div class="emo bounce">${G.trouve ? '🏆' : '⏰'}</div>
      <h2>${G.trouve ? 'Salle déverrouillée !' : (G.restant <= 0 ? 'Le temps est écoulé' : 'Partie terminée')}</h2>
      <p>${G.resolues} / ${G.enigmes.length} énigmes résolues. Temps restant : <b>${fmt(G.restant)}</b></p>
      <ul class="log" style="max-height:200px;margin:12px 0">${G.log.slice(-15).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <button class="btn green big" data-a="i-rejouer">Nouvelle partie</button></div>`;
  }
  const e = G.enigmes[G.idx];
  const pct = 100 * G.restant / (c.tempsTotal * 60);
  return `<div class="card center"><div id="tempsEn" style="font-size:52px;font-weight:900;color:${G.restant < 120 ? 'var(--red)' : 'var(--blue)'}">${fmt(G.restant)}</div>
      <div class="bar" style="max-width:520px;margin:6px auto 0"><i style="width:${Math.max(0, pct)}%"></i></div>
      <p class="help" style="margin-top:8px">Énigme ${G.idx + 1} / ${G.enigmes.length} · tentatives : ${G.tentatives} / ${c.tentativesMax}</p></div>
    <div class="card center pop"><h2 style="font-size:23px">🧩 ${esc(e.q)}</h2>
      ${G.indiceVu ? `<div class="info" style="max-width:560px;margin:12px auto"><b>💡 Indice</b><p>${esc(e.h)}</p></div>` : ''}
      <div style="margin:16px 0"><input type="text" data-field="saisie" value="${esc(G.saisie)}" placeholder="Votre réponse" style="font-size:18px;padding:10px 14px;width:min(420px,90vw);text-align:center"></div>
      <div class="choices">
        <button class="btn green big" data-a="i-valider">Valider</button>
        ${c.indices && !G.indiceVu && e.h ? `<button class="btn yellow" data-a="i-indice">Indice (−${Math.round(c.penaliteIndice / 60 * 10) / 10} min)</button>` : ''}
        <button class="btn ghost" data-a="i-passer">Passer cette énigme</button>
      </div></div>
    <div class="card"><h3>Journal</h3><ul class="log">${G.log.slice(-8).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
}

/* ---------- Moteur ---------- */
const ENI = {
  id: 'enigmes',
  nom: 'Énigmes (escape game)',
  icone: '🧩',
  famille: 'Coopératif',
  desc: 'Une équipe résout des énigmes contre la montre. Indices et erreurs coûtent du temps.',
  sections: ENI_SECTIONS,
  contenu: ENI_CONTENU,
  fiche: ENI_FICHE,

  nbJoueurs: cfg => cfg.nbJoueurs,

  start(g) { return eniNew(g, Math.random); },

  vue: eniVue,

  after(g) {
    const G = g.etat; if (!G || G.fini) return;
    stopTick();
    TICK = setInterval(() => {
      if (G.fini) return stopTick();
      G.restant--;
      if (G.restant <= 0) {
        G.restant = 0; G.fini = true; G.trouve = false; G.log.push('Le temps est écoulé.');
        stopTick();
        if (typeof render === 'function') render();
        return;
      }
      const el = $('#tempsEn'); if (el) el.textContent = fmt(G.restant);
    }, 1000);
  },

  field(k, el, g) { if (k === 'saisie') g.etat.saisie = el.value; },

  act(a, el, g) {
    const G = g.etat, c = g.cfg;
    if (G.fini && a !== 'i-rejouer') return;
    switch (a) {
      case 'i-valider': {
        const e = G.enigmes[G.idx];
        if (eniBonne(G.saisie, e.r)) {
          G.resolues++; G.log.push('Bonne réponse à l’énigme ' + (G.idx + 1) + ' !');
          G.idx++; G.tentatives = 0; G.indiceVu = false; G.saisie = '';
          eniVerifFin(G);
        } else {
          G.tentatives++; G.restant = Math.max(0, G.restant - c.penaliteEchec);
          G.log.push('Mauvaise réponse : −' + c.penaliteEchec + ' s.');
          if (G.restant <= 0) { G.fini = true; G.trouve = false; stopTick(); }
          else if (G.tentatives >= c.tentativesMax) eniPasser(G, c, 'trop de tentatives');
        }
        break;
      }
      case 'i-indice':
        if (!G.indiceVu) { G.indiceVu = true; G.restant = Math.max(0, G.restant - c.penaliteIndice); G.log.push('Indice demandé : −' + c.penaliteIndice + ' s.'); if (G.restant <= 0) { G.fini = true; G.trouve = false; stopTick(); } }
        break;
      case 'i-passer': eniPasser(G, c, 'passée'); break;
      case 'i-rejouer': stopTick(); g.etat = this.start(g); break;
    }
  },

  resume(g) {
    const c = g.cfg;
    return [
      ['Joueurs', String(c.nbJoueurs) + ' (équipe)'],
      ['Temps total', c.tempsTotal + ' min'],
      ['Énigmes', c.nbEnigmes + ' tirées sur ' + eniListe(g).length],
      ['Erreur', '−' + c.penaliteEchec + ' s'],
      ['Indices', c.indices ? '−' + c.penaliteIndice + ' s chacun' : 'aucun'],
      ['Tentatives par énigme', String(c.tentativesMax)],
    ];
  },

  check(g) {
    const w = [];
    if (eniListe(g).length < g.cfg.nbEnigmes) w.push('Moins d’énigmes dans la liste que le nombre demandé.');
    if (g.cfg.tempsTotal * 60 < g.cfg.nbEnigmes * 20) w.push('Le temps semble trop court pour le nombre d’énigmes.');
    return w;
  },
};

registerMoteur(ENI);
