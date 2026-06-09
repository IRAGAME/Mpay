# Mpay

Mpay est une application web full-stack qui permet aux utilisateurs de créer des cartes de paiement virtuelles Visa et Mastercard alimentées via le réseau Bitcoin Lightning. Les utilisateurs déposent des satoshis via une facture Lightning, reçoivent une carte virtuelle avec un PAN, un CVV et une date d'expiration, et peuvent utiliser cette carte pour des achats en ligne partout où Visa et Mastercard sont acceptés. La plateforme est conçue pour les personnes sans accès aux services bancaires traditionnels, en particulier en Afrique francophone.

> **Version actuelle : MVP (Minimum Viable Product).** Les fonctionnalités liées à LNbits (portefeuille Lightning dédié par utilisateur) seront implémentées dans la version suivante.

---

## Architecture

```
mpay/
├── backend/              # Serveur API Node.js + Express
│   ├── config/           # Configuration de l'environnement et de la base de données
│   ├── controllers/      # Gestionnaires de routes (auth, wallet, cards, admin, webhooks)
│   ├── middleware/        # Authentification JWT et vérification du rôle admin
│   ├── models/           # Modèles Sequelize (User, Card, Transaction)
│   ├── routes/           # Définitions des routes Express
│   ├── services/         # Client GraphQL Blink.sv et client API LNbits
│   ├── utils/            # Classes d'erreurs personnalisées et logger
│   ├── server.js         # Point d'entrée de l'application
│   ├── docker-compose.yml  # Conteneurs PostgreSQL 16 + LNbits
│   └── package.json
└── frontend/             # HTML, CSS et JavaScript statiques
    ├── css/              # 9 feuilles de styles (une par page + thème)
    ├── js/               # 10 modules JavaScript (un par page + client API)
    ├── img/              # Logos Visa et Mastercard
    └── *.html            # 8 pages (accueil, auth, tableau de bord, carte, recharge, historique, paramètres, admin)
```

---

## Stack Technique

| Couche         | Technologie                                                |
|----------------|------------------------------------------------------------|
| Backend        | Node.js, Express 4, Sequelize 6 ORM                        |
| Base de données| PostgreSQL 16                                              |
| Lightning      | API GraphQL Blink.sv (factures)                            |
| Frontend       | HTML5, CSS3, JavaScript natifs (aucun framework)           |
| Authentification| bcryptjs, JSON Web Tokens                                  |
| Icônes         | Tabler Icons                                               |
| Graphiques     | Chart.js 4                                                 |
| QR             | qrcode.js                                                  |
| Infrastructure | Docker Compose (PostgreSQL + LNbits)                       |

---

## Fonctionnalités

### Pour les Utilisateurs

