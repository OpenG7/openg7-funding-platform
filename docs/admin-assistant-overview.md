# Assistant — synthèse et parcours de traitement

La route `/admin/fundraiser/assistant` présente les interventions de la même file
que **À traiter**. Elle utilise `GET /api/admin/attention` et sa couverture complète,
avec 15 résultats par page. Le résumé historique limité à 100 éléments ne sert
plus de source à la liste. Une source manquante reste une indisponibilité, jamais
un compteur nul interprété comme une absence de travail.

## Parcours

- La vue sans filtre propose au maximum trois interventions : la première de
  chaque catégorie actionnable, selon le classement existant (priorité, échéance,
  identifiant stable). Les seuils métier restent inchangés. Le motif, l'ancienneté
  depuis le paiement ou la soumission, ou l'échéance accompagne la priorité.
- Les catégories affichent les compteurs globaux, avant pagination. Le filtre de
  priorité se combine avec la catégorie. Les catégories vides ne sont pas affichées,
  sauf la catégorie actuellement sélectionnée.
- Les courriels peuvent être regroupés par modèle et catégorie d'erreur. Le
  compteur d'un groupe porte sur toute la file de courriels correspondant à la
  priorité sélectionnée, avant le filtre de groupe et avant pagination. Une
  catégorie d'erreur commune ne constitue pas un diagnostic de cause commune.
- **Examiner** ouvre le panneau existant, modal et plein écran sur mobile. Il
  recharge l'élément exact. Échap ou **Revenir à la liste** ferme le panneau et
  rend le focus à la ligne lorsque celle-ci est présente. Une alerte disparue
  affiche un état explicite; une erreur de lecture ne signifie pas résolution.
- Catégorie, priorité, groupe, page et sélection figurent dans l'URL (`type`,
  `priority`, `emailTemplate`, `emailError`, `page`, `selected`). Les liens vers
  le dossier exact transportent un `returnTo` interne. Le retour à l'Assistant
  restaure la sélection et les filtres. Les brouillons privés restent en mémoire,
  sans persistance navigateur; ils doivent être préparés de nouveau après sortie.
- La préparation indique que le brouillon n'est ni envoyé, ni publié, ni
  enregistré. Les lecteurs n'ont pas de bouton de préparation. Les actions réelles
  restent dans les parcours métier avec leurs validations et confirmations.
- Un créneau dépassé conserve l'action `propose_slot` dans la file et son détail.
  La proposition utilise l'identifiant du créneau, même lorsqu'un commanditaire
  lui est associé. Titre, champs, texte et absence de créneau sont localisés en
  français ou en anglais ; cette préparation ne crée aucun créneau.
- **Poser une question** et **Résumé financier prudent** sont repliés et chargés
  à l'ouverture. Le premier vérifie le mode conversationnel, indique sa désactivation
  ou sa simulation, ou annonce le transfert à Cohere avant la saisie. Le second affiche
  les limites financières et la date de son propre relevé.

La détection, la préparation et le contexte utilisent la même
[couverture des canaux de publication](../apps/funding-api/src/sponsorship-publication-coverage.ts).
Les canaux à préparer proviennent des obligations restantes de l'engagement
enregistré, issu de l'offre figée. Aucun canal n'est déduit du montant ou du barème
actuel. Les dossiers historiques sans termes confirmés rejoignent la catégorie
`sponsorship_needs_commitment`, accessible par
`GET /api/admin/attention?type=sponsorship_needs_commitment` et incluse dans les
compteurs globaux `typeCounts` et `actionCounts`. Cette lecture ne qualifie aucun
engagement. Un brouillon du dossier couvre son canal et sa destination tant qu'il
n'est ni refusé ni annulé, y compris après publication. Cette couverture sert à
repérer les canaux encore à préparer;
l'autorisation d'envoi et les preuves de publication restent vérifiées dans leurs
parcours respectifs.

Le contexte expose aussi la projection opérationnelle `publicationWorkflow`,
commune à la progression du dossier. Elle indique qui doit intervenir et suit
chaque prestation par canal, destination et passage. Une publication autorisée
en attente d'exécution est du travail pris en charge par la plateforme. Le guide
ne demande alors aucune déclaration de livraison et ne propose pas une nouvelle
préparation du même passage. Les autorisations humaines, échecs certains et
résultats incertains conservent leurs décisions et parcours distincts. La preuve
de livraison est enregistrée par la plateforme après réussite réelle ; la preuve
demandée pour un ancien accord sert uniquement à établir ses prestations promises.

Un créneau échu lié à un envoi autorisé, en cours ou incertain renvoie au suivi
de cet envoi, sans proposer de reprogrammation. Cette règle est aussi vérifiée
avant de préparer une proposition directe. Un refus conservé reste un blocage
à examiner. Les essais historiques en cours ou incertains suspendent les nouveaux
passages du même canal, sans devenir une preuve pour plusieurs prestations.

