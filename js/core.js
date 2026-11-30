'use strict';
/* =====================================================================
   NOYAU COMMUN : utilitaires, registre des moteurs, bibliothèque,
   éditeur de règles générique, lancement des parties.
   Chaque type de jeu est un « moteur » (fichier js/moteur-*.js) qui
   déclare ses règles (sections), son contenu (listes éditables) et
   sa logique de partie. Un « jeu » = un moteur + des valeurs de règles
   + du contenu + une fiche.
   ===================================================================== */

/* ---------- Utilitaires ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = s => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.max(0, s) % 60).padStart(2, '0');
const COLORS = ['#58cc02', '#1cb0f6', '#ff9600', '#a560e8', '#ff6fb5', '#ffc800', '#ff4b4b', '#00b8a9'];
const col = id => COLORS[Math.abs(id | 0) % COLORS.length];
const init = n => ((String(n || '?').trim().charAt(0)) || '?').toUpperCase();
const rnd = (R, n) => Math.floor(R() * n);
const pick = (R, a) => a[rnd(R, a.length)];
const shuffle = (a, R = Math.random) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const k = rnd(R, i + 1); [x[i], x[k]] = [x[k], x[i]]; } return x; };
const lines = t => String(t || '').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
const parts = (l, n) => { const p = String(l).split('|').map(s => s.trim()); while (p.length < n) p.push(''); return p; };
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const uid = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const LS = {
  get(k, d) { try { const v = localStorage.getItem('jeux.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('jeux.' + k, JSON.stringify(v)); } catch (e) {} }
};
const FICHE_KEYS = [
  ['description', 'Description rapide', 'area'],
  ['materiel', 'Matériel nécessaire', 'area'],
  ['deroulement', 'Déroulement du jeu', 'area'],
  ['actions', 'Ce que chaque joueur peut faire à tout moment', 'area'],
  ['objectif', 'Objectif du jeu', 'area'],
  ['variantes', 'Variantes possibles', 'area'],
];

/* ---------- Registre des moteurs ---------- */
const MOTEURS = {}, MOTEUR_LIST = [];
function registerMoteur(m) { MOTEURS[m.id] = m; MOTEUR_LIST.push(m); }
function defaultsOf(m) { const d = {}; (m.sections || []).forEach(s => s.items.forEach(i => { d[i.k] = i.def; })); return d; }
function itemOf(m, k) { for (const s of (m.sections || [])) { const i = s.items.find(x => x.k === k); if (i) return i; } return null; }

/* Crée un jeu : depuis un moteur vide, ou depuis un préréglage */
function makeGame(mid, p) {
  const m = MOTEURS[mid];
  const cfg = Object.assign(defaultsOf(m), (p && p.cfg) || {});
  const contenu = {};
  (m.contenu || []).forEach(c => { contenu[c.k] = c.def; });
  if (p && p.contenu) Object.assign(contenu, p.contenu);
  const fiche = Object.assign({ description: m.desc || '', materiel: '', deroulement: '', actions: '', objectif: '', variantes: '' }, m.fiche || {}, (p && p.fiche) || {});
  return {
    id: uid(), nom: (p && p.nom) || m.nom, moteur: mid, icone: (p && p.icone) || m.icone,
    desc: (p && p.desc) || m.desc, cfg, contenu, fiche, etat: null, cree: Date.now()
  };
}

/* Variante aléatoire : tire au sort chaque réglage dans sa plage */
function variante(g) {
  const m = MOTEURS[g.moteur];
  const c = JSON.parse(JSON.stringify(g));
  c.id = uid(); c.etat = null; c.simRes = null;
  const R = Math.random;
  const base = JSON.parse(JSON.stringify(g.cfg));
  // on retente jusqu’à obtenir une combinaison valide pour ce type de jeu
  for (let essai = 0; essai < 30; essai++) {
    c.cfg = JSON.parse(JSON.stringify(base));
    (m.sections || []).forEach(s => s.items.forEach(it => {
      if (m.figes && m.figes.includes(it.k)) return;
      if (it.t === 'num') { const st = it.step || 1; const n = Math.floor((it.min + R() * (it.max - it.min)) / st) * st; c.cfg[it.k] = clamp(n, it.min, it.max); }
      else if (it.t === 'bool') c.cfg[it.k] = R() < 0.5;
      else if (it.t === 'sel') c.cfg[it.k] = pick(R, it.opts)[0];
    }));
    if (!m.valide || m.valide(c)) break;
  }
  c.nom = g.nom.replace(/ · variante.*$/, '') + ' · variante ' + Math.floor(R() * 900 + 100);
  c.cree = Date.now();
  return c;
}

