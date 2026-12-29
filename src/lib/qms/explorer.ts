/**
 * Centralized QMSscan (Blockscout v2) API client.
 * Fetches verified on-chain metadata, difficulty, rewards, finality, and daily history.
 */

import { QMS_TESTNET } from "./constants";
import { weiToQms } from "./format";
import { cachedFetch, fetchJsonWithRetry } from "./http";
import type {
  QmsAddressDetail,
  QmsBlockRecord,
  QmsDailyTxPoint,
  QmsRewardSampleItem,
  QmsSmartContractSummary,
  QmsStats,
  QmsTxSummary,
  QmsWithdrawalItem,
} from "./types";

function getExplorerApiBase(): string {
  return (process.env.QMS_EXPLORER_API_URL || QMS_TESTNET.explorerApiUrl).replace(/\/$/, "");
}

interface RawStatsResponse {
  average_block_time?: number | null;
  finalized_block_number?: number | null;
  gas_price_updated_at?: string | null;
  gas_prices?: {
    slow?: number | null;
    average?: number | null;
    fast?: number | null;
  } | null;
  gas_used_today?: string | null;
  network_utilization_percentage?: number | null;
  total_addresses?: string | number | null;
  total_blocks?: string | number | null;
  total_transactions?: string | number | null;
  transactions_today?: string | number | null;
}

interface RawBlockItem {
  height: number;
  hash: string;
  parent_hash: string;
  timestamp: string;
  finality?: string | null;
  difficulty?: string | number | null;
  nonce?: string | null;
  miner?: { hash?: string; is_verified?: boolean } | null;
  transactions_count?: number | null;
  tx_count?: number | null;
  gas_limit?: string | null;
  gas_used?: string | null;
  gas_used_percentage?: number | null;
  base_fee_per_gas?: string | null;
  burnt_fees?: string | null;
  priority_fee?: string | null;
  transaction_fees?: string | null;
  size?: number | null;
  withdrawals_count?: number | null;
  internal_transactions_count?: number | null;
  rewards?: Array<{ reward?: string; type?: string }> | null;
  reward_breakdown?: {
    burnt?: string;
    finalization?: string;
    finalization_proof?: string;
    miner?: string;
  } | null;
}

interface RawBlocksPage {
  items: RawBlockItem[];
  next_page_params?: { block_number?: number; items_count?: number } | null;
}

interface RawWithdrawal {
  index: number;
  block_number?: number | null;
  validator_index?: number;
  receiver?: { hash?: string } | null;
  amount: string;
  timestamp?: string | null;
}

interface RawTx {
  hash: string;
  method?: string | null;
  from?: { hash?: string } | null;
  to?: { hash?: string } | null;
  value?: string | null;
  gas_used?: string | null;
  fee?: { value?: string } | null;
  status?: string | null;
  finality?: string | null;
  timestamp?: string | null;
  type?: number | null;
}

export function normalizeExplorerBlock(raw: RawBlockItem): QmsBlockRecord {
  const diffNum = Number(raw.difficulty ?? 0);
  const difficultyIndexed = Number.isFinite(diffNum) && diffNum > 0;
  const finalityRaw = (raw.finality ?? "").toLowerCase();
  const finality: QmsBlockRecord["finality"] =
    finalityRaw === "finalized"
      ? "finalized"
      : finalityRaw === "unfinalized"
        ? "unfinalized"
        : "unknown";

  let rewardTotalQms: number | null = null;
  if (Array.isArray(raw.rewards) && raw.rewards.length > 0) {
    const sumWei = raw.rewards.reduce((acc, r) => {
      try {
        return acc + BigInt(r.reward ?? "0");
      } catch {
        return acc;
      }
    }, 0n);
    rewardTotalQms = weiToQms(sumWei, 6);
  }

  const rb = raw.reward_breakdown;
  const rewardBreakdown = rb
    ? {
        minerWei: rb.miner ?? "0",
        minerQms: weiToQms(rb.miner, 6),
        finalizationProofWei: rb.finalization_proof ?? "0",
        finalizationProofQms: weiToQms(rb.finalization_proof, 6),
        finalizationWei: rb.finalization ?? "0",
        finalizationQms: weiToQms(rb.finalization, 6),
        burntWei: rb.burnt ?? "0",
        burntQms: weiToQms(rb.burnt, 6),
      }
    : null;

  return {
    height: raw.height,
    hash: raw.hash,
    parentHash: raw.parent_hash ?? "",
    timestamp: raw.timestamp,
    finality,
    difficulty: Number.isFinite(diffNum) ? diffNum : 0,
    difficultyIndexed,
    nonce: raw.nonce ?? "0x0",
    miner: raw.miner?.hash ?? "",
    minerIsVerified: Boolean(raw.miner?.is_verified),
    txCount: raw.transactions_count ?? raw.tx_count ?? 0,
    gasLimit: raw.gas_limit ?? "0",
    gasUsed: raw.gas_used ?? "0",
    gasUsedPct: Number.isFinite(raw.gas_used_percentage) ? Number(raw.gas_used_percentage) : 0,
    baseFeeWei: raw.base_fee_per_gas ?? null,
    burntFeesWei: raw.burnt_fees ?? null,
    priorityFeeWei: raw.priority_fee ?? null,
    transactionFeesWei: raw.transaction_fees ?? null,
    sizeBytes: raw.size ?? 0,
    withdrawalsCount: raw.withdrawals_count ?? null,
    internalTxCount: raw.internal_transactions_count ?? null,
    rewardTotalQms,
    rewardBreakdown,
    blockIntervalSec: null,
    quboFieldsAvailable: false,
  };
}

