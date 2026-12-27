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
      <div className="p-6 text-center space-y-2.5">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center">
          <Bookmark className="h-5 w-5" strokeWidth={2} />
        </div>
        <h2 className="text-sm font-semibold text-[var(--md-on-surface)]">
          Sin trayectos guardados
        </h2>
        <p className="text-xs text-[var(--md-on-surface-variant)] leading-relaxed max-w-xs mx-auto">
          Guarda tus trayectos frecuentes (Casa, Trabajo, Uni) desde el buscador o la ficha de cualquier línea para abrirlos al instante sin conexión.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-[var(--md-outline-variant)]/35 pb-6">
      {favorites.map((fav) => {
        const dotColor = fav.serviceType
          ? isDark
            ? SERVICE_COLORS[fav.serviceType].darkHex
            : SERVICE_COLORS[fav.serviceType].hex
          : 'var(--md-secondary)';

        return (
          <div
            key={fav.id}
            className="flex items-center justify-between gap-2 px-4 py-3 bg-[var(--md-surface)] hover:bg-[var(--md-surface-container-low)] md-transition"
          >
            <button
              type="button"
              onClick={() => onSelectFavorite(fav)}
              className="flex-1 min-w-0 text-left space-y-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] rounded-xl py-0.5"
            >
              <div className="flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)]">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{backgroundColor: dotColor}}
                  aria-hidden="true"
                />
                <span className="font-semibold text-[var(--md-on-surface)]">
                  {fav.label}
                </span>
                {fav.serviceType && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{fav.serviceType}</span>
                  </>
                )}
              </div>
              <div className="text-sm font-medium text-[var(--md-on-surface)] truncate">
                {fav.originStopName}
                {fav.destinationStopName ? ` → ${fav.destinationStopName}` : ''}
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onDeleteFavorite(fav.id)}
                aria-label={`Eliminar favorito ${fav.label}`}
                className="h-11 w-11 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-error)] hover:bg-[var(--md-error-container)]/60 flex items-center justify-center md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
              >
                <Trash2 className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => onSelectFavorite(fav)}
                aria-label={`Abrir ${fav.label}`}
                className="h-11 w-11 rounded-full text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] flex items-center justify-center md-transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]"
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
