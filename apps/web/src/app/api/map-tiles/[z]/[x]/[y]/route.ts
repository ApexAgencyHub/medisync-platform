import { NextResponse } from "next/server";

const TILE_TIMEOUT_MS = 1800;
const MAX_TILE_BYTES = 2 * 1024 * 1024;
const MAX_TILE_CACHE_ENTRIES = 1200;
const MAX_TILE_CACHE_BYTES = 24 * 1024 * 1024;
const TILE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const TILE_RATE_WINDOW_MS = 60_000;
const TILE_RATE_MAX_REQUESTS = 360;

interface ResolvedTilePayload {
  body: ArrayBuffer;
  contentType: string;
  origin: string;
}

interface CachedTileEntry {
  body: ArrayBuffer;
  contentType: string;
  origin: string;
  byteLength: number;
  expiresAtMs: number;
}

const tileLruCache = new Map<string, CachedTileEntry>();
let cachedTileBytes = 0;
const inFlightTiles = new Map<string, Promise<ResolvedTilePayload | null>>();
const tileIpWindow = new Map<string, { count: number; resetAtMs: number }>();

function checkTileRateLimit(request: Request): number | null {
  const fwd = request.headers.get("x-forwarded-for");
  const ip =
    (fwd ? fwd.split(",")[0]?.trim() : null) ??
    request.headers.get("x-real-ip")?.trim() ??
    "local";
  const nowMs = Date.now();
  const existing = tileIpWindow.get(ip);
  if (!existing || existing.resetAtMs <= nowMs) {
    if (tileIpWindow.size > 2000) tileIpWindow.clear();
    tileIpWindow.set(ip, { count: 1, resetAtMs: nowMs + TILE_RATE_WINDOW_MS });
    return null;
  }
  existing.count += 1;
  if (existing.count > TILE_RATE_MAX_REQUESTS) {
    return Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000));
  }
  return null;
}

function buildTileUpstreamUrl(
  layer: "base" | "labels",
  z: number,
  x: number,
  y: number,
): { origin: string; url: string } {
  const customTemplate =
    layer === "labels"
      ? process.env.MAP_TILE_LABELS_URL_TEMPLATE?.trim()
      : process.env.MAP_TILE_URL_TEMPLATE?.trim();
  const apiKey = process.env.MAP_TILE_API_KEY?.trim() ?? "";

  if (customTemplate) {
    const resolved = customTemplate
      .replaceAll("{z}", String(z))
      .replaceAll("{x}", String(x))
      .replaceAll("{y}", String(y))
      .replaceAll("{apiKey}", encodeURIComponent(apiKey));
    return { origin: "configured-tile-provider", url: resolved };
  }

  return layer === "labels"
    ? {
        origin: "esri-light-gray-labels",
        url: `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/${z}/${y}/${x}`,
      }
    : {
        origin: "esri-light-gray-base",
        url: `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/${z}/${y}/${x}`,
      };
}

function deleteCachedTile(key: string): void {
  const existing = tileLruCache.get(key);
  if (!existing) return;
  tileLruCache.delete(key);
  cachedTileBytes = Math.max(0, cachedTileBytes - existing.byteLength);
}

function storeCachedTile(key: string, entry: CachedTileEntry): void {
  if (entry.byteLength <= 0 || entry.byteLength > MAX_TILE_CACHE_BYTES) {
    return;
  }
  if (tileLruCache.has(key)) {
    deleteCachedTile(key);
  }
  while (
    tileLruCache.size >= MAX_TILE_CACHE_ENTRIES ||
    cachedTileBytes + entry.byteLength > MAX_TILE_CACHE_BYTES
  ) {
    const oldestKey = tileLruCache.keys().next().value;
    if (!oldestKey) break;
    deleteCachedTile(oldestKey);
  }
  tileLruCache.set(key, entry);
  cachedTileBytes += entry.byteLength;
}

function readCachedTile(key: string, nowMs: number): CachedTileEntry | null {
  const hit = tileLruCache.get(key);
  if (!hit) return null;
  if (hit.expiresAtMs <= nowMs) {
    deleteCachedTile(key);
    return null;
  }
  // Refresh LRU recency
  tileLruCache.delete(key);
  tileLruCache.set(key, hit);
  return hit;
}

