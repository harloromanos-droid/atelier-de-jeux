'use strict';
/* =====================================================================
   PRÉRÉGLAGES : jeux prêts à l’emploi. Chaque préréglage = un moteur
   + des valeurs de règles (cfg) + du contenu (contenu). Tout est
   modifiable ensuite dans l’éditeur de règles.
   ===================================================================== */

/* Réglages « bonnes / mauvaises pratiques » partagés par les jeux Imposteur Cyber */
const CYBER_JUMELLE = {
  imposteurRecoit: 'jumelle', majoriteRecoit: 'aleatoire',
  verdictVisible: false, verdictMode: 'individuel', verdictPourGagner: false, revelerPratiques: true,
  campVisibleSoi: false, imposteurSeSait: true,
  // Règles décidées par le groupe (fiche du jeu)
  nbJoueurs: 6,                                  // 6 à 11 personnes autour de la table
  mjTournant: true,                              // MJ tournant, il ne joue pas la manche
  repartition: 'seuil', seuilDeux: 8,            // 1 imposteur jusqu’à 7 joueurs dans la manche, 2 au-delà
  format: 'court',                               // un mot, une notion ou une idée courte
  tempsIndice: 60, tempsDiscussion: 120,         // sablier d’une minute, débat de 2 minutes
  votePasser: false,                             // chacun pointe un suspect
  votesSelonImposteurs: true,                    // avec 2 imposteurs, 2 votes par joueur
  egalite: 'revote',                             // égalité : second vote ; encore égal = pas repéré
  elimination: false,                            // pas d’élimination, on joue aux points
  ptsBluff: 3, ptsVoteJuste: 1, ptsVoteVerdict: 2,
};

