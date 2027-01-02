# Poste de pilotage administratif

Dans **Intelligence**, ouvrir la **Console de décision**. Les trois vues partagent
le même titre et la même entrée de menu, sous le sous-titre « Système de
pilotage industriel intelligent ».

- **Décider** (`/admin/fundraiser/pilotage`) ouvre le carrousel. Choisir
  **Espaces et suivi** pour filtrer les décisions par domaine.
- **À traiter** (`/admin/fundraiser/attention`) ouvre la liste complète,
  y compris les alertes à examiner sans commande disponible. Filtrer par type,
  priorité ou échéance, puis ouvrir la décision exacte ou le dossier concerné.
  Les anciens liens vers cette liste restent valides.
- **Prestations** (`/admin/fundraiser/campaigns`) permet de filtrer les
  engagements par état, canal et destination. Sélectionner une prestation
  pour examiner la préparation du dossier, une dispense ou une preuve.
  La production reste accessible dans la turbine Preflight.

Pour reprendre une liste filtrée après consultation du carrousel ou des prestations, choisir
**À traiter** dans la Console. Le retour conserve les filtres, la page et
l’éventuelle intervention ciblée. Changer de vue ne lance aucune commande.
Chaque vue charge ses propres données à l’ouverture.

Dans le rapport d’opérations, **Fiches attendues du commanditaire** compte les
dossiers payés en attente de leur première fiche. **Revues à faire par
l’administration** compte les dossiers admissibles dont la fiche est complète.
Chaque lecture ouvre sa liste filtrée dans **À traiter**. L’ancienneté part du
paiement pour la fiche et de la transmission ou de la complétion administrative
consignée pour la revue. Le rapport indique la plus ancienne attente datée et le
nombre d’anciennetés inconnues. La médiane utilise les étapes terminées dont les
deux dates sont connues et ordonnées, avec un échantillon par dossier pour la
dernière fiche connue. L’estimation ne reconstitue pas les cycles antérieurs.
La vue d’ensemble reprend les prestations ouvertes en retard et celles sans
échéance. Sous le total sans échéance, sélectionner le pictogramme du site Web,
de Facebook ou de LinkedIn affiche les prestations promises sur ce canal. Le
détail des prestations réalisées avec preuve reste dans le rapport.

Le dossier **À vous de décider** occupe désormais la largeur centrale. La barre
compacte conserve le titre, l'espace et la position de la décision. **Espaces et
suivi** ouvre les filtres, compteurs, Ma semaine, Apparence et Concentration dans
un panneau. Celui-ci regroupe le suivi de session, les espaces avec leur compteur et leur
sélection explicite, les raccourcis vers À suivre et Ma semaine, puis les
préférences d’affichage. Choisir un espace ferme le panneau et affiche sa file.
**File d’attente**, dans le bandeau de commandes, ouvre **À suivre**; choisir un
dossier ferme ce panneau. Échap ferme les panneaux et restitue le focus.
Les photos du dossier sont présentées ensemble avec leur statut et un aperçu agrandi.

Lorsque l’action `publication.approve` porte un blocage serveur, la commande A
devient **Voir l’état des publications** et ouvre la
[salle des moteurs](../technical/engine-room.md) avec `sponsorshipId` pour un
dossier unique ou `deliveryId` pour une publication collective. Le retour conserve
la décision exacte. La salle remplace le panneau de diagnostic, sans test de compte,
approbation ni publication à l’ouverture. L’approbation disponible conserve sa
confirmation habituelle.

Pour une commandite, **Approuver tout · A** prépare un plan natif de tous les médias
du dossier puis affiche leur liste avant la confirmation humaine. Les droits,
restrictions, versions et blocages existants restent applicables. Le serveur
vérifie le propriétaire du plan, le dossier et la version avant les mutations,
puis revalide l'inventaire exact sous verrou avant d'approuver la fiche. Un ajout,
retrait ou changement concurrent impose une nouvelle revue. Une photo ajoutée
après l'opération reste à examiner. **Désapprouver cette photo** permet une décision
N3 individuelle, sans retirer l'approbation de la fiche ou des autres photos;
les restrictions natives de diffusion restent applicables.

Les médias sont traités par le moteur existant avec un reçu durable par élément.
Une interruption peut conserver des approbations partielles : aucun succès global
n'est annoncé tant que la fiche et l'inventaire confirmé ne sont pas approuvés.
Le reçu de pilotage conserve la commande; le reçu média conserve le même identifiant
de requête. Réconcilier un résultat incertain avant toute nouvelle demande.
Une approbation ne lance pas une publication; l'exposition du site reste retenue.

La page utilise le cadre commun de l'administration : menu latéral, recherche,
langue et menu repliable sur mobile. Les espaces de pilotage sont des filtres
dans le contenu, sous le titre; ils changent la file sans quitter la page.
Une décision centrale, la file « À suivre » et les commandes contextuelles conservent
le parcours spécialisé. Les raccourcis du pilotage sont neutralisés lorsque
le focus est dans la navigation globale, le sélecteur de vue ou la recherche.
Relâcher la manette avant de reprendre une décision.

Dans le menu **Intelligence**, la **Vue d’ensemble** présente les indicateurs.
La **Salle des moteurs intelligents** donne accès aux turbines.
L’**Assistant** charge la file, la conversation et le résumé financier à la demande.
**Transparence** ouvre le bilan financier administratif.

