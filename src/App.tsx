import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BusMap} from './components/BusMap';
import {DesktopSidebar} from './components/DesktopSidebar';
import {FavoritesPanel} from './components/FavoritesPanel';
import {FloatingTopBar} from './components/FloatingTopBar';
import {IOSInstallModal} from './components/IOSInstallModal';
import {KofiBanner} from './components/KofiBanner';
import {LinesPanel} from './components/LinesPanel';
import {MobileShell} from './components/MobileShell';
import {QuickSearchModal} from './components/QuickSearchModal';
import {RouteDetailView} from './components/RouteDetailView';
import {SearchPanel} from './components/SearchPanel';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {usePWAInstall} from './hooks/usePWAInstall';
import {useTheme} from './hooks/useTheme';
import {STORAGE_KEYS} from './lib/constants';
import {
  buildExpeditionsForPair,
  calculateTheoreticalPosition,
  findCandidateRoutes,
  formatDurationMinutes,
  formatTimeHHMM,
  getTodayInputDate,
  parseGtfsTimeToSeconds,
} from './lib/gtfsEngine';
import {loadBusesIndex, loadRouteSchedule} from './lib/indexedDb';
import type {
  AppTab,
  BusesIndex,
  ExpeditionResult,
  RouteSchedule,
  RouteSummary,
  SavedFavorite,
  ServiceFilter,
  SheetSnap,
  Stop,
} from './types/gtfs';

