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

## Vérification par courriel

La branche `feat/sponsor-organization-access` ajoute les POST privés sous
`/sponsorship-followup/organization`. Le suffixe `/access` déclenche une demande
explicite limitée à une par dossier par dix minutes. Le destinataire est lu dans
le paiement. Aucun champ du brouillon ne le choisit. Le lien dédié reste valable
20 minutes et le serveur vérifie la livraison, le destinataire et le dossier
à chaque accès. Un jeton de suivi ou de récupération ordinaire ne suffit pas.
Les boîtes partagées donnent accès aux personnes qui les contrôlent. Si des
équipes distinctes ne doivent pas voir leurs dossiers respectifs, utiliser des
adresses de paiement distinctes. Ne jamais partager le lien.

Les actions `read` et `link` ne modifient ni le brouillon ni la fiche soumise.
Après confirmation, le commanditaire choisit de compléter les champs vides.
Le suivi sauvegarde alors son brouillon selon les mêmes règles qu’une saisie
manuelle. Les autres détenteurs d’un accès au dossier peuvent lire ce brouillon.

## Médiathèque par référence

La branche `feat/sponsor-organization-media` ajoute `images` et `content`.
La bibliothèque lit les médias privés des dossiers déjà rattachés à la même
organisation. Elle vérifie le propriétaire, le statut et les usages effectifs
à chaque lecture. Les fichiers de l’équipe, retirés, refusés, avec crédit ou
restriction et ceux sans usage technique Web OpenG7 confirmé sont exclus.
La suppression d’une source la retire de la liste. Le serveur ne communique
ni clés de stockage ni URL publiques.

Les sélections se font par page de six. Une deuxième lecture versionnée
prépare les WebP privés dans le navigateur. La copie ne commence qu’après
acceptation explicite des conditions du dossier cible. Elle passe par le même
contrôle de format, quota, contenu et validation que tout nouvel envoi.
Les descriptions existantes accompagnent les fichiers. Un ancien logo reste
une photo à désigner dans le nouveau dossier. Une copie acceptée possède ses
propres droits et ne partage pas les objets de stockage de la source.

## Historique

La branche `feat/sponsor-organization-history` complète « Mes contributions »
avec les références, dates de paiement disponibles et montants individuels des
autres dossiers du groupe actif. Aucun cumul de devises. Les pièces comptables
restent dans leurs parcours existants. L’expiration du lien ferme les vues
privées supplémentaires. Le navigateur ne persiste aucune liste d’organisations.

## Anciens dossiers et reprise de la pile

Sur `feat/sponsor-organization-link`, ouvrir « Rattacher une ancienne commandite »,
vérifier la référence et le groupe cible puis confirmer. Seuls les dossiers
non rattachés de la même adresse vérifiée sont proposés. On peut annuler avant
confirmation. Le dossier source conserve sa fiche et ses droits. Aucune
recopie de données ni migration de masse. Une boîte ayant changé d’adresse
nécessite un examen séparé de la propriété. La délégation à plusieurs personnes
et le détachement en libre-service restent hors de cette première version.

Pour reprendre dans une copie propre, exécuter `git fetch origin`, puis
`git switch feat/sponsor-organization-link`. Les cinq branches s’empilent dans
l’ordre des sections ci-dessus. Avant livraison, vérifier la configuration de
la file courriel et du domaine public, les droits du rôle SQL et la migration 087.
Pour la recette, utiliser SMTP capturé et des adresses fictives. Après la
compilation Angular de production, exécuter `yarn exec playwright test --config tests/playwright-followup-ui.config.mjs`.
La preuve navigateur intercepte l’API. Compléter avec la recette PostgreSQL
décrite plus haut, qui teste la file de courriel, les accès et les droits.
