import {ArrowLeft, MapPin, Route, Search, X} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {BRAND_LOGO_PATH, SERVICE_COLORS, SUITE_URL} from '../lib/constants';
import type {RouteSummary, Stop} from '../types/gtfs';

interface QuickSearchModalProps {
  isOpen: boolean;
  stops: Stop[];
  routes: RouteSummary[];
  isDark: boolean;
  onClose: () => void;
  onSelectRoute: (route: RouteSummary) => void;
  onSelectStop: (stop: Stop) => void;
}

export function QuickSearchModal({
  isOpen,
  stops,
  routes,
  isDark,
  onClose,
  onSelectRoute,
  onSelectStop,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const base = import.meta.env.BASE_URL || '/';
  const logoSrc = `${base.endsWith('/') ? base : `${base}/`}${BRAND_LOGO_PATH}`;

  const matchedRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return routes.slice(0, 6);
    return routes
      .filter(
        (r) =>
          r.shortName.toLowerCase().includes(q) ||
          r.longName.toLowerCase().includes(q) ||
          r.serviceType.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [routes, query]);

  const matchedStops = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stops.slice(0, 8);
    return stops
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.city && s.city.toLowerCase().includes(q)),
      )
      .slice(0, 12);
  }, [stops, query]);

  if (!isOpen) return null;

  return (
    <div
      id="quick-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Búsqueda rápida de paradas y líneas"
      className="fixed inset-0 z-[700] flex items-end sm:items-center justify-center sm:p-6"
    >
      {/* Fondo scrim */}
      <div
        className="absolute inset-0 backdrop-blur-sm"
        style={{backgroundColor: 'var(--md-scrim)'}}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Contenedor bottom-sheet en móvil / modal centrado en escritorio */}
      <div className="relative z-10 w-full sm:max-w-3xl h-[88dvh] sm:h-auto sm:max-h-[82dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] border border-[var(--md-outline-variant)]/50 bg-[var(--md-surface-container-low)] shadow-2xl overflow-hidden pb-safe">
        {/* Indicador visual bottom-sheet en móvil */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-[var(--md-outline)]/50" />
        </div>

        {/* Cabecera */}
        <header className="px-4 sm:px-5 py-3 border-b border-[var(--md-outline-variant)]/45 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-2xl overflow-hidden border border-[var(--md-outline-variant)]/50 bg-[var(--md-surface-container-highest)] shrink-0">
              <img
                src={logoSrc}
                alt="Buses by XivIoT"
                width={40}
                height={40}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="text-sm font-bold text-[var(--md-on-surface)] truncate">
              Búsqueda rápida
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={SUITE_URL}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[var(--md-surface-container-high)] hover:bg-[var(--md-surface-container-highest)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] whitespace-nowrap md-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span className="hidden sm:inline">Volver a la Suite</span>
              <span className="sm:hidden">Suite</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar búsqueda rápida"
              className="h-11 w-11 rounded-full bg-[var(--md-surface-container-high)] hover:bg-[var(--md-surface-container-highest)] text-[var(--md-on-surface)] flex items-center justify-center md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </header>

        {/* Buscador */}
        <div className="px-4 sm:px-5 py-3 border-b border-[var(--md-outline-variant)]/45 shrink-0">
          <div className="flex items-center min-h-[48px] rounded-full border border-[var(--md-outline-variant)]/60 bg-[var(--md-surface-container-lowest)] px-4 focus-within:border-[var(--md-primary)] focus-within:ring-2 focus-within:ring-[var(--md-primary)]/20 md-transition">
            <Search className="h-4 w-4 shrink-0 text-[var(--md-primary)] mr-3" strokeWidth={2} />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Escribe una ciudad, estación o código de línea..."
              className="w-full bg-transparent text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/70 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="h-9 w-9 -mr-1.5 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            )}
          </div>
        </div>

        {/* Rejilla de resultados */}
        <div className="flex-1 min-h-0 native-scroll p-4 sm:p-5 bg-[var(--md-surface)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Columna Líneas */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--md-on-surface-variant)] px-1">
                <Route className="h-3.5 w-3.5 text-[var(--md-primary)]" strokeWidth={2} />
                <span className="tabular-nums">Líneas ({matchedRoutes.length})</span>
              </div>
              <div className="divide-y divide-[var(--md-outline-variant)]/35 rounded-[24px] border border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-low)] overflow-hidden">
                {matchedRoutes.map((r) => {
                  const cfg = SERVICE_COLORS[r.serviceType];
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        onSelectRoute(r);
                        onClose();
                      }}
                      className="w-full min-h-[56px] px-4 py-2.5 text-left hover:bg-[var(--md-surface-container-high)] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--md-primary)]"
                    >
                      <div className="flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)]">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{backgroundColor: isDark ? cfg.darkHex : cfg.hex}}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-[var(--md-on-surface)] font-mono-num">
                          {r.shortName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{r.serviceType}</span>
                      </div>
                      <div className="mt-0.5 text-sm font-medium text-[var(--md-on-surface)] truncate">
                        {r.longName}
                      </div>
                    </button>
                  );
                })}
                {matchedRoutes.length === 0 && (
                  <div className="p-4 text-xs text-[var(--md-on-surface-variant)]">
                    Sin líneas coincidentes.
                  </div>
                )}
              </div>
            </section>

            {/* Columna Paradas */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--md-on-surface-variant)] px-1">
                <MapPin className="h-3.5 w-3.5 text-[var(--md-primary)]" strokeWidth={2} />
                <span className="tabular-nums">Paradas ({matchedStops.length})</span>
              </div>
              <div className="divide-y divide-[var(--md-outline-variant)]/35 rounded-[24px] border border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-low)] overflow-hidden">
                {matchedStops.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onSelectStop(s);
                      onClose();
                    }}
                    className="w-full min-h-[52px] px-4 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[var(--md-surface-container-high)] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--md-primary)]"
                  >
                    <span className="text-sm font-medium text-[var(--md-on-surface)] truncate">
                      {s.name}
                    </span>
                    <span className="text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
                      {s.routes.length} lín.
                    </span>
                  </button>
                ))}
                {matchedStops.length === 0 && (
                  <div className="p-4 text-xs text-[var(--md-on-surface-variant)]">
                    Sin paradas coincidentes.
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
