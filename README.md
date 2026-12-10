# OmniGroove

Application web pour créer des playlists à partir de **Spotify** et **Deezer**, les partager par lien, retrouver les morceaux sur **TIDAL**, **Apple Music**, **YouTube Music** et **SoundCloud**, et les exporter (Spotify, TIDAL, Apple Music, liens, fichiers M3U/CSV/JSON).

Projet étudiant M2 Open Innovation.

## Fonctionnalités

- Connexion avec Spotify (OAuth 2.0, aucun mot de passe stocké)
- Recherche unifiée Spotify + Deezer, fusionnée par ISRC, avec filtres artiste, album, genre (Spotify) et année
- Création, modification, réordonnancement et suppression de playlists
- Partage par lien unique (régénérable) pour les playlists publiques
- Export vers Spotify, correspondance automatique des morceaux par ISRC
- Liens « Ouvrir sur Deezer » et fichiers téléchargeables (M3U, CSV, JSON)
- Statistiques : disponibilité par plateforme, taux de correspondance, playlists exportées
- RGPD : export des données, suppression du compte, purge des comptes inactifs, politique de confidentialité

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind · shadcn/Radix · NextAuth v5 · Prisma 7 + PostgreSQL · zod · Vitest · Vercel

## Installation locale

```bash
docker compose up -d                 # PostgreSQL local
cp .env.example .env                 # puis remplir les valeurs
npm ci
npx prisma migrate deploy
npx prisma generate
npm run dev                          # http://127.0.0.1:3000
```

Dans le [dashboard Spotify](https://developer.spotify.com/dashboard), ajoutez l'URI de redirection `http://127.0.0.1:3000/api/auth/callback/spotify` et, dans **User Management**, les comptes autorisés (mode développement).

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | `prisma generate`, migrations, build Next |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm test` | Tests Vitest (les tests d'intégration utilisent `DATABASE_URL` s'il est défini) |

La CI GitHub Actions (`.github/workflows/ci.yml`) lance lint, typecheck, tests avec Postgres et build sur chaque PR vers `develop`.

## Variables d'environnement

| Variable | Obligatoire | Rôle |
|---|---|---|
| `DATABASE_URL` | oui | Connexion PostgreSQL |
| `AUTH_SECRET` | oui | Chiffrement de la session NextAuth |
| `AUTH_SPOTIFY_ID`, `AUTH_SPOTIFY_SECRET` | oui | Application Spotify |
| `TOKEN_ENCRYPTION_KEY` | oui en prod | Chiffrement AES-256-GCM des tokens OAuth en base. Sans elle, les tokens ne sont pas stockés en base (seulement dans la session chiffrée). Ne jamais la changer une fois en production. |
| `CRON_SECRET` | oui en prod | Protège la route de purge RGPD appelée par Vercel Cron |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | recommandé | Limitation des requêtes partagée entre instances (sinon repli en mémoire par instance) |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | recommandé | Adresse de support affichée dans l'aide et les pages légales |
| `TIDAL_CLIENT_ID`, `TIDAL_CLIENT_SECRET` | optionnel | Active la correspondance TIDAL par ISRC et l'export (liaison du compte en OAuth PKCE, redirect `/api/connect/tidal/callback`) |
| `APPLE_MUSIC_TEAM_ID`, `APPLE_MUSIC_KEY_ID`, `APPLE_MUSIC_PRIVATE_KEY` | optionnel | Clé MusicKit (Apple Developer Program) : correspondance Apple Music par ISRC et export dans la bibliothèque. Sans elle, les liens Apple Music sont trouvés par recherche iTunes (approximative) |

## Plateformes

| Plateforme | Recherche | Correspondance | Export | Condition |
|---|---|---|---|---|
| Spotify | oui | ISRC | oui | connexion de l'utilisateur |
| Deezer | oui (API publique) | ISRC | liens + fichiers | aucune (OAuth Deezer fermé aux nouvelles apps) |
| TIDAL | non | ISRC | oui | `TIDAL_CLIENT_ID/SECRET` + compte lié |
| Apple Music | non | ISRC avec clé MusicKit, sinon titre + artiste + durée (iTunes Search) | oui avec clé MusicKit | Apple Developer Program, abonnement Apple Music de l'utilisateur |
| YouTube Music | non | lien de recherche | non | pas d'API YouTube Music ni d'ISRC ; quota YouTube Data API trop bas |
| SoundCloud | non | lien de recherche | non | API réservée aux abonnés Artist Pro, pas d'ISRC |

L'API publique Odesli/song.link a été fermée en 2026 ; l'app propose seulement un lien vers la page song.link du morceau.

## Architecture

```
app/
  api/
    playlists/…            CRUD playlists, morceaux, ordre, partage, téléchargement
    search/                Recherche unifiée Spotify + Deezer
    spotify/export/        Export vers Spotify (POST /me/playlists, /playlists/{id}/items)
    me/…                   Profil, préférences, export RGPD, suppression, comptes liés
    stats/                 Statistiques
    cron/purge-inactive/   Purge des comptes inactifs (Vercel Cron, vercel.json)
  dashboard/…              Espace connecté
  confidentialite, mentions-legales, aide
lib/
  authz.ts                 requireUser, requirePlaylistOwner
  providers/               Clients Spotify et Deezer
  search.ts                Fusion par ISRC, filtres, cache
  tracks.ts, matching.ts   Enregistrement des morceaux, correspondance ISRC
  crypto.ts                Chiffrement des tokens
  rate-limit.ts            Limitation des requêtes
  validation.ts            Schémas zod
middleware.ts              Protection du dashboard, anti-CSRF (Origin), rate limiting
```

## Sécurité

- Contrôle d'accès sur chaque route de playlist (`lib/authz.ts`)
- Validation zod de toutes les entrées, limites de taille
- Anti-CSRF : vérification de l'en-tête `Origin` sur les requêtes mutantes, cookies `SameSite=Lax`
- Limitation des requêtes : 60/min par utilisateur, 30/min en recherche, 10/min en export
- En-têtes : CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy
- Tokens OAuth chiffrés au repos, aucune donnée sensible dans les URL
- Dependabot et `npm audit` en CI

## Limites des API (à connaître pour la soutenance)

- **Spotify, mode développement** : 5 utilisateurs autorisés maximum, compte Premium requis pour le propriétaire de l'app, quota d'appels partagé (erreur 429 `QUOTA_EXCEEDED`, affichée clairement dans l'interface). L'accès étendu est réservé aux organisations établies.
- **Spotify, février 2026** : la recherche est limitée à 10 résultats ; les anciens endpoints `/users/{id}/playlists` et `/playlists/{id}/tracks` sont supprimés (l'app utilise `/me/playlists` et `/playlists/{id}/items`).
- **Deezer** : la création de nouvelles applications OAuth est fermée. OmniGroove utilise l'API publique (recherche et `track/isrc:`) ; l'export vers un compte Deezer est remplacé par des liens et des fichiers.

## Exploitation

- **Déploiement** : Vercel, build `npm run build` (applique les migrations Prisma).
- **Sauvegardes** : vérifier la rétention et la restauration à un instant donné du fournisseur Postgres lié au projet Vercel ; procédure de restauration à documenter dans le PRA de l'équipe.
- **Surveillance** : logs et erreurs d'exécution Vercel ; les erreurs Spotify/Deezer sont journalisées avec leur statut.

## Documentation utilisateur

Le manuel utilisateur est disponible dans l'application sur `/aide`.
