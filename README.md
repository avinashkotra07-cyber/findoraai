# Findora AI — Autonomous Lost & Found Platform

An AI-powered Lost & Found platform that connects lost-item reports with found-item submissions using multimodal analysis, vector + spatiotemporal matching, privacy-safe ownership verification, and one-time QR/PIN security desk handovers.

---

## 1. Project Overview
**Findora AI** replaces manual lost-and-found spreadsheets and physical bin searches with an autonomous agentic workflow. When a user reports a lost item or submits a found item, the AI agent extracts structured attributes, computes vector embeddings, scores candidate matches across campus zones and timestamps, quizzes claimants on hidden item details, and issues a one-time 6-digit PIN & QR pass upon admin approval.

## 2. Problem Statement
Educational institutions, public venues, and large events frequently handle misplaced belongings (IDs, laptops, wallets, keys, water bottles). Because lost and found reports are maintained separately with inconsistent descriptions, matching items to their rightful owners is slow, manual, and vulnerable to fraudulent claims.

## 3. Features
- **Smart AI-Assisted Reporting:** Upload an image and description; the AI extracts category, color, brand, and distinguishing keywords automatically.
- **Privacy-First Found Items:** Raw photos, brands, colors, and descriptions of *found* items are masked from public view until ownership is verified and approved.
- **Autonomous Agentic Matching:** Combines semantic vector similarity (`cosineSimilarity`) with campus zone Haversine distance and time-decay scoring (`computeSpatiotemporalScore`).
- **AI Ownership Challenge:** Generates targeted verification questions from hidden found-item attributes (without leaking hints) and grades claimant answers.
- **Admin Security Desk Console:** Prioritized verification queue, one-click approve/reject, one-time **6-digit PIN & QR code** handover redemption, and Recharts category analytics.
- **In-App Notifications & Audit Logs:** Real-time alerts for match detection, verification passes, and pickup readiness, plus an immutable audit trail.
- **Animated "Obsidian Glass & Aurora" UI:** Framer Motion transitions, GPU-composited aurora gradients, canvas particle network, AI scanning beam, and `prefers-reduced-motion` support.

## 4. Technology Stack
- **Frontend:** Next.js 15 (App Router, TypeScript), Tailwind CSS v4, Framer Motion, Lucide Icons, Recharts
- **Backend:** Next.js Route Handlers (`/api/v1/*`), Zod validation, structured JSON logging
- **Database & ORM:** Prisma ORM with SQLite (`file:./dev.db`) for zero-config local dev/testing (schema-ready for PostgreSQL + `pgvector` in production)
- **AI Engine:** Google Gemini API (`@google/genai` — `gemini-2.5-flash` & `text-embedding-004`) with a deterministic local fallback when `GEMINI_API_KEY` is omitted
- **Authentication & Security:** `scrypt` password hashing with random 16-byte salts, HS256 JWT Access & Refresh tokens (`jose`), HTTP-only cookies + Bearer auth, RBAC (`user` | `admin`), sliding-window rate limiting
- **Testing:** Vitest

## 5. Architecture
```text
Browser (Next.js + Framer Motion)
   │
   ▼  HTTPS / REST JSON (JWT + HTTP-only Cookies)
API Gateway (/api/v1/* + RBAC + Rate Limiter + Zod)
   ├── Core Services (StorageService, Item Privacy Serializer, Handover)
   ├── Agentic Engine (Gemini Vision/Embeddings + Scoring + Challenge Q&A)
   └── Prisma ORM ──► SQLite (dev) / PostgreSQL + pgvector (prod)
```

## 6. Installation Instructions
```bash
# 1. Clone the repository
git clone <your-repo-url>
cd "Findora AI"

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env

# 4. Generate Prisma client, run migrations, and seed demo data
npx prisma generate
npx prisma migrate dev
npm run db:seed
```

