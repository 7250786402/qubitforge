/**
 * Centralized QMS JSON-RPC client (server-side).
 * Uses only verified standard namespaces exposed by QMS Testnet: eth, net, web3.
 */

import { QMS_TESTNET } from "./constants";
import { decodeExtraDataAscii, hexToBigIntString, hexToNumber, weiToGwei } from "./format";
import { cachedFetch, fetchJsonWithRetry, sanitizeRpcEndpoint } from "./http";
import type { QmsNetworkStatus, QmsRpcBlockSummary } from "./types";

interface JsonRpcResponse<T> {
  jsonrpc: "2.0";
  id: number;
  result?: T;
  error?: { code: number; message: string };
}

interface RawRpcBlock {
  number?: string;
  hash?: string;
  parentHash?: string;
  timestamp?: string;
  miner?: string;
  gasLimit?: string;
  gasUsed?: string;
  baseFeePerGas?: string;
  transactions?: unknown[];
  withdrawals?: unknown[];
  size?: string;
  nonce?: string;
  extraData?: string;
  difficulty?: string;
}

export function getConfiguredRpcUrl(override?: string | null): string {
  return sanitizeRpcEndpoint(override);
}

export async function qmsRpcCall<T>(
  method: string,
  params: unknown[] = [],
  rpcUrlOverride?: string | null
): Promise<{ result: T; latencyMs: number }> {
  const rpcUrl = getConfiguredRpcUrl(rpcUrlOverride);
  const payload = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method,
    params,
  });

  const { data, latencyMs } = await fetchJsonWithRetry<JsonRpcResponse<T>>(rpcUrl, {
    method: "POST",
    body: payload,
    timeoutMs: 8000,
    maxRetries: 2,
    baseDelayMs: 300,
  });

  if (data.error) {
    throw new Error(`RPC ${method} error (${data.error.code}): ${data.error.message}`);
  }
  if (data.result === undefined) {
    throw new Error(`RPC ${method} returned empty result`);
  }
  return { result: data.result, latencyMs };
}

export function normalizeRpcBlock(raw: RawRpcBlock | null | undefined): QmsRpcBlockSummary | null {
  if (!raw || !raw.number || !raw.hash) return null;
  const num = hexToNumber(raw.number);
  const ts = hexToNumber(raw.timestamp);
  if (num === null || ts === null) return null;
  return {
    number: num,
    hash: raw.hash,
    parentHash: raw.parentHash ?? "",
    timestamp: ts,
    miner: raw.miner ?? "",
    gasLimit: hexToBigIntString(raw.gasLimit),
    gasUsed: hexToBigIntString(raw.gasUsed),
    baseFeePerGasWei: raw.baseFeePerGas ? hexToBigIntString(raw.baseFeePerGas) : null,
    txCount: Array.isArray(raw.transactions) ? raw.transactions.length : 0,
    withdrawalsCount: Array.isArray(raw.withdrawals) ? raw.withdrawals.length : 0,
    sizeBytes: hexToNumber(raw.size) ?? 0,
    nonce: raw.nonce ?? "0x0",
    extraDataAscii: decodeExtraDataAscii(raw.extraData),
    difficultyHex: raw.difficulty ?? "0x0",
  };
}

