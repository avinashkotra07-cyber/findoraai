/**
 * Computes cosine similarity between two numeric vectors, clamped to [0, 1].
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length === 0 || vecA.length !== vecB.length) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Math.max(0, Math.min(1, Number((dot / denom).toFixed(4))));
}

/**
 * Computes great-circle distance in kilometers between two lat/lng coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Scores physical proximity and time closeness between a lost and found report.
 */
export function computeSpatiotemporalScore(params: {
  zoneA: { id: string; latitude: number; longitude: number };
  zoneB: { id: string; latitude: number; longitude: number };
  occurredAtA: Date;
  occurredAtB: Date;
}): number {
  const distanceKm =
    params.zoneA.id === params.zoneB.id
      ? 0
      : haversineDistanceKm(
          params.zoneA.latitude,
          params.zoneA.longitude,
          params.zoneB.latitude,
          params.zoneB.longitude
        );

  // Campus-scale decay: 0km -> 1.0, 2km -> ~0.37
  const spatialScore = Math.exp(-distanceKm / 2.0);

  const diffHours =
    Math.abs(params.occurredAtA.getTime() - params.occurredAtB.getTime()) /
    (1000 * 60 * 60);

  // Temporal decay: 0h -> 1.0, 72h -> ~0.5
  const temporalScore = Math.exp(-diffHours / 100);

  return Number((0.55 * spatialScore + 0.45 * temporalScore).toFixed(4));
}

/**
 * Combines semantic similarity, spatiotemporal proximity, and category match.
 */
export function computeOverallConfidence(
  similarityScore: number,
  spatiotemporalScore: number,
  categoryMatch: boolean
): number {
  const catBonus = categoryMatch ? 1 : 0;
  const raw =
    0.6 * similarityScore + 0.25 * spatiotemporalScore + 0.15 * catBonus;
  return Number(Math.max(0, Math.min(1, raw)).toFixed(4));
}
