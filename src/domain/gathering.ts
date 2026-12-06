import type {
  EstimateMode,
  Faction,
  GatheringHotspot,
  MapData,
  MapTeleport,
  NeededGatherResource,
  RouteWaypoint,
  ShoppingListItem,
} from './types';

export const RESOURCE_PALETTE = [
  '#38BDF8', // Sky cyan (Odyle / Aether)
  '#F59E0B', // Amber gold (Orichalcum)
  '#F43F5E', // Crimson ruby
  '#A855F7', // Amethyst violet
  '#10B981', // Emerald herb
  '#EC4899', // Rose blossom
  '#FB923C', // Copper/orange
  '#2DD4BF', // Teal
  '#EAB308', // Yellow
  '#818CF8', // Indigo
];

function dist(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.hypot(dx, dy);
}

/**
 * Aggregates all missing gatherable items from the shopping list by their underlying
 * gathering node layer (e.g. Fine/Pure/Radiant Orichalcum Ore -> `orichalcum-ore`).
 */
export function extractNeededGatherResources(
  shoppingList: ShoppingListItem[],
  mode: EstimateMode
): NeededGatherResource[] {
  const byNode = new Map<string, NeededGatherResource>();
  let colorIdx = 0;

  for (const item of shoppingList) {
    if (item.source !== 'gather' || item.isBuyOverride || !item.gatherNodeId) continue;
    const neededQty = item.needed[mode];
    if (neededQty <= 0) continue;

    let group = byNode.get(item.gatherNodeId);
    if (!group) {
      const nodeName = item.name.replace(/^(?:Fine|Pure|Radiant|Fresh)\s+/, '');
      group = {
        nodeId: item.gatherNodeId,
        nodeName,
        totalNeeded: 0,
        items: [],
        color: RESOURCE_PALETTE[colorIdx % RESOURCE_PALETTE.length],
      };
      colorIdx++;
      byNode.set(item.gatherNodeId, group);
    }

    group.totalNeeded += neededQty;
    group.items.push({
      itemId: item.itemId,
      name: item.name,
      needed: neededQty,
    });
  }

  return [...byNode.values()].sort((a, b) => b.totalNeeded - a.totalNeeded);
}

export function findNearestLandmark(
  x: number,
  y: number,
  teleports: MapTeleport[]
): { landmark: MapTeleport | null; distance: number } {
  if (!teleports.length) return { landmark: null, distance: Infinity };
  let best: MapTeleport | null = null;
  let bestDist = Infinity;
  for (const tp of teleports) {
    const d = dist(x, y, tp.x, tp.y);
    if (d < bestDist) {
      bestDist = d;
      best = tp;
    }
  }
  return { landmark: best, distance: Math.round(bestDist) };
}

/**
 * Computes closed-loop tour length (returning from last waypoint back to first).
 */
export function computeLoopLength(points: { x: number; y: number }[]): number {
  if (points.length <= 1) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += dist(a.x, a.y, b.x, b.y);
  }
  return total;
}

/**
 * Generates an optimized closed farming loop over a set of candidate nodes:
 * 1. Downsamples proportionally across resource types if > maxWaypoints so the loop stays readable.
 * 2. Starts from the node closest to the nearest landmark/teleport.
 * 3. Builds a Nearest-Neighbor tour.
 * 4. Applies 2-opt local optimization to untangle crossings and minimize total travel distance.
 */
