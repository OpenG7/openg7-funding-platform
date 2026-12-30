# OpenG7 Funding — Système de pilotage industriel intelligent

**Décision adoptée le 27 décembre 2026 pour `/admin/fundraiser`.** La répartition
des responsabilités guide dès maintenant la conception de l’administration.
La navigation complète reste une cible. Le [guide de pilotage](../operations/admin-pilotage.md)
décrit les vues Décider, À traiter et Prestations de la Console de décision et
l’accès aux espaces de travail de la turbine Preflight.

> La Vue d’ensemble permet de comprendre, la Console de décision permet de
> décider, la Salle des moteurs permet de produire et les registres permettent
> de consulter.

## Où placer une nouvelle responsabilité ?

Une même prestation peut demander une préparation, une décision humaine et une
vérification du résultat. Créer une page par prestation oblige l’équipe à chercher
les décisions dans plusieurs files. Tout regrouper dans la Console l’obligerait
à reproduire les outils et les règles de chaque métier.

**Une nouvelle responsabilité métier ne justifie pas à elle seule une page
administrative.** Identifier d’abord ce que la personne doit accomplir, le
dossier concerné et le service qui détient la règle. Réutiliser l’espace adapté
et relier les étapes au même dossier. Avant d’ajouter une page, expliquer quel
parcours reste impossible ou difficile dans ces espaces et comment éviter une
seconde file ou une règle concurrente.

| Intention              | Espace                         | Responsabilité                                                                    |
| ---------------------- | ------------------------------ | --------------------------------------------------------------------------------- |
| Comprendre             | Vue d’ensemble                 | Situer l’état global et repérer les blocages.                                     |
| Décider                | Console de décision            | Réunir les interventions qui demandent une décision humaine.                      |
| Produire               | Salle des moteurs intelligents | Préparer, regrouper, planifier et exécuter les traitements autorisés.             |
| Gérer un commanditaire | Dossier du commanditaire       | Suivre les engagements contractuels, les prestations et leurs preuves.            |
| Consulter              | Registres métier               | Retrouver résultats, anomalies et preuves, puis rejoindre le dossier.             |
| Retracer               | Audit                          | Relier acteur, action, cible, date et résultat par un identifiant de corrélation. |
| Obtenir de l’aide      | Assistant                      | Expliquer et orienter, en lecture seule par défaut.                               |

La **Console de décision** classe les interventions par type, de la modération
des commanditaires aux validations éditoriales. Son carrousel présente un élément
à la fois avec le contexte, l’état, le motif et les seules actions permises.
Il permet aussi d’examiner un blocage sans commande disponible. Pour approuver,
refuser, confirmer ou autoriser, la Console appelle les services métier existants.

Chaque **turbine** est une unité de travail autonome avec sa file, son interface
contextuelle, ses états opérationnels et son diagnostic. Elle s’appuie sur les
données et les commandes du métier. Son autonomie ne lui confère aucun droit
d’approbation. La Salle donne accès à ces capacités sans créer de second moteur
d’exécution. Ce choix prolonge la
[décision de supervision](2026-11-25-operational-supervision.md).

## Exemple d’une publication de commandite

Le dossier indique le passage promis. La turbine de publication prépare le contenu et
permet de réserver un créneau. **Ni la préparation ni la réservation n’autorisent
la diffusion.** Une personne habilitée autorise dans la Console la version exacte
du contenu, du média, de la destination, du mode et de l’horaire. Toute modification
de ces éléments invalide l’autorisation. Funding revalide notamment le consentement
et l’admissibilité avant de diffuser. La visibilité de la fiche Web reste une
décision distincte.

