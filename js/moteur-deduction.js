'use strict';
/* =====================================================================
   MOTEUR « DÉDUCTION » : Imposteur / Loup-garou.
   Chaque tour : carte contexte, cartes secrètes, indices à tour de rôle,
   discussion, vote d’élimination, éventuelle devinette, victoire.
   ===================================================================== */

const DED_SECTIONS = [
{ titre: 'Joueurs & tours', icone: '👥', items: [
  { k: 'nbJoueurs', t: 'num', min: 3, max: 12, def: 5, label: 'Nombre de joueurs', aide: 'Entre 3 et 12 joueurs autour de la table.' },
  { k: 'nbTours', t: 'num', min: 1, max: 30, def: 5, label: 'Nombre maximum de tours', aide: 'Un tour = distribution des cartes + indices + discussion + vote. Avec le maître du jeu tournant, le groupe le choisit au lancement de la partie.' },
  { k: 'mjTournant', t: 'bool', def: false, label: 'Maître du jeu tournant (il ne joue pas la manche)', aide: 'Le premier MJ et le nombre de manches sont choisis au lancement. Le joueur à gauche du MJ donne le premier indice, puis on tourne dans le sens horaire ; à la manche suivante, ce joueur devient le MJ.' },
  { k: 'premierJoueur', t: 'sel', def: 'aleatoire', label: 'Premier joueur à donner un indice', opts: [['aleatoire', 'Tiré au sort'], ['fixe', 'Le premier de la liste']] },
  { k: 'victoireTimeout', t: 'sel', def: 'imposteur', label: 'Vainqueur si le temps limite est atteint', opts: [['imposteur', 'Les imposteurs'], ['majorite', 'Le camp majoritaire'], ['personne', 'Personne (égalité)']] },
]},
{ titre: 'Répartition des camps', icone: '🎭', items: [
  { k: 'repartition', t: 'sel', def: 'majorite', label: 'Mode de répartition', aide: 'Fixe, aléatoire, ou majorité / minorité (la minorité est à démasquer).', opts: [['fixe', 'Nombre fixe'], ['aleatoire', 'Nombre aléatoire'], ['majorite', 'Majorité / minorité'], ['seuil', '1 imposteur, 2 à partir d’un seuil']] },
  { k: 'nbImposteurs', t: 'num', min: 1, max: 11, def: 1, label: 'Mode fixe : nombre d’imposteurs' },
  { k: 'aleatoireMin', t: 'num', min: 1, max: 10, def: 1, label: 'Mode aléatoire : minimum' },
  { k: 'aleatoireMax', t: 'num', min: 1, max: 10, def: 2, label: 'Mode aléatoire : maximum' },
  { k: 'seuilDeux', t: 'num', min: 3, max: 12, def: 8, label: 'Mode seuil : 2 imposteurs à partir de ce nombre de joueurs dans la manche' },
  { k: 'tailleMinorite', t: 'num', min: 1, max: 5, def: 1, label: 'Mode majorité : taille de la minorité' },
  { k: 'campMajoritaire', t: 'sel', def: 'aleatoire', label: 'Mode majorité : camp majoritaire', opts: [['aleatoire', 'Au hasard à chaque tour'], ['malveillant', 'Malveillant (chasse au bienveillant)'], ['bienveillant', 'Bienveillant (chasse au hacker)']] },
  { k: 'labelBienv', t: 'txt', def: 'Bienveillant', label: 'Nom du camp bienveillant' },
  { k: 'labelMalv', t: 'txt', def: 'Malveillant', label: 'Nom du camp malveillant' },
  { k: 'campVisibleSoi', t: 'bool', def: true, label: 'Le joueur voit son camp sur sa carte' },
  { k: 'revelerCamp', t: 'bool', def: true, label: 'Révéler le camp d’un joueur éliminé' },
  { k: 'imposteursSeConnaissent', t: 'bool', def: true, label: 'Les imposteurs se voient entre eux' },
  { k: 'imposteurSeSait', t: 'bool', def: true, label: 'Le joueur sait s’il est imposteur (même si son camp est caché)' },
]},
{ titre: 'Cartes', icone: '🃏', items: [
  { k: 'contexte', t: 'bool', def: true, label: 'Carte contexte piochée au début de chaque tour' },
  { k: 'imposteurRecoit', t: 'sel', def: 'voisin', label: 'Carte reçue par l’imposteur', opts: [['rien', 'Aucune carte (bluff total)'], ['voisin', 'Carte voisine (même catégorie)'], ['different', 'Carte différente au hasard'], ['jumelle', 'Pratique jumelle (même sujet, verdict opposé)']] },
  { k: 'cartesInfo', t: 'sel', def: 'tous', label: 'Qui peut lire la carte info', opts: [['tous', 'Tout le monde'], ['majoritaire', 'Seulement le camp majoritaire'], ['aucun', 'Personne']] },
  { k: 'carnet', t: 'bool', def: true, label: 'Carnet de notes par joueur' },
]},
{ titre: 'Bonnes / mauvaises pratiques', icone: '⚖️', items: [
  { k: 'majoriteRecoit', t: 'sel', def: 'aleatoire', label: 'Mode jumelle : pratique donnée à la majorité', aide: 'L’imposteur reçoit l’autre pratique du même sujet. Les camps prennent le nom de leur pratique (bonne = camp bienveillant).', opts: [['aleatoire', 'Au hasard à chaque tour'], ['bonne', 'La bonne pratique'], ['mauvaise', 'La mauvaise pratique']] },
  { k: 'verdictVisible', t: 'bool', def: true, label: 'Le joueur voit si sa pratique est bonne ou mauvaise', aide: 'Désactivé : chacun doit juger sa propre pratique, l’explication n’est donnée qu’à la fin du tour.' },
  { k: 'verdictMode', t: 'sel', def: 'aucun', label: 'Verdict sur la pratique de l’imposteur', aide: 'En plus de désigner l’imposteur, le groupe dit si sa pratique est bonne ou mauvaise.', opts: [['aucun', 'Pas de verdict'], ['individuel', 'Chaque joueur, avec son vote'], ['collectif', 'Le groupe, d’une seule voix, après le vote']] },
  { k: 'verdictPourGagner', t: 'bool', def: false, label: 'La majorité doit aussi trouver le bon verdict pour gagner', aide: 'Si le dernier imposteur est démasqué mais que le verdict est faux, les imposteurs gagnent.' },
  { k: 'revelerPratiques', t: 'bool', def: true, label: 'Révéler les deux pratiques et leur explication à la fin du tour' },
]},
{ titre: 'Indices', icone: '💬', items: [
  { k: 'passages', t: 'num', min: 1, max: 5, def: 1, label: 'Passages d’indices par tour' },
  { k: 'ordre', t: 'sel', def: 'aleatoire', label: 'Ordre de passage', opts: [['fixe', 'Toujours le même ordre'], ['aleatoire', 'Aléatoire à chaque passage'], ['inverse', 'Inversé'], ['alterne', 'Alterné']] },
  { k: 'format', t: 'sel', def: 'mot', label: 'Format des indices', opts: [['mot', 'Un seul mot'], ['court', 'Un mot, une notion ou une idée courte (pas de phrase argumentée)'], ['phrase', 'Une phrase courte'], ['libre', 'Libre']] },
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
  { k: 'votesSelonImposteurs', t: 'bool', def: false, label: 'Chaque joueur vote pour autant de suspects qu’il y a d’imposteurs', aide: 'Les joueurs les plus votés sont désignés, autant que d’imposteurs dans la manche.' },
  { k: 'devinette', t: 'bool', def: false, label: 'L’imposteur éliminé peut deviner la carte pour gagner' },
]},
{ titre: 'Victoire', icone: '🏆', items: [
  { k: 'elimination', t: 'bool', def: true, label: 'Les joueurs désignés au vote sont éliminés', aide: 'Désactivé : pas d’élimination, tout le monde rejoue chaque manche. On joue aux points : le vainqueur est celui qui a le plus de points à la fin des manches (ex æquo : tous vainqueurs).' },
  { k: 'victoireParite', t: 'bool', def: true, label: 'Les imposteurs gagnent s’ils sont aussi nombreux que les autres' },
]},
{ titre: 'Points', icone: '⭐', items: [
  { k: 'ptsMajorite', t: 'num', min: 0, max: 20, def: 2, label: 'Points par joueur du camp gagnant' },
  { k: 'ptsImposteur', t: 'num', min: 0, max: 20, def: 3, label: 'Points par imposteur quand les imposteurs gagnent' },
  { k: 'ptsVoteJuste', t: 'num', min: 0, max: 20, def: 1, label: 'Points pour avoir voté pour un imposteur éliminé ou désigné' },
  { k: 'ptsBluff', t: 'num', min: 0, max: 20, def: 1, label: 'Points par imposteur qui échappe au vote (non désigné)' },
  { k: 'ptsDevine', t: 'num', min: 0, max: 20, def: 2, label: 'Points bonus si l’imposteur devine la carte' },
  { k: 'ptsVerdict', t: 'num', min: 0, max: 20, def: 1, label: 'Avec élimination : points pour un verdict juste (bonne / mauvaise pratique)' },
  { k: 'ptsVoteVerdict', t: 'num', min: 0, max: 20, def: 2, label: 'Sans élimination : points pour avoir voté pour un imposteur désigné ET donné le bon verdict (au lieu des points du vote juste)' },
]},
];

