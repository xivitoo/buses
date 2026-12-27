import {ArrowLeft, Bookmark, ChevronUp, Moon, Route, Search, Sun} from 'lucide-react';
import {type ReactNode, useRef} from 'react';
import {KOFI_URL, SUITE_URL} from '../lib/constants';
import type {AppTab, SheetSnap} from '../types/gtfs';
import {KofiCupIcon} from './KofiBanner';

interface MobileShellProps {
  activeTab: AppTab;
  isDark: boolean;
  sheetSnap: SheetSnap;
  sheetTitle: string;
  sheetMeta: string;
  onToggleTheme: () => void;
  onChangeTab: (tab: AppTab) => void;
  onChangeSnap: (snap: SheetSnap) => void;
  onResetView: () => void;
  children: ReactNode;
}

export function MobileShell({
  activeTab,
  isDark,
  sheetSnap,
  sheetTitle,
  sheetMeta,
  onToggleTheme,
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
      onChangeSnap(sheetSnap === 'min' ? 'mid' : 'full');
    } else {
      onChangeSnap(sheetSnap === 'full' ? 'mid' : 'min');
    }
  };

  const sheetTranslateClass =
    sheetSnap === 'full'
      ? 'translate-y-0'
      : sheetSnap === 'mid'
        ? 'translate-y-[36dvh]'
        : 'translate-y-[calc(76dvh-68px)]';

  const tabs: {id: AppTab; label: string; icon: typeof Search}[] = [
    {id: 'search', label: 'Buscar', icon: Search},
    {id: 'lines', label: 'Líneas', icon: Route},
    {id: 'favorites', label: 'Favoritos', icon: Bookmark},
  ];

  return (
    <>
      {/* Top App Bar compacta (h-14) con efecto cristal Adriatic Teal */}
      <header
        className="lg:hidden fixed inset-x-0 top-0 z-[510] pt-safe border-b border-[var(--md-outline-variant)]/45 backdrop-blur-xl"
        style={{backgroundColor: 'var(--md-bar-glass)'}}
      >
        <div className="h-14 px-3 md:px-6 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onResetView}
            className="min-w-0 min-h-[44px] flex items-center truncate text-sm font-bold tracking-tight text-[var(--md-on-surface)] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] rounded-full px-1"
          >
            <span className="truncate">Buses by XivIoT</span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={KOFI_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Donación en Ko-fi"
              title="Donación"
              className="h-11 w-11 sm:w-auto sm:px-3.5 rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] hover:opacity-90 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap md-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              <KofiCupIcon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Donación</span>
            </a>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={isDark ? 'Modo claro' : 'Modo oscuro'}
              className="h-11 w-11 rounded-full bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] flex items-center justify-center md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              {isDark ? (
                <Sun className="h-[18px] w-[18px]" strokeWidth={2} />
              ) : (
                <Moon className="h-[18px] w-[18px]" strokeWidth={2} />
              )}
            </button>

            <a
              href={SUITE_URL}
              className="h-11 px-3.5 rounded-full bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 md-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span className="hidden sm:inline">Suite</span>
            </a>
          </div>
        </div>
      </header>

      {/* Hoja inferior deslizable M3 (en tablet ocupa lateral izquierdo cómodo) */}
      <section
        aria-label="Panel de horarios y líneas"
        className={`lg:hidden fixed inset-x-0 md:left-6 md:right-auto md:w-[420px] bottom-[calc(72px+env(safe-area-inset-bottom,0px))] z-[490] h-[76dvh] flex flex-col rounded-t-[28px] border-t md:border-x border-[var(--md-outline-variant)]/50 bg-[var(--md-surface-container-low)]/95 backdrop-blur-xl shadow-[0_-8px_28px_var(--md-scrim)] sheet-transition ${sheetTranslateClass}`}
      >
        {/* Tirador táctil */}
        <button
          type="button"
          onClick={cycleSnap}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          aria-label="Ajustar altura del panel"
          className="w-full px-5 pt-3 pb-3 border-b border-[var(--md-outline-variant)]/40 flex flex-col items-center gap-2 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] rounded-t-[28px]"
        >
          <span className="h-1 w-9 rounded-full bg-[var(--md-outline)]/60" />
          <div className="w-full flex items-center justify-between gap-3 text-left">
            <span className="text-sm font-semibold text-[var(--md-on-surface)] truncate">
              {sheetTitle}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)] tabular-nums shrink-0">
              <span>{sheetMeta}</span>
              <ChevronUp
                className={`h-4 w-4 md-transition ${
                  sheetSnap === 'full' ? 'rotate-180' : ''
                }`}
                strokeWidth={2}
              />
            </span>
          </div>
        </button>

        {/* Contenido interno con scroll nativo oculto */}
        <div className="flex-1 min-h-0 native-scroll bg-[var(--md-surface)]">{children}</div>
      </section>

      {/* Bottom Navigation Bar M3 fija con indicador en píldora primary-container */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed inset-x-0 bottom-0 z-[520] pb-safe border-t border-[var(--md-outline-variant)]/45 bg-[var(--md-surface-container-low)]/95 backdrop-blur-xl"
      >
        <div className="h-[72px] max-w-lg mx-auto grid grid-cols-3 px-3 gap-1 items-center">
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
                aria-current={active ? 'page' : undefined}
                className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] rounded-2xl"
              >
                <span
                  className={`h-8 w-16 rounded-full flex items-center justify-center md-transition ${
                    active
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                      : 'text-[var(--md-on-surface-variant)]'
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
      </nav>
    </>
  );
}