const PRESETS = [
/* ---------- Déduction ---------- */
{ id: 'imposteur-cyber', moteur: 'deduction', icone: '🕵️', nom: 'Imposteur Cyber',
  desc: 'Bonnes et mauvaises pratiques de cybersécurité : la majorité et l’imposteur ont deux pratiques proches sur le même sujet, l’une bonne, l’autre mauvaise. Trouvez l’imposteur… et jugez sa pratique.',
  cfg: CYBER_JUMELLE,
  fiche: {
    description: 'Jeu de cartes de déduction (style « Qui est l’imposteur ? »), sans écran, animé par un maître du jeu qui change à chaque manche. À chaque manche, un sujet de cybersécurité est tiré (mots de passe, Wi-Fi public, sauvegardes…). La majorité reçoit une pratique, l’imposteur reçoit la pratique jumelle : même sujet, mais l’une est bonne et l’autre mauvaise. Rien sur la carte ne dit laquelle est la bonne : il faut trouver l’imposteur ET juger sa pratique. Les pratiques viennent du MOOC SecNumacadémie de l’ANSSI (SAÉ 1.01). De 6 à 11 personnes : à chaque manche, 5 à 10 joueurs + le maître du jeu.',
    materiel: '• 60 cartes pratiques : 30 sujets × 2 (une bonne et une mauvaise pratique). Recto : icône, pratique, sujet. Le verdict n’est PAS écrit sur la carte.\n• Le livret du maître du jeu : pour chaque sujet, quelle pratique est bonne, laquelle est mauvaise, l’explication et l’unité du MOOC.\n• 8 cartes contexte (en entreprise, télétravail, lieu public…).\n• Les cartes rôle : 8 « Majorité » et 2 « Imposteur ».\n• Pour chaque joueur : 2 cartes verdict, « ✅ Bonne pratique » et « ❌ Mauvaise pratique ».\n• Un sablier d’une minute et des jetons de points.\nPas d’écran ni d’ordinateur : chaque carte pratique existe en un seul exemplaire, le maître du jeu la montre en secret.',
    deroulement: 'Avant la partie : le groupe choisit le nombre de manches. Le dernier à avoir changé son mot de passe est le premier maître du jeu (MJ).\nChaque manche :\n1. Le MJ ne joue pas cette manche. Il pioche une carte contexte et la lit à voix haute.\n2. Il distribue face cachée une carte rôle à chaque joueur (1 imposteur jusqu’à 7 joueurs, 2 au-delà).\n3. Il choisit un sujet, prend ses deux cartes pratiques et tire à pile ou face celle qui ira à la majorité. Les joueurs passent un par un derrière lui et lui montrent leur carte rôle : il leur montre en secret la carte pratique qui correspond (la même pour toute la majorité, la jumelle pour l’imposteur).\n4. Indices : le joueur à gauche du MJ commence, puis on tourne dans le sens des aiguilles d’une montre. Chacun donne un mot, une notion ou une idée courte, pas une phrase argumentée (sablier d’une minute).\n5. Débat de 2 minutes : qui n’a pas la même pratique ? Et laquelle des deux est la bonne ?\n6. Vote : au signal, chacun pointe du doigt son suspect (2 suspects s’il y a 2 imposteurs), puis pose face cachée une carte verdict (selon lui, la pratique de l’imposteur est-elle bonne ou mauvaise ?). En cas d’égalité, on refait un vote entre les ex æquo ; si c’est encore égal, l’imposteur n’est pas repéré.\n7. Révélation : chacun retourne sa carte rôle et sa carte verdict, le MJ montre les deux pratiques et lit l’explication du livret. On compte les points.\n8. Pas d’élimination : tout le monde rejoue. Le joueur à gauche du MJ devient le MJ de la manche suivante.',
    actions: 'À tout moment : regarder sa carte rôle, donner son indice quand vient son tour, débattre, voter au signal du MJ (doigt + carte verdict). Interdit : montrer sa carte ou lire sa pratique mot pour mot.',
    objectif: 'Marquer le plus de points. À chaque manche, l’imposteur est repéré s’il reçoit le plus de votes (avec 2 imposteurs, chacun vote pour 2 suspects et les 2 joueurs les plus votés sont désignés).\n• Imposteur non repéré : l’imposteur gagne 3 points.\n• Imposteur repéré : l’imposteur gagne 0 point. Chaque joueur qui a voté pour lui gagne 1 point, ou 2 points s’il a aussi donné le bon verdict (bonne ou mauvaise pratique) ; avec 2 imposteurs, on compte les points pour chaque imposteur trouvé. Les joueurs qui n’ont pas voté pour lui gagnent 0 point.\nFin de partie : après le nombre de manches choisi par le groupe, le vainqueur est celui qui a le plus de points. En cas d’égalité, les ex æquo sont tous vainqueurs.',
    variantes: 'Mode pro (pratiques côté administrateur : stockage des mots de passe, droits d’accès, sauvegardes de l’entreprise…) · Mode rapide (une seule manche par thème, pour jouer en 10 minutes) · Carte « Antivirus » (une fois par partie, un joueur peut demander au MJ de voir en secret le rôle d’un autre joueur).',
  } },
{ id: 'imposteur-express', moteur: 'deduction', icone: '⚡', nom: 'Imposteur Cyber express',
  desc: 'Même jeu, en trois tours et sans longs temps de parole.', cfg: Object.assign({}, CYBER_JUMELLE, { nbTours: 3, passages: 1, tempsIndice: 15, tempsDiscussion: 60 }) },
{ id: 'chasse-bienveillant', moteur: 'deduction', icone: '🎯', nom: 'Chasse au bienveillant',
  desc: 'La majorité a la mauvaise pratique : le groupe cherche la personne qui a la bonne.', cfg: { repartition: 'majorite', campMajoritaire: 'malveillant', imposteurRecoit: 'jumelle', majoriteRecoit: 'mauvaise' } },
{ id: 'imposteur-strategique', moteur: 'deduction', icone: '♟️', nom: 'Imposteur stratégique',
  desc: 'Deux passages d’indices, devinette finale, pas de chrono : un jeu de réflexion.', cfg: { passages: 2, devinette: true, imposteurRecoit: 'rien', egalite: 'personne', ptsDevine: 4, tempsIndice: 0, tempsDiscussion: 0 } },
{ id: 'loup-garou-village', moteur: 'deduction', icone: '🐺', nom: 'Loup-garou du village',
  desc: 'Le village, la nuit et les loups : les cartes sont des rôles médiévaux.',
  cfg: { nbJoueurs: 7, nbTours: 4, labelBienv: 'Villageois', labelMalv: 'Loup-garou', imposteurRecoit: 'different', cartesInfo: 'majoritaire' },
  contenu: {
    roles: [
'🌾 | Villageois | Village | Le paysan qui veut survivre à la nuit. Il ne sait rien d’autre que ce qu’il voit.',
'🔮 | Voyante | Village | Elle voit l’identité d’un joueur chaque nuit. Elle doit rester discrète.',
'🧪 | Sorcière | Village | Elle possède une potion de soin et une potion de mort.',
'🏹 | Chasseur | Village | S’il meurt, il emporte un joueur avec lui.',
'🧑‍⚖️ | Juge | Village | Il tranche les égalités lors du vote.',
'🍄 | Champignon | Forêt | Il pousse là où les loups rôdent.',
'🌕 | Pleine lune | Forêt | Elle annonce les nuits où les loups sont les plus forts.',
'🪓 | Bûcheron | Village | Il connaît les chemins de la forêt et de la rivière.',
    ].join('\n'),
    contextes: [
'🏘️ | Le village | Une place au centre, des maisons de pierre.',
'🌲 | La forêt | Un chemin sombre, des bruits partout.',
'🔥 | Le feu de camp | Tout le monde se réchauffe, les langues se délient.',
'🌙 | La nuit | Les portes sont closes, les loups rôdent.',
    ].join('\n') } },

/* ---------- Cartes (Uno-like) ---------- */
{ id: 'uno-classique', moteur: 'cartes', icone: '🃏', nom: 'Uno classique',
  desc: 'Quatre couleurs, cartes action, jokers et UNO. Premier à 500 points.', cfg: {} },
{ id: 'uno-rapide', moteur: 'cartes', icone: '⚡', nom: 'Uno rapide',
  desc: 'Mains de cinq cartes, chiffres jusqu’à 5, partie courte à 200 points.', cfg: { mainDepart: 5, scoreCible: 200, valeursMax: 5, copiesJoker: 2, copiesPlus4: 2 } },
{ id: 'uno-cyber', moteur: 'cartes', icone: '🛡️', nom: 'Uno cyber',
  desc: 'Les couleurs deviennent des niveaux d’alerte et de protection.',
  cfg: {}, contenu: { couleurs: 'Alerte | #ff4b4b\nSécurité | #1cb0f6\nSauvegarde | #58cc02\nMise à jour | #ffc800' } },
{ id: 'uno-sans-action', moteur: 'cartes', icone: '🔢', nom: 'Uno sans cartes action',
  desc: 'Seulement des chiffres et des jokers : plus de stratégie, moins d’effets.', cfg: { cartesAction: false, plus4: false, copiesJoker: 2 } },
{ id: 'uno-empilement', moteur: 'cartes', icone: '📚', nom: 'Uno empilement',
  desc: 'On peut empiler les +2 et +4 : la pioche peut vite exploser.', cfg: { empilement: true, copiesAction: 3, scoreCible: 300 } },
{ id: 'uno-chaos', moteur: 'cartes', icone: '🌪️', nom: 'Uno chaos',
  desc: 'Six joueurs, beaucoup de jokers, pénalités UNO lourdes.', cfg: { nbJoueurs: 6, copiesJoker: 8, copiesPlus4: 8, penaliteUno: 4, piocheJouable: true, valeursMax: 9 } },

/* ---------- Plateau (Monopoly-like) ---------- */
{ id: 'cybopoly', moteur: 'plateau', icone: '🏠', nom: 'Cybopoly',
  desc: 'Monopoly à la sauce cyber : quartiers, gares, cartes chance et caisse de sécurité.', cfg: {} },
{ id: 'plateau-express', moteur: 'plateau', icone: '⚡', nom: 'Plateau express',
  desc: 'Un seul dé, argent de départ réduit, partie limitée à 20 tours.', cfg: { nbDes: 1, argentDepart: 1000, victoireTours: 20 } },
{ id: 'cagnotte-parc', moteur: 'plateau', icone: '🌳', nom: 'Cagnotte du Parc',
  desc: 'Les taxes alimentent une cagnotte : le joueur qui tombe sur le Parc la rafle.', cfg: { cagnotte: true, salairePassage: 300, prisonTours: 1 } },
{ id: 'plateau-sans-maison', moteur: 'plateau', icone: '🏚️', nom: 'Sans constructions',
  desc: 'Pas de maisons ni d’enchères : achat direct, loyers seulement.', cfg: { maisons: false, encheres: false } },
{ id: 'richesse-30', moteur: 'plateau', icone: '💰', nom: 'Richesse en 30 tours',
  desc: 'Pas de faillite : à la fin des 30 tours, le plus riche gagne.', cfg: { victoireTours: 30, faillite: false } },

/* ---------- Questions (Trivial-like) ---------- */
{ id: 'quiz-cyber', moteur: 'questions', icone: '❓', nom: 'Quiz cyber',
  desc: 'Six catégories de cybersécurité, six pièces pour gagner.', cfg: {} },
{ id: 'quiz-points', moteur: 'questions', icone: '🎯', nom: 'Quiz cyber aux points',
  desc: 'Pas de pièces : dix points pour gagner, dé pour choisir la catégorie.', cfg: { mode: 'points', piecesVictoire: 10, tirage: 'des' } },
{ id: 'quiz-eclair', moteur: 'questions', icone: '⚡', nom: 'Quiz éclair',
  desc: 'Dix secondes par question, une seule chance par tour, quatre pièces.', cfg: { tempsQuestion: 10, rejouerSiJuste: false, piecesVictoire: 4 } },
{ id: 'quiz-culture', moteur: 'questions', icone: '🌍', nom: 'Quiz culture générale',
  desc: 'Même moteur, autre banque de questions : histoire, sciences, géographie.',
  cfg: { piecesVictoire: 3 },
  contenu: { questions: [
'Histoire | En quelle année a commencé la Révolution française ? | 1789',
'Histoire | Qui était le premier président de la Ve République ? | Charles de Gaulle',
'Histoire | Quel traité a créé l’Union européenne en 1992 ? | Traité de Maastricht',
'Sciences | Quelle est la formule chimique de l’eau ? | H2O',
'Sciences | Combien de planètes compte le système solaire ? | Huit',
'Sciences | Quel est l’organe qui pompe le sang ? | Le cœur',
'Géographie | Quelle est la capitale de l’Australie ? | Canberra',
'Géographie | Quel est le plus long fleuve de France ? | La Loire',
'Géographie | Combien de pays composent le Royaume-Uni ? | Quatre',
  ].join('\n') } },

/* ---------- Enquête (Mastermind / Cluedo-like) ---------- */
{ id: 'mastermind-cyber', moteur: 'enquete', icone: '🔎', nom: 'Enquête cyber',
  desc: 'Qui, par quel moyen, sur quelle cible, depuis quel lieu : déduire la combinaison.', cfg: {} },
{ id: 'enquete-solo', moteur: 'enquete', icone: '🧑‍💻', nom: 'Enquête solo',
  desc: 'Un seul enquêteur, dix essais, retour par nombre.', cfg: { nbJoueurs: 1, essaisMax: 10, retour: 'nombre' } },
{ id: 'enquete-difficile', moteur: 'enquete', icone: '💀', nom: 'Enquête difficile',
  desc: 'Six essais seulement, retour par nombre, une minute par proposition.', cfg: { retour: 'nombre', essaisMax: 6, tempsTour: 60 } },

/* ---------- Qui est-ce ? (Guess Who-like) ---------- */
{ id: 'qui-cyber', moteur: 'qui', icone: '🖼️', nom: 'Qui est-ce cyber',
  desc: 'Douze profils et leurs habitudes numériques : qui réutilise ses mots de passe ?', cfg: {} },
{ id: 'qui-express', moteur: 'qui', icone: '⚡', nom: 'Qui est-ce express',
  desc: 'Huit questions par manche, deux points pour gagner, une minute par tour.', cfg: { questionsMax: 8, victoire: 2, tempsTour: 60 } },

/* ---------- Énigmes (escape game) ---------- */
{ id: 'escape-serveur', moteur: 'enigmes', icone: '🧩', nom: 'Escape : salle serveur',
  desc: 'Une équipe enfermée dans une salle serveur, trente minutes pour sortir.', cfg: {} },
{ id: 'escape-express', moteur: 'enigmes', icone: '⏱️', nom: 'Escape express',
  desc: 'Douze minutes, quatre énigmes, erreurs peu pénalisantes.', cfg: { tempsTotal: 12, nbEnigmes: 4, penaliteEchec: 30 } },

/* ---------- Dés ---------- */
{ id: 'cochon', moteur: 'des', icone: '🐷', nom: 'Le Cochon',
  desc: 'Un dé, cent points, et un 1 qui fait tout perdre.', cfg: { nbDes: 1, objectif: 100, unUn: true } },
{ id: 'cochon-deux-des', moteur: 'des', icone: '🎲', nom: 'Cochon à deux dés',
  desc: 'Deux dés : deux 1 remettent le total à zéro.', cfg: { nbDes: 2, deuxUns: true, objectif: 150 } },
{ id: 'cochon-tours', moteur: 'des', icone: '⏳', nom: 'Cochon en dix tours',
  desc: 'Dix tours maximum, un bonus pour chaque 6, seuil minimum pour garder.', cfg: { toursMax: 10, bonusSix: 5, banqueMin: 10 } },

/* ---------- Course (Mille Bornes-like) ---------- */
{ id: 'mille-bornes-cyber', moteur: 'course', icone: '🏁', nom: 'Mille bornes cyber',
  desc: 'Parcourir mille kilomètres exacts en évitant les pannes et les attaques.', cfg: {} },
{ id: 'course-rapide', moteur: 'course', icone: '🚀', nom: 'Course rapide',
  desc: 'Cinq cents kilomètres par manche, mille points pour gagner.', cfg: { cible: 500, scoreFin: 1000 } },

/* ---------- Crise (coopératif) ---------- */
{ id: 'crise-cyber', moteur: 'crise', icone: '🚨', nom: 'Crise cyber',
  desc: 'Une équipe contient les incidents avant que le système ne tombe.', cfg: {} },
{ id: 'crise-nuit', moteur: 'crise', icone: '🌃', nom: 'Crise en pleine nuit',
  desc: 'Intégrité faible, menaces lourdes : très difficile, pour expert.',
  cfg: { integrite: 5, menacesParTour: 2, degats: 'fort', saturation: 5, objectif: 10 } },

/* ---------- Party ---------- */
{ id: 'devine-cyber', moteur: 'party', icone: '⏱️', nom: 'Devine le mot cyber',
  desc: 'Deux équipes, soixante secondes, des mots interdits à éviter.', cfg: {} },
{ id: 'devine-trois-equipes', moteur: 'party', icone: '👥', nom: 'Devine le mot à trois équipes',
  desc: 'Six joueurs répartis en trois équipes, vingt points pour gagner.', cfg: { nbJoueurs: 6, equipes: 3, victoirePoints: 20, tempsTour: 45 } },
];
