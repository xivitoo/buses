import {Share, SquarePlus, X} from 'lucide-react';
import {useEffect} from 'react';

interface IOSInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function IOSInstallModal({isOpen, onClose}: IOSInstallModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Instalar Buses by XivIoT en iPhone o iPad"
      className="fixed inset-0 z-[730] flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        className="absolute inset-0 backdrop-blur-sm"
        style={{backgroundColor: 'var(--md-scrim)'}}
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-sm rounded-t-[28px] sm:rounded-[28px] border border-[var(--md-outline-variant)]/50 bg-[var(--md-surface-container-low)] p-5 pb-safe shadow-2xl space-y-4">
        <div className="sm:hidden flex justify-center -mt-1 pb-1" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-[var(--md-outline)]/50" />
        </div>

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--md-on-surface)]">
              Instalar en iPhone / iPad
            </h2>
            <p className="text-xs text-[var(--md-on-surface-variant)] mt-0.5">
              Acceso rápido y uso offline en Safari
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía de instalación"
            className="h-11 w-11 -mr-2 -mt-2 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] flex items-center justify-center md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <ol className="space-y-3 text-sm text-[var(--md-on-surface)]">
          <li className="flex items-start gap-3">
            <span className="h-8 w-8 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0">
              <Share className="h-4 w-4" strokeWidth={2} />
            </span>
            <span className="leading-snug">
              Pulsa el botón <strong>Compartir</strong> en la barra inferior o superior de Safari.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="h-8 w-8 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0">
              <SquarePlus className="h-4 w-4" strokeWidth={2} />
            </span>
            <span className="leading-snug">
              Desliza hacia abajo y selecciona <strong>Añadir a pantalla de inicio</strong>.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold hover:opacity-90 md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}
