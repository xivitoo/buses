import {
  ArrowLeftRight,
  Bookmark,
  BusFront,
  Calendar,
  MapPin,
  MessageCircle,
  Navigation,
  Share2,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {BUS_LOCATOR_URL, SERVICE_COLORS} from '../lib/constants';
import {
  buildDeepLinkUrl,
  buildWhatsAppShareUrl,
  formatDurationMinutes,
} from '../lib/gtfsEngine';
import type {
  ExpeditionResult,
  RouteSummary,
  ServiceFilter,
  Stop,
} from '../types/gtfs';

interface SearchPanelProps {
  stops: Stop[];
  routes: RouteSummary[];
  originId: string;
  destinationId: string;
  dateInput: string;
  serviceFilter: ServiceFilter;
  expeditions: ExpeditionResult[];
  activeExpeditionId: string | null;
  isLoadingSchedules: boolean;
  isDark: boolean;
  onChangeOrigin: (stopId: string) => void;
  onChangeDestination: (stopId: string) => void;
  onSwapStops: () => void;
  onChangeDate: (dateStr: string) => void;
  onSelectExpedition: (exp: ExpeditionResult) => void;
  onOpenRouteDetail: (routeId: string, dir: 0 | 1) => void;
  onSaveCorridorFavorite: (
    origin: Stop,
    dest: Stop,
    route?: RouteSummary,
    dir?: 0 | 1,
  ) => void;
}

export function SearchPanel({
  stops,
  routes,
  originId,
  destinationId,
  dateInput,
  serviceFilter,
  expeditions,
  activeExpeditionId,
  isLoadingSchedules,
  isDark,
  onChangeOrigin,
  onChangeDestination,
  onSwapStops,
  onChangeDate,
  onSelectExpedition,
  onOpenRouteDetail,
  onSaveCorridorFavorite,
}: SearchPanelProps) {
  const stopMap = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);

  const popularPairs = useMemo(() => {
    const seenLabels = new Set<string>();
    const pairs: {originId: string; destId: string; label: string; shortName: string}[] = [];
    const sortedRoutes = [...routes].sort((a, b) => b.tripCount - a.tripCount);

    for (const r of sortedRoutes) {
      if (r.stops0.length < 2) continue;
      const oId = r.stops0[0];
      const dId = r.stops0[r.stops0.length - 1];
      if (!oId || !dId || oId === dId) continue;
      const oStop = stopMap.get(oId);
      const dStop = stopMap.get(dId);
      if (!oStop || !dStop) continue;
      const label = `${oStop.name} → ${dStop.name}`;
      if (seenLabels.has(label)) continue;
      seenLabels.add(label);
      pairs.push({originId: oId, destId: dId, label, shortName: r.shortName});
      if (pairs.length >= 5) break;
    }
    return pairs;
  }, [routes, stopMap]);

  const [originQuery, setOriginQuery] = useState('');
  const [destQuery, setDestQuery] = useState('');
  const [focusedField, setFocusedField] = useState<'origin' | 'dest' | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const originStop = originId ? stopMap.get(originId) : undefined;
  const destStop = destinationId ? stopMap.get(destinationId) : undefined;

  const filterStops = (query: string, excludeId?: string) => {
    const q = query.trim().toLowerCase();
    const list = stops.filter((s) => s.id !== excludeId);
    if (!q) return list.slice(0, 8);
    return list
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.city && s.city.toLowerCase().includes(q)) ||
          s.id.toLowerCase().includes(q),
      )
      .slice(0, 10);
  };

  const originSuggestions = useMemo(
    () => (focusedField === 'origin' ? filterStops(originQuery, destinationId) : []),
    [focusedField, originQuery, destinationId, stops],
  );

  const destSuggestions = useMemo(
    () => (focusedField === 'dest' ? filterStops(destQuery, originId) : []),
    [focusedField, destQuery, originId, stops],
  );

  const handleCopyShare = async (exp: ExpeditionResult) => {
    const shareUrl = buildDeepLinkUrl({
      originId: exp.originStopId,
      destinationId: exp.destinationStopId,
    });
    const text = `Bus ${exp.route.shortName}: ${exp.originStopName} (${exp.departureTime}) → ${exp.destinationStopName} (${exp.arrivalTime}) · ${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({title: 'Trayecto Buses by XivIoT', text, url: shareUrl});
        return;
      } catch {
        // Fallback a portapapeles
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(exp.tripId);
      setTimeout(() => setCopiedId((prev) => (prev === exp.tripId ? null : prev)), 2000);
    } catch {
      // Ignorar si portapapeles bloqueado
    }
  };

  return (
    <div className="flex flex-col">
      {/* Formulario Origen -> Destino */}
      <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 space-y-2.5 bg-neutral-50/70 dark:bg-[#141414]">
        <div className="relative flex items-stretch gap-2">
          <div className="flex-1 min-w-0 space-y-2">
            {/* Origen */}
            <div className="relative">
              <div className="flex items-center min-h-[44px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] px-3 focus-within:border-neutral-900 dark:focus-within:border-neutral-200 transition-colors">
                <MapPin className="h-4 w-4 shrink-0 text-neutral-500 dark:text-neutral-400 mr-2" strokeWidth={2} />
                <input
                  type="text"
                  value={focusedField === 'origin' ? originQuery : originStop?.name || originQuery}
                  onFocus={() => {
                    setFocusedField('origin');
                    setOriginQuery('');
                  }}
                  onBlur={() => setTimeout(() => setFocusedField((f) => (f === 'origin' ? null : f)), 160)}
                  onChange={(e) => setOriginQuery(e.target.value)}
                  placeholder="Origen (ciudad o estación)"
                  aria-label="Parada de origen"
                  className="w-full min-w-0 bg-transparent text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none"
                />
                {originId && (
                  <button
                    type="button"
                    aria-label="Limpiar origen"
                    onClick={() => {
                      onChangeOrigin('');
                      setOriginQuery('');
                    }}
                    className="p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                )}
              </div>

              {focusedField === 'origin' && originSuggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-[48px] z-30 max-h-56 overflow-y-auto native-scroll rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] shadow-lg divide-y divide-neutral-100 dark:divide-neutral-800">
                  {originSuggestions.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onChangeOrigin(s.id);
                          setOriginQuery(s.name);
                          setFocusedField(null);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 text-left text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate font-medium text-neutral-900 dark:text-neutral-100">
                          {s.name}
                        </span>
                        <span className="text-xs text-neutral-400 font-mono-num shrink-0">
                          {s.routes.length} lín.
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Destino */}
            <div className="relative">
              <div className="flex items-center min-h-[44px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] px-3 focus-within:border-neutral-900 dark:focus-within:border-neutral-200 transition-colors">
                <Navigation className="h-4 w-4 shrink-0 text-neutral-500 dark:text-neutral-400 mr-2" strokeWidth={2} />
                <input
                  type="text"
                  value={focusedField === 'dest' ? destQuery : destStop?.name || destQuery}
                  onFocus={() => {
                    setFocusedField('dest');
                    setDestQuery('');
                  }}
                  onBlur={() => setTimeout(() => setFocusedField((f) => (f === 'dest' ? null : f)), 160)}
                  onChange={(e) => setDestQuery(e.target.value)}
                  placeholder="Destino (ciudad o estación)"
                  aria-label="Parada de destino"
                  className="w-full min-w-0 bg-transparent text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none"
                />
                {destinationId && (
                  <button
                    type="button"
                    aria-label="Limpiar destino"
                    onClick={() => {
                      onChangeDestination('');
                      setDestQuery('');
                    }}
                    className="p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                )}
              </div>

              {focusedField === 'dest' && destSuggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-[48px] z-30 max-h-56 overflow-y-auto native-scroll rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] shadow-lg divide-y divide-neutral-100 dark:divide-neutral-800">
                  {destSuggestions.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onChangeDestination(s.id);
                          setDestQuery(s.name);
                          setFocusedField(null);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 text-left text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate font-medium text-neutral-900 dark:text-neutral-100">
                          {s.name}
                        </span>
                        <span className="text-xs text-neutral-400 font-mono-num shrink-0">
                          {s.routes.length} lín.
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Botón intercambio rápido de sentido */}
          <button
            type="button"
            onClick={onSwapStops}
            aria-label="Intercambiar origen y destino"
            title="Intercambiar sentido"
            className="w-11 shrink-0 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-[0.98] transition flex items-center justify-center cursor-pointer"
          >
            <ArrowLeftRight className="h-4 w-4 rotate-90" strokeWidth={2} />
          </button>
        </div>

        {/* Selector de fecha + Guardar favorito si hay trayecto */}
        <div className="flex items-center gap-2">
          <label className="flex-1 min-h-[44px] flex items-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] px-3 text-xs sm:text-sm text-neutral-900 dark:text-neutral-100">
            <Calendar className="h-4 w-4 shrink-0 text-neutral-500 dark:text-neutral-400" strokeWidth={2} />
            <input
              type="date"
              value={dateInput}
              onChange={(e) => onChangeDate(e.target.value)}
              aria-label="Fecha del viaje"
              className="w-full bg-transparent font-mono-num focus:outline-none cursor-pointer"
            />
          </label>

          {originStop && destStop && (
            <button
              type="button"
              onClick={() => onSaveCorridorFavorite(originStop, destStop, expeditions[0]?.route, expeditions[0]?.dir)}
              className="min-h-[44px] shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] px-3 text-xs font-medium text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-[0.98] transition cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Guardar</span>
            </button>
          )}
        </div>
      </div>

      {/* Estado inicial sin origen/destino completo */}
      {(!originId || !destinationId) && (
        <div className="p-4 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Trayectos habituales
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Selecciona un corredor o escribe origen y destino arriba para consultar horarios offline.
            </p>
          </div>
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] overflow-hidden">
            {popularPairs.map((pair) => (
              <button
                key={`${pair.originId}-${pair.destId}`}
                type="button"
                onClick={() => {
                  onChangeOrigin(pair.originId);
                  onChangeDestination(pair.destId);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/70 transition-colors cursor-pointer"
              >
                <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                  {pair.label}
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0">
                  Consultar
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cargando fragmentos de horario */}
      {originId && destinationId && isLoadingSchedules && (
        <div className="p-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
          Cargando expediciones locales...
        </div>
      )}

      {/* Sin resultados */}
      {originId && destinationId && !isLoadingSchedules && expeditions.length === 0 && (
        <div className="p-5 text-center space-y-1.5">
          <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
            Sin expediciones directas encontradas
          </p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {serviceFilter !== 'Todos'
              ? `Prueba cambiando el filtro "${serviceFilter}" a "Todos" o elige otra fecha.`
              : 'No hay salidas directas entre estas paradas para la fecha seleccionada.'}
          </p>
        </div>
      )}

      {/* Listado limpio de expediciones */}
      {originId && destinationId && !isLoadingSchedules && expeditions.length > 0 && (
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
          <div className="px-4 py-2.5 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 bg-neutral-50/50 dark:bg-[#141414]">
            <span>
              <strong className="font-semibold text-neutral-900 dark:text-neutral-100 font-mono-num">
                {expeditions.length}
              </strong>{' '}
              expediciones encontradas
            </span>
            <span>{serviceFilter}</span>
          </div>

          {expeditions.map((exp) => {
            const isSelected = activeExpeditionId === exp.tripId;
            const colorCfg = SERVICE_COLORS[exp.route.serviceType];
            const serviceDotColor = isDark ? colorCfg.darkHex : colorCfg.hex;

            const waText = `Bus ${exp.route.shortName} (${exp.route.serviceType}): ${exp.originStopName} ${exp.departureTime} → ${exp.destinationStopName} ${exp.arrivalTime} · ${buildDeepLinkUrl({originId: exp.originStopId, destinationId: exp.destinationStopId})}`;

            return (
              <div
                key={exp.tripId}
                className={`p-4 transition-colors ${
                  isSelected
                    ? 'bg-neutral-100/90 dark:bg-neutral-800/60'
                    : 'bg-white dark:bg-[#171717] hover:bg-neutral-50 dark:hover:bg-neutral-800/35'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Línea + Tipo servicio + Días (sin píldoras) */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-neutral-100">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{backgroundColor: serviceDotColor}}
                          aria-hidden="true"
                        />
                        {exp.route.shortName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{exp.route.serviceType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{exp.operatingDaysLabel}</span>
                    </div>

                    {/* Horas y duración en .font-mono-num */}
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-lg font-bold tracking-tight text-neutral-950 dark:text-white font-mono-num">
                        {exp.departureTime}
                      </span>
                      <span className="text-xs text-neutral-400" aria-hidden="true">
                        →
                      </span>
                      <span className="text-lg font-bold tracking-tight text-neutral-950 dark:text-white font-mono-num">
                        {exp.arrivalTime}
                      </span>
                      <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-num">
                        {formatDurationMinutes(exp.durationMinutes)}
                      </span>
                    </div>

                    {/* Estado teórico estrictamente monocromo */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                          exp.isImminent
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                            : exp.statusKind === 'finished'
                              ? 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400'
                              : 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100'
                        }`}
                      >
                        {exp.statusLabel}
                      </span>
                      {exp.theoreticalPosition && (
                        <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono-num">
                          {exp.theoreticalPosition.progressPercent}% del recorrido
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Precio tabular */}
                  <div className="text-right shrink-0 space-y-1">
                    {exp.priceEur !== undefined && (
                      <div className="text-sm font-bold text-neutral-950 dark:text-white font-mono-num">
                        {exp.priceEur.toFixed(2).replace('.', ',')} €
                      </div>
                    )}
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono-num">
                      {exp.distanceKm} km · {exp.stopsCount} par.
                    </div>
                  </div>
                </div>

                {/* Acciones táctiles */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectExpedition(exp)}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      isSelected
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                        : 'border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1c1c1c] text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {isSelected ? 'Viendo en mapa' : 'Ver en mapa'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenRouteDetail(exp.route.id, exp.dir)}
                    className="min-h-[40px] px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1c1c1c] text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
                  >
                    Paradas
                  </button>

                  {exp.statusKind !== 'finished' && (
                    <a
                      href={BUS_LOCATOR_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1c1c1c] text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1 transition"
                    >
                      <BusFront className="h-3.5 w-3.5" strokeWidth={2} />
                      <span>Localizar</span>
                    </a>
                  )}

                  <a
                    href={buildWhatsAppShareUrl(waText)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Compartir por WhatsApp"
                    title="Compartir por WhatsApp"
                    className="min-h-[40px] min-w-[40px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1c1c1c] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center transition"
                  >
                    <MessageCircle className="h-3.5 w-3.5" strokeWidth={2} />
                  </a>

                  <button
                    type="button"
                    onClick={() => handleCopyShare(exp)}
                    aria-label="Compartir enlace del trayecto"
                    title="Copiar enlace"
                    className="min-h-[40px] px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1c1c1c] text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" strokeWidth={2} />
                    {copiedId === exp.tripId && <span>Copiado</span>}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
