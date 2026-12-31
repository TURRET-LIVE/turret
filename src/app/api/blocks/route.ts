// The last X Layer blocks and how full each one was, for the pulse on the Live page. One small call to a public
// endpoint every few seconds, shared by all visitors, and only while someone is looking.
export const dynamic = "force-dynamic";

const own = (process.env.XLAYER_RPC ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const RPCS = own.length ? own : ["https://rpc.xlayer.tech", "https://xlayerrpc.okx.com"];
const TTL_MS = 2500, STALE_MS = 60_000;

type Blocks = { first: number; full: number[] };
let value: Blocks | null = null, goodAt = 0, triedAt = 0, inflight: Promise<void> | null = null;

async function load(): Promise<void> {
  for (const url of RPCS) {
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_feeHistory", params: ["0x30", "latest", []] }),
        signal: AbortSignal.timeout(4000),
        cache: "no-store",
      });
      const h = (await r.json()).result as { oldestBlock: string; gasUsedRatio: number[] } | undefined;
      const first = Number.parseInt(h?.oldestBlock ?? "", 16);
      if (!h || !Number.isFinite(first) || !Array.isArray(h.gasUsedRatio)) continue;
      value = { first, full: h.gasUsedRatio.map((x) => Math.round(Number(x) * 1000) / 10) };
      goodAt = Date.now();
      return;
    } catch { /* try the next endpoint */ }
  }
}

export async function GET() {
  if (Date.now() - triedAt >= TTL_MS) {
    inflight ??= load().finally(() => { triedAt = Date.now(); inflight = null; });
    await inflight;
  }
  return Response.json(Date.now() - goodAt < STALE_MS ? value : null, { headers: { "cache-control": "no-store" } });
}
