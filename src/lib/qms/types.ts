export type DataOrigin = "live_onchain" | "live_explorer" | "computed_sample" | "local_simulation" | "unavailable";

export interface QmsNetworkStatus {
  connected: boolean;
  chainId: number | null;
  chainIdHex: string | null;
  networkVersion: string | null;
  clientVersion: string | null;
  syncing: boolean | null;
  rpcLatencyMs: number | null;
  explorerLatencyMs: number | null;
  explorerBackendVersion: string | null;
  rpcEndpoint: string;
  explorerEndpoint: string;
  wsEndpoint: string;
  latestBlock: QmsRpcBlockSummary | null;
  safeBlock: QmsRpcBlockSummary | null;
  finalizedBlock: QmsRpcBlockSummary | null;
  safeEqualsFinalized: boolean | null;
  finalityLagBlocks: number | null;
  gasPriceWei: string | null;
  gasPriceGwei: number | null;
  maxPriorityFeeWei: string | null;
  fetchedAt: string;
  errors: string[];
}

export interface QmsRpcBlockSummary {
  number: number;
  hash: string;
  parentHash: string;
  timestamp: number;
  miner: string;
  gasLimit: string;
  gasUsed: string;
  baseFeePerGasWei: string | null;
  txCount: number;
  withdrawalsCount: number;
  sizeBytes: number;
  nonce: string;
  extraDataAscii: string | null;
  difficultyHex: string;
}

export interface QmsStats {
  averageBlockTimeMs: number | null;
  finalizedBlockNumber: number | null;
  gasPriceUpdatedAt: string | null;
  gasPrices: {
    slow: number | null;
    average: number | null;
    fast: number | null;
  };
  gasUsedToday: string | null;
  networkUtilizationPct: number | null;
  totalAddresses: number | null;
  totalBlocks: number | null;
  totalTransactions: number | null;
  transactionsToday: number | null;
  fetchedAt: string;
  source: string;
}

export interface QmsRewardBreakdown {
  minerWei: string;
  minerQms: number;
  finalizationProofWei: string;
  finalizationProofQms: number;
  finalizationWei: string;
  finalizationQms: number;
  burntWei: string;
  burntQms: number;
}

export interface QmsBlockRecord {
  height: number;
  hash: string;
  parentHash: string;
  timestamp: string;
  finality: "finalized" | "unfinalized" | "unknown";
  difficulty: number;
  difficultyIndexed: boolean;
  nonce: string;
  miner: string;
  minerIsVerified: boolean;
  txCount: number;
  gasLimit: string;
  gasUsed: string;
  gasUsedPct: number;
  baseFeeWei: string | null;
  burntFeesWei: string | null;
  priorityFeeWei: string | null;
  transactionFeesWei: string | null;
  sizeBytes: number;
  withdrawalsCount: number | null;
  internalTxCount: number | null;
  rewardTotalQms: number | null;
  rewardBreakdown: QmsRewardBreakdown | null;
  /** Interval since previous block in seconds (computed locally from adjacent blocks) */
  blockIntervalSec: number | null;
  /** Fields not yet exposed by public JSON API */
  quboFieldsAvailable: false;
}

export interface QmsWithdrawalItem {
  index: number;
  blockNumber: number | null;
  validatorIndex: number;
  receiver: string;
  amountWei: string;
  amountQms: number;
  timestamp: string | null;
}

export interface QmsTxSummary {
  hash: string;
  method: string | null;
  from: string;
  to: string | null;
  valueQms: number;
  gasUsed: string | null;
  feeQms: number | null;
  status: string;
  finality: string | null;
  timestamp: string | null;
  type: number | null;
}

export interface QmsDailyTxPoint {
  date: string;
  transactionsCount: number;
}

export interface QmsMinerSampleProfile {
  address: string;
  blocksInSample: number;
  blockSharePct: number;
  finalizedBlocks: number;
  unfinalizedBlocks: number;
  avgDifficulty: number | null;
  minDifficulty: number | null;
  maxDifficulty: number | null;
  avgIntervalSec: number | null;
  totalGasUsed: string;
  avgGasUsedPct: number;
  totalTxIncluded: number;
  latestBlockHeight: number;
  latestBlockTime: string;
  firstBlockHeight: number;
  estimatedRewardQms: number | null;
  rewardsSampledBlocks: number;
}

export interface QmsAddressDetail {
  hash: string;
  coinBalanceQms: number;
  blockNumberUpdatedAt: number | null;
  isContract: boolean;
  isVerified: boolean;
  hasValidatedBlocks: boolean;
  hasWithdrawals: boolean;
  name: string | null;
  txCount: number | null;
}

export interface QmsOverviewPayload {
  status: QmsNetworkStatus;
  stats: QmsStats | null;
  recentBlocks: QmsBlockRecord[];
  dailyTransactions: QmsDailyTxPoint[];
  miners: QmsMinerSampleProfile[];
  sampleMeta: {
    blocksSampled: number;
    fromHeight: number | null;
    toHeight: number | null;
    avgDifficulty: number | null;
    avgIntervalSec: number | null;
    fetchedAt: string;
  };
  errors: string[];
}

export interface QmsBlockDetailPayload {
  block: QmsBlockRecord;
  withdrawals: QmsWithdrawalItem[];
  fetchedAt: string;
  source: string;
}

export interface QmsSmartContractSummary {
  address: string;
  name: string | null;
  compilerVersion: string | null;
  language: string | null;
  optimizationEnabled: boolean;
  licenseType: string | null;
  txCount: number;
  coinBalanceQms: number;
  verifiedAt: string | null;
  isProxy: boolean;
}

export interface QmsRewardSampleItem {
  height: number;
  timestamp: string;
  miner: string;
  minerQms: number;
  proofQms: number;
  finalizationQms: number;
  burntQms: number;
}

export interface QmsSolverDirectoryPayload {
  miners: QmsMinerSampleProfile[];
  blocks: QmsBlockRecord[];
  sampleMeta: {
    blocksSampled: number;
    pagesFetched: number;
    fromHeight: number | null;
    toHeight: number | null;
    fetchedAt: string;
  };
  warnings: string[];
}
