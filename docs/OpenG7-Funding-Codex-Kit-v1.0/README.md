# OpenG7 Funding — Kit de direction artistique pour Codex v1.0
**29 décembre 2026 · Handoff de conception · 24 maquettes**

> Système de pilotage industriel intelligent — transformer les contributions en engagements suivis, prestations réalisées et preuves vérifiables.

## Pour commencer
1. Décompresser ce kit dans une zone de documentation, par exemple `docs/architecture-intelligence/design-handoff/` (proposition de nom à adapter aux conventions du dépôt). Ne pas le placer dans les assets runtime.
2. Dans Codex, ouvrir **PROMPT-CODEX.md** et le transmettre comme instruction, avec le chemin réel du kit.
3. Lire **design/ART-DIRECTION.md**, **design/PAGE-MAPPING.md** et **design/COMPONENTS.md** avant de proposer une modification.
4. Utiliser les sources épinglées sous `references/`. Recalculer au HEAD actuel; la conception ne remplace pas les contrats et autorisations. Démarrer au lot 0, puis demander une validation séparée pour chaque lot.

## Inventaire
- `mockups/` : 24 PNG originaux, numérotation P01–P24 normalisée dans cette copie. Aucun recadrage, upscale ou redessin; environ 1670 × 941 px pour la plupart. Ces captures sont des concepts, **pas des assets finaux ni des interfaces opérationnelles**.
- `design/mockup-manifest.json` : identifiants, noms originaux locaux, résolutions et SHA-256.
- `design/PAGE-MAPPING.md` et CSV : lien maquette/code historique, intention, règles conservées et recette. Le CSV est exploitable par des outils.
- `design/ART-DIRECTION.md` : langage graphique, thèmes, typographie, mouvement et sémantique des états.
- `design/THEME-TOKENS.proposed.json` et `CONTRAST-CHECK.csv` : valeurs candidates et contrôle mathématique de contrastes sur des fonds opaques; ce n'est pas un audit WCAG de l'application.
- `design/COMPONENTS.md` : composants et frontières de réutilisation, variantes et états.
- `design/MIGRATION-AND-QA.md` : lots 0–8, smoke tests, gates et correction des incohérences des maquettes.
- `PROMPT-CODEX.md` : mandat opérationnel en lecture seule au premier lot.
- `references/` : bannière officielle fournie dans la conversation, audit initial, ancien prompt et exports documentaires Codex fournis par Samantha (bruts; voir index). Les fichiers originaux restent inchangés.

## Architecture UX de référence
| Domaine logique | Pages | Nombre |
|---|---|---:|
| intelligence | P01–P05 | 5 |
| operations | P06–P07 | 2 |
| communications | P08 | 1 |
| governance | P09–P14 | 6 |
| account | P15–P17 | 3 |
| support | P18–P19 | 2 |
| institutional | P20–P24 | 5 |
| **Total** | | **24** |

Quatre couches transversales **logiques**, non quatre nouveaux packages imposés : core, shared, design-system, shell. Les quatre packages existants funding-core, funding-models, funding-ui, funding-i18n sont distincts. Préserver Angular standalone, la portée de route des providers et les contrats actuels. Un module logique n'est pas nécessairement un NgModule.

Menu gauche : Intelligence (5), Registres & opérations (3), Sécurité & gouvernance (5). La Citadelle P09 est l'entrée de l'en-tête du troisième groupe, sans 14e lien obligatoire. Le menu profil contient P15–P19 et l'action de déconnexion; footer P20–P24 et P18 (une destination d'aide commune). Les parcours publics de soutien, paiement, suivi par jeton, 404, login/IdP et sous-routes historiques ne sont pas inclus dans le compte de 24; ils ne doivent pas disparaître.

## Correction de numérotation
Le kit réinsère la Citadelle en P09, puis corrige les cinq copies décalées :
| Ancien nom | Nom canonique |
|---|---|
| P09-audit.png | P10-audit.png |
| P10-integrations.png | P11-integrations.png |
| P11-security.png | P12-security.png |
| P12-settings.png | P13-configurations.png |
| P13-system-health.png | P14-system-health.png |

P06-dossier.png et P15-user-profile.png conservent les noms déjà recommandés. Le manifest fait foi dans le kit. Les originaux du workspace et de la bibliothèque ne sont ni renommés ni supprimés.

## Limites et décisions à valider
- Audit et cartographies statiques au SHA `f18d82c0130b031968b4ec85ef7576e58fc8d008` : aucune nouvelle inspection du dépôt ni exécution des tests applicatifs pour préparer ce kit.
- Les maquettes contiennent exemples, dates, portraits, données fictives, états hypothétiques, composants proposés et écarts de parité. Les règles métier du dépôt font foi. Voir le registre d'écarts dans MIGRATION-AND-QA.md.
- Les trois thèmes existants (night/mineral/graphite) sont à conserver. L'ajout des trois univers et la fusion conceptuelle des deux variantes de Royaume demeurent une proposition à confirmer.
- Les contenus institutionnels et légaux, les choix de découpage, les seuils de performance et les nouvelles capacités nécessitent validation. Aucun contenu juridique exécutoire n'est fourni.
- Aucune intervention dans GitHub, la base, l'environnement de production ou les fournisseurs n'a été effectuée.
