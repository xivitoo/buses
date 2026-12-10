import {ArrowLeft, Bookmark, Route, Search} from 'lucide-react';
import type {ReactNode} from 'react';
import {BRAND_LOGO_PATH, KOFI_URL, SUITE_URL} from '../lib/constants';
import type {AppTab} from '../types/gtfs';
import {KofiCupIcon} from './KofiBanner';

interface DesktopSidebarProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  onResetView: () => void;
  onOpenQuickSearch: () => void;
  children: ReactNode;
}

export function DesktopSidebar({
  activeTab,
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
    <aside className="hidden lg:flex lg:flex-col lg:w-[410px] lg:shrink-0 lg:h-full border-r border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#171717]/95 backdrop-blur-xl z-20">
      {/* Cabecera superior limpia: solo logo cuadrado a la izquierda y Volver a la Suite a la derecha */}
      <header className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          onClick={onResetView}
          aria-label="Restablecer vista del mapa"
          title="Restablecer vista"
          className="h-11 w-11 rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-950 shrink-0 active:scale-[0.98] transition cursor-pointer"
        >
          <img
            src={logoSrc}
            alt="Buses by XivIoT"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover grayscale"
          />
        </button>

        <a
          href={SUITE_URL}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#121212] px-3.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2} />
          <span>Volver a la Suite</span>
        </a>
      </header>

      {/* Buscador rápido superior en el panel */}
      <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 shrink-0">
        <button
          type="button"
          onClick={onOpenQuickSearch}
          className="w-full min-h-[44px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#121212] px-3 flex items-center gap-2.5 text-left text-xs text-neutral-500 dark:text-neutral-400 hover:border-neutral-300 dark:hover:border-neutral-700 transition cursor-pointer"
        >
          <Search className="h-4 w-4 shrink-0 text-neutral-600 dark:text-neutral-300" strokeWidth={2} />
          <span className="truncate">Acceso rápido a paradas y líneas...</span>
        </button>
      </div>

      {/* Cuerpo central scrollable */}
      <div className="flex-1 min-h-0 native-scroll">{children}</div>

      {/* Barra inferior fija en cuadrícula de 3 pestañas */}
      <nav
        aria-label="Navegación principal"
        className="grid grid-cols-3 border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] p-1.5 gap-1 shrink-0"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`min-h-[44px] rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Pie discreto */}
      <footer className="px-4 py-2 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#121212] flex items-center justify-between gap-3 shrink-0">
        <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 truncate">
          Buses by XivIoT
        </span>

        <a
          href={KOFI_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] px-2.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition whitespace-nowrap shrink-0"
        >
          <KofiCupIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Donación</span>
        </a>
      </footer>
    </aside>
  );
}