/**
 * Computes adjacent block timestamp deltas (sorted descending by height).
 */
export function attachBlockIntervals(blocks: QmsBlockRecord[]): QmsBlockRecord[] {
  const sorted = [...blocks].sort((a, b) => b.height - a.height);
  return sorted.map((blk, idx) => {
    const nextOlder = sorted[idx + 1];
    if (!nextOlder || blk.height - nextOlder.height !== 1) {
      return { ...blk, blockIntervalSec: null };
    }
    const currMs = Date.parse(blk.timestamp);
    const prevMs = Date.parse(nextOlder.timestamp);
    if (!Number.isFinite(currMs) || !Number.isFinite(prevMs)) {
      return { ...blk, blockIntervalSec: null };
    }
    const delta = (currMs - prevMs) / 1000;
    return {
      ...blk,
      blockIntervalSec: delta >= 0 && delta < 3600 ? Number(delta.toFixed(1)) : null,
    };
  });
}

export async function getQmsStats(bypassCache = false): Promise<{ stats: QmsStats; latencyMs: number }> {
  const base = getExplorerApiBase();
  return cachedFetch(
    `explorer:stats:${base}`,
    12000,
    async () => {
      const { data, latencyMs } = await fetchJsonWithRetry<RawStatsResponse>(`${base}/stats`, {
        timeoutMs: 9000,
        maxRetries: 2,
      });
      const toNum = (v: string | number | null | undefined): number | null => {
        if (v === null || v === undefined) return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
      };
      return {
        latencyMs,
        stats: {
          averageBlockTimeMs: toNum(data.average_block_time),
          finalizedBlockNumber: toNum(data.finalized_block_number),
          gasPriceUpdatedAt: data.gas_price_updated_at ?? null,
          gasPrices: {
            slow: toNum(data.gas_prices?.slow),
            average: toNum(data.gas_prices?.average),
            fast: toNum(data.gas_prices?.fast),
          },
          gasUsedToday: data.gas_used_today ?? null,
          networkUtilizationPct: toNum(data.network_utilization_percentage),
          totalAddresses: toNum(data.total_addresses),
          totalBlocks: toNum(data.total_blocks),
          totalTransactions: toNum(data.total_transactions),
          transactionsToday: toNum(data.transactions_today),
          fetchedAt: new Date().toISOString(),
          source: `${base}/stats`,
        },
      };
    },
    bypassCache
  );
}

export async function getQmsBackendVersion(): Promise<string | null> {
  const base = getExplorerApiBase();
  try {
    return await cachedFetch(`explorer:version:${base}`, 300_000, async () => {
      const { data } = await fetchJsonWithRetry<{ backend_version?: string }>(
        `${base}/config/backend-version`,
        { timeoutMs: 5000, maxRetries: 1 }
      );
      return data.backend_version ?? null;
    });
  } catch {
    return null;
  }
}

export async function getQmsRecentBlocks(
  options: { pages?: number; startBlockNumber?: number; bypassCache?: boolean } = {}
): Promise<{ blocks: QmsBlockRecord[]; nextBlockNumber: number | null; pagesFetched: number }> {
  const base = getExplorerApiBase();
  const pages = Math.max(1, Math.min(3, options.pages ?? 1));
  const startKey = options.startBlockNumber ?? "head";

  return cachedFetch(
    `explorer:blocks:${base}:${pages}:${startKey}`,
    10000,
    async () => {
      const collected: QmsBlockRecord[] = [];
      let cursor: number | undefined = options.startBlockNumber;
      let pagesFetched = 0;

      for (let i = 0; i < pages; i++) {
        const qs = new URLSearchParams({ type: "block" });
        if (cursor !== undefined) {
          qs.set("block_number", String(cursor));
        }
        const { data } = await fetchJsonWithRetry<RawBlocksPage>(`${base}/blocks?${qs.toString()}`, {
          timeoutMs: 9000,
          maxRetries: 2,
        });
        pagesFetched += 1;
        if (!Array.isArray(data.items) || data.items.length === 0) break;

        for (const item of data.items) {
          collected.push(normalizeExplorerBlock(item));
        }

        const nextCursor = data.next_page_params?.block_number;
        if (typeof nextCursor === "number" && nextCursor > 0) {
          cursor = nextCursor;
        } else {
          break;
        }
      }

      // Deduplicate by height
      const seen = new Map<number, QmsBlockRecord>();
      for (const blk of collected) {
        if (!seen.has(blk.height)) seen.set(blk.height, blk);
      }

      return {
        blocks: attachBlockIntervals(Array.from(seen.values())),
        nextBlockNumber: cursor ?? null,
        pagesFetched,
      };
    },
    options.bypassCache
  );
}

