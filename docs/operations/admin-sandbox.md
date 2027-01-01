# Administration et manette dans une sandbox locale

La sandbox ouvre une seconde installation locale : vraie API OpenG7, PostgreSQL
privé, Checkout Stripe simulé, courriels capturés et publications
sociales simulées. Avec le profil Cohere (`yarn 6`), si le `.env` de Funding
définit `ADMIN_AI_ASSISTANT_ENABLED=true` et `ADMIN_AI_PROVIDER=cohere`,
l’API de la sandbox reçoit ces réglages ainsi que `ADMIN_AI_MODEL` et
`ADMIN_AI_API_KEY`. Une question à l’assistant peut alors entraîner un appel
facturé à Cohere. Relancer `yarn 6` après modification du fichier.
Preflight utilise sa propre clé. Le mode simulé et la recette automatisée
gardent la conversation désactivée.

## Démarrer et se connecter

Le fournisseur **Identité simulée** présente les comptes de test sous forme de
cartes illustrées. Choisir un personnage ne connecte pas automatiquement :
**Accéder à la raffinerie** soumet le formulaire existant. Les comptes propriétaire,
opérateur et lecteur conservent leurs identifiants et leurs contrôles API. Les
comptes de refus (inconnu, sans MFA, signature invalide) restent disponibles avec
un avatar générique. Aucun rôle administrateur supplémentaire n’est créé.
Les avatars WebP et le CSS sont servis localement par le fournisseur de test,
sans Angular, JavaScript de page ou CDN. L’avatar `admin` est une ressource
disponible, sans compte correspondant dans ce fournisseur.

### Préremplir une commandite fictive

Le lancement conserve une seule case de confirmation, décochée au départ.
Elle confirme le scénario et les conditions sans reçu fiscal de bienfaisance,
ainsi que le consentement public si ce scénario de visibilité est choisi.
Le scénario privé reste disponible ; tout changement de configuration exige une
nouvelle confirmation. Ce choix ne vaut jamais autorisation de publication.

L’étape **Photos et logo** affiche **OK** lorsque son inventaire est vide et
qu’aucune image n’est requise, ou lorsque tous ses médias sont approuvés.
**Tout approuver** reste visible tant que des médias restent à examiner. Un
reçu incertain reste consultable ; une lecture en échec ne vaut pas validation.
Dans la sandbox, ce clic prépare le plan serveur puis approuve directement
tous les médias admissibles, sans confirmation supplémentaire. Un plan bloqué
ou un reçu incertain n’est jamais exécuté ou rejoué automatiquement.
Un carrousel de miniatures privées accompagne le bouton et reste consultable
après approbation. Il défile manuellement au toucher, avec les flèches ou au
clavier ; ses repères distinguent les médias approuvés de ceux à examiner.
Le consentement public du dossier ne confirme pas les droits d’usage des imports.
Si aucun fichier n’est admissible, le raccourci présente les motifs serveur
(droits, descriptions, etc.) et ouvre l’accès à la médiathèque pour les examiner.

Un `503 PREFLIGHT_RUNTIME_NOT_CONFIGURED` sur `preflight-runtime` désigne le
contrôle optionnel de démarrage, pas l’approbation des médias. Sans agent de
runtime configuré, ce panneau affiche la cause et attend une actualisation
manuelle ; il ne relance pas automatiquement cette lecture.

Dans **Turbine Simulation**, après confirmation du paiement fictif, le propriétaire
peut confirmer **Remplir avec des données fictives**. Cette action est disponible
dans le lancement avec Preflight (`yarn 6`) et le stockage local des médias.
Elle remplit les champs vides : entreprise, coordonnées de test, site réservé,
message, résumé et identifiant public. Elle conserve les valeurs humaines et
n’accorde ni consentement, ni revue, ni visibilité, ni autorisation de diffusion.
Le guide doit être en pause pendant cette préparation.

Un logo et deux illustrations PNG marquées **SIMULATION** passent par le
téléversement natif : décodage, transformation, quota, stockage privé et reçu.
Un logo existant n’est jamais remplacé; des photos fournies par une personne
empêchent l’ajout des photos de démonstration. Les nouveaux visuels générés
reçoivent leurs textes alternatifs et des droits fictifs audités dès leur création.
Cette préparation vérifie les octets générés par le dépôt et un dossier CAD payé
par le Stripe simulé ; elle est désactivée hors de la pile isolée. Les imports
ordinaires et les fichiers préexistants gardent leurs droits et descriptions.
Les médias restent privés et non approuvés jusqu’au clic explicite. Les droits des imports restent à confirmer
et chaque média reste à examiner. Aucune adresse publique n’est créée avant
validation, même si la fiche indique encore « Adresse du logo : non renseigné ».

La commande a un identifiant conservé avant son envoi. **Relire le reçu** ne
renvoie aucune commande. Une réponse perdue ou une préparation partielle arrête
les nouveaux ajouts; ouvrir la fiche et les médias pour constater le résultat.
Les reçus et les médias restent soumis aux droits serveur. Aucun texte ni fichier
de la fiche n’est conservé dans le stockage navigateur, et aucun fournisseur
externe n’est contacté pour obtenir les illustrations.

