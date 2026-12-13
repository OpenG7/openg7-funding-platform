# Connecteur OpenG7 Preflight

Le connecteur appartient à Funding et utilise l’API HTTP v1 de Preflight. Il
prépare et importe des propositions privées; l’approbation, les consentements,
la visibilité et la publication restent dans les services métier Funding.
Il est désactivé par défaut et aucune connexion de production n’est qualifiée.

## Parcours livré

L’activation vérifiée d’un engagement conserve une intention d’envoi dans la
même transaction PostgreSQL. Le relais indépendant envoie après commit une
mission sponsorship-preparation-v1 puis consulte ses résultats. Il valide leurs
schémas, source, révision, contrôles, empreinte et provenance avant de conserver
une préparation au statut proposed. Le dossier administratif affiche ces
préparations en lecture seule, avec simulation, obsolescence et limites explicites.
Importer ne modifie ni brouillon approuvé, ni reçu d’approbation, ni visibilité.

Le périmètre envoyé contient l’identifiant d’engagement, les prestations et le
matériel de préparation nécessaire. Les coordonnées privées et informations de
paiement ne sont pas exportées. Le nom public suit le consentement existant.

Le snapshot Funding possède une empreinte et une révision entière monotone
propres au connecteur. Les changements de sources déjà suivies sont détectés
par réconciliation du worker; ils invalident les préparations et notifient
source.updated avant ou avec la nouvelle mission. Une révision correspond à un
snapshot observé, pas à chaque événement intermédiaire entre deux passages.
L’import relit les faits courants sous verrou avant de valider leur empreinte.
Aucun backfill historique automatique n’est effectué.

## Relais Calendrier AI

Après un import valide au stade `review_ready` (ou `completed` pour l’Atelier),
la transaction crée une demande dans `calendar_ai_jobs`. La clé tenant/mission
parente déduplique les répétitions. Aucun historique n’est repris automatiquement.
Les migrations additives 078 et 079 sont requises côté Funding ; Preflight doit fournir le
workflow `publication-calendar-preparation-v1`, version 1.0. Les deux dépôts
évoluent ensemble, sans import de leurs sources privées.

Le relais du connecteur traite cette demande après Preflight. Sa suspension
bloque aussi les nouvelles inférences de calendrier. Une requête déjà acceptée
peut finir côté Preflight. Les IDs mission/événement sont persistés avant HTTP et
réutilisés après une réponse incertaine. Les leases sont bornées à 120 secondes,
les erreurs réseau à cinq tentatives, les appels au timeout existant du client.
La mission IA a son propre plafond `maxCostUsd` existant ; elle n’est pas incluse
dans le coût de la mission éditoriale. Aucun appel réel n’est activé par ce code.

Funding fournit au plus 20 obligations sociales, dont le prochain passage de
chaque bénéfice collectif ou individuel, chacune avec au plus quatre options
issues des cadences de destination et de l’échéance contractuelle. L’Atelier
éditorial conserve son périmètre par canal; aucune autre prestation sociale du
dossier assisté ne peut rejoindre Publications sans sa propre réservation.
Après adoption éditoriale, les sources natives complémentaires ne sont créées
qu’après confirmation de leur créneau. Les options des différents bénéfices d’un
même dossier conservent des dates distinctes par destination.
Une date déjà
affectée à un brouillon n’a qu’une option fixe. L’IA reçoit des IDs opaques,
dates, canaux et fuseaux, sans coordonnées, paiement ou texte privé du dossier.
Son résultat choisit exactement une option par obligation et explique le choix.
Funding contrôle l’identité, les versions, l’empreinte, la provenance et les
résultats de contrôle Preflight, puis relit la source, les réglages et les
disponibilités avant persistance. Un changement de source, un conflit ou une
date expirée produit un blocage explicite.

La turbine **Calendrier AI** de la salle des moteurs montre les demandes et les
créneaux privés proposés, avec simulation explicite et lien vers le calendrier.
Ces propositions ne réservent, n’approuvent et ne publient rien. Dans Simulation,
l’Atelier, le dossier ou le calendrier filtré par `sponsorshipId`, la chaîne
**1 Preflight → 2 Calendrier AI → 3 Publications** montre les mêmes obligations.
Une lecture ne déclenche aucune commande. Chaque créneau proposé se confirme
séparément, après confirmation UI, par un opérateur ou propriétaire.

