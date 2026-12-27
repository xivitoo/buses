import {ChevronRight, Search} from 'lucide-react';
import {useMemo, useState} from 'react';
import {SERVICE_COLORS} from '../lib/constants';
import type {RouteSummary, ServiceFilter} from '../types/gtfs';

interface LinesPanelProps {
  routes: RouteSummary[];
  serviceFilter: ServiceFilter;
  isDark: boolean;
  onSelectRoute: (route: RouteSummary) => void;
}

const PAGE_SIZE = 80;

export function LinesPanel({
  routes,
  serviceFilter,
  isDark,
  onSelectRoute,
}: LinesPanelProps) {
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return routes.filter((r) => {
      if (serviceFilter !== 'Todos' && r.serviceType !== serviceFilter) return false;
      if (!q) return true;
      return (
        r.shortName.toLowerCase().includes(q) ||
        r.longName.toLowerCase().includes(q) ||
        r.originName.toLowerCase().includes(q) ||
        r.destinationName.toLowerCase().includes(q)
      );
    });
  }, [routes, serviceFilter, query]);

  const visibleRoutes = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );
  const remainingCount = Math.max(0, filtered.length - visibleRoutes.length);

  return (
    <div className="flex flex-col pb-6">
      <div className="p-4 border-b border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-low)]/70 space-y-2.5">
        <div className="flex items-center min-h-[44px] rounded-full border border-[var(--md-outline-variant)]/55 bg-[var(--md-surface-container-lowest)] px-4 focus-within:border-[var(--md-primary)] focus-within:ring-2 focus-within:ring-[var(--md-primary)]/20 md-transition">
          <Search className="h-4 w-4 shrink-0 text-[var(--md-primary)] mr-2.5" strokeWidth={2} />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Filtrar líneas por código o ciudad..."
            aria-label="Filtrar líneas"
            className="w-full min-w-0 bg-transparent text-sm text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/70 focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-between text-xs text-[var(--md-on-surface-variant)] tabular-nums px-1">
          <span>{filtered.length} líneas · {serviceFilter}</span>
        </div>
      </div>

      <div className="divide-y divide-[var(--md-outline-variant)]/35">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--md-on-surface-variant)]">
            No hay líneas que coincidan con el filtro actual.
          </div>
        ) : (
          <>
            {visibleRoutes.map((route) => {
              const colorCfg = SERVICE_COLORS[route.serviceType];
              const dotColor = isDark ? colorCfg.darkHex : colorCfg.hex;
              return (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => onSelectRoute(route)}
                  className="w-full min-h-[68px] px-4 py-3 text-left flex items-center justify-between gap-3 bg-[var(--md-surface)] hover:bg-[var(--md-surface-container-low)] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--md-primary)]"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{backgroundColor: dotColor}}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-[var(--md-on-surface)] font-mono-num truncate">
                        {route.shortName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{route.serviceType}</span>
                    </div>
                    <div className="text-sm font-medium text-[var(--md-on-surface)] truncate">
                      {route.longName}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)] tabular-nums">
                      <span>{route.stops0.length} paradas</span>
                      <span aria-hidden="true">·</span>
                      <span>{route.distanceKm} km</span>
                      {route.minPriceEur !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>desde {route.minPriceEur.toFixed(2).replace('.', ',')} €</span>
                        </>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" strokeWidth={2} />
                </button>
              );
            })}

            {remainingCount > 0 && (
              <div className="p-4 bg-[var(--md-surface-container-low)]/70">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="w-full min-h-[44px] rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] text-xs font-semibold hover:opacity-90 md-transition cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
                >
                  Mostrar más líneas ({remainingCount} restantes)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