export function buildOptimizedFarmingLoop(
  nodes: { x: number; y: number; nodeId: string; nodeName: string; color: string }[],
  anchor: { x: number; y: number } | null,
  maxWaypoints = 20
): { route: RouteWaypoint[]; lengthPx: number } {
  if (nodes.length === 0) return { route: [], lengthPx: 0 };

  // Select representative subset if too many nodes in the cluster
  let selected = nodes;
  if (nodes.length > maxWaypoints) {
    const byRes = new Map<string, typeof nodes>();
    for (const n of nodes) {
      const list = byRes.get(n.nodeId) || [];
      list.push(n);
      byRes.set(n.nodeId, list);
    }

    const resKeys = [...byRes.keys()];
    const perResMin = Math.max(1, Math.floor(maxWaypoints / resKeys.length));
    const picked: typeof nodes = [];

    for (const rk of resKeys) {
      const list = byRes.get(rk)!;
      // Sort by distance from anchor/centroid to pick tight core nodes evenly
      const cx = list.reduce((s, p) => s + p.x, 0) / list.length;
      const cy = list.reduce((s, p) => s + p.y, 0) / list.length;
      const sorted = [...list].sort((a, b) => dist(a.x, a.y, cx, cy) - dist(b.x, b.y, cx, cy));
      const quota = Math.min(sorted.length, perResMin + (picked.length < maxWaypoints ? 1 : 0));
      const step = sorted.length / quota;
      for (let i = 0; i < quota && picked.length < maxWaypoints; i++) {
        picked.push(sorted[Math.min(sorted.length - 1, Math.floor(i * step))]);
      }
    }
    selected = picked;
  }

  // Pick start index closest to nearest landmark/teleport
  let startIdx = 0;
  if (anchor) {
    let bestD = Infinity;
    for (let i = 0; i < selected.length; i++) {
      const d = dist(selected[i].x, selected[i].y, anchor.x, anchor.y);
      if (d < bestD) {
        bestD = d;
        startIdx = i;
      }
    }
  }

  // Nearest-Neighbor construction
  const remaining = selected.map((_, idx) => idx);
  const tourIndices: number[] = [remaining.splice(startIdx, 1)[0]];

  while (remaining.length > 0) {
    const last = selected[tourIndices[tourIndices.length - 1]];
    let bestPos = 0;
    let bestD = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const cand = selected[remaining[i]];
      const d = dist(last.x, last.y, cand.x, cand.y);
      if (d < bestD) {
        bestD = d;
        bestPos = i;
      }
    }
    tourIndices.push(remaining.splice(bestPos, 1)[0]);
  }

  // 2-opt local refinement for closed TSP loop (untangles all crossings)
  const n = tourIndices.length;
  if (n >= 4) {
    let improved = true;
    let guard = 0;
    while (improved && guard < 120) {
      improved = false;
      guard++;
      for (let i = 0; i < n - 1; i++) {
        for (let j = i + 2; j < n; j++) {
          if (i === 0 && j === n - 1) continue;
          const a = selected[tourIndices[i]];
          const b = selected[tourIndices[i + 1]];
          const c = selected[tourIndices[j]];
          const d = selected[tourIndices[(j + 1) % n]];
          const currentDist = dist(a.x, a.y, b.x, b.y) + dist(c.x, c.y, d.x, d.y);
          const swappedDist = dist(a.x, a.y, c.x, c.y) + dist(b.x, b.y, d.x, d.y);
          if (swappedDist + 1e-6 < currentDist) {
            // Reverse segment [i+1 .. j]
            let left = i + 1;
            let right = j;
            while (left < right) {
              const tmp = tourIndices[left];
              tourIndices[left] = tourIndices[right];
              tourIndices[right] = tmp;
              left++;
              right--;
            }
            improved = true;
          }
        }
      }
    }
  }

  const route: RouteWaypoint[] = tourIndices.map((idx, order) => ({
    index: order + 1,
    x: selected[idx].x,
    y: selected[idx].y,
    nodeId: selected[idx].nodeId,
    nodeName: selected[idx].nodeName,
    color: selected[idx].color,
  }));

  return {
    route,
    lengthPx: Math.round(computeLoopLength(route)),
  };
}

/**
 * Finds and ranks the best multi-resource gathering hotspots across all eligible faction maps.
 * Each hotspot maximizes the variety of distinct requested resources co-located in a compact area,
 * along with node density and an optimized closed farming loop.
 */