/* Cartes par défaut : des paires de pratiques proches sur un même sujet,
   l’une bonne, l’autre mauvaise, tirées du cours de la SAÉ 1.01
   (MOOC SecNumacadémie de l’ANSSI ; l’unité est citée dans l’explication).
   Format : icône | pratique | sujet | explication | verdict */
const CYBER_PRATIQUES = [
'🔑 | Une phrase de passe longue, différente pour chaque compte | Mots de passe | Au moins 10 caractères (12 conseillés par l’ANSSI) et un mot de passe par usage : si un site se fait pirater, les autres comptes restent protégés. (MOOC 1.4, 2.3) | bonne',
'🔑 | Un mot de passe très complexe, le même pour tous ses comptes | Mots de passe | Les pirates récupèrent les mots de passe d’un site mal protégé puis les essaient sur les sites rentables (banque, messagerie) : la complexité ne suffit pas. (MOOC 2.2, 2.3) | mauvaise',
'🧩 | Assembler quatre mots tirés au hasard, séparés par des signes | Créer un mot de passe | Une phrase de passe est longue, donc solide, et facile à retenir sans l’écrire. (MOOC 2.3) | bonne',
'🧩 | Prendre un mot du dictionnaire et remplacer des lettres : « P@ssw0rd! » | Créer un mot de passe | Les attaques par dictionnaire et par permutation testent ces remplacements (@ pour a, 0 pour o, ! à la fin) dès le premier essai. (MOOC 2.2, 2.3) | mauvaise',
'🔁 | Après la fuite d’un site, choisir un mot de passe tout nouveau, partout où l’ancien servait | Après une fuite | On change vite le mot de passe sur le site piraté ET sur tous les sites où il était réutilisé, avec un mot de passe réellement nouveau. (MOOC 2.3) | bonne',
'🔁 | Après la fuite d’un site, garder son mot de passe en ajoutant juste un chiffre à la fin | Après une fuite | Un simple compteur (…1, …2, …3) se devine à partir de l’ancien mot de passe volé. (MOOC 2.3) | mauvaise',
'🗝️ | Ranger ses mots de passe dans un coffre-fort comme KeePass, protégé par un mot de passe maître | Ranger ses mots de passe | Le coffre-fort chiffre la base et génère des mots de passe solides ; KeePass est certifié par l’ANSSI. On sauvegarde le coffre. (MOOC 2.4) | bonne',
'🗝️ | Noter tous ses mots de passe dans un fichier bien caché dans un dossier du PC | Ranger ses mots de passe | Un fichier non chiffré se lit dès qu’un virus ou une personne accède au poste, même brièvement. (MOOC 2.2, 2.4) | mauvaise',
'🌐 | Sur l’ordinateur familial, refuser que le navigateur retienne ses mots de passe | Mémoriser ses mots de passe | Sur un poste partagé, on refuse la mémorisation, ou on la protège par un mot de passe principal. (MOOC 2.4, 3.3) | bonne',
'🌐 | Sur l’ordinateur familial, cocher « Se souvenir de moi » pour ne plus taper ses mots de passe | Mémoriser ses mots de passe | Les mots de passe retenus sont peu protégés : n’importe quel utilisateur ou un virus peut les récupérer. (MOOC 2.4, 3.3) | mauvaise',
'📱 | Activer la double authentification sur sa messagerie, même avec un bon mot de passe | Double authentification | Un second facteur (code SMS, application) bloque le pirate qui a volé le mot de passe. La messagerie permet de réinitialiser tous les autres comptes. (MOOC 2.1, 2.3) | bonne',
'📱 | Se passer de la double authentification puisque son mot de passe fait 14 caractères | Double authentification | La complexité ne suffit pas : hameçonnage, enregistreur de frappes ou fuite livrent le mot de passe, quelle que soit sa longueur. (MOOC 2.2, 2.3) | mauvaise',
'🔄 | Installer les mises à jour de sécurité dès qu’elles paraissent | Mises à jour | Une faille corrigée devient publique : les attaquants visent les appareils pas à jour. Les PC Windows à jour ont échappé à WannaCry en 2017. (MOOC 3.2, 4.1) | bonne',
'🔄 | Reporter les mises à jour tant que l’ordinateur fonctionne bien | Mises à jour | « Ça marche » ne veut pas dire « c’est sûr » : un appareil pas à jour donne à l’attaquant le chemin à prendre. (MOOC 1.4, 4.1) | mauvaise',
'⚠️ | Fermer sans cliquer la page web qui affiche « Virus détecté ! » | Fausse alerte | Un site web n’a pas accès au contenu de l’ordinateur. En cas de doute, on lance soi-même l’analyse ou la mise à jour depuis le logiciel. (MOOC 3.3, 4.1) | bonne',
'⚠️ | Cliquer sur « Nettoyer maintenant » quand une page web affiche « Virus détecté ! » | Fausse alerte | Ces fausses alertes et fausses mises à jour servent à installer des logiciels malveillants. (MOOC 3.3, 4.1, 4.2) | mauvaise',
'💾 | Sauvegarder sur un disque externe qu’on débranche après chaque sauvegarde | Sauvegardes | Un support branché seulement le temps de la sauvegarde échappe au rançongiciel. On garde plusieurs versions et on teste la restauration. (MOOC 3.2, 4.3) | bonne',
'💾 | Sauvegarder sur un disque externe qui reste branché au PC en permanence | Sauvegardes | Le rançongiciel chiffre aussi les périphériques branchés : la sauvegarde disparaît avec les fichiers. (MOOC 3.1, 3.2) | mauvaise',
'🔌 | Ne pas brancher une clé USB trouvée et la remettre au service informatique | Clé USB trouvée | Une clé peut être reprogrammée pour agir comme un clavier et lancer des commandes, sans que l’antivirus le voie. (MOOC 1.4, 4.4) | bonne',
'🔌 | Brancher une clé USB trouvée pour retrouver son propriétaire | Clé USB trouvée | Il suffit de la brancher pour piéger le poste : c’est exactement ce que l’attaquant espère. Ne jamais connecter une clé trouvée ou offerte. (MOOC 1.4, 4.4) | mauvaise',
'🔋 | Recharger son téléphone sur une prise secteur, avec son chargeur | Recharger son téléphone | Un adaptateur secteur ne transporte que du courant : aucun échange de données. (MOOC 4.4) | bonne',
'🔋 | Recharger son téléphone sur le port USB de l’ordinateur du bureau | Recharger son téléphone | Le câble USB transporte aussi des données : connexion non maîtrisée avec le PC, puis le réseau de l’entreprise. (MOOC 4.4, 4.5) | mauvaise',
'📶 | Sur le Wi-Fi gratuit du café, se limiter à lire l’actualité et garder la banque pour plus tard | Wi-Fi public | Sur un réseau inconnu : aucune opération sensible (banque, achats), ou alors passer par un VPN. (MOOC 1.4, 4.3) | bonne',
'📶 | Sur le Wi-Fi gratuit du café, consulter son compte en banque puisque le site est en HTTPS | Wi-Fi public | Un Wi-Fi ouvert n’offre aucune protection et peut être écouté : on évite les opérations sensibles, même en HTTPS. (MOOC 2.2, 4.3) | mauvaise',
'🖥️ | Verrouiller sa session (Windows + L) dès qu’on quitte son poste, même un instant | Quitter son poste | Un poste ouvert permet de lire, modifier ou envoyer des données en votre nom. (MOOC 1.4, 1.5) | bonne',
'🖥️ | Éteindre seulement l’écran quand on quitte son poste quelques minutes | Quitter son poste | L’écran éteint ne protège rien : il suffit de bouger la souris pour accéder à la session ouverte. (MOOC 1.5) | mauvaise',
'👤 | Utiliser au quotidien un compte utilisateur standard, et l’administrateur seulement pour installer | Compte administrateur | Un virus lancé depuis un compte limité a peu de droits ; avec un compte administrateur, il prend tout. (MOOC 1.4, 4.3) | bonne',
'👤 | Travailler tous les jours avec le compte administrateur pour ne jamais être bloqué | Compte administrateur | Dans l’histoire de Lucie et Marc, le compte administrateur a donné au pirate tous les droits sur le PC. (MOOC 4.3, 4.5) | mauvaise',
'🎣 | Après un mail d’alerte de la banque, aller sur le site en passant par ses favoris | Mail d’alerte | Les favoris évitent les faux sites aux adresses presque identiques (typosquatting). Aucune banque ne demande ses codes par mail. (MOOC 3.3, 3.4) | bonne',
'🎣 | Après un mail d’alerte de la banque, cliquer sur le lien si la page affiche le cadenas HTTPS | Mail d’alerte | Le cadenas prouve que la connexion est chiffrée, pas que c’est le bon site : un faux site peut l’avoir aussi. (MOOC 3.3, 3.4, 3.5) | mauvaise',
'🔗 | Survoler un lien pour lire la vraie adresse avant de cliquer | Lien dans un mail | Le texte d’un lien peut afficher une adresse et mener à une autre : seule l’adresse vue au survol compte (attention à impots.gouvv.fr). (MOOC 1.4, 3.4) | bonne',
'🔗 | Cliquer sur un lien puisque le texte affiché est bien « impots.gouv.fr » | Lien dans un mail | Le lien peut être placé sur un texte ou une image correcte et mener à l’adresse du pirate. (MOOC 2.2, 3.4) | mauvaise',
'📎 | Appeler un collègue avant d’ouvrir sa pièce jointe inattendue | Pièce jointe | Une messagerie piratée envoie des pièces jointes piégées depuis la vraie adresse : en cas de doute, un coup de téléphone. (MOOC 1.4, 3.2) | bonne',
'📎 | Ouvrir la pièce jointe inattendue d’un collègue puisque c’est sa vraie adresse | Pièce jointe | Le champ expéditeur est déclaratif et facile à usurper, et la boîte du collègue peut être piratée. (MOOC 3.2, 3.4) | mauvaise',
'🎭 | Raccrocher et rappeler le support informatique à son numéro officiel | Faux support | Contre l’ingénierie sociale : demander une preuve d’identité, confirmer par un autre moyen, rappeler. (MOOC 3.1) | bonne',
'🎭 | Laisser un « technicien » qui appelle prendre la main sur le PC s’il connaît votre nom et votre service | Faux support | Ces informations se trouvent facilement (réseaux sociaux, annuaire) : ce n’est pas une preuve d’identité. (MOOC 3.1) | mauvaise',
'💬 | Publier ses photos de vacances une fois rentré chez soi | Réseaux sociaux | Dates de congés, lieux et photos aident les escrocs (ingénierie sociale) et les cambrioleurs. On publie après coup et on règle la confidentialité. (MOOC 1.4, 3.1) | bonne',
'💬 | Publier ses photos de vacances en direct, avec la localisation | Réseaux sociaux | On annonce que le logement est vide ; les métadonnées (lieu, date) sont exploitées. (MOOC 3.1) | mauvaise',
'🛡️ | Garder un seul antivirus, activé et à jour | Antivirus | Deux logiciels du même type sont incompatibles : on n’en active qu’un. Et aucun outil ne remplace la vigilance. (MOOC 1.5, 4.2) | bonne',
'🛡️ | Installer deux antivirus pour être deux fois mieux protégé | Antivirus | Deux antivirus se gênent et peuvent se bloquer : moins de protection, pas plus. (MOOC 4.2) | mauvaise',
'📧 | Avoir une adresse mail pour le sérieux (banque, travail) et une autre pour les jeux concours | Adresses mail | Plusieurs adresses limitent les dégâts : un mail « banque » reçu sur l’adresse « jeux » se repère tout de suite. (MOOC 1.4, 3.4) | bonne',
'📧 | Utiliser la même adresse mail pour la banque, le travail et les jeux concours | Adresses mail | Une adresse diffusée partout reçoit pourriels et hameçonnages ciblés. (MOOC 1.4, 3.4) | mauvaise',
'🧱 | Pour finir un dossier chez soi, passer par l’accès sécurisé (VPN) fourni par l’entreprise | Travailler chez soi | Le VPN chiffre la connexion vers le réseau de l’entreprise et les données restent dans le cadre protégé. (MOOC 1.4, 4.5) | bonne',
'🧱 | Pour finir un dossier chez soi, transférer ses mails pro vers sa messagerie perso | Travailler chez soi | Les données pro sortent du cadre protégé et l’entreprise ne contrôle plus leur sécurité (règle de séparation des usages). (MOOC 1.4, 4.5) | mauvaise',
'👨‍👦 | Refuser de prêter son ordinateur pro à son enfant, même cinq minutes | Prêter son PC pro | L’équipement pro est interdit aux personnes extérieures, famille comprise. (MOOC 4.5) | bonne',
'👨‍👦 | Prêter son ordinateur pro à son enfant s’il promet de ne rien télécharger | Prêter son PC pro | Un seul clic de Marc sur un lien piégé a livré au pirate les documents, les identifiants et l’accès VPN de sa mère Lucie. (MOOC 4.5) | mauvaise',
'📡 | Changer le mot de passe par défaut d’une caméra connectée dès l’installation | Objets connectés | Des robots scannent Internet à la recherche des mots de passe d’usine (admin, 0000) ; le botnet Mirai a utilisé ces caméras. (MOOC 1.2, 1.4, 4.3) | bonne',
'📡 | Garder le mot de passe d’usine de la caméra, puisqu’elle est derrière la box | Objets connectés | Les objets connectés sont des points d’entrée vers les autres appareils : 150 000 caméras ont servi à attaquer un hébergeur français. (MOOC 1.2, 3.1, 4.3) | mauvaise',
'🗑️ | Avant de revendre son ordinateur, effacer le disque avec un outil de réécriture | Revendre son ordinateur | Seule la réécriture (ou le chiffrement) empêche de récupérer les données. (MOOC 4.4) | bonne',
'🗑️ | Avant de revendre son ordinateur, supprimer ses fichiers et vider la corbeille | Revendre son ordinateur | Supprimer ne fait que marquer la place comme libre : un logiciel grand public peut récupérer les fichiers. (MOOC 4.4) | mauvaise',
'📲 | Installer ses applications depuis le magasin officiel et vérifier les droits demandés | Applications | Une appli « réveil » n’a pas besoin de lire les SMS. Moins d’applis = moins de portes d’entrée. (MOOC 1.4, 4.1) | bonne',
'📲 | Installer la version gratuite d’une appli payante trouvée sur un site | Applications | Les logiciels crackés sont illégaux et servent souvent à installer un code malveillant. (MOOC 3.2, 4.1) | mauvaise',
'🧰 | Pendant l’installation d’un logiciel, lire chaque écran et décocher les logiciels en plus | Installer un logiciel | Les logiciels gratuits ajoutent souvent des « partenaires » (publicités, barres d’outils) : on décoche. (MOOC 1.4, 4.1) | bonne',
'🧰 | Cliquer sur « Suivant » jusqu’au bout pour installer un logiciel plus vite | Installer un logiciel | On accepte sans le voir des logiciels additionnels indésirables, voire malveillants. (MOOC 4.1) | mauvaise',
'🔒 | Face à des fichiers chiffrés, débrancher le câble réseau, couper le Wi-Fi et prévenir l’informatique | Rançongiciel | On isole le poste pour bloquer la propagation, on signale, et on garde les fichiers chiffrés (la clé peut être publiée plus tard). (MOOC 1.2, 3.2) | bonne',
'🔒 | Face à des fichiers chiffrés, payer la rançon tout de suite pour les récupérer au plus vite | Rançongiciel | Payer ne garantit rien et encourage le cybercrime. (MOOC 1.2, 3.2) | mauvaise',
'🚨 | Signaler tout de suite à l’informatique un clic sur un lien douteux | Signaler un incident | Chaque seconde compte : signaler limite les dégâts et vous protège juridiquement. (MOOC 1.5, 3.1) | bonne',
'🚨 | Ne rien dire après un clic sur un lien douteux, puisque rien ne s’est passé | Signaler un incident | Les attaques les plus efficaces sont les plus discrètes : le poste peut être devenu une machine zombie. (MOOC 1.5, 3.2) | mauvaise',
'🚫 | Face au cyberharcèlement, faire des captures d’écran, puis signaler et bloquer | Cyberharcèlement | Les preuves permettent de faire supprimer les contenus et de porter plainte. Le 3018 aide gratuitement. (Thème de la SAÉ, hors MOOC) | bonne',
'🚫 | Face au cyberharcèlement, supprimer tous les messages et bloquer pour tourner la page | Cyberharcèlement | Sans preuves, impossible de faire supprimer les contenus ou de porter plainte. (Thème de la SAÉ, hors MOOC) | mauvaise',
];

