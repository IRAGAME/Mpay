# Mpay

Mpay is a full-stack web application that allows users to create virtual Visa and Mastercard payment cards funded via the Bitcoin Lightning Network. Users deposit satoshis through a Lightning invoice, receive a virtual card with PAN, CVV, and expiry date, and can use that card for online purchases anywhere that accepts Visa or Mastercard. The platform is designed for users without access to traditional banking, particularly in Francophone Africa.

---

## Architecture

```
mpay/
├── backend/              # Node.js + Express API server
│   ├── config/           # Environment and database configuration
│   ├── controllers/      # Route handlers (auth, wallet, cards, admin, webhooks)
│   ├── middleware/        # JWT authentication and admin role guards
│   ├── models/           # Sequelize models (User, Card, Transaction)
│   ├── routes/           # Express route definitions
│   ├── services/         # Blink.sv GraphQL client and LNbits admin API client
│   ├── utils/            # Custom error classes and logger
│   ├── server.js         # Application entry point
│   ├── docker-compose.yml  # PostgreSQL 16 + LNbits containers
│   └── package.json
└── frontend/             # Static HTML, CSS, and JavaScript
    ├── css/              # 9 stylesheets (one per page + theme)
    ├── js/               # 10 JavaScript modules (one per page + API client)
    ├── img/              # Visa and Mastercard brand logos
    └── *.html            # 8 pages (landing, auth, dashboard, card, recharge, history, settings, admin)
```

---

## Tech Stack

| Layer         | Technology                                                   |
|---------------|--------------------------------------------------------------|
| Backend       | Node.js, Express 4, Sequelize 6 ORM                          |
| Database      | PostgreSQL 16                                                |
| Lightning     | Blink.sv GraphQL API (invoices), LNbits API (wallet management) |
| Frontend      | Vanilla HTML5, CSS3, JavaScript (no framework)               |
| Auth          | bcryptjs, JSON Web Tokens                                    |
| Icons         | Tabler Icons                                                 |
| Charts        | Chart.js 4                                                   |
| QR            | qrcode.js                                                    |
| Infrastructure| Docker Compose (PostgreSQL + LNbits)                         |

---

## Features

### For Users

- **Lightning Deposits** -- Deposit satoshis via any Lightning wallet (Blink, Phoenix, Muun, Zeus, etc.) using a standard Lightning invoice with QR code.
- **Virtual Cards** -- Generate Visa or Mastercard virtual cards with valid PAN (Luhn-compliant), CVV, and expiry date.
- **Card Management** -- View, freeze/unfreeze, copy card number, and reveal/hide CVV.
- **Transaction History** -- Browse, search, filter, and export transaction history to CSV.
- **Dashboard** -- View balance, recent transactions, card preview, and monthly activity chart.
- **Dark/Light Theme** -- Toggle between dark and light themes, persisted to localStorage.

### For Administrators

- **Admin Dashboard** -- Aggregate statistics on users, cards, deposits, volume, and commission revenue.
- **User Management** -- View user details, manage roles (promote/demote), freeze/unfreeze cards.
- **Commission Tracking** -- 1% commission on each deposit, recorded as separate transactions.

### Automated

- **Auto-expiry** -- Pending invoices expire after 15 minutes and are automatically marked as failed.
- **Webhook Support** -- Blink.sv can push payment status updates for instant confirmation.
- **LNbits Wallet Creation** -- Each user gets an LNbits sub-wallet on registration.

---

## Database Schema

### User
| Column            | Type    | Notes                                    |
|-------------------|---------|------------------------------------------|
| id                | INTEGER | Primary key                              |
| email             | STRING  | Unique, case-insensitive                 |
| password          | STRING  | bcrypt-hashed (12 rounds)                |
| name              | STRING  | Full name                                |
| role              | STRING  | `user` or `admin`                        |
| lnbitsWalletId    | STRING  | LNbits sub-wallet ID                     |
| lnbitsAdminKey    | STRING  | LNbits admin key (excluded from JSON)    |
| lnbitsInvoiceKey  | STRING  | LNbits invoice key (excluded from JSON)  |

### Card
| Column      | Type    | Notes                                     |
|-------------|---------|-------------------------------------------|
| id          | INTEGER | Primary key                               |
| userId      | INTEGER | FK to User                                |
| type        | STRING  | `visa` or `mastercard`                    |
| status      | STRING  | `active`, `frozen`, or `closed`           |
| balance     | FLOAT   | In satoshis                               |
| cardNumber  | STRING  | 16-digit PAN with Luhn check digit        |
| cvv         | STRING  | 3-digit CVV                               |
| expiryDate  | STRING  | MM/YY format, 3 years from creation       |