Le compteur des commandites approuvées, la détection des publications à préparer
et la préparation privée utilisent la même
[règle de revue exploitable](../apps/funding-api/src/sponsorship-review-policy.ts) :
paiement `paid`, remboursement `not_requested` et revue `approved`. Le compteur
reste global, même si les éléments affichés sont limités. Consentement, médias et
autorisation d'envoi restent vérifiés dans les parcours de publication.

La file et le contexte utilisent les mêmes règles pour suivre les brouillons
inachevés. Les brouillons publiés couvrent leur canal sans rester à suivre.

Les outils de lecture et les brouillons préparatoires utilisent la même
[recherche de commandite par référence](../apps/funding-api/src/admin-assistant/sponsorship-reference.ts) :
référence publique sans distinction de casse, identifiant complet ou préfixe
d'identifiant, éventuellement précédé de `#`. La recherche conserve le premier
dossier correspondant dans le jeu chargé. Le chargement du contexte et les actions
confirmées conservent leur recherche exacte par identifiant ou référence publique.

Sans référence explicite, le contexte et la progression partagent la
[sélection du premier dossier de la file](../apps/funding-api/src/admin-work-queue.service.ts).
Une file vide retourne `empty`; une source manquante retourne `unavailable`.
Une référence explicite est recherchée directement, sans charger la file.

Le [résumé média partagé](../apps/funding-api/src/sponsorship-media-policy.ts)
alimente le contexte et la progression du dossier. Une photo de présentation
approuvée satisfait le prérequis média de publication; l'étape de revue des médias
reste en attente tant qu'un média, y compris le logo, attend une décision. Un logo
approuvé seul ne remplace pas la photo de présentation.

<a id="retour-des-medias-a-revoir"></a>

### Retour des médias à revoir

Le type `sponsorship_media_review` regroupe les médias non supprimés en attente
de revue, pour les dossiers payés, sans remboursement demandé et non refusés.
L’identifiant `sponsorship_media_review:<contributionId>` reste stable pour le
dossier. Le lien ouvre son onglet Médias; il ne choisit ni n’approuve un fichier.

La phase `review` signale qu’au moins un média possède des droits confirmés. Une
description absente reste comptée dans `missingAltCount` et peut encore empêcher
l’approbation. La tâche est à traiter aujourd’hui, puis urgente après sept jours.
Sans média aux droits confirmés, la phase `waiting` signale les confirmations de
droits attendues; elle reste informative, hors compteurs d’action, de dossiers
à traiter et de recommandations. Les droits retirés sont exclus de cette attente.
Aucune phase n’atteste l’envoi d’une demande de consentement.

Les faits exposent les nombres de médias à revoir, d’autorisations attendues et
de descriptions manquantes. `changedAt`, `detectedAt` et l’ancienneté proviennent
des dates des versions média concernées, sans inventer une date de réception du
consentement. À chaque lecture, la file est dérivée des faits persistés; aucune
table de tâches ni tâche planifiée supplémentaire n’est créée. Les lectures
suivantes réévaluent sa phase ou retirent l’intervention lorsqu’elle n’a plus de
médias à suivre.

L’administration authentifiée actualise la file et les badges toutes les trente
secondes au premier plan, ainsi qu’au retour du focus ou d’une page visible.
La liste conserve les filtres et la saisie en cours. Une application fermée ne
reçoit ni notification poussée ni traitement navigateur : les faits sont relus
au prochain retour. Cette actualisation reste une lecture; les approbations,
courriels et publications conservent leurs parcours explicites.

La progression utilise les mêmes prérequis communs aux reconnaissances
Web et sociales : consentement, revue, photo approuvée, paiement et remboursement.
Le nom de l'entreprise reste requis pour le Web; le masquage du feed bloque les
publications sociales. Ces motifs de lecture n'autorisent aucune publication.

L'[éligibilité des demandes d'informations](../apps/funding-api/src/sponsorship-review-policy.ts)
est commune au contexte, à l'aperçu privé et à l'action d'envoi confirmé : paiement
confirmé, aucun remboursement demandé, dossier non refusé et incomplet,
destinataire utilisable. Les anciennetés de l'Assistant, des rappels de revue et du
journal d'interventions reposent sur le même [calcul des jours écoulés](../apps/funding-api/src/elapsed-days.ts).
Les seuils de chaque parcours et les prolongations explicites restent distincts.

