# Configurer les accès et les alertes

La production exige les comptes OIDC avec MFA vérifié avant de démarrer l'API.
Les alertes restent désactivées par défaut. Aucun compte externe, webhook externe
ou environnement de production n'est créé par les tests.

## Comptes nominatifs

Pour le développement Windows/Docker avec Keycloak réel, suivre le
[guide local HTTPS et OTP](keycloak-local.md). Il prépare le fournisseur et les
deux bases privées avant le démarrage d'OpenG7, avec les mêmes contrôles OIDC/MFA
par défaut. L'[exception mot de passe seul](keycloak-local.md#connexion-locale-sans-double-facteur)
conserve les comptes Keycloak uniquement en développement sur HTTPS localhost ;
elle est explicitement activée et refusée en production.
Sur une DB identité neuve, sa [préparation automatique locale](keycloak-local.md#premier-utilisateur-local)
peut créer la première personne et transmettre son subject propriétaire ;
le changement de mot de passe et l'enrôlement OTP restent personnels.
Le [provisionnement HTTPS au déploiement](keycloak-provisioning.md), facultatif,
prépare aussi une personne sur une base existante ou en production et transmet
son UUID vérifié à l'API. Il conserve les comptes, mots de passe et OTP existants.
En production, préparer d'abord l'identité seule, puis changer le mot de passe
et enrôler OTP avant la livraison applicative. Le contrôle d'enrôlement ne
remplace pas la qualification d'une connexion complète avec les deux facteurs.

Pour le fournisseur hébergé sur le VPS OpenG7, suivre le
[premier démarrage Keycloak](keycloak-vps.md#premier-demarrage-oidc) : DNS/HTTPS, realm et client confidentiel,
enrôlement OTP, bootstrap, sauvegarde et restauration de sa DB distincte.
Ce choix d'hébergement ne remplace pas les contrôles API ci-dessous.

Pour un fournisseur externe, laisser `FUNDING_KEYCLOAK_ENABLED=false` et préparer
son client confidentiel et son MFA. Les exigences API suivantes s'appliquent
également à ce fournisseur.

1. Préparer le schéma complet actuel, dont `020` pour l'identité, selon
   la [procédure et l'adoption des bases existantes](database-migrations.md). En
   production, vérifier une sauvegarde avant toute migration autorisée, puis
   utiliser le [compte API limité](../docker-deployment.md#compte-postgresql-applicatif)
   distinct du propriétaire des migrations.
2. Enregistrer un client confidentiel OIDC auprès du fournisseur choisi,
   avec flux authorization code et PKCE S256, scopes `openid profile`.
   Son callback exact est `https://<site>/api/admin/auth/callback`, sans wildcard.
3. Définir les variables de `.env.example` : `FUNDING_ADMIN_AUTH_MODE=oidc`,
   issuer HTTPS, client ID, secret et subjects des premiers propriétaires.
   `FUNDING_PUBLIC_BASE_URL` doit désigner l'origine HTTPS commune Web/API.
   En production, `FUNDING_PRIVATE_DATA_ENCRYPTION_KEY` est obligatoire :
   exactement 32 octets aléatoires en base64 standard, avec copie de récupération
   protégée. Les secrets du mode token ne sont pas requis en OIDC.
   Créer les personnes chez le fournisseur et relever leur `sub` vérifié, ou
   utiliser le provisionnement géré pour la première personne Keycloak.
   Sur une base neuve, transmettre au moins un subject à l'API dans
   `FUNDING_ADMIN_OIDC_OWNER_SUBJECTS`, explicitement ou par le provisionnement :
   l'API crée son compte propriétaire lors de sa première connexion MFA réussie.
   Une liste vide dans l'environnement chargé par l'API suppose un propriétaire
   actif déjà présent pour cet issuer ; elle ne permet pas d'amorcer une base neuve.
4. Exiger le MFA chez le fournisseur. Vérifier qu'il retourne le claim signé
   `amr` contenant `mfa`, ou configurer `FUNDING_ADMIN_OIDC_MFA_ACR` uniquement
   avec les valeurs dont le fournisseur garantit la signification MFA.
5. Tester une connexion propriétaire et le refus d'une connexion sans MFA.
   Ouvrir **Sécurité et gouvernance → Accès et sessions** pour ajouter les
   autres subjects et choisir leur rôle. Vérifier les refus API avec un lecteur.
6. Révoquer une session et confirmer son refus à la prochaine requête.

Modifier un compte ferme toutes ses sessions. Le dernier propriétaire actif
ne peut être rétrogradé ou désactivé. Le propriétaire doit confirmer les
changements et les révocations dans l'interface. La déconnexion termine la
session OpenG7; elle ne ferme pas la session globale chez le fournisseur.

À l'ouverture de la confirmation de révocation, le bouton reçoit le focus et
devient visible par un défilement immédiat. Le défilement animé de la page ne
doit pas déplacer cette cible pendant son activation, notamment sur mobile.
Échap annule la confirmation et rend le focus au déclencheur.

Une panne OIDC refuse la connexion : aucun retour automatique au secret
racine. Le mode `token` est réservé aux environnements explicitement
`development` ou `test`; la production le refuse au démarrage, même avec des
secrets présents. Les migrations additives peuvent rester.
Les paramètres OIDC passent par les variables explicites du service API dans
Compose, sans transmettre le fichier `.env` complet au conteneur.

Dans l'administration, les indicateurs de configuration OIDC décrivent les
paramètres chargés. Le cockpit affiche aussi la santé **Keycloak/OIDC** : il
vérifie par HTTPS la discovery et, pour Keycloak géré, les clés publiques JWKS,
sans authentification. L'exception HTTP de boucle locale reste réservée au
développement.
L'overlay Docker identité configure aussi la readiness interne Keycloak sur
`http://keycloak:9000/health/ready` via `FUNDING_KEYCLOAK_HEALTH_URL`, sans port
publié : elle doit confirmer la santé du serveur et de ses connexions DB.
Hors Docker, sans cette URL interne configurée, la preuve se limite à la
discovery et aux clés publiques ; elle ne vérifie pas la DB identité.
Des métadonnées invalides ou un fournisseur inaccessible donnent **Indisponible** ;
le mode `token` donne **Non configuré** sans appel au fournisseur. Le contrôle est
borné à 2,5 secondes, partagé entre les lectures concurrentes et mis en cache
60 secondes. Cet état ne valide ni MFA, ni secret client, ni compte propriétaire ;
une connexion complète reste nécessaire pour ces garanties.

L'exception HTTP de boucle locale est refusée dès que `NODE_ENV` ou
`FUNDING_PLATFORM_ENV` vaut `production`, pour OIDC comme pour les alertes.
Pour les garde-fous de démarrage et d'administration, `FUNDING_PLATFORM_ENV`
explicite fait autorité : seules `development`, `test` et `production` sont
acceptées exactement. Une valeur vide ou inconnue arrête l'API. Si cette variable
est absente, `NODE_ENV` fournit l'environnement avec les mêmes valeurs autorisées;
sans les deux variables, le défaut reste `development`. Un lancement standalone
avec seulement `NODE_ENV=production` exige donc aussi `FUNDING_ADMIN_AUTH_MODE=oidc`.
Une plateforme explicitement
`development` ou `test` permet les piles locales dont Node est optimisé en production.
Les réponses administratives, dont les sessions et exports privés, portent
`Cache-Control: no-store`; les politiques explicites `private, no-store`
restent valables. Les caches des ressources publiques restent distincts.

Toutes les routes `/admin/` et `/api/admin/` partagent la limite administrative.
Chaque groupe de limitation conserve au plus 5 000 adresses actives par processus;
au plafond, une nouvelle adresse reçoit `429` et `Retry-After` jusqu'à libération
d'une entrée expirée, sans remettre à zéro les compteurs des clients existants.
Une limite configurée à zéro reste désactivée. Ces compteurs locaux ne sont pas
partagés entre plusieurs instances API.

La page est `/admin/fundraiser/access`. Elle exige le rôle propriétaire côté
API. Les sessions OIDC durent une heure sans renouvellement automatique;
`FUNDING_ADMIN_SESSION_TTL_MINUTES` concerne seulement le mode `token`.

Hors production, le mode `token` exige deux secrets aléatoires distincts d'au
moins 32 caractères : `FUNDING_ADMIN_TOKEN` et `FUNDING_ADMIN_SESSION_SECRET`.
Aucune administration anonyme ni signature avec l'identifiant public du projet
n'est permise. La durée configurée est un entier de 1 à 60 minutes, avec 60
minutes par défaut; une valeur invalide bloque le démarrage. Les paramètres
token sont ignorés lorsque le mode OIDC est choisi.

Le secret racine sert uniquement à `POST /api/admin/session` ou son alias
`/admin/session`, dans un corps JSON `{ "token": "<secret local>" }`. Une origine
navigateur étrangère est refusée. Les autres routes administratives exigent le
jeton de session signé, transmis avec `Authorization: Bearer <sessionToken>`;
un secret racine transmis directement reçoit `401`. Ces sessions locales restent
partagées et sans révocation individuelle; elles ne remplacent pas OIDC/MFA.
En production, l'échange token reçoit `403` et aucune session token n'est acceptée.

| Rôle OIDC    | Autorisations                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Lecteur      | Lectures opérationnelles, recherche et requêtes de l'Assistant; aucune mutation                                                            |
| Opérateur    | Lectures et actions explicitement permises de revue, médias, publications, reprise/renvoi de courriels et préparation de brouillons        |
| Propriétaire | Toutes les opérations, dont dépenses, remboursements, backfill, CSV privé, configuration, renvoi d'accès commanditaire et comptes/sessions |

Les lectures de configuration, d'accès et de destinataire de renvoi commanditaire
sont également réservées au propriétaire. La liste exacte des mutations de
l'opérateur est dans `adminRoleAllows` (`apps/funding-api/src/admin-identity.ts`);
une nouvelle mutation est refusée par défaut. Les confirmations métier restent
obligatoires même avec le rôle approprié.

Le [reçu de renvoi documentaire](../technical/admin-api.md#document-resend-receipts)
est réservé aux opérateurs/propriétaires et à l'acteur de l'audit d'origine.
UUID, type et document doivent correspondre ; un autre acteur reçoit le même
résultat absent. Une rétrogradation en lecteur interdit cette lecture. Le mode
token local conserve son identité partagée, sans isolation individuelle ajoutée.

Le marqueur de présentation d’un [toast de contribution](contribution-activity.md)
est accessible aux trois rôles, uniquement pour l’acteur authentifié. Il ne
modifie aucun dossier ni autorisation de publication. Les comptes OIDC ont des
marqueurs distincts ; le mode token partagé conserve une identité commune.

Le navigateur découvre le mode avec `GET /api/admin/auth/config`. En OIDC :

- `GET /api/admin/auth/start` ouvre la connexion;
- `GET /api/admin/auth/callback` vérifie le retour du fournisseur;
- `GET /api/admin/auth/current` restaure l'identité de session;
- `POST /api/admin/auth/logout` révoque la session OpenG7;
- `GET /api/admin/access` liste les comptes et sessions;
- `POST /api/admin/access` modifie un compte ou révoque une session.

Cette mutation exige `confirmation` égal au `subject` du compte ou au `sessionId`
visé, après la décision explicite dans l'interface. Une confirmation absente ou
différente donne `400 CONFIRMATION_REQUIRED`; le retrait du dernier propriétaire
donne `409 LAST_OWNER`. Une session absente, expirée ou révoquée donne `401` sur
les lectures et mutations d'accès; un rôle insuffisant ou une origine refusée
donne `403`. Une indisponibilité de persistance ou d'audit donne
`503 ACCESS_UNAVAILABLE`, sans valider le changement. Révoquer à nouveau une
session ne répète pas son audit. L'opération
reste limitée aux comptes de l'issuer configuré.

API et Web doivent être mis à jour ensemble : les anciens clients sans
confirmation doivent actualiser la page. Aucune migration supplémentaire.
Dans la Console de décision, une restauration OIDC qui change de compte, de session
ou de rôle invalide les lectures en cours et efface la sélection et la file.
Une réponse tardive de l’ancien contexte ne doit pas fermer la nouvelle session.
Le reçu de commande en attente reste récupérable par le compte d’origine.

Après un refus `401` pendant une revue ou un changement d'accès, le formulaire
privé est fermé et la connexion explique que la session a expiré ou été révoquée.
Les pages Contributions, Factures, File courriel et Dépenses appliquent aussi cette
règle aux lectures et actions privées, ainsi qu'à une invalidation de session
détectée par une autre requête. Elles effacent les données, sélections et brouillons
privés, ferment les confirmations et les aperçus ; une réponse commencée sous
l'ancienne session ne peut ni les réafficher, ni déclencher un téléchargement, ni
réenregistrer son jeton. Un refus de lecture `403` retire aussi les données
affichées, sans annoncer une expiration de session. Sur Factures et File courriel,
un échec technique peut conserver un dernier état connu explicitement signalé
comme non actualisé.
Une révocation prend effet aux vérifications d'autorisation suivantes; elle
n'annule pas rétroactivement une opération déjà autorisée par le serveur.

Le panneau de modération distingue session expirée (`401`), droits insuffisants
(`403`), sujet absent (`404`), contenu modifié (`409`) et indisponibilité technique.
Une erreur laisse la décision désactivée ; Réessayer recharge le contenu exact et
exige une nouvelle confirmation. Une session refusée ferme le panneau et conduit
à la reconnexion. La validation API de la version et de l'empreinte reste obligatoire.

## Recette des accès administrateurs

`yarn test:e2e:identity` compile l'API et le Web, puis lance Chromium avec une
base PostgreSQL 16 jetable et un fournisseur OIDC local signé. Prérequis : Node 22,
Yarn 4, Docker local, image `postgres:16-alpine` et Chromium installé. Aucune
configuration `.env`, base existante ou identité externe n'est utilisée.

La recette [navigateur](../../tests/identity/admin-identity.spec.ts) exerce :

- création de comptes opérateur et lecteur par le propriétaire, confirmation
  exacte et protection du dernier propriétaire;
- revue d'un dossier par l'opérateur, refus API des mutations du lecteur et
  des fonctions réservées au propriétaire;
- changement de rôle alors qu'une action confirmée attend encore dans le
  navigateur, révocation de toutes les sessions du compte, refus de l'action
  et reconnexion avec les nouveaux droits;
- annulation puis révocation d'une seule session, rejeu sans double audit,
  maintien de l'autre session, expiration serveur, désactivation/réactivation
  d'un compte et déconnexion;
- refus sans MFA, signature invalide, membre inconnu et panne d'échange OIDC,
  sans retour au jeton racine, puis connexion après rétablissement.

Les dossiers et métadonnées de médias sont préchargés et synthétiques; cette
recette ne qualifie ni le paiement ni le stockage des images. Les appels API et
les contrôles de signature, PKCE, nonce, origine et sessions sont réels. Le Web
compilé est servi localement avec un proxy vers l'API; cette recette ne qualifie
pas nginx, HTTPS, le fournisseur OIDC réel ni son dispositif MFA. Le HTTP est
limité à la boucle locale dans le mode de test déjà autorisé par l'API.

La CI exécute cette recette après les builds existants. Les traces d'échec et
le rapport sont sous `test-results/identity/`; la base et les processus possédés
par la recette sont arrêtés en fin d'exécution. Des tests UI séparés vérifient
FR/EN à 390 et 1280 px, la confirmation au clavier, le dernier propriétaire et
la fermeture du formulaire après expiration.

Les [parcours de révocation financière](../../tests/identity/financial-access-revocation.spec.ts)
relient aussi l'OIDC réel de test aux lectures Factures/File courriel et aux
confirmations de renvoi à une adresse corrigée, publication d'allocation et
remboursement. Ils vérifient le refus avant tout effet métier, la purge et les
réponses tardives ; seuls les refus `403`, `404` et `503` ciblés sont injectés dans
le scénario de diagnostic. La [boucle de correction et recours](../../tests/identity/moderation-correction-reconsideration.spec.ts)
exerce N1, correction privée, N2, recours, affectation propriétaire et résolution
expliquée N0 avec deux acteurs, PostgreSQL et SMTP local. Elle vérifie les audits,
la confidentialité et l'absence d'approbation commerciale ou de publication
implicite. Ces fichiers décrivent les garanties testées ; leurs résultats doivent
être rattachés à la révision exécutée.

Validation locale du 24 septembre 2026 sur `fc2a9f6` avec les changements locaux :
2 parcours Chromium réussis en 25,5 secondes, 15 tests PostgreSQL ciblés
(identité et pilotage), 295 tests Node, 4 tests UI FR/EN et 4 contrôles
d'accessibilité sur plusieurs navigateurs réussis. Le premier démarrage WebKit bureau a
dépassé son délai de 30 secondes; le contrôle isolé est ensuite passé en
7 secondes. Builds API/Web/SSR, TypeScript et lint passent; restent l'avertissement
lint existant et le budget Angular initial dépassé (818,98 ko pour 800 ko).

Suivi du 25 septembre 2026 : la
[CI de la PR #171](https://github.com/OpenG7/openg7-funding-platform/actions/runs/36088163635)
échoue sur les quatre variantes du test UI des accès, avant les recettes OIDC
et de restauration. La trace montre une seconde confirmation sans clic effectif,
suivie d'une tentative de focus sur le bouton encore désactivé; aucune mutation
d'accès n'est envoyée. Le test attend désormais l'activation initiale, la remise
à zéro visible de la confirmation après modification du rôle, puis la nouvelle
activation et le focus avant Entrée. Il vérifie la réponse `409 LAST_OWNER`
et le retour à une confirmation non cochée après ce refus. Les délais et les
contrôles applicatifs restent inchangés; aucune relance automatique du test.

Sur `e832009` avec ce correctif local, les **192 tests UI admin** passent en
5,8 minutes, sans reprise, ainsi que le parcours de restauration sur API et
PostgreSQL jetables. Le build Angular/SSR (24 routes), TypeScript, lint et les
contrôles documentaires passent; l'avertissement ESLint préexistant subsiste.
La suite admin utilise des API interceptées : cette correction de synchronisation
ne remplace pas la recette OIDC réelle et ne constitue pas encore une réussite
de la CI GitHub, à confirmer après publication du correctif.

### Diagnostic de configuration avant recette

```sh
node scripts/services-check.mjs --env <configuration-de-test> --env-only
```

Le diagnostic vérifie les paramètres du mode `FUNDING_ADMIN_AUTH_MODE` choisi
(`token` par défaut hors production), refuse un mode inconnu et exige OIDC en
production. En mode token, il contrôle les deux secrets distincts d'au moins
32 caractères et la durée de 1 à 60 minutes. En OIDC, il contrôle issuer,
client ID, secret client, origine publique HTTPS sans identifiants, origine
commune Web/API et présence de PostgreSQL. Les secrets et la durée du mode token
ne sont pas exigés. Une liste de propriétaires absente produit un avertissement :
un propriétaire actif doit déjà exister en base pour permettre l'administration.
Les listes de subjects ou d'ACR renseignées mais vides ou factices sont refusées.

Le canal d'alertes est signalé comme désactivé si URL et secret sont absents.
Dès qu'un des deux est renseigné, le diagnostic exige une URL HTTPS sans
identifiants intégrés et un secret d'au moins 32 caractères. Il contrôle aussi
l'origine publique et la présence de PostgreSQL. Cette vérification de préparation
au déploiement exige HTTPS, y compris pour les URL de boucle locale ; l'exception
HTTP des recettes locales de l'API ne constitue pas une configuration déployable.

Les valeurs privées ne sont jamais affichées. Aucun appel OIDC, SQL ou webhook
n'est effectué. Le rapport distingue paramètres présents, avertissements et
champs bloquants (sortie non nulle). Il ne vérifie ni les migrations appliquées,
ni les comptes existants, ni les claims MFA, ni le processus d'alertes ou la
réception. Les recettes de connexion, révocation et réception restent nécessaires,
même si la commande réussit ; un ACR configuré ne prouve pas sa signification MFA.

Validation du 25 septembre 2026, base `dbcee02` avec ce correctif local, sous
Windows et Node 22.23.2 : `node --test tests/services-check.test.mjs` réussit
ses **45 tests**, sous-tests inclus, sur des fichiers synthétiques. Ils couvrent
les deux modes, les configurations incomplètes, les URL interdites, l'isolation
`--env-only` et l'absence de valeurs privées dans le rapport. Aucun fournisseur
réel n'est sollicité par cette validation.

## Proposition de canal d'alerte

Créer un canal privé **opérations** avec une intégration HTTPS indépendante du
courriel de la plateforme. Un récepteur ou relais traduit le contrat ci-dessous
dans le format du canal retenu. Ne pas renseigner un webhook Slack/Teams
directement sans adaptateur compatible avec ce contrat.

Configurer `FUNDING_OPERATIONS_WEBHOOK_URL`, un secret de signature d'au moins
32 caractères et `FUNDING_PUBLIC_BASE_URL`, avec PostgreSQL et la migration
`021`. Les secrets restent côté serveur. Le webhook et l'origine publique doivent
être des URL HTTPS sans identifiants intégrés; HTTP est admis uniquement sur
`localhost`, `127.0.0.1` ou `[::1]`, hors production. Le lien administratif utilise
l'origine publique, sans son chemin, sa requête ni son fragment. Une URL invalide
arrête le processus sans reprendre sa valeur dans l'erreur.
Le processus charge uniquement son environnement explicite :

```sh
# Après compilation, depuis un environnement de test explicitement configuré :
node --env-file=<configuration-de-test> scripts/operations-watch.mjs --once
```

Le premier lancement peut envoyer des alertes : utiliser un récepteur de test
avant le canal réel. Le mode continu interroge la base toutes les 30 secondes.
L'overlay `docker-compose.operations.yml` permet un processus distinct utilisant
l'image API construite. Aucun port supplémentaire n'est publié.
Après qualification du récepteur, définir explicitement
`FUNDING_OPERATIONS_WATCHER_ENABLED=true` dans la configuration autorisée.
`deploy.sh`, `check.sh` et `rollback.sh` incluent alors l'overlay. La présence de
credentials seule ne l'active pas. La livraison utilise la révision API choisie,
valide sa configuration avant migration, puis vérifie sa santé.

```sh
# Exemple d'activation, à exécuter uniquement sur l'environnement autorisé :
docker compose -f docker-compose.yml -f docker-compose.operations.yml up -d operations
```

Le healthcheck vérifie le signal de vie du processus et l'accès à la table des
alertes; il ne prouve pas la réception des notifications. Un récepteur indisponible
laisse les alertes dans la file. Docker marque une DB inaccessible comme malsaine;
`restart: unless-stopped` redémarre un processus terminé, pas un conteneur seulement
malsain. La boucle reprend après rétablissement de la DB.

La livraison conserve l'image propre au worker dans
`openg7-funding-operations:rollback` et son état dans
`backups/deployment-rollback.env`. Le rollback restaure cette image; si la livraison
était la première activation, il arrête le nouveau worker. Un worker existant sans
le commutateur activé bloque la livraison pour éviter de laisser une ancienne image
tourner. Les images de retour doivent inclure le script de santé; vérifier ce point
lors de la première adoption du cycle géré. Aucun rollback ne restaure la DB.

Incidents couverts : courriel en échec, événement Stripe en échec ou bloqué
depuis 15 minutes, et lecture PostgreSQL indisponible. Les factures manquantes,
publications en retard et avertissements financiers restent dans la file admin.
Le processus n'envoie pas de notification de rétablissement; il ferme l'épisode
en base et permet une nouvelle alerte lors d'une récidive.
La lecture des incidents et leur synchronisation sont sérialisées : un surveillant
en attente du verrou relit les sources après l'avoir obtenu. Un incident résolu
avant une reprise ne déclenche plus de livraison. Une requête déjà partie peut
encore être reçue après le rétablissement; le dossier admin reflète l'état courant.

Le JSON contient `eventId`, `type`, `severity`, `firstSeen`, `adminUrl`.
Il ne contient aucun destinataire, nom, montant, texte de courriel, identifiant
Stripe ou erreur fournisseur. Vérifier la signature hexadécimale
`HMAC-SHA256(secret, timestamp + "." + corps_brut)` reçue dans
`X-OpenG7-Signature`, limiter l'âge de `X-OpenG7-Timestamp`, puis dédupliquer
`X-OpenG7-Event-Id`. Répondre en 2xx après acceptation durable.

Les échecs sont repris avec délai croissant, plafonné à une heure. Un bail
empêche deux workers de prendre simultanément la même alerte. Un arrêt après
réception mais avant acquittement DB peut provoquer une répétition du même ID.
Les lignes `operations_alerts` exposent les tentatives et échéances pour le
diagnostic; les logs de contrôle n'affichent aucun secret.
`status: "checked"` signifie que le cycle DB a réussi, et `delivered` compte les
acquittements de ce cycle. Un refus du récepteur reste en file même si `--once`
se termine avec le code 0 : ce résultat ne prouve pas la réception de toutes les
alertes. Vérifier aussi les alertes non résolues sans `delivered_at` et leur
`next_attempt_at`. Un échec DB termine `--once` avec le code 1.

Pendant une indisponibilité DB, l'identifiant de secours reste seulement en mémoire
du processus. Ses reprises conservent cet ID, mais un redémarrage pendant la panne
peut produire un nouvel ID; il ne bénéficie pas de la déduplication persistante
des incidents enregistrés dans `operations_alerts`.

Prévoir une surveillance externe du site et du processus : une panne du VPS
ou du récepteur ne peut être annoncée par ce seul canal. Tester périodiquement
la réception d'une alerte synthétique sur l'environnement de test.

### Recette isolée des alertes

```sh
yarn build
node --test tests/integration/operations-alerts.integration.mjs
node scripts/admin-acceptance.mjs tests/playwright/operations-alerts-acceptance.spec.ts
yarn exec playwright test --config tests/playwright-recovery.config.mjs operations-container.spec.mjs
```

La recette conteneur utilise le vrai overlay et un récepteur signé local : API
arrêtée, refus du récepteur, reprise, redémarrage, panne PostgreSQL et retour à
l'état sain. Les commandes de livraison/révision/rollback sont testées séparément
avec Docker simulé; cela ne qualifie pas un déploiement VPS réel.

Les tests PostgreSQL utilisent des bases neuves jetables : concurrence sur le
verrou, bail actif puis expiré, échéance de reprise, plafond d'une heure, refus
des redirections et résolution avant nouvelle tentative. Le vrai script `--once`
est également exécuté avec une connexion refusée à sa DB de test; le récepteur
local vérifie la signature de l'alerte d'indisponibilité et la sortie non nulle.

La recette Chromium crée trois incidents synthétiques (courriel en échec, Stripe
en échec et Stripe bloqué). Un récepteur lié à la boucle locale du conteneur API
répond 503, accepte ensuite en perdant la réponse, puis acquitte les reprises.
Chaque cycle redémarre le vrai script; deux processus se disputent aussi la file.
Douze requêtes pour ces incidents produisent six notifications logiques : trois
épisodes initiaux, puis trois récidives après résolution. Le récepteur de test
conserve les IDs en mémoire; un adaptateur réel doit les stocker durablement.
Le navigateur suit le lien sans session, se connecte, consulte l'événement Stripe
puis le courriel en échec, en français sur ordinateur et en anglais à 390 px.
Le rapport des alertes est conservé dans `test-results/acceptance/`, avec les
traces navigateur en cas d'échec.
Ce test qualifie le contrat et la reprise locale, sans envoi vers un canal externe.

<a id="isolated-operational-assurance"></a>

## Assurance opérationnelle isolée

Le chantier 6 ajoute `yarn assurance:admin`. Sans `--run`, la commande affiche
seulement son plan. L'exécution demande Node 22, le build TypeScript et Docker
avec `postgres:16-alpine` disponible :

```sh
yarn build
yarn assurance:admin --plan
yarn assurance:admin --run --cycles=3 --interval-ms=1000
```

Chaque cycle possède une base PostgreSQL neuve, un récepteur HTTP lié uniquement
à la boucle locale et un journal Preflight temporaire. La commande n'utilise
ni `.env`, ni URL de base configurée, ni destinataire externe. Les six contrôles
fixes vérifient les épisodes natifs d'alerte, les lectures administratives, la
préparation privée idempotente, la réconciliation Preflight, le maintien d'une
publication incertaine et le nettoyage. Les paiements et publications présents
dans ces fixtures sont des faits synthétiques de test ; aucun worker de diffusion
ni fournisseur financier ou modèle payant n'est appelé.

Les cycles sont séquentiels : l'intervalle commence après la fin du précédent.
Les bornes sont 1 à 12 cycles et 1 à 60 secondes entre cycles. Une interruption
arrête les nouveaux cycles, laisse terminer le contrôle et le nettoyage en cours,
puis rend un statut incomplet. Un nettoyage non confirmé arrête les cycles suivants.
Le répertoire temporaire est vérifié avant sa suppression ; le conteneur est
celui possédé par la recette.

Trois observations restent distinctes : incidents réels du worker d'alertes,
recette native Preflight et santé des contrôles synthétiques. Le suivi synthétique
ouvre un épisode par contrôle défaillant ou indisponible, conserve son identité
pendant la panne et le ferme seulement après une observation saine. Une lecture
absente ne prouve jamais une reprise. Cet historique couvre une invocation de la
commande ; il n'est pas un stockage durable partagé entre jobs CI et n'envoie
aucune notification externe.

La recette des alertes utilise les vrais services et leurs épisodes PostgreSQL.
Le récepteur de test accepte durablement un événement, perd volontairement son
acquittement, puis la fixture vérifie cette acceptation avant de rendre une reprise
éligible. Deux tentatives donnent une notification logique grâce au même ID et au
dédoublage SQL du récepteur. La résolution puis la récidive produisent un nouvel
épisode. L'avancement de l'échéance appartient exclusivement à cette base jetable :
le backoff natif reste inchangé. Cela ne rajoute pas de lecture distante de reçu au
worker réel, qui conserve son contrat de livraison au moins une fois.

Pour Preflight, le service natif retrouve son journal après redémarrage. Si
l'observation distante est indisponible, il conserve l'incertitude sans soumettre
une seconde mission. Une absence confirmée par 404 autorise seule la reprise avec
les mêmes IDs de mission et d'événement. L'état `waiting_input` reste bloqué et
n'autorise aucune décision métier ; voir la [recette propriétaire](../technical/preflight-rehearsals.md).
Pour une opération réelle, relire le serveur et réconcilier la même opération
avant toute reprise, avec ses droits, version et autorisation native ; les
[conditions de réception](sponsorship-delivery-adoption.md#réception-avant-mise-en-service)
restent applicables. La recette ne libère jamais un compte de publication incertain.

Un exercice explicite reproduit deux observations indisponibles puis une reprise :

```sh
yarn assurance:admin --run --cycles=3 --interval-ms=1000 --exercise=failure-recovery
```

Sa sortie attendue est non nulle, même après résolution : les échecs précédents ne
disparaissent pas. Le rapport agrégé `test-results/admin-operational-assurance.json`
est ignoré par Git et remplacé à chaque invocation ; l'archiver avant une autre
exécution si nécessaire. Il contient statuts, durées et compteurs, sans corps
privés, clés ni coordonnées de connexion. `recoveryDurationMs` reste `null` : une
échéance avancée dans une fixture ne mesure pas le temps réel de rétablissement.

Le workflow `.github/workflows/operational-assurance.yml` prépare deux cycles et
conserve uniquement ce rapport pendant sept jours. Sa programmation à la minute
17 toutes les six heures UTC exige la variable de dépôt non secrète
`FUNDING_ASSURANCE_SCHEDULE_ENABLED=true` ; sans elle, le job programmé est ignoré.
Le lancement manuel reste explicite. Les permissions GitHub sont en lecture seule.
Aucune activation de variable ni exécution distante n'accompagne ce chantier.
Cette CI dépend de sa propre disponibilité et de ses délais de programmation :
elle ne constitue ni une sonde de production ni un engagement de disponibilité.

Qualification locale le 25 novembre 2026 sous Node 22.23.5 : trois cycles sains,
puis exercice panne/panne/reprise avec un seul épisode ouvert et résolu ; six tests
unitaires et sept tests PostgreSQL ciblés réussis, dont les quatre scénarios
existants des alertes. Build TypeScript et suite complète : 8 224 tests Node
réussis, huit exclusions conditionnelles, aucun échec. Chaque cycle a confirmé
son nettoyage. Les clients
Preflight sont injectés et le récepteur d'alerte est local ; aucune connexion à
un fournisseur réel n'est qualifiée.