const DED_CONTENU = [
  { k: 'roles', label: 'Cartes rôles (thème commun)', rows: 16,
    aide: 'Une carte par ligne : icône | nom | catégorie (ou sujet) | carte info | verdict. Le verdict (bonne ou mauvaise) est facultatif : il sert au mode « pratique jumelle », où chaque sujet doit avoir au moins une bonne et une mauvaise pratique proches. Une ligne commençant par # est ignorée.',
    def: CYBER_PRATIQUES.join('\n') },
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
  materiel: 'Jeu de cartes, sans écran : les cartes rôles et les cartes contexte imprimées, des cartes ou jetons de vote, un sablier, de quoi noter les points. Un maître du jeu distribue les cartes et anime la partie.',
  deroulement: '1. Le maître du jeu pioche une carte contexte et la lit. 2. Il distribue les cartes en secret. 3. Indices à tour de rôle. 4. Discussion. 5. Vote d’élimination à main levée, tous en même temps. 6. Résultat, puis manche suivante.',
  actions: 'À tout moment : regarder sa carte en secret, donner son indice quand c’est son tour, débattre, voter au signal du maître du jeu. Interdit : montrer sa carte.',
  objectif: 'Le groupe démasque tous les imposteurs. Les imposteurs gagnent s’ils sont aussi nombreux que les autres, ou s’ils devinent la carte.',
  variantes: 'Majorité / minorité, devinette finale, second vote en cas d’égalité, points, carte info réservée à certains joueurs, pratiques jumelles avec verdict « bonne ou mauvaise pratique ».',
};