export async function getQmsBlockDetail(
  heightOrHash: string | number,
  bypassCache = false
): Promise<{ block: QmsBlockRecord; withdrawals: QmsWithdrawalItem[] }> {
  const base = getExplorerApiBase();
  const safeId = encodeURIComponent(String(heightOrHash).trim());

  return cachedFetch(
    `explorer:block:${base}:${safeId}`,
    15000,
    async () => {
      const [blockRes, withdrawalsRes] = await Promise.allSettled([
        fetchJsonWithRetry<RawBlockItem>(`${base}/blocks/${safeId}`, { timeoutMs: 9000, maxRetries: 2 }),
        fetchJsonWithRetry<{ items: RawWithdrawal[] }>(`${base}/blocks/${safeId}/withdrawals`, {
          timeoutMs: 8000,
          maxRetries: 1,
        }),
      ]);

      if (blockRes.status !== "fulfilled") {
        throw blockRes.reason;
      }

      const block = normalizeExplorerBlock(blockRes.value.data);
      const withdrawals: QmsWithdrawalItem[] =
        withdrawalsRes.status === "fulfilled" && Array.isArray(withdrawalsRes.value.data.items)
          ? withdrawalsRes.value.data.items.map((w) => ({
              index: w.index,
              blockNumber: w.block_number ?? block.height,
              validatorIndex: w.validator_index ?? 0,
              receiver: w.receiver?.hash ?? "",
              amountWei: w.amount,
              amountQms: weiToQms(w.amount, 6),
              timestamp: w.timestamp ?? block.timestamp,
            }))
          : [];

      return { block, withdrawals };
    },
    bypassCache
  );
}

export async function getQmsBlockTransactions(
  heightOrHash: string | number
): Promise<QmsTxSummary[]> {
  const base = getExplorerApiBase();
  const safeId = encodeURIComponent(String(heightOrHash).trim());

  return cachedFetch(`explorer:block-txs:${base}:${safeId}`, 30000, async () => {
    const { data } = await fetchJsonWithRetry<{ items: RawTx[] }>(
      `${base}/blocks/${safeId}/transactions`,
      { timeoutMs: 9000, maxRetries: 1 }
    );
    if (!Array.isArray(data.items)) return [];
    return data.items.map((tx) => ({
      hash: tx.hash,
      method: tx.method ?? null,
      from: tx.from?.hash ?? "",
      to: tx.to?.hash ?? null,
      valueQms: weiToQms(tx.value, 6),
      gasUsed: tx.gas_used ?? null,
      feeQms: tx.fee?.value ? weiToQms(tx.fee.value, 8) : null,
      status: tx.status ?? "unknown",
      finality: tx.finality ?? null,
      timestamp: tx.timestamp ?? null,
      type: tx.type ?? null,
    }));
  });
}

export async function getQmsDailyTransactions(bypassCache = false): Promise<QmsDailyTxPoint[]> {
  const base = getExplorerApiBase();
  return cachedFetch(
    `explorer:chart-tx:${base}`,
    60000,
    async () => {
      const { data } = await fetchJsonWithRetry<{
        chart_data?: Array<{ date: string; transactions_count: number | string }>;
      }>(`${base}/stats/charts/transactions`, { timeoutMs: 9000, maxRetries: 2 });

      if (!Array.isArray(data.chart_data)) return [];
      return data.chart_data
        .map((pt) => ({
          date: pt.date,
          transactionsCount: Number(pt.transactions_count),
        }))
        .filter((pt) => pt.date && Number.isFinite(pt.transactionsCount))
        .sort((a, b) => a.date.localeCompare(b.date));
    },
    bypassCache
  );
}

