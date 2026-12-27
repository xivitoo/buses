import {
  BusFront,
  Download,
  LocateFixed,
  Moon,
  Search,
  Sun,
  WifiOff,
} from 'lucide-react';
import {BUS_LOCATOR_URL, SERVICE_COLORS, SERVICE_FILTERS} from '../lib/constants';
import type {ServiceFilter} from '../types/gtfs';

interface FloatingTopBarProps {
  serviceFilter: ServiceFilter;
  onChangeServiceFilter: (filter: ServiceFilter) => void;
  onOpenQuickSearch: () => void;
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
  onGeolocate,
  isLocating,
  isDark,
  onToggleTheme,
  isOnline,
  canShowInstall,
  onInstallClick,
}: FloatingTopBarProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[68px] lg:top-3.5 z-[500] px-3 md:px-6 lg:px-4 pt-safe">
      <div className="mx-auto max-w-4xl flex flex-col items-center gap-2">
        {/* Fila 1: Búsqueda rápida + Localizar mi bus + acciones táctiles circulares */}
        <div className="pointer-events-auto w-full flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenQuickSearch}
            className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2.5 rounded-full border border-[var(--md-outline-variant)]/50 backdrop-blur-xl px-4 text-left text-sm text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60 active:scale-[0.99] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] shadow-sm"
            style={{backgroundColor: 'var(--md-bar-glass)'}}
          >
            <Search className="h-4 w-4 shrink-0 text-[var(--md-primary)]" strokeWidth={2} />
            <span className="truncate">Buscar parada, ciudad o línea...</span>
          </button>

          <a
            href={BUS_LOCATOR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] shrink-0 inline-flex items-center gap-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] px-4 text-xs sm:text-sm font-semibold hover:opacity-90 active:scale-[0.98] md-transition whitespace-nowrap shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--md-surface)]"
          >
            <BusFront className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span className="hidden sm:inline">Localizar mi bus</span>
            <span className="sm:hidden">Localizar</span>
          </a>

          <button
            type="button"
            onClick={onGeolocate}
            aria-label="Geolocalizar mi ubicación"
            title="Mi ubicación"
            className="h-11 w-11 shrink-0 rounded-full border border-[var(--md-outline-variant)]/50 backdrop-blur-xl text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] active:scale-[0.97] md-transition flex items-center justify-center cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            style={{backgroundColor: 'var(--md-bar-glass)'}}
          >
            <LocateFixed
              className={`h-[18px] w-[18px] ${isLocating ? 'opacity-50' : ''}`}
              strokeWidth={2}
            />
          </button>

          {canShowInstall && (
            <button
              type="button"
              onClick={onInstallClick}
              aria-label="Instalar aplicación PWA"
              title="Instalar app"
              className="h-11 w-11 shrink-0 rounded-full border border-[var(--md-outline-variant)]/50 bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] hover:opacity-90 active:scale-[0.97] md-transition flex items-center justify-center cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              <Download className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          )}

          {/* Toggle de tema visible solo en escritorio como acceso rápido junto al mapa */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={isDark ? 'Modo claro' : 'Modo oscuro'}
            className="hidden lg:flex h-11 w-11 shrink-0 rounded-full border border-[var(--md-outline-variant)]/50 backdrop-blur-xl text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] active:scale-[0.97] md-transition items-center justify-center cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            style={{backgroundColor: 'var(--md-bar-glass)'}}
          >
            {isDark ? (
              <Sun className="h-[18px] w-[18px]" strokeWidth={2} />
            ) : (
              <Moon className="h-[18px] w-[18px]" strokeWidth={2} />
            )}
          </button>
        </div>

        {/* Fila 2: Filtro segmentado horizontal M3 por tipo de servicio */}
        <div
          role="group"
          aria-label="Filtrar por tipo de servicio"
          className="pointer-events-auto max-w-full overflow-x-auto native-scroll flex items-center gap-1 rounded-full border border-[var(--md-outline-variant)]/50 backdrop-blur-xl p-1 shadow-sm"
          style={{backgroundColor: 'var(--md-bar-glass)'}}
        >
          {SERVICE_FILTERS.map((item) => {
            const active = serviceFilter === item;
            const colorCfg = item !== 'Todos' ? SERVICE_COLORS[item] : null;
            return (
              <button
                key={item}
                type="button"
                onClick={() => onChangeServiceFilter(item)}
                aria-pressed={active}
                className={`min-h-[36px] shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] ${
                  active
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-semibold'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]'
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

        {/* Banner semántico offline con icono y texto explícito */}
        {!isOnline && (
          <div
            id="offline-banner"
            role="status"
            className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl border border-[var(--md-warning)]/35 bg-[var(--md-warning-container)] text-[var(--md-on-warning-container)] px-4 py-2 text-xs font-semibold shadow-sm"
          >
            <WifiOff className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span>Sin conexión · Consultando base GTFS local</span>
          </div>
        )}
      </div>
    </div>
  );
}
