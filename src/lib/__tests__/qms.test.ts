import { describe, expect, it } from "vitest";
import {
  csvEscape,
  decodeExtraDataAscii,
  hexToNumber,
  isValidEvmAddress,
  isValidTxOrBlockHash,
  weiToGwei,
  weiToQms,
} from "@/lib/qms/format";
import { computeBackoffDelay, sanitizeRpcEndpoint } from "@/lib/qms/http";
import { normalizeRpcBlock } from "@/lib/qms/rpc";
import { attachBlockIntervals, normalizeExplorerBlock } from "@/lib/qms/explorer";
import { deriveMinerProfiles, summarizeBlockSample } from "@/lib/qms/analytics";

describe("QMS format utilities", () => {
  it("converts wei strings accurately to QMS", () => {
    expect(weiToQms("34663942663000000000", 4)).toBeCloseTo(34.6639, 4);
    expect(weiToQms("0")).toBe(0);
    expect(weiToQms(null)).toBe(0);
  });

  it("converts wei to gwei", () => {
    expect(weiToGwei("100000000")).toBe(0.1);
    expect(weiToGwei("1000000000")).toBe(1);
    expect(weiToGwei(null)).toBeNull();
  });

  it("parses hex numbers and decodes extraData ASCII", () => {
    expect(hexToNumber("0x4c18")).toBe(19480);
    expect(hexToNumber("0x28c70")).toBe(167024);
    expect(decodeExtraDataAscii("0x726574682f76322e31312e302f6c696e7578")).toBe("reth/v2.11.0/linux");
  });

  it("validates EVM addresses and hashes", () => {
    expect(isValidEvmAddress("0x0000000000000000000000000000000000000101")).toBe(true);
    expect(isValidEvmAddress("0x1234")).toBe(false);
    expect(
      isValidTxOrBlockHash("0x3e090f21704cc81c0ef92c0c83e131e8ac607f692609a96d069d2f5296d7e11c")
    ).toBe(true);
    expect(isValidTxOrBlockHash("0xdead")).toBe(false);
  });

  it("escapes CSV values safely", () => {
    expect(csvEscape("simple")).toBe("simple");
    expect(csvEscape('a, "b"')).toBe('"a, ""b"""');
  });
});

describe("QMS HTTP helpers", () => {
  it("respects Retry-After header and caps exponential backoff", () => {
    expect(computeBackoffDelay(0, 300, "2")).toBe(2000);
    expect(computeBackoffDelay(10, 300)).toBeLessThanOrEqual(6000);
  });

  it("sanitizes custom RPC overrides against disallowed hosts", () => {
    expect(sanitizeRpcEndpoint("https://evil.example.com/rpc")).toBe(
      "https://rpc.testnet.qms.finance"
    );
    expect(sanitizeRpcEndpoint("http://rpc.testnet.qms.finance")).toBe(
      "https://rpc.testnet.qms.finance"
    );
    expect(sanitizeRpcEndpoint("https://qms-testnet.drpc.org")).toBe(
      "https://qms-testnet.drpc.org"
    );
    expect(sanitizeRpcEndpoint("http://localhost:8545")).toBe("http://localhost:8545");
  });
});

describe("QMS block normalization and analytics", () => {
  it("normalizes an RPC block correctly", () => {
    const blk = normalizeRpcBlock({
      number: "0x28c70",
      hash: "0xabc",
      parentHash: "0xdef",
      timestamp: "0x6b268c07",
      miner: "0x0000000000000000000000000000000000000101",
      gasLimit: "0x2255100",
      gasUsed: "0x15814b",
      transactions: ["0x1", "0x2"],
      withdrawals: [{}],
      extraData: "0x72657468",
    });
    expect(blk).not.toBeNull();
    expect(blk?.number).toBe(167024);
    expect(blk?.txCount).toBe(2);
    expect(blk?.withdrawalsCount).toBe(1);
    expect(blk?.extraDataAscii).toBe("reth");
  });

  it("normalizes explorer blocks, attaches intervals, and computes miner sample stats", () => {
    const rawBlocks = [
      {
        height: 102,
        hash: "0x102",
        parent_hash: "0x101",
        timestamp: "2026-12-19T13:53:20.000Z",
        finality: "unfinalized",
        difficulty: "0",
        miner: { hash: "0xA" },
        transactions_count: 5,
        gas_limit: "36000000",
        gas_used: "1000000",
        gas_used_percentage: 2.78,
      },
      {
        height: 101,
        hash: "0x101",
        parent_hash: "0x100",
        timestamp: "2026-12-19T13:53:10.000Z",
        finality: "finalized",
        difficulty: "7420",
        miner: { hash: "0xB" },
        transactions_count: 10,
        gas_limit: "36000000",
        gas_used: "2000000",
        gas_used_percentage: 5.56,
        reward_breakdown: {
          miner: "34000000000000000000",
          finalization_proof: "2000000000000000000",
          finalization: "0",
          burnt: "12000000000000000000",
        },
        rewards: [{ reward: "36000000000000000000", type: "Miner Reward" }],
      },
      {
        height: 100,
        hash: "0x100",
        parent_hash: "0x099",
        timestamp: "2026-12-19T13:53:00.000Z",
        finality: "finalized",
        difficulty: "7410",
        miner: { hash: "0xB" },
        transactions_count: 8,
        gas_limit: "36000000",
        gas_used: "1500000",
        gas_used_percentage: 4.17,
      },
    ];

    const blocks = attachBlockIntervals(rawBlocks.map(normalizeExplorerBlock));
    expect(blocks[0].blockIntervalSec).toBe(10);
    expect(blocks[1].blockIntervalSec).toBe(10);
    expect(blocks[2].blockIntervalSec).toBeNull();
    expect(blocks[0].difficultyIndexed).toBe(false);
    expect(blocks[1].rewardBreakdown?.minerQms).toBe(34);
    expect(blocks[1].rewardBreakdown?.burntQms).toBe(12);

    const miners = deriveMinerProfiles(blocks);
    expect(miners).toHaveLength(2);
    expect(miners[0].address).toBe("0xB");
    expect(miners[0].blocksInSample).toBe(2);
    expect(miners[0].avgDifficulty).toBe(7415);

    const summary = summarizeBlockSample(blocks);
    expect(summary.blocksSampled).toBe(3);
    expect(summary.avgDifficulty).toBe(7415);
    expect(summary.avgIntervalSec).toBe(10);
  });

  it("handles empty inputs and non-adjacent blocks safely", () => {
    expect(deriveMinerProfiles([])).toEqual([]);
    expect(summarizeBlockSample([]).avgDifficulty).toBeNull();
    const gap = attachBlockIntervals([
      normalizeExplorerBlock({
        height: 200,
        hash: "0x200",
        parent_hash: "0x199",
        timestamp: "2026-12-29T19:00:20.000Z",
        difficulty: "0",
      }),
      normalizeExplorerBlock({
        height: 195,
        hash: "0x195",
        parent_hash: "0x194",
        timestamp: "2026-12-29T18:59:20.000Z",
        difficulty: "0",
      }),
    ]);
    expect(gap[0].blockIntervalSec).toBeNull();
    expect(gap[1].blockIntervalSec).toBeNull();
    const miners = deriveMinerProfiles(gap);
    expect(miners[0].avgDifficulty).toBeNull();
  });
});
