# Correspondance des 24 maquettes et du code

Référence auditée : f18d82c0130b031968b4ec85ef7576e58fc8d008. Les routes admin ci-dessous sont relatives à /admin/fundraiser sauf exception explicite. Les composants sont des repères historiques, non des noms imposés; retrouver les lignes dans l’audit et revalider au HEAD. Le lot principal est indicatif; P01/P16 immersion et thèmes au lot 7, P05/P07 composition lot 3, P08 service existant à préserver.

## P01 — Vue d’ensemble
- [overview — maquette](../mockups/P01-overview.png) | Domaine : `intelligence` | Lot principal : 7
- Routes / appuis : `/` ; composant : `admin-dashboard-page`.
- Intention : Carte isométrique et liste équivalente; métriques et alertes sourcées.
- Limite / parité : Gate par dossier dérivée des prérequis; aucun effet de paiement ou publication; la chaîne est conceptuelle, autorisation avant diffusion.
- Recette : Données partielles, rechargement, clavier, zoom et mouvement réduit; même destination et compteur.

## P02 — Assistant
- [assistant — maquette](../mockups/P02-assistant.png) | Domaine : `intelligence` | Lot principal : 2
- Routes / appuis : `/assistant` ; composant : `admin-assistant-page`.
- Intention : Guide contextuel, résumé et préparation de brouillon.
- Limite / parité : Conversation et historique illustratifs; provider disabled/mock selon audit; aucune action automatique, aucun accès hors contexte.
- Recette : Outil non autorisé, modèle indisponible, purge identité, liens contextualisés.

## P03 — Turbines
- [turbines — maquette](../mockups/P03-turbines.png) | Domaine : `intelligence` | Lot principal : 4
- Routes / appuis : `/engine-room; /preflight; /publications/automation; /publications/programme; /publications/{drafts,batches,calendar}` ; composant : `admin-engine-room-page`.
- Intention : Preflight, calendrier IA, plans collectifs, simulation, supervision et reçus.
- Limite / parité : Ne pas transformer préparation/planification en autorisation; préserver sous-vues, matcher et incertitudes.
- Recette : Simulation isolée, refus, état non configuré/erreur, aucune double file.

## P04 — Console de décisions
- [decision-console — maquette](../mockups/P04-decision-console.png) | Domaine : `intelligence` | Lot principal : 4
- Routes / appuis : `/pilotage; /attention; /campaigns` ; composant : `admin-pilotage-page`.
- Intention : Décider, À traiter, Prestations; décision sur version exacte.
- Limite / parité : Conserver trois vues existantes, store campaigns et droits; pas de deuxième file ou autorisation.
- Recette : Retour filtré, sélection zéro/une/plusieurs, refus sortie, 401/403, reçu et réconciliation.

## P05 — Rapports
- [reports — maquette](../mockups/P05-reports.png) | Domaine : `intelligence` | Lot principal : 3
- Routes / appuis : `/transparency; cockpit` ; composant : `admin-transparency-page`.
- Intention : Indicateurs administratifs, dépenses, allocations, sources et fraîcheur.
- Limite / parité : Ne pas confondre P21 public et P05 privé; export seulement si contrat et rôle autorisés.
- Recette : Totaux cohérents, période/filtre, états absents et erreur, aucun acte réservé déplacé.

## P06 — Dossiers
- [dossier — maquette](../mockups/P06-dossier.png) | Domaine : `operations` | Lot principal : 3
- Routes / appuis : `/sponsors; /sponsors/quality` ; composant : `admin-sponsors-page`.
- Intention : Liste et fiche: identité, accord, médias, qualification, preuves, historique.
- Limite / parité : Qualité historique et adoption d’accords owner; remboursement via dossier; conserver filtres et onglets.
- Recette : Sélection et retour, pièces privées, version, consentements, refus, preuve.

## P07 — Factures & Prestations
- [invoices-services — maquette](../mockups/P07-invoices-services.png) | Domaine : `operations` | Lot principal : 3
- Routes / appuis : `/invoices; /contributions; /expenses; /campaigns (lien); /publications (historique)` ; composant : `admin-invoices-page`.
- Intention : Arbre facture → engagements → preuves; contributions, avoirs, dépenses et allocations.
- Limite / parité : Registre financier et lecture de prestations; aucune seconde approbation; backfill et CSV selon contrôles.
- Recette : Totaux, PDF, avoirs, exports selon rôle, rapprochement Stripe, liens exacts.

