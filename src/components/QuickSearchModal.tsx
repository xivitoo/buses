import {ArrowLeft, MapPin, Route, Search, X} from 'lucide-react';
import {useMemo, useState} from 'react';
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
      className="fixed inset-0 z-[700] flex flex-col bg-neutral-50/98 dark:bg-[#0f0f0f]/98 backdrop-blur-md pt-safe pb-safe"
    >
      {/* Cabecera con logo + Volver a la Suite + Cerrar */}
      <header className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-950 shrink-0">
            <img
              src={logoSrc}
              alt="Buses by XivIoT"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover grayscale"
            />
          </div>
          <span className="text-sm font-bold text-neutral-950 dark:text-white truncate">
            Búsqueda rápida
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={SUITE_URL}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] px-3 text-xs font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span className="hidden sm:inline">Volver a la Suite</span>
            <span className="sm:hidden">Suite</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar búsqueda rápida"
            className="h-11 w-11 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </header>

      {/* Buscador */}
      <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
        <div className="mx-auto max-w-4xl flex items-center min-h-[48px] rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171717] px-4 focus-within:border-neutral-900 dark:focus-within:border-white transition-colors">
          <Search className="h-4 w-4 shrink-0 text-neutral-500 mr-3" strokeWidth={2} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Escribe una ciudad, estación o código de línea..."
            className="w-full bg-transparent text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* Rejilla de resultados */}
      <div className="flex-1 min-h-0 native-scroll p-4">
        <div className="mx-auto max-w-4xl grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Columna Líneas */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              <Route className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Líneas ({matchedRoutes.length})</span>
            </div>
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] overflow-hidden">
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
                    className="w-full min-h-[54px] px-3.5 py-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{backgroundColor: isDark ? cfg.darkHex : cfg.hex}}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-neutral-950 dark:text-white">
                        {r.shortName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{r.serviceType}</span>
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-neutral-800 dark:text-neutral-200 truncate">
                      {r.longName}
                    </div>
                  </button>
                );
              })}
              {matchedRoutes.length === 0 && (
                <div className="p-4 text-xs text-neutral-500">Sin líneas coincidentes.</div>
              )}
            </div>
          </section>

          {/* Columna Paradas */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Paradas ({matchedStops.length})</span>
            </div>
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] overflow-hidden">
              {matchedStops.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onSelectStop(s);
                    onClose();
                  }}
                  className="w-full min-h-[52px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors cursor-pointer"
                >
                  <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                    {s.name}
                  </span>
                  <span className="text-xs text-neutral-400 font-mono-num shrink-0">
                    {s.routes.length} lín.
                  </span>
                </button>
              ))}
              {matchedStops.length === 0 && (
                <div className="p-4 text-xs text-neutral-500">Sin paradas coincidentes.</div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
