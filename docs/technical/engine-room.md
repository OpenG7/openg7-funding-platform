# Salle des moteurs intelligents — supervision et configuration contextuelle

La **Turbine Simulation** est un banc d’essai distinct de la chaîne supervisée.
Avant création, son pupitre propose les types et montants des réglages Funding,
un récapitulatif et un circuit prévisionnel identifié comme référence.
**Aléatoire** choisit une combinaison admissible différente lorsque possible;
il ne crée aucun dossier et réinitialise toujours la confirmation de lancement.
Le scénario de visibilité reste configurable. Une seule case confirme les
conditions et, si choisi, le consentement public fictif, sans autoriser une
publication. Cette case reste décochée au départ. Une demande
conservée verrouille les réglages et la génération aléatoire jusqu’à sa reprise
ou au choix explicite d’un nouveau scénario. Le lancement, placé dans le pied
fixe, conserve les lectures de reçu avant toute nouvelle tentative.
Après paiement, **Générer la fiche fictive** complète les champs vides
et prépare des médias privés à examiner, sans autorisation de publication.
Les nouveaux visuels synthétiques reçoivent des descriptions et des droits
simulés à la création. **Tout approuver**, dans Photos et logo, enchaîne le plan
et son exécution en un clic dans la sandbox, sans ouvrir de panneau en cas de
succès : la progression et le reçu restent dans Photos et logo. Un blocage ou un reçu incertain
conserve le parcours explicatif et la réconciliation explicite.
Dans le circuit, **Valider la revue** confirme la vérification
humaine en un clic pour le dossier fictif. Les médias doivent déjà être approuvés
(ou absents). La commande native conserve les versions, le plan de médias, la
décision éditoriale N0 et le reçu; elle n’autorise aucune publication. Un résultat
incertain impose une relecture du reçu avant toute nouvelle commande.
L’étape **Préparation et diffusion simulée** présente sur le convoyeur une carte
par passage dû, issue du suivi Publication. Sélectionner une carte ou utiliser
les flèches affiche le passage, sa destination et son texte sous le convoyeur.
Les deux passages d’un même canal conservent leur propre identifiant.
Les changements de prestation et de photo utilisent un fondu court, désactivé
si la réduction des mouvements est demandée. Le carrousel reste manuel.
Le créneau proposé, la réservation et l’horaire enregistré se distinguent de
l’autorisation d’envoi. La fiche Web conserve sa visibilité indépendante.
Sur une carte sociale, **Approuver le créneau** ouvre la confirmation de
réservation pour ce seul passage. Dès deux propositions admissibles, **Approuver
tous les créneaux** réserve les horaires visibles après une confirmation commune.
La carte distingue l’attente, la réservation en cours et le reçu confirmé.
Le traitement s’arrête au premier résultat incertain ou changement de proposition.
**Voir les options du calendrier** affiche
les créneaux restants et les commandes groupées. La zone se déplie si une
intervention est requise et disparaît après la dernière confirmation.
Les horaires confirmés restent visibles sur les cartes.
Une action dans le panneau sélectionné ouvre le calendrier, la livraison
simulée ou l’examen Preflight dans **Turbine / Simulation**, sans changer d’URL.
Un créneau expiré propose de choisir une autre date lorsque la replanification
est permise. Les commandes du calendrier restent accessibles aux sessions par
jeton valides et aux rôles opérateur et propriétaire, sous contrôle de l’API.
Si le suivi devient temporairement indisponible pendant l’examen, le panneau
conserve les saisies en mémoire et suspend les décisions jusqu’à la prochaine
lecture réussie. Une perte d’accès retire les informations privées.
Dans la turbine de simulation isolée, le carrousel affiche le titre, le texte et
la mention de commandite de la proposition Facebook ou LinkedIn courante. La
consultation reste en lecture seule. Si le brouillon manque, **Approuver la
prestation** enregistre et approuve cette version en une transaction après la
confirmation dans le panneau. Les autres passages et la fiche Web restent intacts.

Chaque carte reçoit le diagnostic de sa propre prestation, y compris quand le
texte manque. Deux formats Facebook ou LinkedIn d’une même commande peuvent
être approuvés séparément ou dans le même lot. Dans la pile isolée, l’absence
de première décision sur le commanditaire suit la même règle qu’une revue
en attente. Un refus ou une restriction de modération reste bloquant.

Pour **Présentation Web**, la Turbine lit le reçu de la prestation même si la
file n’affiche encore aucun texte. La carte et le carrousel utilisent la fiche
Web privée dès qu’elle est prête. L’approbation porte sur la version du nom et
du résumé enregistrés dans Funding. Une proposition Preflight seule reste un
aperçu. Le reçu indique le prérequis à régler pour ce passage. Le champ
`dossier.websitePreparationState` précise l’état de la préparation Web sans
modifier la version à approuver. **Actualiser** relit la fiche et la file.

Le carrousel propose séparément **Publier la fiche sur le site** pour la
prestation Web sélectionnée. Il lit l’admissibilité et les blocages dans
`dossier.website`. La confirmation partagée avec le dossier vérifie de nouveau
la sélection, la session et la version de visibilité avant d’envoyer la décision
à `/api/admin/sponsorships/website-visibility`. Si une actualisation a démarré
pendant la confirmation, la turbine termine cette lecture avant de vérifier
la version. Un changement de version interrompt l’envoi et affiche le conflit.
La turbine relit la fiche après l’envoi et affiche le lien vers l’annuaire
dès que le serveur confirme la visibilité.
En cas de conflit ou de réponse incertaine, **Actualiser** relit le dossier
sans renvoyer la décision. La visibilité ne prouve pas la fin d’affichage
convenue et ne déclenche aucun envoi social.

Le bandeau des approbations compte les décisions de revue vérifiées pour
la dernière action. Le compteur de livraison utilise les preuves qualifiées
du dossier. Quatre approbations peuvent donc coexister avec une seule
prestation livrée lorsque seule la fiche Web possède sa preuve.

Dans l’examen détaillé, **Utiliser dans les brouillons Funding** conserve sa
portée distincte et demande de confirmer le transfert de la proposition complète.
L’atelier complet reste accessible dans ce panneau.
Depuis l’atelier, **Retour à la prestation** ou Échap revient à l’examen.
**Modifier le texte** enregistre le brouillon social dans la session de travail
sur sa version exacte. Le titre accepte 160 caractères, le texte 2 500 et
la mention de commandite 300. Un refus de validation conserve la saisie et
permet de la corriger. Sur une proposition Preflight, **Enregistrer** crée
le brouillon du passage avec les corrections, sans décision. Après une écriture,
les variantes devenues obsolètes attendent la prochaine proposition de Preflight.
Le compteur et les deux parcours d’approbation vérifient la session de travail.
Si la version observée est périmée, **Actualiser la session pour cette version**
enregistre la relecture du seul passage sélectionné après action explicite.
Cette action ne reprend pas une session en pause et conserve toute décision en attente.

Les formats texte n’affichent aucune photo. Les formats sociaux illustrés
requièrent une affectation explicite. Le Web conserve sa sélection admissible
si aucune affectation privée ne la remplace. Les aperçus privés et miniatures
vérifient la version reçue. **Valider la photo** prépare un plan limité au fichier
affiché, avec confirmation des droits. Si la validation modifie sa version,
**Actualiser l’association** permet de confirmer la nouvelle version pour le
passage. Une affectation obsolète ou indisponible empêche de sélectionner
la prestation pour approbation. Si le passage disparaît, le carrousel abandonne
son plan photo non confirmé. Les autres corrections restent dans la médiathèque.

