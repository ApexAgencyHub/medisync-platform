import { NextResponse } from "next/server";

const TILE_SIZE = 256;
const TILE_TIMEOUT_MS = 1800;
const MAX_TILE_BYTES = 2 * 1024 * 1024;
const MAX_TILE_CACHE_ENTRIES = 1200;
const MAX_TILE_CACHE_BYTES = 24 * 1024 * 1024;
const TILE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface ResolvedTilePayload {
  body: ArrayBuffer | string;
  contentType: string;
  origin: string;
  isFallback: boolean;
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
const inFlightTiles = new Map<string, Promise<ResolvedTilePayload>>();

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

function buildFallbackStreetTileSvg(
  z: number,
  x: number,
  y: number,
  layer: "base" | "labels",
): string {
  if (layer === "labels") {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_SIZE}" height="${TILE_SIZE}" viewBox="0 0 ${TILE_SIZE} ${TILE_SIZE}"/>`;
  }

  const seed = Math.abs((z * 73856093) ^ (x * 19349663) ^ (y * 83492791));
  const variant = seed % 5;
  const parkX = 24 + ((seed >> 3) % 120);
  const parkY = 24 + ((seed >> 7) % 120);
  const parkW = 48 + ((seed >> 11) % 52);
  const parkH = 38 + ((seed >> 13) % 44);
  const diagonalShift = ((seed >> 5) % 90) - 45;
  const hasCanal = variant === 2 || variant === 4;
  const hasRoundabout = variant === 1 || variant === 3;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_SIZE}" height="${TILE_SIZE}" viewBox="0 0 ${TILE_SIZE} ${TILE_SIZE}">
  <rect width="${TILE_SIZE}" height="${TILE_SIZE}" fill="#FAFBFD"/>
  <rect x="${parkX}" y="${parkY}" width="${parkW}" height="${parkH}" rx="8" fill="#EEF2F6"/>
  ${
    hasCanal
      ? `<path d="M -20 ${190 + diagonalShift * 0.4} Q 128 ${150 - diagonalShift * 0.3} 276 ${200 + diagonalShift * 0.2}" fill="none" stroke="#E2ECF6" stroke-width="26" stroke-linecap="round"/>`
      : ""
  }
  <g stroke="#E2E8F0" stroke-width="5" fill="none">
    <line x1="64" y1="0" x2="64" y2="256"/>
    <line x1="128" y1="0" x2="128" y2="256"/>
    <line x1="192" y1="0" x2="192" y2="256"/>
    <line x1="0" y1="64" x2="256" y2="64"/>
    <line x1="0" y1="128" x2="256" y2="128"/>
    <line x1="0" y1="192" x2="256" y2="192"/>
  </g>
  <g stroke="#CBD5E1" stroke-width="11" fill="none" stroke-linecap="round">
    <line x1="0" y1="${88 + diagonalShift * 0.3}" x2="256" y2="${96 - diagonalShift * 0.2}"/>
    <line x1="${108 - diagonalShift * 0.25}" y1="0" x2="${122 + diagonalShift * 0.25}" y2="256"/>
  </g>
  <g stroke="#FFFFFF" stroke-width="8" fill="none" stroke-linecap="round">
    <line x1="0" y1="${88 + diagonalShift * 0.3}" x2="256" y2="${96 - diagonalShift * 0.2}"/>
    <line x1="${108 - diagonalShift * 0.25}" y1="0" x2="${122 + diagonalShift * 0.25}" y2="256"/>
  </g>
  ${
    hasRoundabout
      ? `<circle cx="115" cy="92" r="14" fill="#EEF2F6" stroke="#CBD5E1" stroke-width="4"/>`
      : ""
  }
</svg>`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ z: string; x: string; y: string }> },
): Promise<Response> {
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
    pending = (async (): Promise<ResolvedTilePayload> => {
      const source =
        layer === "labels"
          ? {
              origin: "esri-light-gray-labels",
              url: `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/${safeZ}/${safeY}/${safeX}`,
            }
          : {
              origin: "esri-light-gray-base",
              url: `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/${safeZ}/${safeY}/${safeX}`,
            };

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
              isFallback: false,
            };
          }
        }
      } catch {
        // Offline or blocked upstream falls through to Ceramic vector fallback.
      }

      return {
        body: buildFallbackStreetTileSvg(safeZ, safeX, safeY, layer),
        contentType: "image/svg+xml; charset=utf-8",
        origin: "clinical-vector-fallback",
        isFallback: true,
      };
    })();
    inFlightTiles.set(tileKey, pending);
    pending.finally(() => {
      if (inFlightTiles.get(tileKey) === pending) {
        inFlightTiles.delete(tileKey);
      }
    });
  }

  const resolved = await pending;
  if (!resolved.isFallback) {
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

  return new NextResponse(resolved.body as string, {
    status: 200,
    headers: {
      "Content-Type": resolved.contentType,
      "Content-Security-Policy": "sandbox",
      "Cache-Control": "public, max-age=30, no-transform",
      "X-Tile-Origin": resolved.origin,
      "X-Tile-Cache": "FALLBACK",
    },
  });
}