`POST /api/admin/sponsorships/publication-workshop/calendar/confirm` reçoit
`contributionId`, `jobId`, `obligationId`, `optionId`, `planDigest`, `requestId`
et `confirmed: true`. Session, rôle, origine, tenant, proposition, source courante,
réglages, format, capacité, échéance et disponibilité sont vérifiés côté API.
Le reçu immuable de `calendar_ai_reservations` et l’audit `calendar_ai.reserved`
lient acteur, requête, obligation, créneau et lot natifs. Le rejeu exact avec le
même acteur est idempotent, y compris après une réponse de commit perdue.
Un changement d’acteur ou de contenu de requête est refusé.

Les nouvelles demandes exigent cette confirmation avant le recrutement natif.
Le planificateur conserve ensuite la date confirmée, sans substituer sa cadence
actuelle. Les lots réservés recrutent les prestations assistées qui leur sont
affectées. Un nouveau commanditaire peut rejoindre un lot collectif assisté
encore ouvert, du même format, avec une place disponible pour un partenaire
distinct. La confirmation recontrôle la capacité sous verrou, y compris en cas
de confirmations concurrentes. Un lot plein, incompatible, modifié manuellement
ou déjà autorisé n’est pas proposé comme partageable.
Une réservation ne modifie aucun texte et n’autorise aucun envoi;
l’adoption éditoriale et l’autorisation du contenu exact restent distinctes.
La base de planification conserve engagement, obligations, destinations et
consentement; sa validité est contrôlée pour chaque obligation exacte, avec sa
version, son format et son minimum de participants. Une livraison Web ou la
réalisation d’un autre passage ne rend pas obsolète une proposition sociale
inchangée. Les bases enregistrées avant ce contrôle par prestation restent
lisibles. Une adoption purement éditoriale ne change pas la réservation,
mais conserve les invalidations natives de revue et d’autorisation.
Une modification de ces engagements invalide la proposition; un créneau expiré
ou devenu incompatible exige une nouvelle préparation, sans déplacement implicite.
Les demandes antérieures à 079, parcours manuels et livraisons déjà affectées
conservent leurs règles. La visibilité du site suit son circuit distinct.
Les lectures sont limitées au tenant et au dossier sélectionné ; une portée
limitée à une livraison ne présente pas un calendrier global par défaut.
Les installations de l’Atelier autonome sans relais connecteur conservent les
demandes en attente ; cette turbine requiert le relais indépendant configuré.

## Activation depuis la turbine

`PREFLIGHT_CONTROL_ENABLED=true` autorise le pilotage administratif côté serveur.
Ce paramètre backend non secret est transmis à l’API et au relais par l’overlay
existant. Il exige les accès OAuth complets, la base, les grants et la migration
additive [074](../../apps/funding-api/migrations/074_preflight_connector_control.sql).
Avec `PREFLIGHT_WORKSHOP_ENABLED=true`, le même relais transporte aussi les
demandes éditoriales de l’Atelier; sa mise en pause bloque les nouveaux envois.
Avec `PREFLIGHT_ENABLED=false`, le relais reste démarré en attente et émet son
heartbeat sans envoyer de mission ni consulter le fournisseur.

Le panneau de raccordement affiche directement l’état configuré et une seule
commande principale : activation/suspension avec confirmation, consultation du
diagnostic en cas de blocage, ou lecture du reçu si le résultat demeure inconnu.
L’ouverture ne démarre aucun traitement. Les observations distantes non vérifiées
restent grises; un reçu d’activation ne certifie pas la santé du service distant.
Le bilan synthétique distingue refus de commande et lecture d’état indisponible.
Le diagnostic et le prompt replié sont accessibles à la demande; le prompt peut
être copié sans le déplier. La préférence sonore, désactivée par défaut, est
accessible dans l’en-tête et conserve les règles de confirmation existantes.

