export const INDEXER_URL = (process.env.TURRET_INDEXER_URL || "http://localhost:5710").replace(/\/+$/, "");
export const SERVER_URL = (process.env.TURRET_SERVER_URL || "http://localhost:5720").replace(/\/+$/, "");