**Approuver tout** apparaît une seule fois au-dessus des cartes de la commande.
Le clic confirme directement les prestations prêtes dans une
[transaction commune](preflight-examination.md). Le nombre d’approbations
confirmées ou le motif du blocage s’affiche au-dessus des cartes, sans quitter
le convoyeur. Dans la [pile de simulation isolée](../operations/admin-sandbox.md#créer-un-paiement-et-suivre-ses-actions),
la turbine permet de transférer les propositions et d’approuver une ou plusieurs
prestations avant la première revue du commanditaire. La fiche reste en attente.
Le lot peut associer des brouillons existants et des propositions sociales
prêtes. Une prestation sans version admissible ou avec une décision en attente
reste à examiner individuellement.
Le bouton est désactivé pendant la vérification et l’envoi. Une pause, un
changement de révision de la session ou une modification du brouillon affiché
bloquent le lot. Juste avant l’envoi, la Turbine vérifie encore la présence et
l’admissibilité de chaque prestation sélectionnée, y compris les versions de
ses médias. Un échec d’aperçu pendant la vérification interrompt le lot.
Un refus d’accès à la préparation retire les cartes et leurs descriptions
accessibles pour la commande et la connexion courantes. Après une réponse incertaine,
**Actualiser les prestations** vérifie les décisions courantes et leur historique
sans renvoyer le lot. Une lecture partielle bloque la confirmation. Si aucune
décision du lot n’est retrouvée et que les versions et la sélection sont
identiques, une nouvelle approbation explicite réutilise les identifiants
conservés en mémoire dans cet onglet pour la même connexion. Pour une approbation
individuelle, la vérification porte sur la seule prestation envoyée, même si
d’autres sont prêtes.
Après vérification des décisions du lot, **Approuver tout** sélectionne la
présentation Web approuvée dans ce lot si la fiche est encore masquée. Si elle
est admissible, la Turbine ouvre la même confirmation de publication que la
carte. Annuler ou échouer à publier conserve les approbations. Une relecture
de reçu, une approbation individuelle ou un filtre social ne déclenche pas
cette confirmation. Ces raccourcis ne réservent aucun créneau et n’autorisent
aucun envoi social.
Dans la salle des moteurs, **Contrôles et vérifications** regroupe les blocages
qui se corrigent au même endroit. Les références techniques restent accessibles
dans chaque ligne. La barre inférieure affiche le nombre de points à régler
et ouvre la prochaine intervention sans quitter la prestation. Le compteur
ramène aux contrôles. Quand une intervention est requise, les décisions
de correction et de refus disponibles restent accessibles dans le menu **⋯**.
Ce menu donne aussi accès à l’historique, aux références,
à l’actualisation et à la session de travail. Celle-ci démarre automatiquement
si nécessaire lors de la décision. Les options de reprise et de vérification
réapparaissent en cas de pause, de conflit ou de résultat incertain.
Le transfert exige une proposition courante du fournisseur de la simulation
et, depuis une prestation, une déclinaison portant son identifiant exact.
Si un autre passage est prioritaire, l’atelier propose de l’examiner sans
transférer les textes. Les contrôles du dossier, des médias et du consentement
restent dans le panneau. Les paramètres Web permettent de masquer la fiche
après confirmation puis de modifier son résumé privé. Le retour prévient
de la perte de modifications locales. La mise en ligne reste dans le carrousel.
Depuis le convoyeur, l’atelier permet d’examiner chaque brouillon adopté.
**Retour aux moteurs** ou Échap ramène à la carte ou au bouton d’origine après
vérification des modifications en cours.
Un lien HTTPS vers la publication peut accompagner une preuve qualifiée.
Sous les cartes, une barre compacte regroupe les livraisons terminées, les
interventions nécessaires et un seul accès à l’Atelier Preflight du dossier.
En cas de panne ou d’erreur de traitement, une alerte sous les turbines précise
le problème et ouvre la Salle des moteurs sur Preflight. Une intervention humaine
seule ne déclenche pas cette alerte. Les observations de la salle sont transmises
à cette vue sans nouvelle sonde ni commande. Le convoyeur ne défile que pendant
une préparation en cours avec les services démarrés. Les quatre turbines de la
simulation affichent aussi leur état en texte. Un traitement observé entraîne
une rotation rapide (2 s par tour, voyant vert). La rotation lente (8 s, cyan)
indique une activité vérifiée. Preflight utilise le relevé de son service.
Calendrier AI exige un signal récent du relais et un créneau proposé ou réservé
pour une prestation du dossier, avec la provenance IA attendue. La confirmation
du créneau reste une action séparée. **Individuelles** et **Regroupements**
suivent chacune les prestations de leur format. Le filtre limite les cartes,
les approbations en lot et les créneaux visibles. Le bilan du dossier comprend
toujours toutes les prestations, y compris le site Web. Un collectif qui attend
des partenaires reste en ambre. La carte indique le minimum prévu au contrat
lorsqu’il est connu. Chaque turbine affiche en ambre un envoi à autoriser. Après autorisation, un envoi simulé programmé entraîne la rotation
lente si le worker est actif. La rotation rapide correspond à une diffusion
en cours. Le bilan confirme les diffusions quand chaque prestation sociale
dispose d’un reçu simulé ou d’une preuve de livraison qualifiée.
Un signal du relais ou du worker de plus de 45 secondes ne suffit plus à la
rotation. L’état est réévalué avec l’horloge de la salle.
Pendant les diffusions individuelles, **Suivre les turbines** ferme Simulation
et place le focus sur Individuelles. Après fermeture, si le guide actif est en
préparation, en diffusion ou en regroupement, la salle visible relit son état
toutes les dix secondes, sans exécuter de commande du guide. La salle conserve
son périmètre de consultation. Un envoi programmé passe devant les brouillons
dans le libellé de la turbine. Le détail conserve les compteurs de chaque état.
Les turbines restent
immobiles en cas d’arrêt, de données insuffisantes (gris), de blocage demandant
une intervention (ambre) ou d’erreur technique (rouge). Le diagnostic distingue
un raccordement désactivé, une indisponibilité et un arrêt du service.
Le convoyeur défile localement au clavier et sur mobile; les animations respectent
la réduction des mouvements. Le lien de retour rouvre la turbine. Les lectures suivent
l’actualisation du circuit sans second polling; aucun raccourci ne prépare,
n’approuve ou ne diffuse à son ouverture. Le compteur local retient uniquement
les preuves de livraison qualifiées; une diffusion simulée n’est pas une preuve
commerciale. Les cartes se compriment lorsque toutes les prestations dues sont
réellement livrées et restent consultables. Un accord inconnu ou une lecture
refusée n’affiche ni prestations inventées ni progression supposée.
L’étape **Fiche du commanditaire** propose deux méthodes exclusives : **Saisie
manuelle**, vers l’onglet Identité, et **Fiche de démonstration**, avec un remplissage
assisté dans le circuit. La sélection ne lance aucune opération; l’autorisation
reste décochée au départ et se réinitialise lors d’un changement de contexte ou
de méthode. L’avertissement de pause paraît seulement lorsque le guide est actif.
Le panneau se réduit quand l’étape est terminée selon le serveur; un reçu de
génération réussi seul ne suffit pas, et les erreurs restent consultables.
La validation initiale **Valider la fiche, les photos et le logo** présente les
médias et réutilise l’approbation groupée native avec son plan et son reçu.
Un média bloqué empêche l’approbation globale; une réponse perdue se réconcilie
par lecture du reçu, sans renvoi automatique de la commande. Les états du circuit
restent issus du serveur et la publication nécessite une autorisation distincte.
Le [préremplissage et ses reçus](../operations/admin-sandbox.md#préremplir-une-commandite-fictive)
restent réservés à la pile jetable avec Preflight et stockage local.
Son panneau réutilise le service et les contrôles de la
[sandbox administrative](../operations/admin-sandbox.md) : contribution ou
commandite fictive, Checkout simulé signé, lecture du paiement serveur, puis
guide du dossier et actions natives. Aucune donnée financière n’est inventée
dans l’installation habituelle. Preflight peut être inclus explicitement avec
`--preflight-root`; l’IA et les destinations sociales restent simulées. La lampe
du banc confirme uniquement son paiement fictif, sans déclarer les autres étapes
terminées. Les capacités continuent d’être sélectionnées et observées séparément.

Après confirmation, le panneau affiche les étapes réelles du `AdminPaymentJourney`
du dossier et leur état, avec leur motif. La console sépare la télémétrie, le
circuit observé et les preuves du scénario. Une étape n’est animée que si son
motif confirme un traitement en cours; une simple attente ne l’active pas.
Le guide de commandite n’apparaît pas pour un soutien personnel. Les commandes
restent accessibles dans le pied fixe; l’aide et le processus de référence sont
distincts du circuit réel. Une nouvelle simulation conserve le dossier précédent.
**Ouvrir le dossier** rejoint directement la contribution sélectionnée ou la vue
d’ensemble de la commandite, sans ouvrir le Guide administratif. La fiche porte
le repère **Bac à sable · Données fictives** dans l’environnement isolé et propose
**Retour à Simulation**, qui rouvre la turbine sur le même paiement.
Le suivi du parcours par le Guide reste une action distincte du contrôleur virtuel.
Le pourcentage correspond à `completed / total` (y compris les étapes sans action
requise); il ne représente ni une durée ni un indicateur de santé des moteurs.
La fenêtre relit les faits toutes les cinq secondes lorsqu’elle est visible et
au retour sur l’onglet, sans rejouer le paiement. Un échec de lecture masque les
anciens résultats jusqu’à une lecture réussie. Pour la commandite guidée,
la personne examine la fiche et valide les textes. Dans Simulation, **Approuver et programmer**
autorise la diffusion simulée pour chaque créneau sélectionné, seul ou en lot.
Un accord absent ou devenu inapplicable exige une nouvelle décision. Le parcours
détaillé est replié pendant ces décisions. Les écrans propriétaires complets
restent accessibles depuis les commandes secondaires.

Le guide compare le montant en cents confirmé par l’API à celui du paiement
et du dossier. Il dérive les passages de l’engagement actif, hors ajustements.
Une réservation relie une obligation à son lot, son format, sa destination et
son horaire. Le guide vérifie aussi la participation de la commandite, le
nombre de participants distincts et la version de l’envoi à autoriser.
Dans « Parcours et reçus », seules les diffusions individuelles ont une étape
de livraison. La turbine Regroupements suit les collectifs séparément. Leurs
reçus restent comptabilisés dans le bilan global du scénario. La présentation
Web a sa propre décision et sa propre preuve.

Le [bilan de la commande](../operations/admin-sandbox.md#parcours-guidé-et-bilan-de-la-commande)
compte les prestations dont le dossier confirme la preuve de livraison.
Les références des envois simulés alimentent uniquement la progression du
scénario. Un envoi sans reçu reste en attente. Aucune de ces lectures ne
modifie l’engagement ni l’état de paiement.
La commande de pause reste disponible pendant une erreur de relecture; les
résultats du guide sont alors masqués et sa reprise reste désactivée.
Une prochaine action humaine indiquée par le serveur porte un voyant ambre,
même si le jalon historique ne contient pas le champ `responsibility`.

Route admin : `/admin/fundraiser/engine-room`. La supervision compose
les lectures Funding existantes; elle ne crée ni orchestrateur ni commande moteur.
La configuration contextuelle réutilise les commandes natives des destinations.
Elle dépend de la branche de clarification de l’admin (PR #424).

## Capacités et sources

| Capacité                        | Propriétaire                                                     | Observation                                                                                            | Limite                                                                                                                               |
| ------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Publications des commanditaires | Funding                                                          | Réglage du worker, présence du processus, cycles terminés, dernière erreur, destinations et livraisons | Mesure globale, sans preuve de publication; ancienne API ou mesure indisponible distinctes d’un arrêt du processus                   |
| Préparation Preflight           | Preflight pour les propositions; Funding pour la décision métier | Activation du connecteur ou de la préparation locale, signal du relais Funding, attente et quarantaine | Le service Preflight distant n’est pas contacté par cette consultation; les compteurs concernent le tenant du connecteur globalement |
| Calendrier AI                   | Funding et workflow Preflight de calendrier                      | Demandes, propositions privées, erreurs et mode simulé                                                 | Proposer ne réserve, n’autorise et ne publie rien; le relais est requis                                                              |

Facebook et LinkedIn sont des dépendances du moteur de publications. Leur mode
simulation/réel et leur état sont affichés séparément. Une pause ou une connexion
non vérifiée ne devient pas une panne générale. Aucune clé, URL interne ou
configuration de fournisseur IA n’est renvoyée.

La scène industrielle CSS/SVG représente une chaîne : prestation, Preflight,
préparation et contrôles qualité, Calendrier AI, créneaux proposés, conditions
administratives, réservation confirmée et contenu autorisé, deux turbines de
diffusion en parallèle, résultat. **Individuelles** et **Regroupements** partagent
le moteur de diffusion et ses contrôles. Leur inspection distingue les sources
en préparation, les envois et les résultats simulés ou réels. Les sources en
regroupement sont incluses dans les sources en préparation. Ces compteurs
couvrent toutes les pages de la file. Si la liste des envois est partielle,
ses compteurs sont masqués. Les dossiers
du convoyeur statique désignent des types d’entrées et de sorties, sans suivi
individuel ni note chiffrée inventée. Les destinations restent rattachées à Funding.
Le poste administratif explique deux conditions distinctes, sans imposer leur
ordre ni créer une nouvelle commande d’approbation.

Simulation, Atelier, dossier, inspection Calendrier AI et calendrier contextuel
affichent le même composant **1 Preflight → 2 Calendrier AI → 3 Publications**.
Les propositions et réservations sont reliées par obligation exacte. Une attente
du relais appartient à la plateforme; une proposition prête demande confirmation
humaine. La confirmation privée précède le recrutement par Publications, puis
le contenu exact exige son autorisation native. Le Golden Path reprend ces états
en lecture seule. Contrat, reprise et compatibilité des parcours manuels :
[relais Calendrier AI](preflight-connector.md#relais-calendrier-ai).

L’entrée générale ne sélectionne aucune machine. Une sélection ouvre une
inspection superposée non modale, sans réduire la scène au repos ni exécuter de
commande métier. Son sélecteur permet de changer d’étape ou de destination même
sur mobile. Le bouton de fermeture et Échap rendent le focus au déclencheur.
Les panneaux de réglages et Simulation restent modaux et prioritaires; Échap
ferme d’abord le panneau modal. Les liens explicites `engine`, `feedId` et
`simulation=1` conservent leur contexte d’ouverture.
La confirmation locale de démarrage Preflight intercepte Échap pour annuler
uniquement cette décision et restituer le focus au bouton de démarrage. La
légende commune reste unique dans le guide de lecture de la scène.
L’inspection conserve Vue d’ensemble, Diagnostic, recommandations et accès aux
réglages natifs. Les contrôles Preflight restent montés pour préserver leurs
observations; fermer l’inspection n’invente ni arrêt ni résultat. Le dessin ne simule pas une
rotation continue ou un fonctionnement que les observations disponibles ne prouvent pas.

Dans l’inspection `?engine=preflight`, les quatre accès à
[l’espace de travail Preflight](preflight-workspace.md) précèdent le diagnostic.
Si la lecture de la Salle échoue, ces liens restent disponibles sous le message
d’erreur. Ils ouvrent les vues Funding sans lancer la recette ni démarrer le service.
Avec un seul `sponsorshipId` valide et sans `deliveryId`, la turbine propose en
plus la préparation éditoriale du dossier. L’atelier relit le dossier auprès de
l’API, qui vérifie les droits.

Une sélection peut produire une rotation unique des pales (une seconde), simple
retour visuel d’interaction, sans modifier l’état ni les voyants. Le moyeu et le
châssis restent fixes. La réduction des animations supprime ce retour et annule
une rotation déjà commencée. Les vitesses continues du composant sont réservées
aux états explicites `verified` (lente) et `running` (rapide) ; le cockpit ne les
déduit jamais d’une configuration ou d’un contrôle de compte.

Le mode de présentation `immersive` du cadre Angular admin est optionnel et désactivé
par défaut. Il applique la palette sombre uniquement à cette salle et regroupe les
outils globaux dans un menu sur mobile, sans retirer leurs fonctions. Sur mobile,
un sélecteur montre un moteur principal à la fois avec ses modules; le diagnostic
reste vertical. La scène décorative ne contient aucun contrôle : les turbines sont
de vrais boutons, avec noms, focus et états textuels indépendants de la couleur.

## Composition du cockpit

La refonte de présentation compose six KPI : prestations créées, sorties avec
preuve qualifiée, ouvertes, ouvertes en retard, interventions humaines et travail
pris en charge par la plateforme. Les quatre premiers lisent les agrégats de flux ;
les deux derniers lisent les totaux de la file native. Les lignes de cette file
ne sont pas des dossiers uniques ni des prestations. Une source absente ou un
total inconnu affiche « Inconnu », jamais zéro. Les retards restent accompagnés du
nombre de prestations sans échéance, sans conclure à une bonne santé à partir
d'un compteur nul.

Sur grand écran, les neuf étapes se lisent horizontalement. Lorsque la largeur
utile de la scène ne dépasse pas 68 rem, elles passent en une colonne, dans le
même ordre DOM. Simulation et repères de lecture occupent une zone secondaire;
les KPI, la file et les mesures sont accessibles dans Supervision détaillée.
Le mode compact de la file est explicitement activé pour la Salle ; la présentation
de l'Assistant reste inchangée. L’inspection reste dans la page lors d’une
sélection. Funding, Preflight et les destinations Facebook/LinkedIn conservent
leurs relations ; Assistant, Audit et Transparence ne deviennent pas des moteurs.

Sélectionner une turbine ou une destination conserve la position de défilement
et place le focus sur le titre de l’inspection. La fermeture le restitue au
déclencheur. Seuls les paramètres d’URL sont mis à jour, sans nouvelle entrée
d’historique ni retour en haut. Les navigations vers d’autres pages gardent la
restauration de défilement générale du routeur.

Les flux comparent les deux agrégats d'entrées et sorties avec des barres, sans
série quotidienne ni tendance inventée. Les âges et cycles sont affichés en
jours/heures ou minutes/secondes ; une durée non mesurée reste distincte de zéro.
Les dates principales sont localisées. Cohortes, définitions, sources, secondes
exactes et dates UTC restent accessibles dans les détails ; l'observation exacte
du relevé est aussi dépliable dans Diagnostic. La mesure humaine volontaire reste
locale, avec accord, pause et effacement ; un rafraîchissement ne la redémarre pas.

Le bandeau Happy Paths / Golden Paths rappelle la finalité sans progression
fictive. Capacité productive et taux d'autonomie restent non mesurés : aucun
pourcentage n'est calculé à partir des lignes humaines et plateforme. La scène
reste statique, sans affirmer une activité de traitement ou une santé fournisseur.
Cette refonte ne change aucun endpoint, calcul, droit ou appel API.

Qualification locale de cette refonte le 25 novembre 2026 sous Node 22.23.5 :
build TypeScript, types des recettes UI et build Angular de production réussis
(27 routes prérendues). Les 39 tests unitaires ciblés couvrent la présentation
des durées, les agrégats, les projections et leurs limites. Les 32 parcours
navigateur Salle/flux passent, ainsi que deux contrôles de non-régression de la
file partagée dans l'Assistant. Les recettes FR/EN couvrent notamment 390, 768,
1 280, 1 440 et 1 920 px, le clavier, les contrastes automatisés, les états inconnus,
le retrait des données après échec et l'absence d'écriture API à la consultation.
Les captures desktop et mobile ont été examinées. Le lint ne conserve que
l'avertissement préexistant de `scripts/smoke-public.mjs`. Ces tests utilisent
des API interceptées et des fixtures synthétiques ; ils ne qualifient aucun
fournisseur ou environnement de production.

## Contrat HTTP et droits

### Configuration radiale des destinations

Les destinations Facebook et LinkedIn conservent les trois points de la
configuration radiale : planification, connexion et accès, pause et reprise.
L’inspection les présente sous forme de liste de commandes tactiles de 48 px
minimum. Leurs contrats typés et leurs états dérivent des observations de la
destination sélectionnée. Preflight possède ses propres points de diagnostic.
Aucune configuration IA ou écriture de secrets n’est ajoutée.

Chaque point ouvre directement le panneau modal partagé `AdminDrawerComponent`.
`AdminDestinationSettingsComponent` héberge le même formulaire, les mêmes lectures,
validations, préconditions de concurrence et commandes que la page de destination.
La planification n’active rien; la connexion exige un contrôle explicite et rappelle
ses limites; la pause/reprise conserve sa confirmation native. Les droits d’écriture
restent propriétaires côté API; les autres rôles consultent les réglages.
Les identifiants et secrets restent administrés côté serveur, sans champ de saisie.

Le panneau **Connexion et accès** partage la même composition pour Facebook et
LinkedIn, OpenG7 et OpenG20 : identité du fournisseur, instrument d’état dominant,
prochaine action, lignes compactes **Clés et connexion**, compartiments **Pour le
développeur** et **Ce qu’il faut savoir**. Les colonnes se superposent sur mobile.
Les diagnostics contextuels restent dépliables. **Actualiser l’état** relit les
données Funding; **Vérifier la connexion** reste une commande explicite du
propriétaire, indisponible en mode désactivé. Son motif est affiché à proximité.
Le pied reste visible pendant le défilement sur grand écran; sur mobile il suit
le contenu pour ne pas le recouvrir. La date de relecture reste distincte de celle
du contrôle fournisseur. Une configuration disponible, une simulation ou un
résultat sans date valide ne reçoit pas de voyant vert; une configuration
incomplète ou indisponible conserve cette incertitude, sans erreur inventée.

Le compartiment développeur présente les noms des variables serveur à vérifier,
adaptés à la destination : `SOCIAL_PUBLICATION_MODE` (commun), puis
`SOCIAL_PUBLICATION_<CIBLE>_<CANAL>_ACCOUNT_ID`, `_ACCESS_TOKEN` et `_EXPIRES_AT`.
Il indique la portée du contrôle fournisseur, les fichiers de configuration et de
contrôle, la procédure d’exploitation et les replis historiques propres à OpenG7.
Ces noms sont des repères, sans valeur secrète ni diagnostic de variable absente.
`checkedAt` reste un résultat serveur, distinct d’une variable à renseigner.

En cas d’échec d’accès enregistré, le panneau affiche le motif sûr transmis par
l’API, une prochaine étape et la date du contrôle. Le code technique est réservé
au compartiment développeur. Une ancienne API, un code inconnu ou une date non
valide conservent un motif indisponible, sans restitution de texte fournisseur.
Une réponse HTTP 401 ne devient pas une expiration certaine. La migration 075
et les limites du contrat sont décrites dans la
[qualification des connexions](../operations/publication-automation.md#destination-connection-qualification).

Un enregistrement est suivi d’une relecture de supervision; la sélection et la
couronne restent ouvertes, puis le dialogue se ferme et restitue le focus au voyant.
Le message distingue un succès confirmé de réglages seulement observés après une
réponse perdue. Une erreur conserve le formulaire; un conflit conserve le brouillon
et sa précondition originale. Une écriture incertaine bloque la fermeture du panneau
jusqu’à réconciliation, sans relance automatique. Une fermeture avec brouillon exige
la confirmation existante. Un changement de session retire les données contextuelles.
Un échec de relecture de supervision retire ses observations sans transformer
l’enregistrement confirmé en preuve de santé fournisseur.

Les réglages simplement présents restent gris, sans preuve d’exécution.
La connexion affiche séparément son mode simulation, son état et la
date du dernier contrôle dans le panneau. Les observations anciennes restent
explicitement signalées. La consultation et la sélection ne déclenchent aucun test.

### Dépannage guidé et repères opérationnels

L’inspecteur présente séparément configuration du compte, contrôle fournisseur,
activation dans les réglages et exécution du processus. Les dates viennent du
relevé Funding ou du dernier contrôle, selon le repère; une date absente, invalide
ou future ne devient pas une vérification datée. Un mode simulation reste explicite.
L’activité du processus est lue séparément des réglages et de la connexion :
sans mesure disponible, elle reste inconnue. Les résultats de publication conservent leurs statuts natifs; une
date planifiée est étiquetée séparément d’un résultat enregistré.

La **Prochaine action utile** décrit le constat, sa conséquence et l’intervention
autorisée. Une observation ancienne impose une relecture; une livraison incertaine
renvoie à son identifiant exact avant les corrections de compte, sans bouton de
relance. Blocages, configuration manquante, expiration, connexion, pause, réglage
global du moteur, simulation et couverture partielle restent distincts. Le moteur
Funding permet aussi de sélectionner une destination réellement retournée dans
le périmètre. Les autres constats restent dépliables, sans score global de santé.

Les intentions ouvrent les formulaires partagés ou les espaces propriétaires;
elles ne lancent aucun contrôle à la sélection. Un lecteur voit les observations
et un rappel explicite des droits; les commandes de mutation restent soumises aux
droits serveur existants. La légende lumineuse est textuelle et sépare cinq couleurs
de signalisation du cyan décoratif. Les animations se limitent
au déploiement et aux transitions de sélection; le mouvement réduit est respecté.

Des lentilles lumineuses à cerclage métallique sont intégrées aux turbines,
aux plaques d’état, aux cartes de la couronne et aux repères opérationnels.
Chaque carte possède aussi une réglette lumineuse statique. Une configuration
manquante ou une erreur signalée utilise le rouge; une vérification à examiner
utilise l’ambre; pause, arrêt et désactivation utilisent le rouge. Le vert exige
une vérification datée dans le périmètre explicitement nommé (compte ou signal du
relais), sans qualifier le fonctionnement global de la turbine. Le bleu électrique
indigo signale une vérification de connexion réellement en cours, pendant sa requête
et sa relecture; il ne représente pas une publication. Les états inconnus ou non
vérifiés restent gris; un simple réglage présent ne devient pas vert. Les turbines
dont l’exécution reste non mesurée conservent donc un voyant neutre. Sur la carte
**Raccordement**, le cyan fixe indique uniquement **Activé dans les réglages**,
selon un relevé Funding récent et disponible; il ne confirme pas le fonctionnement
distant. Un relevé ancien ou indisponible garde un voyant gris. Les voyants sont
décoratifs et masqués aux
lecteurs d’écran : les textes voisins restent la source accessible de l’état.
Aucun clignotement, tracé de signal ou effet d’exécution n’est simulé.

Le composant graphique partagé des turbines utilise un SVG en couches : socle
biseauté, corps arrière à ailettes et conduits, couronnes métalliques concentriques,
segments lumineux, chambre sombre, douze pales courbes et noyau vitré fixe. Chaque
instance possède ses propres identifiants de dégradés et de géométrie, alloués par
application sans accès navigateur au rendu initial. Les dimensions et contrôles
existants sont conservés, y compris dans la miniature.

La mécanique distingue son éclairage architectural discret (or pour G7, cyan pour
les autres identifiants) de l’énergie observée. Arrêt et état inconnu restent gris
atténué; attention utilise l’ambre et erreur le rouge. Les signaux vérifiés éclairent
l’énergie en cyan; une exécution observée ajoute un diagnostic vert. Cette palette
locale ne modifie pas celle des cartes et voyants voisins. L’entrée dans l’état
d’exécution observée répartit les transitions lumineuses de la couronne au socle
sur moins d’une seconde; elle ne commande aucun service et ne crée aucun état de
démarrage. Seul le groupe des pales tourne; le noyau et les couronnes restent fixes.
La sélection conserve son bref retour visuel existant, distinct du fonctionnement
continu. Le mouvement réduit supprime rotations, respiration du noyau et pulsation
du diagnostic d’erreur.

### Couronne Preflight et inventaire des capacités

La fiche **Relais et attente** est une station de surveillance en lecture seule :
radar SVG mécanique, signal daté, seuil de 45 secondes et relevé Funding distinct.
Le radar reprend les états du modèle de supervision existant : vert pour récent,
ambre pour ancien, gris pour inconnu ou désactivé. Il ne mesure ni santé distante
ni exécution. Aucun balayage ou polling graphique n’est ajouté. Une onde finie
apparaît uniquement lorsqu’un nouvel horodatage valide remplace l’observation
affichée; ouverture, relecture inchangée et dates invalides/futures ne l’animent
pas. Le mouvement réduit supprime cette onde.

Deux chambres présentent les compteurs globaux du connecteur : tiret accompagné
du libellé Inconnu pour une valeur absente, zéro explicite, cyan pour les travaux
présents et ambre pour la quarantaine positive. Leurs compartiments ne mesurent
aucune capacité ou occupation et ne s’animent pas comme des missions exécutées.
Le périmètre global reste explicite même avec un dossier sélectionné. Les limites
du diagnostic restent visibles et complétées par des détails repliables. L’accès
au contrôle ouvre Raccordement dans la même modale, sans mutation; les liens
vers les propositions et la relecture gardent leur comportement existant.

Dans le diagnostic Raccordement, le bouton d’accès au contrôle allume le réacteur
en ambre pendant 1,2 seconde avant d’afficher le contrôle dans la même modale. Elle
reste ouverte pour la confirmation, le résultat et les erreurs. Le contrôle est
conservé après fermeture pour préserver les reçus incertains; le contrôle de la
page est relu à la fermeture. Après la première ouverture, son accès dans l’inspecteur
rouvre ce même contrôle modal, pour éviter une seconde commande depuis un autre
contrôle en cas de reçu incertain. La fermeture est bloquée pendant une requête. Ce retour de clic reste
visible même si les prérequis bloquent ensuite la commande ou si celle-ci échoue.
Il ne change ni le statut configuré ni son voyant; un texte annonce que l’activation
n’est pas confirmée. Le mouvement réduit conserve l’éclairage fixe. Fermer le
panneau annule son temporisateur et n’ouvre aucun contrôle ultérieurement.

Un contrôle **Services Preflight** distinct des fiches de diagnostic permet
au propriétaire de confirmer le démarrage d’une cible d’exploitation fixe.
Il nécessite un agent facultatif, configuré séparément en local ou en production;
voir le [runbook de démarrage](../operations/preflight-runtime.md).
Il affiche l’état observé des conteneurs et le reçu de commande, sans déduire
la disponibilité du raccordement ou une autorisation éditoriale.
Le panneau de mise en service regroupe environnement/cible, santé observée,
dernière observation localisée, portée et commandes dans un châssis CSS/SVG.
La date ISO exacte reste dans les attributs `datetime` et `title` ; le fuseau
affiché est celui du navigateur. La santé verte ne concerne que les services
renvoyés par l’API. Les reçus d’opération conservent leur état distinct. Les icônes
ne s’animent que pendant une requête ou un démarrage observé, avec mouvement réduit
respecté. Les droits, confirmations et conditions de démarrage restent inchangés.
La turbine utilise cette même observation datée pour son voyant d’exécution et
sa rotation : uniquement la cible `preflight` saine, relue toutes les quinze
secondes et valable quarante-cinq secondes. Une erreur efface ce signal; la
réduction des animations conserve le voyant et le texte sans rotation.

La turbine Preflight ouvre **Raccordement**, **Atelier Funding** et **Relais et
attente** dans le même panneau modal accessible que les destinations. Les fiches
lisent uniquement le snapshot de la salle. Leur ouverture ne consulte pas le service
Preflight distant, ne lance pas de recette et ne crée aucune mission. Le paramètre
de navigation `engine=preflight` conserve cette sélection au rechargement; il n’est
pas envoyé à l’API. Les liens rejoignent les vues natives du
[workspace Preflight](preflight-workspace.md), sans nouvelle commande.

Dans **Raccordement**, **Activer ou suspendre le connecteur** conserve le diagnostic
ouvert et affiche le contrôle **Connecteur Preflight** dans la même modale. Le défilement
et le focus ciblent la commande disponible ou, si le raccordement est bloqué,
le bouton d’actualisation à côté des prérequis. Ce raccourci reste consultable
sans droit de modification et n’ouvre aucune confirmation ni mutation.
L’activation et la suspension conservent leurs droits et confirmations propres.

Après une erreur de commande, un bilan local conserve l’action tentée, sa date,
sa référence de corrélation, le motif connu, le dernier état relu et la prochaine
étape autorisée. Un refus certain est distinct d’une réponse incertaine. Une
relecture simple ne supprime pas ce bilan; un reçu serveur correspondant le marque
réconcilié sans renvoyer la commande. Le bilan est remplacé à la tentative suivante
et effacé au changement de session. Il ne constitue ni une preuve de santé distante
ni un historique persistant des commandes.
Le bilan donne aussi une marche à suivre par cause : vérifications des accès
OAuth et du service, audit/base, configuration serveur, relais Funding, conflit
d’état, autorisation ou requête invalide. Chaque cas précise quoi vérifier, vers
quel responsable ou contrôle se diriger, et ce qui doit être établi avant une
nouvelle tentative. Le bouton d’actualisation intégré reste une lecture seule.
Une réponse incertaine impose d’abord la recherche du reçu; un incident réconcilié
ne propose pas de réparer ou de rejouer une commande déjà confirmée. Les causes
non diagnostiquées restent explicites et orientent vers une investigation serveur.

Le contrôle affiche un voyant et un statut annoncés aux technologies d’assistance :
gris pour un état désactivé ou inconnu, ambre pour la confirmation, une demande en
cours ou un résultat à réconcilier, cyan pour une activation confirmée par le
serveur. La réception du clic ne suffit pas à allumer le voyant cyan. Une suspension
confirmée le remet au gris. Ce retour décrit l’activation configurée, pas le
fonctionnement du service distant; les erreurs conservent leur message explicite.

Les effets sonores d’interface sont facultatifs et désactivés par défaut. Après
activation explicite du son, une décision confirmée joue une courte montée en
régime ou décélération synthétisée localement avec Web Audio, sans fichier ni appel
externe. Aucun son de réussite n’est joué sur un simple clic, un refus ou un résultat
incertain. Une réconciliation ne rejoue pas un effet déjà produit. Le son peut être
coupé immédiatement; quitter la turbine, masquer l’onglet, changer de session ou
quitter la page ferme son contexte audio. Son indisponible : commandes inchangées.
Ces effets ne sont pas une mesure sonore du service distant.

La fiche **Raccordement** seule utilise la présentation industrielle du panneau :
en-tête métallique, noyau de connexion segmenté, commande dorée dominante et
observations compactes. L’anneau reste éteint en gris pour un connecteur désactivé,
cyan fixe pour une activation configurée et gris sans mouvement pour une observation
ancienne ou non vérifiée. Seule l’actualisation du relevé Funding reçoit une
impulsion ambre, supprimée en mouvement réduit. Aucun voyant ne transforme ce
réglage en preuve de fonctionnement opérationnel. Prérequis, OAuth et service
distant restent explicitement non vérifiés dans ce relevé; aucune télémétrie
simulée n’est ajoutée. Les explications complètes restent dans les détails
techniques repliables. Atelier et Relais conservent leur présentation précédente.

| Point                                         | Source réelle                                                                                                                                   | Modification et limite                                                                                                                                                                                                              |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Raccordement                                  | `preflight.connectorEnabled`, état persistant en mode piloté ou défaut serveur `PREFLIGHT_ENABLED`                                              | Le raccourci rejoint le contrôle propriétaire selon le [connecteur](preflight-connector.md). Le diagnostic seul ne vérifie pas OAuth, la boîte distante ou la santé du service.                                                     |
| Atelier Funding                               | `preflight.localPreparationEnabled`, configuration effective du service; `preparationTransport` précise `connector`, `standalone` ou `disabled` | Le mode connecteur affiche aussi son état configuré, avec date de relevé. Une API ancienne sans ce champ conserve la présentation minimale. Le [parcours propriétaire](publication-workshop.md) conserve examen et adoption privée. |
| Relais et attente                             | `lastWorkerSeenAt`, `pending`, `quarantined` du statut natif du connecteur                                                                      | Diagnostic seulement. Signal récent à 45 secondes au plus; absence ou date inexploitable reste inconnue. Les compteurs sont globaux au tenant, même depuis un dossier.                                                              |
| Fournisseur, modèle, paramètres et limites IA | Non exposés par `EngineRoomSnapshot`                                                                                                            | Aucun champ inventé; configuration et secrets restent dans leurs propriétaires serveur.                                                                                                                                             |

Les fiches indiquent explicitement l’absence de formulaire d’écriture et la
prochaine étape auprès de la personne responsable de la configuration. Le
connecteur et l’Atelier ont des options serveur distinctes; leur combinaison
utilise un seul relais contrôlé. La disponibilité d’un service ne les active pas.
Le panneau Atelier donne une prochaine étape propre à l’examen des propositions;
il ne renvoie plus systématiquement vers une activation serveur générique.
Actualiser une fiche relit les observations Funding en conservant la sélection.
Un échec retire les données privées et ferme la fiche, sans réutiliser un ancien
snapshot comme état actuel. Le focus revient au voyant lorsque celui-ci existe
encore; les protections natives du panneau restent applicables.

Les projections de présentation sont dans
[`engine-supervision.ts`](../../apps/funding-web/src/app/features/funding/components/engine-supervision/engine-supervision.ts).
Elles n’ajoutent aucun endpoint, droit, migration ou calcul de preuve.
Les tests ciblés sont [les projections](../../tests/engine-supervision.test.mjs)
et [les parcours navigateur](../../tests/playwright/admin-engine-room.spec.ts).

### Cycle de reconnaissance par commandite

Depuis **Prestations de services**, le détail d’une prestation ou un dossier
déjà ciblé ouvre la salle avec `sponsorshipId`. Le panneau **Cycle de reconnaissance
de la commandite** relie paiement, accord, examen, préparation, autorisation,
exécution, preuves et audit pour cette contribution exacte. Les actions restent
des liens vers leurs espaces propriétaires ; consulter ne prépare et ne publie rien.

`EngineRoomSnapshot.goldenPath`, optionnel pour les anciens clients/serveurs,
contient une observation `available`, `not_found`, `not_sponsorship` ou
`unavailable`. Sans dossier exact, il vaut `null`. Une sélection `deliveryId`,
y compris collective, présente les participants retournés par la lecture native ;
l’administrateur choisit le dossier à observer. Le retour conserve `decisionId`.
La présence d’un participant dans un lot ne prouve aucune livraison individuelle.

Le service `sponsorship-golden-path.service.ts` compose les lectures propriétaires
dans une transaction PostgreSQL `REPEATABLE READ READ ONLY` : bilan de
responsabilités, parcours du paiement, accord, prestations et publications.
Il n’effectue ni commande, ni appel fournisseur, ni mutation d’audit. La date
`observedAt` marque le début de la lecture, pas un contrôle fournisseur récent.
Cette transaction ne rend pas les autres observations de la salle atomiques.

Les preuves exposées et compteurs viennent du bilan qualifié, jamais du simple
rapprochement global `fulfilledWithEvidence`. Les dispenses restent distinctes.
La préparation affichée est celle de Funding et de ses reçus d’examen. Ce panneau
ne relit pas les missions ou propositions du service Preflight distant ; leur
consultation et leur adoption restent dans l’Atelier propriétaire.
Une exécution simulée ou incertaine ne devient pas une preuve. Les passages,
formats, cibles, versions et observations de durée restent ceux des propriétaires.
Les brouillons sans obligation exacte ne sont pas attribués à un passage.

La préparation et le workflow utilisent la première page native, limitée à
100 prestations ; une couverture manquante ou une page suivante donne `partial`.
Les obligations et compteurs du bilan restent complets. Une absence d’observation
de préparation n’est ni une absence d’engagement ni une réussite. Une erreur d’un
propriétaire rend le cycle indisponible, sans masquer les observations indépendantes
des moteurs. Le panneau est retiré pendant un rafraîchissement, un changement de
contexte/session ou un échec, comme les autres données privées de la salle.

Contrat : [sponsorship-golden-path.ts](../../packages/funding-core/src/sponsorship-golden-path.ts).
Tests : [projection et échecs](../../tests/sponsorship-golden-path.test.mjs),
[snapshot PostgreSQL](../../tests/integration/sponsorship-golden-path.integration.mjs),
[qualification des preuves](../../tests/integration/admin-responsibility-balance.integration.mjs)
et [navigation FR/EN](../../tests/playwright/admin-engine-room.spec.ts).

### Lecture de la salle

`GET /api/admin/engine-room` (alias `/admin/engine-room`) accepte uniquement
`sponsorshipId` et `deliveryId`, UUID uniques. Les deux filtres se combinent par
intersection. Les paramètres inconnus, répétés ou invalides sont refusés avant
les lectures. Après autorisation, une autre méthode retourne 405, même pour le propriétaire.
Le calendrier d’une commande entière reste fermé quand une livraison précise
est sélectionnée. Un filtre vide ou répété bloque la lecture dans l’interface.

L’authentification utilise `ensureAdminAccess`, y compris pour le rôle lecteur.
La salle conserve les frontières Funding : elle n’accède pas à la base Preflight.
Le connecteur utilise uniquement son tenant configuré côté serveur. Les réponses
sont privées et non mises en cache. Aucun diagnostic brut d’exception n’est exposé.

Le contrat public `EngineRoomSnapshot` dans `packages/funding-core/src/engine-room.ts`
décrit deux observations indépendantes. Une source en échec n’efface pas les
faits retournés par l’autre et ne devient pas un résultat vide réussi. Le champ
`observedAt` date le début de la lecture agrégée; les sources ne forment pas un
snapshot transactionnel commun. Connexion et signal de présence ont leurs dates
propres. Un échec de lecture du réglage du connecteur donne
`preflight.available = false` et `connection = unavailable`. Les autres
observations restent consultables. Le diagnostic accessible depuis la simulation
ouvre directement les contrôles Preflight dans la salle.

## Contexte, fraîcheur et parcours

### Présence et cycles du moteur Funding

Après la migration 076, le processus API signale sa présence toutes les 15 secondes,
indépendamment du cycle de publication existant (30 secondes). La lecture de la
salle n’écrit aucun signal et ne lance aucun cycle. Le relevé inclut les derniers
début de cycle, cycle terminé, passage désactivé/en attente et échec inattendu.
Un passage désactivé ne devient pas un cycle de traitement terminé. Une erreur
traitée nativement sur une livraison ne devient pas une interruption du processus.

Le tableau singleton `publication_worker_activity` agrège les processus Funding,
sans identifiant d’instance, hôte, secret ni historique croissant. Les dates sont
celles de PostgreSQL et ne reculent pas lors d’écritures concurrentes. Le dernier
échec reste visible après un cycle terminé ultérieur : cela ne prouve pas sa
résolution sur chaque instance. Le seul code exposé est `WORKER_CYCLE_FAILED`;
aucun message d’exception brut n’est enregistré dans cette mesure.

Le signal est récent pendant 45 secondes. Une date future/invalide, un signal
absent, une ancienne API ou une lecture indisponible ne prouvent pas un arrêt.
Le cyan confirme une présence datée, sans rendre la turbine globalement saine ni
animer une publication. Les réglages, l’accès fournisseur et les preuves de
publication conservent leurs sources et leurs contrôles distincts. L’indisponibilité
de la mesure n’autorise, ne rejoue et ne bloque aucune commande métier.
Ses transactions ont une attente de verrou limitée à une seconde et une limite
de requête de deux secondes, sans modifier les paramètres des transactions métier.

La mesure est globale même lorsqu’un dossier ou une destination est sélectionné;
elle peut rester disponible si la lecture des publications échoue, et inversement.

- Vue globale : destinations et publications retournées par le service natif.
- Dossier : publications du commanditaire et destinations des sources/préparations
  retournées pour ce dossier. Les lectures natives sont limitées et peuvent être
  partielles; un résultat vide ne prouve pas l’absence d’obligations.
- Publication collective : le bouton de Décisions transmet `deliveryId` lorsque
  plusieurs dossiers sont regroupés, sans choisir arbitrairement un commanditaire.
- Le paramètre de navigation `decisionId` sert au retour exact vers Décisions et
  n’est pas envoyé à l’API de supervision. Aucun retour libre vers une URL externe.

Les publications sont limitées à 200 par le service propriétaire. Le signal
`partial` indique cette limite ou une file de préparation paginée. Les observations
de plus de trois minutes sont signalées comme anciennes. Le relais est récent
si son signal date de 45 secondes au plus; un signal absent ou invalide reste
inconnu. Cela ne prouve pas la santé du service distant ni celle du modèle IA.

Ouvrir et actualiser ne lance aucun test de compte, mission ou publication.
Les liens renvoient aux écrans propriétaires pour consulter ou intervenir avec
leurs droits et confirmations. Le panneau d’état ajouté dans Décisions est
remplacé par la salle pour éviter deux diagnostics concurrents.

Les réponses tardives sont invalidées après changement de périmètre, de session,
de rôle ou destruction de page. Un rafraîchissement en échec retire les anciennes
données privées. La page réutilise le cadre et les thèmes admin; les parcours sont
traduits en français et anglais, avec commandes natives accessibles au clavier.

## Flux et référence de charge humaine — chantier 3

La réponse privée ajoute `flowMeasurement`, facultatif pour compatibilité avec
les anciennes API. Le service lit les engagements, dates, publications et preuves
dans une transaction `REPEATABLE READ READ ONLY`. Les lectures sont groupées;
aucun fournisseur, worker ou écriture d’audit n’est déclenché. Les droits restent
ceux de l’endpoint de la salle. Une source en échec rend les mesures inconnues,
sans effacer les autres observations de la salle.

Définition `sponsorship-obligation-flow/v1` : photographie actuelle des obligations
des accords actifs avec offre qualifiée. Le périmètre est global, un dossier,
une livraison, ou l’intersection des deux. Une livraison collective sélectionne
uniquement ses passages exacts, sans inclure les autres prestations des participants.
Les dossiers sans accord qualifié sont exclus et dénombrés. Aucune somme monétaire.

| Mesure             | Définition et limites                                                                                                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entrées            | Obligations uniques créées dans les sept jours glissants `[t0,t1)`, UTC; création technique, pas date du paiement ni d’une étape de traitement                                                                                           |
| Sorties qualifiées | Obligations avec preuve actuellement qualifiée par le service propriétaire et `delivered_at` dans `[t0,t1)`; simulations, déclarations sans preuve et dispenses exclues                                                                  |
| Population         | Partition actuelle en ouvertes, qualifiées et dispensées; les sorties ne se rajoutent pas à cette population                                                                                                                             |
| Âge                | Depuis `sponsorship_obligations.created_at`, sur les seules ouvertes; médiane (moyenne des valeurs centrales si effectif pair), P95 au rang supérieur le plus proche, maximum et effectif; dates inconnues/futures exclues et dénombrées |
| Cycle              | Création → preuve des seules sorties de la fenêtre avec dates cohérentes; médiane/P95 et effectif, jamais durée d’une session humaine                                                                                                    |
| Échéances          | Ouvertes avec échéance dépassée ou sans échéance; l’heure d’évaluation n’est pas un début d’incident                                                                                                                                     |
| Cohortes           | Canal, cible, format, mode actuellement observé et présence d’échéance; mode inconnu ou multiple explicite, aucun score global                                                                                                           |

Les qualificatifs proviennent de `qualifiedSponsorshipEvidenceIds`, y compris les
exigences de durée. Cette photographie peut être révisée après correction des
preuves ou de l’accord; elle ne reconstruit pas un historique immuable des flux.
Les modes des cohortes décrivent l’état observé actuel, pas le mode au moment de
création. Le nombre de sorties distinctes fournit un effectif sur sept jours,
sans taux d’autonomie. Sans échantillon, les durées restent `null`. La durée
d’attente d’une étape, les épisodes d’incident et la capacité humaine ne sont pas
déduits de l’âge ou de la navigation.

Le panneau propose une mesure humaine volontaire par activité : diagnostic,
revue/autorisation, préparation ou résolution d’incident. Elle exige une case
d’accord et un démarrage explicite, utilise une horloge monotone, se met en pause
à la perte de visibilité/focus et reprend uniquement sur demande. Elle ne garde
ni identité, ni visite, ni contenu de dossier et ne transmet rien. Changer de
périmètre/session, quitter la page ou retirer son accord efface les échantillons.
L’actualisation des observations conserve la mesure locale. Les secondes sont
arrondies à l’entier inférieur par activité. Il s’agit de temps déclaré, pas de
preuve d’attention continue. `humanActiveSeconds` et `autonomyRate` restent
inconnus côté API : les sessions existantes ne deviennent pas un indicateur de
travail. Aucune comparaison avant/après ni promesse de gain sans référence réelle.

Les tests dédiés sont `tests/admin-flow-measurement.test.mjs`,
`tests/integration/admin-flow-measurement.integration.mjs` et
`tests/playwright/admin-flow-measurement.spec.ts`. La recette de bilan de
responsabilité vérifie aussi qu’une vraie preuve Web qualifiée alimente les sorties.

Qualification locale du chantier 3 le 25 novembre 2026 sous Node 22.23.5 :
8 205 tests Node réussis et huit exclusions conditionnelles au passage isolé,
avec quatre fichiers en parallèle; 20 tests ciblés réussis après précision de la
médiane sur effectif pair. Le premier passage concurrent du lint avait deux
délais de démarrage d’API; le passage isolé conserve les mêmes délais et passe.
Neuf tests PostgreSQL jetables et 25 parcours navigateur FR/EN réussis, avec
mobile/ordinateur, accessibilité, accord volontaire, pause et effacement.
Build Angular de production (27 routes prérendues), types UI et contrôles
documentaires réussis. Lint global sans erreur avec l’avertissement préexistant
de `scripts/smoke-public.mjs`; lint des fichiers TypeScript modifiés sans erreur.
Ces recettes ne constituent ni une référence de charge de production ni une
qualification à 10 000 contributions par jour.

## Recette et valeur à mesurer

Le chantier 5 fournit les [profils de charge administratifs contrôlés](../development/publication-performance.md#admin-controlled-load)
sur 100, 1 000 et 10 000 dossiers synthétiques, avec latences, débit des lectures,
pool SQL, réservations et limites explicites. La file reste coûteuse à 10 000;
ces mesures locales ne qualifient ni le VPS ni un débit de contributions/jour.

Le chantier 4 ajoute au portefeuille natif un
[aperçu des préparations manquantes](admin-automatic-runs.md#missing-private-preparations),
avec préremplissage commun au générateur existant et lot limité aux dossiers
sélectionnés. Les brouillons présents, y compris les retouches humaines, restent
conservés. Les sources et décisions sont revérifiées par leurs propriétaires;
aucune approbation ni diffusion n’est ajoutée. Les minutes et corrections évitées
restent à mesurer sur une référence comparable, sans gain inventé.

Le chantier 2 ajoute la priorisation par exception dans un composant partagé
avec l’Assistant. La salle lit `getAdminWorkQueue` avec son périmètre exact et
son aperçu; elle ne crée pas une seconde file de décisions. Les motifs et la
responsabilité humain/plateforme proviennent du workflow natif, relu en lot avec
les preuves qualifiées. Un résultat incertain reste urgent; une attente normale
d’exécution autorisée reste informative. Les règles et limites des compteurs sont
décrites dans le [contrat de file](../admin-assistant-overview.md#extension-compatible-du-contrat-de-file).
Une lecture indisponible affiche une observation inconnue. La consultation ne
déclenche aucun envoi, reprise ou changement d’autorisation.

Les tests `tests/operational-priority.test.mjs` couvrent responsabilités, motifs,
échéances, preuves insuffisantes et corrélation collective conservatrice. La
recette `tests/integration/operational-priority.integration.mjs` compare Assistant
et Salle sur PostgreSQL jetable et vérifie l’absence de tentative d’envoi et de
mutation d’audit. Les parcours navigateur correspondants utilisent des fixtures
FR/EN et vérifient liens exacts, mobile et accessibilité automatisée.

Qualification locale du chantier 2 le 25 novembre 2026 sous Node 22.23.5 :
8 196 tests Node réussis (huit exclusions conditionnelles), puis 17 tests ciblés
réussis après ajout des cas de source indisponible; quatre tests PostgreSQL
ciblés et 31 parcours navigateur réussis. Build Angular de production : 27 routes
prérendues; types UI, format et contrôles documentaires réussis. Le lint conserve
uniquement l’avertissement préexistant de `scripts/smoke-public.mjs`. La recette
navigateur a détecté puis confirmé la correction du contraste des liens du
nouveau panneau en thème sombre. Aucune livraison fournisseur réelle n’est qualifiée.

Qualification locale du cycle de reconnaissance le 25 novembre 2026, sous
Node 22.23.5 : build TypeScript et build Angular de production avec 27 routes
prérendues, types UI, 8 181 tests Node réussis et huit exclusions conditionnelles
de la suite, neuf tests PostgreSQL ciblés réussis et 19 parcours navigateur
réussis lors du passage isolé final. Les parcours incluent FR/EN, mobile/ordinateur,
clavier, accessibilité automatisée, preuves distinctes des simulations et
dispenses, sources partielles/absentes et retour au dossier exact.
Le lint global n’a aucune erreur et conserve un avertissement préexistant dans
`scripts/smoke-public.mjs`. Un passage navigateur concurrent de la suite Node
avait dépassé le délai dans deux cas anglais ; le passage isolé final conserve
les mêmes délais et passe sans omission. Les tests PostgreSQL utilisent une base
jetable, les tests navigateur des API interceptées ; aucune opération de
production, migration applicative nouvelle ou connexion fournisseur réelle.

Les tests `tests/admin-engine-room.test.mjs` vérifient projection, périmètre,
droits, absence de mutation HTTP, échecs partiels et interprétation des observations.
Les tests `tests/playwright/admin-engine-room.spec.ts` utilisent des API simulées
sur le Web compilé : FR/EN, mobile/ordinateur, accessibilité, contexte, échec et
réponse tardive. L’entrée depuis Décisions est couverte par
`tests/playwright/admin-decision-focus.spec.ts`.

La recette `tests/playwright/admin-engine-room-acceptance.spec.ts` est reliée au
registre admin et sélectionnée par le lanceur Docker isolé. Elle compare les
observations et réglages API avant/après consultation; sa découverte ne prouve
pas son exécution.

Cette recette ne qualifie ni les fournisseurs réels ni une connexion de production.
La référence humaine du temps de diagnostic reste à mesurer. Utiliser les mêmes
cas avant/après : compte non vérifié, compte expiré, destination en pause, moteur
désactivé, livraison en échec et attente d’approbation. Relever temps jusqu’au bon
diagnostic, nombre d’écrans visités et erreurs de compréhension; ne pas inventer de
pourcentage de gain.

Les commandes unifiées, la supervision des missions distantes et l’élargissement
aux courriels ne sont pas livrés ici. Leur ordre et leurs critères restent dans
l’[analyse des travaux](../development/salle-des-moteurs-intelligents.md).

Le chantier 6 ajoute une [assurance opérationnelle isolée](../operations/admin-identity-and-alerts.md#isolated-operational-assurance) :
cycles bornés sur PostgreSQL jetable, épisodes synthétiques et reprise des ports
natifs après perte de réponse. Le workflow périodique reste optionnel ; cette
recette locale ne mesure pas la disponibilité de la production et n'ajoute pas
de commande à la Salle.

Le chantier 7 ajoute une première [préparation privée sous politique explicite](admin-automatic-runs.md#bounded-private-preparation)
dans l'API : un dossier sélectionné, un budget de brouillons, une expiration,
les droits de la session et les reçus natifs. Les arrêts et incertitudes restent
dans le portefeuille. Les autorisations d'envoi restent des décisions séparées ;
l'Assistant et la Salle conservent leurs contrôles actuels.

Références propriétaires : [publications](../operations/admin-pilotage.md),
[connecteur Preflight](preflight-connector.md),
[règles de validation](../development/validation.md).

## Criticité économique et voyants

La télémétrie des prestations est intégrée au châssis au-dessus des turbines.
Entrées et sorties qualifiées portent sur la période ; les engagements ouverts
restent une photographie actuelle. Le compteur ouvert n’est pas une jauge de
saturation. Les conduits sont décoratifs et statiques. Les cohortes, sources et
mesures volontaires restent accessibles dans la barre méthodologique.
Les compteurs de capacités et destinations sont intégrés à l’en-tête, sans nouvelle
action. Le rappel de consultation, les avertissements de fraîcheur et de couverture
partielle figurent dans la barre de contexte. Le fronton Happy Paths/Golden Paths
est fixé au châssis sous le logo et au-dessus des turbines : il exprime la mission,
sans mesure fictive de capacité ou d’autonomie. Les anciens panneaux inférieurs
d’inventaire et de mission ne sont plus rendus.

« Prochaine action utile » est une console fixe centrée en bas de la fenêtre,
réductible au clavier. Elle présente le modèle de supervision existant, sans
recalcul de recommandation ni nouvelle mutation. Les repères restent dans
l’inspecteur ; la console est extérieure au layout et sous les dialogues natifs.
Son contenu défile si nécessaire, et un espace en bas du cockpit préserve l’accès
aux dernières commandes. Le contexte et les actions suivent la sélection.
L’identité (miniature du composant turbine partagé, nom et état) et les commandes
Vue d’ensemble/Diagnostic sont regroupées dans la console. Ces commandes utilisent
le même état de vue que l’inspecteur, sans duplication dans le panneau latéral.
La console réduite conserve l’identité, le voyant et le résumé de recommandation.
Son enveloppe biseautée est un SVG décoratif indépendant du contenu : aucun
découpage global ne masque les commandes ou le focus. La turbine partagée occupe
un logement mécanique ; la commande principale est encastrée et les autres points
restent dans un compartiment inférieur déployable et défilant. Les accents locaux
reprennent le ton du diagnostic existant, sans changer les voyants ni déduire une
bonne santé à partir de l’absence d’intervention. Seul l’appui du bouton produit
une courte transition, désactivée en mouvement réduit.

La file « Interventions et traitements en cours » est placée sous les statistiques,
dans une section repliable fermée par défaut. Une fois ouverte, ses cartes défilent
horizontalement au toucher, au clavier ou avec les commandes précédent/suivant.
Les liens et les observations restent ceux de la file propriétaire.

Funding est une capacité économique essentielle selon la règle métier du cockpit.
Le relevé publications/Preflight ne mesure pas sa santé économique globale : le
repère du socle reste ambre « Validation indispensable », même si un compte est
vérifié. Il ne constitue pas une mesure de panne ni de disponibilité globale.
Une capacité requise confirmée indisponible sans alternative validée représente
un écart métier rouge ; le contrat actuel ne permet pas cette qualification globale.
L’atelier présent est ambre, son producteur restant à vérifier ; son absence reste
inconnue pour le parcours global. Atelier et connecteur sont des chemins possibles,
pas deux dépendances obligatoires simultanées. Les observations techniques conservent
leur propre périmètre et leurs dates.
