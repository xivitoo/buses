import type {
  BusesIndex,
  ExpeditionResult,
  RouteSchedule,
  RouteSummary,
  RouteTrip,
  ServiceCalendar,
  ServiceFilter,
  Stop,
  TheoreticalBusPosition,
} from '../types/gtfs';

export function parseGtfsTimeToSeconds(timeStr: string): number {
  const parts = timeStr.split(':').map(Number);
  const h = parts[0] || 0;
  const m = parts[1] || 0;
  const s = parts[2] || 0;
  return h * 3600 + m * 60 + s;
}

export function formatTimeHHMM(timeStr: string): string {
  const parts = timeStr.split(':');
  const h = Number(parts[0] || 0) % 24;
  const m = Number(parts[1] || 0);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')} min`;
}

export function toYYYYMMDD(dateInput: string): string {
  return dateInput.replace(/-/g, '');
}

export function getTodayInputDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isServiceActiveOnDate(
  calendar: ServiceCalendar | undefined,
  dateInput: string,
): boolean {
  if (!calendar) return true;
  const ymd = toYYYYMMDD(dateInput);
  if (calendar.removed?.includes(ymd)) return false;
  if (calendar.added?.includes(ymd)) return true;
  if (ymd < calendar.startDate || ymd > calendar.endDate) return false;

  const [year, month, day] = dateInput.split('-').map(Number);
  const jsDay = new Date(year, (month || 1) - 1, day || 1).getDay(); // 0=Sun..6=Sat
  const gtfsIdx = jsDay === 0 ? 6 : jsDay - 1; // 0=Mon..6=Sun
  return calendar.days[gtfsIdx] === 1;
}

export function formatOperatingDays(calendar: ServiceCalendar | undefined): string {
  if (!calendar) return 'Servicio regular';
  const d = calendar.days;
  if (d.every((v) => v === 1)) return 'Todos los días';
  if (d[0] === 1 && d[1] === 1 && d[2] === 1 && d[3] === 1 && d[4] === 1 && d[5] === 0 && d[6] === 0) {
    return 'Lunes a viernes';
  }
  if (d[0] === 0 && d[1] === 0 && d[2] === 0 && d[3] === 0 && d[4] === 0 && d[5] === 1 && d[6] === 1) {
    return 'Sábados y domingos';
  }
  const labels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const active = labels.filter((_, idx) => d[idx] === 1);
  return active.length > 0 ? active.join(' · ') : 'Fechas especiales';
}

export function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function interpolateAlongShape(
  shape: [number, number][],
  progress: number,
): [number, number] | null {
  if (!shape || shape.length === 0) return null;
  if (shape.length === 1 || progress <= 0) return shape[0];
  if (progress >= 1) return shape[shape.length - 1];

  const segLengths: number[] = [];
  let total = 0;
  for (let i = 1; i < shape.length; i++) {
    const len = haversineKm(shape[i - 1], shape[i]);
    segLengths.push(len);
    total += len;
  }
  if (total <= 0) return shape[0];

  const target = total * progress;
  let acc = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const seg = segLengths[i];
    if (acc + seg >= target && seg > 0) {
      const localT = (target - acc) / seg;
      const p1 = shape[i];
      const p2 = shape[i + 1];
      return [
        p1[0] + (p2[0] - p1[0]) * localT,
        p1[1] + (p2[1] - p1[1]) * localT,
      ];
    }
    acc += seg;
  }
  return shape[shape.length - 1];
}

function projectPointToShapeFraction(
  shape: [number, number][],
  point: [number, number],
): number {
  if (shape.length < 2) return 0;
  let total = 0;
  const cum: number[] = [0];
  for (let i = 1; i < shape.length; i++) {
    total += haversineKm(shape[i - 1], shape[i]);
    cum.push(total);
  }
  if (total === 0) return 0;

  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < shape.length; i++) {
    const d = haversineKm(shape[i], point);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return cum[bestIdx] / total;
}