Dans la turbine Preflight, **Activer le connecteur** exige une session propriétaire,
l’origine Funding exacte et une confirmation. L’API vérifie schéma et droits,
signal de moins de 45 secondes d’un relais compatible avec ce pilotage, puis une lecture OAuth bornée des
propositions Preflight, hors transaction. Décision, audit et reçu idempotent
sont enregistrés ensemble. Cette lecture ne qualifie ni le fournisseur IA ni
un déploiement de production.

`GET /api/admin/engine-room/preflight-connector` donne état, version, cible,
blocages et droits de présentation. `POST` exige `requestId` UUID, `target` égal
au tenant observé, `expectedVersion`, `enabled` booléen et `confirmation`
(`ACTIVATE_PREFLIGHT_CONNECTOR` ou `SUSPEND_PREFLIGHT_CONNECTOR`). Toute écriture
vérifie le rôle côté API. Même requête/acteur/payload : même reçu; état périmé ou
réutilisation incompatible : conflit. Après réponse perdue, le GET avec
`requestId` réconcilie le reçu de cet acteur; aucun rejeu automatique.

**Suspendre le connecteur** conserve sources, outbox et résultats. Producteurs
et relais lisent l’état partagé, sans cache de processus. Un appel en cours
peut finir; les missions déjà acceptées par Preflight ne sont pas annulées.
Réactiver reprend les éléments en attente et les sources déjà suivies, sans
backfill historique. Aucune commande n’approuve ni ne publie de contenu.

Sans pilotage serveur autorisé, le comportement de `PREFLIGHT_ENABLED` est
conservé. En mode piloté, l’absence de décision conserve ce défaut serveur;
une décision persistée prévaut ensuite pour ce tenant. Retirer l’autorisation
technique exige aussi l’arrêt/reconfiguration des processus concernés : modifier
un fichier `.env` seul ne change pas les processus déjà lancés. Revenir à une
ancienne image exige l’arrêt préalable du relais et la revue de son ancien
réglage, car elle ne lit pas la décision persistée. Les données de 074 sont
conservées. L’installation et l’activation en production restent des opérations
séparément autorisées.

## Préconditions et configuration

Appliquer la migration additive [068](../../apps/funding-api/migrations/068_create_preflight_connector.sql)
avec le runner habituel et rafraîchir les grants du rôle applicatif; lire la
[procédure](../operations/database-migrations.md) avant toute exécution. La garde
de démarrage refuse un connecteur activé sans base ou schéma/grants attendus.
La migration n’active aucun envoi et ne crée aucune mission historique.

Le relais et l’[Atelier de publication](publication-workshop.md) partagent désormais
une autorité de révision par tenant/engagement dans `preflight_sources`.
`PREFLIGHT_WORKSHOP_ENABLED=true` avec le connecteur ou son pilotage autorisé
sélectionne le transport éditorial unifié. L’API garde préparation, lecture et
adoption privée; son timer Atelier ne relaie plus de missions. Le worker
`preflight-connector` utilise le même client HTTP, le même contrôle persistant et
le relais éditorial existant, qui recherche la mission avant tout nouvel envoi.
Les nouvelles demandes automatiques et manuelles utilisent la même file Atelier.
Les compteurs du connecteur incluent cette file lorsque ce mode est configuré.

Sans option Atelier, le connecteur historique reste compatible. Sans connecteur
ni pilotage, l’option Atelier conserve son producteur autonome historique.
Aucun flag supplémentaire, secret navigateur ou droit de publication n’est ajouté.

### Transition vers le transport éditorial

Préparer les migrations existantes 068, 069 et, en mode piloté, 074, avec les
grants API/relais; aucune nouvelle migration n’est nécessaire. Configurer
`PREFLIGHT_WORKSHOP_ENABLED=true` dans le même profil privé que le connecteur,
en conservant son autorisation serveur, ses accès et son état persisté.
Arrêter tous les anciens producteurs puis recréer API et relais avec la même
révision et le même profil fait partie d’une mise en service séparément autorisée.
Ne pas superposer le profil autonome `docker-compose.preflight-workshop.yml`
au mode unifié; `docker-compose.preflight.yml` transmet déjà les paramètres aux deux processus.