## P08 — Courriels
- [emails — maquette](../mockups/P08-emails.png) | Domaine : `communications` | Lot principal : 3
- Routes / appuis : `/email-queue` ; composant : `admin-email-queue-page`.
- Intention : File transactionnelle, filtres, diagnostic, retry autorisé.
- Limite / parité : Pas de campagnes marketing; relance uniquement éligible, historisée; icône échec rouge et pas verte.
- Recette : Échec/réussite réel, refus, détail, pagination, reprise après incertitude.

## P09 — Citadelle
- [citadel — maquette](../mockups/P09-citadel.png) | Domaine : `governance` | Lot principal : 5
- Routes / appuis : `/setup; cockpit/systems` ; composant : `admin-setup-page`.
- Intention : Hub de cinq destinations et carte/listes.
- Limite / parité : Accessible via en-tête de groupe, sans 14e lien; état sourcé; ne pas dupliquer métriques/permissions.
- Recette : Parité carte/liste, filtrage par rôle, états inconnus, accès directs.

## P10 — Audit
- [audit — maquette](../mockups/P10-audit.png) | Domaine : `governance` | Lot principal : 5
- Routes / appuis : `/audit` ; composant : `admin-audit-page`.
- Intention : Journal privé en lecture; filtres, pagination, corrélation.
- Limite / parité : Avant/après uniquement pour mutations avec preuve disponible; pas de prétention cryptographique.
- Recette : Détail, filtre, erreur, refus, masquage, corrélation et lien contextuel.

## P11 — Intégrations
- [integrations — maquette](../mockups/P11-integrations.png) | Domaine : `governance` | Lot principal : 5
- Routes / appuis : `/setup; /publications/destinations/:feedId` ; composant : `admin-destination-settings-page`.
- Intention : Stripe, SMTP, S3, OIDC et destinations; détails de l’état.
- Limite / parité : Quatre cartes illustratives non exhaustives, rendre OIDC accessible; pas de secrets ni faux 4/4.
- Recette : État non vérifié, distinction test/prod, droit owner pour mutation, source horodatée.

## P12 — Sécurité
- [security — maquette](../mockups/P12-security.png) | Domaine : `governance` | Lot principal : 5
- Routes / appuis : `/access; /setup; /admin/oidc-setup` ; composant : `admin-access-page`.
- Intention : Comptes, sessions, rôles, révocation, MFA si disponible.
- Limite / parité : Matrice illustrative jamais source d’autorité; garder gestion des comptes et route OIDC.
- Recette : Reader/operator/owner, refus 401/403, identité changée, révoquée, purge.

## P13 — Configurations
- [configurations — maquette](../mockups/P13-configurations.png) | Domaine : `governance` | Lot principal : 5
- Routes / appuis : `/setup` ; composant : `admin-setup-page`.
- Intention : Paramètres fonctionnels; sauvegarde/diagnostic selon droit; état de brouillon.
- Limite / parité : Champs dessinés illustratifs; retirer duplication de préférences P16; validation et confirmation réelles.
- Recette : Sauvegarde, annulation, refus sortie, réinitialisation, permissions; aucun secret.

## P14 — Santé du système
- [system-health — maquette](../mockups/P14-system-health.png) | Domaine : `governance` | Lot principal : 5
- Routes / appuis : `/setup; cockpit/systems` ; composant : `admin-dashboard-page`.
- Intention : Observations horodatées, alertes, métriques techniques, liens diagnostics.
- Limite / parité : Pas de métrique inventée ni absence d’incidence sans preuve; disponibilité ≠ accès.
- Recette : Partiel, dégradé, indisponible, inconnu, horodatage réel; pas de commande de déploiement.

## P15 — Mon profil
- [user-profile — maquette](../mockups/P15-user-profile.png) | Domaine : `account` | Lot principal : 6
- Routes / appuis : `Pas de route dédiée constatée` ; composant : `admin-access-page (appui)`.
- Intention : Identité authentifiée minimale et liens vers préférences/sécurité.
- Limite / parité : Portrait, courriel et rôle illustratifs; IdP seul pour mutation autorisée; aucun accès autres comptes.
- Recette : IdP indisponible, session révoquée, identité réellement issue du serveur.

## P16 — Mes préférences
- [preferences — maquette](../mockups/P16-preferences.png) | Domaine : `account` | Lot principal : 6
- Routes / appuis : `Shell / pilotage` ; composant : `admin-pilotage-page; pilot-appearance.service.ts`.
- Intention : Six aperçus, langue, densité, thème système, reduced motion.
- Limite / parité : Conserver night/mineral/graphite; pas de duplication des préférences P13; 3 nouveaux thèmes lot 7.
- Recette : Stockage/version, migration non destructive, FR/EN, focus, 200 %, synchronisation.