export function calculateTheoreticalPosition(
  trip: RouteTrip,
  route: RouteSummary,
  stopsMap: Map<string, Stop>,
  nowSeconds: number,
  isSelectedDateToday: boolean,
  isSelectedDateFuture: boolean,
  schedule?: RouteSchedule | null,
): {
  statusKind: 'upcoming' | 'en_route' | 'finished';
  statusLabel: string;
  minutesUntilDeparture?: number;
  isImminent: boolean;
  theoreticalPosition?: TheoreticalBusPosition;
} {
  if (trip.stops.length < 2) {
    return {statusKind: 'upcoming', statusLabel: 'Programado', isImminent: false};
  }

  const firstDep = parseGtfsTimeToSeconds(trip.stops[0].dep);
  const lastArr = parseGtfsTimeToSeconds(trip.stops[trip.stops.length - 1].arr);

  if (isSelectedDateFuture) {
    const depHHMM = formatTimeHHMM(trip.stops[0].dep);
    return {
      statusKind: 'upcoming',
      statusLabel: `Programado · ${depHHMM}`,
      isImminent: false,
    };
  }

  if (!isSelectedDateToday) {
    return {
      statusKind: 'finished',
      statusLabel: 'Finalizado',
      isImminent: false,
    };
  }

  if (nowSeconds < firstDep) {
    const mins = Math.max(1, Math.round((firstDep - nowSeconds) / 60));
    return {
      statusKind: 'upcoming',
      statusLabel: `Sale en ${mins} min`,
      minutesUntilDeparture: mins,
      isImminent: mins <= 15,
    };
  }

  if (nowSeconds > lastArr) {
    return {
      statusKind: 'finished',
      statusLabel: 'Finalizado',
      isImminent: false,
    };
  }

  // En ruta: localizar segmento entre paradas consecutivas
  let segIndex = 0;
  for (let i = 0; i < trip.stops.length - 1; i++) {
    const tA = parseGtfsTimeToSeconds(trip.stops[i].dep);
    const tB = parseGtfsTimeToSeconds(trip.stops[i + 1].arr);
    if (nowSeconds >= tA && nowSeconds <= tB) {
      segIndex = i;
      break;
    }
  }

  const stopAEntry = trip.stops[segIndex];
  const stopBEntry = trip.stops[segIndex + 1];
  const tA = parseGtfsTimeToSeconds(stopAEntry.dep);
  const tB = parseGtfsTimeToSeconds(stopBEntry.arr);
  const segT = tB > tA ? Math.min(1, Math.max(0, (nowSeconds - tA) / (tB - tA))) : 0;

  const stopA = stopsMap.get(stopAEntry.stopId);
  const stopB = stopsMap.get(stopBEntry.stopId);
  const nearEntry = segT >= 0.5 ? stopBEntry : stopAEntry;
  const nearStop = stopsMap.get(nearEntry.stopId);

  const shape =
    trip.dir === 0
      ? (schedule?.shape0 ?? route.shape0 ?? [])
      : (schedule?.shape1 ?? route.shape1 ?? []);
  let coords: [number, number] | null = null;

  if (shape.length >= 2 && stopA && stopB) {
    const fracA = projectPointToShapeFraction(shape, [stopA.lat, stopA.lng]);
    const fracB = projectPointToShapeFraction(shape, [stopB.lat, stopB.lng]);
    const frac = fracA + (fracB - fracA) * segT;
    coords = interpolateAlongShape(shape, frac);
  } else if (stopA && stopB) {
    coords = [
      stopA.lat + (stopB.lat - stopA.lat) * segT,
      stopA.lng + (stopB.lng - stopA.lng) * segT,
    ];
  }

  const overallProgress = Math.round(
    Math.min(100, Math.max(0, ((nowSeconds - firstDep) / Math.max(1, lastArr - firstDep)) * 100)),
  );
  const nearName = nearStop?.name || nearEntry.stopId;

  return {
    statusKind: 'en_route',
    statusLabel: `En ruta · cerca de ${nearName}`,
    isImminent: false,
    theoreticalPosition: coords
      ? {
          lat: coords[0],
          lng: coords[1],
          progressPercent: overallProgress,
          nearStopId: nearEntry.stopId,
          nearStopName: nearName,
          nextStopId: stopBEntry.stopId,
          nextStopName: stopB?.name || stopBEntry.stopId,
        }
      : undefined,
  };
}

