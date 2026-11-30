'use strict';
/* Démarrage : crée le jeu d’exemple au premier lancement, puis affiche la bibliothèque. */
(function boot() {
  if (!LIB.length) {
    LIB.push(makeGame('deduction', PRESETS.find(p => p.id === 'imposteur-cyber')));
    saveLib();
  }
  render();
})();
