import {
  ArrowLeft,
  Bookmark,
  BusFront,
  Share2,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {BUS_LOCATOR_URL, QUICK_FAVORITE_TAGS, SERVICE_COLORS} from '../lib/constants';
import {
  buildDeepLinkUrl,
  calculateTheoreticalPosition,
  computeSegmentMetrics,
  formatDurationMinutes,
  formatTimeHHMM,
  getTodayInputDate,
  isServiceActiveOnDate,
} from '../lib/gtfsEngine';
import type {
  ExpeditionResult,
  RouteSchedule,
  RouteSummary,
  Stop,
} from '../types/gtfs';

interface RouteDetailViewProps {
  route: RouteSummary;
  schedule: RouteSchedule | null;
  stopsMap: Map<string, Stop>;
  direction: 0 | 1;
  segmentStopAId: string | null;
  segmentStopBId: string | null;
  activeExpedition: ExpeditionResult | null;
  isDark: boolean;
  onBack: () => void;
  onChangeDirection: (dir: 0 | 1) => void;
  onSelectSegmentStop: (stopId: string) => void;
  onClearSegment: () => void;
  onSelectTripForLivePosition: (tripId: string) => void;
  onSaveFavorite: (
    label: string,
    origin: Stop,
    destination: Stop,
    route: RouteSummary,
    dir: 0 | 1,
  ) => void;
}

export function RouteDetailView({
  route,
  schedule,
  stopsMap,
  direction,
  segmentStopAId,
  segmentStopBId,
  activeExpedition,
  isDark,
  onBack,
  onChangeDirection,
  onSelectSegmentStop,
  onClearSegment,
  onSelectTripForLivePosition,
  onSaveFavorite,
}: RouteDetailViewProps) {
  const [showFavForm, setShowFavForm] = useState(false);
  const [favLabel, setFavLabel] = useState('Casa');
  const [copied, setCopied] = useState(false);

  const stopIds = direction === 0 ? route.stops0 : route.stops1;
  const colorCfg = SERVICE_COLORS[route.serviceType];
  const dotColor = isDark ? colorCfg.darkHex : colorCfg.hex;

  const todayStr = getTodayInputDate();
  const now = new Date();
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  const directionTrips = useMemo(() => {
    if (!schedule) return [];
    return schedule.trips
      .filter((t) => t.dir === direction && isServiceActiveOnDate(schedule.calendars[t.serviceId], todayStr))
      .sort((a, b) => a.stops[0].dep.localeCompare(b.stops[0].dep));
  }, [schedule, direction, todayStr]);

  const activeTrip = useMemo(() => {
    if (activeExpedition && activeExpedition.route.id === route.id && activeExpedition.dir === direction) {
      return directionTrips.find((t) => t.id === activeExpedition.tripId) || directionTrips[0] || null;
    }
    return directionTrips[0] || null;
  }, [activeExpedition, directionTrips, route.id, direction]);

  const tripLiveState = useMemo(() => {
    if (!activeTrip) return null;
    return calculateTheoreticalPosition(activeTrip, route, stopsMap, nowSec, true, false, schedule);
  }, [activeTrip, route, stopsMap, nowSec, schedule]);

  const segmentMetrics = useMemo(() => {
    if (!segmentStopAId || !segmentStopBId) return null;
    return computeSegmentMetrics(route, direction, segmentStopAId, segmentStopBId, stopsMap, schedule);
  }, [route, direction, segmentStopAId, segmentStopBId, stopsMap, schedule]);

  const stopAObj = segmentStopAId ? stopsMap.get(segmentStopAId) : stopsMap.get(stopIds[0]);
  const stopBObj = segmentStopBId ? stopsMap.get(segmentStopBId) : stopsMap.get(stopIds[stopIds.length - 1]);

  const handleShareLine = async () => {
    const url = buildDeepLinkUrl({routeId: route.id});
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignorar
    }
  };

  return (
    <div className="flex flex-col pb-6">
      {/* Cabecera de ficha de línea */}
      <div className="p-4 border-b border-[var(--md-outline-variant)]/45 space-y-3 bg-[var(--md-surface-container-low)]/70">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] -ml-1.5 px-2.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            <span>Volver</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleShareLine}
              className="min-h-[40px] px-3.5 rounded-full bg-[var(--md-surface-container-high)] text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] inline-flex items-center gap-1.5 md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={2} />
              <span>{copied ? 'Copiado' : 'Enlace'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowFavForm((v) => !v)}
              className="min-h-[40px] px-3.5 rounded-full bg-[var(--md-primary-container)] text-xs font-semibold text-[var(--md-on-primary-container)] hover:opacity-90 inline-flex items-center gap-1.5 md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              <Bookmark className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Guardar</span>
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)]">
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{backgroundColor: dotColor}}
              aria-hidden="true"
            />
            <span className="font-semibold text-[var(--md-on-surface)] font-mono-num">{route.shortName}</span>
            <span aria-hidden="true">·</span>
            <span>{route.serviceType}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{route.distanceKm} km</span>
          </div>
          <h2 className="text-base font-bold text-[var(--md-on-surface)] leading-snug">
            {route.longName}
          </h2>
        </div>

        {/* Selector segmentado M3 de sentido Ida / Vuelta */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full border border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-lowest)]">
          <button
            type="button"
            onClick={() => onChangeDirection(0)}
            aria-pressed={direction === 0}
            className={`min-h-[40px] rounded-full px-3 text-xs font-semibold md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] ${
              direction === 0
                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            Ida (continuo)
          </button>
          <button
            type="button"
            onClick={() => onChangeDirection(1)}
            aria-pressed={direction === 1}
            className={`min-h-[40px] rounded-full px-3 text-xs font-semibold md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] ${
              direction === 1
                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
            }`}
          >
            Vuelta (discontinuo)
          </button>
        </div>

        {/* Guardar favorito con etiqueta rápida */}
        {showFavForm && stopAObj && stopBObj && (
          <div className="rounded-[24px] border border-[var(--md-outline-variant)]/50 bg-[var(--md-surface-container-lowest)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-on-surface)]">
              <span>Guardar trayecto frecuente</span>
              <button
                type="button"
                onClick={() => setShowFavForm(false)}
                aria-label="Cerrar guardar favorito"
                className="h-8 w-8 -mr-1 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_FAVORITE_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setFavLabel(tag)}
                  className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold md-transition cursor-pointer ${
                    favLabel === tag
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                      : 'bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={24}
                value={favLabel}
                onChange={(e) => setFavLabel(e.target.value)}
                placeholder="Etiqueta (máx. 24 car.)"
                className="flex-1 min-h-[40px] rounded-2xl border border-[var(--md-outline-variant)]/55 bg-[var(--md-surface-container-low)] px-3 text-xs text-[var(--md-on-surface)] focus:outline-none focus:border-[var(--md-primary)]"
              />
              <button
                type="button"
                onClick={() => {
                  onSaveFavorite(favLabel.trim() || 'Favorito', stopAObj, stopBObj, route, direction);
                  setShowFavForm(false);
                }}
                className="min-h-[40px] px-4 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold hover:opacity-90 md-transition cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Selector de expedición del día + estado teórico */}
      {directionTrips.length > 0 && (
        <div className="px-4 py-3.5 border-b border-[var(--md-outline-variant)]/45 space-y-2.5 bg-[var(--md-surface)]">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--md-on-surface-variant)]">
              Expedición de hoy
            </span>
            {tripLiveState && (
              <span className="text-[var(--md-primary)] font-semibold truncate">
                {tripLiveState.statusLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto native-scroll pb-0.5">
            {directionTrips.map((t) => {
              const selected = activeTrip?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTripForLivePosition(t.id)}
                  className={`min-h-[38px] shrink-0 px-3.5 rounded-full text-xs font-mono-num font-semibold md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] ${
                    selected
                      ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                      : 'bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  {formatTimeHHMM(t.stops[0].dep)}
                </button>
              );
            })}
          </div>
          {tripLiveState?.statusKind !== 'finished' && (
            <a
              href={BUS_LOCATOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] text-xs font-semibold hover:opacity-90 inline-flex items-center justify-center gap-2 md-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              <BusFront className="h-4 w-4" strokeWidth={2} />
              <span>Abrir localizador oficial en tiempo real</span>
            </a>
          )}
        </div>
      )}

      {/* Calculadora entre paradas A -> B */}
      <div className="px-4 py-3 border-b border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-low)]/70">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--md-on-surface)]">
            Calculadora entre paradas (A → B)
          </span>
          {(segmentStopAId || segmentStopBId) && (
            <button
              type="button"
              onClick={onClearSegment}
              className="text-xs font-medium text-[var(--md-primary)] hover:underline cursor-pointer"
            >
              Limpiar tramo
            </button>
          )}
        </div>
        {segmentMetrics ? (
          <div className="mt-2 rounded-2xl border border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-lowest)] p-3 space-y-1">
            <div className="text-xs text-[var(--md-on-surface-variant)]">
              <span className="font-semibold text-[var(--md-on-surface)]">
                {stopsMap.get(segmentMetrics.orderedAId)?.name}
              </span>{' '}
              →{' '}
              <span className="font-semibold text-[var(--md-on-surface)]">
                {stopsMap.get(segmentMetrics.orderedBId)?.name}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)] tabular-nums">
              <span>{segmentMetrics.intermediateStopsCount} paradas intermedias</span>
              <span aria-hidden="true">·</span>
              <span>{segmentMetrics.distanceKm} km</span>
              {segmentMetrics.durationMinutes !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[var(--md-primary)]">
                    {formatDurationMinutes(segmentMetrics.durationMinutes)}
                  </span>
                </>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-1 text-xs text-[var(--md-on-surface-variant)] leading-relaxed">
            {segmentStopAId
              ? `Origen A: ${stopsMap.get(segmentStopAId)?.name}. Toca la parada final B en la lista o en el mapa.`
              : 'Toca cualquier parada en la lista o en el mapa para fijar A y B y calcular distancia y duración.'}
          </p>
        )}
      </div>

      {/* Listado paso a paso de paradas */}
      <div className="divide-y divide-[var(--md-outline-variant)]/35 bg-[var(--md-surface)]">
        {stopIds.map((sid, idx) => {
          const stop = stopsMap.get(sid);
          const tripStop = activeTrip?.stops.find((s) => s.stopId === sid);
          const isA = segmentStopAId === sid;
          const isB = segmentStopBId === sid;
          const isNearLive = tripLiveState?.theoreticalPosition?.nearStopId === sid;

          return (
            <button
              key={`${sid}-${idx}`}
              type="button"
              onClick={() => onSelectSegmentStop(sid)}
              className={`w-full min-h-[56px] px-4 py-2.5 text-left flex items-center justify-between gap-3 md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--md-primary)] ${
                isA || isB
                  ? 'bg-[var(--md-primary-container)]/35'
                  : 'hover:bg-[var(--md-surface-container-low)]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-6 shrink-0 flex flex-col items-center">
                  <span
                    className={`h-3 w-3 rounded-full border-2 ${
                      isA || isB
                        ? 'bg-[var(--md-primary)] border-[var(--md-primary)]'
                        : isNearLive
                          ? 'bg-[var(--md-success)] border-[var(--md-success-container)]'
                          : 'bg-[var(--md-surface-container-lowest)] border-[var(--md-outline)]'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--md-on-surface)] truncate">
                    {stop?.name || sid}
                  </div>
                  <div className="text-xs text-[var(--md-on-surface-variant)] flex items-center gap-1.5">
                    <span>
                      {isA
                        ? 'Parada A'
                        : isB
                          ? 'Parada B'
                          : idx === 0
                            ? 'Cabecera'
                            : idx === stopIds.length - 1
                              ? 'Destino final'
                              : `Parada ${idx + 1}`}
                    </span>
                    {tripStop?.distKm !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{Math.round(tripStop.distKm)} km</span>
                      </>
                    )}
                    {isNearLive && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[var(--md-success)]">
                          Bus estimado aquí
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right font-mono-num text-sm font-semibold text-[var(--md-on-surface)]">
                {tripStop ? formatTimeHHMM(tripStop.dep) : '—'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