/* ---------- Bibliothèque ---------- */
let LIB = LS.get('lib', []);
const saveLib = () => LS.set('lib', LIB);
const gameById = id => LIB.find(g => g.id === id);

/* ---------- État de l'application ---------- */
const APP = { vue: 'biblio', gid: null, edit: 0, filtre: '', recherche: '', modal: null, focusId: null };
const cur = () => gameById(APP.gid);
const curM = () => { const g = cur(); return g ? MOTEURS[g.moteur] : null; };

/* ---------- Rendu : éléments communs ---------- */
function ruleHTML(it, cfg) {
  const v = cfg[it.k];
  let c;
  if (it.t === 'bool') c = `<input type="checkbox" class="sw" data-cfg="${it.k}" ${v ? 'checked' : ''}>`;
  else if (it.t === 'num') c = `<input type="number" data-cfg="${it.k}" value="${v}" min="${it.min}" max="${it.max}" step="${it.step || 1}">`;
  else if (it.t === 'sel') c = `<select data-cfg="${it.k}">${it.opts.map(([val, lab]) => `<option value="${esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(lab)}</option>`).join('')}</select>`;
  else c = `<input type="text" data-cfg="${it.k}" value="${esc(v)}" style="width:230px">`;
  return `<label class="rl"><span><b>${esc(it.label)}</b>${it.aide ? `<div class="help">${esc(it.aide)}</div>` : ''}</span>${c}</label>`;
}

function gameCardHTML(g) {
  const m = MOTEURS[g.moteur];
  return `<div class="gcard">
    <div class="row" style="align-items:flex-start">
      <div class="gic" style="background:${col(g.cree % 8)}">${esc(g.icone)}</div>
      <div class="grow"><h3 style="margin-bottom:4px">${esc(g.nom)}</h3><span class="tag">${esc(m.nom)}</span></div>
    </div>
    <p class="help" style="margin:0;min-height:38px">${esc(g.desc)}</p>
    <div class="row gacts">
      <button class="btn green small" data-a="jouer" data-id="${g.id}">▶ Jouer</button>
      <button class="btn blue small" data-a="editer" data-id="${g.id}">✎ Règles</button>
      <button class="btn ghost small" data-a="dupliquer" data-id="${g.id}">Copier</button>
      <button class="btn ghost small" data-a="variante" data-id="${g.id}">🎲 Variante</button>
      <button class="btn red small" data-a="supprimer" data-id="${g.id}">✕</button>
    </div></div>`;
}

