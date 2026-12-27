import {
  ArrowLeftRight,
  Bookmark,
  BusFront,
  Calendar,
  Clock,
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
    <div className="flex flex-col pb-6">
      {/* Formulario Origen -> Destino */}
      <div className="p-4 border-b border-[var(--md-outline-variant)]/45 space-y-2.5 bg-[var(--md-surface-container-low)]/70">
        <div className="relative flex items-stretch gap-2">
          <div className="flex-1 min-w-0 space-y-2">
            {/* Origen */}
            <div className="relative">
              <div className="flex items-center min-h-[46px] rounded-2xl border border-[var(--md-outline-variant)]/55 bg-[var(--md-surface-container-lowest)] px-3.5 focus-within:border-[var(--md-primary)] focus-within:ring-2 focus-within:ring-[var(--md-primary)]/20 md-transition">
                <MapPin className="h-4 w-4 shrink-0 text-[var(--md-primary)] mr-2.5" strokeWidth={2} />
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
                  className="w-full min-w-0 bg-transparent text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/70 focus:outline-none"
                />
                {originId && (
                  <button
                    type="button"
                    aria-label="Limpiar origen"
                    onClick={() => {
                      onChangeOrigin('');
                      setOriginQuery('');
                    }}
                    className="h-9 w-9 -mr-1.5 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] flex items-center justify-center md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </button>
                )}
              </div>

              {focusedField === 'origin' && originSuggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-[52px] z-30 max-h-56 overflow-y-auto native-scroll rounded-2xl border border-[var(--md-outline-variant)]/55 bg-[var(--md-surface-container-lowest)] shadow-lg divide-y divide-[var(--md-outline-variant)]/30">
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
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-left text-sm hover:bg-[var(--md-surface-container)] md-transition flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate font-medium text-[var(--md-on-surface)]">
                          {s.name}
                        </span>
                        <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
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
              <div className="flex items-center min-h-[46px] rounded-2xl border border-[var(--md-outline-variant)]/55 bg-[var(--md-surface-container-lowest)] px-3.5 focus-within:border-[var(--md-primary)] focus-within:ring-2 focus-within:ring-[var(--md-primary)]/20 md-transition">
                <Navigation className="h-4 w-4 shrink-0 text-[var(--md-secondary)] mr-2.5" strokeWidth={2} />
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
                  className="w-full min-w-0 bg-transparent text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/70 focus:outline-none"
                />
                {destinationId && (
                  <button
                    type="button"
                    aria-label="Limpiar destino"
                    onClick={() => {
                      onChangeDestination('');
                      setDestQuery('');
                    }}
                    className="h-9 w-9 -mr-1.5 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] flex items-center justify-center md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </button>
                )}
              </div>

              {focusedField === 'dest' && destSuggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-[52px] z-30 max-h-56 overflow-y-auto native-scroll rounded-2xl border border-[var(--md-outline-variant)]/55 bg-[var(--md-surface-container-lowest)] shadow-lg divide-y divide-[var(--md-outline-variant)]/30">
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
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-left text-sm hover:bg-[var(--md-surface-container)] md-transition flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate font-medium text-[var(--md-on-surface)]">
                          {s.name}
                        </span>
                        <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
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
            className="w-11 shrink-0 rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] hover:opacity-90 active:scale-[0.97] md-transition flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            <ArrowLeftRight className="h-4 w-4 rotate-90" strokeWidth={2} />
          </button>
        </div>

        {/* Selector de fecha + Guardar favorito */}
        <div className="flex items-center gap-2">
          <label className="flex-1 min-h-[44px] flex items-center gap-2.5 rounded-2xl border border-[var(--md-outline-variant)]/55 bg-[var(--md-surface-container-lowest)] px-3.5 text-xs sm:text-sm text-[var(--md-on-surface)]">
            <Calendar className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" strokeWidth={2} />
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
              className="min-h-[44px] shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-4 text-xs font-semibold hover:opacity-90 active:scale-[0.98] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              <Bookmark className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Guardar</span>
            </button>
          )}
        </div>
      </div>

      {/* Estado inicial sin origen/destino completo */}
      {(!originId || !destinationId) && (
        <div className="p-4 space-y-3">
          <div className="space-y-1 px-0.5">
            <h2 className="text-sm font-semibold text-[var(--md-on-surface)]">
              Trayectos habituales
            </h2>
            <p className="text-xs text-[var(--md-on-surface-variant)] leading-relaxed">
              Elige un corredor o introduce origen y destino arriba para consultar horarios sin conexión.
            </p>
          </div>
          <div className="rounded-[24px] border border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-low)] overflow-hidden divide-y divide-[var(--md-outline-variant)]/35">
            {popularPairs.map((pair) => (
              <button
                key={`${pair.originId}-${pair.destId}`}
                type="button"
                onClick={() => {
                  onChangeOrigin(pair.originId);
                  onChangeDestination(pair.destId);
                }}
                className="w-full min-h-[52px] px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-[var(--md-surface-container-high)] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--md-primary)]"
              >
                <span className="text-sm font-medium text-[var(--md-on-surface)] truncate">
                  {pair.label}
                </span>
                <span className="text-xs font-medium text-[var(--md-primary)] shrink-0">
                  Consultar
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cargando fragmentos de horario */}
      {originId && destinationId && isLoadingSchedules && (
        <div className="p-6 text-center space-y-2">
          <div className="mx-auto h-6 w-6 rounded-full border-2 border-[var(--md-primary-container)] border-t-[var(--md-primary)] animate-spin" />
          <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
            Cargando expediciones locales...
          </p>
        </div>
      )}

      {/* Sin resultados */}
      {originId && destinationId && !isLoadingSchedules && expeditions.length === 0 && (
        <div className="p-4">
          <div className="rounded-[24px] border border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-low)] p-5 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[var(--md-on-surface)]">
              Sin expediciones directas
            </p>
            <p className="text-xs text-[var(--md-on-surface-variant)] leading-relaxed">
              {serviceFilter !== 'Todos'
                ? `Prueba cambiando el filtro "${serviceFilter}" a "Todos" o elige otra fecha.`
                : 'No hay salidas directas entre estas paradas para la fecha seleccionada.'}
            </p>
          </div>
        </div>
      )}

      {/* Listado de expediciones */}
      {originId && destinationId && !isLoadingSchedules && expeditions.length > 0 && (
        <div className="divide-y divide-[var(--md-outline-variant)]/40">
          <div className="px-4 py-2.5 flex items-center justify-between text-xs text-[var(--md-on-surface-variant)] bg-[var(--md-surface-container-low)]/70">
            <span className="tabular-nums">
              <strong className="font-semibold text-[var(--md-on-surface)]">
                {expeditions.length}
              </strong>{' '}
              expediciones · {serviceFilter}
            </span>
          </div>

          {expeditions.map((exp) => {
            const isSelected = activeExpeditionId === exp.tripId;
            const colorCfg = SERVICE_COLORS[exp.route.serviceType];
            const serviceDotColor = isDark ? colorCfg.darkHex : colorCfg.hex;

            const waText = `Bus ${exp.route.shortName} (${exp.route.serviceType}): ${exp.originStopName} ${exp.departureTime} → ${exp.destinationStopName} ${exp.arrivalTime} · ${buildDeepLinkUrl({originId: exp.originStopId, destinationId: exp.destinationStopId})}`;

            const statusClasses =
              exp.isImminent
                ? 'bg-[var(--md-warning-container)] text-[var(--md-on-warning-container)]'
                : exp.statusKind === 'en_route'
                  ? 'bg-[var(--md-success-container)] text-[var(--md-on-success-container)]'
                  : exp.statusKind === 'finished'
                    ? 'bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)]'
                    : 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]';

            return (
              <div
                key={exp.tripId}
                className={`p-4 md-transition ${
                  isSelected
                    ? 'bg-[var(--md-primary-container)]/30'
                    : 'bg-[var(--md-surface)] hover:bg-[var(--md-surface-container-low)]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Metadatos en una línea limpia con separadores · */}
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--md-on-surface-variant)]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--md-on-surface)]">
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

                    {/* Horas y duración tabulares */}
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-lg font-bold tracking-tight text-[var(--md-on-surface)] font-mono-num">
                        {exp.departureTime}
                      </span>
                      <span className="text-xs text-[var(--md-on-surface-variant)]" aria-hidden="true">
                        →
                      </span>
                      <span className="text-lg font-bold tracking-tight text-[var(--md-on-surface)] font-mono-num">
                        {exp.arrivalTime}
                      </span>
                      <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                        {formatDurationMinutes(exp.durationMinutes)}
                      </span>
                    </div>

                    {/* Estado semántico con icono + texto */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClasses}`}
                      >
                        <Clock className="h-3 w-3 shrink-0" strokeWidth={2} />
                        <span>{exp.statusLabel}</span>
                      </span>
                      {exp.theoreticalPosition && (
                        <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                          {exp.theoreticalPosition.progressPercent}% del recorrido
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Precio tabular */}
                  <div className="text-right shrink-0 space-y-0.5">
                    {exp.priceEur !== undefined && (
                      <div className="text-sm font-bold text-[var(--md-on-surface)] tabular-nums">
                        {exp.priceEur.toFixed(2).replace('.', ',')} €
                      </div>
                    )}
                    <div className="text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                      {exp.distanceKm} km · {exp.stopsCount} par.
                    </div>
                  </div>
                </div>

                {/* Acciones táctiles redondeadas M3 */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectExpedition(exp)}
                    className={`min-h-[40px] px-4 rounded-full text-xs font-semibold md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] ${
                      isSelected
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] hover:opacity-90'
                    }`}
                  >
                    {isSelected ? 'Viendo en mapa' : 'Ver en mapa'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenRouteDetail(exp.route.id, exp.dir)}
                    className="min-h-[40px] px-3.5 rounded-full bg-[var(--md-surface-container-high)] text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
                  >
                    Paradas
                  </button>

                  {exp.statusKind !== 'finished' && (
                    <a
                      href={BUS_LOCATOR_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 rounded-full bg-[var(--md-surface-container-high)] text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] inline-flex items-center gap-1.5 md-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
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
                    className="min-h-[40px] min-w-[40px] rounded-full bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] inline-flex items-center justify-center md-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" strokeWidth={2} />
                  </a>

                  <button
                    type="button"
                    onClick={() => handleCopyShare(exp)}
                    aria-label="Compartir enlace del trayecto"
                    title="Copiar enlace"
                    className="min-h-[40px] px-3 rounded-full bg-[var(--md-surface-container-high)] text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] inline-flex items-center gap-1.5 md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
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
