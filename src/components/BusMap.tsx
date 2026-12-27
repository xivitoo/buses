import L from 'leaflet';
import {LocateFixed, Minus, Plus} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {SERVICE_COLORS} from '../lib/constants';
import type {
  ExpeditionResult,
  RouteSchedule,
  RouteSummary,
  ServiceFilter,
  SheetSnap,
  Stop,
} from '../types/gtfs';

interface BusMapProps {
  stops: Stop[];
  routes: RouteSummary[];
  serviceFilter: ServiceFilter;
  selectedRoute: RouteSummary | null;
  selectedSchedule: RouteSchedule | null;
  selectedDirection: 0 | 1;
  activeExpedition: ExpeditionResult | null;
  segmentStopAId: string | null;
  segmentStopBId: string | null;
  highlightedStop: Stop | null;
  userLocation: [number, number] | null;
  isDark: boolean;
  sheetSnap: SheetSnap;
  onSelectStop: (stop: Stop) => void;
  onResetViewRef: React.MutableRefObject<(() => void) | null>;
}

const SPAIN_CENTER: [number, number] = [40.42, -3.7];
const SPAIN_ZOOM = 6;

const M3_CANVAS = {
  light: {
    surface: '#f4fbf9',
    lowest: '#ffffff',
    primary: '#006a6a',
    onPrimary: '#ffffff',
    onSurface: '#161d1c',
    secondary: '#4a6363',
  },
  dark: {
    surface: '#0e1514',
    lowest: '#090f0f',
    primary: '#80d5d4',
    onPrimary: '#003737',
    onSurface: '#dde4e2',
    secondary: '#b0cccb',
  },
} as const;

