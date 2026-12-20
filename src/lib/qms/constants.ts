/**
 * Official verified QMS Network parameters and ecosystem references.
 * Sources:
 *   - https://docs.qms.finance/for-developers/network-and-rpc/
 *   - https://docs.qms.finance/overview/how-qms-works-at-a-glance/
 *   - https://docs.qms.finance/overview/releases/
 *   - https://docs.qms.finance/for-developers/evm-compatibility/
 *   - https://docs.qms.finance/onboarding/explore-a-block/
 */

export const QMS_TESTNET = {
  networkName: "QMS Testnet",
  shortName: "qmstest",
  chainId: 19480,
  chainIdHex: "0x4c18",
  currencySymbol: "QMS",
  currencyDecimals: 18,
  targetBlockTimeSeconds: 10,
  rpcUrl: "https://rpc.testnet.qms.finance",
  wsUrl: "wss://rpc.testnet.qms.finance",
  explorerUrl: "https://testnet.qmsscan.io",
  explorerApiUrl: "https://testnet.qmsscan.io/api/v2",
  faucetUrl: "https://faucet.testnet.qms.finance",
  statusUrl: "https://status.testnet.qms.finance",
  docsUrl: "https://docs.qms.finance/",
  websiteUrl: "https://qms.finance/",
  whitepaperUrl: "https://docs.qms.finance/assets/QMSWhitePaper.pdf",
  nodeRepoUrl: "https://github.com/qmsfinance/qms-testnet",
  releaseVersion: "QMS v1",
  consensusClient: "Casimir (PoUW · QUBO)",
  executionClient: "Reth fork (EVM)",
  supportedNamespaces: ["eth", "net", "web3"] as const,
  unsupportedNamespaces: ["debug", "trace"] as const,
  supportedTxTypes: [
    "0x0 (Legacy)",
    "0x1 (Access List)",
    "0x2 (EIP-1559)",
    "0x4 (EIP-7702)",
  ] as const,
  unsupportedTxTypes: ["0x3 (Blob / EIP-4844 — rejected with -32003)"] as const,
  finalityScheme: "Hybrid ML-DSA-44 (NIST FIPS 204) + Ed25519",
  finalizerMode: "Permissioned finalizer set without staking (Testnet v1)",
} as const;

export const QMS_DATA_AVAILABILITY = [
  {
    field: "Block height, hash, timestamp, nonce, gas, base fee",
    source: "JSON-RPC & QMSscan v2 API",
    status: "live" as const,
    note: "Verified directly from rpc.testnet.qms.finance and testnet.qmsscan.io.",
  },
  {
    field: "Finality status (safe / finalized tags)",
    source: "JSON-RPC & QMSscan v2 API",
    status: "live" as const,
    note: "Both safe and finalized tags return the last finalized block on QMS.",
  },
  {
    field: "PoUW difficulty (expected solver chunks)",
    source: "QMSscan v2 API",
    status: "live" as const,
    note: "JSON-RPC reports 0x0 on head; QMSscan exposes Casimir chunk difficulty once indexed.",
  },
  {
    field: "Block reward breakdown & EIP-4895 withdrawals",
    source: "QMSscan v2 API",
    status: "live" as const,
    note: "New block, proof, finalization (0 on Testnet), and burnt rewards.",
  },
  {
    field: "Daily transaction history & network stats",
    source: "QMSscan v2 API",
    status: "live" as const,
    note: "Verified historical counts from /stats and /stats/charts/transactions.",
  },
  {
    field: "QUBO instance hash, objective value & .mtx.gz payload",
    source: "QMSscan web UI only",
    status: "unavailable" as const,
    note: "Shown in QMSscan block UI per docs, but not yet exposed via public JSON-RPC or REST API.",
  },
  {
    field: "Commercial client problems & marketplace fees",
    source: "Planned for QMS v2",
    status: "planned" as const,
    note: "QMS v1 solves randomly generated QUBO instances; client marketplace ships in QMS v2.",
  },
  {
    field: "Failed solver submissions & solution quality rankings",
    source: "Not exposed on-chain",
    status: "unavailable" as const,
    note: "Only winning blocks are recorded in QMS v1; no public failed-attempt telemetry exists.",
  },
] as const;

