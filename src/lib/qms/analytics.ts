/**
 * Pure local analytics functions derived strictly from verified QMS blocks.
 * All metrics produced here are labeled "Computed from live sample" in the UI.
 */

import type { QmsBlockRecord, QmsMinerSampleProfile } from "./types";

export function deriveMinerProfiles(blocks: QmsBlockRecord[]): QmsMinerSampleProfile[] {
  if (blocks.length === 0) return [];

  const grouped = new Map<string, QmsBlockRecord[]>();
  for (const blk of blocks) {
    const key = blk.miner || "unknown";
    const list = grouped.get(key) ?? [];
    list.push(blk);
    grouped.set(key, list);
  }

  const totalBlocks = blocks.length;
  const profiles: QmsMinerSampleProfile[] = [];

  for (const [address, minerBlocks] of grouped.entries()) {
    const sorted = [...minerBlocks].sort((a, b) => b.height - a.height);
    const diffs = sorted.filter((b) => b.difficultyIndexed).map((b) => b.difficulty);
    const intervals = sorted
      .map((b) => b.blockIntervalSec)
      .filter((v): v is number => v !== null && Number.isFinite(v));

    let totalGas = 0n;
    for (const b of sorted) {
      try {
        totalGas += BigInt(b.gasUsed || "0");
      } catch {
        // ignore invalid gas string
      }
    }

    const rewardValues = sorted
      .map((b) => b.rewardTotalQms)
      .filter((v): v is number => v !== null && Number.isFinite(v));

    profiles.push({
      address,
      blocksInSample: sorted.length,
      blockSharePct: Number(((sorted.length / totalBlocks) * 100).toFixed(1)),
      finalizedBlocks: sorted.filter((b) => b.finality === "finalized").length,
      unfinalizedBlocks: sorted.filter((b) => b.finality === "unfinalized").length,
      avgDifficulty:
        diffs.length > 0
          ? Number((diffs.reduce((s, n) => s + n, 0) / diffs.length).toFixed(1))
          : null,
      minDifficulty: diffs.length > 0 ? Math.min(...diffs) : null,
      maxDifficulty: diffs.length > 0 ? Math.max(...diffs) : null,
      avgIntervalSec:
        intervals.length > 0
          ? Number((intervals.reduce((s, n) => s + n, 0) / intervals.length).toFixed(2))
          : null,
      totalGasUsed: totalGas.toString(),
      avgGasUsedPct: Number(
        (sorted.reduce((s, b) => s + b.gasUsedPct, 0) / sorted.length).toFixed(2)
      ),
      totalTxIncluded: sorted.reduce((s, b) => s + b.txCount, 0),
      latestBlockHeight: sorted[0].height,
      latestBlockTime: sorted[0].timestamp,
      firstBlockHeight: sorted[sorted.length - 1].height,
      estimatedRewardQms:
        rewardValues.length > 0
          ? Number(rewardValues.reduce((s, n) => s + n, 0).toFixed(4))
          : null,
      rewardsSampledBlocks: rewardValues.length,
    });
  }

  // Sort deterministically by sample block count, then address (not a "quality ranking")
  return profiles.sort((a, b) => {
    if (b.blocksInSample !== a.blocksInSample) return b.blocksInSample - a.blocksInSample;
    return a.address.localeCompare(b.address);
  });
}

export function summarizeBlockSample(blocks: QmsBlockRecord[]) {
  if (blocks.length === 0) {
    return {
      blocksSampled: 0,
      fromHeight: null,
      toHeight: null,
      avgDifficulty: null,
      avgIntervalSec: null,
    };
  }
  const heights = blocks.map((b) => b.height);
  const diffs = blocks.filter((b) => b.difficultyIndexed).map((b) => b.difficulty);
  const intervals = blocks
    .map((b) => b.blockIntervalSec)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  return {
    blocksSampled: blocks.length,
    fromHeight: Math.min(...heights),
    toHeight: Math.max(...heights),
    avgDifficulty:
      diffs.length > 0 ? Number((diffs.reduce((s, n) => s + n, 0) / diffs.length).toFixed(1)) : null,
    avgIntervalSec:
      intervals.length > 0
        ? Number((intervals.reduce((s, n) => s + n, 0) / intervals.length).toFixed(2))
        : null,
  };
}