export function findCandidateRoutes(
  index: BusesIndex,
  originId: string,
  destinationId: string,
  serviceFilter: ServiceFilter,
): RouteSummary[] {
  if (!originId || !destinationId || originId === destinationId) return [];
  return index.routes.filter((route) => {
    if (serviceFilter !== 'Todos' && route.serviceType !== serviceFilter) return false;
    const idx0A = route.stops0.indexOf(originId);
    const idx0B = route.stops0.indexOf(destinationId);
    const match0 = idx0A !== -1 && idx0B !== -1 && idx0A < idx0B;

    const idx1A = route.stops1.indexOf(originId);
    const idx1B = route.stops1.indexOf(destinationId);
    const match1 = idx1A !== -1 && idx1B !== -1 && idx1A < idx1B;

    return match0 || match1;
  });
}

export function buildExpeditionsForPair(
  index: BusesIndex,
  schedulesMap: Map<string, RouteSchedule>,
  originId: string,
  destinationId: string,
  dateInput: string,
  serviceFilter: ServiceFilter,
  nowDate = new Date(),
): ExpeditionResult[] {
  const stopsMap = new Map(index.stops.map((s) => [s.id, s]));
  const candidateRoutes = findCandidateRoutes(index, originId, destinationId, serviceFilter);
  const todayStr = getTodayInputDate(nowDate);
  const isToday = dateInput === todayStr;
  const isFuture = dateInput > todayStr;
  const nowSeconds =
    nowDate.getHours() * 3600 + nowDate.getMinutes() * 60 + nowDate.getSeconds();

  const results: ExpeditionResult[] = [];

  for (const route of candidateRoutes) {
    const schedule = schedulesMap.get(route.id);
    if (!schedule) continue;

    for (const trip of schedule.trips) {
      const cal = schedule.calendars[trip.serviceId];
      if (!isServiceActiveOnDate(cal, dateInput)) continue;

      const idxOrig = trip.stops.findIndex((s) => s.stopId === originId);
      const idxDest = trip.stops.findIndex((s) => s.stopId === destinationId);
      if (idxOrig === -1 || idxDest === -1 || idxOrig >= idxDest) continue;

      const origStopTime = trip.stops[idxOrig];
      const destStopTime = trip.stops[idxDest];
      const depSec = parseGtfsTimeToSeconds(origStopTime.dep);
      const arrSec = parseGtfsTimeToSeconds(destStopTime.arr);
      const durationMin = Math.max(1, Math.round((arrSec - depSec) / 60));

      // Evaluar estado respecto al tramo completo del autobús
      const busState = calculateTheoreticalPosition(
        trip,
        route,
        stopsMap,
        nowSeconds,
        isToday,
        isFuture,
        schedule,
      );

      // Si el autobús todavía no ha salido de la parada de origen seleccionada (pero ya salió de cabecera), ajustar etiqueta
      let statusKind = busState.statusKind;
      let statusLabel = busState.statusLabel;
      let minutesUntilDeparture = busState.minutesUntilDeparture;
      let isImminent = busState.isImminent;

      if (isToday && busState.statusKind === 'en_route' && nowSeconds < depSec) {
        const minsToOrig = Math.max(1, Math.round((depSec - nowSeconds) / 60));
        if (minsToOrig <= 20) {
          statusLabel = `Sale en ${minsToOrig} min · ${busState.theoreticalPosition?.nearStopName ? `cerca de ${busState.theoreticalPosition.nearStopName}` : 'en ruta'}`;
          minutesUntilDeparture = minsToOrig;
          isImminent = minsToOrig <= 15;
        }
      } else if (isToday && nowSeconds > arrSec) {
        statusKind = 'finished';
        statusLabel = 'Finalizado';
        isImminent = false;
      }

      const distA = origStopTime.distKm;
      const distB = destStopTime.distKm;
      let distanceKm = 0;
      if (distA !== undefined && distB !== undefined && distB >= distA) {
        distanceKm = Math.round(distB - distA);
      } else {
        const sA = stopsMap.get(originId);
        const sB = stopsMap.get(destinationId);
        if (sA && sB) distanceKm = Math.round(haversineKm([sA.lat, sA.lng], [sB.lat, sB.lng]) * 1.15);
      }

      results.push({
        tripId: trip.id,
        route,
        dir: trip.dir,
        originStopId: originId,
        originStopName: stopsMap.get(originId)?.name || originId,
        destinationStopId: destinationId,
        destinationStopName: stopsMap.get(destinationId)?.name || destinationId,
        departureTime: formatTimeHHMM(origStopTime.dep),
        arrivalTime: formatTimeHHMM(destStopTime.arr),
        departureSeconds: depSec,
        arrivalSeconds: arrSec,
        durationMinutes: durationMin,
        operatingDaysLabel: formatOperatingDays(cal),
        priceEur: trip.priceEur ?? route.minPriceEur,
        stopsCount: idxDest - idxOrig,
        distanceKm,
        statusKind,
        statusLabel,
        minutesUntilDeparture,
        isImminent,
        theoreticalPosition: busState.theoreticalPosition,
        stopTimesSlice: trip.stops.slice(idxOrig, idxDest + 1),
      });
    }
  }

  // Ordenar: primero en ruta / próximos, luego finalizados; dentro de cada grupo por hora de salida
  results.sort((a, b) => {
    const rank = (k: ExpeditionResult['statusKind']) =>
      k === 'en_route' ? 0 : k === 'upcoming' ? 1 : 2;
    const ra = rank(a.statusKind);
    const rb = rank(b.statusKind);
    if (ra !== rb) return ra - rb;
    return a.departureSeconds - b.departureSeconds;
  });

  return results;
}

