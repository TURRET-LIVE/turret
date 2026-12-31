export const dynamic = "force-dynamic";

const own = (process.env.XLAYER_RPC ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const RPCS = own.length ? own : ["https://rpc.xlayer.tech", "https://xlayerrpc.okx.com"];
const STALE_MS = 60_000;

function cached<T>(ttl: number, load: () => Promise<T | null>) {
  let value: T | null = null, goodAt = 0, triedAt = 0;
  let inflight: Promise<void> | null = null;
  return async (): Promise<T | null> => {
    if (Date.now() - triedAt >= ttl) {
      inflight ??= load()
        .catch(() => null)
        .then((v) => { triedAt = Date.now(); if (v !== null) { value = v; goodAt = triedAt; } })
        .finally(() => { inflight = null; });
      await inflight;
    }
    return Date.now() - goodAt < STALE_MS ? value : null;
  };
}

async function rpc(method: string): Promise<number | null> {
  for (const url of RPCS) {
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [] }),
        signal: AbortSignal.timeout(4000),
        cache: "no-store",
      });
      const n = Number.parseInt((await r.json()).result, 16);
      if (Number.isFinite(n)) return n;
    } catch { /* try the next endpoint */ }
  }
  return null;
}

const block = cached(2500, () => rpc("eth_blockNumber"));
const gas = cached(10_000, async () => { const wei = await rpc("eth_gasPrice"); return wei === null ? null : wei / 1e9; });
const okb = cached(20_000, async () => {
  const r = await fetch("https://www.okx.com/api/v5/market/ticker?instId=OKB-USDT", { signal: AbortSignal.timeout(4000), cache: "no-store" });
  const v = Number((await r.json()).data?.[0]?.last);
  return v > 0 ? v : null;
});

export async function GET() {
  const [b, g, o] = await Promise.all([block(), gas(), okb()]);
  return Response.json({ block: b, gasGwei: g, okbUsd: o }, { headers: { "cache-control": "no-store" } });
}
