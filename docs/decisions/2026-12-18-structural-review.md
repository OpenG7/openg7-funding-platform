# Analyse structurelle et défragmentation locale

Décision du 18 décembre 2026. Le diagnostic se fait dans Git. Une extraction
de code exige un espace isolé et une revue humaine. Une fonction longue peut
être cohérente et une extraction prématurée peut multiplier les dépendances.
Les indicateurs servent à choisir les fichiers à examiner.

## Mise en service

Avec Node 22, Git et les dépendances du dépôt installées, exécuter à la racine
les commandes utiles.

| Commande                   | Effet                                                                              |
| -------------------------- | ---------------------------------------------------------------------------------- |
| `yarn structure install`   | Installer ou actualiser la copie locale de l’analyseur et son hook `post-commit`   |
| `yarn structure commit`    | Actualiser le rapport du dernier commit sans déclencher de proposition             |
| `yarn structure pr main`   | Comparer la branche à sa base commune avec `main` avant la PR                      |
| `yarn structure all`       | Mesurer la révision entière                                                        |
| `yarn structure history`   | Afficher les bilans locaux et les emplacements des propositions                    |
| `yarn structure uninstall` | Retirer uniquement le hook Git installé ici et désactiver les futures propositions |

L’installation respecte les hooks existants et les chemins personnalisés.
Chaque clone a sa propre installation. Les worktrees partagent le hook.
Relancer l’installation après modification des scripts d’analyse. Le hook
utilise la copie du dossier Git commun, même après un changement de branche.
Une panne du diagnostic produit un avertissement et conserve le commit.
Pour reprendre, relancer le diagnostic sur la révision concernée.

## Lire les résultats

L’analyseur lit les objets Git à la révision fixée. Les modifications locales,
l’index et les fichiers privés non suivis restent hors du calcul. Périmètre
fixé avant traitement aux fichiers JavaScript et TypeScript ordinaires sous
`apps`, `packages`, `scripts` et `tests`, hors déclarations. Au-delà de 1 Mio
par fichier le résultat est partiel et la commande signale un échec.

Le bilan indique le compte traité/total et le nombre de fichiers signalés.
Sur un commit, le graphe se limite aux fichiers ajoutés ou modifiés par
rapport au premier parent. Un renommage compte comme un ajout. Sur une PR,
le graphe inclut les autres fichiers pour déceler un cycle ou un doublon
avec du code inchangé. Seuls les fichiers du diff entrent dans le bilan.
Une dégradation correspond à un nouveau signal ou à une mesure déjà excessive
qui augmente. La sortie détaille au plus dix fichiers prioritaires.

Voir les [seuils et règles](../../scripts/lib/structure/metrics.mjs).
La complexité est une estimation par fonction fondée sur les branchements,
boucles, cas, captures, conditions et opérateurs logiques. Le nombre de
dépendances invite à vérifier la répartition des responsabilités. Le graphe
résout les imports littéraux usuels et les alias OpenG7. Les imports et
réexports de types participent au contrôle des frontières entre domaines.
Seules les dépendances d’exécution comptent pour les cycles et le nombre de
dépendances. Les clones correspondent à des corps de
fonction identiques et suffisamment longs. Une forte concentration de petits
modules importés peut signaler une fragmentation excessive. L’analyse statique
ne tranche pas la pertinence métier d’un découpage.

Les rapports JSON se trouvent sous `openg7-structure/reports` dans le dossier
retourné par `git rev-parse --absolute-git-dir`. Chaque mode et chaque couple
de révisions ont un rapport, sans texte source. Comparer les bilans `all`
entre eux à seuils constants.

Le [workflow](../../.github/workflows/structure.yml) examine la fusion proposée
avec sa base à chaque PR. Le lundi à 12 h 23 UTC et sur lancement manuel,
il mesure la révision entière. Les rapports sont conservés 90 jours comme
artefacts. Les signaux restent consultatifs. La CI ne lance aucune proposition
Codex. Les contrôles du [parcours concerné](../development/validation.md)
restent nécessaires.

## Proposition isolée par Codex

Avec un client local compatible, examiner et approuver la définition
[`SessionEnd`](../../.codex/hooks.json) dans `/hooks` après installation.
Voir les [conditions d’exécution de Codex](https://developers.openai.com/codex/hooks/).
Cette étape autorise une requête au modèle via le CLI local authentifié,
avec consommation de quota et communication du contexte lu par Codex.
Pour demander explicitement une proposition, `yarn structure propose` lit le
dernier rapport de commit de la révision actuelle, valide pendant huit heures.
Le vérificateur doit être présent dans la révision Git. Le cache Yarn local
doit permettre l’installation hors ligne et le CLI (`codex.exe` sous Windows)
doit être dans le PATH.

Le lancement automatique exige un événement du hook Git `post-commit` dans ce
worktree pour la révision encore en tête. L’événement expire après huit heures.
Un diagnostic manuel ne crée ni ne renouvelle cet événement. Le processus
détaché vérifie à nouveau sa validité avant le démarrage.

Une seule tentative par révision et worktree, sur le premier composant autorisé
dont une fonction dépasse un seuil et se dégrade. La [liste des chemins
autorisés](../../scripts/lib/structure/proposal.mjs) se limite au sélecteur de
langue et au lecteur de musique. Chaque composant peut recevoir un fichier
voisin nommé respectivement `language-toggle-helpers.ts` ou `site-music-helpers.ts`.
Tout autre chemin reste soumis à une intervention humaine. En cas de doute,
l’agent doit s’abstenir. Aucun droit applicatif supplémentaire.

Le traitement détaché utilise un worktree temporaire, un délai de vingt
minutes, des commandes en bac à sable sans réseau et les hooks Codex désactivés.
Les [contrôles](../../scripts/lib/structure/validation.mjs) dans ce worktree
s’arrêtent au premier échec. Toute nouvelle validation invalide le reçu
précédent dès le départ, même pour un diff identique. Seul un succès complet
sur les mêmes fichiers permet la revue. L’analyseur reconstruit le graphe
complet en appliquant en mémoire les modifications proposées à la révision
Git. Il détecte ainsi les cycles passant par du code inchangé. Un graphe
incomplet empêche la revue. Au moins une mesure dégradée de longueur de
fonction ou de complexité doit diminuer, sans nouveau signal dans les
fichiers examinés.

Consulter `yarn structure history` et le dossier Git `openg7-structure/proposals`.
Un reçu `review` invite à examiner le diff et les fichiers non suivis dans le
worktree indiqué. Vérifier la révision, les contrats et les tests métier.
`skipped` indique une abstention, `failed` un échec et `stale` un changement de
révision pendant le travail. En cas d’interruption avec un reçu `running`,
vérifier le processus et le worktree avant toute reprise. Aucun rejeu, commit,
push, ouverture de PR, intégration ou nettoyage automatique. Les rapports et
les worktrees sont conservés après désinstallation pour permettre la revue.
