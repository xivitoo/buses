import {Share, SquarePlus, X} from 'lucide-react';

interface IOSInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function IOSInstallModal({isOpen, onClose}: IOSInstallModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Instalar Buses by XivIoT en iPhone o iPad"
      className="fixed inset-0 z-[730] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-sm rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-white">
              Instalar en iPhone / iPad
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Acceso rápido y uso offline en Safari
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía de instalación"
            className="h-11 w-11 -mr-2 -mt-2 rounded-xl text-neutral-500 hover:text-neutral-950 dark:hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <ol className="space-y-3 text-sm text-neutral-800 dark:text-neutral-200">
          <li className="flex items-start gap-3">
            <span className="h-7 w-7 rounded-lg border border-neutral-200 dark:border-neutral-700 flex items-center justify-center shrink-0">
              <Share className="h-4 w-4" strokeWidth={2} />
            </span>
            <span>
              Pulsa el botón <strong>Compartir</strong> en la barra inferior o superior de Safari.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="h-7 w-7 rounded-lg border border-neutral-200 dark:border-neutral-700 flex items-center justify-center shrink-0">
              <SquarePlus className="h-4 w-4" strokeWidth={2} />
            </span>
            <span>
              Desliza hacia abajo y selecciona <strong>Añadir a pantalla de inicio</strong>.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-200 transition cursor-pointer"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}