/* ---------- Contenu → données ---------- */
function verdictOf(t) { const v = String(t || '').toLowerCase(); if (/^(bon|bonne|b|\+|✅|ok|oui)/.test(v)) return 'bonne'; if (/^(mauvais|mauvaise|m|-|❌|non)/.test(v)) return 'mauvaise'; return ''; }
function dedDeck(g) { return lines(g.contenu.roles).map((l, i) => { const [icone, nom, categorie, info, v] = parts(l, 5); return { id: 'r' + i, icone: icone || '⭐', nom: nom || ('Carte ' + (i + 1)), categorie: categorie || 'Autre', info, verdict: verdictOf(v) }; }); }
/* Sujets qui ont au moins une bonne et une mauvaise pratique */
function sujetsJumeaux(deck) {
  const s = {};
  deck.forEach(r => { if (!r.verdict) return; (s[r.categorie] = s[r.categorie] || { bonne: [], mauvaise: [] })[r.verdict].push(r); });
  return Object.keys(s).filter(k => s[k].bonne.length && s[k].mauvaise.length).map(k => s[k]);
}
const VERDICT_LAB = { bonne: '✅ Bonne pratique', mauvaise: '❌ Mauvaise pratique' };
const verdictActif = cfg => cfg.verdictMode === 'individuel' || cfg.verdictMode === 'collectif';
function dedCtx(g) { return lines(g.contenu.contextes).map((l, i) => { const [icone, nom, desc] = parts(l, 3); return { id: 'c' + i, icone: icone || '📍', nom: nom || ('Contexte ' + (i + 1)), desc }; }); }

/* ---------- Moteur : logique pure (partagée avec la simulation) ---------- */
const actifIds = G => G.joueurs.filter(j => j.vivant && j.enJeu !== false).map(j => j.id);
const sansElim = cfg => cfg.elimination === false;
const nbManches = (G, cfg) => G.nbManches || cfg.nbTours;
const imposteursEnJeu = G => G.joueurs.filter(j => j.enJeu && j.imposteur);
/* Nombre de joueurs à désigner par ce vote (moins ceux déjà désignés avant un second vote) */
function slotsVote(G, cfg) {
  const n = cfg.votesSelonImposteurs ? Math.max(1, imposteursEnJeu(G).length) : cfg.nbEliminations;
  return Math.max(0, n - (G.revoteDone ? (G.fixes || []).length : 0));
}
/* Nombre de suspects que chaque votant désigne */
const choixParVotant = (G, cfg) => cfg.votesSelonImposteurs ? Math.max(1, slotsVote(G, cfg)) : 1;
const cibles = t => [].concat(t).filter(x => x !== 'pass' && x != null).map(Number);
/* Maître du jeu suivant : le joueur à sa gauche (suivant dans la liste) encore en jeu */
function mjSuivant(G) {
  const n = G.joueurs.length;
  for (let k = 1; k <= n; k++) { const id = (G.mj + k) % n; if (G.joueurs[id].vivant) return id; }
  return G.mj;
}

function dedNewGame(cfg, names, deck, contexts) {
  return {
    joueurs: names.map((nom, id) => ({ id, nom, camp: '', imposteur: false, enJeu: true, vivant: true, role: null, vu: false, score: 0, note: '', elimTour: 0 })),
    deck, contexts, tour: 0, fini: false, winner: null, raison: '', phase: '',
    contexte: null, labels: { maj: '', imp: '' }, passage: 1, ordre: [], ordreIdx: 0,
    votants: [], vIdx: 0, votes: {}, candidats: null, tie: null, revoteDone: false,
    elims: [], devinetteFor: null, log: [], see: null,
    cartes: { maj: null, imp: null }, verdicts: {}, verdictGroupe: null, verdictOK: null, cible: null,
    mj: null, nbManches: cfg.nbTours, fixes: [], votes1: null, selection: [], gains: {}, winners: [],
    stats: { manches: 0, imposteurs: 0, reperes: 0 },
  };
}

function assignRound(G, cfg, R) {
  const act = G.joueurs.filter(j => j.vivant && j.id !== G.mj), a = act.length;
  G.joueurs.forEach(j => { j.enJeu = j.vivant && j.id !== G.mj; j.imposteur = false; j.vu = false; });
  const maxImp = Math.max(1, a - 1);
  let m, labImp = cfg.labelMalv, labMaj = cfg.labelBienv;
  if (cfg.repartition === 'fixe') m = Math.min(cfg.nbImposteurs, maxImp);
  else if (cfg.repartition === 'seuil') m = Math.min(a >= cfg.seuilDeux ? 2 : 1, maxImp);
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
  const deck = G.deck;
  let main = null, fake = null;
  const sujets = cfg.imposteurRecoit === 'jumelle' ? sujetsJumeaux(deck) : [];
  if (sujets.length) {
    // Mode jumelle : même sujet, verdicts opposés. Les camps prennent le nom de leur pratique.
    const sj = sujets[rnd(R, sujets.length)];
    let vMaj = cfg.majoriteRecoit;
    if (vMaj !== 'bonne' && vMaj !== 'mauvaise') vMaj = R() < 0.5 ? 'bonne' : 'mauvaise';
    const vImp = vMaj === 'bonne' ? 'mauvaise' : 'bonne';
    main = sj[vMaj][rnd(R, sj[vMaj].length)];
    fake = sj[vImp][rnd(R, sj[vImp].length)];
    labMaj = vMaj === 'bonne' ? cfg.labelBienv : cfg.labelMalv;
    labImp = vImp === 'bonne' ? cfg.labelBienv : cfg.labelMalv;
  } else main = deck.length ? deck[rnd(R, deck.length)] : null;
  act.forEach(j => { j.imposteur = impIds.has(j.id); j.camp = j.imposteur ? labImp : labMaj; });
  G.labels = { maj: labMaj, imp: labImp };
  if (main && !fake && cfg.imposteurRecoit !== 'rien') {
    const autres = deck.filter(r => r.id !== main.id);
    if (autres.length) {
      let pool = autres;
      if (cfg.imposteurRecoit === 'voisin' || cfg.imposteurRecoit === 'jumelle') { const v = autres.filter(r => r.categorie === main.categorie); if (v.length) pool = v; }
      fake = pool[rnd(R, pool.length)];
    }
  }
  act.forEach(j => { j.role = j.imposteur ? fake : main; });
  G.cartes = { maj: main, imp: fake };
  G.contexte = (cfg.contexte && G.contexts.length) ? G.contexts[rnd(R, G.contexts.length)] : null;
}

function checkWin(G, cfg) {
  if (sansElim(cfg)) return null; // sans élimination : on joue aux points jusqu’à la dernière manche
  const vivants = G.joueurs.filter(j => j.vivant);
  const impV = vivants.filter(j => j.imposteur).length;
  const autres = vivants.length - impV;
  if (impV === 0) {
    if (cfg.verdictPourGagner && verdictActif(cfg) && G.verdictOK === false) {
      const v = G.cartes.imp && G.cartes.imp.verdict;
      return { vainqueur: 'imposteur', raison: 'Les imposteurs sont démasqués, mais le groupe s’est trompé de verdict' + (v ? ' : leur pratique était ' + (v === 'bonne' ? 'BONNE' : 'MAUVAISE') : '') + '.' };
    }
    return { vainqueur: 'majorite', raison: 'Tous les imposteurs ont été démasqués' + (verdictActif(cfg) && G.verdictOK ? ', avec le bon verdict sur leur pratique' : '') + '.' };
  }
  if (cfg.victoireParite && impV >= autres) return { vainqueur: 'imposteur', raison: 'Les imposteurs sont aussi nombreux que les autres.' };
  return null;
}

