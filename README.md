# QubitForge

Developer and research terminal for **QMS Network** (Testnet v1, Chain ID `19480`): Casimir PoUW blocks, EIP-4895 reward payouts, verified Solidity contracts, hybrid post-quantum finality (`ML-DSA-44 + Ed25519`), and client-side `.mtx.gz` QUBO matrix inspection.

Live: https://qubitforge.vercel.app

## What's Inside

- **Overview (`/`)** — Compact telemetry bar (RPC latency, finality lag, `safe === finalized`, 1s live block age), full-digit Recent Chain Head strip, 8 KPI cards with inline sparklines, Daily Transactions & PoUW Difficulty charts, recent consensus blocks, and live **EIP-4895 Reward Payouts** feed (`/api/qms/withdrawals`).
- **PoUW Explorer (`/explorer` & `/explorer/[height]`)** — Three tabs:
  - **Consensus Blocks**: Search/filter live Casimir QUBO blocks, paginate, bookmark, and inspect per-block reward breakdowns and withdrawals.
  - **Verified Contracts**: Live list of verified Solidity contracts from QMSscan (`/api/qms/contracts`) with compiler, optimization, proxy flags, tx count, and balance.
  - **QUBO `.mtx.gz` Viewer**: Client-side Matrix Market parser using native `DecompressionStream("gzip")` (zero uploads) with sparsity heatmap, weight histogram, and top diagonal/coupling terms, plus a clearly labeled 12x12 local sample.
- **Solver Intelligence (`/solvers`)** — Observed miner directory across sampled live blocks, on-chain address lookup, sample block share, and multi-miner difficulty curves.
- **Quantum Security Lab (`/security`)** — Live `safe === finalized` RPC verification, 4-layer protocol stack, signature algorithm status table, and API transparency matrix (distinguishing hybrid PQ finality from classical `secp256k1` EVM accounts).
- **Work Simulator (`/simulator`)** — Clearly labeled `LOCAL SIMULATION` playground with 4 deterministic seeded solvers (Portfolio QUBO annealing, TSP 2-opt, Exact DP allocation, LPT scheduling), A/B comparison (`Pin A` / `Pin B`), shareable parameter URLs, save/reopen, and JSON/CSV export.
- **Network Research (`/research`)** — Block interval vs. 10s target chart, daily transaction trends, **real stacked reward economics chart** (`/api/qms/rewards`), CSV/JSON exports, snapshot archiving, and persistent notes CRUD.
- **Activity & History (`/history`)** — Saved simulations, bookmarks, report snapshots, activity log, and JSON backup export.
- **Settings (`/settings`)** — Live RPC & QMSscan diagnostics, auto-refresh interval, WebSocket toggle, collapsible sidebar toggle, allowlisted RPC override, optional read-only EVM wallet connection, and data reset.

## Verified QMS Testnet Endpoints

| Parameter | Value |
| --- | --- |
| Chain ID | `19480` (`0x4c18`) |
| JSON-RPC (HTTPS) | `https://rpc.testnet.qms.finance` |
| WebSocket | `wss://rpc.testnet.qms.finance` |
| Explorer API | `https://testnet.qmsscan.io/api/v2` |
| Official Docs | https://docs.qms.finance/ |

## Local Development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Keyboard shortcut: **`Ctrl+K`** / **`⌘K`** opens quick navigation and block/address jump.

## Checks

```bash
npx tsc --noEmit   # Strict TypeScript check
npm run lint       # ESLint
npm test           # Vitest (QMS, simulator, store, Matrix Market parser)
npm run build      # Next.js production build
```

## Architecture Notes

- `src/lib/qms/` — Centralized RPC & Blockscout v2 clients with timeouts, exponential backoff, `Retry-After`, deduplication, TTL cache, stale-while-revalidate fallback on upstream 429/5xx, and RPC host allowlisting.
- `src/lib/qubo/mtxParser.ts` — Pure client-side Matrix Market `.mtx` / `.mtx.gz` parser.
- `src/lib/simulator/` — Seeded deterministic optimization engines.
- `src/lib/store/` + `StoreProvider` — Atomic JSON store locally (`data/qubitforge-store.json`) with automatic browser `localStorage` fallback on read-only serverless hosts.

## Data Scope

- **Live in QMS v1**: Block headers, finality tags, PoUW difficulty, reward breakdown, EIP-4895 withdrawals, verified smart contracts, gas/fee stats, and daily transaction volume.
- **Unavailable / Planned for QMS v2+**: Public REST/RPC endpoints for `.mtx.gz` QUBO instance payloads (viewable in QMSscan web UI and parsable locally here), commercial marketplace problems/fees, failed solver attempts, and post-quantum execution-layer user signatures.

## License

MIT — see [LICENSE](./LICENSE).
