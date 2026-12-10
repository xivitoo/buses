import type {BusesIndex, RouteSchedule} from '../types/gtfs';

const DB_NAME = 'buses-xiviot-db';
const DB_VERSION = 1;
const STORE_NAME = 'gtfs_store';
const INDEX_KEY = 'buses-index';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB no disponible'));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Modo privado o almacenamiento restringido: degradación silenciosa sin bloquear lectura
  }
}

function resolveDataUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relativePath.replace(/^\//, '')}`;
}

/**
 * Carga el índice maestro GTFS desde IndexedDB primero (instantáneo) y
 * sincroniza en segundo plano si hay una nueva versión disponible en red.
 */
export async function loadBusesIndex(): Promise<{
  index: BusesIndex;
  fromCache: boolean;
}> {
  const cached = await idbGet<BusesIndex>(INDEX_KEY);

  if (!navigator.onLine && cached) {
    return {index: cached, fromCache: true};
  }

  try {
    const response = await fetch(resolveDataUrl('data/buses-index.json'), {
      cache: 'no-cache',
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const fresh = (await response.json()) as BusesIndex;
    if (!cached || cached.version !== fresh.version || cached.generatedAt !== fresh.generatedAt) {
      await idbSet(INDEX_KEY, fresh);
    }
    return {index: fresh, fromCache: false};
  } catch (err) {
    if (cached) {
      return {index: cached, fromCache: true};
    }
    throw err;
  }
}

/**
 * Descarga bajo demanda y cachea en IndexedDB los horarios fragmentados
 * de una ruta específica (`public/data/schedules/[route_id].json`).
 */
export async function loadRouteSchedule(
  routeId: string,
  expectedVersion?: string,
): Promise<RouteSchedule> {
  const key = `schedule:${routeId}`;
  const cached = await idbGet<RouteSchedule>(key);

  if (cached && (!expectedVersion || cached.version === expectedVersion || !navigator.onLine)) {
    return cached;
  }

  try {
    const safeId = encodeURIComponent(routeId);
    const response = await fetch(resolveDataUrl(`data/schedules/${safeId}.json`));
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const fresh = (await response.json()) as RouteSchedule;
    await idbSet(key, fresh);
    return fresh;
  } catch (err) {
    if (cached) {
      return cached;
    }
    throw err;
  }
}