## P17 — Sécurité de mon compte
- [account-security — maquette](../mockups/P17-account-security.png) | Domaine : `account` | Lot principal : 6
- Routes / appuis : `/access (administratif, pas self-service)` ; composant : `admin-access-page (appui)`.
- Intention : Session personnelle; MFA et mot de passe via capacités IdP; déconnexion.
- Limite / parité : Pas de droits owner, pas de faux formulaire; icônes conseils neutres et statut non vérifié si inconnu.
- Recette : Liens IdP réellement soutenus, retour, déconnexion, session expirée.

## P18 — Aide & documentation
- [help-documentation — maquette](../mockups/P18-help-documentation.png) | Domaine : `support` | Lot principal : 6
- Routes / appuis : `/assistant; public /support` ; composant : `admin-assistant-page (appui)`.
- Intention : Guide contextuel et recherche documentaire; support.
- Limite / parité : Unique destination profil/footer; mode public sans contexte privé; aucun guide fictif.
- Recette : Navigation, recherche, aide contextuelle, aucune donnée privée hors connexion.

## P19 — À propos de l’application
- [about-app — maquette](../mockups/P19-about-app.png) | Domaine : `support` | Lot principal : 6
- Routes / appuis : `Pas de route dédiée constatée` ; composant : `admin-dashboard-page (appui)`.
- Intention : Mission et version vérifiable.
- Limite / parité : Cycle conceptuel; pas de faux numéro de version, ni données de build/infrastructure privée.
- Recette : Version sourcée, liens valides, aucun accès privilégié implicite.

## P20 — À propos d’OpenG7
- [about-openg7 — maquette](../mockups/P20-about-openg7.png) | Domaine : `institutional` | Lot principal : 6
- Routes / appuis : `public /fonds-des-batisseurs/a-propos; /ecosystem` ; composant : `app.routes.ts`.
- Intention : Mission institutionnelle et Fonds des bâtisseurs.
- Limite / parité : Shell public, aucun contexte privé; valider textes et URLs, pas de partenaire inventé.
- Recette : FR/EN, SSR, SEO, CTA existant, public sans session.

## P21 — Transparence financière
- [financial-transparency — maquette](../mockups/P21-financial-transparency.png) | Domaine : `institutional` | Lot principal : 6
- Routes / appuis : `public /fonds-des-batisseurs/transparence` ; composant : `app.routes.ts`.
- Intention : Projection publique filtrée et agrégats vérifiables.
- Limite / parité : Chiffres illustratifs et catégories/lignes incohérentes aux images; recomposer depuis source publique, devise CAD, allocations distinctes des dépenses.
- Recette : Sommes réconciliées, filtres publics, absence de champs privés, SSR FR/EN.

## P22 — Conditions d’utilisation
- [terms-of-use — maquette](../mockups/P22-terms-of-use.png) | Domaine : `institutional` | Lot principal : 6
- Routes / appuis : `public /politique-utilisation-remboursement` ; composant : `app.routes.ts`.
- Intention : Document versionné avec sommaire; modèle commun.
- Limite / parité : Aucune clause inventée; maintenir politique de remboursement et consentements existants.
- Recette : Texte/version approuvés, historique seulement si disponible, impression et ancres.

## P23 — Politique de confidentialité
- [privacy-policy — maquette](../mockups/P23-privacy-policy.png) | Domaine : `institutional` | Lot principal : 6
- Routes / appuis : `Pas de route dédiée constatée` ; composant : `app.routes.ts (appui)`.
- Intention : Document juridique et liens associés.
- Limite / parité : Valider pratiques réelles/texte; pas de promesse de conformité, de conservation inventée.
- Recette : Version validée, navigation sans session; impression/FR/EN et titres.

## P24 — Politique de commandite
- [sponsorship-policy — maquette](../mockups/P24-sponsorship-policy.png) | Domaine : `institutional` | Lot principal : 6
- Routes / appuis : `public /politique-utilisation-remboursement; offre et suivi` ; composant : `app.routes.ts (appui)`.
- Intention : Offre, engagements, prestations, publication, preuve et suivi.
- Limite / parité : Ne pas modifier accords historiques; seules conditions versionnées officielles; pas de seuil ou remboursement inventé.
- Recette : Document approuvé, version exacte, consentements historiques, lien offre.