## 7. Environment Configuration
See `.env.example`:
- `DATABASE_URL` — Database connection string (`"file:./dev.db"` for local SQLite).
- `JWT_SECRET` — Secret key for signing 30-minute access tokens.
- `JWT_REFRESH_SECRET` — Secret key for signing 7-day refresh tokens.
- `GEMINI_API_KEY` — Optional Google Gemini API key. If left empty, Findora AI uses its deterministic local extraction, embedding, and grading fallback.
- `NEXT_PUBLIC_APP_URL` — Base URL (default `http://localhost:3000`).

## 8. How to Run the Application
```bash
# Development server
npm run dev

# Production build & start
npm run build
npm run start
```
Open `http://localhost:3000` in your browser.
- **Demo User:** `alex@campus.edu` / `User@Findora2026`
- **Demo Admin:** `admin@findora.ai` / `Admin@Findora2026`

## 9. Testing Instructions
```bash
# Run all unit & integration tests
npm test

# Typecheck
npx tsc --noEmit
```

## 10. Folder Structure
```text
Findora AI/
├── prisma/
│   ├── schema.prisma          # 8-table relational schema
│   ├── seed.ts                # Campus zones & demo accounts
│   └── migrations/            # Version-controlled SQL migrations
├── src/
│   ├── app/
│   │   ├── page.tsx           # Cinematic landing page
│   │   ├── auth/page.tsx      # Login & registration
│   │   ├── dashboard/page.tsx # User command center
│   │   ├── report/page.tsx    # AI-assisted report wizard
│   │   ├── matches/[id]/      # Verification & QR/PIN pass studio
│   │   ├── admin/page.tsx     # Security desk console & analytics
│   │   └── api/v1/            # Modular REST API endpoints
│   ├── components/            # AuroraBackground, Navbar, AuthProvider
│   └── lib/
│       ├── agents/            # AI provider, scoring, agentic workflow
│       ├── serializers/       # Privacy-masked item & match serializers
│       ├── validators/        # Zod request schemas
│       ├── auth.ts            # JWT & RBAC middleware
│       ├── security.ts        # scrypt hashing & jose JWT helpers
│       ├── storage.ts         # Path-safe local image storage
│       └── rate-limit.ts      # Sliding-window rate limiter
└── tests/
    ├── phase1/                # Security & Auth API tests
    ├── phase2/                # Storage, Zones, Items & Privacy masking tests
    ├── phase3/                # Agentic matching & AI verification tests
    └── phase4/                # Admin queue, PIN handover & analytics tests
```

## 11. API Documentation (`/api/v1`)
- **Health:** `GET /health`
- **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- **Zones:** `GET /zones`, `POST /zones` (admin)
- **Items:** `GET /items`, `POST /items`, `GET /items/:id`, `PATCH /items/:id`, `DELETE /items/:id`, `GET /items/:id/image`, `POST /items/analyze-preview`
- **Matches & Verification:** `GET /matches`, `GET /matches/:id`, `POST /verifications/matches/:id/start`, `POST /verifications/matches/:id/submit`
- **Admin & Handover:** `GET /admin/queue`, `POST /admin/matches/:id/approve`, `POST /admin/matches/:id/reject`, `POST /admin/handover/redeem`, `GET /admin/analytics`
- **Notifications:** `GET /notifications`, `PATCH /notifications/:id/read`

## 12. Screenshots
*(Add screenshots of the Landing Page, AI Report Wizard, Verification Studio, and Admin Security Desk Console here after capturing them from `http://localhost:3000`.)*

## 13. Known Limitations
- Local file storage (`uploads/`) and in-memory rate limiting are designed for single-instance deployments; multi-instance production deployments should swap to S3/R2 and Redis.
- Vector similarity currently computes cosine similarity in application memory over stored JSON vectors; switching to PostgreSQL + `pgvector` enables database-level HNSW indexing for millions of items.

## 14. Future Improvements
- Real-time WebSocket / Server-Sent Events (SSE) push notifications and email/SMS alerts.
- Multi-tenant campus/organization support with SSO (Google/Microsoft OAuth).
- Interactive campus map pin-dropper and camera QR scanner in the Admin Console.
