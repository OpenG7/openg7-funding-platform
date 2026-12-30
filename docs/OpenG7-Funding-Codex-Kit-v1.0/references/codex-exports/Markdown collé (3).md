**# OpenG7 Funding · Cartographie architecturale**



Instantané documentaire du 29 décembre 2026, révision Git [f18d82c0130b031968b4ec85ef7576e58fc8d008]\(https\://github.com/OpenG7/openg7-funding-platform/tree/f18d82c0130b031968b4ec85ef7576e58fc8d008). L’arbre initial était propre. Les douze livrables sont exclus du dénominateur.



**\*\*Décision proposée.\*\*** Conserver la Console et ses trois vues. Autoriser la consultation des engagements depuis le registre financier avec retour à la prestation exacte. Avant de réorganiser le menu, statuer sur les droits de publication selon le point de commande, la place du registre historique et le périmètre de la Citadelle. Aucun changement de navigation, de politique ou de données ne découle de cette étude.



**## Parcourir le dossier**



\| Question                                               | Référence                                                                                       |

\| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |

\| Quels chemins, clients et accès aux données existent ? | [Existant]\(CURRENT-ARCHITECTURE.md)                                                             |

\| Où placer une capacité et pourquoi ?                   | [Cible ajustée]\(TARGET-ARCHITECTURE.md) et [matrice par fichier]\(MIGRATION-MATRIX.md)           |

\| Quelle preuve rattache une décision à une livraison ?  | [Quinze parcours]\(BUSINESS-JOURNEYS.md), en particulier J09 à J12                               |

\| Quels composants ou styles peuvent être mutualisés ?   | [Système visuel, sélecteurs et langues]\(DESIGN-SYSTEM-MAPPING.md)                               |

\| Quel rôle peut demander une action ?                   | [Autorisations, commandes et registre HTTP]\(SECURITY-MAPPING.md)                                |

\| Quels couplages ou écarts faut-il traiter ?            | [Graphes et cycles]\(DEPENDENCY-GRAPH.md), [écarts et arbitrages]\(GAP-ANALYSIS.md)               |

\| Dans quel ordre et avec quelles preuves ?              | [Feuille de route]\(MIGRATION-ROADMAP.md)                                                        |

\| Comment interroger la cartographie ?                   | [Données]\(architecture-mapping.json) et [schéma JSON Draft 7]\(architecture-mapping.schema.json) |



Les références externes fournies sont l’audit \`OpenG7-Funding-Audit-Architecture-2026-12-29.md\` (sections 2 à 9) et \`Prompt-Codex-OpenG7-Funding-Migration.md\` (Cible, points d’ancrage et lots). Leur numérotation est conservée pour P01 à P24 et les lots 0 à 8. Les propositions restent soumises à décision. La [décision de pilotage]\(../../decisions/2026-12-27-admin-pilotage.md) et les [frontières actuelles]\(../../ARCHITECTURE.md) restent en vigueur.



**## Portée mesurée**



\| Mesure               | Résultat et interprétation                                                                                                                                                                                                                                                                                          |

\| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |

\| Arbre Git            | 3 394 / 3 394 chemins uniques. 2 903 fichiers parcourus structurellement, 491 indexés par chemin seulement, dont les documents et les médias. Les lectures documentaires ciblées sont distinctes de cette mesure.                                                                                                   |

\| Code                 | 2 264 / 2 264 fichiers TS, MTS, JS et MJS analysés syntaxiquement. Les 95 SQL, 259 CSS, 195 HTML et 90 JSON de langue complètent les 2 903. Pour HTML, seule la présence, la longueur et la liaison du template sont indexées.                                                                                      |

\| Déclarations         | 23 233 repères dans 2 293 fichiers, y compris méthodes, appels d’état et déclarations SQL. Plusieurs repères peuvent appartenir à la même déclaration.                                                                                                                                                              |

\| Destination proposée | 3 126 / 3 394, dont des rattachements par convention. 268 sans affectation, dont 246 sous \`docs/\`, regroupés sous \`review\`. Les 1 800 fichiers structurels des deux applications Funding et des packages ont un rattachement. 132 confiances fortes, 1 051 moyennes et 2 211 faibles, toutes catégories confondues. |

\| Entrées              | 102 patrons UI développés, 227 couples HTTP méthode et chemin logique, 13 commandes PilotAction. Le dénominateur HTTP indépendant n’est pas connu.                                                                                                                                                                  |

\| Tests                | 803 fichiers candidats avec convention de nom ou appel de test, incluant les scénarios auxiliaires. 615 / 1 800 fichiers structurels des applications et packages ont au moins une référence directe de test identifiée. Ce ratio ne mesure ni exécution ni couverture des branches.                                |

\| Graphe               | 25 860 relations, 12 types. Aucune cible relative ou alias workspace non résolu parmi les imports littéraux extraits. Les accès dynamiques restent partiels.                                                                                                                                                        |



**\*\*Qualification des énoncés.\*\*** Un fait est une déclaration, un chemin ou une condition retrouvée au SHA indiqué. Une déduction associe ces indices, par exemple une exposition probable depuis un écran. Une recommandation attribue une cible, une action, un risque, un test de parité ou un lot. Une hypothèse demande une décision. Les résultats d’exécution, comptes déployés, intégrations actives, parité visuelle et disponibilité réelle sont **\*\*non vérifiés\*\***. Aucun test applicatif exécuté pour cet instantané.



**## Lire les preuves**



Les chemins complets sont dans \`files[].file\`. Les préfixes courts des tableaux s’appliquent à tout le dossier.



\| Préfixe | Racine au SHA                                |

\| ------- | -------------------------------------------- |

\| \`V/\`    | \`apps/funding-web/src/\`                      |

\| \`R/\`    | \`apps/funding-web/src/app/\`                  |

\| \`W/\`    | \`apps/funding-web/src/app/features/funding/\` |

\| \`A/\`    | \`apps/funding-api/src/\`                      |

\| \`C/\`    | \`packages/funding-core/src/\`                 |

\| \`T/\`    | \`tests/\`                                     |



Les lignes commencent à 1, bornes incluses. Un fichier sans symbole conserve son chemin comme repère. Pour retrouver la source d’origine après un déplacement, utiliser \`git show f18d82c0130b031968b4ec85ef7576e58fc8d008:chemin\`. Exemple de requête locale à la racine, sans démarrer l’application.



\`\`\`js

const m = require('./docs/architecture/intelligence-mapping/architecture-mapping.json');

const f = m.files.find((x) =>

  x.file.endsWith('/admin-campaigns-page.component.ts')

);

const target = m.targets.find((x) => x.id === f.owner);

const edges = m.edges.filter(([a, , b]) => a === f.id || b === f.id);

console.log(f.id, f.routes, target.rule, target.scenario, edges);

\`\`\`



**## Contrat de lecture pour les agents**



\- \`files\` est le registre physique. ID stable au contenu modifié, calculé par \`F\` et les dix premiers caractères hexadécimaux du SHA-256 du chemin UTF-8 Git. Un renommage exige une correspondance explicite. \`symbols\` encode [nature, symbole, début, fin]. Pour distinguer des occurrences homonymes utiliser le fichier, la nature, le nom et le rang dans la liste. \`angular\` encode [classe, décorateur, sélecteur ou portée]. \`external\` contient les spécificateurs externes observés.

\- \`routes\` et \`endpoints\` ont pour identifiants \`UI /chemin\` et \`MÉTHODE /chemin\`. \`routes\` dans un fichier désigne les pages implémentées, \`via\` les pages qui l’importent directement. \`http\` recense les couples exposés. \`access\` sur un fichier agrège des contextes, à résoudre par opération dans \`endpoints\`. \`query\` encode [fichier, nom, ligne, opération] pour les accès littéraux reconnus. \`commands\` encode [action, seuil, ligne de command-policy.ts].

\- \`targets\` porte les règles et scénarios communs. \`related\` décrit des consultations proposées. \`sources\` fournit les points de départ, y compris le registre de routes quand une page manque. \`journeys\` relie écrans, contrats, transitions et lacunes. \`steps\` encode [fichier, symbole, début, fin] et \`tests\` [fichier, ligne de repère]. L’ordre des repères est documentaire. Seul un lien d’appel indique un appel.

\- \`edges\` encode [origine, relation, cible, ligne, précision]. Pour une origine fichier la ligne appartient à ce fichier. Pour une origine route ou endpoint elle appartient à sa déclaration. Pour OWNS et PRESERVES elle appartient à la cible. Les définitions et niveaux de preuve sont dans le [graphe]\(DEPENDENCY-GRAPH.md).

\- \`css\` encode [fichier, propriété, ligne, sélecteur ou règle]. \`translations\` associe les identifiants des deux catalogues et les clés communes ou exclusives. \`unreferenced\` et \`unresolved\` ne sont pas des listes de suppression.

\- Dans chaque fichier analysé, \`responsibility\` résume la nature et un repère technique, les opérations ou les méthodes observées. Les tests des routes indiquent une référence au chemin. Les tests des endpoints incluent les références au fichier gestionnaire. Le schéma vérifie la structure et les vocabulaires. Pour actualiser, figer un nouveau SHA, rapprocher les chemins avec \`git ls-tree -r --name-only\`, réextraire les déclarations et imports TypeScript, revoir les matchers, méthodes et contrôles locaux, puis recalculer les groupes de cycles et les compteurs. Vérifier unicité, références, lignes, parité des tableaux et schéma. Cette livraison contient un instantané sans générateur de production.
