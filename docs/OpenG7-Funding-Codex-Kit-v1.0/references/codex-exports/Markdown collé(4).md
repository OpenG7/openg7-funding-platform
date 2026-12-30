**# Architecture cible ajustée**



**\*\*Recommandation\*\*** fondée sur les sections 3 et 4 de l’audit et sur la cible du prompt fourni. Les états ci-dessous qualifient la destination complète au SHA \`f18d82c0130b\`. « absent » indique une destination autonome introuvable dans les [routes analysées]\(CURRENT-ARCHITECTURE.md). Un fichier d’appui désigne alors une source potentielle ou la table vérifiée. « simulé » qualifie le fournisseur conversationnel. Le reste de l’Assistant comporte des fonctions implémentées.



**## Composition proposée**



\| Espace                  | Destinations     | Accès                                              |

\| ----------------------- | ---------------- | -------------------------------------------------- |

\| Intelligence            | P01 à P05        | Cinq liens, dont une seule Console avec trois vues |

\| Registres et opérations | P06, P07, P08    | Deux domaines, trois liens                         |

\| Sécurité et gouvernance | P10 à P14        | Cinq liens, P09 depuis l’en-tête                   |

\| Profil                  | P15 à P19        | Cinq liens et une action de déconnexion            |

\| Pied de page            | P20 à P24 et P18 | P18 partagée, sans duplication                     |



Les sept modules logiques comptent 5 + 2 + 1 + 6 + 3 + 2 + 5 destinations. Préserver les accès secondaires et le public hors compte. Une composition peut réutiliser une page et des liens sans nouvelle route ou API. Valider d’abord l’évolution de la [décision actuelle]\(../../decisions/2026-12-27-admin-pilotage.md#navigation-cible).



\| Couche logique  | Ancrage et destination                                                                                 | Frontière                                                                             |

\| --------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |

\| \`core\`          | \`W/services/funding-admin-session.ts\`, \`R/app.config.ts\`, transport et erreurs                         | Les vérifications définitives demeurent côté API. Éviter les imports de pages.        |

\| \`shared\`        | Utilitaires neutres, locales de \`packages/funding-i18n/src/index.ts\` et primitives éprouvées           | Garder les contrats métier dans les packages propriétaires.                           |

\| \`design-system\` | \`V/styles/admin-appearance.css\`, \`V/styles/tailwind.css\`, \`W/components/admin-ui/\`                     | États visuels accessibles, aucune déduction de permission.                            |

\| \`shell\`         | \`W/components/admin-layout/admin-layout.component.ts\`, \`W/components/admin-nav/admin-nav.component.ts\` | Navigation typée, compteur sourcé, guide, retours et focus sans dupliquer les stores. |



**\*\*Propriété unique.\*\*** P06 porte le dossier, la qualification et la preuve. P07 porte la lecture financière et les allocations. P03 prépare et supervise, P04 accueille la décision. La mutation reste dans le service de domaine, y compris pour une commande issue du pilotage. Les routes historiques peuvent montrer plusieurs responsabilités. Le composant publications reste rattaché à P03 pour le travail actif, son URL de base propose une lecture dans P07. Le retrait de fonctions reste bloqué jusqu’à parité. P05, P09 et P14 doivent ouvrir les sources selon les droits de la personne.



**## intelligence**



**### P01 · Vue d’ensemble**



**\*\*existant\*\*** · \`REFACTOR\` · lot 7. Projeter les métriques et les alertes du cockpit.



\`W/pages/admin-dashboard-page/admin-dashboard-page.component.ts:31\`. Liens à conserver ou à étudier vers \`P05\`, \`P14\`.



Origine et fraîcheur des compteurs. Lecture selon session.



**\*\*Parité à démontrer\*\*** Comparer carte et liste hors ligne, données partielles et focus.



**### P02 · Assistant**



**\*\*simulé\*\*** · \`KEEP\` · lot 2. Conserver outils bornés et préparation de brouillons.



\`W/pages/admin-assistant-page/admin-assistant-page.component.ts:61\`. Liens à conserver ou à étudier vers \`P18\`.



Contexte privé, outils autorisés et mode explicite. Lecture, préparation selon rôle.



**\*\*Parité à démontrer\*\*** Refuser outil inconnu et mutation depuis une réponse simulée.



**### P03 · Turbines**



**\*\*partiel\*\*** · \`MERGE\` · lot 4. Réunir les accès à la production éditoriale.



\`W/pages/admin-engine-room-page/admin-engine-room-page.component.ts:86\`, \`W/pages/admin-preflight-page/admin-preflight-page.component.ts:47\`, \`W/pages/admin-publications-page/admin-publications-page.component.ts:374\`. Liens à conserver ou à étudier vers \`P04\`, \`P07\`, \`P11\`.



Proposition, réservation, autorisation et envoi distincts. Lecture filtrée, opérateur ou propriétaire selon action.



**\*\*Parité à démontrer\*\*** Replanifier après changement de source, sans envoi ni autorisation implicite.



**### P04 · Console de décisions**



**\*\*existant\*\*** · \`KEEP\` · lot 1. Maintenir Décider, À traiter et Prestations.



\`W/pages/admin-pilotage-page/admin-pilotage-page.component.ts:110\`, \`W/pages/admin-attention-page/admin-attention-page.component.ts:7\`, \`W/pages/admin-campaigns-page/admin-campaigns-page.component.ts:60\`. Liens à conserver ou à étudier vers \`P06\`, \`P07\`.



Cible exacte, version, confirmation et reçu par acteur. Lecture, opérateur pour décisions, projets réservés au propriétaire.



**\*\*Parité à démontrer\*\*** Revenir par lien filtré et recharger après interruption sans rejouer.



**### P05 · Rapports**



**\*\*partiel\*\*** · \`CREATE\` · lot 3. Composer transparence interne et indicateurs.



\`W/pages/admin-transparency-page/admin-transparency-page.component.ts:27\`, \`W/pages/admin-dashboard-page/admin-dashboard-page.component.ts:31\`. Liens à conserver ou à étudier vers \`P07\`.



Conserver sources et devises, mutations au registre. Lecture privée, export selon contrat.



**\*\*Parité à démontrer\*\*** Rapprocher par période et devise sans fuite vers le public.



**## operations**



**### P06 · Dossiers**



**\*\*partiel\*\*** · \`MERGE\` · lot 3. Rassembler fiche, accord, médias, suivi et preuve.



\`W/pages/admin-sponsors-page/admin-sponsors-page.component.ts:1428\`, \`W/pages/admin-sponsors-quality-page/admin-sponsors-quality-page.component.ts:17\`. Liens à conserver ou à étudier vers \`P04\`, \`P07\`.



Aucun changement rétroactif, aucune visibilité par paiement seul. Droits par action, historique et remboursement réservés au propriétaire.



**\*\*Parité à démontrer\*\*** Rejouer accès ciblé, adoption et dispense avec plusieurs occurrences.



**### P07 · Factures & Prestations**



**\*\*partiel\*\*** · \`MERGE\` · lot 3. Lire pièces, contributions, charges, allocations et preuves.



\`W/pages/admin-invoices-page/admin-invoices-page.component.ts:40\`, \`W/pages/admin-contributions-page/admin-contributions-page.component.ts:44\`, \`W/pages/admin-expenses-page/admin-expenses-page.component.ts:42\`, \`W/pages/admin-publications-page/admin-publications-page.component.ts:374\`. Liens à conserver ou à étudier vers \`P04\`, \`P05\`, \`P06\`.



Montants mineurs par devise, écritures compensatoires et documents immuables. Lecture privée, export et dépenses réservés au propriétaire.



**\*\*Parité à démontrer\*\*** Comparer PDF et CSV avant et après regroupement, relier une prestation exacte.



**## communications**



**### P08 · Courriels**



**\*\*existant\*\*** · \`KEEP\` · lot 1. Conserver file, filtres, reçus et réconciliation.



\`W/pages/admin-email-queue-page/admin-email-queue-page.component.ts:265\`. Liens à conserver ou à étudier vers \`P13\`.



Déduplication, aucune relance aveugle. Lecture, opérateur pour reprise, test réservé au propriétaire.



**\*\*Parité à démontrer\*\*** Couper après acceptation externe, vérifier absence de second envoi.



**## governance**



**### P09 · Citadelle**



**\*\*absent\*\*** · \`CREATE\` · lot 5. Composer un accès aux cinq vues de gouvernance.



\`W/pages/admin-setup-page/admin-setup-page.component.ts:383\`, \`W/pages/admin-dashboard-page/admin-dashboard-page.component.ts:31\`. Liens à conserver ou à étudier vers \`P10\`, \`P11\`, \`P12\`, \`P13\`, \`P14\`.



Indicateurs sourcés et inconnus explicites. Filtrer par capacité serveur.



**\*\*Parité à démontrer\*\*** Simuler absence de droits sur une seule source.



**### P10 · Audit**



**\*\*existant\*\*** · \`KEEP\` · lot 1. Préserver recherche et inspection des actions.



\`W/pages/admin-audit-page/admin-audit-page.component.ts:183\`. Liens à conserver ou à étudier vers \`P06\`.



Acteur, cible, instant, résultat et corrélation sans secrets. Lecture privée.



**\*\*Parité à démontrer\*\*** Conserver pagination et filtre en revenant du dossier.



**### P11 · Intégrations**



**\*\*partiel\*\*** · \`EXTRACT\` · lot 5. Séparer destinations et connecteurs.



\`W/pages/admin-destination-settings-page/admin-destination-settings-page.component.ts:15\`, \`W/pages/admin-setup-page/admin-setup-page.component.ts:383\`. Liens à conserver ou à étudier vers \`P03\`.



Aucune information secrète dans les diagnostics. Selon endpoint, configuration privilégiée.



**\*\*Parité à démontrer\*\*** Changer de feed avec édition locale et connecteur indisponible.



**### P12 · Sécurité**



**\*\*partiel\*\*** · \`REFACTOR\` · lot 5. Gérer comptes, rôles et révocations.



\`W/pages/admin-access-page/admin-access-page.component.ts:28\`, \`W/pages/admin-identity-setup-page/admin-identity-setup-page.component.ts:9\`. Liens à conserver ou à étudier vers \`P17\`.



Origine, MFA et dernier propriétaire selon mode. Accès nominatif géré par propriétaire.



**\*\*Parité à démontrer\*\*** Révoquer une session active et vérifier la purge multi-vues.



**### P13 · Configurations**



**\*\*partiel\*\*** · \`EXTRACT\` · lot 5. Distinguer réglages communs et sauvegardes.



\`W/pages/admin-setup-page/admin-setup-page.component.ts:383\`. Liens à conserver ou à étudier vers \`P11\`, \`P14\`.



Lecture sans déclencher de commande. Opérations privilégiées.



**\*\*Parité à démontrer\*\*** Vérifier qu’une navigation ne déclenche aucune sauvegarde.



**### P14 · Santé du système**



**\*\*partiel\*\*** · \`EXTRACT\` · lot 5. Projeter mesures et diagnostics horodatés.



\`W/pages/admin-dashboard-page/admin-dashboard-page.component.ts:31\`, \`W/pages/admin-setup-page/admin-setup-page.component.ts:383\`. Liens à conserver ou à étudier vers \`P09\`.



Données absentes distinctes de zéro. Selon projection, setup restreint.



**\*\*Parité à démontrer\*\*** Perdre une source et distinguer inconnu, dégradé et interdit.



**## account**



**### P15 · Mon profil**



**\*\*absent\*\*** · \`CREATE\` · lot 6. Afficher l’identité minimale.



\`W/services/funding-admin-session.ts:70\`. Liens à conserver ou à étudier vers \`P12\`.



Limiter au compte courant. Session propre.



**\*\*Parité à démontrer\*\*** Changer de compte sans reliquat d’identité.



**### P16 · Mes préférences**



**\*\*partiel\*\*** · \`CREATE\` · lot 6. Composer langue, densité et palette.



\`W/services/pilot-appearance.service.ts:19\`, \`W/services/funding-i18n.service.ts:45\`. Liens à conserver ou à étudier vers \`shell\`.



Persistance compatible et défaut système. Préférence locale.



**\*\*Parité à démontrer\*\*** Synchroniser deux onglets et simuler stockage refusé.



**### P17 · Sécurité de mon compte**



**\*\*absent\*\*** · \`CREATE\` · lot 6. Déléguer les opérations personnelles vérifiées à l’IdP.



\`W/pages/admin-access-page/admin-access-page.component.ts:28\`. Liens à conserver ou à étudier vers \`P12\`.



Aucun privilège de gestion des autres comptes. Capacité IdP à vérifier.



**\*\*Parité à démontrer\*\*** Masquer les actions indisponibles et vérifier le retour IdP.



**## support**



**### P18 · Aide & documentation**



**\*\*partiel\*\*** · \`CREATE\` · lot 6. Relier guide et support depuis profil et pied de page.



\`W/pages/support-page/support-page.component.ts:29\`, \`W/services/admin-guidance.service.ts:37\`. Liens à conserver ou à étudier vers \`shell\`, \`P02\`.



Une destination, contexte privé isolé. Support public, guide sous session.



**\*\*Parité à démontrer\*\*** Ouvrir sans session un lien partagé sans contexte privé.



**### P19 · À propos de l’application**



**\*\*absent\*\*** · \`CREATE\` · lot 6. Exposer version et rôle de Funding.



\`R/app.routes.ts:12\`. Liens à conserver ou à étudier vers \`shell\`.



Ne pas révéler les paramètres de l’hôte. Périmètre à valider.



**\*\*Parité à démontrer\*\*** Vérifier version absente et absence de diagnostic privé.



**## institutional**



**### P20 · À propos d’OpenG7**



**\*\*partiel\*\*** · \`REVIEW\` · lot 6. Relier mission du Fonds et écosystème.



\`W/pages/funding-about-page/funding-about-page.component.ts:24\`, \`W/pages/ecosystem-page/ecosystem-page.component.ts:46\`. Liens à conserver ou à étudier vers \`public\`.



Sens distinct des pages et liens FR et EN. Public.



**\*\*Parité à démontrer\*\*** Vérifier liens dans les deux langues sans JavaScript.



**### P21 · Transparence financière**



**\*\*existant\*\*** · \`KEEP\` · lot 3. Préserver la projection publique.



\`W/pages/funding-transparency-page/funding-transparency-page.component.ts:28\`. Liens à conserver ou à étudier vers \`P05\`.



Agrégats filtrés, source et frais estimés identifiables. Public filtré.



**\*\*Parité à démontrer\*\*** Comparer modes de lecture et absence de notes internes.



**### P22 · Conditions d’utilisation**



**\*\*partiel\*\*** · \`REVIEW\` · lot 6. Conserver la politique combinée et son historique.



\`W/pages/usage-refund-policy-page/usage-refund-policy-page.component.ts:29\`. Liens à conserver ou à étudier vers \`P24\`.



Aucun remplacement de consentement. Public, validation éditoriale.



**\*\*Parité à démontrer\*\*** Retrouver la version liée à une acceptation antérieure.



**### P23 · Politique de confidentialité**



**\*\*absent\*\*** · \`CREATE\` · lot 6. Prévoir une référence approuvée.



\`R/app.routes.ts:12\`. Liens à conserver ou à étudier vers \`public\`.



Aucun engagement juridique déduit du code. Validation humaine avant diffusion.



**\*\*Parité à démontrer\*\*** Vérifier version, langue et liens depuis chaque entrée.



**### P24 · Politique de commandite**



**\*\*partiel\*\*** · \`REVIEW\` · lot 6. Relier offre, charte et conditions historiques.



\`W/pages/usage-refund-policy-page/usage-refund-policy-page.component.ts:29\`, \`W/services/sponsorship-charter.service.ts:14\`, \`W/services/sponsorship-offer-controller.ts:20\`. Liens à conserver ou à étudier vers \`P06\`.



Offre et droits acquis restent versionnés. Informations publiques, suivi privé.



**\*\*Parité à démontrer\*\*** Comparer une ancienne offre et une nouvelle dans les deux langues.