API privée : `GET /api/admin/engine-room/sandbox-fixture?contributionId=<uuid>`
observe la disponibilité; ajouter `requestId=<uuid>` recherche le reçu.
`POST` exige propriétaire, origine autorisée, JSON borné, version attendue,
identifiant de demande et confirmation égale à l’identifiant du dossier.
Le montage de cette route réutilise le garde-fou privé `FUNDING_SANDBOX_FLOW_ENABLED`;
elle est absente des installations ordinaires. Le serveur exige un paiement CAD
confirmé par le fournisseur Stripe simulé de la pile jetable.

### Lancer la pile

Prérequis : Node.js 22 ou ultérieur, dépendances du dépôt et Docker local avec
Compose et Buildx disponibles (notamment Docker Desktop).
Depuis la racine :

```sh
yarn sandbox:admin
```

Le lanceur ouvre le projet Compose associé au dépôt, au daemon et au checkout
Preflight choisi. Il applique les migrations en attente et affiche les adresses de
l’administration et du formulaire sur `127.0.0.1`. Garder ce premier terminal ouvert.

### Relances et caches de construction

`yarn 6` utilise une construction dédiée à la sandbox. Les manifestes et le
lockfile sont installés avant les sources; API et Web ont des entrées de code
séparées. Une modification de l’API seule ne recompile donc pas le Web, et
inversement. Les dépendances téléchargées et le cache Angular sont conservés
dans le BuildKit du daemon Docker local. Les couches valides sont réutilisées;
un changement de source, de dépendance ou de configuration concernée les invalide.
Le checkout Preflight garde son propre Dockerfile et ses couches Docker.
Lors de l’ajout d’un workspace, ajouter son manifeste à la couche des dépendances
de `tests/sandbox/Dockerfile`.

Le lanceur sélectionne explicitement le builder intégré au contexte Docker local,
sans reprendre un builder distant enregistré dans l’environnement ou dans Buildx.
Buildx Bake reçoit un graphe JSON limité aux contextes, cibles et tags de cette
session, sans lire le `.env` habituel ni recevoir les réglages et secrets runtime.
L’accès de construction hors du dépôt est accordé seulement au checkout Preflight
explicitement choisi et validé; aucun accès global n’est accordé à Bake.
Il construit seulement les images nécessaires à la session, puis affiche le délai
jusqu’à disponibilité. Un premier lancement ou un cache supprimé reste plus long.
Après vérification de l’arrêt, le lanceur supprime les anciennes images sans tag
et inutilisées portant le label Bake `org.openg7.admin-sandbox.project` de cette
sandbox. `yarn 6` conserve les tags réutilisables. Pour `yarn test:e2e:sandbox`
(`--verify`), le lanceur retire aussi les tags jetables de son graphe Bake.
Il vérifie le label de projet et l’identifiant de chaque image et ignore celles
qui restent liées à un conteneur, même arrêté. Un changement d’identifiant
interrompt le nettoyage. Les images antérieures sans ce label, les volumes
persistants et le cache partagé de Docker sont conservés.

Un deuxième `yarn 6` vérifie les services et l’accès à l’API OIDC, affiche
l’adresse de la sandbox déjà active puis rend la main. Le premier terminal en
reste propriétaire. Si les sources ont changé, y compris des modifications locales
non commitées, le lanceur redémarre la pile et reconstruit les images concernées.
Les ports, les deux bases et les fichiers des dossiers sont conservés. Si un port
est occupé, le lancement s'arrête avant toute réinitialisation. Libérer le port
pour garder les mêmes adresses, ou utiliser `yarn 6 --reassign-ports` pour
remplacer uniquement les ports indisponibles en conservant les volumes. Un
changement de port Web change l’origine du navigateur, et un changement de
port du fournisseur d’identité change l’émetteur OIDC. Les captures
Mailpit et l’état en mémoire du simulateur Stripe expirent au redémarrage. Les paiements
fictifs déjà enregistrés dans Funding restent consultables.

Dans l'administration, choisir la connexion par identité, puis le compte de test
`owner` chez le fournisseur **Identité simulée**. L'API crée le propriétaire
`fixture-owner`. Le fournisseur et ses signatures sont locaux ; cela ne valide
pas un compte Keycloak personnel, un vrai mot de passe ou le MFA réel. Aucun
secret racine n'est fourni au navigateur ni inscrit dans le manifeste public.

## Créer un paiement et suivre ses actions

La **Salle des moteurs → Turbine Simulation** ouvre aussi ces mêmes contrôles,
sans nécessiter la manette virtuelle. La turbine reste visible dans l’installation
habituelle, mais y affiche seulement la commande de lancement : les données
fictives sont créées exclusivement dans le bac à sable séparé. Sa lampe indique
uniquement la confirmation du paiement fictif, jamais la réussite des autres moteurs.

Sélectionner une carte affiche le texte et les photos de la prestation dans
la turbine. Les flèches du panneau changent de prestation, celles de la photo
changent de visuel. Une photo à valider peut nécessiter une nouvelle association
après sa revue. Le panneau permet aussi de modifier le texte social et de
confirmer la prestation seule. **Examiner la prestation** agrandit la turbine.
Les flèches parcourent les prestations du dossier. L’aperçu, le texte, les médias,
les vérifications et l’horaire disponible restent accessibles pendant le suivi.
La barre fixe permet de demander une correction, de refuser ou d’approuver le
contenu. L’approbation ne réserve aucun créneau et n’autorise aucun envoi.

