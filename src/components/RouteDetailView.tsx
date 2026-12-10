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
    <div className="flex flex-col">
      {/* Cabecera de ficha de línea */}
      <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 space-y-3 bg-neutral-50/70 dark:bg-[#141414]">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            <span>Volver</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleShareLine}
              className="min-h-[40px] px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-xs font-medium text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={2} />
              <span>{copied ? 'Copiado' : 'Enlace'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowFavForm((v) => !v)}
              className="min-h-[40px] px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-xs font-medium text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Guardar</span>
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{backgroundColor: dotColor}}
              aria-hidden="true"
            />
            <span className="font-semibold text-neutral-950 dark:text-white">{route.shortName}</span>
            <span aria-hidden="true">·</span>
            <span>{route.serviceType}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{route.distanceKm} km</span>
          </div>
          <h2 className="text-base font-bold text-neutral-950 dark:text-white leading-snug">
            {route.longName}
          </h2>
        </div>

        {/* Selector de sentido Ida / Vuelta */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717]">
          <button
            type="button"
            onClick={() => onChangeDirection(0)}
            className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition cursor-pointer ${
              direction === 0
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            Ida (trazo continuo)
          </button>
          <button
            type="button"
            onClick={() => onChangeDirection(1)}
            className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition cursor-pointer ${
              direction === 1
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            Vuelta (discontinuo)
          </button>
        </div>

        {/* Guardar favorito con etiqueta rápida */}
        {showFavForm && stopAObj && stopBObj && (
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-medium text-neutral-800 dark:text-neutral-200">
              <span>Guardar trayecto frecuente</span>
              <button
                type="button"
                onClick={() => setShowFavForm(false)}
                aria-label="Cerrar guardar favorito"
                className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_FAVORITE_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setFavLabel(tag)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition cursor-pointer ${
                    favLabel === tag
                      ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-950 dark:border-white'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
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
                className="flex-1 min-h-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#121212] px-2.5 text-xs text-neutral-950 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  onSaveFavorite(favLabel.trim() || 'Favorito', stopAObj, stopBObj, route, direction);
                  setShowFavForm(false);
                }}
                className="min-h-[40px] px-3 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Selector de expedición del día + estado teórico */}
      {directionTrips.length > 0 && (
        <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 space-y-2 bg-white dark:bg-[#171717]">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              Expedición de hoy
            </span>
            {tripLiveState && (
              <span className="text-neutral-900 dark:text-neutral-100 font-medium">
                {tripLiveState.statusLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto native-scroll pb-1">
            {directionTrips.map((t) => {
              const selected = activeTrip?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTripForLivePosition(t.id)}
                  className={`min-h-[36px] shrink-0 px-2.5 rounded-lg text-xs font-mono-num font-semibold border transition cursor-pointer ${
                    selected
                      ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-950 dark:border-white'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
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
              className="w-full min-h-[40px] rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center gap-1.5 transition"
            >
              <BusFront className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Abrir localizador oficial en tiempo real</span>
            </a>
          )}
        </div>
      )}

      {/* Calculadora entre paradas A -> B */}
      <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#141414]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
            Calculadora entre paradas (A → B)
          </span>
          {(segmentStopAId || segmentStopBId) && (
            <button
              type="button"
              onClick={onClearSegment}
              className="text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white underline cursor-pointer"
            >
              Limpiar tramo
            </button>
          )}
        </div>
        {segmentMetrics ? (
          <div className="mt-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] p-3 space-y-1">
            <div className="text-xs text-neutral-700 dark:text-neutral-300">
              <span className="font-semibold text-neutral-950 dark:text-white">
                {stopsMap.get(segmentMetrics.orderedAId)?.name}
              </span>{' '}
              →{' '}
              <span className="font-semibold text-neutral-950 dark:text-white">
                {stopsMap.get(segmentMetrics.orderedBId)?.name}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 font-mono-num">
              <span>{segmentMetrics.intermediateStopsCount} paradas intermedias</span>
              <span aria-hidden="true">·</span>
              <span>{segmentMetrics.distanceKm} km</span>
              {segmentMetrics.durationMinutes !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatDurationMinutes(segmentMetrics.durationMinutes)}</span>
                </>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {segmentStopAId
              ? `Origen A: ${stopsMap.get(segmentStopAId)?.name}. Toca la parada final B en la lista o en el mapa.`
              : 'Toca cualquier parada en la lista o en el mapa para fijar A y B y calcular distancia y duración.'}
          </p>
        )}
      </div>

      {/* Listado paso a paso de paradas */}
      <div className="divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#171717]">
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
              className={`w-full min-h-[54px] px-4 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                isA || isB
                  ? 'bg-neutral-100 dark:bg-neutral-800/70'
                  : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/30'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-6 shrink-0 flex flex-col items-center">
                  <span
                    className={`h-3 w-3 rounded-full border-2 ${
                      isA || isB
                        ? 'bg-neutral-900 border-neutral-900 dark:bg-white dark:border-white'
                        : isNearLive
                          ? 'bg-neutral-900 border-neutral-400 dark:bg-white dark:border-neutral-500'
                          : 'bg-white border-neutral-400 dark:bg-[#171717] dark:border-neutral-600'
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-neutral-950 dark:text-white truncate">
                    {stop?.name || sid}
                  </div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                    <span>{isA ? 'Parada A' : isB ? 'Parada B' : idx === 0 ? 'Cabecera' : idx === stopIds.length - 1 ? 'Destino final' : `Parada ${idx + 1}`}</span>
                    {tripStop?.distKm !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{Math.round(tripStop.distKm)} km</span>
                      </>
                    )}
                    {isNearLive && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          Bus estimado aquí
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right font-mono-num text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {tripStop ? formatTimeHHMM(tripStop.dep) : '—'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