function loadStoredFavorites(): SavedFavorite[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FAVORITES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const {isDark, toggleTheme} = useTheme();
  const isOnline = useOnlineStatus();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();

  const [indexData, setIndexData] = useState<BusesIndex | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [schedulesMap, setSchedulesMap] = useState<Map<string, RouteSchedule>>(
    () => new Map(),
  );
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('search');
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('mid');
  const [serviceFilter, setServiceFilter] = useState<ServiceFilter>('Todos');

  const [originId, setOriginId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [dateInput, setDateInput] = useState(() => getTodayInputDate());

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [selectedDirection, setSelectedDirection] = useState<0 | 1>(0);
  const [activeExpeditionId, setActiveExpeditionId] = useState<string | null>(null);
  const [segmentStopAId, setSegmentStopAId] = useState<string | null>(null);
  const [segmentStopBId, setSegmentStopBId] = useState<string | null>(null);
  const [highlightedStop, setHighlightedStop] = useState<Stop | null>(null);

  const [favorites, setFavorites] = useState<SavedFavorite[]>(loadStoredFavorites);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const [isQuickModalOpen, setIsQuickModalOpen] = useState(false);
  const [isIOSInstallOpen, setIsIOSInstallOpen] = useState(false);

  const [nowDate, setNowDate] = useState(() => new Date());
  const resetMapRef = useRef<(() => void) | null>(null);

  // Actualizar reloj interno cada 30 s para recalcular posiciones teóricas
  useEffect(() => {
    const id = window.setInterval(() => setNowDate(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Cargar índice maestro GTFS desde IndexedDB + red
  useEffect(() => {
    let active = true;
    loadBusesIndex()
      .then(({index}) => {
        if (!active) return;
        setIndexData(index);

        const params = new URLSearchParams(window.location.search);
        const orig = params.get('origen');
        const dest = params.get('destino');
        const linea = params.get('linea');

        if (orig && dest) {
          setOriginId(orig);
          setDestinationId(dest);
          setActiveTab('search');
        } else if (linea) {
          const exists = index.routes.find((r) => r.id === linea);
          if (exists) {
            setSelectedRouteId(exists.id);
            setActiveTab('lines');
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Error cargando datos GTFS');
      });

    return () => {
      active = false;
    };
  }, []);

  const stops = indexData?.stops ?? [];
  const routes = indexData?.routes ?? [];

  const stopsMap = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);
  const routesMap = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);

  const selectedRoute = useMemo(
    () => (selectedRouteId ? routesMap.get(selectedRouteId) || null : null),
    [selectedRouteId, routesMap],
  );

  // Descargar bajo demanda los fragmentos de horario para las rutas candidatas o la ruta abierta
  useEffect(() => {
    if (!indexData) return;
    const neededRouteIds = new Set<string>();

    if (selectedRouteId) {
      neededRouteIds.add(selectedRouteId);
    }
    if (originId && destinationId) {
      for (const r of findCandidateRoutes(indexData, originId, destinationId, serviceFilter)) {
        neededRouteIds.add(r.id);
      }
    }

    const missing = Array.from(neededRouteIds).filter((id) => !schedulesMap.has(id));
    if (missing.length === 0) return;

    let cancelled = false;
    setIsLoadingSchedules(true);

    Promise.all(
      missing.map((id) =>
        loadRouteSchedule(id, indexData.version).catch(() => null),
      ),
    ).then((loaded) => {
      if (cancelled) return;
      setSchedulesMap((prev) => {
        const next = new Map(prev);
        loaded.forEach((sched) => {
          if (sched) next.set(sched.routeId, sched);
        });
        return next;
      });
      setIsLoadingSchedules(false);
    });

    return () => {
      cancelled = true;
    };
  }, [indexData, selectedRouteId, originId, destinationId, serviceFilter, schedulesMap]);

  // Calcular expediciones Origen -> Destino
  const expeditions = useMemo(() => {
    if (!indexData || !originId || !destinationId) return [];
    return buildExpeditionsForPair(
      indexData,
      schedulesMap,
      originId,
      destinationId,
      dateInput,
      serviceFilter,
      nowDate,
    );
  }, [indexData, schedulesMap, originId, destinationId, dateInput, serviceFilter, nowDate]);

  // Expedición activa para mostrar marcador teórico en el mapa
  const activeExpedition = useMemo<ExpeditionResult | null>(() => {
    if (activeExpeditionId) {
      const fromSearch = expeditions.find((e) => e.tripId === activeExpeditionId);
      if (fromSearch) return fromSearch;

      if (selectedRoute) {
        const sched = schedulesMap.get(selectedRoute.id);
        const trip = sched?.trips.find((t) => t.id === activeExpeditionId);
        if (trip) {
          const nowSec =
            nowDate.getHours() * 3600 + nowDate.getMinutes() * 60 + nowDate.getSeconds();
          const state = calculateTheoreticalPosition(
            trip,
            selectedRoute,
            stopsMap,
            nowSec,
            true,
            false,
            sched,
          );
          const first = trip.stops[0];
          const last = trip.stops[trip.stops.length - 1];
          const dur = Math.max(
            1,
            Math.round(
              (parseGtfsTimeToSeconds(last.arr) - parseGtfsTimeToSeconds(first.dep)) / 60,
            ),
          );
          return {
            tripId: trip.id,
            route: selectedRoute,
            dir: trip.dir,
            originStopId: first.stopId,
            originStopName: stopsMap.get(first.stopId)?.name || first.stopId,
            destinationStopId: last.stopId,
            destinationStopName: stopsMap.get(last.stopId)?.name || last.stopId,
            departureTime: formatTimeHHMM(first.dep),
            arrivalTime: formatTimeHHMM(last.arr),
            departureSeconds: parseGtfsTimeToSeconds(first.dep),
            arrivalSeconds: parseGtfsTimeToSeconds(last.arr),
            durationMinutes: dur,
            operatingDaysLabel: 'Hoy',
            priceEur: trip.priceEur ?? selectedRoute.minPriceEur,
            stopsCount: trip.stops.length - 1,
            distanceKm: selectedRoute.distanceKm,
            statusKind: state.statusKind,
            statusLabel: state.statusLabel,
            minutesUntilDeparture: state.minutesUntilDeparture,
            isImminent: state.isImminent,
            theoreticalPosition: state.theoreticalPosition,
            stopTimesSlice: trip.stops,
          };
        }
      }
    }
    return null;
  }, [activeExpeditionId, expeditions, selectedRoute, schedulesMap, stopsMap, nowDate]);

  // Actualizar título SEO dinámico según estado
  useEffect(() => {
    if (selectedRoute) {
      document.title = `${selectedRoute.shortName} · Buses by XivIoT`;
    } else if (originId && destinationId) {
      const oName = stopsMap.get(originId)?.city || stopsMap.get(originId)?.name || originId;
      const dName =
        stopsMap.get(destinationId)?.city || stopsMap.get(destinationId)?.name || destinationId;
      document.title = `${oName} → ${dName} · Buses by XivIoT`;
    } else {
      document.title = 'Buses by XivIoT — Horarios Offline, Rutas y Posición Estimada';
    }
  }, [selectedRoute, originId, destinationId, stopsMap]);

  const persistFavorites = useCallback((next: SavedFavorite[]) => {
    setFavorites(next);
    try {
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(next));
    } catch {
      // Ignorar
    }
  }, []);

  const handleSaveFavorite = useCallback(
    (
      label: string,
      origin: Stop,
      destination: Stop,
      route?: RouteSummary,
      dir?: 0 | 1,
    ) => {
      const cleanLabel = label.trim().slice(0, 24) || 'Trayecto';
      const item: SavedFavorite = {
        id: `${origin.id}-${destination.id}-${Date.now()}`,
        kind: 'corridor',
        label: cleanLabel,
        routeId: route?.id,
        dir,
        originStopId: origin.id,
        originStopName: origin.name,
        destinationStopId: destination.id,
        destinationStopName: destination.name,
        serviceType: route?.serviceType,
        createdAt: Date.now(),
      };
      persistFavorites([item, ...favorites.filter((f) => f.id !== item.id)]);
    },
    [favorites, persistFavorites],
  );

  const handleResetView = useCallback(() => {
    setSelectedRouteId(null);
    setActiveExpeditionId(null);
    setSegmentStopAId(null);
    setSegmentStopBId(null);
    setHighlightedStop(null);
    resetMapRef.current?.();
  }, []);

  const handleSelectSegmentStop = useCallback((stopId: string) => {
    setSegmentStopAId((prevA) => {
      if (!prevA) {
        setSegmentStopBId(null);
        return stopId;
      }
      if (prevA === stopId) {
        setSegmentStopBId(null);
        return null;
      }
      setSegmentStopBId((prevB) => {
        if (!prevB) return stopId;
        // Reiniciar nueva pareja A -> B
        return null;
      });
      return segmentStopBId ? stopId : prevA;
    });
  }, [segmentStopBId]);

  const handleMapStopClick = useCallback(
    (stop: Stop) => {
      if (selectedRoute) {
        handleSelectSegmentStop(stop.id);
        return;
      }
      setHighlightedStop(stop);
      setActiveTab('search');
      if (!originId) {
        setOriginId(stop.id);
      } else if (originId !== stop.id && !destinationId) {
        setDestinationId(stop.id);
      } else {
        setOriginId(stop.id);
      }
      if (window.innerWidth < 1024 && sheetSnap === 'min') {
        setSheetSnap('mid');
      }
    },
    [selectedRoute, handleSelectSegmentStop, originId, destinationId, sheetSnap],
  );

  const handleSelectRoute = useCallback((route: RouteSummary, dir: 0 | 1 = 0) => {
    setSelectedRouteId(route.id);
    setSelectedDirection(dir);
    setActiveExpeditionId(null);
    setSegmentStopAId(null);
    setSegmentStopBId(null);
    setHighlightedStop(null);
  }, []);

  const handleSelectExpedition = useCallback((exp: ExpeditionResult) => {
    setSelectedRouteId(exp.route.id);
    setSelectedDirection(exp.dir);
    setActiveExpeditionId(exp.tripId);
    setSegmentStopAId(exp.originStopId);
    setSegmentStopBId(exp.destinationStopId);
    if (window.innerWidth < 1024) {
      setSheetSnap('min');
    }
  }, []);

  const handleGeolocate = useCallback(() => {
    if (!navigator.geolocation) return;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation([pos.coords.latitude, pos.coords.longitude]);
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
      },
      {enableHighAccuracy: true, timeout: 8000},
    );
  }, []);

  const handleInstallClick = useCallback(() => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setIsIOSInstallOpen(true);
    }
  }, [isInstallable, isIOS, install]);

  const sheetTitle = useMemo(() => {
    if (selectedRoute) return selectedRoute.shortName;
    if (activeTab === 'search') {
      if (originId && destinationId) {
        const o = stopsMap.get(originId)?.city || stopsMap.get(originId)?.name;
        const d = stopsMap.get(destinationId)?.city || stopsMap.get(destinationId)?.name;
        return `${o} → ${d}`;
      }
      return 'Buscar trayecto';
    }
    if (activeTab === 'lines') return 'Líneas de bus';
    return 'Favoritos';
  }, [selectedRoute, activeTab, originId, destinationId, stopsMap]);

  const sheetMeta = useMemo(() => {
    if (selectedRoute) {
      const stopCount = selectedDirection === 0 ? selectedRoute.stops0.length : selectedRoute.stops1.length;
      return `${stopCount} par. · ${selectedRoute.distanceKm} km`;
    }
    if (activeTab === 'search') {
      if (originId && destinationId) return `${expeditions.length} salidas`;
      return `${stops.length} paradas`;
    }
    if (activeTab === 'lines') return `${routes.length} líneas`;
    return `${favorites.length} guardados`;
  }, [
    selectedRoute,
    selectedDirection,
    activeTab,
    originId,
    destinationId,
    expeditions.length,
    stops.length,
    routes.length,
    favorites.length,
  ]);

  const renderPanelContent = () => {
    if (loadError) {
      return (
        <div className="p-5">
          <div className="rounded-2xl border border-[var(--md-error)]/30 bg-[var(--md-error-container)] text-[var(--md-on-error-container)] p-4 text-center space-y-1.5">
            <p className="text-sm font-semibold">
              No se pudo cargar el índice GTFS
            </p>
            <p className="text-xs opacity-90">{loadError}</p>
          </div>
        </div>
      );
    }

    if (!indexData) {
      return (
        <div className="p-6 text-center space-y-2">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-[var(--md-primary-container)] border-t-[var(--md-primary)] animate-spin" />
          <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
            Cargando horarios locales...
          </p>
        </div>
      );
    }

    if (selectedRoute) {
      return (
        <RouteDetailView
          route={selectedRoute}
          schedule={schedulesMap.get(selectedRoute.id) || null}
          stopsMap={stopsMap}
          direction={selectedDirection}
          segmentStopAId={segmentStopAId}
          segmentStopBId={segmentStopBId}
          activeExpedition={activeExpedition}
          isDark={isDark}
          onBack={() => {
            setSelectedRouteId(null);
            setActiveExpeditionId(null);
            setSegmentStopAId(null);
            setSegmentStopBId(null);
          }}
          onChangeDirection={(dir) => {
            setSelectedDirection(dir);
            setSegmentStopAId(null);
            setSegmentStopBId(null);
          }}
          onSelectSegmentStop={handleSelectSegmentStop}
          onClearSegment={() => {
            setSegmentStopAId(null);
            setSegmentStopBId(null);
          }}
          onSelectTripForLivePosition={(tripId) => setActiveExpeditionId(tripId)}
          onSaveFavorite={handleSaveFavorite}
        />
      );
    }

    if (activeTab === 'search') {
      return (
        <SearchPanel
          stops={stops}
          routes={routes}
          originId={originId}
          destinationId={destinationId}
          dateInput={dateInput}
          serviceFilter={serviceFilter}
          expeditions={expeditions}
          activeExpeditionId={activeExpeditionId}
          isLoadingSchedules={isLoadingSchedules}
          isDark={isDark}
          onChangeOrigin={(id) => {
            setOriginId(id);
            setActiveExpeditionId(null);
          }}
          onChangeDestination={(id) => {
            setDestinationId(id);
            setActiveExpeditionId(null);
          }}
          onSwapStops={() => {
            setOriginId(destinationId);
            setDestinationId(originId);
            setActiveExpeditionId(null);
          }}
          onChangeDate={setDateInput}
          onSelectExpedition={handleSelectExpedition}
          onOpenRouteDetail={(routeId, dir) => {
            const r = routesMap.get(routeId);
            if (r) handleSelectRoute(r, dir);
          }}
          onSaveCorridorFavorite={(orig, dest, route, dir) => {
            const oCity = orig.city || orig.name;
            const dCity = dest.city || dest.name;
            handleSaveFavorite(`${oCity} → ${dCity}`, orig, dest, route, dir);
            setActiveTab('favorites');
          }}
        />
      );
    }

    if (activeTab === 'lines') {
      return (
        <LinesPanel
          routes={routes}
          serviceFilter={serviceFilter}
          isDark={isDark}
          onSelectRoute={(r) => handleSelectRoute(r, 0)}
        />
      );
    }

    return (
      <FavoritesPanel
        favorites={favorites}
        isDark={isDark}
        onSelectFavorite={(fav) => {
          if (fav.originStopId && fav.destinationStopId) {
            setOriginId(fav.originStopId);
            setDestinationId(fav.destinationStopId);
            setSelectedRouteId(null);
            setActiveTab('search');
          } else if (fav.routeId) {
            const r = routesMap.get(fav.routeId);
            if (r) handleSelectRoute(r, fav.dir ?? 0);
          }
        }}
        onDeleteFavorite={(id) => persistFavorites(favorites.filter((f) => f.id !== id))}
      />
    );
  };

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex bg-[var(--md-surface)] text-[var(--md-on-surface)]">
      {/* Escritorio: Navigation Rail (88px) + panel lateral */}
      <DesktopSidebar
        activeTab={activeTab}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onChangeTab={(tab) => {
          setSelectedRouteId(null);
          setActiveTab(tab);
        }}
        onResetView={handleResetView}
        onOpenQuickSearch={() => setIsQuickModalOpen(true)}
      >
        {renderPanelContent()}
      </DesktopSidebar>

      {/* Área principal de mapa a pantalla completa */}
      <main className="relative flex-1 h-full min-w-0">
        <FloatingTopBar
          serviceFilter={serviceFilter}
          onChangeServiceFilter={(f) => {
            setServiceFilter(f);
            if (selectedRoute && f !== 'Todos' && selectedRoute.serviceType !== f) {
              setSelectedRouteId(null);
              setActiveExpeditionId(null);
            }
          }}
          onOpenQuickSearch={() => setIsQuickModalOpen(true)}
          onGeolocate={handleGeolocate}
          isLocating={isLocating}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          isOnline={isOnline}
          canShowInstall={!isInstalled && (isInstallable || isIOS)}
          onInstallClick={handleInstallClick}
        />

        {/* Tarjeta flotante M3 cuando hay una expedición en ruta seleccionada */}
        {activeExpedition?.theoreticalPosition && (
          <div
            className="hidden lg:flex items-center gap-3 absolute top-28 right-4 z-[460] max-w-xs rounded-[24px] border border-[var(--md-outline-variant)]/50 backdrop-blur-xl px-4 py-3 shadow-sm text-xs"
            style={{backgroundColor: 'var(--md-bar-glass)'}}
          >
            <div className="min-w-0 space-y-0.5">
              <div className="font-semibold text-[var(--md-on-surface)] truncate tabular-nums">
                {activeExpedition.route.shortName} · {activeExpedition.departureTime}
              </div>
              <div className="text-[var(--md-on-surface-variant)] truncate">
                {activeExpedition.statusLabel}
              </div>
              <div className="text-[11px] text-[var(--md-primary)] font-semibold font-mono-num">
                Avance teórico {activeExpedition.theoreticalPosition.progressPercent}% ·{' '}
                {formatDurationMinutes(activeExpedition.durationMinutes)}
              </div>
            </div>
          </div>
        )}

        <BusMap
          stops={stops}
          routes={routes}
          serviceFilter={serviceFilter}
          selectedRoute={selectedRoute}
          selectedSchedule={selectedRoute ? schedulesMap.get(selectedRoute.id) || null : null}
          selectedDirection={selectedDirection}
          activeExpedition={activeExpedition}
          segmentStopAId={segmentStopAId}
          segmentStopBId={segmentStopBId}
          highlightedStop={highlightedStop}
          userLocation={userLocation}
          isDark={isDark}
          sheetSnap={sheetSnap}
          onSelectStop={handleMapStopClick}
          onResetViewRef={resetMapRef}
        />
      </main>

      {/* Móvil y Tablet (< lg): Top App Bar + Bottom Sheet + Bottom Navigation Bar */}
      <MobileShell
        activeTab={activeTab}
        isDark={isDark}
        sheetSnap={sheetSnap}
        sheetTitle={sheetTitle}
        sheetMeta={sheetMeta}
        onToggleTheme={toggleTheme}
        onChangeTab={(tab) => {
          setSelectedRouteId(null);
          setActiveTab(tab);
        }}
        onChangeSnap={setSheetSnap}
        onResetView={handleResetView}
      >
        {renderPanelContent()}
      </MobileShell>

      {/* Modales y Ko-fi */}
      <QuickSearchModal
        isOpen={isQuickModalOpen}
        stops={stops}
        routes={routes}
        isDark={isDark}
        onClose={() => setIsQuickModalOpen(false)}
        onSelectRoute={(r) => {
          handleSelectRoute(r, 0);
          setActiveTab('lines');
          if (window.innerWidth < 1024) setSheetSnap('mid');
        }}
        onSelectStop={(s) => {
          setSelectedRouteId(null);
          setHighlightedStop(s);
          setOriginId(s.id);
          setActiveTab('search');
          if (window.innerWidth < 1024) setSheetSnap('mid');
        }}
      />

      <IOSInstallModal
        isOpen={isIOSInstallOpen}
        onClose={() => setIsIOSInstallOpen(false)}
      />

      <KofiBanner />
    </div>
  );
}
