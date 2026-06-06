# CardLightning - Frontend

Premium frontend for the Flashcard virtual card platform (Visa/Mastercard powered by Bitcoin Lightning).

## Structure

```
frontendCard/
├── index.html           # SPA: auth + dashboard + admin
├── auth.html            # Standalone auth page
├── dashboard.html       # Redirects to index.html
├── script.js            # Full API client + app logic
├── styles.css           # Premium dark fintech design
└── README.md
```

## Backend API

Connects to the Flashcard backend (`server.js`) at these endpoints:

| Endpoint | Description |
|---|---|
| `POST /api/auth/register` | Create account (name, email, password) |
| `POST /api/auth/login` | Sign in (email, password) |
| `GET /api/auth/me` | Current user profile |
| `GET /api/cards/mine` | Get user's card |
| `PATCH /api/cards/freeze` | Freeze card |
| `PATCH /api/cards/unfreeze` | Unfreeze card |
| `POST /api/wallet/deposit/invoice` | Create Lightning invoice |
| `POST /api/wallet/deposit/confirm` | Confirm deposit (creates card on first deposit) |
| `GET /api/wallet/balance` | Card balance |
| `GET /api/wallet/transactions` | Transaction history |
| `GET /api/admin/dashboard` | Admin stats |
| `GET /api/admin/users` | List users |
| `GET /api/admin/commissions` | Commission list |

## Flow

1. **Auth**: Login or register via `/api/auth/*`
2. **First deposit**: No card → go to Wallet → deposit via Lightning → card auto-created
3. **Dashboard**: View card, freeze/unfreeze, top up balance
4. **Admin**: Users with `role=admin` see admin panel

## Run

Make sure the backend is running on port 3000, then:

```bash
cd flashcard
npm run dev
```

The backend serves both `frontend/` and can be configured to serve `frontendCard/` instead.
