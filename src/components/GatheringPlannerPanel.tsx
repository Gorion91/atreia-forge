import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Eye,
  Flame,
  MapPin,
  Navigation,
  Route,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  computeGatheringHotspots,
  extractNeededGatherResources,
} from '../domain/gathering';
import type {
  CalculationResult,
  EstimateMode,
  Faction,
  MapData,
  RouteWaypoint,
} from '../domain/types';
import type { Translations } from '../i18n/translations';

interface GatheringPlannerPanelProps {
  t: Translations;
  maps: MapData[];
  result: CalculationResult;
  faction: Faction;
  estimateMode: EstimateMode;
  includeAbyss: boolean;
  onToggleAbyss: (include: boolean) => void;
}

const MAP_SIZE = 4096;
const TILE_GRID = 4; // zoom 2 = 4x4 grid of 256px WebP tiles -> 1024x1024 px scaled across 4096 map space

export function GatheringPlannerPanel({
  t,
  maps,
  result,
  faction,
  estimateMode,
  includeAbyss,
  onToggleAbyss,
}: GatheringPlannerPanelProps) {
  const neededResources = useMemo(
    () => extractNeededGatherResources(result.shoppingList, estimateMode),
    [result.shoppingList, estimateMode]
  );

  const [disabledNodeIds, setDisabledNodeIds] = useState<Set<string>>(new Set());
  const [clusterRadius, setClusterRadius] = useState(360);
  const [maxWaypoints, setMaxWaypoints] = useState(18);
  const [showAllMapNodes, setShowAllMapNodes] = useState(true);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [hoveredWaypoint, setHoveredWaypoint] = useState<RouteWaypoint | null>(null);

  // Interactive pan/zoom viewport state in 4096x4096 map coordinates
  const [viewBox, setViewBox] = useState({ x: 600, y: 600, size: 2800 });
  const dragRef = useRef<{
    dragging: boolean;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  }>({ dragging: false, startClientX: 0, startClientY: 0, startX: 0, startY: 0 });
  const svgRef = useRef<SVGSVGElement>(null);

  const enabledNodeIds = useMemo(() => {
    const s = new Set<string>();
    for (const r of neededResources) {
      if (!disabledNodeIds.has(r.nodeId)) s.add(r.nodeId);
    }
    return s;
  }, [neededResources, disabledNodeIds]);

  const hotspots = useMemo(
    () =>
      computeGatheringHotspots(maps, neededResources, {
        faction,
        includeAbyss,
        enabledNodeIds,
        clusterRadius,
        maxHotspotsPerMap: 4,
        maxWaypoints,
      }),
    [maps, neededResources, faction, includeAbyss, enabledNodeIds, clusterRadius, maxWaypoints]
  );

  const activeHotspot = useMemo(() => {
    if (hotspots.length === 0) return null;
    return hotspots.find((h) => h.id === selectedHotspotId) || hotspots[0];
  }, [hotspots, selectedHotspotId]);

  const activeMap = useMemo(() => {
    if (!activeHotspot) return null;
    return maps.find((m) => m.key === activeHotspot.mapKey) || null;
  }, [maps, activeHotspot]);

  // Smoothly focus camera on active hotspot whenever selection changes
  useEffect(() => {
    if (!activeHotspot) return;
    const span = Math.min(MAP_SIZE, Math.max(960, activeHotspot.radius * 3.4));
    const x = Math.max(0, Math.min(MAP_SIZE - span, activeHotspot.centerX - span / 2));
    const y = Math.max(0, Math.min(MAP_SIZE - span, activeHotspot.centerY - span / 2));
    setViewBox({ x, y, size: span });
  }, [activeHotspot?.id, activeHotspot?.mapKey]);

  const focusActiveHotspot = () => {
    if (!activeHotspot) return;
    const span = Math.min(MAP_SIZE, Math.max(960, activeHotspot.radius * 3.4));
    const x = Math.max(0, Math.min(MAP_SIZE - span, activeHotspot.centerX - span / 2));
    const y = Math.max(0, Math.min(MAP_SIZE - span, activeHotspot.centerY - span / 2));
    setViewBox({ x, y, size: span });
  };

  const zoomBy = (factor: number) => {
    setViewBox((vb) => {
      const nextSize = Math.max(420, Math.min(MAP_SIZE, vb.size * factor));
      const cx = vb.x + vb.size / 2;
      const cy = vb.y + vb.size / 2;
      return {
        size: nextSize,
        x: Math.max(0, Math.min(MAP_SIZE - nextSize, cx - nextSize / 2)),
        y: Math.max(0, Math.min(MAP_SIZE - nextSize, cy - nextSize / 2)),
      };
    });
  };

  // Attach non-passive wheel listener so scroll-to-zoom prevents page scroll without console warnings
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY > 0 ? 1.18 : 0.85);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [activeHotspot?.id, activeMap?.key]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: viewBox.x,
      startY: viewBox.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.dragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dx = ((e.clientX - dragRef.current.startClientX) / rect.width) * viewBox.size;
    const dy = ((e.clientY - dragRef.current.startClientY) / rect.height) * viewBox.size;
    setViewBox((vb) => ({
      ...vb,
      x: Math.max(0, Math.min(MAP_SIZE - vb.size, dragRef.current.startX - dx)),
      y: Math.max(0, Math.min(MAP_SIZE - vb.size, dragRef.current.startY - dy)),
    }));
  };

  const handlePointerUp = () => {
    dragRef.current.dragging = false;
  };

  const toggleResource = (nodeId: string) => {
    setDisabledNodeIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const resourceById = useMemo(() => {
    const m = new Map(neededResources.map((r) => [r.nodeId, r]));
    return m;
  }, [neededResources]);

  if (neededResources.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-700/80 bg-slate-950/50 px-6 py-12 text-center">
        <Compass className="h-8 w-8 text-slate-500" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-slate-200">{t.gatheringEmpty}</h3>
        <p className="max-w-md text-xs text-slate-400">{t.gatheringEmptyHint}</p>
      </div>
    );
  }

  // Scale marker radii gracefully with zoom level
  const scaleFactor = viewBox.size / 1400;

  return (
    <div className="flex flex-col gap-4">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-4">
          <label className="aether-switch text-xs font-semibold text-slate-200">
            <input
              type="checkbox"
              role="switch"
              checked={includeAbyss}
              onChange={(e) => onToggleAbyss(e.target.checked)}
            />
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
              {t.includeAbyssLabel}
            </span>
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-300">
            <span>{t.hotspotRadiusLabel}</span>
            <input
              type="range"
              min={220}
              max={540}
              step={20}
              value={clusterRadius}
              onChange={(e) => setClusterRadius(Number(e.target.value))}
              className="w-24"
            />
            <span className="font-mono-num text-[11px] text-slate-400">
              {Math.round(clusterRadius * 0.2)}m
            </span>
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-300">
            <span>{t.routeNodesLabel}</span>
            <input
              type="range"
              min={8}
              max={28}
              step={2}
              value={maxWaypoints}
              onChange={(e) => setMaxWaypoints(Number(e.target.value))}
              className="w-20"
            />
            <span className="font-mono-num text-[11px] text-slate-400">{maxWaypoints}</span>
          </label>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={showAllMapNodes}
            onChange={(e) => setShowAllMapNodes(e.target.checked)}
          />
          <Eye className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          {t.showAllNodesToggle}
        </label>
      </div>

      {/* Resource Filter Legend Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {t.resourceFilterTitle}:
        </span>
        {neededResources.map((res) => {
          const enabled = enabledNodeIds.has(res.nodeId);
          return (
            <button
              key={res.nodeId}
              type="button"
              onClick={() => toggleResource(res.nodeId)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                enabled
                  ? 'border-slate-600 bg-slate-900 text-slate-100'
                  : 'border-slate-800 bg-slate-950/60 text-slate-500 line-through'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: enabled ? res.color : '#475569' }}
                aria-hidden="true"
              />
              <span>{res.nodeName}</span>
              <span className="font-mono-num text-[10px] text-slate-400">
                ×{Math.ceil(res.totalNeeded)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Split: Ranked Hotspot Cards + Interactive Map */}
      {hotspots.length === 0 || !activeHotspot || !activeMap ? (
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-8 text-center text-xs text-slate-400">
          {t.gatheringEmpty}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Left: Top Hotspots Ranking */}
          <div className="flex flex-col gap-2.5 xl:col-span-4">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
              <Route className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              {t.hotspotRankTitle}
            </h3>

            <div className="flex max-h-[540px] flex-col gap-2 overflow-x-hidden overflow-y-auto pr-1">
              {hotspots.map((spot) => {
                const isSelected = spot.id === activeHotspot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => setSelectedHotspotId(spot.id)}
                    className={`flex w-full min-w-0 flex-col gap-2 rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'bg-slate-900/95'
                        : 'border-slate-800/80 bg-slate-950/70 hover:border-slate-600'
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: 'var(--accent-border)',
                            boxShadow: '0 0 18px var(--accent-glow)',
                          }
                        : undefined
                    }
                  >
                    <div className="flex w-full min-w-0 items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span
                          className="font-mono-num flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold"
                          style={{
                            background: isSelected ? 'var(--accent-primary)' : '#1e293b',
                            color: isSelected ? '#070b14' : '#cbd5e1',
                          }}
                        >
                          #{spot.rank}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-bold text-slate-100">
                              {spot.mapName}
                            </span>
                            {spot.isAbyss && (
                              <span className="shrink-0 rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-300">
                                Abyss
                              </span>
                            )}
                          </div>
                          {spot.nearestLandmark && (
                            <p
                              className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-slate-400"
                              title={`${t.nearestLandmark}: ${spot.nearestLandmark.name}`}
                            >
                              <MapPin className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                              <span className="truncate">
                                {t.nearestLandmark}: {spot.nearestLandmark.name}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      <span className="font-mono-num shrink-0 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                        {spot.coveredResourceIds.length}/{spot.totalRequestedResourceCount}
                      </span>
                    </div>

                    {/* Resource node counts inside this hotspot */}
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(spot.nodeCounts).map(([nodeId, count]) => {
                        const meta = resourceById.get(nodeId);
                        return (
                          <span
                            key={nodeId}
                            className="inline-flex items-center gap-1 rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] text-slate-200 ring-1 ring-slate-800"
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: meta?.color ?? '#38bdf8' }}
                              aria-hidden="true"
                            />
                            <span>{meta?.nodeName ?? nodeId}</span>
                            <strong className="font-mono-num text-slate-300">×{count}</strong>
                          </span>
                        );
                      })}
                    </div>

                    <div className="font-mono-num flex items-center justify-between border-t border-slate-800/80 pt-1.5 text-[10px] text-slate-400">
                      <span>
                        {spot.totalNodesInCluster} {t.nodesInArea}
                      </span>
                      <span>
                        {t.loopLengthLabel}: ~{Math.round(spot.routeLengthPx * 0.2)}m ({spot.route.length} pts)
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Interactive Pan & Zoom Map Viewport */}
          <div className="flex flex-col gap-2 xl:col-span-8">
            <div className="relative overflow-hidden rounded-xl border border-slate-700/70 bg-[#050811]">
              {/* Map HUD Controls */}
              <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
                <div className="pointer-events-auto rounded-lg border border-slate-700/80 bg-[#070b14]/90 px-3 py-1.5 text-xs backdrop-blur-md">
                  <span className="font-display font-bold text-slate-100">{activeMap.name}</span>
                  {activeHotspot.nearestLandmark && (
                    <span className="ml-2 text-slate-400">
                      · {activeHotspot.nearestLandmark.name}
                    </span>
                  )}
                </div>
              </div>

              <div className="absolute top-3 right-3 z-10 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => zoomBy(0.75)}
                  aria-label="Zoom in"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-[#070b14]/90 text-slate-200 backdrop-blur-md hover:border-slate-500 hover:text-white"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => zoomBy(1.33)}
                  aria-label="Zoom out"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-[#070b14]/90 text-slate-200 backdrop-blur-md hover:border-slate-500 hover:text-white"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={focusActiveHotspot}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700/80 bg-[#070b14]/90 px-2.5 text-xs font-semibold text-slate-200 backdrop-blur-md hover:border-slate-500 hover:text-white"
                >
                  <Crosshair className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                  {t.resetMapView}
                </button>
              </div>

              {/* Hover waypoint info pill */}
              {hoveredWaypoint && (
                <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-lg border border-slate-700/90 bg-[#070b14]/95 px-3 py-2 text-xs shadow-xl backdrop-blur-md">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono-num flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-slate-950"
                      style={{ backgroundColor: hoveredWaypoint.color }}
                    >
                      {hoveredWaypoint.index}
                    </span>
                    <strong className="text-slate-100">{hoveredWaypoint.nodeName}</strong>
                    <span className="font-mono-num text-[10px] text-slate-400">
                      ({hoveredWaypoint.x}, {hoveredWaypoint.y})
                    </span>
                  </div>
                  {resourceById.get(hoveredWaypoint.nodeId) && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      {resourceById
                        .get(hoveredWaypoint.nodeId)!
                        .items.map((it) => `${it.name} ×${Math.ceil(it.needed)}`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              )}

              {/* Interactive SVG Map */}
              <svg
                ref={svgRef}
                viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.size} ${viewBox.size}`}
                className="h-[520px] w-full cursor-grab touch-none select-none active:cursor-grabbing"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                role="img"
                aria-label={`${activeMap.name} gathering route map`}
              >
                {/* Local WebP map tile grid (4x4 = 16 tiles across 4096x4096) */}
                {Array.from({ length: TILE_GRID * TILE_GRID }).map((_, idx) => {
                  const tx = idx % TILE_GRID;
                  const ty = Math.floor(idx / TILE_GRID);
                  const tileSpan = MAP_SIZE / TILE_GRID;
                  return (
                    <image
                      key={`${activeMap.key}-${tx}-${ty}`}
                      href={`/map_tiles/${activeMap.key}/2/${tx}_${ty}.webp`}
                      x={tx * tileSpan}
                      y={ty * tileSpan}
                      width={tileSpan + 1}
                      height={tileSpan + 1}
                      preserveAspectRatio="none"
                      opacity={0.92}
                    />
                  );
                })}

                {/* Dark contrast wash so route and colored pins pop crisply */}
                <rect x={0} y={0} width={MAP_SIZE} height={MAP_SIZE} fill="rgba(6, 10, 20, 0.24)" />

                {/* All matching resource nodes across map (subtle background dots) */}
                {showAllMapNodes &&
                  neededResources
                    .filter((res) => enabledNodeIds.has(res.nodeId))
                    .map((res) => {
                      const layer = activeMap.resources[res.nodeId];
                      if (!layer) return null;
                      return (
                        <g key={`bg-${res.nodeId}`} opacity={0.48}>
                          {layer.points.map(([px, py], i) => (
                            <circle
                              key={i}
                              cx={px}
                              cy={py}
                              r={Math.max(5, 7 * scaleFactor)}
                              fill={res.color}
                              stroke="#070b14"
                              strokeWidth={Math.max(1.5, 2 * scaleFactor)}
                            />
                          ))}
                        </g>
                      );
                    })}

                {/* Other non-selected hotspots on same map (subtle preview rings) */}
                {hotspots
                  .filter((h) => h.mapKey === activeMap.key && h.id !== activeHotspot.id)
                  .map((spot) => (
                    <g
                      key={spot.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedHotspotId(spot.id);
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={spot.centerX}
                        cy={spot.centerY}
                        r={spot.radius}
                        fill="rgba(148, 163, 184, 0.06)"
                        stroke="rgba(148, 163, 184, 0.45)"
                        strokeWidth={Math.max(3, 4 * scaleFactor)}
                        strokeDasharray={`${14 * scaleFactor} ${10 * scaleFactor}`}
                      />
                    </g>
                  ))}

                {/* Active Hotspot Glowing Cluster Ring */}
                <circle
                  cx={activeHotspot.centerX}
                  cy={activeHotspot.centerY}
                  r={activeHotspot.radius}
                  fill="rgba(56, 189, 248, 0.08)"
                  stroke="var(--accent-primary)"
                  strokeWidth={Math.max(4, 6 * scaleFactor)}
                  strokeDasharray={`${18 * scaleFactor} ${10 * scaleFactor}`}
                />

                {/* Optimized Closed Farming Loop Path */}
                {activeHotspot.route.length >= 2 && (
                  <>
                    {/* Outer dark casing for high legibility over any terrain */}
                    <polygon
                      points={activeHotspot.route.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke="rgba(7, 11, 20, 0.85)"
                      strokeWidth={Math.max(8, 12 * scaleFactor)}
                      strokeLinejoin="round"
                    />
                    {/* Animated luminous loop line */}
                    <polygon
                      points={activeHotspot.route.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth={Math.max(4, 6 * scaleFactor)}
                      strokeLinejoin="round"
                      strokeDasharray={`${16 * scaleFactor} ${6 * scaleFactor}`}
                      className="route-animated"
                    />
                  </>
                )}

                {/* Nearest Teleport / Landmark Marker */}
                {activeHotspot.nearestLandmark && (
                  <g>
                    {activeHotspot.route.length > 0 && (
                      <line
                        x1={activeHotspot.nearestLandmark.x}
                        y1={activeHotspot.nearestLandmark.y}
                        x2={activeHotspot.route[0].x}
                        y2={activeHotspot.route[0].y}
                        stroke="#fbbf24"
                        strokeWidth={Math.max(3, 4 * scaleFactor)}
                        strokeDasharray={`${8 * scaleFactor} ${8 * scaleFactor}`}
                        opacity={0.85}
                      />
                    )}
                    <rect
                      x={activeHotspot.nearestLandmark.x - 14 * scaleFactor}
                      y={activeHotspot.nearestLandmark.y - 14 * scaleFactor}
                      width={28 * scaleFactor}
                      height={28 * scaleFactor}
                      transform={`rotate(45 ${activeHotspot.nearestLandmark.x} ${activeHotspot.nearestLandmark.y})`}
                      fill="#fbbf24"
                      stroke="#070b14"
                      strokeWidth={Math.max(3, 4 * scaleFactor)}
                    />
                    <text
                      x={activeHotspot.nearestLandmark.x}
                      y={activeHotspot.nearestLandmark.y - 24 * scaleFactor}
                      textAnchor="middle"
                      fill="#fef3c7"
                      stroke="#070b14"
                      strokeWidth={Math.max(4, 6 * scaleFactor)}
                      paintOrder="stroke"
                      fontSize={Math.max(18, 22 * scaleFactor)}
                      fontWeight={700}
                    >
                      ★ {activeHotspot.nearestLandmark.name}
                    </text>
                  </g>
                )}

                {/* Numbered Route Waypoints */}
                {activeHotspot.route.map((wp) => (
                  <g
                    key={`wp-${wp.index}`}
                    onPointerEnter={() => setHoveredWaypoint(wp)}
                    onPointerLeave={() => setHoveredWaypoint(null)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={wp.x}
                      cy={wp.y}
                      r={Math.max(13, 17 * scaleFactor)}
                      fill={wp.color}
                      stroke="#070b14"
                      strokeWidth={Math.max(3, 4 * scaleFactor)}
                    />
                    <text
                      x={wp.x}
                      y={wp.y + Math.max(5, 6 * scaleFactor)}
                      textAnchor="middle"
                      fill="#070b14"
                      fontSize={Math.max(13, 16 * scaleFactor)}
                      fontWeight={800}
                    >
                      {wp.index}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Navigation className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {t.startPointHint}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