export const QMS_PROBLEM_CATEGORIES = [
  {
    id: "qubo-consensus",
    name: "QUBO (Consensus Instances)",
    shortName: "QUBO",
    status: "live" as const,
    release: "QMS v1 (Live)",
    description:
      "Quadratic Unconstrained Binary Optimization: minimize xᵀQx over x ∈ {0, 1}ⁿ. In QMS v1, miners run randomized local solvers on randomly generated QUBO instances to enter the block-production lottery.",
    mathForm: "min  xᵀQx,   x ∈ {0, 1}ⁿ",
    applications: ["Portfolio optimization", "Risk selection", "Clustering", "Ising ground-state mapping"],
  },
  {
    id: "qubo-marketplace",
    name: "Client Portfolio & Finance QUBO",
    shortName: "Finance",
    status: "planned" as const,
    release: "QMS v2 (Planned)",
    description:
      "Commercial clients post real optimization problems with locked QMS token fees. Back-end conversion transforms client datasets into QUBO instances for miners to solve.",
    mathForm: "min  λ xᵀΣx − μᵀx + P(∑x − B)²",
    applications: ["Asset selection", "Risk budgeting", "Index tracking"],
  },
  {
    id: "logistics-routing",
    name: "Logistics & Routing Optimization",
    shortName: "Routing",
    status: "planned" as const,
    release: "Roadmap (v2+)",
    description:
      "Described in QMS Releases documentation as a future commercial workload requiring specialized high-accuracy solvers alongside the modular PoUW engine.",
    mathForm: "Modular PoUW class (planned)",
    applications: ["Vehicle routing", "Fleet scheduling", "Supply chain allocation"],
  },
  {
    id: "scheduling-allocation",
    name: "Resource & Job Scheduling",
    shortName: "Scheduling",
    status: "planned" as const,
    release: "Roadmap (v2+)",
    description:
      "Combinatorial assignment and makespan minimization problems mappable to binary quadratic models as QMS expands its modular solver framework.",
    mathForm: "Modular PoUW class (planned)",
    applications: ["Compute scheduling", "Workforce shifts", "Energy dispatch"],
  },
] as const;

export const QMS_SIGNATURE_ALGORITHMS = [
  {
    name: "ML-DSA-44",
    standard: "NIST FIPS 204",
    family: "Module-Lattice (Post-Quantum)",
    role: "Finality layer hybrid vote signature",
    status: "confirmed" as const,
    quantumResistance: "Post-quantum resistant (NIST Level 2)",
    details:
      "Primary post-quantum component of QMS hybrid block finality. Protects finalized blocks against future quantum attacks targeting classical curves.",
  },
  {
    name: "Ed25519",
    standard: "RFC 8032",
    family: "Edwards-curve (Classical)",
    role: "Finality layer hybrid co-signature",
    status: "confirmed" as const,
    quantumResistance: "Classical only (vulnerable to Shor's algorithm)",
    details:
      "Paired with ML-DSA-44 so a finality proof is valid only if BOTH signatures verify. Guards against unexpected cryptanalytic weaknesses in the newer lattice scheme.",
  },
  {
    name: "secp256k1 (ECDSA)",
    standard: "SEC 2 / Ethereum",
    family: "Elliptic Curve (Classical)",
    role: "EVM execution-layer user transactions & wallets",
    status: "confirmed" as const,
    quantumResistance: "Classical only (inherited from Ethereum)",
    details:
      "QMS preserves EVM compatibility so wallets and contracts work unchanged. User accounts and transaction signatures are NOT yet post-quantum resistant.",
  },
  {
    name: "Permissionless Staked Finalizers",
    standard: "QMS Finality Spec (§5)",
    family: "Protocol Governance / Consensus",
    role: "Open validator staking for hybrid PQ finality",
    status: "planned" as const,
    quantumResistance: "Hybrid ML-DSA-44 + Ed25519",
    details:
      "On QMS Testnet v1, finalizers are a known, permissioned set without staking (finalization rewards are burned in full). Open staking is planned as the network matures.",
  },
  {
    name: "PQ Execution-Layer Account Signatures",
    standard: "Dependent on Ethereum roadmap",
    family: "EVM Account Abstraction / PQ",
    role: "Future quantum-resistant user transactions",
    status: "planned" as const,
    quantumResistance: "Future roadmap (not yet live)",
    details:
      "Docs note the post-quantum timeline depends on how PQ standards settle and when Ethereum ships execution-layer changes that QMS inherits.",
  },
] as const;

export function getExplorerBlockUrl(height: number | string): string {
  return `${QMS_TESTNET.explorerUrl}/block/${height}`;
}

export function getExplorerAddressUrl(address: string): string {
  return `${QMS_TESTNET.explorerUrl}/address/${address}`;
}

export function getExplorerTxUrl(hash: string): string {
  return `${QMS_TESTNET.explorerUrl}/tx/${hash}`;
}