**Registres et opérations** réunit les commandites, leur qualité, les contributions,
les factures, les dépenses, les publications et les courriels. Le titre
**Sécurité et gouvernance** ouvre la [Citadelle](admin-setup.md#citadelle).
Ses cartes et sa liste montrent les mêmes destinations selon les droits du
compte. Les liens directs du menu restent disponibles. Par exemple,
un lien vers le calendrier garde **Publications** sélectionné dans le menu.

Les compteurs avec un entonnoir appliquent un filtre au registre. Un second
appui retire ce filtre en conservant la recherche et les autres critères.
Ils permettent d’isoler les commandites en attente de revue, les contributions
de type commandite, les dépenses en brouillon ou un état de la file de courriels.
Les compteurs de commandites décrivent la page affichée. Les compteurs de
courriels couvrent toute la file et restent informatifs sur un lien vers un
message précis. Le total « En file ou en échec » ne garantit aucune relance.

Dans **Courriels**, le statut s’applique à toute la file avant la lecture de
150 messages au maximum. **Plus anciens** et **Plus récents** relisent les
pages sur le serveur. La recherche reste locale à la page affichée. Même si
elle ne trouve rien, on peut changer de page. Un changement de statut ramène
à la première page et conserve la recherche. Un lien vers un message précis
reste limité à ce message.

**Actualiser** relit la page courante. Pour voir les dernières arrivées ou
les changements d’état récents, revenir à la première page. Si la lecture
échoue, la position reste inchangée. Un refus d’accès efface les résultats,
la recherche et les positions mémorisées. Parcourir les pages ne relance
aucun courriel.

Sélectionner le destinataire ouvre le **Détail du courriel** en lecture seule.
Le panneau suit ce message dans la page chargée. Il distingue les tentatives
enregistrées de la limite automatique. Les dates de mise en file, de mise à
jour et, le cas échéant, d’envoi sont les seuls jalons disponibles. La date
du prochain essai indique quand le message devient admissible. Elle ne
garantit aucun envoi. Un envoi enregistré ne prouve pas la réception.

Si le résultat est inconnu, vérifier la preuve du fournisseur avant toute
décision. Le panneau signale une lecture périmée ou la disparition du message
après actualisation. Échap retourne à la liste sans perdre la recherche.

Sur une facture de commandite, les liens vers la contribution, l’accord,
les prestations et l’historique utilisent l’identifiant de la contribution
facturée. Ouvrir ces pièces ne déclenche aucune décision.

Dans **Factures**, la recherche porte sur les numéros de facture et d’avoir,
le nom du commanditaire et la référence publique. Elle se combine avec le filtre
des factures avec avoir ou dont le dernier envoi a échoué. Les totaux restent
ceux du registre chargé. **Réinitialiser** efface ces deux critères.

Le bouton **Précédent** du navigateur, utilisé directement depuis une pièce liée
dans le même onglet et la même session, retrouve les critères et la sélection
après une nouvelle lecture autorisée. La recherche reste en mémoire, hors de
l’URL et du stockage du navigateur. Si la facture n’est plus associée à la même
contribution ou a disparu, le détail reste vide jusqu’à une nouvelle sélection.

En cas de panne temporaire, **Transparence** signale que les derniers chiffres
affichés peuvent être périmés. Un refus d’accès ou un conflit de devises retire
ce bilan. Après expiration de session, la connexion conserve le chemin de retour.

La navigation et la carte affichent le nombre de décisions du carrousel avant
filtrage et pagination. Commandites compte les dossiers du registre et Factures
compte les factures émises. Les réponses privées de la file et du pilotage
exposent ces trois totaux dans `navigationCounts`. Un total absent (ancienne API)
ou inconnu reste indisponible. Les alertes de courriel et de publication
conservent leurs compteurs d’actions.

Sur petit écran, **Outils** regroupe les raccourcis de la barre supérieure
dans la Console, la Salle des moteurs et Publications. La recherche reste visible.
Dans **À traiter**, les compteurs indiquent les totaux avant filtrage. Choisir
une priorité conserve le type et l’échéance et revient à la première page.
Choisir la même priorité retire ce filtre. Les compteurs restent consultatifs
quand un lien cible une intervention précise.
Sur petit écran, **Filtres** déplie le type, la priorité et l’échéance. Une
adresse déjà filtrée présente les critères à l’arrivée. Les replier ne change
pas les résultats. Le nombre près du bouton indique les critères actifs.

Dans **Prestations**, la préparation concerne le dossier entier. L’état de
la prestation concerne uniquement la ligne sélectionnée. Une prestation peut
donc être dispensée alors que la préparation du dossier attend une approbation.
Une dispense ne constitue pas une preuve de livraison.
Après consultation du contenu, des contrôles ou des preuves, **Replier les
détails et revenir à la prochaine action** ramène le focus au résumé de la
prestation sélectionnée et conserve la liste filtrée.

Dans **Décider**, la confirmation **Approuver tout** présente le nombre de
médias puis une ligne par candidat avec sa miniature, son nom, son statut et
les droits ou restrictions disponibles. Relire l’ensemble avant de confirmer.
Échap permet de quitter la confirmation sans envoyer de commande.

Pour examiner un moteur ou une destination, utiliser **Accès direct aux moteurs
et destinations**, puis **Examiner**. Le sélecteur reprend les destinations du
périmètre observé. Échap referme l’inspection et ramène au bouton d’ouverture.

Dans la **Salle des moteurs intelligents**, sélectionner **Préparation Preflight**
pour consulter l’état du service et le diagnostic. La turbine donne accès à
**Mon comptoir**, **Recette locale**, **Propositions (toutes)** et **Parcours et
preuves**, y compris en lecture seule. Pour une commandite précise, elle propose
aussi la préparation éditoriale du dossier. Les liens directs vers
`/admin/fundraiser/preflight` restent valides. L’onglet et les filtres du
comptoir sont conservés dans l’URL. Le comptoir réutilise les prestations promises
Funding et leurs preuves qualifiées. **Examiner** ouvre l’examen ciblé.
Cet examen et l’atelier de publication évitent la lecture de la liste des
propositions. L’état du rattachement Preflight reste explicite, sans
approbation ni publication implicite. Voir le [workspace](../technical/preflight-workspace.md).
La consultation reste ouverte aux lecteurs; la recette locale permet aux
opérateurs et propriétaires de lancer un dossier synthétique et de suivre ses
six étapes, jusqu’à une préparation à examiner par une personne autorisée.

Un rappel de créneau, lot ou brouillon sans livraison renvoie à son dossier ;
il ne propose pas une décision de modération pour `publication_delivery`.
Une livraison réelle conserve son panneau lié à son identifiant exact.

La carte d'état du traitement automatique est un lien **Ouvrir les réglages**
vers `/admin/fundraiser/publications/automation?settings=feeds`, avec la section
des connexions et cadences dépliée. Ce raccourci ne change aucun réglage.
Le propriétaire peut activer ou arrêter le moteur sur cette page avec le bouton
On / Off; les réglages des destinations restent distincts. Voir le
[runbook de publication](publication-automation.md) pour les conditions d'activation.

La vue d’ensemble affiche les décisions à examiner dans l’espace sélectionné et
les décisions traitées pendant la visite. Ce dernier compteur est local et repart
à zéro au rechargement; il ne constitue pas un historique d’activité.
Les ouvertures de dossiers restent consultables dans le menu secondaire.
Les espaces disposent de repères colorés et nommés.
Les transitions et animations respectent la préférence de mouvement réduit.

Dans **Publications**, ouvrir **Lots publiés ou annulés** sous les prochains
lots pour consulter les mises à jour les plus récentes en premier. La recherche
par identifiant ou réseau et le filtre d’état portent uniquement sur les lots
chargés. Le registre est partiel et en lecture seule. Un lot annulé indique sa
dernière mise à jour. Pour un lot publié, une date de publication manquante
reste inconnue, même si une date avait été planifiée.

**Ma semaine**, dans **Publications** à `/admin/fundraiser/publications/programme`,
regroupe briefing, session de cinq minutes, calendrier proposé,
répétition générale, variantes de texte, préférences éditoriales et solutions
aux incidents. Les contrats, la migration 025 et les limites sont décrits dans
le [runbook éditorial](editorial-programme.md).

La [Vue d’ensemble P01](../OpenG7-Funding-Codex-Kit-v1.0/mockups/P01-overview.png)
occupe l’espace entre la navigation, la barre supérieure et les outils de consultation.
Sur ordinateur, les indicateurs et « À surveiller » se lisent directement sur le
territoire. La liste présente les mêmes lieux, compteurs, liens et sélection.
Elle s’ouvre en premier sous 66 rem. Sur ordinateur, les commandes de vue et de
zoom occupent le bas de la carte pour dégager les stations. La navigation garde
la palette choisie par la personne. Les boutons règlent le zoom de 100 à 200 %.
Le pourcentage rétablit la vue initiale. Dans la carte, les flèches déplacent la
vue agrandie et Tab parcourt les stations. Entrée ouvre la fiche du lieu et place
le focus sur sa destination. Échap revient au lieu.

En Liste, les six unités numérotées forment une chaîne de lecture. Les parcours
peuvent avancer en parallèle. Entrée ou Espace déplie les faits de l’unité sur
place. Un second appui la replie. Échap rend le focus à l’unité. Passer de la
Liste à la Carte conserve la sélection. Dans la salle des moteurs, les quatre
turbines ouvrent leur espace de production. La simulation dispose d’un accès
distinct. L’activité de chaque turbine se consulte dans sa salle.

Les compteurs de la file portent sur les actions, qui peuvent se recouper. Les
factures émises et les diffusions du journal portent sur la journée de Toronto
indiquée. Les échecs de courriel concernent tous les modèles. Les fiches au
statut publié et les prestations réalisées avec preuve ont leur propre compteur.
Les volumes par turbine, les confirmations de remise des factures et le nombre
total d’engagements enregistrés ne figurent pas dans les lectures de P01.

Les six stations reprennent les espaces accessibles à toute session. Les canaux
de diffusion de P01 sont regroupés dans les dossiers et le registre des
publications. La station Turbines donne accès à Preflight et au calendrier
éditorial. Les prestations et leurs preuves restent consultables depuis Publications.
Le paysage et les conduites situent les étapes. Les compteurs proviennent de la
file lue par l’administration. Une couverture incomplète masque les compteurs.
Les lieux restent accessibles. Une intervention consultable dans la file apparaît dans le compteur de la console
lorsqu’une carte de décision lui correspond.

Le bandeau affiche le brut encaissé dans la devise sélectionnée, les prestations
restant à livrer, les décisions à prendre et les prestations réalisées avec preuve
qualifiée. Ces libellés précisent les mesures disponibles pour les engagements,
décisions et livraisons de la maquette. Les lectures de plus de cinq minutes
portent une mention de fraîcheur. Un compteur connu à zéro garde sa valeur.
Les montants par devise, les tendances, les échéances, les dossiers exclus,
les synthèses et l’activité se consultent dans le panneau des indicateurs.

Le panneau **Indicateurs du fonds** regroupe quatre cartes sur deux colonnes
et passe à une colonne lorsque sa largeur utile atteint 40 rem. Le brut et le net
partagent un sélecteur de devise. La méthode de calcul donne accès aux frais,
aux remboursements, aux litiges et aux séries. Le compteur de commandites porte
sur les dossiers payés, toutes devises confondues. Le compteur de publications
porte sur les fiches actives par commandite, cible et canal. Sa source ne fournit
aucun historique de comparaison. Le lien Turbines ouvre le moteur de publications.

La progression des prestations rapporte les réalisations avec preuve à la somme
de ces réalisations et des prestations encore ouvertes. La barre apparaît si
cette somme est positive. Les onglets **Indicateurs**, **Opérations** et **Activité** partagent
le même tiroir. Les flèches parcourent les onglets, Début et Fin sélectionnent
les extrémités. Le raccourci d’activité sur la carte ouvre directement le journal.

**Actualiser l’onglet** relit les deux sources des indicateurs, la synthèse des
opérations ou le journal, selon la sélection. Changer d’onglet réutilise les
lectures en mémoire. Le pied donne accès à la date, à la couverture, à l’état et à
la reprise de chaque source. Pour la synthèse, la date de réception dans le navigateur
et l’horodatage du registre renvoyé par l’API sont affichés séparément. Les autres
blocs fournissent leur date d’observation. Une erreur de lecture transitoire marque les valeurs
conservées comme périmées. Un refus d’accès retire les données concernées.

Les cartes d’opérations affichent la répartition lorsque la somme des trois
statuts correspond au total positif renvoyé pour la revue ou les fiches actives.
La Console de décision et les turbines restent les destinations des interventions.
Les six compteurs du journal suivent la journée civile de Toronto. La chronologie
affiche les huit derniers événements disponibles, y compris les jours précédents.
Une demande d’informations mise en file témoigne de sa préparation. Seule une
source de remise pourrait confirmer sa livraison. Un compteur inconnu reste
indisponible. Le message de journée vide exige six zéros et une couverture complète.
Les accents de la palette P01 concernent le thème Nuit.

La supervision technique ouvre les diagnostics de parcours, les contrôles des
services et les événements Stripe. Les liens des registres ouvrent directement
le diagnostic correspondant. Les décisions humaines restent dans leurs espaces
autorisés.

**À traiter** conserve l'ensemble des interventions. Ses liens de revue de
commandite et de reprise de courriel ouvrent la décision exacte dans le pilotage,
avec retour à la file filtrée. Les autres liens rejoignent leur écran métier.
Une décision résolue, inaccessible ou indisponible n'est jamais remplacée par la
première carte : un état explicite propose le dossier et le retour à la file.
L’Assistant conserve les questions générales, les synthèses à la demande et la
préparation depuis un dossier. Il ne présente plus de file générale : le lien
**Ouvrir À traiter** rejoint la file propriétaire. Les liens directs existants vers
une intervention restent utilisables pour sa préparation. Son entrée demeure
dans la navigation principale.
La file centrale du pilotage conserve les décisions dotées d'actions, y compris
leurs blocages. Les alertes d'investigation restent dans À traiter et les dossiers;
une incertitude de livraison y conserve son lien exact, sans relance proposée.

## Mon profil et aide

En bas du menu, **Mon profil** permet de consulter la session et de régler
l’affichage sans quitter le dossier. **Échap** revient au bouton d’ouverture.
Le nom, le rôle et l’échéance proviennent de la session nominative courante.
Une session par jeton n’affiche aucune identité supposée. Le changement de
session ferme le panneau. **Déconnexion** utilise le même parcours que le menu.

**Sécurité de mon compte** ne donne aucun accès aux autres comptes. La réponse
de session ne fournit ni état MFA individuel ni lien de gestion du mot de passe.
Pour un compte nominatif, ces opérations relèvent du fournisseur d’identité.
La gestion des accès reste dans la [Citadelle](admin-setup.md#citadelle).

**Mes préférences** réutilise le choix de langue et les réglages d’apparence
décrits ci-dessous.
**À propos de l’application** indique la version du paquet Web. Lors d’un
changement de version, maintenir la valeur affichée en accord avec
[`apps/funding-web/package.json`](../../apps/funding-web/package.json).
Le test du profil compare le numéro affiché à celui du paquet.

**Aide et documentation** ouvre le même panneau depuis le menu et le profil.
Le guide administratif reste dans le dossier courant lorsqu’il est disponible.
L’index public de `/support#resources` et `/en/support#resources` filtre les
titres et descriptions dans le navigateur. Sur la page de soutien, la recherche
affiche directement les résultats. La liste complète peut aussi se déplier sans
JavaScript. Depuis l’administration, les liens
ouvrent un autre onglet sans référence de dossier ni URL de retour. Les liens
de confidentialité et de commandite pointent vers les sections de la politique
en vigueur. L’index n’enregistre aucun consentement.

## Apparence et concentration

Le bouton **Apparence** (icône de palette, près du choix de langue) ouvre les
préférences sans quitter le dossier. Dans la Console de décision, il rejoint
le panneau de l’espace de suivi et conserve les commandes de la manette.
La touche Échap ramène le focus au bouton d’ouverture. La Salle des moteurs
intelligents garde sa palette immersive et masque ce raccourci.

Les six aperçus permettent de choisir OpenG7 Premium Light (par défaut),
Nuit OpenG7, Graphite, Fonds des Bâtisseurs (`builders`), Princesse Samara
(`samara`) ou Le Royaume (`kingdom`). La palette s’applique au cadre et au
contenu des pages qui partagent la présentation admin. Elle est conservée après
un changement de page ou un rechargement. Les densités Confort et Compact
s’appliquent uniquement au pilotage.
**Suivre le thème du système** alterne entre Premium Light et Nuit OpenG7 selon
la préférence de l'appareil, y compris lorsqu'elle change hors du pilotage.
Quand cette option est active, le panneau nomme la palette manuelle
qui sera rétablie en la désactivant.

**Réduire les animations** se trouve sous la densité, avant les palettes.
L’option réduit aussi les transitions et les effets du guide et de la Salle
des moteurs. Si l’appareil demande déjà une réduction, elle reste active
même quand la case est décochée.

L'identifiant clair enregistré `mineral` est conservé. Les fondations et les
primitives sont décrites dans le [design system](../development/css-frameworks.md#openg7-premium-light--design-system-v1).

Ces préférences sont locales au navigateur (`openg7.pilotage.appearance.v1`),
communes aux comptes sur cet appareil et synchronisées entre ses onglets,
même hors du pilotage. Chaque onglet relit le choix enregistré à réception
d’une notification, même tardive. Effacer le stockage de session ne change
pas ce choix. Retirer la préférence locale rétablit les valeurs par défaut.
Elles ne contiennent aucun dossier ni secret. Un script chargé avant Angular
applique la palette enregistrée avant le rendu de la page. Un stockage bloqué
est signalé dans le panneau; le choix reste utilisable pendant la visite.

**Concentration** masque navigation globale, indicateurs et outils secondaires
pour agrandir le dossier. **Afficher la file** rétablit les décisions suivantes;
**Quitter la concentration** reste accessible pendant le défilement.
L'entrée et la sortie conservent la sélection. Les changements d'apparence,
y compris système, ne rechargent pas les dossiers et préservent les saisies.
La concentration revient au mode normal après rechargement.

La palette du Pilotage utilise le controller partagé. Le layout réserve une palette à droite
dès 1440 pixels CSS et 700 pixels de hauteur, reliée au bandeau inférieur par une
coque décorative CSS continue. La grille réserve les deux zones, sans recouvrir
le dossier; le bandeau passe aussi sous la navigation latérale. Les dimensions
sont de 12rem et 5rem, puis 15rem et 5,5rem dès 1760 × 800 pixels CSS.
La palette est rétractable; son bouton conserve le focus et son ouverture
ne déclenche aucune commande. Le bandeau reste utilisable pendant la rétraction.
Le guide flottant réserve la largeur de la palette et la hauteur du bandeau.

Entre 1280 × 650 et le format complet, le bandeau mesure 4rem et les décisions
reprennent leur disposition classique sous le dossier. Sous ces seuils, ou avec
le simulateur ouvert, le bandeau disparaît et les actions classiques restent
accessibles même après une rétraction. Sur mobile, la coque est absente.
1920 × 1080 à 125 % correspond généralement à environ 1536 × 864 pixels CSS,
avec une hauteur utile réduite par le navigateur : mesurer le viewport effectif.

Le radial expose les quatre intentions existantes : accepter, refuser, modifier,
détails. Le bandeau propose accueil, décision précédente/suivante, dossier complet,
file et diagnostic manette. Aucun historique ou gestionnaire de documents
universel n'est simulé. Les vrais boutons conservent la préparation automatique,
les profils Gamepad réaffectés et les confirmations métier; aucun raccourci de
remboursement ou d'envoi de courriel n'est ajouté au catalogue du Pilotage.
Les raccourcis configurés restent affichés sans manette; l'état matériel reste
indiqué séparément. Menu/View/Y gardent leurs fonctions existantes.

Tab parcourt les contrôles HTML dans l'ordre du document. Les flèches parcourent
verticalement le radial et horizontalement le bandeau; Droite depuis le radial
rejoint le bandeau, Haut depuis le bandeau revient au radial. Bas depuis le dernier
contrôle radial rejoint aussi le bandeau. À la manette, A active le contrôle
focalisé et B depuis le bandeau revient au radial sans préparer de refus.
LB/RB changent de décision hors dialogue. Un changement de zone ou de cible
impose le retour au neutre. Les panneaux ouverts conservent leur priorité.
Lorsqu’un tiroir partagé est ouvert, l’ordre effectif d’ouverture des dialogues
natifs conserve la priorité du panneau supérieur, y compris du clavier de manette.
Une tentative de focus vers un panneau inférieur restitue le dernier contrôle
disponible du panneau supérieur ; sa fermeture retrouve le déclencheur du parcours.
Les intentions différées sont revérifiées contre la cible et sa version;
accueil et diagnostic gardent un contexte de workspace même lorsque la file est vide.
Le stick droit fait défiler l'espace de travail ou le panneau ouvert.
La coque et ses raccords restent décoratifs, sans Canvas, WebGL, flou de fond ni
animation permanente; les contrôles natifs partagent le même composant générique.
Le texte d'une décision reste entier dans cet espace, sans défilement imbriqué.
Apparence garde la priorité du panneau et impose le retour au neutre après
chaque choix; aucune préférence ne déclenche une commande métier.

Le controller partagé propose aussi les états explicites fermé (`closed`), aperçu
(`peek`) et ouvert (`open`) pour les fiches de préparation. Les actions restent
masquées hors de l'état ouvert, y compris sur mobile; le bouton d'ouverture reste
accessible. Chaque surface possède son identifiant et son propriétaire de focus.
Sélectionner un élément, ouvrir ses commandes et activer une intention sont trois
gestes distincts. Les panneaux métier gardent la priorité et leurs confirmations.

## Guides interactifs

### Explorer les six parcours en navigation libre

Le rendu historique **Explorer les parcours** reste compatible avec les repères
déjà mémorisés, mais son sélecteur est retiré du menu du Guide administratif.
Dans ce rendu, choisir librement un parcours puis une étape numérotée, ou utiliser
**Étape précédente / suivante**. Le guide décrit l’action, son résultat attendu
et son emplacement actuel.
Les parcours couvrent l’accord, la préparation, l’autorisation, la livraison,
la fiche publique et le suivi historique manuel. Le volet **Emplacement actuel /
Organisation proposée** présente encore des pistes futures marquées à réaliser,
également consignées dans le [blueprint du Guide](../development/admin-guide-blueprint.md).
Leur présence ne signifie pas que l’organisation proposée est livrée.

Sur l’onglet Publication d’un dossier, chaque étape met ses repères réels en
surbrillance et ouvre seulement les volets de lecture nécessaires. La page reste
utilisable : aucun voile modal ni clic automatique sur une commande métier.
Une zone absente selon les droits ou l’état du dossier est indiquée sans faux
repère ; toutes les étapes restent consultables. Les tiroirs de publication et
les confirmations s’ouvrent volontairement dans leurs écrans habituels et gardent
leur priorité. Fermer le tiroir permet de poursuivre la comparaison dans le guide.

**Arrêter le parcours**, réduire le guide ou changer de page retire la surbrillance.
Le parcours, l’étape et la pause sont des préférences personnelles mémorisées sans
faits de dossier, texte d’accord ni décision métier. Le lien vers Publication ne
reprend qu’un identifiant de dossier valide et l’onglet ; il ne transmet aucun
paramètre de composition ou d’autorisation. Le guide réutilise le halo et le
défilement accessibles existants, avec respect de la réduction des mouvements.

<a id="mode-guide-dans-ladministration"></a>

<a id="mode-guidé-dans-ladministration"></a>

### Guide administratif

Le bouton **Guide**, dans la barre commune, ouvre toujours **Découvrir**, même
depuis une autre rubrique du guide ou après sa réduction. Il ne lance aucune
vérification de lot et n'affiche ni cloche ni compteur de dossiers. Le focus rejoint
**Découvrir** après ouverture. Le bouton **Guide administratif**, sous la barre
commune, est retiré de toutes les pages administratives. L'ouverture passe par
**Guide** dans la barre commune ; réduire le panneau y rétablit le focus lorsque
celui-ci était dans le guide, ou vers le contenu si la barre est masquée en
concentration. Les commandes
de réduction restent disponibles dans le panneau ouvert, qui accompagne les
20 rubriques administratives authentifiées. Son menu présente **Découvrir**, puis **Prestations**,
avec leurs libellés visibles. Les sélecteurs **Suivi d’un paiement**,
**Préparation des dossiers** et **Explorer les parcours** sont retirés du rail.
Leurs rendus contextuels et repères historiques restent compatibles :
**Suivre ce paiement**, depuis Contributions, conserve son accès métier. La
préparation par lot reste accessible depuis ses repères historiques et ses
commandes explicites. La rubrique courante reste affichée dans
ces rendus contextuels. Le rail devient une grille sur petit écran ; il défile avec le contenu
lorsque la hauteur est limitée. Sur mobile, le panneau réserve l'espace de la
barre commune pour laisser le bouton **Guide** accessible ; sa hauteur respecte
aussi l'espace réservé au controller ou au simulateur.

**Découvrir** charge à la demande le module d’actualités et d’inspirations dans
la zone à droite du menu. Il présente le journal synthétique, les repères, les
ressources, les compteurs détaillables et le briefing de lecture. Le bandeau,
les commandes de réduction et de placement, le rail et le défilement restent
ceux du guide ; le module injecté ne recrée pas une fenêtre ou un `main`.
Sa [référence propriétaire](../../apps/funding-web/src/app/features/funding/activity-hub/README.md)
décrit les données fictives, les scénarios et les limites. Aucune API métier ni
télémétrie globale des utilisateurs n’est ajoutée par cette injection.

L’instance reste montée et masquée lorsqu’on choisit **Prestations**, un rendu
contextuel ou qu’on réduit le guide. Retrouver **Découvrir** conserve lectures,
favoris, filtres et briefing de la visite. Ses détails modaux se ferment quand
le module devient invisible. Le chargement initial ne déplace pas le focus
depuis le contrôle Découvrir. Une déconnexion ou un changement de session détruit
l’instance, réinitialise les essais et ignore les chargements tardifs.

**Prestations** affiche la démonstration complète dans la zone à droite du menu
du guide, avec sa liste de dossiers, ses étapes et son éditeur. Le composant est
chargé à la demande ; la rubrique administrative, son URL, ses paramètres et son
contenu restent en place. Sur petit écran, la disposition se réorganise dans le
panneau. Les changements de page et les filtres de la démo restent en mémoire
dans cet espace, sans navigation administrative ni opération métier.

La visite automatique est **temporairement désactivée** : les commandes Play,
Pause et Arrêt sont masquées, sans empêcher la navigation manuelle dans Prestations.
Le code et la cadence restent conservés pour une réactivation ultérieure dans la
[configuration du guide](../../apps/funding-web/src/app/features/funding/config/admin-guide-features.ts).

Une fois réactivé, **Play** ouvre le premier dossier synthétique et parcourt
les 26 étapes de sa mission. Depuis l'accord, la visite ouvre le lien de la
prestation Web, consulte sa visibilité, revient aux prestations promises et ouvre
le lien Facebook. Elle poursuit le contenu et son aperçu, l'autorisation, la
publication et son résultat, les preuves et l'historique. Ces deux cartes de
prestations sont également accessibles au clavier ; un clic manuel suspend la visite.
Chaque écran reste affiché 20 secondes ; l'historique termine la visite, sans
boucle. **Pause** conserve l'étape et le délai restant ; **Play** reprend ce scénario
sur le premier dossier, même après un changement manuel de dossier. **Arrêt**
revient au résumé du premier dossier et réinitialise la visite sans effacer les
brouillons. Revenir à Découvrir, réduire le guide, masquer l'onglet, ouvrir un
dialogue ou intervenir dans la démo suspend la visite. La reprise reste volontaire ;
une fin de session détruit son timer. Le parcours consulte les écrans sans
enregistrement, approbation ou envoi automatique, ni prestation déclarée accomplie.
Son
[contrat public](../../apps/funding-web/src/app/features/funding/service-delivery/README.md#accès-depuis-le-guide-administratif)
est décrit dans la référence de la feature Prestations.

Depuis Découvrir, **Prestations** retrouve cet espace tel quel ; un lien de
dossier synthétique transmet sa cible au contrat public `openDossier()` après
chargement si nécessaire. Seuls les trois dossiers de démonstration sont
acceptés. Les brouillons séparés par dossier sont conservés. L’URL de la rubrique
hôte, sa recherche et son fragment restent inchangés ; une ouverture volontaire
dans un autre onglet conserve l’URL autonome de la démo.

La fenêtre garde les mêmes dimensions entre les onglets ; seul son contenu
défile. Sa taille reste limitée à l'écran et à l'espace réservé aux manettes.

Revenir à **Découvrir** ou réduire le guide masque l'espace sans détruire ses
brouillons ; sa réouverture retrouve la page et les saisies. Quitter réellement
la rubrique administrative demande confirmation si la démo contient des saisies
locales. Une sortie annulée les conserve ; le rechargement et la fermeture du
navigateur gardent leur avertissement natif. L'accès direct à `/demo/prestations`
reste disponible comme démo autonome, avec ses propres brouillons.

La bannière et le portrait princesse/lion sont décoratifs, masqués aux technologies
d’assistance et réduits sur petit écran. Les anciens repères sauvegardés ne
rétablissent pas l’ancien parcours de découverte ni son focus. Les deux espaces
conservent leur état de visite lorsqu’ils sont masqués. Les lectures et favoris
de Découvrir ne constituent pas des brouillons métier et ne demandent aucune
confirmation de départ supplémentaire.

Les rendus contextuels conservent leurs contrôles et leurs repères. Le contour
et le halo dorés, le défilement vers les zones de travail et la réduction des
mouvements restent applicables à ces parcours. Ouvert, le guide flotte dans une
carte ombrée. **Placer en haut / Placer en bas** déplace la carte pour dégager la
lecture ; les panneaux de confirmation conservent leur priorité. La carte reste
accessible en Concentration. La réduire puis la rouvrir conserve le contexte.

Un échec de chargement différé propose **Réessayer le chargement** dans la carte.
Ce réessai conserve les repères et ne démarre pas de passage.
Il est borné à trois tentatives sur les fichiers de l’application. Une erreur
non récupérable localement invite à recharger la page.

**Parcours du paiement** suit le travail restant sur un paiement précis. Depuis
**Contributions**, **Suivre ce paiement** ouvre ce mode dans la carte flottante.
Un dossier ouvert propose aussi de le suivre. Changer de rubrique ou ouvrir un
autre dossier ne remplace pas le paiement suivi ; ce remplacement est volontaire.
La carte présente une seule prochaine action, son motif et, à la demande,
l'ensemble des étapes. **Ouvrir la prochaine étape** relit les faits du serveur
avant de rejoindre l'écran habituel. Si la recommandation a changé, la carte
présente la nouvelle situation et laisse décider à nouveau. Aucune opération
métier n'est réalisée par cette navigation.

`GET /api/admin/payment-journey?contributionId=<uuid>` (alias `/admin`) exige
la session administrative et un UUID explicite unique ; les autres paramètres
sont refusés. La réponse privée `no-store` contient `status` (`ok`, `not_found`,
`unavailable`), `generatedAt` et `journey`. Ce dernier est nul si la lecture
ne peut pas aboutir ; sinon il expose les jalons, leur compte et `next`.
Son état est `complete`, `action_required`, `waiting` ou `blocked` ; `next` est
nul seulement si toutes les étapes requises sont réglées. Les faits sont lus
dans une transaction cohérente en lecture seule. Les méthodes autres que GET
renvoient 405 et n'exécutent aucune opération.

Le parcours constitue une console de travail : les étapes de publication
précisent la responsabilité administrative ou celle de la plateforme. Une
publication autorisée programmée, en cours ou en reprise automatique prévue
reste en attente des faits serveur ; le guide permet de les actualiser sans
demander une attestation manuelle de livraison ni rouvrir sa préparation.
Une décision humaine encore nécessaire ailleurs dans le dossier reste proposée.
Le succès réel enregistre automatiquement la preuve du passage correspondant ;
un résultat incertain exige sa réconciliation avant un nouvel envoi.

Le soutien personnel ne crée aucune contrepartie de commandite : sa confirmation
et les éventuels incidents ou communications constituent son suivi. Pour une
commandite, les jalons portent sur paiement, identité, médias, revue, facturation
et publication, selon l'offre acceptée et les faits du dossier. Les remboursements,
avoirs, erreurs Stripe, échéances et incidents de publication peuvent demander
une intervention avant la clôture. Un jalon non requis compte comme réglé.
La réalisation d'une contrepartie exige la preuve qualifiée prévue par son contrat ;
un statut historique « publié », un essai simulé ou une visibilité actuelle ne
constitue pas cette preuve. Paiement, consentement, revue et publication restent
distincts. Les confirmations et droits habituels s'appliquent dans leurs écrans.

**Faire une pause** garde l'identifiant du paiement. **Reprendre ce paiement**
relit les faits et les droits avant d'afficher la suite, y compris après un
rechargement. **Vérifier les faits** permet une nouvelle lecture ; les mutations
administratives confirmées et les changements de page actualisent aussi le
parcours actif. Pendant une vérification ou après une erreur, les anciennes
étapes et une ancienne fin ne sont pas présentées comme actuelles. Le message
**Parcours à jour** vient des faits serveur ; une nouvelle information peut
rouvrir une étape.

Seuls l'activation, le mode choisi, le repère de découverte, l'UUID du paiement
et sa pause ainsi que le parcours exploré, son étape et sa pause sont mémorisés
dans ce navigateur, par compte OIDC,
dans la clé `og7-admin-guidance:v1:<compte>`. Aucun statut de paiement, référence,
résultat d'action, contenu de dossier, saisie ou information de santé n'est conservé.
Le mode token partage ces repères entre ses utilisateurs. Les anciens repères de
découverte restent acceptés pour compatibilité, sans rétablir l’ancien parcours.
Les lectures et favoris du module Découvrir restent en mémoire dans son instance
et ne sont pas ajoutés à cette clé. Un stockage bloqué conserve les préférences en mémoire pendant la
visite ; les autres modes affichent sa limite. Un effacement refusé reste signalé
dans le cadre commun du guide.

La recette UI `admin-guidance.spec.ts`, avec réponses API interceptées, couvre les modes du guide, les comptes,
révocation, stockage indisponible ou corrompu, absence de commande métier,
FR/EN, clavier, mobile, concentration et présence dans les 20 rubriques. Elle
vérifie aussi reprise d'un paiement, erreurs, réponses tardives, remplacement
volontaire du dossier et recommandation devenue obsolète. Cette recette UI ne
prouve pas à elle seule le traitement financier ou la réalisation des engagements.
Les recettes `personal-contribution-acceptance.spec.ts` et
`sponsorship-tiers-acceptance.spec.ts` exercent Checkout, API et PostgreSQL jetables,
avec fournisseur de paiement simulé. Elles couvrent le soutien personnel et,
pour la commandite, une réalisation Web justifiée, ainsi que les parcours restant
incomplets sans consentement ou avec publication sociale seulement simulée.
Leur définition ne remplace pas le résultat d'une exécution et ne qualifie aucune
publication ou paiement de production.

<a id="mode-automatique-de-rapprochement"></a>

La [préparation privée bornée par API](../technical/admin-automatic-runs.md#bounded-private-preparation)
est une capacité distincte et explicitement choisie : un dossier, une expiration
et un plafond de brouillons, avec les droits et reçus du portefeuille. Elle ne
démarre pas depuis le guide, ne remplace pas les accusés de lecture de ce mode
et ne confère aucune autorisation de diffusion. Son arrêt et sa réconciliation
réutilisent les commandes natives décrites ci-dessous.

### Préparation des dossiers par lot

La commande **Vérifier un nouveau lot**, dans **Suivi du lot** de la préparation
contextuelle, lance une vérification du lot de paiements confirmés. Le bouton
**Guide** de la barre commune ouvre uniquement **Découvrir**. Le serveur fige la liste des dossiers,
leurs références, montants et devises ; chaque dossier est ensuite relu à partir
du paiement, de l'offre enregistrée, des obligations et de leurs preuves.
Les quantités et les publications promises doivent toutes être présentes. Les devises
restent séparées. Le soutien personnel ne crée aucune contrepartie commerciale.

Le carrousel affiche une seule **Fiche de préparation** à la fois. Sa position dans
la liste figée est distincte du nombre de dossiers examinés par le serveur.
Sur écran étroit, les numéros tiennent dans une ligne défilante et le bouton
d'actualisation partage cette ligne. Le compteur de vérification se consulte
dans le suivi du lot, pour préserver la place de la fiche.
**Précédent**, **Suivant** et **Actualiser** consultent les faits actuels, y compris
ceux d'un dossier pas encore examiné ; ils ne lancent aucune préparation,
n'accusent réception d'aucune lecture et ne reprennent pas la vérification du lot.
La fiche présente paiement, offre acceptée, contrôles, autorisations, brouillons
privés, contenu à relire et éléments manquants. Les liens ouvrent les écrans
propriétaires pour compléter le dossier.

La préparation propose **Fiches** par défaut. **Suivi du lot** et **Autre préparation**
sont des vues accessibles sur demande ; leurs composants restent montés pour
conserver la fiche consultée, le contrôle sélectionné et les saisies. Rejoindre
une autre rubrique pendant une préparation ciblée conserve la vue choisie dans la
session ; la déconnexion efface ce choix. Changer de vue ne démarre, ne suspend et
ne reprend aucun traitement, et ne confirme aucune
lecture. Rejoindre le suivi relit le rapport serveur sans relancer le lot ; pendant
un passage actif, le point de lecture en mémoire reste conservé.

Un indicateur compact apparaît hors du suivi lorsqu'un lot reste à vérifier,
attend une lecture ou rencontre une erreur. **Rejoindre le suivi** ouvre ses
commandes, son bilan et son rapport durable. Un point de lecture arrivé pendant
la consultation d'une fiche n'ouvre pas le suivi et ne déplace pas le focus ; sa
confirmation attend un geste explicite dans le suivi.
Sans lot, la vue **Fiches** renvoie vers les fiches existantes des commandites
(onglet **Publication**) et de **Prestations de services**, sans créer de lot ni sélectionner
implicitement le paiement suivi. Le carrousel du Guide conserve la liste figée du
lot existant ; cette vue ne constitue pas une nouvelle file globale de priorités.
Dans le rapport, chaque
dossier affiche d'abord sa référence et son statut ; déplier ce dossier révèle
les faits avant/après, engagements, preuves et références d'audit. Ces ouvertures
au clavier ou à la souris consultent le rapport sans relancer le traitement.

La même fiche est accessible directement dans **Publication**, sixième étape du
dossier consulté, avant les détails des engagements. Aucun lot automatique
n'est requis ou créé. La qualification historique reste accessible dans ces
détails ; son absence apparaît comme un blocage dans la fiche. Les deux accès
partagent la version du contenu et l'historique des approbations : une préparation
déjà approuvée dans sa version actuelle ne demande pas une deuxième approbation.

<a id="preparation-pilot"></a>

<a id="pilotage-de-la-preparation"></a>

#### Pilotage de la préparation

Dans la Console de décision, la vue [Prestations](../technical/admin-campaigns.md)
présente les prestations promises de chaque achat
confirmé. Elle comprend les prestations à venir sous réserve des contrôles et
approbations de la fiche. Par défaut, les préparations approuvées dans leur version
actuelle apparaissent en premier. La consultation permet de retrouver la fiche et
les écrans propriétaires ; elle ne déclenche ni approbation ni publication.

La liste des contrôles, le détail sélectionné et les commandes contextuelles
partagent la même fiche dans le guide et le dossier. Sélectionner un contrôle
affiche son explication; **Actions** ouvre les commandes sans enregistrer de
décision. Le compteur reprend les contrôles et autorisations applicables du
serveur, hors éléments non requis. Son total varie selon la fiche; les blocages
complémentaires ne l'augmentent pas. Cliquer, lire ou fermer une commande ne
valide aucun contrôle. Un contrôle **Satisfait** et un **Dossier vérifié** ne
désignent pas le même résultat : la vérification d'un dossier peut encore relever
des points à traiter. **Admissible à la préparation privée** indique seulement
que les préconditions de cette préparation sont réunies.

Dans le Guide, le diagnostic du contrôle sélectionné apparaît à gauche et la
liste reste à droite selon la place disponible. Le nom du contrôle figure dans
les deux zones ; son explication centrale, son état et ses volets de lecture
forment une seule surface. Sur écran étroit, le détail précède la liste.
La sélection révèle ce point sans quitter le bouton sélectionné au clavier ou
à la manette. L’action principale rejoint directement son écran propriétaire ;
un accord satisfait sélectionné propose **Consulter l’accord**. Les commandes
secondaires s’ouvrent dans la liste intégrée **Autres actions**, avec un seul
**Retour**. Une action indisponible conserve son motif accessible sur mobile ;
l’assistance est proposée selon les capacités du propriétaire. Ouvrir ou fermer
ces commandes ne lance aucune préparation. L’historique du Guide explicite
l’absence d’approbation enregistrée lorsque sa liste est vide.

Le Pilotage regroupe les vérifications et autorisations de la fiche. Dans
**Commandites → Publication → Engagements contractuels**, ouvrir **Traçabilité
de la préparation** pour consulter la confirmation du paiement, les états des
brouillons, le bilan des engagements et la version complète de la préparation.
Le bilan distingue les réalisations avec preuve, les dispenses, les prestations
restantes et les situations inconnues. Cette consultation est en lecture seule.
Les clauses de l’accord figurent dans **Détails de l’offre**.

Pour vérifier une réalisation, ouvrir **Détails → Preuve de publication** sur
la prestation concernée. La référence de livraison peut être absente, notamment
pour une fiche Web. La dernière observation de visibilité reste distincte de
la preuve de réalisation.

Dans **Console de décision → Prestations**, un lien ciblé laisse la recherche
précédente en mémoire pour cette session. **Reprendre ma recherche** rétablit
les filtres appliqués, le tri et la page. Le serveur vérifie à nouveau le résultat.
**Afficher toutes les prestations** efface cette recherche.

Le Guide propose **Voir les prestations
de ce dossier**, avec le dossier de la fiche courante. La page reprend une prestation
sélectionnée de ce dossier, choisit l’unique résultat ou laisse choisir parmi
plusieurs ; zéro résultat reste explicite. Voir le [contrat de navigation ciblée](../technical/admin-campaigns.md#entree-contextuelle-et-details-de-laccord).
La relecture du contenu exact, l’approbation et l’historique des approbations gardent
leurs volets et commandes distincts dans les trois hôtes.

Le [vocabulaire commun des opérations](../technical/admin-campaigns.md#vocabulaire-des-operations)
réserve **accord de commandite** aux conditions commerciales. L'approbation de
préparation porte sur le dossier entier, même depuis une prestation sélectionnée ;
l'autorisation de publication porte sur le contenu et sa diffusion. Le rapport
annonce **Préparer ce dossier** lorsqu'il met le lot en pause et ouvre la préparation
ciblée ; une aide visible décrit cet effet. Les occurrences promises sont des
**Publications**, tandis qu'une **vérification du lot** porte sur l'ensemble des
dossiers. Le **lot** est la liste figée ; chaque nouvelle **vérification nº**
relit cette même liste.

Pour les accords historiques, la destination de l’accord donne aussi accès à
l’[assistance locale versionnée](../technical/preparation-assistance.md), réservée
au propriétaire. Le texte, le job et la revue humaine ont leurs propres versions ;
un résultat prêt à examiner ne complète aucun contrôle de la fiche. Le formulaire
habituel conserve la qualification humaine et sa confirmation.

Le guide et la fiche affichent aussi un résumé compact de cette assistance pour le
contrôle des publications promises : attente, traitement, résultat à examiner,
revue, erreur ou péremption. Ce résumé ne contient ni accord ni notes privées et
ne modifie pas la version de la fiche. Dans le Guide, **Examiner** devient l’action
principale lorsqu’un résultat est admissible ; **Voir la source** et **Relancer**
restent dans **Autres actions**. Les autres hôtes les regroupent dans
**Actions contextuelles**, accessibles à la souris, au clavier et à la manette.
Le résumé conserve ses états et explications ainsi que
**Actualiser** en cas d’erreur de lecture.
Une relance reste explicite et est désactivée pendant un job actif. La révision
de l’assistance invalide les commandes en cours comme un changement de sélection.

L’action **Examiner** rejoint la revue des prestations. Les repères Source,
Revue des prestations et Confirmation distinguent lecture, brouillon et accord.
Depuis une clause, **Documenter cette prestation** ouvre un brouillon dans le
formulaire métier ; **Revenir à la clause** permet ensuite de la relier. Le motif
global n’a qu’une saisie. Les blocages de l’application donnent accès au point à
compléter. Le retour au Pilotage relit la fiche et restaure son contrôle ; le repère
est limité à la visite et ne conserve aucun texte privé. Voir le
[parcours de revue](../technical/preparation-assistance.md#revue-humaine-et-application).

L'action principale rejoint l'écran propriétaire de l'accord, de la modération
ou de la présentation. Les détails et l'historique restent consultables. Après
une correction, relire la fiche pour obtenir l'état serveur; un changement de
sélection, de dossier ou de version referme les actions et impose le retour au
neutre. Lorsque le serveur autorise l'approbation et que le rôle le permet,
**Approuver la préparation** ouvre la confirmation habituelle depuis le bouton
partagé. C’est l’unique entrée d’approbation du Guide. Dans Prestations de services et
Publication, la commande correspondante du menu Actions rejoint aussi cette
confirmation. Ces commandes sont accessibles au clavier et à la manette.
Annuler ne transmet aucune approbation. Le
panneau supérieur conserve le focus; une nouvelle pression est requise pour
confirmer. Les essais avec une manette simulée ne qualifient pas un périphérique
USB/Bluetooth réel.

**Approuver la préparation** est une approbation explicite de la version consultée,
réservé à un opérateur ou propriétaire. Le serveur revérifie la version et les
préconditions puis conserve acteur, date, version, référence d'audit et contenu
approuvé dans une transaction. Un changement déterminant exige une nouvelle
revue et conserve les approbations précédentes dans l'historique. Une approbation de
préparation ne réalise aucune prestation et n'autorise ni publication, refus,
remboursement ni envoi. Il ne fait pas avancer le carrousel ou le traitement.
Le rôle lecteur conserve uniquement la consultation.

Une base incompatible ou des droits PostgreSQL insuffisants empêchent le
démarrage de l'API et sont revérifiés à chaque lecture ou approbation. Si la
configuration change après démarrage, les deux accès à la fiche affichent une erreur
de mise à jour de la base ou de droits serveur. L'approbation reste désactivée jusqu'à
une actualisation réussie après correction. Les diagnostics et codes sûrs sont
décrits dans le [contrat des fiches](../technical/admin-automatic-runs.md#runtime-preparation-readiness).
La détection ne lance aucune migration et ne répète aucune approbation.

Le guide attend **J’ai lu, continuer** à chaque point de lecture : périmètre,
aperçu du prochain dossier, résultat confirmé de ce dossier, puis bilan final.
L'aperçu relit le parcours du paiement sans mutation ; sa validation permet un
seul contrôle serveur et les préparations privées admissibles. Chaque résultat,
y compris le dernier, reste à lire avant la suite. Les zones utiles gardent leur
halo avec une pulsation douce continue jusqu'au clic ; le mouvement réduit
conserve un halo fixe. Ce clic accuse réception de la lecture ; il n'approuve
aucune publication, aucun remboursement ni aucun courriel et ne remplace aucune
confirmation métier. Le serveur peut avoir terminé son contrôle alors que le
résultat ou le bilan attend encore la lecture ; ces deux états restent distincts.
Lorsque le serveur a terminé, **Reprendre la lecture** désigne uniquement la
reprise de ces points de lecture locaux.
Dans la même visite, relire le rapport du même lot et de la même vérification
conserve la pause de cette lecture, même après un échec de lecture suivi d'un
réessai. Cette relecture ne lance aucune nouvelle vérification de dossier.

Au bilan, le rapport complet reste consultable par pages ; le chargement d'une
page bloque la confirmation de lecture. Une page indisponible se réessaie sans
relancer les contrôles et conserve le repère ; un refus 401/403 arrête la lecture
et retire les données privées affichées.

Le mode explique le dossier contrôlé et sa raison, prépare les brouillons privés
admissibles, puis inscrit le résultat dans un rapport durable avant de passer
au suivant. Ces préparations réutilisent les services métier : elles ne publient
ni n'envoient de message. Une publication, un refus, un remboursement, une facture
à réparer ou un courriel à reprendre conserve sa confirmation et ses droits
habituels. **Préparer ce dossier** ouvre sa préparation ciblée en mettant le lot
en pause.
Un dossier qui attend une personne, une information ou une échéance reste ouvert
dans le rapport pendant le contrôle des autres dossiers.

Le bilan distingue avantages réalisés avec preuve qualifiée, dispenses humaines
auditées, responsabilités restantes et faits inconnus. Une offre historique non
qualifiée, une obligation manquante, une preuve étrangère ou simulée et une durée
sans attestation ne permettent pas de solder une responsabilité. Les incidents
de paiement, de document et de communication restent également visibles.

Le rapport conserve, par dossier et vérification du lot, les faits avant/après, actions,
raisons, acteur, date et références d'audit, de requête et de preuve. Il est
accompagné du détail des avantages promis : quantité, format, éléments requis,
échéance et durée. Les réalisations hors délai restent signalées pour le suivi
humain. Le rapport est
consultable par son acteur après rechargement, avec pagination. Le mode token
partage le même acteur entre ses utilisateurs ; OIDC conserve les comptes
nominatifs. Aucune donnée de rapport n'est enregistrée dans `localStorage`.
La fin de la vérification indique que la liste a été contrôlée ; elle ne signifie
pas que toutes les responsabilités sont soldées. Le bilan décrit les observations
datées du rapport ; un fait ultérieur peut rouvrir une responsabilité. La dernière
observation affiche sa propre date et son numéro de vérification : elle peut
provenir de la vérification précédente lorsqu'une nouvelle vient de démarrer.

Les paiements confirmés après la capture apparaissent comme nouveaux dossiers à
inclure avec **Vérifier un nouveau lot**. **Revérifier ce lot** relit la même liste figée après
les interventions humaines. La reprise est explicite : ouvrir le panneau ou
recharger la page relit le rapport sans relancer les opérations. Pause, fermeture du guide,
changement de mode, saisie, navigation manuelle, formulaire ou dialogue ouvert,
onglet masqué, changement de session et erreur interrompant la vérification retirent
le halo et arrêtent l'avancement. Les accusés de lecture restent en mémoire pendant la vérification,
sans reprise automatique après rechargement. Une requête déjà partie peut se terminer ;
la pause empêche le dossier suivant. Un résultat incertain exige sa
réconciliation et n'est jamais rejoué automatiquement.

**Réconcilier le résultat** demande confirmation puis consulte les commandes
durables. Le serveur récupère un résultat déjà enregistré ou prouve l'absence
de préparation validée avant de laisser le lot en pause. **Reprendre** est
un second geste volontaire ; une incohérence conserve le blocage.

Le contrat privé et les droits des endpoints sont décrits dans
[l'API administrative](../technical/admin-automatic-runs.md).
La migration additive `055_admin_automatic_responsibility_runs.sql` conserve
manifestes, commandes idempotentes et entrées de rapport immuables ; elle
n'active aucun worker. La migration additive
`056_admin_preparation_approvals.sql` ajoute l'historique immuable des approbations
sur les préparations privées, sans créer d'approbation existante ni déclencher
d'opération. `057_dossier_preparation_approvals.sql` rend cette fiche accessible sans
lot et conserve les approbations précédentes. Appliquer la procédure de
[migration](database-migrations.md) avant d'utiliser le nouveau mode.

### Préparation d'un dossier ou d'une rubrique

Les outils de préparation du guide flottant proposent le paiement suivi ou l’une des
20 rubriques administratives. **Démarrer la préparation** montre l’étape et sa
raison, rejoint l’écran, met la zone utile en évidence et ouvre les préparations
explicitement déclarées par les composants propriétaires. Lorsque plusieurs
décisions sont possibles, l’administrateur choisit celle à préparer. Les
formulaires déjà affichés attendent les informations et preuves manquantes.

Les préparations ouvrent un aperçu, un formulaire ou la confirmation habituelle.
Aucune validation finale n’est enregistrée dans ce registre. Paiement,
consentement, revue, visibilité et publication restent des décisions distinctes ;
aucun montant, consentement, motif ou justificatif n’est inventé. Les actions
globales et les courriels sans lien explicite au paiement restent exclus d’un
parcours ciblé. Les contrôles du mode sont accessibles à la manette commune.

Le parcours d’un paiement relit les faits privés du serveur après une mutation,
avant chaque préparation et toutes les dix secondes pendant l’attente, au plus
trente fois avant pause. Il ne passe à la suite qu’après changement de la
prochaine étape ; une visite ou un POST réussi ne solde aucune obligation.
Un formulaire ouvert, un dialogue ou un reçu non résolu bloque la navigation et
la fin du parcours. Un résultat incertain exige toujours sa réconciliation.

**Pause immédiate**, saisie dans un dossier, navigation manuelle, onglet masqué
et changement de session interrompent l’exécution. La reprise relit les faits.
Après rechargement, seule la préférence du mode est conservée ; démarrage et
confirmations restent volontaires. Le journal de repères est borné, en mémoire
et purgé au changement de session. Il ne remplace pas l’audit du serveur.

Les tests `admin-automatic-run.test.mjs`,
`admin-automatic-preparation.test.mjs` et `admin-guidance.spec.ts` couvrent moteur,
préparations explicites et interactions navigateur. Ils ne qualifient ni une
manette physique ni les fournisseurs de production.

### Découverte des commandes

Le bouton **Guide pas à pas** du poste de pilotage présente dix repères :
préparation automatique, espaces, dossier, situation/proposition/conséquence,
détails, décisions, file, semaine, calendrier et manette. Dans **Ma semaine**,
un second guide parcourt les six outils en ouvrant leur vue. Ces guides sont
volontaires et consultables aussi en lecture seule. Ils expliquent les contrôles
sans les activer, sans envoyer de commande métier ni confirmer une publication.

Chaque étape met son élément en évidence et propose **Précédent**, **Suivant**
ou **J’ai compris** à la fin. **Quitter le guide** et Échap ferment uniquement
le guide et rendent le focus au bouton de départ. Dans Ma semaine, la vue
initiale et les saisies non enregistrées sont préservées tant que le panneau
reste ouvert. Tab/Entrée et les flèches gauche/droite fonctionnent au clavier.
À la manette, LB/RB changent d'étape, A active le bouton sélectionné, B quitte;
les autres raccourcis métier sont neutralisés pendant le guide. Chaque changement
d'étape exige le retour au neutre habituel.
Le repère reste dans la partie visible du conteneur défilant; son contour est
limité à cette zone lorsque la cible en dépasse les limites.

La progression (identifiant d'étape et fin du guide) est conservée dans
`localStorage`, par guide, version du parcours et compte OIDC. Le mode token
partage une progression locale entre ses utilisateurs. Aucun contenu de dossier
ou secret n'est enregistré. Le bouton devient **Reprendre le guide**, puis
**Revoir le guide** une fois terminé. La reprise est volontaire, jamais ouverte
automatiquement. Elle reste limitée à ce navigateur; pas de synchronisation
entre appareils. Un stockage indisponible est signalé et garde seulement la
progression en mémoire. Un élément absent est expliqué sans bloquer le parcours.

La recette `admin-pilotage.spec.ts` couvre reprise après rechargement, fin et
relecture, isolation des comptes, absence de commande métier, priorité manette,
focus, panneaux imbriqués, stockage indisponible, état vide, FR/EN,
accessibilité et redimensionnement. La qualification physique reste distincte.

## Parcours disponibles

| Espace         | Dans le pilotage                                                                                                                        | Dossier complet                                                                             |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Publications   | Aperçu privé, texte exact, destination, date, acceptation groupée des commanditaires, refus, édition du texte et de la date, calendrier | Composition avancée, remplacement de média, réconciliation d’un envoi incertain, historique |
| Commanditaires | Photo, revue privée, acceptation ou refus motivé                                                                                        | Correction de fiche et revue détaillée des médias                                           |
| Courriels      | Aperçu du destinataire et du texte au moment de la décision, nouvelle tentative ciblée                                                  | Correction d’adresse et investigation de livraison                                          |
| Projets        | Contenu public d’une réalisation en brouillon, publication par le propriétaire                                                          | Modification du budget, des preuves et du contenu détaillé                                  |
| Opérations     | État des destinations, pause/reprise explicite d’un feed                                                                                | Configuration et diagnostics avancés                                                        |

Les anomalies financières, factures et événements Stripe restent dans **À traiter**
et leurs écrans propriétaires, avec les inspections et confirmations adaptées.

Le compteur porte sur les décisions de la projection, pas sur l’ensemble des
objets du portail. La lecture se fait par pages de 30 décisions. Les publications
réutilisent la fenêtre du moteur (200 derniers dossiers, exceptions prioritaires).
Une couverture incomplète est signalée. Une actualisation ne remplace pas le
dossier lu : sa nouvelle version doit être relue avant décision.

## Commandes et contextes

### Manette dans toute l’administration

Le contrôleur est partagé par les pages utilisant le cadre administratif. La
connexion d’une manette reconnue active la navigation, sans ajouter de droit ni
d’opération métier. Hors des raccourcis propres au Pilotage :

- Croix ou stick gauche : rejoindre un contrôle ; LB/RB : précédent/suivant
  dans l’ordre de lecture. Un cadre doré indique le focus.
- A : activer le contrôle sélectionné. Sur un champ, ouvrir la saisie à l’écran ;
  sur une liste, ouvrir le choix des valeurs. X ouvre aussi la saisie.
- B : annuler le panneau supérieur ou revenir au contenu. Y rejoint le mode
  guidé. Menu/View présentent les commandes. Le stick droit fait défiler.

Dans **Autres actions** d’une publication, B ou Échap depuis ce panneau le replie
d’abord et replace le focus sur son titre. Une nouvelle pression après retour au
neutre reprend la fermeture normale du tiroir et sa garde de saisie. Une
confirmation ou un éditeur virtuel supérieur conserve toujours la priorité.

Le guide du paiement, ses liens, sa pause et sa reprise utilisent ces mêmes
contrôles, y compris après changement de rubrique. Les coordonnées, motifs,
preuves, dates et montants se saisissent dans un éditeur transitoire. La valeur
d’origine reste intacte jusqu’à **Appliquer la saisie** ; **Annuler** ne la change
pas. Les contraintes du champ restent vérifiées. Une liste conserve aussi son
choix jusqu’à application. Si le champ ou ses choix changent pendant l’édition,
il faut fermer et relire avant de reprendre. Aucun texte saisi n’est mémorisé.

Cela permet de rejoindre et utiliser les écrans existants pour fiche, médias
transmis, consentements, engagements et preuves, factures/avoirs/remboursements,
courriels et réconciliation. Les boutons soumis à un rôle, à une preuve ou à une
confirmation conservent ces conditions. Le contrôle Xbox ne remplace aucun
écran métier et ne soumet pas un formulaire à la fermeture de la saisie.

Dans Pilotage, les raccourcis de décision gardent la priorité lorsque le focus
est dans le poste. Le guide flottant, la navigation commune et les éditeurs
globaux reprennent la main lorsqu’ils sont sélectionnés. Le dialogue au-dessus
des autres possède le focus ; B ferme seulement ce dialogue. A respecte le bouton
sélectionné, y compris **Annuler**. Toute activation exige un relâchement ;
changement de page, de contexte ou de périphérique impose le retour au neutre.

Au clavier, une pression sur **Échap** ferme seulement le panneau supérieur
quand sa fermeture est permise. Maintenir cette touche ne ferme pas le panneau
parent après le retour du focus : il faut relâcher puis appuyer de nouveau.
Une opération en cours conserve son verrou de fermeture. Les confirmations
communes gardent leurs boutons d'annulation et d'accord dans un pied fixe;
le message et la cible peuvent défiler séparément. Les dialogues natifs
conservent leur priorité au-dessus du contenu et des outils flottants.

Les tests de parcours manette sont définis dans
`tests/playwright/admin-controller-journeys.spec.ts`. Les recettes personnelles
et commandites utilisent aussi une manette simulée pour ouvrir, suspendre et
reprendre le parcours sur l’API et PostgreSQL jetables. Le cas 100 CAD avec
consentement public vérifie également la revue des médias transmis, l’acceptation
du dossier, la préparation éditoriale, la nouvelle revue et la mise en visibilité
à la manette jusqu’à la fin du parcours serveur. Les preuves UI, les
effets métier et la qualification d’une Xbox physique restent distincts.
Les dialogues du système d’exploitation, l’authentification externe et les
contrôles d’un autre onglet ne font pas partie de la capture de cette page.
En particulier, la sélection d’un nouveau fichier sur le disque utilise la fenêtre
du navigateur. Le parcours administratif à la manette examine les médias transmis
par le commanditaire depuis son formulaire privé ; le renvoi de ce lien conserve
sa confirmation et les droits habituels.

### Manette virtuelle et paiements de test

Dans la [sandbox locale séparée](admin-sandbox.md), **Manette virtuelle · Essais**
ouvre un panneau réservé à côté du contenu, ou en bas sur écran étroit. Les
17 boutons Xbox, les deux sticks et les gâchettes sont actionnables à la souris.
Les entrées empruntent le même parseur que la manette physique. Les boutons
sans commande métier affichent seulement leur état ; ils ne créent aucune action.
**Maintenir LT** permet les combinaisons ; **Tout relâcher** remet au neutre.

Le panneau rejoint le dialogue natif actif pendant une confirmation ou une
édition, puis revient dans son emplacement réservé. Le focus reste sur le
contrôle métier. Relâcher A demeure nécessaire avant une nouvelle confirmation.
Le guide conserve son espace et ne recouvre pas le panneau.

La rubrique des paiements de test propose les types, montants et consentements
du site. Checkout et son webhook signé simulé passent par l'API normale ; le
parcours n'est proposé qu'après lecture du paiement confirmé côté serveur.
Une reprise conserve le même Checkout. Un autre scénario garde le dossier
précédent dans la base temporaire. Aucun état privé du parcours n'est conservé
dans le stockage du navigateur.

Après une commandite, **Jouer le commanditaire** ouvre son Checkout déjà confirmé
dans un autre onglet. **Continuer vers OpenG7** rejoint la fiche privée où fournir
des médias fictifs, avant de revenir les examiner dans l'administration.

Le panneau exige un manifeste local versionné, fourni uniquement par le lanceur
de sandbox ; un site habituel ne l'affiche pas. Cela ne confère aucun droit API.
La recette navigateur et les limites de cette simulation sont dans le runbook
de sandbox ; elle ne qualifie pas une manette USB/Bluetooth physique.

### Raccourcis du poste de pilotage

**Détails** présente le contenu à examiner, le statut, la destination et la date
(America/Toronto), puis les informations du dossier. **Si vous acceptez** décrit
la conséquence de la décision proposée; ce texte n'est pas un reçu d'exécution.
L'aperçu reste consultatif. **Fermer** et **Ouvrir le dossier complet** restent
accessibles dans le pied du panneau, y compris pendant le défilement au clavier
ou au stick droit. Factures et événements Stripe gardent leur inspection dédiée.

Pour un courriel, destinataire, objet et corps sont chargés à l'ouverture. Une
version différente est signalée sans remplacer silencieusement le dossier lu;
**Charger la version à jour** permet de le relire avant toute décision. Les états
indisponible, retiré, accès refusé et session expirée sont explicites. Une réponse
arrivée après fermeture ou changement de dossier ne remplace pas l'aperçu courant.

- Profil initial : A accepter/sélectionner, B refuser/revenir, X modifier, Y détails.
- LB/RB : décision précédente/suivante. LT + LB/RB : espace précédent/suivant.
- LT + Y : calendrier. Menu : commandes et pauses. View : aide.
- Croix/stick gauche : navigation dans les contrôles. Stick droit : défilement.
- Clavier : Tab/Entrée, A/B/X/Y, crochets précédent/suivant, C, M et `?`.
  Les champs de saisie gardent leurs touches normales.
- Les champs numériques et listes des panneaux se règlent à gauche/droite.
  L’édition propose des décalages de date et un clavier visuel pour le texte court.

Une action sensible ouvre un panneau indiquant la cible et la conséquence.
Relâcher la manette avant la seconde étape. Le maintien ne répète jamais une
mutation. Un changement de contexte, de périphérique ou de focus impose un
retour au neutre. Les combinaisons n’activent pas en même temps leur bouton seul.
Le panneau ouvert a priorité sur la carte et sur la file.

Les réglages proposent sensibilité, délai, réaffectation distincte des quatre
boutons, retour au profil initial et vibration facultative. Le diagnostic expose
les indices bruts. Pour une disposition non standard, une correspondance complète
de 16 boutons et 4 axes, vérifiée explicitement, est liée à l’identifiant de modèle
fourni par le navigateur. Si les entrées requises manquent, la capture reste inactive.
Le profil est local à l’appareil, sans contenu métier. Aucun périphérique n’est
déclaré compatible sur la seule base d’une simulation.

## Autorité, droits et reçus

`GET /api/admin/pilotage` projette les sources existantes. `POST
/api/admin/pilotage/command` accepte un catalogue fermé, une cible, une version,
une confirmation identique à la cible et un UUID de requête. Les alias `/admin`
partagent les mêmes contrôles. Les réponses sont privées et `no-store`.

Le lecteur consulte. L’opérateur traite publications, revues, courriels et pauses.
La publication/masquage des réalisations reste réservée au propriétaire, comme
les mutations du domaine dépenses dans le portail. Le mode token conserve les
garanties de son mode historique, sans devenir une identité nominative OIDC.

La migration **024** ajoute `admin_command_receipts`. Une même requête ne peut
pas être exécutée une seconde fois, ni réutilisée avec un autre contenu/acteur.
Les reçus ne contiennent ni le corps privé d’un courriel ni le texte de publication.
Ils sont lisibles uniquement par leur auteur via `GET /api/admin/pilotage/receipt`.
Les commandes et leurs résultats sont audités. Les règles existantes de paiement,
consentement, média et version s’exécutent côté API.

Le reçu et certaines mutations métier utilisent des transactions distinctes.
Après une interruption, un reçu `executing` ancien devient `uncertain`. Le client
vérifie le reçu au lieu de rejouer la commande; il conserve son identifiant en
session pour reprendre après rechargement. Une incertitude persistante demande
une investigation du dossier et de l’audit. Le panneau « Examiner cet incident »
permet ensuite à son auteur de consigner un constat audité et de libérer le
pilotage. Le reçu conserve son statut incertain; cette déclaration ne simule
aucun succès et ne réexécute aucune commande. Ne pas effacer le reçu pour relancer.
Un reçu `completed` confirme la commande, pas un envoi externe déjà terminé.
Après récupération d'un reçu au rechargement, le pilotage sélectionne une
décision disponible sans effacer le résultat récupéré. Un reçu échoué conserve
son explication après l'actualisation des décisions. Le parcours complet de
composition et de reprise est décrit dans la
[recette éditoriale](editorial-programme.md#calendrier-et-répétition-générale-avec-api-réelle).

## Activation et retour au portail

1. Livrer les builds Web/API compatibles. La route est additionnelle et ne change
   pas la page d’entrée des administrateurs.
2. Appliquer uniquement les migrations manquantes, dont 024, selon le
   [runbook des migrations](database-migrations.md). Les runners actuels ne doivent
   pas rejouer aveuglément les anciennes migrations sur une base existante.
3. Vérifier les rôles, le calendrier et les destinations en simulation avant
   toute activation réelle des fournisseurs.

Sans 024, la projection annonce une couverture partielle et désactive les commandes.
Le changement n’active aucun worker et ne modifie aucune variable d’environnement.
Suspendre la capture manette arrête les entrées physiques uniquement. Suspendre
un feed bloque ses prochains envois, avec possibilité de terminer un envoi déjà
en cours. Le worker est un troisième contrôle, distinct de ces deux pauses.
Revenir au portail ne révoque pas les autorisations d’envoi déjà enregistrées.

## Recette et limites de preuve

Les tests couvrent les transitions de boutons, la calibration, la répétition et
les contextes; PostgreSQL jetable vérifie la migration depuis 023, la concurrence,
les versions, les revues, la file de courriels et les véritables routes HTTP OIDC.
Playwright exerce 20 décisions à la manette simulée, édition, refus, calendrier,
réponse perdue, rechargement, focus, version périmée, accessibilité et vue étroite.
Les mesures de session (décisions, détails, sorties portail) restent en mémoire.

`tests/playwright/admin-pilotage.spec.ts` vérifie aussi les compteurs avant le
reçu serveur, après annulation, échec ou résultat incertain, puis leur remise à
zéro au rechargement. Les commandes restent accessibles au clavier et pendant
le défilement sur mobile et desktop; le mode de mouvement réduit et l'état vide
FR/EN sont couverts avec des réponses API simulées.

`tests/playwright/admin-pilotage-acceptance.spec.ts` utilise la pile Docker
jetable : navigateur, API et PostgreSQL réels. Deux parcours vérifient la
confirmation d'un brouillon synthétique, son reçu, son audit et sa persistance,
dont une réponse perdue après exécution serveur, récupérée sans seconde commande.
Ils exercent aussi la validation du contrat : les métadonnées d'affichage du
panneau, comme son titre, restent côté client.
Ils exigent le runner isolé, le worker désactivé et une destination suspendue en
mode `mock`. Le fournisseur social reste simulé; l'approbation ne prouve pas un
envoi externe. Le workflow `Admin acceptance` découvre ces tests automatiquement.

La [recette OIDC du pilotage](../../tests/identity/pilotage-moderation-journey.spec.ts)
vérifie la file mixte et l'approbation de deux commanditaires puis de leur livraison.
L'annulation du second panneau n'enregistre aucune décision. Un conflit concurrent
annule toute l'opération ; le succès et le rejeu conservent trois décisions et une
seule autorisation, sans publication sur le site ni envoi social.

Commandes de recette :

```sh
yarn workspace @openg7/funding-web build --configuration production
yarn build
node --test tests/admin-controller.test.mjs tests/integration/admin-pilotage.integration.mjs
yarn tsc -p tests/tsconfig.admin-ui.json
yarn playwright test --config tests/playwright-admin-ui.config.mjs admin-pilotage.spec.ts
yarn test:e2e:acceptance admin-pilotage-acceptance.spec.ts --project=chromium
```

Le build Angular efface la sortie TypeScript des helpers Web; relancer `yarn build`
avant les tests Node qui importent ces helpers. Les tests PostgreSQL créent leur
conteneur jetable et ne lisent pas `.env`.

**Qualification matérielle encore à réaliser :** Xbox One réelle, USB puis
Bluetooth, modèle exact, version du système et navigateur, reconnexion, perte de
focus et manette tenue pendant l’ouverture d’une confirmation. Aucune publication
réelle ni activation en production n’a été effectuée dans cette recette.

Voir [la décision d’architecture](../decisions/2026-09-21-admin-controller.md)
et [le plan approuvé](../admin-controller-plan-de-travail.md).
