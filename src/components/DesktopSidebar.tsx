import {ArrowLeft, Bookmark, Moon, Route, Search, Sun} from 'lucide-react';
import type {ReactNode} from 'react';
import {BRAND_LOGO_PATH, KOFI_URL, SUITE_URL} from '../lib/constants';
import type {AppTab} from '../types/gtfs';
import {KofiCupIcon} from './KofiBanner';

interface DesktopSidebarProps {
  activeTab: AppTab;
  isDark: boolean;
  onToggleTheme: () => void;
  onChangeTab: (tab: AppTab) => void;
  onResetView: () => void;
  onOpenQuickSearch: () => void;
  children: ReactNode;
}

export function DesktopSidebar({
  activeTab,
  isDark,
  onToggleTheme,
  onChangeTab,
  onResetView,
  onOpenQuickSearch,
  children,
}: DesktopSidebarProps) {
  const base = import.meta.env.BASE_URL || '/';
  const logoSrc = `${base.endsWith('/') ? base : `${base}/`}${BRAND_LOGO_PATH}`;

  const tabs: {id: AppTab; label: string; icon: typeof Search}[] = [
    {id: 'search', label: 'Buscar', icon: Search},
    {id: 'lines', label: 'Líneas', icon: Route},
    {id: 'favorites', label: 'Favoritos', icon: Bookmark},
  ];

  return (
    <div className="hidden lg:flex shrink-0 h-dvh z-20">
      {/* Navigation Rail M3 (w-[88px]) */}
      <nav
        aria-label="Navegación principal"
        className="w-[88px] shrink-0 sticky top-0 h-dvh flex flex-col items-center justify-between py-4 bg-[var(--md-surface-container-low)] border-r border-[var(--md-outline-variant)]/45"
      >
        {/* Logo superior */}
        <div className="flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={onResetView}
            aria-label="Restablecer vista del mapa"
            title="Buses by XivIoT — Restablecer mapa"
            className="h-11 w-11 rounded-2xl overflow-hidden bg-[var(--md-surface-container-highest)] border border-[var(--md-outline-variant)]/50 shrink-0 active:scale-[0.97] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            <img
              src={logoSrc}
              alt="Buses by XivIoT"
              width={44}
              height={44}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </button>
        </div>

        {/* Destinos centrados */}
        <div className="flex flex-col items-center gap-3 w-full px-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className="group w-full flex flex-col items-center gap-1 py-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] rounded-2xl"
              >
                <span
                  className={`h-8 w-14 rounded-full flex items-center justify-center md-transition ${
                    active
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                      : 'text-[var(--md-on-surface-variant)] group-hover:bg-[var(--md-surface-container-high)] group-hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.2 : 1.9} />
                </span>
                <span
                  className={`text-[11px] leading-none whitespace-nowrap md-transition ${
                    active
                      ? 'font-semibold text-[var(--md-on-surface)]'
                      : 'font-medium text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Utilidades inferiores */}
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={isDark ? 'Modo claro' : 'Modo oscuro'}
            className="h-11 w-11 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] flex items-center justify-center md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            {isDark ? (
              <Sun className="h-[18px] w-[18px]" strokeWidth={2} />
            ) : (
              <Moon className="h-[18px] w-[18px]" strokeWidth={2} />
            )}
          </button>

          <a
            href={KOFI_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Apoyar con una donación en Ko-fi"
            title="Donación en Ko-fi"
            className="h-11 w-11 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/50 flex items-center justify-center md-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            <KofiCupIcon className="h-[18px] w-[18px]" />
          </a>

          <a
            href={SUITE_URL}
            aria-label="Volver a la Suite XivIoT"
            title="Volver a la Suite"
            className="h-11 w-11 rounded-full bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] flex items-center justify-center md-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={2} />
          </a>
        </div>
      </nav>

      {/* Panel lateral de contenido (lista / buscador / ficha de línea) */}
      <aside className="w-[376px] xl:w-[400px] shrink-0 h-dvh flex flex-col bg-[var(--md-surface)] border-r border-[var(--md-outline-variant)]/45">
        <header className="px-4 py-3 border-b border-[var(--md-outline-variant)]/45 flex items-center justify-between gap-3 shrink-0 bg-[var(--md-surface)]">
          <div className="min-w-0">
            <h1 className="text-[15px] font-bold tracking-tight text-[var(--md-on-surface)] truncate">
              Buses by XivIoT
            </h1>
          </div>
          <a
            href={SUITE_URL}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-high)] px-3 text-xs font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] md-transition whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>Suite</span>
          </a>
        </header>

        {/* Acceso rápido a búsqueda */}
        <div className="px-4 py-2.5 border-b border-[var(--md-outline-variant)]/45 shrink-0 bg-[var(--md-surface-container-low)]/70">
          <button
            type="button"
            onClick={onOpenQuickSearch}
            className="w-full min-h-[44px] rounded-full border border-[var(--md-outline-variant)]/60 bg-[var(--md-surface-container-lowest)] px-4 flex items-center gap-2.5 text-left text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60 md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            <Search className="h-4 w-4 shrink-0 text-[var(--md-primary)]" strokeWidth={2} />
            <span className="truncate">Acceso rápido a paradas y líneas...</span>
          </button>
        </div>

        {/* Cuerpo scrollable con scrollbar M3 fina en escritorio */}
        <div className="flex-1 min-h-0 md-scrollbar">{children}</div>

        {/* Pie discreto */}
        <footer className="px-4 py-2.5 border-t border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-low)] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs font-medium text-[var(--md-on-surface-variant)] truncate">
            Buses by XivIoT
          </span>
          <a
            href={KOFI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] hover:opacity-90 px-3 text-xs font-semibold md-transition whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            <KofiCupIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Donación</span>
          </a>
        </footer>
      </aside>
    </div>
  );
}