Avec Cohere, **Approuver tout**, **Approuver la sélection** ou l’approbation
individuelle dans la Turbine lance la recherche des créneaux manquants pour
les prestations Facebook et LinkedIn approuvées. Cet appel peut être facturé.
Les cartes passent de la file d’attente à **Transmission en cours**, puis au
créneau proposé. La présentation Web reste indépendante. En cas de blocage,
consultez le Calendrier AI avant de demander un autre créneau.

**Présentation Web** reprend le nom et le résumé de la fiche Funding. Pour un
paiement fictif admissible, la [préparation privée](contribution-activity.md)
fonctionne par défaut sans démarrer la publication. Si le panneau indique que
la préparation est arrêtée, vérifiez le réglage du moteur. Après une correction,
utilisez **Actualiser** pour relire la version disponible. L’approbation
individuelle du passage laisse la visibilité du site inchangée.

Quand **Approuver tout** approuve la présentation Web, la Turbine sélectionne
sa carte et demande de confirmer la publication si la fiche est privée et
admissible. Vérifiez le commanditaire avant de confirmer. Annuler laisse la
fiche privée et conserve les approbations. **Approuver la sélection** sous
un filtre social ne concerne que les prestations du filtre.

Pour publier la fiche plus tard dans l’annuaire de la Sandbox, sélectionnez
**Présentation Web** dans le carrousel, puis **Publier la fiche sur le site**.
Vérifiez le commanditaire dans la confirmation. Si le bouton est désactivé,
consultez les motifs sous **Visibilité sur le site**. Une fois la visibilité
confirmée par le serveur, **Voir l’annuaire** ouvre le répertoire des
commanditaires. Cette action ne programme aucun envoi sur les réseaux sociaux.

Avec Preflight dans la pile jetable, le propriétaire ou la session par jeton
peut approuver une proposition Facebook ou LinkedIn directement dans le carrousel.
**Approuver la prestation** enregistre le texte affiché et approuve ce passage.
**Approuver tout** inclut les propositions et les brouillons admissibles de la
commande. **Modifier le texte** puis **Enregistrer** permet de corriger une
proposition et de la garder privée sans l’approuver. Ces actions sont possibles
avant la première revue du commanditaire. L’API vérifie le paiement fictif, le consentement et l’état
réel des prestations. Un refus, une restriction de modération ou un blocage
enregistré reste applicable. La fiche garde son état de revue et la diffusion
ses propres conditions. L’exception figure dans l’audit de chaque action.

Selon l’étape, **Voir le calendrier** ouvre le créneau de la prestation et
**Ouvrir l’envoi** présente uniquement un envoi simulé lié au dossier.
**Retour aux moteurs**, la croix ou Échap ramènent à la carte d’origine après
vérification des modifications en cours. Pour consulter la page complète,
ouvrir le lien de la carte dans un autre onglet.

Le raccourci `yarn 6` utilise **Cohere** pour la préparation Preflight et
Calendrier AI. Les inférences externes peuvent être facturées dès que le
connecteur traite une tâche. Utiliser uniquement des données synthétiques.
Les paiements et les diffusions sociales restent simulés.

Si le lanceur signale `preflight-worker (exit 1)`, vérifier que la version de
Preflight accepte `COHERE_API_KEY_FILE` et les tarifs facultatifs (prise en
charge ajoutée dans `152208d`). Une version qui exige la clé en variable
d’environnement et deux tarifs peut quitter dès le démarrage. Relancer
`yarn 6` avec une version compatible suffit pour reconstruire l’image
concernée. Conserver les volumes et le montage de la clé par fichier.

Si `COHERE_API_KEY` contient déjà la clé dans `../openg7-preflight/.env`,
lancer simplement la commande depuis Funding.

```sh
yarn 6
```

Le lanceur extrait uniquement la valeur littérale de `COHERE_API_KEY` sans
exécuter le fichier ni charger les autres variables dans l’environnement.
Il monte une copie privée temporaire de cette clé dans le worker, puis la
supprime à l’arrêt ou en cas d’échec du lancement. Modifier le fichier source
invalide la réutilisation de la session au prochain lancement.

Pour choisir un autre fichier contenant uniquement la clé, indiquer son chemin
absolu hors des deux dépôts (droits `0600` sous Linux). L’option
`--cohere-key-file` a priorité sur `SANDBOX_PREFLIGHT_COHERE_KEY_FILE` dans
le terminal, puis sur le `.env` de Preflight. Un fichier explicite invalide
arrête le lancement. Les tarifs sont facultatifs et le coût reste inconnu
s’ils sont incomplets.

Pour retrouver la sandbox simulée sans clé ni appel à Cohere, utiliser
la commande suivante.

```sh
yarn 6 --preflight-mock
```

