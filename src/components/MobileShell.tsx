import {ArrowLeft, Bookmark, ChevronUp, Route, Search} from 'lucide-react';
import {type ReactNode, useRef} from 'react';
import {KOFI_URL, SUITE_URL} from '../lib/constants';
import type {AppTab, SheetSnap} from '../types/gtfs';
import {KofiCupIcon} from './KofiBanner';

interface MobileShellProps {
  activeTab: AppTab;
  sheetSnap: SheetSnap;
  sheetTitle: string;
  sheetMeta: string;
  onChangeTab: (tab: AppTab) => void;
  onChangeSnap: (snap: SheetSnap) => void;
  onResetView: () => void;
  children: ReactNode;
}

export function MobileShell({
  activeTab,
  sheetSnap,
  sheetTitle,
  sheetMeta,
  onChangeTab,
  onChangeSnap,
  onResetView,
  children,
}: MobileShellProps) {
  const touchStartY = useRef<number | null>(null);

  const cycleSnap = () => {
    if (sheetSnap === 'min') onChangeSnap('mid');
    else if (sheetSnap === 'mid') onChangeSnap('full');
    else onChangeSnap('min');
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const delta = e.changedTouches[0].clientY - touchStartY.current;
    touchStartY.current = null;
    if (Math.abs(delta) < 28) return;
    if (delta < 0) {
      // Deslizar hacia arriba
      onChangeSnap(sheetSnap === 'min' ? 'mid' : 'full');
    } else {
      // Deslizar hacia abajo
      onChangeSnap(sheetSnap === 'full' ? 'mid' : 'min');
    }
  };

  const sheetTranslateClass =
    sheetSnap === 'full'
      ? 'translate-y-0'
      : sheetSnap === 'mid'
        ? 'translate-y-[36dvh]'
        : 'translate-y-[calc(76dvh-64px)]';

  const tabs: {id: AppTab; label: string; icon: typeof Search}[] = [
    {id: 'search', label: 'Buscar', icon: Search},
    {id: 'lines', label: 'Líneas', icon: Route},
    {id: 'favorites', label: 'Favoritos', icon: Bookmark},
  ];

  return (
    <>
      {/* Barra superior móvil compacta */}
      <header className="lg:hidden fixed inset-x-0 top-0 z-[510] pt-safe border-b border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-[#171717]/90 backdrop-blur-xl">
        <div className="h-12 px-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onResetView}
            className="min-w-0 truncate text-sm font-bold tracking-tight text-neutral-950 dark:text-white text-left cursor-pointer"
          >
            Buses by XivIoT
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={KOFI_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Donación en Ko-fi"
              className="h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#121212] text-xs font-medium text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <KofiCupIcon className="h-3.5 w-3.5 shrink-0" />
              <span>Donación</span>
            </a>

            <a
              href={SUITE_URL}
              className="h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#121212] text-xs font-semibold text-neutral-900 dark:text-neutral-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span>Volver a la Suite</span>
            </a>
          </div>
        </div>
      </header>

      {/* Hoja inferior deslizable (Bottom Sheet) sobre la barra de navegación */}
      <section
        aria-label="Panel de horarios y líneas"
        className={`lg:hidden fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom,0px))] z-[490] h-[76dvh] flex flex-col rounded-t-3xl border-t border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#171717]/95 backdrop-blur-xl shadow-2xl sheet-transition ${sheetTranslateClass}`}
      >
        {/* Tirador táctil */}
        <button
          type="button"
          onClick={cycleSnap}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          aria-label="Ajustar altura del panel"
          className="w-full px-4 pt-2.5 pb-3 border-b border-neutral-200/80 dark:border-neutral-800 flex flex-col items-center gap-2 shrink-0 cursor-pointer"
        >
          <span className="h-1.5 w-11 rounded-full bg-neutral-300 dark:bg-neutral-700" />
          <div className="w-full flex items-center justify-between gap-2 text-left">
            <span className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
              {sheetTitle}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400 font-mono-num shrink-0">
              <span>{sheetMeta}</span>
              <ChevronUp
                className={`h-3.5 w-3.5 transition-transform ${
                  sheetSnap === 'full' ? 'rotate-180' : ''
                }`}
                strokeWidth={2}
              />
            </span>
          </div>
        </button>

        {/* Contenido interno scrollable */}
        <div className="flex-1 min-h-0 native-scroll">{children}</div>
      </section>

      {/* Barra inferior fija */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed inset-x-0 bottom-0 z-[520] h-[calc(64px+env(safe-area-inset-bottom,0px))] pb-safe grid grid-cols-3 border-t border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#171717]/95 backdrop-blur-xl px-2 gap-1 items-center"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onChangeTab(tab.id);
                if (sheetSnap === 'min') onChangeSnap('mid');
              }}
              className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                active
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={2} />
              <span className="text-[11px] font-semibold leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