function endGame(G, cfg, w) {
  G.fini = true; G.phase = 'fin';
  if (sansElim(cfg)) {
    // Le vainqueur est celui qui a le plus de points ; les ex æquo sont tous vainqueurs.
    const max = Math.max(...G.joueurs.map(j => j.score));
    G.winners = G.joueurs.filter(j => j.score === max).map(j => j.id);
    G.winner = 'points';
    const noms = G.winners.map(id => G.joueurs[id].nom).join(', ');
    G.raison = (G.winners.length > 1 ? 'Ex æquo avec ' : 'Avec ') + max + ' point' + (max > 1 ? 's' : '') + '.';
    G.log.push('Fin de partie : ' + (G.winners.length > 1 ? 'vainqueurs ex æquo : ' : 'vainqueur : ') + noms);
    return;
  }
  G.winner = w ? w.vainqueur : null;
  G.raison = w ? w.raison : '';
  if (G.winner === 'majorite') G.joueurs.forEach(j => { if (j.enJeu && !j.imposteur) j.score += cfg.ptsMajorite; });
  if (G.winner === 'imposteur') G.joueurs.forEach(j => { if (j.enJeu && j.imposteur) j.score += cfg.ptsImposteur; });
  G.log.push(G.winner ? 'Fin de partie : ' + (G.winner === 'majorite' ? 'victoire de la majorité' : 'victoire des imposteurs') : 'Fin de partie : match nul');
}

function startTour(G, cfg, R) {
  G.tour++;
  if (cfg.mjTournant && G.mj != null && G.tour > 1) G.mj = mjSuivant(G);
  G.fixes = []; G.votes1 = null; G.selection = []; G.gains = {};
  G.candidats = null; G.tie = null; G.revoteDone = false;
  G.votes = {}; G.votants = []; G.vIdx = 0; G.elims = []; G.devinetteFor = null;
  G.passage = 1; G.ordre = []; G.ordreIdx = 0;
  G.verdicts = {}; G.verdictGroupe = null; G.verdictOK = null; G.cible = null;
  assignRound(G, cfg, R);
  G.log.push('— Tour ' + G.tour + ' —' + (G.mj != null ? ' MJ : ' + G.joueurs[G.mj].nom + '.' : '') + (G.contexte ? ' Contexte : ' + G.contexte.nom : ''));
  const w = checkWin(G, cfg);
  if (w) return endGame(G, cfg, w);
  G.phase = G.contexte ? 'contexte' : 'roles';
}

function ordreFor(G, cfg, p, R) {
  let o = actifIds(G);
  if (cfg.mjTournant && G.mj != null) {
    // Le joueur à gauche du MJ commence, puis sens horaire (ordre de la liste).
    const n = G.joueurs.length;
    return Array.from({ length: n - 1 }, (_, k) => (G.mj + 1 + k) % n).filter(id => o.includes(id));
  }
  if (cfg.ordre === 'inverse' || (cfg.ordre === 'alterne' && p % 2 === 0)) o = o.slice().reverse();
  else if (cfg.ordre === 'aleatoire') o = shuffle(o, R);
  if (p === 1 && cfg.premierJoueur === 'aleatoire' && o.length) { const k = rnd(R, o.length); o = o.slice(k).concat(o.slice(0, k)); }
  return o;
}

function countVotes(votes) {
  const c = {};
  for (const v in votes) cibles(votes[v]).forEach(t => { c[t] = (c[t] || 0) + 1; });
  return c;
}

