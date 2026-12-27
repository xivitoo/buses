import {X} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {
  KOFI_INITIAL_DELAY_MS,
  KOFI_REPEAT_DELAY_MS,
  KOFI_URL,
  STORAGE_KEYS,
} from '../lib/constants';

export function KofiCupIcon({className = 'h-4 w-4'}: {className?: string}) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
      <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
      <path d="M9.5 11.5c.8-1 2.2-1 2.5.2.3-1.2 1.7-1.2 2.5-.2.8 1 .4 2.6-2.5 4.3-2.9-1.7-3.3-3.3-2.5-4.3Z" />
    </svg>
  );
}

export function KofiBanner() {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number | null>(null);

  const scheduleCheck = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (document.visibilityState === 'hidden') return;

    const now = Date.now();
    let targetAt = now + KOFI_INITIAL_DELAY_MS;
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.KOFI_NEXT_SHOW_AT);
      if (stored) {
        const parsed = Number(stored);
        if (!Number.isNaN(parsed) && parsed > now) {
          targetAt = parsed;
        } else if (!Number.isNaN(parsed) && parsed <= now) {
          setVisible(true);
          return;
        }
      } else {
        localStorage.setItem(STORAGE_KEYS.KOFI_NEXT_SHOW_AT, String(targetAt));
      }
    } catch {
      // Ignorar si almacenamiento bloqueado
    }

    const delay = Math.max(0, targetAt - now);
    timerRef.current = window.setTimeout(() => {
      if (document.visibilityState === 'visible') {
        setVisible(true);
      }
    }, delay);
  }, []);

  useEffect(() => {
    scheduleCheck();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleCheck();
      } else if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [scheduleCheck]);

  const dismissForTenMinutes = () => {
    setVisible(false);
    const nextAt = Date.now() + KOFI_REPEAT_DELAY_MS;
    try {
      localStorage.setItem(STORAGE_KEYS.KOFI_NEXT_SHOW_AT, String(nextAt));
    } catch {
      // Ignorar
    }
    scheduleCheck();
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Apoyar Buses by XivIoT"
      className="fixed bottom-[88px] lg:bottom-4 right-3 lg:right-20 z-[650] w-[calc(100vw-24px)] max-w-sm rounded-[24px] border border-[var(--md-outline-variant)]/55 bg-[var(--md-surface-container-low)]/95 backdrop-blur-xl p-4 shadow-xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[var(--md-on-surface)]">
            ¿Te resulta útil Buses by XivIoT?
          </p>
          <p className="text-xs text-[var(--md-on-surface-variant)] leading-relaxed">
            La suite es gratuita, sin anuncios y funciona offline. Puedes apoyar el mantenimiento del servidor.
          </p>
        </div>
        <button
          type="button"
          onClick={dismissForTenMinutes}
          aria-label="Cerrar aviso"
          className="h-10 w-10 -mr-1.5 -mt-1.5 shrink-0 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] flex items-center justify-center md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <a
          href={KOFI_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={dismissForTenMinutes}
          className="flex-1 min-h-[44px] rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] px-4 text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 md-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
        >
          <KofiCupIcon className="h-4 w-4 shrink-0" />
          <span>Donación</span>
        </a>
        <button
          type="button"
          onClick={dismissForTenMinutes}
          className="min-h-[44px] rounded-full bg-[var(--md-surface-container-high)] px-4 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
        >
          Ahora no
        </button>
      </div>
    </div>
  );
}
