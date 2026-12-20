# Démarrage Preflight depuis la turbine

La salle des machines propose un contrôle **Services Preflight** lorsque la
turbine Preflight est sélectionnée. Le Comptoir reste une vue de prestations;
son ouverture ne démarre aucun service. Le contrôle est facultatif et désactivé
tant que l’agent n’est pas configuré.

## Frontière et autorisation

Le navigateur appelle Funding, puis Funding appelle un agent d’exploitation
authentifié. Seul l’agent accède à Docker. Aucun socket Docker, chemin de projet,
secret d’agent ou commande shell n’est transmis au Web. La lecture est ouverte
aux administrateurs autorisés; le démarrage exige un propriétaire côté API
(ou une session administrative signée dans le mode token local), l’origine
exacte Funding et la confirmation `START_PREFLIGHT`.

L’API expose `GET` et `POST /api/admin/engine-room/preflight-runtime`.
Le POST contient `requestId` UUID, `confirmation`, `environment` et `target`.
Le GET accepte seulement `requestId` facultatif pour réconcilier une demande.
L’API vérifie l’environnement de l’agent avant le POST; l’agent revérifie la cible
confirmée. Les lectures portent une date et ne prouvent ni OAuth, ni le
raccordement Funding, ni une autorisation de publication.

Le contrôle distinct **Connecteur Preflight** permet au propriétaire d’activer
ou de suspendre le raccordement déjà provisionné, selon le
[contrat du connecteur](../technical/preflight-connector.md#activation-depuis-la-turbine).
Il ne modifie pas les fichiers d’environnement et ne démarre pas le relais.

Le démarrage peut reprendre des missions déjà configurées. Il ne configure
pas les producteurs, ne migre pas la base et ne publie pas de contenu par lui-même.
Les contrôles et autorisations de publication restent ceux de Funding.

## Développement local

Préparer le dépôt voisin, ses images et ses dépendances selon le
[guide local](keycloak-local.md#recompilation-web-avec-api-docker). Docker Desktop
doit être disponible; l’agent refuse un contexte Docker distant en mode local.
Le contrôle de la turbine démarre uniquement les services Preflight, sans lancer
Angular ni le relais Stripe.

Générer un secret aléatoire URL-safe d’au moins 32 octets, conservé dans le `.env`
privé de Funding sous `PREFLIGHT_RUNTIME_AGENT_TOKEN`. Ne pas le copier dans un
terminal partagé, un ticket ou un fichier suivi. Configurer aussi
`PREFLIGHT_RUNTIME_AGENT_URL` : `http://127.0.0.1:4319` pour une API hôte,
ou `http://host.docker.internal:4319` pour l’API Docker locale.

Pour l’agent, copier uniquement son token, son environnement et ses paramètres
d’écoute dans `.local/preflight-runtime/agent.env`, ignoré par Git. Depuis la
racine Funding, lancer l’agent avec ce fichier privé dédié :

```powershell
node --env-file=.local/preflight-runtime/agent.env scripts/preflight-runtime-agent.mjs --local
```

Le raccourci `yarn preflight:agent --local` convient lorsque les variables sont
déjà présentes dans le processus. L’agent écoute sur `127.0.0.1:4319` par défaut.
Pour une API dans Docker, rendre cette écoute accessible au réseau Docker via
`PREFLIGHT_RUNTIME_AGENT_HOST`, avec un pare-feu limité à ce réseau. Aucun port
d’agent ne doit être routé publiquement par Traefik. Un hôte Linux peut aussi
nécessiter le mapping `host.docker.internal:host-gateway` dans sa pile locale.

La composition principale transmet les deux variables à l’API, avec des valeurs
vides par défaut. L’overlay
[`docker-compose.preflight-runtime.yml`](../../docker-compose.preflight-runtime.yml)
reste disponible pour les compositions personnalisées. Une API déjà démarrée doit
être relancée avec cette configuration par son opérateur. Charger `.env` dans
l’agent ne reconfigure pas l’API.

Le mode local utilise le même projet, les deux fichiers Compose et le profil
`identity-local` que `yarn dev:preflight`. Il ajoute des restrictions : images
déjà présentes, aucune reconstruction, aucun téléchargement, aucune recréation
et aucun démarrage des dépendances. Les dépendances doivent donc être prêtes.
Pour installer ou mettre à jour la pile, utiliser la procédure de terminal.

## Bac à sable jetable

`yarn 6` (Cohere) ou `yarn 6 --preflight-mock` (simulation) provisionne
son agent automatiquement dans le processus du lanceur, avec un port et un token
propres au projet jetable. Ne pas lui fournir l’agent `--local`, qui supervise
le projet voisin habituel. La cible du bac à sable est fixée sur `preflight-api`
et `preflight-worker`; leurs labels de propriété sont vérifiés avant toute commande.
Le relais Funding est un service distinct, démarré en pause et activé avec
confirmation propriétaire depuis la turbine. L’agent runtime ne l’active pas.
Le lancement vérifie la santé réelle des services et attend la fin des opérations
de l’agent avant son nettoyage. Les détails de configuration privée, d’écoute
et de vérification figurent dans la [procédure sandbox](admin-sandbox.md#créer-un-paiement-et-suivre-ses-actions).

## Production

Le code prépare l’intégration; aucun agent ni service de production n’est
installé ou activé automatiquement. L’activation reste une opération explicite
suivant le [runbook Docker](../docker-deployment.md).

Installer l’agent sur l’hôte d’exploitation avec une configuration JSON privée
et un journal persistant. Exemple de structure pour le **relais Funding** :

```json
{
  "environment": "production",
  "target": "funding-connector",
  "context": "default",
  "root": "/opt/openg7-funding-platform",
  "project": "openg7-funding-platform",
  "envFile": ".env",
  "files": ["docker-compose.yml", "docker-compose.preflight.yml"],
  "profiles": ["preflight"],
  "services": ["preflight-connector"],
  "stateFile": "/var/lib/openg7-preflight-runtime/journal.json"
}
```

Cette structure n’est pas une configuration de déploiement qualifiée. Reporter
le vrai contexte Docker, le nom de projet et **tous** les overlays déjà utilisés,
notamment l’identité. Tous les fichiers Compose et le fichier d’environnement
doivent rester dans la racine du projet, après résolution des liens symboliques.
Ne pas utiliser un nom de projet différent, qui créerait une pile parallèle.

Les préconditions du [connecteur](../technical/preflight-connector.md) restent
obligatoires : schéma, grants, identité OAuth, image déployée et activation du
producteur choisi. Le connecteur et le producteur Atelier restent incompatibles.
Pour démarrer le service Preflight lui-même, préparer une configuration avec
`target: preflight` et les services `preflight-web` et `preflight-worker`, selon
les fichiers et préconditions du dépôt propriétaire. Leur déploiement n’a pas été
qualifié ici. Une instance d’agent gère une seule cible fixe.

Après provisionnement et autorisation de la cible :

```sh
node scripts/preflight-runtime-agent.mjs --config /chemin/prive/runtime.json
```

Utiliser un superviseur de processus, une identité d’exploitation limitée et un
stockage de journal protégé. L’accès au daemon Docker reste un privilège élevé :
le compte de l’API ne doit pas en hériter. Placer l’agent derrière un point HTTPS
privé qui conserve l’en-tête Authorization, sans exposer le port d’écoute brut.
L’API refuse HTTP en production. Propager URL et token uniquement à l’API avec
la composition principale ou l’overlay facultatif; ne pas transmettre le `.env`
entier aux conteneurs.

## État, idempotence et reprise

La turbine lit la même observation que le panneau des services, même lorsque
l’inspecteur affiche une autre capacité. Une observation saine de la cible
`preflight` anime le rotor et affiche le voyant d’exécution; une cible
`funding-connector` ne qualifie pas le service Preflight. L’observation est relue
toutes les quinze secondes et expire après quarante-cinq secondes. Une erreur
retire immédiatement le signal d’exécution. Les fiches de raccordement, d’Atelier
et de relais conservent leurs observations propres et leurs dates distinctes.

L’agent lit `docker compose ps --all --format json`. Il confirme **En service**
uniquement lorsque tous les services sélectionnés sont présents, démarrés et
sains, y compris toutes leurs répliques. Un healthcheck absent ou une
disponibilité partielle donne **État inconnu** et bloque le démarrage.

Les services déjà sains ne déclenchent aucun `up`. Pour des services arrêtés,
l’agent exécute `up -d --no-deps --no-build --pull never --no-recreate --wait`,
limité aux services de sa configuration, avec 120 secondes d’attente Compose et
150 secondes maximum pour le processus. Il ne restaure ni ne supprime de données.

Avant lancement, Funding écrit un audit de demande et l’agent conserve acteur,
référence, dates et résultat dans un journal atomiquement remplacé, lié à
l’empreinte de sa configuration. Même référence et même acteur retrouvent le
reçu; une autre demande pendant le traitement est refusée. Le journal conserve
au maximum 1 000 opérations et exige ensuite un archivage opérateur.

Si l’audit échoue (`PREFLIGHT_RUNTIME_AUDIT_UNAVAILABLE`) ou si la vérification
préalable de la cible échoue (`PREFLIGHT_RUNTIME_CHECK_UNAVAILABLE`), Funding
n’a envoyé aucune commande de démarrage. Après une nouvelle observation de
l’état arrêté, le propriétaire peut confirmer une nouvelle demande.

Après timeout, interruption ou échec de processus, le résultat est **incertain**.
Actualiser relit les conteneurs; leur santé confirmée réconcilie le reçu sans
nouvelle exécution. Tant que l’incertitude persiste, aucune nouvelle commande
n’est lancée. Le navigateur suit au maximum 40 lectures espacées de quatre
secondes; Actualiser reste disponible ensuite.

Une interruption brutale laisse aussi `journal.json.lock`. Avant toute reprise,
vérifier l’absence de l’ancien agent **et** de sa commande Compose, l’état des
conteneurs et le journal. Archiver le journal et le verrou avant une correction
opérateur; ne pas effacer une incertitude pour forcer un rejeu. Un arrêt normal
attend la fin de sa commande avant de libérer le verrou; prévoir au moins
180 secondes de délai d’arrêt dans le superviseur. Arrêter l’agent ne stoppe pas
les services Preflight.

## Vérification

Les tests [agent/API](../../tests/preflight-runtime.test.mjs) utilisent des
commandes simulées et des journaux temporaires. Les tests UI de la salle
vérifient confirmation, état déjà actif et absence de rejeu après erreur réseau.
Ces simulations ne qualifient ni Docker Desktop réel ni un VPS de production.