export function computeGatheringHotspots(
  maps: MapData[],
  neededResources: NeededGatherResource[],
  options: {
    faction: Faction;
    includeAbyss: boolean;
    enabledNodeIds?: Set<string>;
    clusterRadius?: number;
    maxHotspotsPerMap?: number;
    maxWaypoints?: number;
  }
): GatheringHotspot[] {
  const clusterRadius = options.clusterRadius ?? 360;
  const maxHotspotsPerMap = options.maxHotspotsPerMap ?? 4;
  const maxWaypoints = options.maxWaypoints ?? 20;

  const activeNeeded = neededResources.filter(
    (r) => !options.enabledNodeIds || options.enabledNodeIds.has(r.nodeId)
  );
  if (activeNeeded.length === 0) return [];

  const eligibleMaps = maps.filter((m) => {
    if (m.faction !== 'both' && m.faction !== options.faction) return false;
    if (m.isAbyss && !options.includeAbyss) return false;
    return true;
  });

  const allHotspots: GatheringHotspot[] = [];

  for (const map of eligibleMaps) {
    // Collect all relevant nodes on this map
    const mapNodes: {
      x: number;
      y: number;
      nodeId: string;
      nodeName: string;
      color: string;
    }[] = [];

    for (const res of activeNeeded) {
      const layer = map.resources[res.nodeId];
      if (!layer || layer.points.length === 0) continue;
      for (const [x, y] of layer.points) {
        mapNodes.push({
          x,
          y,
          nodeId: res.nodeId,
          nodeName: res.nodeName,
          color: res.color,
        });
      }
    }

    if (mapNodes.length === 0) continue;

    // Build spatial grid buckets of size `clusterRadius` for fast O(N) neighborhood lookups
    const cellSize = clusterRadius;
    const grid = new Map<string, number[]>();
    const cellKey = (cx: number, cy: number) => `${cx},${cy}`;

    for (let i = 0; i < mapNodes.length; i++) {
      const cx = Math.floor(mapNodes[i].x / cellSize);
      const cy = Math.floor(mapNodes[i].y / cellSize);
      const key = cellKey(cx, cy);
      const bucket = grid.get(key) || [];
      bucket.push(i);
      grid.set(key, bucket);
    }

    function queryNeighborhood(x: number, y: number, radius: number): number[] {
      const cx = Math.floor(x / cellSize);
      const cy = Math.floor(y / cellSize);
      const r2 = radius * radius;
      const result: number[] = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = grid.get(cellKey(cx + dx, cy + dy));
          if (!bucket) continue;
          for (const idx of bucket) {
            const p = mapNodes[idx];
            const ddx = p.x - x;
            const ddy = p.y - y;
            if (ddx * ddx + ddy * ddy <= r2) {
              result.push(idx);
            }
          }
        }
      }
      return result;
    }

    // Evaluate candidate centers (grid cell centroids + rarer resource nodes so scarce mats are prioritized)
    const candidatePoints: [number, number][] = [];
    const seenCell = new Set<string>();
    for (const n of mapNodes) {
      const gx = Math.floor(n.x / (clusterRadius * 0.45));
      const gy = Math.floor(n.y / (clusterRadius * 0.45));
      const k = `${gx},${gy}`;
      if (!seenCell.has(k)) {
        seenCell.add(k);
        candidatePoints.push([n.x, n.y]);
      }
    }

    interface ScoredCandidate {
      centerX: number;
      centerY: number;
      indices: number[];
      counts: Record<string, number>;
      distinctTypes: number;
      score: number;
    }

    const candidates: ScoredCandidate[] = [];
    for (const [qx, qy] of candidatePoints) {
      const indices = queryNeighborhood(qx, qy, clusterRadius);
      if (indices.length === 0) continue;

      const counts: Record<string, number> = {};
      let sumX = 0;
      let sumY = 0;
      for (const idx of indices) {
        const p = mapNodes[idx];
        counts[p.nodeId] = (counts[p.nodeId] || 0) + 1;
        sumX += p.x;
        sumY += p.y;
      }

      const cx = sumX / indices.length;
      const cy = sumY / indices.length;
      const distinctTypes = Object.keys(counts).length;

      let avgDist = 0;
      for (const idx of indices) {
        avgDist += dist(mapNodes[idx].x, mapNodes[idx].y, cx, cy);
      }
      avgDist /= indices.length;

      // Diversity-weighted log-density score: strongly favors multi-resource overlap + balanced counts
      let logDensity = 0;
      for (const c of Object.values(counts)) {
        logDensity += Math.log(1 + c);
      }
      const score = distinctTypes * 120 + logDensity * 24 - avgDist * 0.045;

      candidates.push({
        centerX: Math.round(cx),
        centerY: Math.round(cy),
        indices,
        counts,
        distinctTypes,
        score,
      });
    }

    candidates.sort((a, b) => b.score - a.score);

    // Non-maximum suppression: pick non-overlapping top hotspots on this map
    const pickedForMap: ScoredCandidate[] = [];
    const minSeparation = clusterRadius * 1.25;

    for (const cand of candidates) {
      if (pickedForMap.length >= maxHotspotsPerMap) break;
      const tooClose = pickedForMap.some(
        (existing) => dist(existing.centerX, existing.centerY, cand.centerX, cand.centerY) < minSeparation
      );
      if (tooClose) continue;
      pickedForMap.push(cand);
    }

    for (let i = 0; i < pickedForMap.length; i++) {
      const c = pickedForMap[i];
      // Re-query around refined centroid for clean circular cluster
      const finalIndices = queryNeighborhood(c.centerX, c.centerY, clusterRadius);
      const clusterNodes = finalIndices.map((idx) => mapNodes[idx]);
      const finalCounts: Record<string, number> = {};
      for (const n of clusterNodes) {
        finalCounts[n.nodeId] = (finalCounts[n.nodeId] || 0) + 1;
      }

      const { landmark, distance } = findNearestLandmark(
        c.centerX,
        c.centerY,
        map.teleports
      );
      const { route, lengthPx } = buildOptimizedFarmingLoop(
        clusterNodes,
        landmark ? { x: landmark.x, y: landmark.y } : { x: c.centerX, y: c.centerY },
        maxWaypoints
      );

      const coveredResourceIds = Object.keys(finalCounts);

      allHotspots.push({
        id: `${map.key}-hotspot-${i + 1}`,
        mapKey: map.key,
        mapName: map.name,
        isAbyss: map.isAbyss,
        rank: 0,
        centerX: c.centerX,
        centerY: c.centerY,
        radius: clusterRadius,
        nearestLandmark: landmark,
        distanceToLandmark: distance,
        coveredResourceIds,
        totalRequestedResourceCount: activeNeeded.length,
        coverageRatio: coveredResourceIds.length / activeNeeded.length,
        nodeCounts: finalCounts,
        totalNodesInCluster: clusterNodes.length,
        score: Math.round(c.score * 10) / 10,
        route,
        routeLengthPx: lengthPx,
      });
    }
  }

  allHotspots.sort((a, b) => b.score - a.score);
  allHotspots.forEach((h, idx) => {
    h.rank = idx + 1;
  });

  return allHotspots;
}
