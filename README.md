# QubitForge — QMS Useful Work Intelligence Platform

**Explore. Compute. Understand.**

QubitForge is an independent developer and research platform built around **QMS Network's** Proof-of-Useful-Work (PoUW) consensus (**Casimir**), solver analytics, and hybrid post-quantum finality (**ML-DSA-44 + Ed25519**).

> Every metric displayed as live originates from verified QMS Testnet endpoints. Fields not yet exposed by public QMS v1 APIs are explicitly labeled **`Data unavailable`** or **`Planned (QMS v2+)`** — never fabricated.

---

## Features (8 Modules)

1. **Overview (`/`)** — Live RPC status & `WebSocket newHeads` head stream, 8 KPI cards with source tags and inline SVG sparklines, Historical Daily Transactions (`7d` / `14d` / `30d` / `All`), PoUW Difficulty chart (`20` / `50` blocks), Recent PoUW Block Activity table, and Latest Network Events.
2. **PoUW Explorer (`/explorer` & `/explorer/[height]`)** — Explore QMS v1 QUBO consensus blocks, filter by finality/miner/hash/nonce, paginate older blocks, bookmark blocks, and inspect per-block reward breakdowns (`miner`, `finalization_proof`, `finalization`, `burnt`), EIP-4895 withdrawals, lazy-loaded transactions, and direct links to QMSscan `.mtx.gz` QUBO downloads.
3. **Solver Intelligence (`/solvers`)** — Observed miner directory across sampled live blocks (`50` / `100` / `150`), on-chain address lookup, sample block-share & difficulty-by-miner charts, and side-by-side miner comparison clearly distinguishing verified on-chain fields from locally calculated statistics.
4. **Quantum Security Lab (`/security`)** — Live `safe === finalized` RPC verification, interactive 4-layer protocol stack (`Network`, `Casimir PoUW`, `Hybrid PQ Finality`, `Reth EVM`), 5-step transaction-to-finality lifecycle, signature algorithm status table, and API transparency matrix.
5. **Work Simulator (`/simulator`)** — Clearly labeled **`LOCAL SIMULATION`** playground with 4 deterministic, seeded solvers:
   - **Portfolio Optimization (QUBO)** — Markowitz binary selection with simulated annealing + accepted/best energy convergence chart.
   - **Route Optimization (TSP)** — Nearest-neighbor + 2-opt local search with SVG route geometry.
   - **Resource Allocation** — Exact 0/1 knapsack DP vs. greedy baseline.
   - **Job Scheduling** — Parallel-machine LPT + swap improvement with Gantt chart.
   - Supports side-by-side Config A vs. B comparison, save/reopen (`?load={id}`), and JSON/CSV export.
6. **Network Research (`/research`)** — Block interval vs. 10s target chart, daily transaction trends, useful-work dual-revenue economics explainer, downloadable CSV/JSON datasets, snapshot archiving, and persistent research notes CRUD.
7. **Activity & History (`/history`)** — Saved simulations, bookmarked blocks, research snapshots, activity log, and full JSON backup export.
8. **Settings (`/settings`)** — Live RPC & QMSscan diagnostics test, auto-refresh interval, WebSocket toggle, allowlisted custom RPC override, optional read-only EVM wallet connection (`window.ethereum`), and confirmed data reset.

---

## Verified QMS Testnet Configuration

| Parameter | Value |
| --- | --- |
| Network Name | `QMS Testnet` (`qmstest`) |
| Chain ID | `19480` (`0x4c18`) |
| JSON-RPC (HTTPS) | `https://rpc.testnet.qms.finance` |
| WebSocket | `wss://rpc.testnet.qms.finance` |
| Explorer API | `https://testnet.qmsscan.io/api/v2` |
| Official Docs | https://docs.qms.finance/ |
| Release | `QMS v1` (Casimir PoUW · Reth EVM fork) |

---

## Local Setup

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000 (press **`Ctrl+K`** / **`⌘K`** for the quick navigation command palette).

### Verification Commands

```bash
npx tsc --noEmit   # Strict TypeScript check
npm run lint       # ESLint check
npm test           # Vitest unit & integration tests
npm run build      # Next.js production build
npm start          # Serve production build
```

---

## Architecture & Persistence

- **Framework**: Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, Recharts, Lucide React, Zod, Vitest.
- **QMS Integration (`src/lib/qms/`)**: Server-side RPC & Blockscout v2 clients with timeouts, exponential backoff retries, `Retry-After` handling, in-memory TTL caching, request deduplication, and RPC host allowlisting.
- **Persistence (`src/lib/store/` + `StoreProvider`)**: Atomic JSON file store (`data/qubitforge-store.json`) with serialized write queue and Zod validation locally, plus automatic browser `localStorage` fallback when deployed on read-only serverless platforms (e.g., Vercel).

---

## Honest v1 vs. v2 Scope

- **Live in QMS v1**: Block headers, finality tags (`safe === finalized`), PoUW chunk difficulty, reward breakdown, EIP-4895 withdrawals, gas/fee stats, and historical daily transaction volume.
- **Unavailable / Planned for QMS v2+**: Raw `.mtx.gz` QUBO instance payloads via public REST/RPC API (available in QMSscan web UI), commercial client marketplace problems/fees, failed solver attempt counts, and post-quantum execution-layer user signatures (`secp256k1` ECDSA is currently used for EVM wallets/transactions).