export function computeSegmentMetrics(
  route: RouteSummary,
  dir: 0 | 1,
  stopAId: string,
  stopBId: string,
  stopsMap: Map<string, Stop>,
  schedule: RouteSchedule | null,
): {
  orderedAId: string;
  orderedBId: string;
  intermediateStopsCount: number;
  distanceKm: number;
  durationMinutes: number | null;
} | null {
  const stopSeq = dir === 0 ? route.stops0 : route.stops1;
  const rawIdxA = stopSeq.indexOf(stopAId);
  const rawIdxB = stopSeq.indexOf(stopBId);
  if (rawIdxA === -1 || rawIdxB === -1 || rawIdxA === rawIdxB) return null;

  const idxA = Math.min(rawIdxA, rawIdxB);
  const idxB = Math.max(rawIdxA, rawIdxB);
  const orderedAId = stopSeq[idxA];
  const orderedBId = stopSeq[idxB];
  const intermediateStopsCount = Math.max(0, idxB - idxA - 1);

  let distanceKm = 0;
  let durationMinutes: number | null = null;

  const sampleTrip = schedule?.trips.find(
    (t) =>
      t.dir === dir &&
      t.stops.some((s) => s.stopId === orderedAId) &&
      t.stops.some((s) => s.stopId === orderedBId),
  );

  if (sampleTrip) {
    const stA = sampleTrip.stops.find((s) => s.stopId === orderedAId)!;
    const stB = sampleTrip.stops.find((s) => s.stopId === orderedBId)!;
    const depSec = parseGtfsTimeToSeconds(stA.dep);
    const arrSec = parseGtfsTimeToSeconds(stB.arr);
    durationMinutes = Math.max(1, Math.round((arrSec - depSec) / 60));
    if (stA.distKm !== undefined && stB.distKm !== undefined && stB.distKm >= stA.distKm) {
      distanceKm = Math.round(stB.distKm - stA.distKm);
    }
  }

  if (distanceKm === 0) {
    for (let i = idxA; i < idxB; i++) {
      const s1 = stopsMap.get(stopSeq[i]);
      const s2 = stopsMap.get(stopSeq[i + 1]);
      if (s1 && s2) distanceKm += haversineKm([s1.lat, s1.lng], [s2.lat, s2.lng]) * 1.15;
    }
    distanceKm = Math.round(distanceKm);
  }

  return {
    orderedAId,
    orderedBId,
    intermediateStopsCount,
    distanceKm,
    durationMinutes,
  };
}

export function buildDeepLinkUrl(params: {
  originId?: string;
  destinationId?: string;
  routeId?: string;
}): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('origen');
  url.searchParams.delete('destino');
  url.searchParams.delete('linea');
  if (params.originId && params.destinationId) {
    url.searchParams.set('origen', params.originId);
    url.searchParams.set('destino', params.destinationId);
  } else if (params.routeId) {
    url.searchParams.set('linea', params.routeId);
  }
  return url.toString();
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
