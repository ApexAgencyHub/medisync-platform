const BASE32_ALPHABET = "0123456789bcdefghjkmnpqrstuvwxyz";
const EARTH_RADIUS_KM = 6371;
const DEG_TO_RAD = Math.PI / 180;

export function clampLat(lat: number): number {
  return Math.max(-89.999, Math.min(89.999, lat));
}

export function wrapLng(lng: number): number {
  let res = lng;
  while (res > 180) res -= 360;
  while (res < -180) res += 360;
  return res;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLng = (lng2 - lng1) * DEG_TO_RAD;
  const rLat1 = lat1 * DEG_TO_RAD;
  const rLat2 = lat2 * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Encodes coordinates into a compact Base32 Geohash cell.
 * Precision 5 corresponds to ~4.89km x 4.89km cells around Morocco.
 */
export function encodeGeohash(
  lat: number,
  lng: number,
  precision = 5,
): string {
  const targetLat = clampLat(lat);
  const targetLng = wrapLng(lng);

  let minLat = -90;
  let maxLat = 90;
  let minLng = -180;
  let maxLng = 180;
  let isEven = true;
  let bit = 0;
  let ch = 0;
  let hash = "";

  while (hash.length < precision) {
    if (isEven) {
      const mid = (minLng + maxLng) / 2;
      if (targetLng >= mid) {
        ch |= 1 << (4 - bit);
        minLng = mid;
      } else {
        maxLng = mid;
      }
    } else {
      const mid = (minLat + maxLat) / 2;
      if (targetLat >= mid) {
        ch |= 1 << (4 - bit);
        minLat = mid;
      } else {
        maxLat = mid;
      }
    }
    isEven = !isEven;
    if (bit < 4) {
      bit += 1;
    } else {
      hash += BASE32_ALPHABET[ch] ?? "0";
      bit = 0;
      ch = 0;
    }
  }

  return hash;
}

/**
 * Computes deduplicated Geohash-5 cells covering `(lat, lng)` + `radiusKm`,
 * ordered closest-to-center first and bounded to `maxCells`.
 */
export function getSpatialCellsForArea(
  lat: number,
  lng: number,
  radiusKm: number,
  maxCells = 25,
): string[] {
  const safeLat = clampLat(lat);
  const safeLng = wrapLng(lng);
  const effectiveRadiusKm = Math.max(1, Math.min(55, radiusKm));
  const latDegPerKm = 1 / 111.32;
  const lngDegPerKm =
    1 / (111.32 * Math.max(0.2, Math.cos(safeLat * DEG_TO_RAD)));

  // Pad by half a precision-5 cell (~2.5km) so drivers just inside the border match
  const paddedRadiusKm = effectiveRadiusKm + 2.5;
  const stepLatDeg = 0.032;
  const stepLngDeg = 0.032 / Math.max(0.25, Math.cos(safeLat * DEG_TO_RAD));

  const maxDLat = paddedRadiusKm * latDegPerKm;
  const maxDLng = paddedRadiusKm * lngDegPerKm;

  const cellDistances = new Map<string, number>();
  const centerCell = encodeGeohash(safeLat, safeLng, 5);
  cellDistances.set(centerCell, 0);

  for (let dLat = -maxDLat; dLat <= maxDLat + 1e-6; dLat += stepLatDeg) {
    for (let dLng = -maxDLng; dLng <= maxDLng + 1e-6; dLng += stepLngDeg) {
      const sampleLat = clampLat(safeLat + dLat);
      const sampleLng = wrapLng(safeLng + dLng);
      const distKm = haversineDistanceKm(
        safeLat,
        safeLng,
        sampleLat,
        sampleLng,
      );
      if (distKm > paddedRadiusKm) continue;
      const cell = encodeGeohash(sampleLat, sampleLng, 5);
      const existing = cellDistances.get(cell);
      if (existing === undefined || distKm < existing) {
        cellDistances.set(cell, distKm);
      }
    }
  }

  return Array.from(cellDistances.entries())
    .sort((a, b) => a[1] - b[1])
    .slice(0, maxCells)
    .map(([cell]) => cell);
}
