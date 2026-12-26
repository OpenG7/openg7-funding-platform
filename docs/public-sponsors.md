# Annuaire public des commandites

Les routes `/commanditaires` et `/en/commanditaires` présentent les fiches publiques de commandite. La page Angular orchestre la lecture et la pagination; l’API décide quelles fiches sont admissibles. La liste précède les explications sur mobile. Le template et les styles restent locaux à cette page.

## Chiffres et pagination

`GET /api/public/sponsorships?page=1&pageSize=12` accepte une page entière de 1 à 100 000 et une taille de 1 à 50. Sans paramètres, le comportement historique est conservé : première page de 50 fiches. Les paramètres invalides ou répétés retournent HTTP 400. La page Web demande 12 fiches à la fois.

Le champ optionnel `pagination` contient `page`, `page_size`, `total_count` et `published_count`. Les totaux portent sur toutes les fiches admissibles, et non sur la page reçue. Le total et la sélection utilisent les mêmes filtres dans une seule requête SQL. L’ordre combine la date de visibilité/revue/paiement existante et un identifiant comme départage stable. Une page hors limites conserve les totaux et retourne une liste vide; l’interface permet de revenir à la première page.

Les indicateurs représentent des **fiches de commandite**, pas des entreprises distinctes. Une entreprise peut avoir plusieurs dossiers. `published_count` compte les fiches au statut `published` disposant d’un lien HTTPS de publication; plusieurs fiches peuvent référencer une publication collective. Il ne compte ni les messages distincts ni les réseaux sociaux et ne vérifie pas la disponibilité du site externe.

Le champ optionnel `public_id` est une clé stable dérivée de l’identifiant du dossier. Il évite les collisions entre entreprises homonymes, sans exposer une référence de paiement ou un moyen d’accès au suivi. Ce champ n’est jamais une autorisation. Les anciens serveurs restent lisibles sur leur première page : le nombre de fiches reçues est affiché, les totaux restent inconnus et aucune pagination fictive n’est proposée.

## Visibilité et confidentialité

Les décisions éditoriales versionnées contrôlent aussi les fiches et leurs médias.
Les contenus déjà publics peuvent conserver leur visibilité historique tant que
contenu, consentement et admissibilité restent inchangés; cette observation ne
crée aucune approbation pour un nouvel envoi. Une restriction ou modification
invalide ce maintien. Voir le [contrat de modération](operations/sponsorship-moderation.md).

Une fiche textuelle exige le consentement public, l’approbation administrative et un nom d’entreprise. L’image peut être ajoutée ultérieurement : elle reste privée jusqu’à sa revue et sa sélection explicite pour le site. Les montants individuels restent absents sans consentement d’affichage du montant. Les contacts, notes administratives et références Stripe ne font pas partie de la projection.

La visibilité textuelle et la réalisation commerciale sont distinctes. Une offre
ancienne exigeant une photo conserve cet engagement : sa fiche peut devenir
visible en texte, mais sa prestation reste ouverte jusqu’à la présence du visuel
convenu dans la sélection publique vérifiée. Les médias sélectionnés conservent
leurs contrôles de modération, droits, version et fichiers. Une sélection vide
ne demande aucun accès au stockage d’images.