Les deux profils utilisent `../openg7-preflight`, le dépôt voisin de Funding.
Chacun conserve ses propres données et ports. Les options `--verify`,
`--cleanup-only` et `--cleanup-stopped` n’utilisent jamais Cohere.
Pour un autre emplacement, utiliser
`yarn sandbox:admin --preflight-root "C:/chemin/openg7-preflight"` et ajouter
`--preflight-cohere` pour sélectionner Cohere.
Les chemins relatifs sont résolus depuis le dépôt Funding; les chemins absolus
restent acceptés. Sous Windows, utiliser `/` pour les chemins dans les scripts Yarn.
Le dépôt choisi doit contenir son `package.json` OpenG7 Preflight et son `Dockerfile`.
Le lanceur construit ce checkout
sans le modifier et ajoute API, worker, identité signée locale et PostgreSQL privé
Preflight au même projet.
Le relais Funding `preflight-connector` démarre avec le transport éditorial
unifié activé par défaut (`PREFLIGHT_ENABLED=true`, `PREFLIGHT_CONTROL_ENABLED=true`).
Une décision déjà enregistrée dans la base du profil reste prioritaire.
Dans **Salle des moteurs → Preflight → Connecteur**, le propriétaire peut
suspendre ou réactiver le connecteur avec confirmation. Le serveur vérifie
le signal du relais et l’accès OAuth lors de l’activation et audite la décision.
Les approbations et les publications simulées restent des décisions explicites
dans leurs écrans propriétaires. Le mode sans
Preflight indique cette limite; il ne prétend pas que la préparation IA a fonctionné.

Le même lancement ouvre automatiquement un agent runtime sur l’hôte, limité aux
services `preflight-api` et `preflight-worker` de ce projet jetable. Il réutilise
le protocole authentifié de l’agent local sans utiliser sa cible `--local`.
Le port est attribué automatiquement; le token aléatoire et le journal restent
dans le répertoire temporaire privé du lancement (`preflight-runtime/agent.env`
et `journal.json`). Les variables internes `SANDBOX_PREFLIGHT_RUNTIME_URL` et
`SANDBOX_PREFLIGHT_RUNTIME_TOKEN` sont générées par le lanceur et transmises
uniquement à l’API sous les noms `PREFLIGHT_RUNTIME_AGENT_URL` et
`PREFLIGHT_RUNTIME_AGENT_TOKEN`. Aucune configuration manuelle de `.env` n’est requise.
Sur Docker Desktop, l’écoute reste sur loopback; sous Linux, elle utilise
l’interface privée du bridge Docker, vérifiée sur l’hôte. Aucun port PostgreSQL
ou socket Docker n’est exposé à l’API ou au Web.

Avant d’annoncer la disponibilité, le lanceur vérifie les deux services Preflight,
le heartbeat du relais Funding, OAuth et la lecture de l’agent depuis l’API.
Une nouvelle demande de démarrage depuis la turbine exige toujours une confirmation
propriétaire. L’agent revérifie les labels de propriété avant chaque observation
et démarrage; il ne reconstruit ni ne recrée de conteneur. À l’arrêt, il refuse
les nouvelles connexions et attend ses opérations avant le retrait de cette pile.
Les fichiers privés sont retirés avec le lancement; un échec de nettoyage conserve
la configuration pour diagnostic. Les autres piles restent indépendantes.
Une erreur d’écriture du journal n’empêche pas la fermeture de l’agent, la
libération du verrou ni le retrait contrôlé des conteneurs. Elle conserve le
répertoire de diagnostic et rend la commande en échec; si le retrait échoue
aussi, les deux erreurs sont conservées.
L’agent utilise la même sélection Docker que le lanceur : contexte explicite en
priorité, sinon `DOCKER_HOST` local lorsqu’il est fourni. Les paramètres TLS de
ce dernier restent appliqués. Aucun repli vers un autre daemon n’est effectué.
`yarn 1` conserve le lancement local habituel, distinct du bac à sable `yarn 6`.

`yarn sandbox:admin --verify --preflight-root C:/GitHub/openg7-preflight` ajoute
les contrôles de santé Preflight à la même recette navigateur. La recette confirme
les paiements et leurs dossiers, puis le scénario guidé décrit ci-dessous.

### Suivi du dossier

Dans la sandbox avec Preflight, **En direct** indique que le flux authentifié
`GET /api/admin/sandbox-events` est ouvert. Nginx relaie ce chemin SSE à Traefik
sur le réseau interne, sans port publié supplémentaire. Le navigateur relit son
dossier avec ses droits habituels après un signal ciblé. Un onglet partage son flux entre
les vues de la même session. Les thèmes `calendar`, `publication`, `journey`,
`contribution`, `backup` et `worker` peuvent arriver ensemble, séparés par des virgules. Le signal historique
`changed` demande une relecture générale. Le flux
ne transporte aucune donnée du dossier et ne pilote aucune commande du guide.

Après les migrations applicatives, le lanceur installe les déclencheurs de
[suivi des dossiers](../../tests/sandbox/001_stream.sql),
[de l’atelier et du calendrier](../../tests/sandbox/002_workshop_stream.sql) et
[du moteur Funding](../../tests/sandbox/003_worker_stream.sql), puis la
[classification des signaux](../../tests/sandbox/004_topics.sql)
uniquement dans PostgreSQL `acceptance`. PostgreSQL signale les écritures
validées des tables suivies, y compris celles des workers et du connecteur
Preflight. Les panneaux de médias et de publication sont relus même si le
résumé du paiement reste identique.
Les onglets partagent une connexion `LISTEN` par processus API.
Les notifications et les réponses HTTP d’écriture réussies sont regroupées
sur 100 ms. Le flux accepte 32 connexions simultanées par processus.

Pour un nouveau texte collectif simulé, le propriétaire peut décocher la
diffusion solo ou le report avant de confirmer les créneaux. L’objectif reste
deux commanditaires. La turbine ferme le groupe quinze secondes avant l’heure
prévue pour vérifier les autorisations. Elle conserve le texte approuvé du
seul commanditaire si personne ne rejoint la réservation. La diffusion garde
son horaire et son format collectif. La carte indique le nombre de participants.

