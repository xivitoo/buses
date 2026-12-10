import {
  BusFront,
  Download,
  LocateFixed,
  Moon,
  Search,
  Sun,
  WifiOff,
} from 'lucide-react';
import {SERVICE_COLORS, SERVICE_FILTERS} from '../lib/constants';
import type {ServiceFilter} from '../types/gtfs';

interface FloatingTopBarProps {
  serviceFilter: ServiceFilter;
  onChangeServiceFilter: (filter: ServiceFilter) => void;
  onOpenQuickSearch: () => void;
  onOpenLocateBus: () => void;
  onGeolocate: () => void;
  isLocating: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  isOnline: boolean;
  canShowInstall: boolean;
  onInstallClick: () => void;
}

export function FloatingTopBar({
  serviceFilter,
  onChangeServiceFilter,
  onOpenQuickSearch,
  onOpenLocateBus,
  onGeolocate,
  isLocating,
  isDark,
  onToggleTheme,
  isOnline,
  canShowInstall,
  onInstallClick,
}: FloatingTopBarProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-14 lg:top-3 z-[500] px-3 lg:px-4 pt-safe">
      <div className="mx-auto max-w-4xl flex flex-col items-center gap-2">
        {/* Fila 1: Búsqueda rápida + Localizar mi bus + acciones 44x44 */}
        <div className="pointer-events-auto w-full flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenQuickSearch}
            className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#171717]/95 backdrop-blur-md px-3.5 text-left text-sm text-neutral-500 dark:text-neutral-400 shadow-sm hover:border-neutral-300 dark:hover:border-neutral-700 active:scale-[0.99] transition cursor-pointer"
          >
            <Search className="h-4 w-4 shrink-0 text-neutral-700 dark:text-neutral-300" strokeWidth={2} />
            <span className="truncate">Buscar parada, ciudad o línea de bus...</span>
          </button>

          <button
            type="button"
            onClick={onOpenLocateBus}
            className="min-h-[44px] shrink-0 inline-flex items-center gap-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 px-3.5 text-xs sm:text-sm font-semibold shadow-sm hover:bg-neutral-800 dark:hover:bg-neutral-200 active:scale-[0.98] transition whitespace-nowrap cursor-pointer"
          >
            <BusFront className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span className="hidden sm:inline">Localizar mi bus</span>
            <span className="sm:hidden">Localizar</span>
          </button>

          <button
            type="button"
            onClick={onGeolocate}
            aria-label="Geolocalizar mi ubicación"
            title="Mi ubicación"
            className="h-11 w-11 shrink-0 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#171717]/95 backdrop-blur-md text-neutral-900 dark:text-neutral-100 shadow-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-[0.98] transition flex items-center justify-center cursor-pointer"
          >
            <LocateFixed
              className={`h-4 w-4 ${isLocating ? 'opacity-50' : ''}`}
              strokeWidth={2}
            />
          </button>

          {canShowInstall && (
            <button
              type="button"
              onClick={onInstallClick}
              aria-label="Instalar aplicación PWA"
              title="Instalar app"
              className="h-11 w-11 shrink-0 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#171717]/95 backdrop-blur-md text-neutral-900 dark:text-neutral-100 shadow-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-[0.98] transition flex items-center justify-center cursor-pointer"
            >
              <Download className="h-4 w-4" strokeWidth={2} />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={isDark ? 'Modo claro' : 'Modo oscuro'}
            className="h-11 w-11 shrink-0 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#171717]/95 backdrop-blur-md text-neutral-900 dark:text-neutral-100 shadow-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-[0.98] transition flex items-center justify-center cursor-pointer"
          >
            {isDark ? (
              <Sun className="h-4 w-4" strokeWidth={2} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={2} />
            )}
          </button>
        </div>

        {/* Fila 2: Filtro segmentado horizontal por tipo de servicio */}
        <div
          role="group"
          aria-label="Filtrar por tipo de servicio"
          className="pointer-events-auto max-w-full overflow-x-auto native-scroll flex items-center gap-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#171717]/95 backdrop-blur-md p-1 shadow-sm"
        >
          {SERVICE_FILTERS.map((item) => {
            const active = serviceFilter === item;
            const colorCfg = item !== 'Todos' ? SERVICE_COLORS[item] : null;
            return (
              <button
                key={item}
                type="button"
                onClick={() => onChangeServiceFilter(item)}
                className={`min-h-[36px] shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {colorCfg && (
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{backgroundColor: isDark ? colorCfg.darkHex : colorCfg.hex}}
                    aria-hidden="true"
                  />
                )}
                <span>{item}</span>
              </button>
            );
          })}
        </div>

        {/* Banner inteligente #offline-banner: visible solo si !navigator.onLine */}
        {!isOnline && (
          <div
            id="offline-banner"
            role="status"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-neutral-800 dark:border-neutral-200 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 px-3.5 py-2 text-xs font-medium shadow-md"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>Sin conexión · Consultando base GTFS local en IndexedDB</span>
          </div>
        )}
      </div>
    </div>
  );
}
