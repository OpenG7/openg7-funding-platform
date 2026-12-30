# Direction artistique — Fonds des Bâtisseurs

## Vision
OpenG7 Funding est une raffinerie économique intelligente, représentée comme un territoire à bâtir. L'aventure rend les étapes compréhensibles; elle ne doit pas masquer les tâches. Le vocabulaire métier reste stable pour le développement; les libellés UI restent simples et traduisibles. Les images de référence évoquent le Canada nordique (montagnes, forêts, eau, aurore, pierre, lumière dorée), une citadelle originale et des installations industrielles. Bannière officielle : [référence](../references/official-funds-banner.webp). La marque dans les maquettes n'est pas à tracer : réutiliser le logo officiel existant et respecter ses proportions.

### Familles de pages
- **Pilotage immersif P01/P09** : vue à vol d'oiseau, zoom, carte et liste équivalente; chaque lieu cible une route/capacité réelle. Les bâtiments et conduites ne sont qu'une métaphore de lecture.
- **Travail transactionnel P02–P08, P10–P14** : bandeau narratif compact, données au premier plan. Tables, filtres, détails, actions, confirmations standardisées; décor sous le niveau de priorité des tâches. Les turbines suggèrent une activité réellement mesurée.
- **Compte/support P15–P19** : bureaux privés, bibliothèque, lumière chaleureuse; lisibilité et calme.
- **Institutionnel P20–P24** : shell public autonome et plus éditorial, mise en page responsive SSR. Aucun avatar/admin, recherche privée, état système ou métrique privée. Les pages documentaires utilisent la même grille et des textes longs réellement scrollables.

## Composition et typographie
- Shell admin stable : sidebar, header (recherche/guide/profil/langue), main, footer; mobile avec navigation pliable, pas de contenu masqué derrière un décor. Colonnes gauche/détail adaptatives; le lecteur peut ouvrir le détail en panneau ou pleine page selon l'écran.
- Réutiliser typographie actuelle; si évolution nécessaire, une famille sans sérif nette et lisible, fontes système de repli. Pas de fonte médiévale dans formulaires ni tableaux.
- Tokens candidates d'espacement 4/8/12/16/24/32 px, coins 8–12 px, focus 2 px visible; tailles de base 14–16 px avec interligne ≥ 1.4; titres dimensionnés selon viewport. Ne pas imposer la résolution des captures; mesurer à 360, 768, 1024, 1440 et 1920 px, zoom 200 %.
- Couleurs : bleu nuit profond pour les surfaces, cyan comme repère d'accent et interaction, or pour sélection/CTA principal; réserver les couleurs de statut à la sémantique. Bordures lumineuses fines, pas de halo sur chaque contour en permanence. Pas de texte dans les bitmaps de fond.
- Un CTA principal par tâche, poids visuel distinct des actions secondaires, danger séparé avec confirmation existante. Ne pas utiliser les titres de lieux imaginaires comme seuls libellés d'action.
- Préserver footer complet du plan (six destinations) et menu profil à cinq destinations. Les pieds de page admin de certaines maquettes n'en montrent que quatre : ne pas reproduire cette omission.

## Thèmes (proposition à confirmer)
| Identifiant | Nom | Univers | Compatibilité |
|---|---|---|---|
| mineral | Clair | blanc minéral, bleu ardoise | conserver l'identifiant et les tokens existants au départ |
| night | Sombre | bleu nuit, cyan modéré | idem |
| graphite | Graphite | gris industriel, argent | idem |
| builders | Fonds des Bâtisseurs | bleu profond, aurores, or | nouveau, nom/ID à confirmer |
| samara | Princesse Samara | prune, lavande, rose et or | nouveau, visuels originaux, calme et dignité |
| kingdom | Le Royaume | forêt émeraude, bronze, crème | nouveau, fusion des deux concepts de royaume à confirmer |

Les thèmes modifient style et illustration, jamais règles, routes, permissions, signification des statuts ni ordre d'exécution. Choix du système, densité, FR/EN et mouvement réduit sont distincts de la palette. Ne pas remplacer les trois thèmes historiques par les valeurs de démonstration : mapper progressivement les tokens via `PilotAppearanceService`, CSS existant, fallback et stockage versionné; gérer SSR/hydratation et initial paint sans clignotement. Réutiliser les préférences locales et synchronisation inter-onglets, avec migration testée et réversible.

Le fichier THEME-TOKENS.proposed.json contient des couleurs **candidates**, différentes si nécessaire des couleurs apparentes des maquettes. CONTRAST-CHECK.csv mesure les paires foreground/surface et foreground/panel, plus onPrimary/primary, via luminance relative sRGB. Seuils proposés : 4,5:1 pour texte normal, 3:1 pour bordures/focus. Ces mesures ne vérifient ni images, opacité, gradients, survol, états disabled, focus adjacent ni rendu réel; vérifier au navigateur et avec audit a11y.

## Mouvement et aventure
- Porte : fermeture / ouverture selon le prérequis métier réel du dossier sélectionné; aucune animation ne change le droit, ne valide un dossier ni déclenche une publication. Si inconnu : neutralité, pas une porte ouverte.
- Turbine : moteur illustré inactif/quiescent, en préparation, en traitement, attendant une intervention, en erreur ou non configuré selon DTO réel. Arrêter au changement d'état, documenter le mapping, jamais une rotation = publication autorisée.
- Arborescence : facture et prestations liées par identifiants stables; expansion/fermeture, preuve, fil d'Ariane, filtre et alternative en liste. Ne pas déduire une prestation d'un montant ou de la présence d'un média.
- Carte : boutons zoom, déplacement au clavier si nécessaire, liens utilisables sans pointer; sur mobile afficher la liste par défaut si besoin. L'état actif n'est pas exprimé uniquement par couleur.
- Animations brèves et facultatives (proposition 150–250 ms pour transitions UI), pas d'éclairs, pas de vibration, pas de boucles imposées. Respect `prefers-reduced-motion` et préférence manuelle; possibilité d'arrêter. Aucun son automatique. Ne pas déplacer le focus ni interrompre la saisie.

## Assets et intégration
Les PNG de ce kit sont **références de conception**. Ne pas transformer une page entière en image ni intégrer un portrait fictif, du texte ou des chiffres depuis ces captures. Distinguer fonds illustrés seuls, icônes, logo officiel, primitives et contenu DOM. Si des illustrations de production sont nécessaires, créer des actifs originaux et sans texte (réutilisables par thème, variantes recadrées et légères WebP/AVIF), documenter droits, formats, dimensions, alt et décor aria-hidden; proposer budgets avec baseline. Chargement progressif, tailles réservées, fallback couleur si indisponible, pas de dépendance nouvelle sans nécessité. Les assets publics ne révèlent pas de contexte privé.

## Statuts, erreurs et accessibilité
Chaque badge associe libellé traduit + icône + couleur. Différencier succès factuel, en attente, action requise, erreur, refus, dégradé, indisponible, non configuré, inconnu/non vérifié et simulé; ne pas afficher zéro faute de données. Conserver les reçus et l'heure de la mesure; distinguer sandbox et prod. Utiliser sémantique HTML et aria adaptée, ordre de tabulation naturel, focus restauré après panneau/dialogue, annonces de statut non intrusives, texte alternatif et clavier. Préserver contrôle clavier/manette si déjà supporté; vérifier sans image, sans JS pour routes SSR, à contraste élevé, zoom et mouvement réduit.