Les missions historiques restent consultables. Les révisions éditoriales dépassent
le maximum des historiques existants. Une demande Atelier inchangée, y compris
avec réponse incertaine, conserve son identifiant et se réconcilie avant renvoi.
Les anciennes soumissions encore en attente sont supersédées; un appel déjà parti
peut finir mais ne redevient pas la préparation courante. Le marqueur de propriété
dans `preflight_sources.snapshot` empêche les producteurs actuels configurés pour
l’ancien chemin de reprendre la même source. Après cette prise en charge,
retirer l’option Atelier ou redéployer une ancienne image n’est pas un retour sûr :
prévoir arrêt des producteurs, revue des reçus et procédure de reprise explicite,
sans effacer les historiques ou les marqueurs. Aucun retour automatique n’est effectué.

En mode unifié, seuls les dossiers déjà suivis et les nouveaux engagements observés
après autorisation serveur sont réconciliés. Pendant une pause, un nouvel engagement
admissible conserve une intention durable dans `preflight_sources`, sans créer de
mission ni contacter Preflight. Cette observation réserve une première révision;
à la reprise, la mission reçoit une révision supérieure et relit l’admissibilité.
Les rejeux ne créent aucune intention supplémentaire et ne remplacent pas une source
ou une ancienne mission déjà suivie. Un dossier devenu inadmissible est invalidé,
sans génération de contenu. Aucun backfill des autres dossiers historiques n’est ajouté.
La suspension conserve propositions et demandes; l’examen et l’adoption humaine
privée restent possibles. Reprendre réconcilie aussi les changements de sources
intervenus pendant la pause, sans publication automatique.

Les variables sont définies dans [.env.example](../../.env.example) et validées
dans [config.ts](../../apps/funding-api/src/preflight/config.ts). PREFLIGHT_ENABLED,
URL, tenant, endpoints, clientId, scope, délais et budget sont des paramètres
backend non destinés au bundle Web. PREFLIGHT_CLIENT_SECRET et DATABASE_URL sont
privés. Les jetons restent en mémoire côté backend et ne sont jamais journalisés.
PREFLIGHT_ALLOW_INSECURE_LOCAL n’autorise HTTP que sur loopback, hors production.

Configurer un client OAuth2 confidentiel avec service account, rôle
service_integration, audience preflight-api, tenant_id et applications contenant
uniquement funding-platform. L’identité, les endpoints et les secrets réels
restent à provisionner et vérifier. Le client utilise client_credentials,
renouvelle son jeton avec cache et refuse les redirections HTTP.

Après configuration explicite et compilation, lancer le relais séparément :

```sh
yarn build
yarn preflight:worker
```

Le dossier et les endpoints administratifs réutilisent les sessions et droits
Funding existants. Ils exposent GET /api/admin/preflight/preparations avec
sponsorshipId UUID et GET /api/admin/preflight/status. Ces lectures ne permettent
aucune approbation; désactivé, le connecteur retourne une liste vide explicite.

## Raccordement HTTPS local avec secret fichier

Le connecteur durable, la boîte de propositions et l’Atelier réutilisent le même
lecteur de `PREFLIGHT_CLIENT_SECRET_FILE`. Ce chemin privé remplace
`PREFLIGHT_CLIENT_SECRET`; renseigner les deux est refusé. Le lecteur contrôle
le type de fichier, sa taille, ses permissions et l’absence de lien symbolique.
Désactivé, le connecteur ne lit pas ce fichier.

Dans la pile HTTPS locale existante, superposer dans cet ordre
`docker-compose.preflight-inbox.yml`, `docker-compose.preflight.yml`, puis
[docker-compose.preflight-connector.identity.local.yml](../../docker-compose.preflight-connector.identity.local.yml).
Le premier prépare le secret privé de l’API; le dernier prépare celui du relais
avec la même protection et ajoute la CA locale existante. Aucun port de base
n’est ajouté et aucune validation TLS n’est désactivée.