export function BusMap({
  stops,
  routes,
  serviceFilter,
  selectedRoute,
  selectedSchedule,
  selectedDirection,
  activeExpedition,
  segmentStopAId,
  segmentStopBId,
  highlightedStop,
  userLocation,
  isDark,
  sheetSnap,
  onSelectStop,
  onResetViewRef,
}: BusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const canvasRendererRef = useRef<L.Canvas | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const stopsLayerRef = useRef<L.LayerGroup | null>(null);
  const busLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectStopRef = useRef(onSelectStop);
  onSelectStopRef.current = onSelectStop;

  const [viewportTick, setViewportTick] = useState(0);

  const routeMap = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);
  const stopMap = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);

  const getMapPadding = () => {
    const isDesktop = window.innerWidth >= 1024;
    if (isDesktop) {
      return {
        paddingTopLeft: L.point(32, 118),
        paddingBottomRight: L.point(52, 88),
      };
    }
    const bottomPad = sheetSnap === 'full' ? 320 : sheetSnap === 'mid' ? 280 : 128;
    return {
      paddingTopLeft: L.point(24, 172),
      paddingBottomRight: L.point(24, bottomPad),
    };
  };

  // Inicializar instancia de Leaflet una sola vez
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: SPAIN_CENTER,
      zoom: SPAIN_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    map.attributionControl.setPrefix(false);
    L.control.scale({imperial: false, metric: true, position: 'bottomright'}).addTo(map);

    canvasRendererRef.current = L.canvas({padding: 0.5});
    routeLayerRef.current = L.layerGroup().addTo(map);
    stopsLayerRef.current = L.layerGroup().addTo(map);
    busLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);

    const handleMoveEnd = () => setViewportTick((t) => t + 1);
    map.on('moveend', handleMoveEnd);
    map.on('zoomend', handleMoveEnd);

    mapRef.current = map;
    onResetViewRef.current = () => {
      map.flyTo(SPAIN_CENTER, SPAIN_ZOOM, {duration: 0.45});
    };

    return () => {
      map.off('moveend', handleMoveEnd);
      map.off('zoomend', handleMoveEnd);
      map.remove();
      mapRef.current = null;
      canvasRendererRef.current = null;
    };
  }, [onResetViewRef]);

  // Actualizar capa base CartoDB Positron (claro) / Dark Matter (oscuro) o OSM adaptado a M3
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const styleName = isDark ? 'dark_all' : 'light_all';
    const rawKey = (import.meta.env.VITE_CARTODB_API_KEY || '').trim();

    if (rawKey) {
      const tileUrl = `https://{s}.basemaps.cartocdn.com/rastertiles/${styleName}/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(rawKey)}`;
      tileLayerRef.current = L.tileLayer(tileUrl, {
        subdomains: 'abcd',
        maxZoom: 19,
        className: 'tile-carto-m3',
        attribution: '&copy; OpenStreetMap &copy; CARTO',
      }).addTo(map);
    } else {
      tileLayerRef.current = L.tileLayer(
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          maxZoom: 19,
          className: isDark ? 'tile-osm-dark-m3' : 'tile-osm-light-m3',
          attribution: '&copy; OpenStreetMap contributors',
        },
      ).addTo(map);
    }
  }, [isDark]);

  // Dibujar ruta aislada + paradas filtradas o de la línea seleccionada
  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    const stopsLayer = stopsLayerRef.current;
    if (!map || !routeLayer || !stopsLayer) return;

    const palette = isDark ? M3_CANVAS.dark : M3_CANVAS.light;

    routeLayer.clearLayers();
    stopsLayer.clearLayers();

    if (selectedRoute) {
      const colorCfg = SERVICE_COLORS[selectedRoute.serviceType];
      const lineColor = isDark ? colorCfg.darkHex : colorCfg.hex;
      const haloColor = palette.surface;
      const stopIds = selectedDirection === 0 ? selectedRoute.stops0 : selectedRoute.stops1;
      const rawShape =
        selectedDirection === 0
          ? (selectedSchedule?.shape0 ?? selectedRoute.shape0)
          : (selectedSchedule?.shape1 ?? selectedRoute.shape1);
      const shape: [number, number][] =
        rawShape && rawShape.length >= 2
          ? rawShape
          : stopIds
              .map((sid) => stopMap.get(sid))
              .filter((s): s is Stop => Boolean(s))
              .map((s) => [s.lat, s.lng]);

      if (shape.length >= 2) {
        if (selectedDirection === 1) {
          L.polyline(shape, {
            color: haloColor,
            weight: 8,
            opacity: 0.9,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(routeLayer);
          L.polyline(shape, {
            color: lineColor,
            weight: 4.5,
            opacity: 0.95,
            dashArray: '10 9',
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(routeLayer);
        } else {
          L.polyline(shape, {
            color: haloColor,
            weight: 7,
            opacity: 0.85,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(routeLayer);
          L.polyline(shape, {
            color: lineColor,
            weight: 4,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(routeLayer);
        }

        const bounds = L.latLngBounds(shape);
        const pad = getMapPadding();
        map.fitBounds(bounds, {
          paddingTopLeft: pad.paddingTopLeft,
          paddingBottomRight: pad.paddingBottomRight,
          maxZoom: 12,
          animate: true,
        });
      }

      stopIds.forEach((sid, idx) => {
        const stop = stopMap.get(sid);
        if (!stop) return;

        const isTerminal = idx === 0 || idx === stopIds.length - 1;
        const isSegSelected = sid === segmentStopAId || sid === segmentStopBId;
        const isExpEndpoint =
          activeExpedition &&
          (sid === activeExpedition.originStopId || sid === activeExpedition.destinationStopId);

        const radius = isSegSelected || isExpEndpoint ? 8 : isTerminal ? 7 : 5;
        const fill = isSegSelected || isExpEndpoint ? palette.primary : palette.lowest;
        const stroke = isSegSelected || isExpEndpoint ? lineColor : palette.onSurface;

        const marker = L.circleMarker([stop.lat, stop.lng], {
          renderer: canvasRendererRef.current ?? undefined,
          radius,
          color: stroke,
          weight: isSegSelected || isExpEndpoint ? 3 : 2,
          fillColor: fill,
          fillOpacity: 1,
        });

        marker.bindTooltip(stop.name, {
          direction: 'top',
          offset: [0, -8],
        });
        marker.on('click', () => onSelectStopRef.current(stop));
        marker.addTo(stopsLayer);
      });
    } else {
      const bounds = map.getBounds().pad(0.2);
      const zoom = map.getZoom();

      const inViewStops: Stop[] = [];
      for (const stop of stops) {
        if (serviceFilter !== 'Todos') {
          const matchesService = stop.routes.some(
            (rid) => routeMap.get(rid)?.serviceType === serviceFilter,
          );
          if (!matchesService) continue;
        }
        if (!bounds.contains([stop.lat, stop.lng]) && highlightedStop?.id !== stop.id) {
          continue;
        }
        inViewStops.push(stop);
      }

      let visibleStops = inViewStops;
      const maxMarkers = zoom >= 11 ? 1200 : zoom >= 9 ? 650 : 400;

      if (inViewStops.length > maxMarkers) {
        const cellDeg = zoom >= 11 ? 0.008 : zoom >= 9 ? 0.04 : 0.16;
        const grid = new Map<string, Stop>();
        for (const stop of inViewStops) {
          const key = `${Math.floor(stop.lat / cellDeg)}:${Math.floor(stop.lng / cellDeg)}`;
          const prev = grid.get(key);
          if (!prev || stop.routes.length > prev.routes.length) {
            grid.set(key, stop);
          }
        }
        visibleStops = Array.from(grid.values())
          .sort((a, b) => b.routes.length - a.routes.length)
          .slice(0, maxMarkers);

        if (highlightedStop && !visibleStops.some((s) => s.id === highlightedStop.id)) {
          visibleStops.push(highlightedStop);
        }
      }

      for (const stop of visibleStops) {
        const primaryRoute = routeMap.get(stop.routes[0]);
        const serviceColor = primaryRoute
          ? isDark
            ? SERVICE_COLORS[primaryRoute.serviceType].darkHex
            : SERVICE_COLORS[primaryRoute.serviceType].hex
          : palette.secondary;

        const isFocused = highlightedStop?.id === stop.id;
        const marker = L.circleMarker([stop.lat, stop.lng], {
          renderer: canvasRendererRef.current ?? undefined,
          radius: isFocused ? 8 : 5.5,
          color: palette.surface,
          weight: 2,
          fillColor: isFocused ? palette.primary : serviceColor,
          fillOpacity: 0.95,
        });
        marker.bindTooltip(stop.name, {
          direction: 'top',
          offset: [0, -6],
        });
        marker.on('click', () => onSelectStopRef.current(stop));
        marker.addTo(stopsLayer);
      }
    }
  }, [
    selectedRoute,
    selectedSchedule,
    selectedDirection,
    activeExpedition,
    segmentStopAId,
    segmentStopBId,
    highlightedStop,
    stops,
    serviceFilter,
    isDark,
    routeMap,
    stopMap,
    viewportTick,
  ]);

  // Centrar mapa cuando se selecciona una parada concreta sin ruta aislada
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !highlightedStop || selectedRoute) return;
    const isDesktop = window.innerWidth >= 1024;
    const offsetLat = isDesktop ? 0 : sheetSnap === 'min' ? -0.02 : -0.08;
    map.flyTo([highlightedStop.lat + offsetLat, highlightedStop.lng], 12, {duration: 0.45});
  }, [highlightedStop, selectedRoute, sheetSnap]);

  // Marcador destacado de posición teórica estimada del autobús
  useEffect(() => {
    const busLayer = busLayerRef.current;
    if (!busLayer) return;
    busLayer.clearLayers();

    const pos = activeExpedition?.theoreticalPosition;
    if (!pos) return;

    const palette = isDark ? M3_CANVAS.dark : M3_CANVAS.light;
    const colorCfg = SERVICE_COLORS[activeExpedition.route.serviceType];
    const ringColor = isDark ? colorCfg.darkHex : colorCfg.hex;

    const busIcon = L.divIcon({
      className: 'buses-theoretical-bus-marker',
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      html: `
        <div style="
          width:36px;height:36px;border-radius:9999px;
          background:${palette.primary};color:${palette.onPrimary};
          border:3px solid ${ringColor};
          display:flex;align-items:center;justify-content:center;
          box-shadow:0 6px 18px rgba(0,0,0,0.3);
        ">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>
          </svg>
        </div>
      `,
    });

    const marker = L.marker([pos.lat, pos.lng], {icon: busIcon, zIndexOffset: 900});
    marker.bindTooltip(
      `Posición teórica estimada · ${pos.progressPercent}% · cerca de ${pos.nearStopName}`,
      {direction: 'top', offset: [0, -18]},
    );
    marker.addTo(busLayer);
  }, [activeExpedition, isDark]);

  // Ubicación del usuario
  useEffect(() => {
    const map = mapRef.current;
    const userLayer = userLayerRef.current;
    if (!map || !userLayer) return;
    userLayer.clearLayers();
    if (!userLocation) return;

    const palette = isDark ? M3_CANVAS.dark : M3_CANVAS.light;

    L.circleMarker(userLocation, {
      radius: 14,
      color: palette.primary,
      weight: 1,
      opacity: 0.35,
      fillColor: palette.primary,
      fillOpacity: 0.14,
    }).addTo(userLayer);

    L.circleMarker(userLocation, {
      radius: 6,
      color: palette.surface,
      weight: 2.5,
      fillColor: palette.primary,
      fillOpacity: 1,
    })
      .bindTooltip('Tu ubicación', {direction: 'top', offset: [0, -8]})
      .addTo(userLayer);

    map.flyTo(userLocation, 11, {duration: 0.5});
  }, [userLocation, isDark]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleCenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedRoute) {
      const rawShape =
        selectedDirection === 0
          ? (selectedSchedule?.shape0 ?? selectedRoute.shape0)
          : (selectedSchedule?.shape1 ?? selectedRoute.shape1);
      const stopIds = selectedDirection === 0 ? selectedRoute.stops0 : selectedRoute.stops1;
      const shape: [number, number][] =
        rawShape && rawShape.length >= 2
          ? rawShape
          : stopIds
              .map((sid) => stopMap.get(sid))
              .filter((s): s is Stop => Boolean(s))
              .map((s) => [s.lat, s.lng]);
      if (shape.length >= 2) {
        const pad = getMapPadding();
        map.fitBounds(L.latLngBounds(shape), {
          paddingTopLeft: pad.paddingTopLeft,
          paddingBottomRight: pad.paddingBottomRight,
          maxZoom: 12,
          animate: true,
        });
        return;
      }
    }
    if (userLocation) {
      map.flyTo(userLocation, 11, {duration: 0.45});
    } else {
      map.flyTo(SPAIN_CENTER, SPAIN_ZOOM, {duration: 0.45});
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[var(--md-surface)]">
      <div ref={containerRef} className="h-full w-full z-0" aria-label="Mapa de líneas y paradas de autobuses" />

      {/* Leyenda compacta M3 en escritorio (bottom-4 left-4) */}
      <div
        className="hidden lg:flex flex-col gap-1.5 absolute bottom-4 left-4 z-[450] rounded-[20px] border border-[var(--md-outline-variant)]/50 backdrop-blur-xl px-4 py-2.5 shadow-sm text-xs text-[var(--md-on-surface-variant)]"
        style={{backgroundColor: 'var(--md-bar-glass)'}}
      >
        <div className="flex items-center gap-3">
          {(['Directo', 'Supra', 'Normal', 'Nocturno'] as const).map((stype) => (
            <span key={stype} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: isDark
                    ? SERVICE_COLORS[stype].darkHex
                    : SERVICE_COLORS[stype].hex,
                }}
                aria-hidden="true"
              />
              <span>{stype}</span>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-4 pt-1.5 border-t border-[var(--md-outline-variant)]/40 text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 h-0.5 bg-[var(--md-on-surface)] rounded-full" aria-hidden="true" />
            Ida
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-5 border-t-2 border-dashed border-[var(--md-on-surface)]"
              aria-hidden="true"
            />
            Vuelta
          </span>
        </div>
      </div>

      {/* Controles circulares M3 inferiores derechos en escritorio */}
      <div className="hidden lg:flex flex-col gap-1.5 absolute bottom-16 right-4 z-[450]">
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Acercar mapa"
          className="h-11 w-11 rounded-full border border-[var(--md-outline-variant)]/50 backdrop-blur-xl text-[var(--md-on-surface)] shadow-sm hover:bg-[var(--md-surface-container-high)] active:scale-[0.97] md-transition flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          style={{backgroundColor: 'var(--md-bar-glass)'}}
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Alejar mapa"
          className="h-11 w-11 rounded-full border border-[var(--md-outline-variant)]/50 backdrop-blur-xl text-[var(--md-on-surface)] shadow-sm hover:bg-[var(--md-surface-container-high)] active:scale-[0.97] md-transition flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          style={{backgroundColor: 'var(--md-bar-glass)'}}
        >
          <Minus className="h-4 w-4" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={handleCenter}
          aria-label="Centrar vista"
          className="h-11 w-11 rounded-full border border-[var(--md-outline-variant)]/50 backdrop-blur-xl text-[var(--md-primary)] shadow-sm hover:bg-[var(--md-primary-container)]/50 active:scale-[0.97] md-transition flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          style={{backgroundColor: 'var(--md-bar-glass)'}}
        >
          <LocateFixed className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