En cas d’expiration sans envoi créé, le report autorisé demande à Calendrier AI
un seul remplacement dans les 24 heures suivant l’heure initiale, sous réserve
des échéances de la prestation. Une modification du contenu, du compte ou du
fournisseur empêche la nouvelle confirmation automatique. Une ancienne
réservation sans cette délégation demande une nouvelle décision du propriétaire.

Même sans navigateur, le signal interne `dispatch` réveille le moteur après
validation en base des réservations, des réglages du moteur ou des brouillons
et autorisations simulés. Le moteur programme le prochain créneau ou essai
autorisé et conserve la réconciliation de 30 secondes. Les contrôles de pause,
de droits et de livraison restent ceux du worker. Le raccourci Calendrier AI
relit les demandes en cours dans le panneau et garde le résultat visible
jusqu’à sa fermeture. Un signal de présence seul ne relit ni la file ni le dossier.

Les [déclencheurs de supervision](../../tests/sandbox/005_supervision.sql)
alimentent aussi les notifications de contribution, le dossier suivi, les
parcours, la file de travail et les sauvegardes. Seul le propriétaire reçoit
`backup`. Le marquage des notifications présentées reste arbitré par le serveur
entre onglets et ne provoque pas de nouvelle lecture en boucle.

La réponse publique `GET /api/public/fund-transparency` annonce le flux par
`X-OpenG7-Fund-Events: 1` uniquement dans cette sandbox. L’accueil et la
transparence ouvrent alors `GET /api/public/fund-events`. Ce flux séparé diffuse
seulement `changed` à la connexion et lorsque la projection publique varie,
hors horodatages techniques. Il accepte 64 connexions par processus. Les
lectures de secours persistent et la fermeture de la page libère le flux.
Une écriture privée ne doit jamais y révéler un dossier ou son identifiant.

Pour une répétition locale activée, le GET administratif d’une mission accepte
`Accept: text/event-stream`. L’API observe Preflight toutes les deux secondes,
avec huit observations au plus par connexion, huit flux simultanés et une
durée maximale de vingt secondes avant réauthentification. Le navigateur
conserve la limite de 60 observations et revient au GET JSON en cas de coupure.
Seules les commandes POST explicites peuvent lancer ou reprendre une mission.

Chaque ouverture (`ready`) relit le dossier. Le renouvellement (`renew`) après
20 secondes vérifie les droits et rattrape les changements manqués. En cas de
coupure ou sans Preflight, **Actualisation périodique** indique une lecture
toutes les cinq secondes. Masquer l’onglet suspend le suivi. **Actualiser**
reste disponible.

La recette `yarn 6 --verify` mesure dans deux onglets le délai entre
l’horodatage d’envoi SMTP simulé et la relecture de son état après notification.
Le seuil local est d’une seconde et suppose des horloges hôte et Docker alignées.

### Parcours guidé et bilan de la commande

Dans la turbine, créer une **commandite avec consentement public**. Le guide
suit les prestations de texte de l’engagement enregistré. Par exemple, au
palier de 10 CAD du catalogue par défaut, il suit un texte individuel Facebook,
deux textes collectifs (Facebook et LinkedIn) et la présentation Web.
Sous le circuit de traitement, **Scénarios de test** s’ouvre par défaut.
Vous pouvez replier la section. Elle se replie au lancement du guide et
s’ouvre à la mise en pause pour permettre la reprise. Son ouverture ne lance
aucune opération.
Si tous les créneaux sociaux issus de Cohere sont déjà proposés ou réservés
pour ce dossier, choisir **Continuer la simulation**. Le guide réutilise les
résultats existants. Cette autorisation ne permet pas de lancer une nouvelle
préparation. **Autre créneau** demande une confirmation distincte avant une
nouvelle inférence potentiellement facturable.

Pour un nouveau parcours, le propriétaire coche l’autorisation détaillée puis
choisit **Lancer le parcours complet**. Le guide complète au besoin la fiche
fictive et sa présentation privée, puis
s’arrête pour la revue du dossier. **Vérifier la fiche ici** rejoint la décision
dans la même fenêtre Simulation. La personne examine le contenu dans le panneau
de modération natif, sans chercher parmi les prestations de l’onglet Publication.

Après revue, le guide reconnaît les textes déjà approuvés pour chaque prestation
restante. Si tous les textes sont validés, inutile d’adopter aussi la proposition
Preflight dans l’Atelier. Une adoption qui change le texte source exige une
nouvelle revue du contenu. L’adoption seule ne programme aucun envoi.

Le Calendrier AI propose les créneaux individuels et collectifs. Choisissez
**Approuver le créneau** sur la carte Facebook ou LinkedIn, vérifiez le compte
et l’heure, puis **Approuver et programmer** pour autoriser la diffusion simulée.
Pour réserver plusieurs horaires, utilisez **Approuver tous les créneaux**
au-dessus des cartes. Avec un filtre, **Approuver les créneaux visibles**
se limite aux propositions affichées. Vérifiez le récapitulatif, puis choisissez
**Approuver et programmer**. Chaque carte indique la progression et conserve son horaire confirmé.
**Voir les options du calendrier** donne accès à **Autre créneau** et, pour
plusieurs propositions, à **Tout approuver**. Le guide vérifie les destinations
simulées concernées, permet leur préparation automatique et active le worker
du bac à sable pour les réservations confirmées. Dans le guide actif, chaque
validation relance la lecture du dossier. Le guide vérifie chaque changement
de réglage avant de passer au suivant. Les nouvelles propositions
assistées utilisent par défaut le flux continu de six minutes par destination.
Le planificateur conserve les réservations et les rendez-vous existants.

