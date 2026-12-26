# Organisations des commanditaires

## Identité privée

La migration 087 est additive. Un identifiant stable relie des commandites
sur confirmation. Le propriétaire initial est le payeur vérifié. Une boîte
peut gérer plusieurs organisations. Il n’y a ni délégation ni fusion par nom.
Une correction de destinataire coupe l’accès aux rattachements dont le membre
ne correspond plus. Aucun transfert de propriété automatique.

Les dossiers restent les sources des renseignements soumis. On peut ainsi
reprendre la fiche de son choix sans recopier des coordonnées dans un registre
supplémentaire. Les brouillons et les autorisations ne font pas partie de la fiche.
L’historique privé est limité aux commandites payées, non rejetées, du même
payeur. Les paiements, les factures, les crédits et les publications conservent
leurs références propres.

Les écritures verrouillent les contributions par ordre d’identifiant, vérifient
le rattachement attendu et inscrivent chaque lien avec une trace d’audit dans
la même transaction. Deux groupes existants ne peuvent pas être fusionnés.
Un rejeu avec les mêmes dossiers conserve le même groupe. Aucune opération
en lot. Une correction de lien nécessite une procédure administrative distincte.

## Reprise

Base de la pile : PR #505, commit `cd548e10`. La branche
`feat/sponsor-organization-identity` contient le modèle et la recette SQL.
Vérifier la branche avec `git status --short --branch`, puis `yarn build` et
`node --test tests/integration/sponsor-organizations.integration.mjs` sur Docker
jetable. Voir la [procédure de migration](../operations/database-migrations.md).
Ne jamais appliquer les migrations de test à une base existante.
