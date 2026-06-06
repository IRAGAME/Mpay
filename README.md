# Flashcard — Backend

Plateforme de cartes virtuelles Visa/Mastercard alimentées par Bitcoin Lightning.

MVP : pas de retrait. Premier dépôt = activation de la carte. Dépôts suivants = crédit du solde.

## Stack

- Node.js + Express
- PostgreSQL + Sequelize
- JWT (authentification)
- Blink API (paiements Lightning)
- LNbits API (sous-portefeuilles, optionnel)

## Installation

```bash
cp .env.example .env
# éditer .env avec vos clés API
npm install
npm run dev
```

## Variables d'environnement

| Variable | Description |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | PostgreSQL |
| `JWT_SECRET` | Secret pour signer les tokens JWT |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Compte admin automatique |
| `BLINK_API_KEY` | Clé API Blink (Galoy) |
| `BLINK_WALLET_ID` | ID du wallet Blink |
| `LNBITS_API_URL` | URL de l'instance LNbits |
| `LNBITS_API_KEY` | Clé admin LNbits |
| `COMMISSION_RATE` | Taux de commission (défaut: 0.02) |

## API

### Auth
- `POST /api/auth/register` — Créer un compte
- `POST /api/auth/login` — Connexion
- `GET /api/auth/me` — Profil (auth)

### Cartes
- `GET /api/cards/mine` — Ma carte
- `PATCH /api/cards/freeze` — Geler la carte
- `PATCH /api/cards/unfreeze` — Dégeler la carte

### Portefeuille
- `POST /api/wallet/deposit/invoice` — Créer une facture Lightning
- `POST /api/wallet/deposit/confirm` — Confirmer un dépôt (crée la carte si premier dépôt)
- `GET /api/wallet/balance` — Solde de la carte
- `GET /api/wallet/transactions` — Historique

### Admin (auth + rôle admin requis)
- `GET /api/admin/dashboard` — Statistiques
- `GET /api/admin/commissions` — Commissions perçues
- `GET /api/admin/users` — Liste des utilisateurs
- `GET /api/admin/users/:id` — Détail utilisateur

### Webhooks
- `POST /api/webhooks/blink` — Webhook Blink (confirmations)

## Structure

```
├── server.js          # Point d'entrée
├── config/            # DB, env
├── models/            # Sequelize models
├── middleware/        # Auth, admin
├── controllers/       # Logique métier
├── services/          # Blink, LNbits, Commission
├── routes/            # Définition des routes
└── utils/             # Logger, errors
```
