import {Check, Copy, ExternalLink, Info, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {BUS_LOCATOR_URL, STORAGE_KEYS} from '../lib/constants';

interface LocateBusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LocateBusModal({isOpen, onClose}: LocateBusModalProps) {
  const [locatorCode, setLocatorCode] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LOCATOR_CODE);
      if (saved) setLocatorCode(saved);
    } catch {
      // Ignorar
    }
  }, []);

  const handleCodeChange = (val: string) => {
    setLocatorCode(val);
    try {
      localStorage.setItem(STORAGE_KEYS.LOCATOR_CODE, val);
    } catch {
      // Ignorar
    }
  };

  const handleCopyCode = async () => {
    if (!locatorCode.trim()) return;
    try {
      await navigator.clipboard.writeText(locatorCode.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignorar
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Localizar mi bus en tiempo real"
      className="fixed inset-0 z-[720] flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-6"
    >
      <div className="w-full max-w-3xl h-[86dvh] flex flex-col rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] shadow-2xl overflow-hidden">
        {/* Cabecera */}
        <header className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-neutral-950 dark:text-white truncate">
              Localizar mi bus (Tiempo real)
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
              Seguimiento oficial de expediciones · Buses by XivIoT
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar localizador"
            className="h-11 w-11 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </header>

        {/* Cabecera informativa sobria + localizador guardado + botón externo prominente */}
        <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#121212] space-y-3 shrink-0">
          <div className="flex items-start gap-2.5 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
            <Info className="h-4 w-4 shrink-0 text-neutral-800 dark:text-neutral-200 mt-0.5" strokeWidth={2} />
            <p>
              El servidor oficial puede restringir la carga incrustada mediante cabeceras de seguridad del navegador (<span className="font-mono-num">X-Frame-Options / CSP</span>). Si la vista inferior aparece en blanco, copia tu localizador y abre el portal oficial directamente.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Localizador de billete guardado en localStorage + copiar en un toque */}
            <div className="flex-1 flex items-center gap-1.5">
              <input
                type="text"
                value={locatorCode}
                onChange={(e) => handleCodeChange(e.target.value)}
                placeholder="Código localizador del billete (opcional)"
                aria-label="Código localizador del billete"
                className="flex-1 min-h-[44px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] px-3 text-sm font-mono-num text-neutral-950 dark:text-white placeholder:font-sans placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 dark:focus:border-white"
              />
              <button
                type="button"
                onClick={handleCopyCode}
                disabled={!locatorCode.trim()}
                className="min-h-[44px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-xs font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4" strokeWidth={2} /> : <Copy className="h-4 w-4" strokeWidth={2} />}
                <span>{copied ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>

            {/* Enlace/botón primario prominente evitando window.open */}
            <a
              href={BUS_LOCATOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 px-4 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-neutral-800 dark:hover:bg-neutral-200 transition whitespace-nowrap"
            >
              <span>Abrir localizador oficial en ventana externa</span>
              <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={2} />
            </a>
          </div>
        </div>

        {/* Contenedor adaptable del iframe */}
        <div className="flex-1 min-h-0 relative bg-neutral-100 dark:bg-[#0f0f0f]">
          <iframe
            title="Localizador oficial de autobuses"
            src={BUS_LOCATOR_URL}
            className="h-full w-full border-0 bg-white dark:bg-[#171717]"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>
    </div>
  );
}