Le registre présente le résultat du passage. Seule une preuve qualifiée permet
de constater sa réalisation dans le dossier. Si le résultat est incertain, la
Console oriente vers la réconciliation sans proposer de renvoi automatique.
L’API conserve le contrôle des droits, des versions, des confirmations et de
l’idempotence. Les décisions et leurs résultats restent audités selon les
[règles de publication](../development/sponsorship-rules.md#publication-différée-autorisée).

## Transfert progressif des responsabilités

Le tableau part des entrées présentes à l’adoption de cette décision.
Les [routes](../../apps/funding-web/src/app/admin.routes.ts) et la
[navigation](../../apps/funding-web/src/app/features/funding/components/admin-nav/admin-nav.component.ts)
décrivent les accès actuels. Pour chaque transfert, inventorier les routes,
composants et services, puis distinguer les doublons des fonctions exclusives.

| Entrée initiale sous `/admin/fundraiser` | Destination visée                                                                                                     |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Décisions (`/pilotage`)                  | Transformer la page en Console de décision en conservant le carrousel.                                                |
| À traiter (`/attention`)                 | Intégrer à la Console la priorisation et le suivi des interventions et des alertes à examiner.                        |
| Preflight (`/preflight`)                 | Transférer le travail à la turbine Preflight et rattacher parcours et preuves aux dossiers et registres.              |
| Prestations de services (`/campaigns`)   | Répartir traitements, décisions et engagements entre turbines, Console et dossiers, en conservant les modèles métier. |
| Publications (`/publications`)           | Confier préparation, regroupement et planification aux turbines. Recentrer le registre sur la consultation.           |

La **turbine Preflight** doit réunir Mon comptoir, Recette locale, Propositions,
la préparation éditoriale, l’état du service et le diagnostic.
Les [preuves de la passerelle](../technical/preflight-workspace.md) retracent
les échanges avec Preflight. Le dossier reste la référence pour constater la
réalisation d’une prestation.

La Console de décision accueille la vue **Prestations** à l’adresse historique
`/admin/fundraiser/campaigns`. Ce choix préserve les accès du Guide, des preuves
et des dossiers. La vue permet de retrouver une prestation par état, canal ou
destination et d’examiner une dispense. [Mon comptoir](../technical/preflight-desk.md)
regroupe le travail de production par dossier et en exclut les dispenses.
Le dossier regroupe les
[détails de l’accord et la traçabilité](../technical/admin-campaigns.md#entree-contextuelle-et-details-de-laccord).
La preuve de chaque prestation reste rattachée à son occurrence exacte.
Les tests couvrent les liens du Guide vers un dossier comportant zéro, une
ou plusieurs prestations ainsi que la reprise d’une recherche interrompue.

Le **Registre des publications** doit permettre de rechercher et de filtrer
l’historique. Chaque entrée donne accès au contenu, à la destination et au
compte de diffusion, aux dates, aux résultats, aux anomalies et aux preuves.
Des liens contextuels ramènent au dossier du commanditaire et à la turbine.

Avant de retirer une entrée ou une page, vérifier pour chaque rôle que toutes
les fonctions utiles restent accessibles et que les données, les confirmations
et l’audit sont préservés. Tester les liens historiques et, si nécessaire, les
rediriger vers la même cible en conservant filtres et contexte de retour.
Vérifier aussi les refus d’accès et la reprise après une erreur. À traiter,
Preflight et Prestations restent accessibles depuis leurs espaces respectifs
et par leurs liens historiques. Le menu ne répète plus ces entrées.

## Navigation cible

La [navigation en trois groupes](../operations/admin-pilotage.md) remplace le
découpage initial ci-dessous. Elle conserve les accès directs aux outils
spécialisés tant que leurs fonctions restent distinctes. La Console regroupe
toujours Décider, À traiter et Prestations. Preflight reste accessible dans la
Salle des moteurs. Les regroupements ne modifient aucun droit.

### Découpage initial du 27 décembre

- **Pilotage** — Vue d’ensemble, Console de décision, Salle des moteurs intelligents.
- **Opérations** — Contributions, Commanditaires, Qualité des commandites, Registre des publications.
- **Finances** — Factures, Dépenses et allocations, Transparence.
- **Système** — Courriels, Audit, Configuration, Accès et sessions.

Conserver l’Assistant et étudier la possibilité de l’ouvrir depuis toute page.
Le sous-titre « Système de pilotage industriel intelligent » reprend l’identité
visuelle de l’administration en français et en anglais.

Les capacités disponibles dans les turbines sont décrites dans la
[référence de la Salle des moteurs](../technical/engine-room.md).