/* ---------- Vues ---------- */
function biblioHTML() {
  const q = norm(APP.recherche), fam = APP.filtre;
  const list = LIB.filter(g => {
    const m = MOTEURS[g.moteur];
    return (!fam || m.famille === fam) && (!q || norm(g.nom + ' ' + m.nom + ' ' + g.desc).includes(q));
  });
  const familles = [...new Set(MOTEUR_LIST.map(m => m.famille))];
  return `
  <div class="row" style="margin-bottom:16px">
    <h1 style="margin:0">Mes jeux <small class="help">(${LIB.length})</small></h1>
    <div class="grow"></div>
    <input type="search" id="q" placeholder="Rechercher…" value="${esc(APP.recherche)}" data-ui="recherche" style="width:220px">
    <select data-ui="filtre"><option value="">Toutes les familles</option>${familles.map(f => `<option ${f === fam ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select>
    <button class="btn green" data-a="nouveau">+ Nouveau jeu</button>
    <button class="btn ghost small" data-a="exporter">Exporter</button>
    <label class="btn ghost small" style="cursor:pointer">Importer<input type="file" id="imp" accept="application/json" hidden></label>
  </div>
  <div class="cards">${list.map(gameCardHTML).join('') || '<p class="help">Aucun jeu ne correspond. Créez-en un avec « + Nouveau jeu ».</p>'}</div>`;
}

function editHTML() {
  const g = cur(); if (!g) return '<p>Jeu introuvable.</p>';
  const m = MOTEURS[g.moteur];
  const secs = m.sections || [];
  const tabs = secs.map((s, i) => ({ k: i, label: s.icone + ' ' + s.titre }))
    .concat([{ k: 'contenu', label: '📚 Contenu' }, { k: 'fiche', label: '📝 Fiche du jeu' }, { k: 'apercu', label: '👁 Aperçu & test' }]);
  let body = '';
  if (typeof APP.edit === 'number' && secs[APP.edit]) {
    const s = secs[APP.edit];
    body = `<div class="card"><h2>${s.icone} ${esc(s.titre)}</h2>${s.items.map(i => ruleHTML(i, g.cfg)).join('')}</div>`;
  } else if (APP.edit === 'contenu') body = contenuHTML(g, m);
  else if (APP.edit === 'fiche') body = ficheHTML(g);
  else body = apercuHTML(g, m);
  return `
  <div class="row" style="margin-bottom:14px">
    <button class="btn ghost small" data-a="biblio">← Mes jeux</button>
    <div class="grow"><h1 style="margin:0;font-size:24px">${esc(g.icone)} <input type="text" data-gfield="nom" value="${esc(g.nom)}" style="font-size:22px;font-weight:900;width:min(420px,60vw)"></h1>
    <span class="tag">${esc(m.nom)}</span></div>
    <button class="btn green small" data-a="jouer" data-id="${g.id}">▶ Jouer</button>
  </div>
  <div class="edlayout">
    <div class="navsec">${tabs.map(t => `<button class="btn small ${APP.edit === t.k ? 'on' : ''}" data-a="edit-tab" data-t="${t.k}">${esc(t.label)}</button>`).join('')}</div>
    <div>${body}</div>
  </div>`;
}

function contenuHTML(g, m) {
  if (!(m.contenu || []).length) return '<div class="card"><p class="help">Ce type de jeu n’a pas de contenu à éditer.</p></div>';
  return m.contenu.map(c => `<div class="card"><h2>${esc(c.label)}</h2>
    <p class="help">${esc(c.aide || '')}</p>
    <textarea data-content="${c.k}" rows="${c.rows || 10}">${esc(g.contenu[c.k])}</textarea></div>`).join('');
}

function ficheHTML(g) {
  const f = g.fiche || {};
  const filled = k => String(f[k] || '').trim().length > 0;
  const checks = [
    ['Description rapide', filled('description')], ['Matériel nécessaire', filled('materiel')],
    ['Déroulement du jeu', filled('deroulement')], ['Ce que chaque joueur peut faire à tout moment', filled('actions')],
    ['Objectif du jeu', filled('objectif')], ['Variantes possibles', filled('variantes')],
  ];
  return `<div class="grid2">
    <div class="card"><h2>📝 Fiche modèle</h2>
      <p class="help">Les champs demandés dans la fiche modèle de la SAÉ. Sauvegarde automatique.</p>
      ${FICHE_KEYS.map(([k, label]) => `<label style="display:block;margin:10px 0"><b>${esc(label)}</b>
        <textarea data-fiche="${k}" rows="3">${esc(f[k])}</textarea></label>`).join('')}
      <button class="btn orange small" data-a="fiche-export">Exporter la fiche (.txt)</button></div>
    <div class="card"><h2>✅ Liste à cocher</h2>
      <ul class="sum">${checks.map(([a, ok]) => `<li><span>${ok ? '✅' : '⬜'} ${esc(a)}</span><b class="${ok ? 'tag green' : 'tag red'}">${ok ? 'renseigné' : 'à faire'}</b></li>`).join('')}</ul>
      <p class="help" style="margin-top:12px">Les règles elles-mêmes sont dans les onglets de règles : elles sont reprises automatiquement dans l’aperçu.</p></div>
  </div>`;
}

function apercuHTML(g, m) {
  const res = m.resume ? m.resume(g) : [];
  const warns = m.check ? m.check(g) : [];
  let simHtml = '';
  if (m.simuler) {
    simHtml = `<div class="card"><h2>🧪 Test automatique</h2>
      <p class="help">${esc(m.simDesc || 'Joue la partie automatiquement pour vérifier les règles.')}</p>
      <button class="btn purple" data-a="simuler">Lancer le test</button>
      <div style="margin-top:12px">${g.simRes && m.simHTML ? m.simHTML(g.simRes) : ''}</div></div>`;
  }
  return `<div class="grid2">
    <div class="card"><h2>Résumé des règles</h2>
      ${warns.map(w => `<div class="warn">⚠️ ${esc(w)}</div>`).join('')}
      <ul class="sum">${res.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('') || '<li><span class="help">Aucun résumé pour ce type.</span></li>'}</ul>
    </div>
    <div>${simHtml}<div class="card"><h2>Lancer une partie</h2><p class="help">Les modifications de règles s’appliquent à la prochaine partie.</p>
      <button class="btn green big" data-a="jouer" data-id="${g.id}">▶ Jouer maintenant</button></div></div>
  </div>`;
}

function jouerHTML() {
  const g = cur(); if (!g) return '<p>Jeu introuvable.</p>';
  const m = MOTEURS[g.moteur];
  const head = `<div class="row" style="margin-bottom:14px">
    <button class="btn ghost small" data-a="biblio">← Mes jeux</button>
    <h2 style="margin:0" class="grow">${esc(g.icone)} ${esc(g.nom)} <span class="tag">${esc(m.nom)}</span></h2>
    <button class="btn ghost small" data-a="editer" data-id="${g.id}">Modifier les règles</button>
    ${g.etat ? '<button class="btn ghost small" data-a="reset-partie">Nouvelle partie</button>' : ''}</div>`;
  if (!g.etat) return head + setupHTML(g, m);
  return head + m.vue(g);
}

function setupHTML(g, m) {
  const n = m.nbJoueurs ? m.nbJoueurs(g.cfg) : (g.cfg.nbJoueurs || 2);
  const extra = m.setupHTML ? m.setupHTML(g) : '';
  return `<div class="grid2">
    <div class="card"><h2>Nouvelle partie</h2>
      <p class="help">${esc(g.desc)}</p>
      <div class="names">${Array.from({ length: n }, (_, i) => `<input data-name="${i}" value="Joueur ${i + 1}" maxlength="18" aria-label="Nom du joueur ${i + 1}">`).join('')}</div>
      ${extra}
      <button class="btn green big" data-a="lancer">▶ Lancer la partie</button></div>
    <div class="card"><h2>Règles actives</h2>
      <ul class="sum">${(m.resume ? m.resume(g) : []).map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('')}</ul>
      <div style="margin-top:12px"><button class="btn ghost small" data-a="editer" data-id="${g.id}">Modifier les règles</button></div></div>
  </div>`;
}

function nouveauHTML() {
  const fams = [...new Set(MOTEUR_LIST.map(m => m.famille))];
  return `<div class="overlay" data-a="modal-close-bg"><div class="modal pop">
    <div class="row" style="margin-bottom:8px"><h2 class="grow" style="margin:0">Nouveau jeu</h2><button class="btn ghost small" data-a="modal-close">Fermer</button></div>
    <p class="help">Choisissez un préréglage (déjà rempli, à modifier ensuite) ou un type de jeu vide.</p>
    ${fams.map(f => `<h3 style="margin-top:14px">${esc(f)}</h3>${MOTEUR_LIST.filter(m => m.famille === f).map(m => `
      <div class="card" style="padding:12px 14px;margin-bottom:10px">
        <div class="row"><b class="grow">${esc(m.icone)} ${esc(m.nom)}</b>
          <button class="btn ghost small" data-a="nouveau-moteur" data-m="${m.id}">Partir d’un type vide</button></div>
        <p class="help" style="margin:4px 0 8px">${esc(m.desc)}</p>
        <div class="row">${PRESETS.filter(p => p.moteur === m.id).map(p => `<button class="btn blue small" data-a="nouveau-preset" data-p="${p.id}" title="${esc(p.desc)}">${esc(p.icone)} ${esc(p.nom)}</button>`).join('')}</div>
      </div>`).join('')}`).join('')}
  </div></div>`;
}

/* ---------- Chronomètre partagé ---------- */
let TICK = null;
function stopTick() { if (TICK) { clearInterval(TICK); TICK = null; } }
function startChrono(sec, onEnd) {
  stopTick();
  if (!sec) return;
  let left = sec;
  const draw = () => {
    const el = $('#chrono'), bar = $('#chronobar');
    if (!el) return stopTick();
    el.textContent = fmt(Math.max(0, left));
    if (bar) bar.style.width = (100 * Math.max(0, left) / sec) + '%';
    if (left <= 0) { el.classList.add('fin'); el.textContent = 'Temps écoulé'; stopTick(); if (onEnd) onEnd(); }
  };
  draw();
  TICK = setInterval(() => { left--; draw(); }, 1000);
}
const chronoHTML = sec => sec ? `<div class="chrono"><div id="chrono">${fmt(sec)}</div><div class="bar"><i id="chronobar" style="width:100%"></i></div></div>` : '';

function render() {
  stopTick();
  let html;
  if (APP.vue === 'edit') html = editHTML();
  else if (APP.vue === 'jouer') html = jouerHTML();
  else html = biblioHTML();
  $('#app').innerHTML = '<div class="view">' + html + '</div>';
  let mh = '';
  if (APP.modal === 'nouveau') mh = nouveauHTML();
  else if (APP.vue === 'jouer') { const g = cur(), m = curM(); if (g && g.etat && m && m.modal) mh = m.modal(g) || ''; }
  if (mh) $('#app').insertAdjacentHTML('beforeend', mh);
  afterRender();
}

function afterRender() {
  if (APP.focusId) { const el = document.getElementById(APP.focusId); if (el) { el.focus(); const l = el.value.length; try { el.setSelectionRange(l, l); } catch (e) {} } APP.focusId = null; }
  const m = curM();
  if (APP.vue === 'jouer' && m && m.after) m.after(cur());
}

/* ---------- Navigation ---------- */
function openEdit(id) { APP.gid = id; APP.vue = 'edit'; APP.edit = 0; APP.modal = null; render(); }

/* ---------- Actions communes ---------- */
const ACT = {
  biblio: () => { APP.vue = 'biblio'; APP.modal = null; render(); },
  nouveau: () => { APP.modal = 'nouveau'; render(); },
  'modal-close': () => { APP.modal = null; render(); },
  'modal-close-bg': (el) => { /* fermeture seulement via le bouton */ },
  'nouveau-moteur': el => { const g = makeGame(el.dataset.m, null); LIB.unshift(g); saveLib(); openEdit(g.id); },
  'nouveau-preset': el => { const p = PRESETS.find(x => x.id === el.dataset.p); const g = makeGame(p.moteur, p); LIB.unshift(g); saveLib(); APP.gid = g.id; APP.vue = 'jouer'; APP.modal = null; render(); },
  jouer: el => { APP.gid = el.dataset.id; APP.vue = 'jouer'; render(); },
  editer: el => openEdit(el.dataset.id),
  dupliquer: el => { const g = gameById(el.dataset.id); const c = JSON.parse(JSON.stringify(g)); c.id = uid(); c.nom = g.nom + ' (copie)'; c.etat = null; LIB.unshift(c); saveLib(); render(); },
  variante: el => { const g = gameById(el.dataset.id); const c = variante(g); LIB.unshift(c); saveLib(); render(); },
  supprimer: el => { const g = gameById(el.dataset.id); if (!confirm('Supprimer « ' + g.nom + ' » ?')) return; LIB = LIB.filter(x => x.id !== g.id); saveLib(); render(); },
  exporter: () => download('bibliotheque-jeux.json', JSON.stringify(LIB, null, 2), 'application/json'),
  'edit-tab': el => { const t = el.dataset.t; APP.edit = (t === 'contenu' || t === 'fiche' || t === 'apercu') ? t : Number(t); render(); },
  'fiche-export': () => {
    const g = cur(); const m = MOTEURS[g.moteur];
    const out = ['FICHE MODÈLE DU JEU', '', 'NOM : ' + g.nom, 'TYPE DE JEU : ' + m.nom, ''];
    FICHE_KEYS.forEach(([k, label]) => out.push(label.toUpperCase() + ' :\n' + ((g.fiche || {})[k] || '—') + '\n'));
    out.push('RÈGLES PRINCIPALES (générées par l’atelier)');
    (m.resume ? m.resume(g) : []).forEach(([a, b]) => out.push('- ' + a + ' : ' + b));
    download('fiche-' + norm(g.nom).replace(/ /g, '-') + '.txt', out.join('\n'), 'text/plain;charset=utf-8');
  },
  simuler: () => {
    const g = cur(); const m = MOTEURS[g.moteur];
    if (m.simuler) { g.simRes = m.simuler(g); saveLib(); render(); }
  },
  lancer: () => {
    const g = cur(); const m = MOTEURS[g.moteur];
    const names = $$('[data-name]').map((el, i) => el.value.trim() || ('Joueur ' + (i + 1)));
    try { g.etat = m.start(g, names); }
    catch (err) { alert('Impossible de lancer la partie : ' + err.message); console.error(err); return; }
    render();
  },
  'reset-partie': () => { const g = cur(); g.etat = null; render(); },
  'modal-engine-close': () => { APP.modal = null; render(); },
};

function download(nom, texte, type) {
  const blob = new Blob([texte], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nom;
  document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- Événements ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  if (el.dataset.a === 'modal-close-bg' && e.target !== el) return;
  const a = el.dataset.a;
  if (ACT[a]) { ACT[a](el); return; }
  const g = cur(); const m = g && MOTEURS[g.moteur];
  if (m && m.act) { m.act(a, el, g); saveLib(); render(); }
});

function onField(e) {
  const t = e.target;
  if (t.id === 'imp') { if (e.type === 'change') importer(t.files[0]); return; }
  if (t.dataset.ui !== undefined) {
    if (t.dataset.ui === 'recherche') { APP.recherche = t.value; APP.focusId = 'q'; render(); }
    else if (t.dataset.ui === 'filtre') { APP.filtre = t.value; render(); }
    return;
  }
  const g = cur(); if (!g) return;
  const m = MOTEURS[g.moteur];
  if (t.dataset.gfield !== undefined) { g[t.dataset.gfield] = t.value; saveLib(); return; }
  if (t.dataset.cfg !== undefined) {
    const it = itemOf(m, t.dataset.cfg); if (!it) return;
    let v;
    if (it.t === 'bool') v = t.checked;
    else if (it.t === 'num') {
      v = Number(t.value); if (!Number.isFinite(v)) return;
      if (e.type === 'input' && (v < it.min || v > it.max)) return;
      v = clamp(v, it.min, it.max); if (e.type === 'change') t.value = v;
    } else v = t.value;
    g.cfg[it.k] = v; saveLib(); return;
  }
  if (t.dataset.content !== undefined) { g.contenu[t.dataset.content] = t.value; saveLib(); return; }
  if (t.dataset.fiche !== undefined) { g.fiche[t.dataset.fiche] = t.value; saveLib(); return; }
  if (t.dataset.field !== undefined && m.field) { m.field(t.dataset.field, t, g); saveLib(); }
}
document.addEventListener('input', onField);
document.addEventListener('change', onField);

function importer(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      const liste = Array.isArray(d) ? d : [d];
      liste.forEach(x => { if (x && MOTEURS[x.moteur]) { x.id = uid(); LIB.unshift(x); } });
      saveLib(); render();
    } catch (err) { alert('Fichier invalide.'); }
  };
  rd.readAsText(file);
}