export async function getQmsNetworkStatus(
  options: { rpcUrlOverride?: string | null; bypassCache?: boolean } = {}
): Promise<QmsNetworkStatus> {
  const rpcUrl = getConfiguredRpcUrl(options.rpcUrlOverride);
  const cacheKey = `rpc:status:${rpcUrl}`;

  return cachedFetch(
    cacheKey,
    5000,
    async () => {
      const errors: string[] = [];
      const fetchedAt = new Date().toISOString();

      const [
        chainIdRes,
        netVerRes,
        clientVerRes,
        syncingRes,
        gasPriceRes,
        priorityFeeRes,
        latestRes,
        safeRes,
        finalizedRes,
      ] = await Promise.allSettled([
        qmsRpcCall<string>("eth_chainId", [], rpcUrl),
        qmsRpcCall<string>("net_version", [], rpcUrl),
        qmsRpcCall<string>("web3_clientVersion", [], rpcUrl),
        qmsRpcCall<boolean | Record<string, unknown>>("eth_syncing", [], rpcUrl),
        qmsRpcCall<string>("eth_gasPrice", [], rpcUrl),
        qmsRpcCall<string>("eth_maxPriorityFeePerGas", [], rpcUrl),
        qmsRpcCall<RawRpcBlock>("eth_getBlockByNumber", ["latest", false], rpcUrl),
        qmsRpcCall<RawRpcBlock>("eth_getBlockByNumber", ["safe", false], rpcUrl),
        qmsRpcCall<RawRpcBlock>("eth_getBlockByNumber", ["finalized", false], rpcUrl),
      ]);

      const latencies: number[] = [];
      const recordLatency = (ms: number) => latencies.push(ms);

      let chainIdHex: string | null = null;
      let chainId: number | null = null;
      if (chainIdRes.status === "fulfilled") {
        chainIdHex = chainIdRes.value.result;
        chainId = hexToNumber(chainIdHex);
        recordLatency(chainIdRes.value.latencyMs);
      } else {
        errors.push(`eth_chainId: ${String(chainIdRes.reason?.message ?? chainIdRes.reason)}`);
      }

      const networkVersion = netVerRes.status === "fulfilled" ? netVerRes.value.result : null;
      const clientVersion = clientVerRes.status === "fulfilled" ? clientVerRes.value.result : null;
      const syncing =
        syncingRes.status === "fulfilled"
          ? typeof syncingRes.value.result === "boolean"
            ? syncingRes.value.result
            : true
          : null;

      let gasPriceWei: string | null = null;
      if (gasPriceRes.status === "fulfilled") {
        gasPriceWei = hexToBigIntString(gasPriceRes.value.result);
      }

      let maxPriorityFeeWei: string | null = null;
      if (priorityFeeRes.status === "fulfilled") {
        maxPriorityFeeWei = hexToBigIntString(priorityFeeRes.value.result);
      }

      const latestBlock =
        latestRes.status === "fulfilled" ? normalizeRpcBlock(latestRes.value.result) : null;
      if (latestRes.status === "fulfilled") recordLatency(latestRes.value.latencyMs);
      else errors.push(`latest block: ${String(latestRes.reason?.message ?? latestRes.reason)}`);

      const safeBlock =
        safeRes.status === "fulfilled" ? normalizeRpcBlock(safeRes.value.result) : null;
      const finalizedBlock =
        finalizedRes.status === "fulfilled" ? normalizeRpcBlock(finalizedRes.value.result) : null;

      const avgLatency =
        latencies.length > 0
          ? Math.round(latencies.reduce((sum, n) => sum + n, 0) / latencies.length)
          : null;

      const safeEqualsFinalized =
        safeBlock && finalizedBlock ? safeBlock.number === finalizedBlock.number : null;

      const finalityLagBlocks =
        latestBlock && finalizedBlock ? Math.max(0, latestBlock.number - finalizedBlock.number) : null;

      return {
        connected: chainId !== null && latestBlock !== null,
        chainId,
        chainIdHex,
        networkVersion,
        clientVersion,
        syncing,
        rpcLatencyMs: avgLatency,
        explorerLatencyMs: null,
        explorerBackendVersion: null,
        rpcEndpoint: rpcUrl,
        explorerEndpoint: QMS_TESTNET.explorerUrl,
        wsEndpoint: process.env.QMS_WS_URL || QMS_TESTNET.wsUrl,
        latestBlock,
        safeBlock,
        finalizedBlock,
        safeEqualsFinalized,
        finalityLagBlocks,
        gasPriceWei,
        gasPriceGwei: weiToGwei(gasPriceWei),
        maxPriorityFeeWei,
        fetchedAt,
        errors,
      };
    },
    options.bypassCache
  );
}
