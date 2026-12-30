# Catalogue de composants — réemploi avant création
Noms ci-dessous sont **proposés**, pas des symboles vérifiés ni une injonction de renommer. L'audit répertorie les symboles existants à réutiliser. Ne créer une abstraction qu'après deux usages concrets; conserver API/sélecteurs historiques le temps de la migration.

| Composant / responsabilité | Visuels | Point d'ancrage / contrat |
|---|---|---|
| Shell admin, registre typé navigation, profil, footer | P01–P19 | admin-layout, admin-nav, guards, matcher publications, scopes; conserver liens actifs, returnUrl/returnTo, droits et focus. |
| Shell public, navigation, footer | P20–P24, aide publique | app.routes, app.routes.server; séparé du contexte admin; liens FR/EN, SEO. |
| PageHeader / DecorativeBanner | toutes | titre traduit et image décorative indépendante, faible hauteur pour tâches. |
| MetricCard / StatusBadge | P01/P03/P05/P08–P14/P21 | données observées, unité, source, fraîcheur et état inconnu; aucune logique métier dans le badge. |
| DataTable / FilterBar / DetailPanel | P04–P08/P10/P14 | admin-ui et primitives existantes; pagination, tri, chargement, vide, erreur, lien exact, focus. |
| MapNavigation / SiteNode / AccessibleList | P01/P09 | cockpit existant; liens typés, liste équivalente, zoom; pas de routage par pixels de l'image. |
| GateIndicator | P01/P06 | prérequis métier du domaine, ouvert/fermé/inconnu; visuel dérivé, pas de mutation. |
| EngineMotor / EngineStatus | P03 | `components/admin-ui/engine-motor.component.ts`; `AdminPublicationChain`, états/phase et sandbox; préserver planification et supervision. |
| DecisionConsole / DecisionDetail | P04 | AdminDecisionConsole, AdminSponsorshipPreparation, store campaigns route-scoped; décision exacte, refus, validation, reçus, pas de double source. |
| FinancialTree / EvidenceLink | P07/P06 | contrats financiers et preuve; champs sensibles privés; pas de nouvelle approbation. |
| EmailQueueDetail / AttemptTimeline | P08 | client file de courriels, retry existant, résultat observable, incertitude; signes d'échec cohérents. |
| EventTimeline / AuditDetail | P10/P12/P14 | diagnostics/audit, corrélation, avant/après seulement si données; privé. |
| IntegrationCard / ObservationList | P09/P11/P14 | setup/destination/cockpit diagnostics; source commune, états connus/inconnus, aucun secret. |
| SettingsForm / PendingChanges | P13 | setup, contrôles owner déjà présents, guard sortie brouillon et validation; pas de paramètres inventés. |
| IdentitySummary / AccountLinks | P15/P17 | session/IdP, self-service autorisé, liens réels, pas d'administration d'autres comptes. |
| ThemePicker / PreferenceControls | P16 | PilotAppearanceService; trois clés historiques, thèmes système, stockage, densité. |
| GuideIndex / ContextualGuide | P18/P02 | assistant/guide existant; contenu public séparé, liens par capability. |
| LegalDocumentComponent | P22/P23/P24 | texte officiel, version, date, sommaire ancré, print, documents associés; archives seulement si disponibles; aucun consentement implicite. |
| PublicMetricProjection | P21 | contrat public filtré, pas de jointures privées ni appel API admin; format CAD/locale, chiffres cohérents. |

## Architecture et responsabilités
- `core` : session, transport, erreurs, guards génériques, non dépendant des pages. Ce n'est pas une autorisation finale.
- `shared` : primitives DOM et utilitaires sans connaissance métier; ne pas déplacer les modèles propriétaires.
- `design-system` : tokens sémantiques, thème, états visuels, illustratifs, accessibilité. Dépendance vers primitives, aucune déduction de règle métier.
- `shell` : compose destinations déclarées, badges/compteurs sourcés et contextes autorisés, sans importer les stores privés de page.
- `features/<domaine>` : compositions lazy loadées; utiliser core/shared/design-system et contrats packages. Préserver providers route-scoped, notamment CampaignsStore. Une façade temporaire peut être conservée; pas de double source de vérité.
- API/DB/fournisseurs : maintenir l'autorisation côté serveur, version et reçus. Aucun appel privilégié depuis des composants de présentation.

## États de recette communs
Pour chaque composant de données, définir avant modification : initial, loading, succès, vide réel, partiel/stale, indisponible, erreur avec reprise, non autorisé (401/403), mutation en cours/confirmation si applicable, mode simulé. Les mutations ne doivent pas être optimistes pour un paiement, une autorisation ou un reçu. Rendre visible l'incertitude et proposer le mécanisme de réconciliation du domaine, pas une relance aveugle. L'UI affiche l'information autorisée et non un secret masqué côté client.