La route contextuelle `?sponsorshipId=<uuid>` conserve son fonctionnement décrit
dans le [guide de l'Assistant contextuel](admin-ux-lot-3.md).

## Extension compatible du contrat de file

La priorisation par exception réutilise cette même file dans l’Assistant et la
Salle des moteurs. Les obligations et publications corrélées exposent
`intervention` (état, responsabilité et motif propriétaires), ainsi que les
identifiants exacts des dossiers et livraisons associés. La qualification des
preuves et le workflow natif restent propriétaires de ces observations.

Une livraison autorisée, planifiée, en exécution ou en attente de reprise normale
est informative et ne compte pas comme intervention humaine. Une pause, un moteur
désactivé, une erreur, une incertitude ou une échéance dépassée conserve une
intervention humaine. Une couverture incomplète ne permet pas de conclure que la
plateforme prend en charge le travail. Aucune nouvelle file persistée ni décision
d’approbation n’est créée.

L’aperçu de l’Assistant charge ce panneau à la demande. Les compteurs facultatifs
`humanTotal` et `platformTotal` portent sur les éléments de file du périmètre,
avant pagination et filtres de catégorie; plusieurs éléments peuvent concerner
une même opération. Une source manquante produit une valeur inconnue, jamais un
zéro de réussite. Les liens ouvrent les espaces propriétaires et l’élément exact
de la file existante.

Les anciens paramètres et réponses restent valides. Les ajouts sont facultatifs :

| Paramètre       | Valeur                                                                      |
| --------------- | --------------------------------------------------------------------------- |
| `overview`      | `true` ou `false`; absent par défaut                                        |
| `sponsorshipId` | UUID du dossier; limite le périmètre avant compteurs et pagination          |
| `deliveryId`    | UUID de livraison; inclut les éléments collectifs corrélés exactement       |
| `emailTemplate` | Identifiant de modèle de 1 à 100 caractères alphanumériques, `_` ou `-`     |
| `emailError`    | `inconnue`, `authentification`, `destinataire_rejeté`, `connexion`, `autre` |

Avec `overview=true`, la réponse ajoute `overview.recommendations` (éléments
d'attention existants) et `overview.emailGroups` (`template`, `error`, `count`).
Les filtres de courriel excluent les autres types d'intervention. Les groupes ne
contiennent ni destinataire complet ni erreur brute. Les contrôles API, limites de
pagination et réponses privées `no-store` restent ceux de la file.

## Conversation avec Cohere

Le mode simulé se sélectionne avec `ADMIN_AI_PROVIDER=mock`. Pour utiliser
Cohere, configurer `ADMIN_AI_ASSISTANT_ENABLED=true` et `ADMIN_AI_PROVIDER=cohere`
sur le service API. Renseigner dans `ADMIN_AI_MODEL` un modèle Chat V2 avec
prise en charge des appels d’outils, par exemple `command-a-plus-05-2026` si le compte
y a accès. Injecter une clé dédiée dans le secret serveur `ADMIN_AI_API_KEY`.
Compose transmet ces variables à l’API. Recréer le conteneur API de
l’environnement choisi pour prendre en compte une modification de ses variables.
Un modèle ou une clé manquants laissent la conversation désactivée.

Une question soumise déclenche au plus deux requêtes facturables à
[Cohere Chat V2](https://docs.cohere.com/v2/reference/chat). La première transmet
la question et les définitions des lectures autorisées. Funding valide les outils
et leurs arguments, puis exécute les lectures dans le contexte courant. Pour
l’interprétation, la seconde transmet les compteurs, les indicateurs de
troncature et, selon l’outil, les priorités ou l’état de complétude et de revue.
Les montants, les liens, les coordonnées des dossiers et l’historique de visite
restent dans Funding. Le texte saisi est transmis tel quel après suppression
des espaces de début et de fin. Utiliser des questions sans secret ni coordonnées.

Les faits et les liens affichés proviennent des outils locaux. L’interprétation
est générée par le modèle. Le délai `ADMIN_AI_TIMEOUT_MS` couvre les deux appels.
Une erreur ou une expiration s’affiche dans l’Assistant. La relance est manuelle
et peut entraîner un nouvel appel facturé. L’audit conserve le fournisseur,
le modèle, le statut, la durée et le nombre de lectures. Pour désactiver
la conversation, remettre `ADMIN_AI_ASSISTANT_ENABLED=false` et appliquer cette
configuration au service API.

## Vérifications

Les tests Node de `admin-work-queue.test.mjs` couvrent les regroupements au-delà
de 100 courriels, les filtres et leur validation, les recommandations par catégorie
et l'absence de données privées supplémentaires. La recette UI
`admin-assistant-overview.spec.ts` couvre pagination, retour depuis un courriel,
focus, préparation seule, erreurs, session expirée, source indisponible, alerte
résolue, chargement des volets à la demande, FR/EN et accessibilité mobile.
Elle utilise des données synthétiques, sans API réelle, envoi ni publication.

La [recette HTTP réelle](../tests/identity/admin-assistant-contract-journey.spec.ts)
traverse le navigateur, OIDC, l'API et PostgreSQL jetables. Elle vérifie proposition
FR/EN, référence exacte, absence de mutation, question et lien de dossier, budget
d'outils, confidentialité, mode désactivé et révocation. Le fournisseur de modèle
est `mock` local ; cette preuve ne qualifie aucun modèle externe.