Dans le bac à sable isolé, choisissez **Tout approuver** puis **Approuver et programmer**
pour autoriser les diffusions simulées des créneaux affichés et effectivement réservés.
Le propriétaire peut le faire avant ou après les validations humaines. Le moteur
attend la revue du dossier et la validation des textes de chaque participant.
Il applique les autorisations au premier rendu automatique correspondant au
compte, à la prestation et à l’heure, dans la transaction de modération et de
programmation habituelle. Un collectif exige un accord pour chacun de ses membres.
Une modification manuelle du rendu ou un changement de créneau nécessite une
nouvelle décision. Les anciennes réservations ne sont pas converties.

Dans la salle des moteurs, ouvrez **Individuelles** ou **Regroupements**
avec un compte propriétaire, sans filtre de dossier et en simulation.
**Supervision** présente la publication sélectionnée, les partenaires, le
média disponible et les étapes observées. Les partenaires proposés sur la
page courante ne constituent pas encore un lot réservé. **Horaires** trie
les prestations de la page et conserve les filtres par réseau et par état.
La première page inclut les envois autorisés, en cours ou incertains.

**Diagnostic** rassemble les dépendances, les relevés du moteur Funding et
les actions de correction. Dans **Supervision** et **Horaires**, le pied du
panneau indique la présence du processus et le dernier cycle terminé, commun
aux deux turbines. Une destination désactivée ne déclenche pas le bandeau
d’incident.

**Historique** affiche les publications simulées déjà diffusées dans le
relevé disponible. La mention **En direct** est réservée à une turbine
observée en fonctionnement sur un relevé récent.

La salle des moteurs et la file ouverte suivent le flux de la sandbox sans
dépendre du guide. À la fermeture du simulateur, la connexion relit le relevé
puis chaque signal déclenche une lecture. Le cycle du serveur reste inchangé. **Actualiser** demande une
nouvelle lecture. Les deux vues restent en lecture seule. Aucun appel
d’inférence ni changement de réservation ne résulte de leur ouverture.
Pour un créneau expiré lié à une prestation sans envoi, le raccourci
**Calendrier AI → Replanifier** affiche la réponse sous le bandeau,
sans ouvrir de panneau. La turbine tourne pendant la transmission et
l’attente. Le résultat concerne seulement la prestation sélectionnée.
Replier le résultat actualise la file.
Les propositions expirées nécessitent toujours une replanification dans
Calendrier AI et une nouvelle confirmation. Une relance avec Cohere peut
être facturée. Une réservation active sur un autre créneau n’est pas déplacée.
Une autorisation manquante ou inapplicable nécessite une décision sur le rendu final dans **À valider**.

Une révision de la fiche conserve les créneaux dont l’API confirme encore
la validité pour chaque prestation. Le champ facultatif `sandboxDispatchRecorded`
du reçu indique l’accord donné sur le créneau. Le guide le comptabilise pendant
le regroupement, puis suit l’état de l’envoi dès sa création. Seul un reçu
de diffusion augmente le nombre de publications simulées confirmées.

Pour une réservation sans accord applicable, vérifiez le texte, le format,
la destination et la date. Pour un collectif, vérifiez aussi le nombre de
commanditaires. Un lot en attente de regroupement peut rester ouvert pendant
que les autres envois autorisés suivent leur horaire. **Individuelles** et
**Regroupements** affichent séparément leur progression. Choisir une turbine
filtre les cartes, les approbations groupées et les créneaux. Après validation
du texte et confirmation du créneau, la carte collective quitte la pile
principale et reste accessible dans **Regroupements**. Si une validation
manque à nouveau, la carte revient dans la pile. Le guide conserve le décompte global,
suit les réservations déjà confirmées et présente les brouillons individuels
en premier. Il attend tous les reçus et les preuves Web exigées avant de
terminer le parcours. Le guide présente un
envoi à la fois sous les turbines. **Approuver et programmer** confirme le texte final, la
destination et le créneau affichés pour ce seul envoi simulé. La modération
vérifie la version du contenu et le moteur vérifie la version de l’envoi.
Toute fiche de commanditaire encore en attente conserve sa revue distincte.
La turbine concernée tourne lentement pendant l’attente du créneau autorisé,
puis rapidement pendant l’envoi. Le moteur attend l’heure prévue et collecte
le reçu sans autre confirmation si la version approuvée reste valide.

Le checkout Preflight utilisé doit accepter les trois destinations du contrat
éditorial Funding : site, Facebook et LinkedIn. Les textes sociaux restent limités
à 2 500 caractères et chaque média conserve ses autorisations par destination.
Un ancien contrat qui refuse LinkedIn bloque la préparation; le guide n’enlève
pas silencieusement cette destination pour poursuivre.

