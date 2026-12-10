export type ServiceType = 'Directo' | 'Supra' | 'Normal' | 'Nocturno';

export type ServiceFilter = 'Todos' | ServiceType;

export type AppTab = 'search' | 'lines' | 'favorites';

export type SheetSnap = 'min' | 'mid' | 'full';

export interface Stop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  city?: string;
  routes: string[];
}

export interface RouteSummary {
  id: string;
  shortName: string;
  longName: string;
  serviceType: ServiceType;
  originName: string;
  destinationName: string;
  stops0: string[];
  stops1: string[];
  shape0?: [number, number][];
  shape1?: [number, number][];
  distanceKm: number;
  minPriceEur?: number;
  tripCount: number;
}

export interface BusesIndex {
  version: string;
  generatedAt: string;
  sourceUrl: string;
  sha256?: string;
  stops: Stop[];
  routes: RouteSummary[];
}

export interface ServiceCalendar {
  days: number[]; // [Mon, Tue, Wed, Thu, Fri, Sat, Sun] -> 1 or 0
  startDate: string; // YYYYMMDD
  endDate: string; // YYYYMMDD
  added: string[];
  removed: string[];
}

export interface TripStopTime {
  stopId: string;
  arr: string; // HH:MM:SS
  dep: string; // HH:MM:SS
  distKm?: number;
}

export interface RouteTrip {
  id: string;
  dir: 0 | 1;
  serviceId: string;
  headsign: string;
  priceEur?: number;
  stops: TripStopTime[];
}

export interface RouteSchedule {
  routeId: string;
  version: string;
  shape0?: [number, number][];
  shape1?: [number, number][];
  calendars: Record<string, ServiceCalendar>;
  trips: RouteTrip[];
}

export type ExpeditionStatusKind = 'upcoming' | 'en_route' | 'finished';

export interface TheoreticalBusPosition {
  lat: number;
  lng: number;
  progressPercent: number;
  nearStopId: string;
  nearStopName: string;
  nextStopId: string;
  nextStopName: string;
}

export interface ExpeditionResult {
  tripId: string;
  route: RouteSummary;
  dir: 0 | 1;
  originStopId: string;
  originStopName: string;
  destinationStopId: string;
  destinationStopName: string;
  departureTime: string; // HH:MM
  arrivalTime: string; // HH:MM
  departureSeconds: number;
  arrivalSeconds: number;
  durationMinutes: number;
  operatingDaysLabel: string;
  priceEur?: number;
  stopsCount: number;
  distanceKm: number;
  statusKind: ExpeditionStatusKind;
  statusLabel: string;
  minutesUntilDeparture?: number;
  isImminent: boolean;
  theoreticalPosition?: TheoreticalBusPosition;
  stopTimesSlice: TripStopTime[];
}

export interface SavedFavorite {
  id: string;
  kind: 'corridor' | 'stop';
  label: string;
  routeId?: string;
  dir?: 0 | 1;
  originStopId: string;
  originStopName: string;
  destinationStopId?: string;
  destinationStopName?: string;
  serviceType?: ServiceType;
  createdAt: number;
}