Préparer un fichier privé ignoré par Git, par exemple
`.env.preflight-connector.local`, avec les endpoints HTTPS locaux, le tenant,
le client et le chemin du secret déjà provisionné. Garder
`PREFLIGHT_ENABLED=false`, `PREFLIGHT_CONTROL_ENABLED=true` et
`PREFLIGHT_WORKSHOP_ENABLED=false` pour préparer le pilotage en pause.
Ces fichiers seuls ne modifient aucun processus démarré. Sans décision persistée,
ce réglage ne lance aucune mission; vérifier aussi l’état enregistré avant
un démarrage, car une décision existante reste prioritaire.

Valider uniquement la composition, sans démarrer ni migrer :

```sh
docker compose --env-file .env --env-file .env.preflight-connector.local -f docker-compose.yml -f docker-compose.local-tls.yml -f docker-compose.identity.yml -f docker-compose.identity.local.yml -f docker-compose.preflight-inbox.yml -f docker-compose.preflight.yml -f docker-compose.preflight-connector.identity.local.yml --profile preflight config --quiet
```

Le démarrage du relais, la recréation de l’API et l’activation restent des étapes
séparées. `yarn 5` reconstruit uniquement le Web et ne transmet pas ces paramètres
à l’API. La présence du worker Preflight distant ne remplace pas le relais Funding.

Le raccourci **`yarn 4`** reconstruit Web/API et prend désormais en compte ce
profil en HTTPS local géré si `PREFLIGHT_CONTROL_ENABLED=true` (ou
`PREFLIGHT_ENABLED=true`) est déjà déclaré dans `.env` ou le shell. Il charge
`.env.preflight-connector.local` après les fichiers d’environnement habituels,
ajoute les trois overlays Preflight ci-dessus et recrée aussi `preflight-connector`.
Les dépendances existantes ne sont pas recréées; la commande attend la santé
des services sélectionnés. Le profil ne peut contenir que des clés `PREFLIGHT_`.
Un profil absent, invalide ou retirant l’autorisation du connecteur fait échouer la
préparation. Un fichier présent seul n’accorde aucune autorisation de pilotage;
le shell conserve sa priorité. Aucun profil n’est ajouté automatiquement en
production. `yarn 4 --dry-run` affiche le plan sans démarrer de service.
Avec `PREFLIGHT_ENABLED=false` et sans décision persistée, le relais attend en
pause; une décision existante garde sa priorité. Aucune décision d’activation
n’est créée par le raccourci. Les raccourcis `1`, `2` et `3` restent inchangés.

## Livraison Docker préparée

### Préparation de réparations supervisées

Le bilan peut proposer un dossier de réparation lorsque
`PREFLIGHT_REPAIR_ENABLED=true` et `PREFLIGHT_REPAIR_SOURCE_REVISION` désigne
les quarante caractères d’une révision Git revue. Le défaut est désactivé.
Pour obtenir cette révision automatiquement après revue et commit :

```sh
yarn preflight:repair:prepare
```

`yarn 4` effectue cette préparation avant la reconstruction Docker et transmet
la révision au processus Compose, sans modifier les fichiers d'environnement
manuels ni activer les réparations. Une copie Git modifiée bloque la commande
avant toute reconstruction; revoir et commiter les changements avant de relancer.

Cette commande exige une copie propre, nouveaux fichiers compris, et génère
`.env.preflight-repair.local` ignoré par Git. Elle met à jour uniquement son
propre fichier généré; aucun réglage d’activation ou secret n’y est ajouté.
Ajouter `--env-file .env.preflight-repair.local` après les autres fichiers
`--env-file` de la commande Compose destinée à Funding. Relancer la préparation
après chaque nouveau commit; `yarn preflight:repair:prepare --check` vérifie sans
écrire et refuse un fichier généré périmé. La commande n’effectue ni commit,
construction d’image, migration, recréation de service, ni démarrage d’agent.
L’image de tests devra utiliser cette même révision dans `SOURCE_REVISION`;
le runner vérifie déjà son label, la révision du plan et le HEAD propre.
L’identifiant Git ne constitue pas une preuve de revue humaine.