### Transaction
| Column           | Type    | Notes                                  |
|------------------|---------|----------------------------------------|
| id               | INTEGER | Primary key                            |
| userId           | INTEGER | FK to User                             |
| cardId           | INTEGER | FK to Card (nullable)                  |
| type             | STRING  | `deposit` or `commission`              |
| amount           | FLOAT   | In satoshis                            |
| status           | STRING  | `pending`, `completed`, or `failed`    |
| reference        | TEXT    | Bolt11 invoice                         |
| blinkPaymentHash | STRING  | Blink payment hash                     |
| metadata         | JSONB   | Additional data                        |
| commissionAmount | FLOAT   | 1% commission on deposit               |
| expiresAt        | DATE    | Invoice expiry (15 minutes)            |

---

## API Endpoints

### Authentication (`/api/auth`)
| Method | Path        | Auth  | Description                    |
|--------|-------------|-------|--------------------------------|
| POST   | `/register` | No    | Register user, return JWT      |
| POST   | `/login`    | No    | Login, return JWT              |
| GET    | `/me`       | Bearer| Get current user profile       |
| PUT    | `/profile`  | Bearer| Update name, email, or password|

### Wallet (`/api/wallet`)
| Method | Path               | Auth  | Description                              |
|--------|--------------------|-------|------------------------------------------|
| POST   | `/deposit/invoice` | Bearer| Create Lightning invoice, return QR      |
| POST   | `/deposit/confirm` | Bearer| Verify payment, credit card balance      |
| POST   | `/deposit/activate`| Bearer| Activate card after first deposit        |
| GET    | `/balance`         | Bearer| Get card balance                         |
| GET    | `/transactions`    | Bearer| List transactions (paginated, filterable)|

### Cards (`/api/cards`)
| Method | Path        | Auth  | Description                |
|--------|-------------|-------|----------------------------|
| GET    | `/mine`     | Bearer| List user's active cards   |
| PATCH  | `/freeze`   | Bearer| Freeze a card              |
| PATCH  | `/unfreeze` | Bearer| Unfreeze a card            |

### Admin (`/api/admin`) -- requires `admin` role
| Method | Path                       | Auth  | Description                   |
|--------|----------------------------|-------|-------------------------------|
| GET    | `/dashboard`               | Admin | Aggregate statistics          |
| GET    | `/users`                   | Admin | List all users                |
| GET    | `/users/:id`               | Admin | User detail with cards, txs   |
| PATCH  | `/users/:id/role`          | Admin | Change user role              |
| PATCH  | `/cards/:userId/freeze`    | Admin | Freeze user's cards           |
| PATCH  | `/cards/:userId/unfreeze`  | Admin | Unfreeze user's cards         |

### Webhooks (`/api/webhooks`)
| Method | Path    | Auth | Description                     |
|--------|---------|------|---------------------------------|
| POST   | `/blink`| No   | Receive Blink payment callback  |

---

## Setup

### Prerequisites

- Node.js 16+
- Docker and Docker Compose
- A Blink.sv account (for Lightning API keys)
- An internet connection (for CDN resources)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd mpay

# Configure environment variables
cp backend/.env.example backend/.env
# Edit backend/.env with your Blink API key, wallet ID, and admin credentials

# Start PostgreSQL and LNbits
cd backend
docker compose up -d

# Install backend dependencies
npm install

# Start the server
npm run dev
```

The application is now available at `http://localhost:3000`.

### Environment Variables

| Variable            | Description                           |
|---------------------|---------------------------------------|
| `PORT`              | Server port (default: 3000)           |
| `NODE_ENV`          | `development` or `production`         |
| `DATABASE_URL`      | PostgreSQL connection string          |
| `JWT_SECRET`        | Secret key for JWT signing            |
| `JWT_EXPIRES_IN`    | Token expiry (default: 7d)            |
| `BLINK_API_KEY`     | Blink.sv API key                      |
| `BLINK_WALLET_ID`   | Blink.sv wallet ID                    |
| `LNBITS_API_URL`    | LNbits server URL                     |
| `LNBITS_API_KEY`    | LNbits admin API key                  |
| `COMMISSION_RATE`   | Commission percentage (default: 0.01) |
| `ADMIN_EMAIL`       | Default admin email                   |
| `ADMIN_PASSWORD`    | Default admin password                |

---

## Workflow

1. **Registration** -- A user creates an account. The backend provisions an LNbits sub-wallet for them.
2. **Deposit** -- The user selects an amount (preset or custom) and chooses a card type (Visa or Mastercard). A Lightning invoice is generated via Blink.sv and displayed as a QR code. The user pays with any Lightning wallet.
3. **Confirmation** -- The backend polls Blink.sv every 5 seconds (or receives a webhook). On payment confirmation, a 1% commission is deducted, and the card balance is credited.
4. **Card Usage** -- The virtual card number, CVV, and expiry date are displayed. The user can copy the card number and make online purchases anywhere Visa/Mastercard is accepted.

---

## License

Proprietary. All rights reserved.
