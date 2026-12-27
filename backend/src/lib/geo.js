const rad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in metres between two {latitude, longitude} points. */
export function distanceM(a, b) {
  const h = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2
    + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Bounding box used as a cheap, indexed database filter before the exact distance check. */
export function boundingBox({ latitude, longitude }, radiusM) {
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.max(0.01, Math.cos(rad(latitude))));
  return {
    latitude: { gte: latitude - dLat, lte: latitude + dLat },
    longitude: { gte: longitude - dLng, lte: longitude + dLng },
  };
}

/**
 * Groups points whose distance to the cluster centre is within radiusM.
 * Centre-based (not chain-based), so a long street cannot merge into one giant cluster.
 */
export function clusterPoints(points, radiusM) {
  const clusters = [];
  for (const p of points) {
    let best = null;
    let bestD = radiusM;
    for (const c of clusters) {
      const d = distanceM(p, c);
      if (d <= bestD) { best = c; bestD = d; }
    }
    if (best) {
      best.items.push(p);
      const n = best.items.length;
      best.latitude += (p.latitude - best.latitude) / n;
      best.longitude += (p.longitude - best.longitude) / n;
    } else {
      clusters.push({ latitude: p.latitude, longitude: p.longitude, items: [p] });
    }
  }
  return clusters;
}