L’API doit disposer d’un transport Preflight configuré, durable ou boîte de
propositions; une absence totale d’accès ne peut pas être réparée par ce canal.
Dans ce cas, un opérateur peut signaler manuellement le problème dans la console
Preflight, sans donner d’autorisation d’exécution.

`GET /api/admin/engine-room/preflight-repair` expose la disponibilité et les droits.
Un propriétaire confirme `POST` avec `requestId` et
`confirmation=PREPARE_REPAIR_DIAGNOSIS`. Le serveur observe les blocages du
connecteur; le navigateur ne choisit ni commandes, ni dépôt, ni fichiers. Si les
prérequis locaux sont satisfaits, une lecture authentifiée bornée vérifie la
connexion, sans soumettre de mission. Seuls module, codes et révision sont
transmis à `POST /api/repair-cases` dans Preflight. L’audit Funding précède l’envoi;
Preflight persiste dossier et audit atomiquement. Une réponse perdue se réconcilie
par `GET` avec le même `requestId`, sans nouvelle préparation.

L’interface ouvre ensuite la console Preflight à `#repairs`. Un administrateur
humain Preflight y relit le plan, les fichiers et limites avant autorisation.
Funding n’autorise et ne lance aucun agent de code. Le runner Preflight séparé
utilise une image de tests immuable construite depuis une révision Funding propre
avec [infrastructure/repair/Dockerfile](../../infrastructure/repair/Dockerfile).
Son [point d’entrée](../../infrastructure/repair/entrypoint.mjs) sépare parent de
confiance et tests sans réseau. Les corrections restent une proposition de diff;
aucune intégration, publication ou opération sur les services n’est automatique.
Les résultats simulés restent explicitement distincts d’une exécution qualifiée.

### Composition du connecteur

L’overlay [docker-compose.preflight.yml](../../docker-compose.preflight.yml)
propage la configuration à l’API et ajoute un relais sans port entrant, Stripe,
SMTP, secrets admin ou credentials de migration. Après configuration et
validation de la cible, le profil preflight sélectionne ce relais. Le statut
disabled ne provoque pas d’appel réseau. Les redémarrages après échec sont bornés
à cinq; démarrage après reboot, surveillance et reprise après épuisement doivent
être organisés par l’exploitation du VPS.

Contrôle de composition sans lancement ni impression des secrets :

```sh
docker compose -f docker-compose.yml -f docker-compose.preflight.yml --profile preflight config --quiet
```

L’activation et le déploiement sur un VPS restent des opérations séparément
autorisées. Le relayage utilise HTTPS et le réseau privé Funding pour sa propre
base; aucune écriture directe n’est faite dans la base Preflight.

## Fiabilité et diagnostic

Les envois conservent un eventId et un missionId immuables. Un timeout est repris
avec les mêmes identifiants; le récepteur déduplique. Baux et jetons de tentative
empêchent deux workers de valider la même livraison locale. Les erreurs permanentes
et tentatives épuisées restent en quarantaine, sans effacer les messages.
Le heartbeat est observable avec yarn preflight:health; une réponse saine ne
qualifie ni l’identité distante, ni la facturation IA, ni une décision métier.

Le client expose aussi annulation versionnée et notification de décision source;
leur branchement aux actions métier et aux lots approuvés reste à définir.
La migration 068 empêche de réécrire les payloads d’envoi et de préparation.
Les imports obsolètes restent inspectables et ne sont jamais approuvés automatiquement.

Les tests spécifiques sont tests/preflight-consumer.test.mjs,
tests/preflight-producer.test.mjs, tests/preflight-view.test.mjs et
tests/integration/preflight-connector.integration.mjs. Ils utilisent des fournisseurs
et données synthétiques. Une recette inter-dépôts peut en plus lancer le client
Funding contre l’API et le worker Preflight réels avec un issuer signé local;
elle ne qualifie pas un raccordement de production.

La recette inter-dépôts est conservée dans le dépôt Preflight :
[tests et preuves](https://github.com/OpenG7/openg7-preflight/pull/2).
Elle charge les modules Funding compilés uniquement dans son lanceur de test;
les applications déployées restent indépendantes et communiquent par HTTP.