- **Dépôts Lightning** -- Déposez des satoshis via n'importe quel portefeuille Lightning (Blink, Phoenix, Muun, Zeus, etc.) en utilisant une facture Lightning standard avec QR code.
- **Cartes Virtuelles** -- Générez des cartes virtuelles Visa ou Mastercard avec un PAN valide (conforme à l'algorithme de Luhn), un CVV et une date d'expiration.
- **Gestion de Carte** -- Visualisez, bloquez/débloquez, copiez le numéro de carte, et affichez/masquez le CVV.
- **Historique des Transactions** -- Parcourez, recherchez, filtrez et exportez l'historique des transactions au format CSV.
- **Tableau de Bord** -- Consultez le solde, les transactions récentes, l'aperçu de la carte et le graphique d'activité mensuel.
- **Thème Clair/Sombre** -- Basculez entre les thèmes sombre et clair, persisté dans localStorage.

### Pour les Administrateurs

- **Tableau de Bord Admin** -- Statistiques agrégées sur les utilisateurs, cartes, dépôts, volume et revenus de commission.
- **Gestion des Utilisateurs** -- Consultez les détails des utilisateurs, gérez les rôles (promouvoir/rétrograder), bloquez/débloquez les cartes.
- **Suivi des Commissions** -- Commission de 1 % sur chaque dépôt, enregistrée comme transaction séparée.

### Automatisé

- **Expiration Automatique** -- Les factures en attente expirent après 15 minutes et sont automatiquement marquées comme échouées.
- **Webhook** -- Blink.sv peut envoyer des notifications de statut de paiement pour une confirmation instantanée.
- **Création de Portefeuille LNbits** -- Chaque utilisateur reçoit un sous-portefeuille LNbits lors de l'inscription (à venir dans la prochaine version).

---

## Schéma de la Base de Données

### User
| Colonne          | Type    | Notes                                   |
|------------------|---------|-----------------------------------------|
| id               | INTEGER | Clé primaire                            |
| email            | STRING  | Unique, insensible à la casse           |
| password         | STRING  | Haché avec bcrypt (12 rounds)           |
| name             | STRING  | Nom complet                             |
| role             | STRING  | `user` ou `admin`                       |
| lnbitsWalletId   | STRING  | ID du sous-portefeuille LNbits          |
| lnbitsAdminKey   | STRING  | Clé admin LNbits (exclue du JSON)       |
| lnbitsInvoiceKey | STRING  | Clé facture LNbits (exclue du JSON)     |

### Card
| Colonne     | Type    | Notes                                     |
|-------------|---------|-------------------------------------------|
| id          | INTEGER | Clé primaire                              |
| userId      | INTEGER | Clé étrangère vers User                   |
| type        | STRING  | `visa` ou `mastercard`                    |
| status      | STRING  | `active`, `frozen`, ou `closed`           |
| balance     | FLOAT   | En satoshis                               |
| cardNumber  | STRING  | PAN de 16 chiffres avec chiffre de Luhn   |
| cvv         | STRING  | CVV à 3 chiffres                          |
| expiryDate  | STRING  | Format MM/AA, 3 ans après la création     |

### Transaction
| Colonne          | Type    | Notes                                  |
|------------------|---------|----------------------------------------|
| id               | INTEGER | Clé primaire                           |
| userId           | INTEGER | Clé étrangère vers User                |
| cardId           | INTEGER | Clé étrangère vers Card (nullable)     |
| type             | STRING  | `deposit` ou `commission`              |
| amount           | FLOAT   | En satoshis                            |
| status           | STRING  | `pending`, `completed`, ou `failed`    |
| reference        | TEXT    | Facture Bolt11                         |
| blinkPaymentHash | STRING  | Hash de paiement Blink                 |
| metadata         | JSONB   | Données supplémentaires                |
| commissionAmount | FLOAT   | Commission de 1 % sur le dépôt         |
| expiresAt        | DATE    | Expiration de la facture (15 minutes)  |

---

## Endpoints API

### Authentification (`/api/auth`)
| Méthode | Chemin     | Auth  | Description                        |
|---------|------------|-------|------------------------------------|
| POST    | `/register`| Non   | Inscrire un utilisateur, retourne JWT |
| POST    | `/login`   | Non   | Connecter un utilisateur, retourne JWT |
| GET     | `/me`      | Bearer| Obtenir le profil de l'utilisateur |
| PUT     | `/profile` | Bearer| Mettre à jour le nom, email ou mot de passe |

### Portefeuille (`/api/wallet`)
| Méthode | Chemin              | Auth  | Description                                |
|---------|---------------------|-------|--------------------------------------------|
| POST    | `/deposit/invoice`  | Bearer| Créer une facture Lightning, retourne le QR code |
| POST    | `/deposit/confirm`  | Bearer| Vérifier le paiement, créditer le solde    |
| POST    | `/deposit/activate` | Bearer| Activer la carte après le premier dépôt    |
| GET     | `/balance`          | Bearer| Obtenir le solde de la carte               |
| GET     | `/transactions`     | Bearer| Lister les transactions (paginer, filtrer) |

### Cartes (`/api/cards`)
| Méthode | Chemin     | Auth  | Description                 |
|---------|------------|-------|-----------------------------|
| GET     | `/mine`    | Bearer| Lister les cartes actives   |
| PATCH   | `/freeze`  | Bearer| Bloquer une carte           |
| PATCH   | `/unfreeze`| Bearer| Débloquer une carte         |

### Administration (`/api/admin`) -- nécessite le rôle `admin`
| Méthode | Chemin                      | Auth  | Description                      |
|---------|-----------------------------|-------|----------------------------------|
| GET     | `/dashboard`                | Admin | Statistiques agrégées            |
| GET     | `/users`                    | Admin | Lister tous les utilisateurs     |
| GET     | `/users/:id`                | Admin | Détail d'un utilisateur          |
| PATCH   | `/users/:id/role`           | Admin | Modifier le rôle d'un utilisateur|
| PATCH   | `/cards/:userId/freeze`     | Admin | Bloquer les cartes d'un utilisateur |
| PATCH   | `/cards/:userId/unfreeze`   | Admin | Débloquer les cartes d'un utilisateur |

### Webhooks (`/api/webhooks`)
| Méthode | Chemin   | Auth | Description                          |
|---------|----------|------|--------------------------------------|
| POST    | `/blink` | Non  | Recevoir le callback de paiement Blink|

---

## Installation

### Prérequis

- Node.js 16+
- Docker et Docker Compose
- Un compte Blink.sv (pour les clés API Lightning)
- Une connexion internet (pour les ressources CDN)

### Installation

```bash
# Cloner le dépôt
git clone <url-du-depot>
cd mpay

# Configurer les variables d'environnement
cp backend/.env.example backend/.env
# Modifier backend/.env avec votre clé API Blink, ID de portefeuille et identifiants admin

# Démarrer PostgreSQL et LNbits
cd backend
docker compose up -d

# Installer les dépendances backend
npm install

# Démarrer le serveur
npm run dev
```

L'application est maintenant accessible à l'adresse `http://localhost:3000`.

### Variables d'Environnement

| Variable            | Description                          |
|---------------------|--------------------------------------|
| `PORT`              | Port du serveur (défaut : 3000)      |
| `NODE_ENV`          | `development` ou `production`        |
| `DATABASE_URL`      | Chaîne de connexion PostgreSQL       |
| `JWT_SECRET`        | Clé secrète pour la signature JWT    |
| `JWT_EXPIRES_IN`    | Expiration du jeton (défaut : 7d)    |
| `BLINK_API_KEY`     | Clé API Blink.sv                     |
| `BLINK_WALLET_ID`   | ID du portefeuille Blink.sv          |
| `LNBITS_API_URL`    | URL du serveur LNbits                |
| `LNBITS_API_KEY`    | Clé API admin LNbits                 |
| `COMMISSION_RATE`   | Pourcentage de commission (défaut : 0.01) |
| `ADMIN_EMAIL`       | Email admin par défaut               |
| `ADMIN_PASSWORD`    | Mot de passe admin par défaut        |

---

## Fonctionnement

1. **Inscription** -- Un utilisateur crée un compte.
2. **Dépôt** -- L'utilisateur sélectionne un montant (prédéfini ou personnalisé) et choisit un type de carte (Visa ou Mastercard). Une facture Lightning est générée via Blink.sv et affichée sous forme de QR code. L'utilisateur paye avec n'importe quel portefeuille Lightning.
3. **Confirmation** -- Le backend interroge Blink.sv toutes les 5 secondes (ou reçoit un webhook). Lors de la confirmation du paiement, une commission de 1 % est déduite et le solde de la carte est crédité.
4. **Utilisation de la Carte** -- Le numéro de carte virtuelle, le CVV et la date d'expiration sont affichés. L'utilisateur peut copier le numéro de carte et effectuer des achats en ligne partout où Visa et Mastercard sont acceptés.

---

## Feuille de Route

Fonctionnalités prévues pour les prochaines versions :

- Intégration complète de LNbits avec création de portefeuille Lightning dédié par utilisateur
- Paiement direct depuis l'interface (envoi de Lightning)
- API de virement entre utilisateurs
- Application mobile

---

## Licence

Propriétaire. Tous droits réservés.
