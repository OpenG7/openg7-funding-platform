# OpenG7 Funding Platform - Résumé du Rôle

## Mission principale

**OpenG7 Funding Platform** est le moteur financier de l'écosystème OpenG7, conçu pour collecter des <co>contributions volontaires</co: 11:[0]> et des <co>commandites d'entreprise</co: 11:[0]> afin de financer le développement d'<co>infrastructures numériques publiques et résilientes.</co: 11:[0]> C'est un système de financement <co>transparent, configurable et réutilisable</co: 0:[0]> qui opère comme la "<co>raffinerie économique</co: 11:[0]>" transformant les ressources mobilisées en capacités de production et de coopération.

## Fonctionnalités clés

- **Paiement et contributions**: <co>Intégration Stripe Checkout</co: 0:[0],2:[0],3:[0]> pour les <co>contributions personnelles (minimum 5 CAD)</co: 11:[0]> et les <co>commandites d'entreprise (paliers 5/10/15 CAD</co: 11:[0]>+)
- **Transparence publique**: <co>Tableau de bord en temps réel</co: 6:[0]> montrant les <co>montants encaissés</co: 6:[0]>, les <co>frais</co: 6:[0]>, les <co>fonds nets disponibles</co: 6:[0]> et les <co>allocations vers les projets</co: 6:[0]>
- **Workflow administratif**: <co>Revue manuelle des commandites avant publication publique</co: 0:[0],2:[0],3:[0]>, avec <co>contrôles d'autorisation</co: 0:[0],2:[0],3:[0]> et <co>piste d'audit</co: 0:[0],2:[0],3:[0]>
- **Publication contrôlée**: <co>Les logos et médias restent privés jusqu'à approbation explicite</co: 0:[0],2:[0],3:[0]>; <co>aucune publication automatique</co: 0:[0],2:[0],3:[0]>
- **Multilingue**: <co>Interface disponible en français et anglais</co: 6:[0]> avec <co>contenu adapté</co: 6:[0]>

## Architecture technique

- **Frontend** : <co>Angular 21 standalone/SSR</co: 0:[0],2:[0],3:[0]> avec <co>Tailwind CSS</co: 0:[0],2:[0],3:[0]>, offrant une expérience <co>SSR optimisée</co: 0:[0],2:[0],3:[0]> pour les moteurs de recherche
- **Backend** : <co>API Node.js/Express</co: 0:[0],2:[0],3:[0]> avec <co>PostgreSQL 16</co: 0:[0],2:[0],3:[0]> pour la <co>persistance des données financières</co: 0:[0],2:[0],3:[0]>
- **Paiement** : <co>Stripe Checkout</co: 0:[0],2:[0],3:[0]> avec <co>webhook de confirmation</co: 0:[0],2:[0],3:[0]> et <co>reconciliation en base de données</co: 0:[0],2:[0],3:[0]>
- **Packages** : <co>Monorepo Yarn 4</co: 0:[0],2:[0],3:[0]> avec des <co>packages partagés</co: 0:[0],2:[0],3:[0]> pour les <co>règles métier</co: 0:[0],2:[0],3:[0]> (`funding-core`), les <co>modèles</co: 0:[0],2:[0],3:[0]> (`funding-models`) et l'<co>I18n</co: 0:[0],2:[0],3:[0]> (`funding-i18n`)

## Rôle dans l'écosystème OpenG7

Funding alimente directement les <co>13+ plateformes de l'écosystème OpenG7</co: 6:[0]> : <co>réseaux sociaux citoyens</co: 6:[0]>, <co>moteurs de migration</co: 6:[0]>, <co>cybersécurité</co: 6:[0]>, <co>registres gouvernementaux</co: 6:[0]>, <co>outils de collaboration</co: 6:[0]> et le <co>platforme elle-même.</co: 6:[0]> C'est le mécanisme qui permet la <co>soutenabilité financière</co: 6:[0]> de l'<co>infrastructure numérique publique ouverte</co: 6:[0]> qu'OpenG7 cherche à construire.

## Principes fondamentaux

- **Transparence par défaut** : <co>Tous les totaux agrégés sont publics</co: 6:[0]>; les <co>données individuelles restent privées sauf consentement explicite</co: 6:[0]>
- **Contrôles administratifs stricts** : <co>Chaque action sensible (publication, remboursement, suppression)</co: 0:[0],2:[0],3:[0]> exige <co>autorisation explicite</co: 0:[0],2:[0],3:[0]> et <co>est audité</co: 0:[0],2:[0],3:[0]>
- **Idempotence et reprise** : <co>Les opérations répétables sont conçues pour être réexécutables sans effets secondaires</co: 0:[0],2:[0],3:[0]>
- **Séparation des préoccupations** : <co>Paiement ≠ consentement ≠ revue ≠ publication</co: 0:[0],2:[0],3:[0]> - chaque étape est distincte

## Conclusion

OpenG7 Funding Platform n'est pas une plateforme de financement générique, mais un moteur financier spécialisé qui incarne la philosophie OpenG7 : financer collectivement des services numériques publics tout en maintenant la transparence, le contrôle et la traçabilité nécessaires pour gagner la confiance des contributeurs et des parties prenantes. C'est le fondement économique qui permet à l'écosystème OpenG7 de se développer de manière durable et responsable.