La fiche doit aussi être libérée du maintien privé. Une nouvelle approbation de
revue conserve désormais ce maintien : l’administrateur choisit **Publier la fiche
sur le site** dans l’étape 6, avec confirmation. **Masquer la fiche du site** la
retire de l’annuaire et des routes de médias publics. Enregistrer les paramètres
avancés ne change plus cette décision. Les fiches déjà visibles sont conservées.
Voir le [contrat de visibilité](admin-ux-lot-4.md#visibilité-web-et-contreparties-livrées).

La liste des médias publics et la lecture d'un média précis partagent le même
[filtre de contribution](../apps/funding-api/src/sponsor-media.repository.ts) :
paiement `paid`, `refunded` ou `disputed`, consentement public, revue approuvée et
absence de maintien privé. Chaque média doit aussi être approuvé et non supprimé;
la liste exige en plus une URL publique.

Le message du suivi commanditaire (`sponsor_message`) reste privé. Seul le
résumé public saisi par l’admin (`public_summary`) décrit l’entreprise dans
l’annuaire. Le champ historique `message` reste présent avec la valeur `null`
pour compatibilité ; le Web ne l’affiche pas, même face à un ancien serveur.
Une fiche sans résumé public n’affiche aucun texte de remplacement issu du suivi.

Le formulaire privé et l'API partagent la validation des noms, du courriel et
des liens. Les caractères de contrôle sont refusés; le message conserve les
retours à la ligne et tabulations. Les liens utilisent HTTPS sans identifiants,
avec un nom DNS comportant un point; les adresses IP et suffixes locaux
(`localhost`, `local`, `internal`) sont refusés. Cette validation syntaxique
ne résout pas le DNS et n'autorise aucun téléchargement serveur de ces URL.
Les brouillons peuvent rester incomplets, mais conservent les contrôles de
type, de longueur et de caractères. Les mutations JSON du suivi exigent
`Content-Type: application/json` et refusent les propriétés inconnues.

La règle existante sur les paiements est conservée : `paid`, `refunded` et `disputed` peuvent être admissibles. Un remboursement ou une contestation ne retire donc pas automatiquement la reconnaissance publique si les autres critères restent satisfaits. L’annuaire ne présente pas ces fiches comme un solde actuel ni comme une preuve d’absence de remboursement. Le retrait du consentement ou de l’approbation retire la fiche des résultats suivants. Une modification de cette politique exige une décision métier distincte.

La page met en avant la présentation de l’entreprise et les publications disponibles. Les états internes « planifié », « brouillon » et « non planifié » ne sont plus affichés. Le suivi détaillé reste dans le parcours privé de commandite. L’API ne retourne le lien de publication qu’au statut `published`; les autres champs historiques de planification restent présents pour compatibilité. Les liens externes rendus utilisent HTTPS, sans identifiants intégrés dans l’URL, avec un nom accessible et l’annonce d’un nouvel onglet.

## États et parcours

Chargement, erreur réseau et source `empty` affichent des compteurs inconnus (`—`). Seule une lecture valide de la base permet d’affirmer qu’il n’existe aucune fiche publique. Le pré-rendu ne charge pas l’API et ne conclut jamais que l’annuaire est vide; un message informe les visiteurs sans JavaScript.

Une requête expire après 15 secondes et peut être réessayée. La navigation annule la requête. L’actualisation est manuelle et retire les anciennes fiches pendant la lecture : après un échec, une fiche dont le consentement aurait été retiré ne reste pas présentée comme actuelle. Le focus revient au titre de l’annuaire après un changement de page. Les erreurs et les résultats sont annoncés aux technologies d’assistance.

« Devenir commanditaire » mène à `/fonds-des-batisseurs?intent=sponsorship#support`, dans la langue courante. Cet intent présélectionne le type entreprise uniquement après confirmation de son activation par la configuration serveur. Un choix personnel explicite du visiteur est conservé si cette configuration arrive tard. L’intent n’accorde aucun consentement, ne lance pas Checkout et ne confirme jamais un paiement.

« Retrouver ma commandite » mène au suivi existant, qui propose la récupération d’accès sans exposer de token dans le lien public. Une arrivée sans token ni accès mémorisé présente directement la récupération, sans annoncer un lien invalide; les liens explicitement invalides conservent leur état d’erreur. Les liens vers les bâtisseurs, la transparence, les conditions et le contact conservent la langue.

## Médias et validation

Dans **Mes médias**, sélectionner une carte ouvre les détails à droite ou en
plein écran sur mobile. Échap revient à la carte. Le lien de suivi des
autorisations place le focus sur la galerie, où chaque image peut être
examinée séparément. Le retrait des autorisations se trouve dans le volet
« Autorisations de l’image ». La suppression du fichier est une action
distincte, soumise à confirmation pour les images admissibles.

Le suivi privé accepte par défaut **cent photos de présentation et un logo
séparé**. La limite retournée par l’API s’applique aux photos actives du dossier,
y compris lors d’envois simultanés. Le formulaire affiche leur compteur et refuse
les fichiers excédentaires sans vignette. Les téléversements confirmés restent
comptés si l’actualisation échoue; une actualisation réussie est requise avant
un nouvel ajout. Un fichier refusé reste identifié par son nom et son erreur.

Les droits, la revue et la sélection d'exposition Web sont distincts. L'acceptation
administrative d'une nouvelle photo ne l'ajoute pas automatiquement au site.
**Ajouter des images** reste accessible dans un suivi approuvé, sans resoumettre
le texte. Un dépôt privé ne remet plus le dossier entier en revue et ne libère
aucun maintien privé. Les limites, les droits et la validité de l’accès demeurent
applicables ; un dossier refusé n’acquiert aucun droit média par sa correction
textuelle. Une réponse d’upload incertaine se reprend avec la même requête.
Voir la [revue des médias](technical/sponsor-media-usage.md#revue-par-lot-et-héritage).

`yarn images:sponsors` génère deux variantes WebP (960 et 1920 pixels) à partir du PNG du bandeau. Le navigateur choisit la variante par `srcset`. Les logos et photos des fiches sont différés; une erreur de logo affiche les initiales et une photo indisponible est retirée.

```sh
yarn test
yarn lint
yarn exec tsc --noEmit -p tsconfig.json
node --test tests/integration/public-sponsors.integration.mjs
yarn test:ui:sponsors
```

La suite navigateur sert le build pré-rendu local et intercepte les API; elle couvre FR/EN sur ordinateur et mobile, pagination, erreurs/reprise/expiration, liens, clavier, images cassées, anciens contrats, présélection du formulaire et SSR sans JavaScript. Les tests PostgreSQL utilisent une base jetable locale, sans `.env` ni données de production, pour vérifier les filtres, la confidentialité, les totaux, les 57 fiches, les homonymes et les remboursements/contestations. La CI d’acceptation inclut la suite UI et découvre la nouvelle suite d’intégration.

Aucune migration, nouvelle dépendance, variable d’environnement ou opération de production n’est nécessaire. La pagination par décalage n’est pas un instantané entre plusieurs requêtes : des publications ou retraits simultanés peuvent déplacer les fiches d’une page à l’autre. Les anciennes fiches déjà reçues par un navigateur ne peuvent pas être révoquées à distance.