function parseIntCoord(raw: string): number | null {
  const cleaned = raw.trim().replace(/\.png$/i, "");
  if (!/^-?\d+$/.test(cleaned)) {
    return null;
  }
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ z: string; x: string; y: string }> },
): Promise<Response> {
  const retryAfterSec = checkTileRateLimit(request);
  if (retryAfterSec !== null) {
    return NextResponse.json(
      { error: "TILE_RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
    );
  }

  const { z: rawZ, x: rawX, y: rawY } = await context.params;
  const { searchParams } = new URL(request.url);
  const layerParam = searchParams.get("layer");
  const versionParam = searchParams.get("v");
  const layer: "base" | "labels" = layerParam === "labels" ? "labels" : "base";

  const parsedZ = parseIntCoord(rawZ);
  const parsedX = parseIntCoord(rawX);
  const parsedY = parseIntCoord(rawY);

  const safeZ = parsedZ === null ? 12 : Math.max(1, Math.min(16, parsedZ));
  const worldTiles = Math.pow(2, safeZ);
  const safeX =
    parsedX === null
      ? 0
      : ((parsedX % worldTiles) + worldTiles) % worldTiles;
  const safeY =
    parsedY === null
      ? 0
      : Math.max(0, Math.min(worldTiles - 1, parsedY));

  const cacheControlHeader = versionParam
    ? "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000, immutable"
    : "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000";

  const tileKey = `${layer}:${safeZ}/${safeX}/${safeY}`;
  const cachedHit = readCachedTile(tileKey, Date.now());
  if (cachedHit) {
    return new Response(cachedHit.body, {
      status: 200,
      headers: {
        "Content-Type": cachedHit.contentType,
        "Cache-Control": cacheControlHeader,
        "X-Tile-Origin": cachedHit.origin,
        "X-Tile-Cache": "HIT",
      },
    });
  }

  let pending = inFlightTiles.get(tileKey);
  if (!pending) {
    pending = (async (): Promise<ResolvedTilePayload | null> => {
      const source = buildTileUpstreamUrl(layer, safeZ, safeX, safeY);

      try {
        const upstream = await fetch(source.url, {
          signal: AbortSignal.timeout(TILE_TIMEOUT_MS),
          headers: {
            "User-Agent": "MediSyncGlobal/1.0 (clinical-map-tiles)",
            Accept: "image/png,image/jpeg,image/webp,image/*;q=0.8",
          },
          next: { revalidate: 86400 },
        });

        const contentType = upstream.headers.get("content-type") ?? "";
        const contentLen = Number(upstream.headers.get("content-length") ?? "0");
        if (
          upstream.ok &&
          contentType.startsWith("image/") &&
          (!Number.isFinite(contentLen) || contentLen <= MAX_TILE_BYTES)
        ) {
          const buffer = await upstream.arrayBuffer();
          if (buffer.byteLength > 0 && buffer.byteLength <= MAX_TILE_BYTES) {
            storeCachedTile(tileKey, {
              body: buffer,
              contentType,
              origin: source.origin,
              byteLength: buffer.byteLength,
              expiresAtMs: Date.now() + TILE_CACHE_TTL_MS,
            });
            return {
              body: buffer,
              contentType,
              origin: source.origin,
            };
          }
        }
      } catch {
        // Surface upstream failure cleanly
      }

      return null;
    })();
    inFlightTiles.set(tileKey, pending);
    pending.finally(() => {
      if (inFlightTiles.get(tileKey) === pending) {
        inFlightTiles.delete(tileKey);
      }
    });
  }

  const resolved = await pending;
  if (!resolved) {
    return NextResponse.json(
      { error: "MAP_TILE_UPSTREAM_UNAVAILABLE" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  return new Response(resolved.body, {
    status: 200,
    headers: {
      "Content-Type": resolved.contentType,
      "Cache-Control": cacheControlHeader,
      "X-Tile-Origin": resolved.origin,
      "X-Tile-Cache": "MISS",
    },
  });
}