function decideElims(counts, cfg, R, revoteDone, nb = cfg.nbEliminations) {
  let ents = Object.keys(counts).map(k => [Number(k), counts[k]]);
  const ids = [];
  for (let p = 0; p < nb && ents.length; p++) {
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
  for (const v in votes) cibles(votes[v]).forEach(t => { if (elimImp.has(t)) G.joueurs[Number(v)].score += cfg.ptsVoteJuste; });
  G.joueurs.forEach(j => { if (j.imposteur && j.vivant) j.score += cfg.ptsBluff; });
}

/* Sans élimination : points de la manche.
   Imposteur non désigné : ptsBluff. Imposteur désigné : 0, et chaque joueur de la majorité
   qui a voté pour lui marque ptsVoteJuste, ou ptsVoteVerdict s’il a aussi donné le bon verdict. */
function scoresPoints(G, cfg, ids) {
  const des = new Set(ids), fixes = new Set(G.fixes || []);
  const vrai = G.cartes.imp && G.cartes.imp.verdict;
  G.gains = {};
  const add = (id, p) => { if (!p) return; G.joueurs[id].score += p; G.gains[id] = (G.gains[id] || 0) + p; };
  imposteursEnJeu(G).forEach(j => { if (!des.has(j.id)) add(j.id, cfg.ptsBluff); });
  ids.filter(id => G.joueurs[id].imposteur).forEach(imp => {
    // On compte le vote qui a désigné cet imposteur : le second vote s’il y en a eu un pour lui.
    const src = (G.revoteDone && !fixes.has(imp)) ? G.votes : (G.votes1 || G.votes);
    for (const v in src) {
      if (G.joueurs[Number(v)].imposteur || !cibles(src[v]).includes(imp)) continue;
      const bonVerdict = verdictActif(cfg) && vrai && G.verdicts[v] === vrai;
      add(Number(v), bonVerdict ? cfg.ptsVoteVerdict : cfg.ptsVoteJuste);
    }
  });
  G.stats.manches++; G.stats.imposteurs += imposteursEnJeu(G).length; G.stats.reperes += ids.filter(id => G.joueurs[id].imposteur).length;
}

/* Verdict sur la pratique de l’imposteur : majorité des avis (individuel) ou avis du groupe (collectif). */
function jugerVerdict(G, cfg) {
  const vrai = G.cartes.imp && G.cartes.imp.verdict;
  if (!verdictActif(cfg) || !vrai) { G.verdictOK = null; return; }
  if (cfg.verdictMode === 'individuel') {
    let b = 0, m = 0;
    for (const v in G.verdicts) {
      if (G.verdicts[v] === 'bonne') b++; else if (G.verdicts[v] === 'mauvaise') m++;
      if (G.verdicts[v] === vrai && !sansElim(cfg)) G.joueurs[Number(v)].score += cfg.ptsVerdict || 0;
    }
    G.verdictGroupe = b > m ? 'bonne' : m > b ? 'mauvaise' : null;
  } else if (G.verdictGroupe === vrai && !sansElim(cfg)) G.joueurs.forEach(j => { if (j.vivant && !j.imposteur) j.score += cfg.ptsVerdict || 0; });
  G.verdictOK = G.verdictGroupe === vrai;
  G.log.push('Verdict du groupe : ' + (G.verdictGroupe ? (G.verdictGroupe === 'bonne' ? 'bonne' : 'mauvaise') + ' pratique' : 'pas de majorité') + (G.verdictOK ? ' ✔ juste' : ' ✘ faux'));
}

function finishRound(G, cfg) {
  const w = checkWin(G, cfg);
  if (w) return endGame(G, cfg, w);
  if (sansElim(cfg) && G.tour >= nbManches(G, cfg)) return endGame(G, cfg, null);
  if (G.tour >= nbManches(G, cfg)) return endGame(G, cfg, { vainqueur: cfg.victoireTimeout === 'personne' ? null : cfg.victoireTimeout, raison: 'Le nombre maximum de tours est atteint.' });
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
  if (cfg.mjTournant) G.mj = rnd(R, n);
  let guard = 0;
  startTour(G, cfg, R);
  while (!G.fini && guard++ < 80) {
    let res = null, votes = {};
    for (let essai = 0; essai < 2; essai++) {
      votes = {};
      actifIds(G).forEach(v => {
        const liste = candidatsPour(G, cfg, v);
        const k = Math.min(choixParVotant(G, cfg), liste.length);
        if (!k || (cfg.votePasser && R() < 0.15)) votes[v] = 'pass';
        else { const pick = shuffle(liste, R).slice(0, k); votes[v] = k === 1 ? pick[0] : pick; }
      });
      res = decideElims(countVotes(votes), cfg, R, G.revoteDone, slotsVote(G, cfg));
      if (!res.tie) break;
      G.fixes = res.ids; G.votes1 = votes; G.revoteDone = true; G.candidats = res.tie;
    }
    const ids = (G.revoteDone ? G.fixes : []).concat(res.ids);
    G.votes = votes; G.elims = ids;
    if (verdictActif(cfg)) {
      const vv = () => (R() < 0.5 ? 'bonne' : 'mauvaise');
      if (cfg.verdictMode === 'individuel') actifIds(G).forEach(v => { G.verdicts[v] = vv(); }); else G.verdictGroupe = vv();
      jugerVerdict(G, cfg);
    }
    if (sansElim(cfg)) scoresPoints(G, cfg, ids);
    else { applyElims(G, ids); roundScores(G, cfg, votes, ids); }
    const impE = ids.filter(id => G.joueurs[id].imposteur);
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
function prepView(g) {
  const G = g.etat;
  return `<div class="card"><h2>Préparation de la partie</h2>
    <label class="rl"><span><b>Nombre de manches</b><br><small class="help">Choisi par le groupe avant de commencer.</small></span>
      <input type="number" min="1" max="30" value="${G.nbManches}" data-field="manches"></label>
    <h3 style="margin-top:14px">Premier maître du jeu</h3>
    <p class="help">Le dernier à avoir changé son mot de passe. Il ne joue pas la première manche.</p>
    <div class="choices" style="justify-content:flex-start">${G.joueurs.map(j => `<button class="btn ${G.mj === j.id ? 'purple' : 'ghost'}" data-a="g-prep-mj" data-id="${j.id}">${esc(j.nom)}</button>`).join('')}</div>
    <button class="btn green big" data-a="g-prep-go" ${G.mj == null ? 'disabled' : ''}>Commencer la partie →</button></div>`;
}

const mjBandeau = G => G.mj != null ? `<p class="center"><span class="tag yellow">🎙️ Maître du jeu de cette manche : ${esc(G.joueurs[G.mj].nom)} (il ne joue pas)</span></p>` : '';

function ctxView(g) {
  const G = g.etat, c = G.contexte;
  return `<div class="card center pop"><h2>Carte contexte — tour ${G.tour}</h2>${mjBandeau(G)}
    ${c ? `<div class="flip" id="ctx"><div class="flip-in"><div class="face back">❔</div><div class="face front"><div class="emo">${c.icone}</div><h3>${esc(c.nom)}</h3><p>${esc(c.desc)}</p></div></div></div>` : '<p>Aucune carte contexte pour ce tour.</p>'}
    <p class="help">Lisez le contexte à voix haute, puis distribuez les cartes.</p>
    <button class="btn green big" data-a="g-distribuer">Distribuer les cartes →</button></div>`;
}

function rolesView(g) {
  const G = g.etat;
  const vivants = G.joueurs.filter(j => j.vivant && j.enJeu);
  const tous = vivants.every(j => j.vu);
  return `<div class="card"><h2>Distribution des cartes</h2>${mjBandeau(G)}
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
  const FORMAT = { mot: 'Un seul mot', court: 'Un mot, une notion ou une idée courte (pas de phrase argumentée)', phrase: 'Une phrase courte', libre: 'Libre' };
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
  if (G.cible != null) {
    const nomCible = G.cible === 'pass' ? 'vote blanc' : cibles(G.cible).map(id => G.joueurs[id].nom).join(' et ');
    return `<div class="card"><h2>Verdict sur la pratique</h2>
    <p class="help">Vote ${G.vIdx + 1} / ${G.votants.length} · ${esc(v.nom)} a choisi : <b>${esc(nomCible)}</b></p>
    <div class="center"><h3>⚖️ ${esc(v.nom)}, selon toi, la pratique de l’imposteur est-elle bonne ou mauvaise ?</h3>
      <p class="help">Pense à ta propre carte : l’imposteur a la pratique opposée sur le même sujet.</p>
      <div class="choices">
        <button class="btn green" data-a="g-verdict" data-v="bonne">✅ Bonne pratique</button>
        <button class="btn red" data-a="g-verdict" data-v="mauvaise">❌ Mauvaise pratique</button>
      </div>
      <button class="btn ghost small" data-a="g-verdict" data-v="retour">← Changer mon vote</button></div></div>`;
  }
  const k = Math.min(choixParVotant(G, cfg), cands.length);
  if (k > 1) {
    const sel = G.selection || [];
    return `<div class="card"><h2>${G.revoteDone ? 'Second vote (ex-aequo)' : 'Vote'}</h2>
    <p class="help">Vote ${G.vIdx + 1} / ${G.votants.length}</p>
    <div class="center"><h3>🗳️ ${esc(v.nom)}, choisis ${k} suspects</h3>
      <p class="help">Passez l’écran : les autres ne doivent pas voir votre choix. (${sel.length} / ${k} choisis)</p>
      <div class="choices">${cands.map(id => `<button class="btn ${sel.includes(id) ? 'purple' : 'blue'}" data-a="g-select" data-t="${id}">${sel.includes(id) ? '✔ ' : ''}${esc(G.joueurs[id].nom)}</button>`).join('')}</div>
      <div class="choices"><button class="btn green" data-a="g-vote-multi" ${sel.length === k ? '' : 'disabled'}>Valider mon vote</button>
      ${cfg.votePasser ? '<button class="btn ghost" data-a="g-vote" data-t="pass">Vote blanc</button>' : ''}</div></div>
    ${cfg.votesVisibles === 'direct' ? tallyHTML(g) : ''}</div>`;
  }
  return `<div class="card"><h2>${G.revoteDone ? 'Second vote (ex-aequo)' : sansElim(cfg) ? 'Vote' : 'Vote d’élimination'}</h2>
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

function verdictGroupeView(g) {
  return `<div class="card center pop"><div class="emo">⚖️</div><h2>Verdict du groupe</h2>
    <p>Avant de dépouiller les votes, mettez-vous d’accord : la pratique de l’imposteur est-elle <b>bonne</b> ou <b>mauvaise</b> ?</p>
    <p class="help">Indice : l’imposteur a une pratique sur le même sujet que la vôtre, mais de verdict opposé.</p>
    <div class="choices">
      <button class="btn green big" data-a="g-verdict-groupe" data-v="bonne">✅ Bonne pratique</button>
      <button class="btn red big" data-a="g-verdict-groupe" data-v="mauvaise">❌ Mauvaise pratique</button>
    </div></div>`;
}

function verdictResultHTML(g) {
  const G = g.etat, cfg = g.cfg;
  if (!verdictActif(cfg) || !G.cartes.imp || !G.cartes.imp.verdict) return '';
  const vrai = G.cartes.imp.verdict;
  let detail = '';
  if (cfg.verdictMode === 'individuel') {
    const b = Object.values(G.verdicts).filter(x => x === 'bonne').length, m = Object.values(G.verdicts).filter(x => x === 'mauvaise').length;
    detail = `<p class="help">Avis : ${b} « bonne » · ${m} « mauvaise »</p>`;
  }
  return `<div class="info" style="text-align:center"><b>⚖️ Verdict du groupe : ${G.verdictGroupe ? esc(VERDICT_LAB[G.verdictGroupe]) : 'pas de majorité'}</b>
    ${detail}<p>${G.verdictOK ? '✔ Juste !' : '✘ Faux.'} La pratique de l’imposteur était une <b>${vrai === 'bonne' ? 'bonne' : 'mauvaise'} pratique</b>.</p></div>`;
}

function revealPratiquesHTML(g) {
  const G = g.etat, cfg = g.cfg, c = G.cartes;
  if (!cfg.revelerPratiques || !c || !c.maj) return '';
  const carte = (r, qui) => r ? `<div class="cell" style="text-align:left;padding:12px">
      <small class="help">${qui}</small>
      <div style="font-size:15px;margin:4px 0">${esc(r.icone)} <b>${esc(r.nom)}</b></div>
      ${r.verdict ? `<span class="tag ${r.verdict === 'bonne' ? 'green' : 'red'}">${esc(VERDICT_LAB[r.verdict])}</span>` : ''}
      ${r.info ? `<p style="font-weight:400;margin:8px 0 0">${esc(r.info)}</p>` : ''}</div>` : '';
  return `<div style="text-align:left;margin-top:14px"><h3>📚 Les pratiques du tour${c.maj.categorie ? ' — ' + esc(c.maj.categorie) : ''}</h3>
    <div class="grid2">${carte(c.maj, 'Carte de la majorité')}${c.imp ? carte(c.imp, 'Carte de l’imposteur') : '<div class="cell">L’imposteur n’avait pas de carte.</div>'}</div></div>`;
}

function resultatPointsHTML(g) {
  const G = g.etat;
  const des = G.elims.length
    ? G.elims.map(id => { const j = G.joueurs[id]; return `<div><b>${esc(j.nom)}</b> est désigné(e) — ${j.imposteur ? '<span class="tag red">imposteur repéré</span>' : '<span class="tag">pas l’imposteur</span>'}</div>`; }).join('')
    : '<div><b>Personne</b> n’est désigné(e) : égalité après le second vote.</div>';
  const imps = imposteursEnJeu(G).map(j => `<b>${esc(j.nom)}</b>${G.elims.includes(j.id) ? ' (repéré)' : ' (pas repéré)'}`).join(', ');
  const gains = G.joueurs.filter(j => G.gains[j.id]).map(j => `<li>${esc(j.nom)} : +${G.gains[j.id]}</li>`).join('');
  return `<div style="font-size:18px;margin:12px 0">${des}</div>
    <p>${imposteursEnJeu(G).length > 1 ? 'Les imposteurs étaient' : 'L’imposteur était'} : ${imps}</p>
    <div class="info"><b>⭐ Points de la manche</b>${gains ? `<ul style="margin:6px 0 0">${gains}</ul>` : '<p>Personne ne marque de point.</p>'}</div>`;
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
        return `<li>${esc(G.joueurs[vid].nom)} → ${cibles(t).length ? esc(cibles(t).map(id => G.joueurs[id].nom).join(' et ')) : 'vote blanc'}</li>`; }).join('')}</ul>` : '';
  return `<div class="card center pop"><h2>Résultat du vote</h2>
    ${sansElim(cfg) ? resultatPointsHTML(g) : `<div style="font-size:18px;margin:12px 0">${elimTxt}</div>`}${votesTxt}${verdictResultHTML(g)}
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
  const G = g.etat;
  const prochain = (g.cfg.mjTournant && G.mj != null) ? `<p><span class="tag yellow">🎙️ Prochain maître du jeu : ${esc(G.joueurs[mjSuivant(G)].nom)}</span></p>` : '';
  return `<div class="card center pop"><h2>Tour ${G.tour} terminé</h2><p>${sansElim(g.cfg) ? 'Manche ' + G.tour + ' sur ' + nbManches(G, g.cfg) + '.' : 'Pas encore de vainqueur. On continue !'}</p>${prochain}${revealPratiquesHTML(g)}
    <button class="btn green big" data-a="g-tour-suivant">Tour suivant →</button></div>`;
}

function finView(g) {
  const G = g.etat;
  const nomsV = (G.winners || []).map(id => G.joueurs[id].nom).join(', ');
  const titre = G.winner === 'points' ? ((G.winners.length > 1 ? '🏆 Vainqueurs ex æquo : ' : '🏆 Vainqueur : ') + esc(nomsV))
    : G.winner === 'majorite' ? '🎉 Le camp majoritaire gagne !' : G.winner === 'imposteur' ? '🕵️ Les imposteurs gagnent !' : '🤝 Match nul';
  const scores = G.joueurs.slice().sort((a, b) => b.score - a.score);
  const reveal = G.joueurs.filter(j => j.enJeu && j.imposteur);
  return `<div class="card center pop"><div class="emo bounce">🏆</div><h2>${titre}</h2><p>${esc(G.raison)}</p>
    <div class="grid2" style="text-align:left;margin-top:14px">
      <div><h3>Scores</h3>${scores.map((j, i) => `<div class="pl"><b>${i + 1}.</b><span class="av" style="background:${col(j.id)}">${esc(init(j.nom))}</span><span class="grow">${esc(j.nom)}</span><b>${j.score} pts</b></div>`).join('')}</div>
      <div><h3>Imposteurs du dernier tour</h3>${reveal.length ? reveal.map(j => `<div class="pl"><span class="av" style="background:${col(j.id)}">${esc(init(j.nom))}</span><span class="grow">${esc(j.nom)}</span><span class="tag red">${esc(j.camp)}</span></div>`).join('') : '<p class="help">Aucun.</p>'}</div>
    </div>${revealPratiquesHTML(g)}
    <div class="row" style="justify-content:center;margin-top:16px"><button class="btn green" data-a="g-rejouer">Rejouer avec les mêmes joueurs</button></div></div>`;
}

function carteHTML(g, j) {
  const G = g.etat, cfg = g.cfg;
  let h = '';
  const seSait = cfg.campVisibleSoi || cfg.imposteurSeSait !== false;
  if (cfg.campVisibleSoi) h += `<p class="camp">Votre camp : ${esc(j.camp)}</p>`;
  else if (seSait) h += `<p class="camp">${j.imposteur ? '🕵️ Vous êtes l’imposteur' : '👥 Vous faites partie de la majorité'}</p>`;
  if (j.imposteur && cfg.imposteursSeConnaissent && seSait) {
    const autres = G.joueurs.filter(x => x.enJeu && x.imposteur && x.id !== j.id).map(x => x.nom);
    h += autres.length ? `<p>Vos complices : <b>${esc(autres.join(', '))}</b></p>` : '<p>Vous êtes seul(e) imposteur.</p>';
  }
  if (!j.role) h += `<div class="center"><div class="emo">🫥</div><h3>Aucune carte</h3><p>Bluffez ! Écoutez les indices et restez crédible.</p></div>`;
  else {
    const cache = j.role.verdict && cfg.verdictVisible === false;
    const infoOK = !cache && (cfg.cartesInfo === 'tous' || (cfg.cartesInfo === 'majoritaire' && !j.imposteur));
    const vTxt = !j.role.verdict ? '' : cache
      ? '<p><span class="tag yellow">❓ Bonne ou mauvaise pratique ? À vous de juger</span></p>'
      : `<p><span class="tag ${j.role.verdict === 'bonne' ? 'green' : 'red'}">${esc(VERDICT_LAB[j.role.verdict])}</span></p>`;
    h += `<div class="center"><div class="emo">${esc(j.role.icone)}</div><h3>${esc(j.role.nom)}</h3><small>${esc(j.role.categorie)}</small>${vTxt}
      ${infoOK ? `<div class="info"><b>📇 Carte info</b><p>${esc(j.role.info)}</p></div>` : cache ? '<p class="help">L’explication sera révélée à la fin du tour.</p>' : '<p class="help">Pas de carte info pour vous.</p>'}</div>`;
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

function enregistrerVote(g, cible) {
  const G = g.etat, cfg = g.cfg;
  G.votes[G.votants[G.vIdx]] = cible;
  G.vIdx++;
  if (G.vIdx < G.votants.length) return;
  // Verdict collectif : une seule fois par tour, avant le dépouillement.
  if (cfg.verdictMode === 'collectif' && !G.revoteDone && G.cartes.imp && G.cartes.imp.verdict) G.phase = 'verdict';
  else depouille(g);
}

function startVote(G) { G.phase = 'vote'; G.votants = actifIds(G); G.vIdx = 0; G.votes = {}; }

function depouille(g) {
  const G = g.etat, cfg = g.cfg;
  const res = decideElims(countVotes(G.votes), cfg, Math.random, G.revoteDone, slotsVote(G, cfg));
  if (res.tie) {
    G.fixes = res.ids; G.votes1 = G.votes;
    G.tie = res.tie; G.phase = 'egalite'; G.log.push('Égalité entre ' + res.tie.map(id => G.joueurs[id].nom).join(' et ') + '.'); return;
  }
  const ids = (G.revoteDone ? (G.fixes || []) : []).concat(res.ids);
  G.elims = ids;
  jugerVerdict(G, cfg);
  if (sansElim(cfg)) {
    scoresPoints(G, cfg, ids);
    ids.forEach(id => { const j = G.joueurs[id]; G.log.push('Désigné : ' + j.nom + (j.imposteur ? ' (imposteur repéré)' : ' (pas l’imposteur)')); });
    if (!ids.length) G.log.push('Personne n’est désigné ce tour.');
  } else {
    applyElims(G, ids);
    roundScores(G, cfg, G.votes, ids);
    ids.forEach(id => { const j = G.joueurs[id]; G.log.push('Éliminé : ' + j.nom + (cfg.revelerCamp ? ' (' + j.camp + (j.imposteur ? ', imposteur' : '') + ')' : '')); });
    if (!ids.length) G.log.push('Aucune élimination ce tour.');
  }
  const impE = ids.filter(id => G.joueurs[id].imposteur);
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
    g.cfg = Object.assign(defaultsOf(DED), g.cfg);
    const deck = dedDeck(g), ctx = dedCtx(g);
    if (deck.length < 2) throw new Error('il faut au moins 2 cartes rôles dans l’onglet Contenu');
    const G = dedNewGame(g.cfg, names, deck, ctx);
    if (g.cfg.mjTournant) G.phase = 'preparation'; // nombre de manches + premier MJ
    else startTour(G, g.cfg, Math.random);
    return G;
  },

  vue(g) {
    const G = g.etat;
    const pct = Math.min(100, (G.tour / nbManches(G, g.cfg)) * 100);
    const titres = { preparation: 'Préparation', contexte: 'Carte contexte', roles: 'Distribution', indices: 'Indices', discussion: 'Discussion', vote: 'Vote', egalite: 'Égalité', verdict: 'Verdict', resultat: 'Résultat', devinette: 'Dernière chance', suite: 'Fin du tour', fin: 'Partie terminée' };
    let center;
    switch (G.phase) {
      case 'preparation': center = prepView(g); break;
      case 'contexte': center = ctxView(g); break;
      case 'roles': center = rolesView(g); break;
      case 'indices': center = indicesView(g); break;
      case 'discussion': center = discussionView(g); break;
      case 'vote': center = voteView(g); break;
      case 'egalite': center = egaliteView(g); break;
      case 'verdict': center = verdictGroupeView(g); break;
      case 'resultat': center = resultatView(g); break;
      case 'devinette': center = devinetteView(g); break;
      case 'suite': center = suiteView(g); break;
      default: center = finView(g);
    }
    return `<div class="row" style="margin-bottom:12px"><div class="grow"><b>Tour ${G.tour} / ${nbManches(G, g.cfg)}</b> · <span class="help">${titres[G.phase] || ''}</span></div><div class="bar" style="width:220px"><i style="width:${pct}%"></i></div></div>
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
      case 'g-prep-mj': G.mj = Number(el.dataset.id); break;
      case 'g-prep-go':
        if (G.mj == null) break;
        G.log.push('Partie en ' + G.nbManches + ' manche(s). Premier maître du jeu : ' + G.joueurs[G.mj].nom + '.');
        startTour(G, cfg, Math.random);
        break;
      case 'g-select': {
        const id = Number(el.dataset.t), sel = G.selection || (G.selection = []);
        const k = Math.min(choixParVotant(G, cfg), candidatsPour(G, cfg, G.votants[G.vIdx]).length);
        if (sel.includes(id)) G.selection = sel.filter(x => x !== id);
        else if (sel.length < k) sel.push(id);
        break;
      }
      case 'g-vote-multi': {
        const cible = (G.selection || []).slice();
        G.selection = [];
        if (!cible.length) break;
        if (cfg.verdictMode === 'individuel' && !G.revoteDone && G.cartes.imp && G.cartes.imp.verdict) { G.cible = cible; break; }
        enregistrerVote(g, cible);
        break;
      }
      case 'g-vote': {
        const t = el.dataset.t;
        const cible = t === 'pass' ? 'pass' : Number(t);
        G.selection = [];
        // Verdict individuel : demandé avec le premier vote (pas au second vote entre ex-aequo).
        if (cfg.verdictMode === 'individuel' && !G.revoteDone && G.cartes.imp && G.cartes.imp.verdict) { G.cible = cible; break; }
        enregistrerVote(g, cible);
        break;
      }
      case 'g-verdict': {
        const c = G.cible; G.cible = null;
        if (el.dataset.v === 'retour' || c == null) break;
        G.verdicts[G.votants[G.vIdx]] = el.dataset.v;
        enregistrerVote(g, c);
        break;
      }
      case 'g-verdict-groupe':
        G.verdictGroupe = el.dataset.v;
        depouille(g);
        break;
      case 'g-revote':
        G.revoteDone = true; G.candidats = G.tie.slice(); G.tie = null; G.selection = [];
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

  field(k, el, g) {
    if (k === 'note') g.etat.joueurs[Number(el.dataset.id)].note = el.value;
    if (k === 'manches') { const v = Number(el.value); if (Number.isFinite(v) && v >= 1) g.etat.nbManches = clamp(Math.round(v), 1, 30); }
  },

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
    const rep = { seuil: `1 imposteur, 2 à partir de ${c.seuilDeux} joueurs dans la manche`, fixe: `Fixe : ${c.nbImposteurs} imposteur(s)`, aleatoire: `Aléatoire : de ${c.aleatoireMin} à ${c.aleatoireMax}`, majorite: `Majorité / minorité : minorité de ${c.tailleMinorite}` }[c.repartition];
    const lab = k => { const it = itemOf(DED, k); const o = it.opts.find(x => x[0] === c[k]); return o ? o[1] : c[k]; };
    return [
      ['Joueurs', String(c.nbJoueurs)],
      ['Répartition', rep],
      ['Maître du jeu', c.mjTournant ? 'tournant (ne joue pas la manche), premier MJ et nombre de manches choisis au lancement' : 'non'],
      ['Élimination', sansElim(c) ? 'non : on joue aux points, le plus de points gagne (ex æquo : tous vainqueurs)' : 'oui'],
      ['Tours maximum', String(c.nbTours)],
      ['Durée max estimée', dedDuree(c) + ' min'],
      ['Carte contexte', c.contexte ? 'Oui' : 'Non'],
      ['Passages d’indices', c.passages + ' · ' + lab('ordre')],
      ['Temps', (c.tempsIndice ? c.tempsIndice + ' s / indice' : 'indices illimités') + ' · ' + (c.tempsDiscussion ? c.tempsDiscussion + ' s de discussion' : 'discussion libre')],
      ['Vote', (c.votePasser ? 'vote blanc autorisé' : 'vote blanc interdit') + ' · égalité : ' + lab('egalite')],
      ['Devinette', c.devinette ? 'oui' : 'non'],
      ['Carte de l’imposteur', lab('imposteurRecoit')],
      ['Verdict bonne / mauvaise pratique', c.verdictMode && c.verdictMode !== 'aucun' ? lab('verdictMode') + (c.verdictPourGagner ? ' · obligatoire pour gagner' : '') + (c.verdictVisible === false ? ' · cartes sans verdict' : '') : 'non'],
      ['Si temps limite', lab('victoireTimeout')],
    ];
  },

  check(g) {
    const c = g.cfg, w = [];
    if (dedDeck(g).length < 2) w.push('Il faut au moins 2 cartes rôles (onglet Contenu).');
    const jum = sujetsJumeaux(dedDeck(g)).length;
    if (c.imposteurRecoit === 'jumelle' && !jum) w.push('Mode pratique jumelle : aucun sujet n’a à la fois une bonne et une mauvaise pratique (5e colonne des cartes rôles). L’imposteur recevra une carte voisine.');
    if (verdictActif(c) && c.imposteurRecoit !== 'jumelle') w.push('Le verdict bonne / mauvaise pratique n’a de sens qu’en mode « pratique jumelle ».');
    if (c.verdictPourGagner && !verdictActif(c)) w.push('« Verdict pour gagner » est activé, mais aucun verdict n’est demandé.');
    if (c.imposteurRecoit === 'jumelle' && c.devinette) w.push('En mode pratique jumelle, la devinette est trop facile : l’imposteur connaît déjà le sujet.');
    if (c.imposteurRecoit === 'jumelle' && c.verdictVisible === false && c.campVisibleSoi) w.push('Le camp affiché sur la carte trahit le verdict (bienveillant = bonne pratique) : désactivez « Le joueur voit son camp ».');
    if (c.repartition === 'fixe' && c.nbImposteurs * 2 >= c.nbJoueurs) w.push('Avec ce nombre d’imposteurs, les imposteurs sont majoritaires dès le départ.');
    if (c.repartition === 'majorite' && c.tailleMinorite * 2 >= c.nbJoueurs) w.push('La minorité est aussi grande que la majorité.');
    if (!sansElim(c) && c.nbEliminations >= c.nbJoueurs - 1) w.push('Trop d’éliminations par tour.');
    if (c.mjTournant && c.nbJoueurs < 4) w.push('Avec le maître du jeu tournant, il faut au moins 4 joueurs (3 par manche).');
    return w;
  },

  simuler(g) {
    const deck = dedDeck(g), ctx = dedCtx(g);
    const st = { N: 1000, maj: 0, imp: 0, nul: 0, tours: 0, elims: 0, points: sansElim(g.cfg), manches: 0, imposteurs: 0, reperes: 0, exaequo: 0 };
    for (let i = 0; i < st.N; i++) {
      const G = dedSimuler(g.cfg, g.cfg.nbJoueurs, deck, ctx, Math.random);
      if (G.winner === 'majorite') st.maj++; else if (G.winner === 'imposteur') st.imp++; else st.nul++;
      st.tours += G.tour; st.elims += G.joueurs.filter(j => !j.vivant).length;
      st.manches += G.stats.manches; st.imposteurs += G.stats.imposteurs; st.reperes += G.stats.reperes; if ((G.winners || []).length > 1) st.exaequo++;
    }
    return st;
  },
  simDesc: 'Joue 1000 parties avec des votes aléatoires (les indices ne sont pas simulés).',
  simHTML(r) {
    const pct = x => (100 * x / r.N).toFixed(1) + ' %';
    if (r.points) return `<div class="gridcard" style="grid-template-columns:repeat(3,1fr)">
      <div class="cell">Imposteurs repérés<b style="display:block;font-size:22px">${(100 * r.reperes / Math.max(1, r.imposteurs)).toFixed(1)} %</b></div>
      <div class="cell">Parties avec ex æquo<b style="display:block;font-size:22px">${pct(r.exaequo)}</b></div>
      <div class="cell">Manches par partie<b style="display:block;font-size:22px">${(r.manches / r.N).toFixed(1)}</b></div></div>
      <p class="help" style="margin-top:8px">Votes au hasard : en vrai, les indices aident à repérer l’imposteur.</p>`;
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
      <span class="grow">${esc(j.nom)}${j.vivant ? '' : ' <small>(éliminé)</small>'}${G.mj === j.id && !G.fini ? ' <span class="tag yellow">MJ</span>' : ''}</span><b>${j.score}</b></div>`).join('')}</div>`;
  if (cfg.carnet) h += `<div class="card"><h3>📒 Carnet de notes</h3>${G.joueurs.map(j => `
    <details style="margin-bottom:6px"><summary><b>${esc(j.nom)}</b></summary>
    <textarea data-field="note" data-id="${j.id}" rows="3" style="margin-top:6px">${esc(j.note)}</textarea></details>`).join('')}</div>`;
  if (cfg.cartesInfo === 'tous' && !(cfg.verdictVisible === false && G.deck.some(r => r.verdict))) h += `<div class="card"><h3>📚 Fiches info</h3>${g.etat.deck.map(r => `
    <details style="margin-bottom:5px"><summary>${esc(r.icone)} ${esc(r.nom)}</summary><p>${esc(r.info)}</p></details>`).join('')}</div>`;
  h += `<div class="card"><h3>📜 Journal</h3><ul class="log">${G.log.slice(-30).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
  return h;
}

registerMoteur(DED);