La coche verte confirme le paiement reçu par le serveur. **Parcours et reçus**
affiche les étapes du scénario et le nombre de diffusions simulées confirmées
sur le nombre de passages sociaux attendus. Le bouton du guide rejoint la
prochaine décision dans la turbine sans la valider. Chaque passage social
simulé exige son propre reçu. Si une présentation Web est prévue, autorisez
sa visibilité après **Approuver tout** ou depuis la carte. Le guide attend la preuve de
livraison de la fiche, y compris la durée convenue le cas échéant.

Le **Bilan de la commande** présente chaque prestation, ses horaires, ses
références de preuve et les liens publics disponibles. Son taux de livraison
compte uniquement les preuves qualifiées du dossier, hors prestations ajustées.
Le scénario de simulation peut atteindre 100 % avec un taux de livraison
inférieur. Les reçus simulés sont identifiés séparément et ne valident aucun
engagement social réel.

La pause arrête l’accompagnement, sans annuler les envois déjà autorisés. Fermer
le panneau suspend ses prochaines actions; le retour reprend les lectures. Un
rechargement ou changement de session impose une reprise explicite. Le checkpoint
de cet onglet contient seulement des identifiants et les commandes déjà tentées,
sans contact, texte privé ou jeton. Un résultat incertain est recherché dans les
faits serveur avant la suite; le guide ne rejoue pas aveuglément une mutation.

La capacité `/api/admin/engine-room/sandbox-flow` est une lecture authentifiée,
absente des installations habituelles. Le flag privé
`FUNDING_SANDBOX_FLOW_ENABLED=true` est fourni uniquement par l’overlay sandbox
Preflight. Le démarrage refuse ce flag sans le projet jetable, sa base privée,
Stripe simulé, SMTP/SMS capturés et les adresses Preflight locales attendues.
La capacité vérifie les modes des destinations et la revue native du contenu
source, y compris son empreinte et les recours. Elle ne confère aucun nouveau
droit : chaque mutation utilise son endpoint habituel et son contrôle propriétaire.

`yarn 6 --verify` joue ce parcours avec de vraies API/DB/worker jetables et des
clics explicites tenant lieu des décisions humaines de recette. Il vérifie la
revue, l’adoption, la réservation et les autorisations. Pour la commande de
15 CAD de cette recette, il contrôle que les deux reçus individuels laissent
les deux collectifs et le Web en attente, puis nettoie sa pile. Sans Preflight,
cette recette complémentaire est ignorée.

1. Dans l'administration, ouvrir **Manette virtuelle · Essais**, puis la rubrique
   des paiements de test **Simuler un paiement réussi**.
2. Choisir contribution personnelle ou commandite et le montant. Régler le
   consentement public, lire les conditions présentées, puis cocher la
   confirmation du scénario fictif. L'offre et la charte s'affichent lorsque
   le parcours de commandite les requiert.
3. Cliquer sur **Simuler la réussite**, puis attendre **Paiement simulé confirmé
   par l'API**. Le panneau crée un Checkout normal et confirme sa réussite chez
   le fournisseur local ; celui-ci transmet un webhook signé à l'API. Seules les
   lectures serveur permettent d'annoncer le paiement confirmé.
4. Cliquer sur **Ouvrir le parcours et les actions à tester**. Le guide affiche
   le dossier, les étapes restantes et la prochaine action. Les boutons de la
   manette virtuelle se cliquent à la souris ; les contrôles habituels de la
   page restent utilisables. Fermer le panneau permet de reprendre la manette
   physique, après retour au neutre.
5. Vérifier factures, Attention et progression après les actions. Une approbation
   ne publie pas automatiquement. Une livraison sociale simulée ne constitue pas
   une preuve de réalisation réelle et peut donc laisser des engagements ouverts.

Pour une commandite confirmée, **Jouer le commanditaire ↗** ouvre le même Checkout
dans un nouvel onglet. Il indique **Paiement simulé déjà confirmé** : cliquer
sur **Continuer vers OpenG7** pour compléter la fiche et téléverser un logo et
des photos fictifs. Revenir ensuite dans l'onglet admin pour examiner les médias
et poursuivre le guide avec la manette. Cette consultation ne crée ni nouveau
paiement ni nouveau dossier.

Une interruption conserve le même identifiant de Checkout dans cet onglet.
La reprise recherche d’abord le paiement confirmé et son parcours côté serveur.
Si cette lecture échoue, elle conserve le checkpoint sans renvoyer la demande
au fournisseur. Un paiement non encore confirmé utilise le même Checkout simulé.
**Reprendre ce même paiement de test** poursuit ce dossier. **Autre scénario —
conserver le dossier précédent** démarre un nouvel essai et garde l'ancien
paiement et son historique dans la base de la sandbox.

Le formulaire public affiché par le lanceur reste une autre entrée pour essayer
la contribution depuis le début, ainsi que le refus ou l'expiration au Checkout.
Utiliser une adresse telle que `atelier@simulation.example.test` et des fichiers
synthétiques.

Aucun historique financier de recette n'est inséré au démarrage. Les migrations
et configurations initiales habituelles restent la source des réglages. Les
autres comptes synthétiques ne disposent pas de droits par défaut : un propriétaire
peut les attribuer dans **Accès et sessions**, notamment pour une décision qui
exige deux personnes distinctes.

## Vérification automatisée

```sh
yarn test:e2e:sandbox
```

