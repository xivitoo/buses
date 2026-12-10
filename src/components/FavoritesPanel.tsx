import {Bookmark, ChevronRight, Trash2} from 'lucide-react';
import {SERVICE_COLORS} from '../lib/constants';
import type {SavedFavorite} from '../types/gtfs';

interface FavoritesPanelProps {
  favorites: SavedFavorite[];
  isDark: boolean;
  onSelectFavorite: (fav: SavedFavorite) => void;
  onDeleteFavorite: (id: string) => void;
}

export function FavoritesPanel({
  favorites,
  isDark,
  onSelectFavorite,
  onDeleteFavorite,
}: FavoritesPanelProps) {
  if (favorites.length === 0) {
    return (
      <div className="p-6 text-center space-y-2">
        <div className="mx-auto h-11 w-11 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-center text-neutral-500 dark:text-neutral-400">
          <Bookmark className="h-5 w-5" strokeWidth={2} />
        </div>
        <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
          Sin trayectos guardados
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
          Guarda tus trayectos frecuentes (Casa, Trabajo, Uni) desde el buscador o la ficha de cualquier línea para abrirlos al instante sin conexión.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
      {favorites.map((fav) => {
        const dotColor = fav.serviceType
          ? isDark
            ? SERVICE_COLORS[fav.serviceType].darkHex
            : SERVICE_COLORS[fav.serviceType].hex
          : isDark
            ? '#a3a3a3'
            : '#525252';

        return (
          <div
            key={fav.id}
            className="flex items-center justify-between gap-2 px-4 py-3 bg-white dark:bg-[#171717] hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
          >
            <button
              type="button"
              onClick={() => onSelectFavorite(fav)}
              className="flex-1 min-w-0 text-left space-y-1 cursor-pointer"
            >
              <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{backgroundColor: dotColor}}
                  aria-hidden="true"
                />
                <span className="font-semibold text-neutral-950 dark:text-white">
                  {fav.label}
                </span>
                {fav.serviceType && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{fav.serviceType}</span>
                  </>
                )}
              </div>
              <div className="text-sm font-medium text-neutral-800 dark:text-neutral-200 truncate">
                {fav.originStopName}
                {fav.destinationStopName ? ` → ${fav.destinationStopName}` : ''}
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onDeleteFavorite(fav.id)}
                aria-label={`Eliminar favorito ${fav.label}`}
                className="h-11 w-11 rounded-xl text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center transition cursor-pointer"
              >
                <Trash2 className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => onSelectFavorite(fav)}
                aria-label={`Abrir ${fav.label}`}
                className="h-11 w-11 rounded-xl text-neutral-500 hover:text-neutral-950 dark:hover:text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