export async function getQmsAddressDetail(address: string): Promise<QmsAddressDetail> {
  const base = getExplorerApiBase();
  const safeAddr = encodeURIComponent(address.trim());
  return cachedFetch(`explorer:addr:${base}:${safeAddr}`, 20000, async () => {
    const { data } = await fetchJsonWithRetry<{
      hash: string;
      coin_balance?: string | null;
      block_number_balance_updated_at?: number | null;
      is_contract?: boolean;
      is_verified?: boolean;
      has_validated_blocks?: boolean;
      has_beacon_chain_withdrawals?: boolean;
      name?: string | null;
      transactions_count?: number | null;
    }>(`${base}/addresses/${safeAddr}`, { timeoutMs: 8000, maxRetries: 1 });

    return {
      hash: data.hash,
      coinBalanceQms: weiToQms(data.coin_balance, 4),
      blockNumberUpdatedAt: data.block_number_balance_updated_at ?? null,
      isContract: Boolean(data.is_contract),
      isVerified: Boolean(data.is_verified),
      hasValidatedBlocks: Boolean(data.has_validated_blocks),
      hasWithdrawals: Boolean(data.has_beacon_chain_withdrawals),
      name: data.name ?? null,
      txCount: data.transactions_count ?? null,
    };
  });
}

export async function getQmsRecentWithdrawals(bypassCache = false): Promise<QmsWithdrawalItem[]> {
  const base = getExplorerApiBase();
  return cachedFetch(
    `explorer:withdrawals:${base}`,
    15000,
    async () => {
      const { data } = await fetchJsonWithRetry<{ items: RawWithdrawal[] }>(`${base}/withdrawals`, {
        timeoutMs: 8000,
        maxRetries: 1,
      });
      if (!Array.isArray(data.items)) return [];
      return data.items.slice(0, 30).map((w) => ({
        index: w.index,
        blockNumber: w.block_number ?? null,
        validatorIndex: w.validator_index ?? 0,
        receiver: w.receiver?.hash ?? "",
        amountWei: w.amount,
        amountQms: weiToQms(w.amount, 6),
        timestamp: w.timestamp ?? null,
      }));
    },
    bypassCache
  );
}

interface RawSmartContractItem {
  address?: {
    hash?: string;
    name?: string | null;
    proxy_type?: string | null;
  } | null;
  name?: string | null;
  compiler_version?: string | null;
  language?: string | null;
  optimization_enabled?: boolean;
  license_type?: string | null;
  transactions_count?: number | string | null;
  coin_balance?: string | null;
  verified_at?: string | null;
}

export async function getQmsSmartContracts(bypassCache = false): Promise<QmsSmartContractSummary[]> {
  const base = getExplorerApiBase();
  return cachedFetch(
    `explorer:smart-contracts:${base}`,
    45000,
    async () => {
      const { data } = await fetchJsonWithRetry<{ items?: RawSmartContractItem[] }>(
        `${base}/smart-contracts`,
        { timeoutMs: 9000, maxRetries: 1 }
      );
      if (!Array.isArray(data.items)) return [];
      return data.items
        .filter((c) => Boolean(c.address?.hash))
        .map((c) => ({
          address: c.address?.hash ?? "",
          name: c.name || c.address?.name || null,
          compilerVersion: c.compiler_version ?? null,
          language: c.language ?? null,
          optimizationEnabled: Boolean(c.optimization_enabled),
          licenseType: c.license_type && c.license_type !== "none" ? c.license_type : null,
          txCount: Number(c.transactions_count ?? 0) || 0,
          coinBalanceQms: weiToQms(c.coin_balance, 4),
          verifiedAt: c.verified_at ?? null,
          isProxy: Boolean(c.address?.proxy_type),
        }));
    },
    bypassCache
  );
}

/**
 * Fetches individual block details for up to 6 recent finalized blocks to retrieve
 * exact per-block reward_breakdown (omitted by QMSscan's bulk /blocks endpoint).
 */
export async function getQmsRewardSamples(
  count = 6,
  bypassCache = false
): Promise<QmsRewardSampleItem[]> {
  const base = getExplorerApiBase();
  const limit = Math.max(2, Math.min(8, count));
  return cachedFetch(
    `explorer:reward-samples:${base}:${limit}`,
    30000,
    async () => {
      const { blocks } = await getQmsRecentBlocks({ pages: 1, bypassCache });
      const finalizedHeights = blocks
        .filter((b) => b.finality === "finalized")
        .slice(0, limit)
        .map((b) => b.height);

      const results = await Promise.allSettled(
        finalizedHeights.map((h) => getQmsBlockDetail(h, bypassCache))
      );

      const samples: QmsRewardSampleItem[] = [];
      for (const r of results) {
        if (r.status !== "fulfilled") continue;
        const b = r.value.block;
        if (!b.rewardBreakdown) continue;
        samples.push({
          height: b.height,
          timestamp: b.timestamp,
          miner: b.miner,
          minerQms: b.rewardBreakdown.minerQms,
          proofQms: b.rewardBreakdown.finalizationProofQms,
          finalizationQms: b.rewardBreakdown.finalizationQms,
          burntQms: b.rewardBreakdown.burntQms,
        });
      }

      return samples.sort((a, b) => a.height - b.height);
    },
    bypassCache
  );
}