Cette commande équivaut à `yarn sandbox:admin --verify` : elle prépare la même
pile sans seed financier, lance la recette navigateur avec Chromium installé,
puis nettoie la pile même si le test échoue. Elle ne reste pas en attente d'une
commande d'arrêt. Son lecteur interactif est désactivé pour laisser l’entrée
standard au navigateur, notamment sous Windows. La recette utilise l'origine OIDC et les vrais endpoints de
cette sandbox. Les preuves sont conservées sous `test-results/admin-sandbox/` ;
le manifeste public et les réponses API ne sont pas remplacés par des fixtures UI.

## Arrêter et limites

### Rattraper les bacs à sable abandonnés

Au lancement, `yarn 6` affiche un aperçu des anciens projets admissibles sans les
supprimer. Pour consulter cet aperçu sans démarrer une autre pile :

```sh
yarn 6 --cleanup-only
```

L’activation est explicite à chaque invocation :

```sh
yarn 6 --cleanup-stopped
```

Cette commande nettoie au maximum trois projets, puis lance la nouvelle sandbox.
Pour nettoyer sans lancer une nouvelle installation :

```sh
yarn 6 --cleanup-only --cleanup-stopped
```

Le rattrapage exige un daemon Docker local, un nom de projet `og7-acceptance-UUID`
et les labels exacts du projet et `org.openg7.admin-sandbox=true` sur **tous** ses
conteneurs et réseaux. Chaque ressource doit avoir plus de sept jours, chaque
conteneur doit être arrêté depuis plus de sept jours (ou créé sans démarrage), et
aucun réseau ne doit avoir de connexion. Une date absente ou invalide, une ressource
étrangère ou un conteneur actif exclut le projet. La session courante est exclue.

L’état est relu avant suppression; une modification du périmètre annule son
traitement. Les identifiants vérifiés sont retirés sans forcer l’arrêt. Les volumes,
images, caches et autres installations sont conservés. Les couches inscriptibles
des conteneurs supprimés disparaissent. La sortie horodatée indique le périmètre
et le résultat, sans environnement ni secret. Un échec partiel arrête le rattrapage;
relire `--cleanup-only` avant toute nouvelle tentative. Il n’y a ni purge globale,
ni relance automatique d’une suppression incertaine.

### Arrêt du lancement courant

Une seule session interactive est conservée par checkout et daemon Docker local.
La fermeture du terminal propriétaire ou de son entrée standard déclenche l’arrêt.
**Ctrl+C** et `stop` puis **Entrée** restent disponibles, y compris dans un pipe Windows.
Le lanceur vérifie les labels du projet, retire uniquement ses conteneurs et réseaux,
puis vérifie leur disparition avant de libérer la session.
Les volumes Docker du projet conservent les bases Funding et Preflight et les
médias. Relancer `yarn 6` pour reprendre la simulation à la même adresse.
**`yarn 6:reset` efface les bases Funding et Preflight et les médias de la
sandbox locale**, puis la relance à neuf. Ce raccourci appelle `yarn 6 --reset`
sans créer de sauvegarde. Réserver cette commande aux essais à recommencer.

Le suivi local est enregistré sous `.local/admin-sandbox/sessions/`, sans
identifiants d'accès. Le fichier local sous `.local/admin-sandbox/` contient les
ports et les empreintes de construction. Le lanceur détient un canal local propre
à sa session jusqu’à sa fermeture. Si le système réattribue son PID après un
arrêt forcé, l’absence de ce canal permet de reprendre le projet enregistré.
Deux lancements simultanés sont sérialisés. Aucun signal
de terminaison n'est envoyé à un PID enregistré : un lanceur vivant reçoit une
demande liée à son identifiant de session. S'il ne termine pas son nettoyage dans
le délai, le nouveau lancement échoue au lieu de créer une pile supplémentaire.

Un arrêt forcé, un crash ou l'arrêt de la machine peut empêcher le nettoyage
immédiat. Au lancement interactif suivant, si le processus enregistré est mort,
seul son projet est récupéré après vérification du daemon local et des labels de
chaque ressource. Les conteneurs sont arrêtés puis retirés sans suppression forcée;
les réseaux doivent être sans connexion. Volumes et images sont conservés. Un
résultat incertain conserve le suivi pour vérification à la prochaine invocation.

Les piles créées par l'ancien lanceur ne disposent pas de ce suivi : elles ne
sont pas choisies arbitrairement comme session précédente. Leur rattrapage reste
celui décrit ci-dessus. `--cleanup-only` ne remplace aucune session et `--verify`
conserve une recette indépendante, sans lecteur concurrent de l'entrée standard.

Si le nettoyage échoue, le lanceur conserve les fichiers de diagnostic et signale
leur emplacement. La copie de la clé Cohere est supprimée séparément.
Vérifier le projet `og7-acceptance-…` affiché au démarrage avant
toute reprise manuelle ; ne pas lancer une suppression globale Docker.

Le manifeste `/openg7-sandbox.json` annonce seulement la capacité de présentation
locale, version 1. Le proxy `/__sandbox/stripe/` rejoint uniquement le fournisseur
de cette pile. Ils ne sont pas ajoutés aux déploiements habituels. La sandbox
refuse un daemon Docker distant, utilise des ports loopback et ne configure aucun
paiement, courriel ou réseau social réel. Une manette virtuelle ou simulée ne
qualifie pas une manette USB/Bluetooth physique.
