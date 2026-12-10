#!/usr/bin/env node
/**
 * Procesador GTFS para Buses by XivIoT (Schedule Sharding + Ramer-Douglas-Peucker)
 * Fuente oficial: https://nap.transportes.gob.es/ConjuntoDato/Detail/932
 * API v2 oficial: /api/v2/conjunto-dato/932 y /api/v2/fichero/{ficheroId}/descarga
 *
 * Uso en GitHub Actions (con secret NAP_API_KEY):
 *   NAP_API_KEY="..." bun run scripts/process-gtfs.mjs
 *
 * Uso local con archivo ZIP descargado manualmente:
 *   bun run scripts/process-gtfs.mjs --local ./gtfs-buses.zip
 */

import AdmZip from 'adm-zip';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const NAP_BASE = 'https://nap.transportes.gob.es';
const DATASET_URL = 'https://nap.transportes.gob.es/ConjuntoDato/Detail/932';
const TARGET_DATASET_ID = '932';

const OUTPUT_DIR = path.resolve(process.cwd(), 'public', 'data');
const SCHEDULES_DIR = path.join(OUTPUT_DIR, 'schedules');
const INDEX_PATH = path.join(OUTPUT_DIR, 'buses-index.json');
const META_PATH = path.join(OUTPUT_DIR, 'buses-meta.json');

function parseArgs() {
  const args = process.argv.slice(2);
  let localZip = null;
  let force = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--local' && args[i + 1]) {
      localZip = args[++i];
    } else if (args[i] === '--force') {
      force = true;
    }
  }
  return {localZip, force};
}

function parseCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function forEachCsvRow(content, onRow) {
  let start = content.charCodeAt(0) === 0xfeff ? 1 : 0;
  let headers = null;
  const len = content.length;

  while (start < len) {
    let end = content.indexOf('\n', start);
    if (end === -1) end = len;
    let line = content.slice(start, end);
    if (line.endsWith('\r')) line = line.slice(0, -1);
    start = end + 1;

    if (!line.trim()) continue;
    const values = parseCsvLine(line);
    if (!headers) {
      headers = values;
      continue;
    }
    const row = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j] ?? '';
    }
    onRow(row);
  }
}

function parseCsv(content) {
  const rows = [];
  forEachCsvRow(content, (row) => rows.push(row));
  return rows;
}

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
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

function perpendicularDistance(point, lineStart, lineEnd) {
  const [px, py] = point;
  const [sx, sy] = lineStart;
  const [ex, ey] = lineEnd;
  const dx = ex - sx;
  const dy = ey - sy;
  if (dx === 0 && dy === 0) {
    return Math.hypot(px - sx, py - sy);
  }
  const t = ((px - sx) * dx + (py - sy) * dy) / (dx * dx + dy * dy);
  const projX = sx + t * dx;
  const projY = sy + t * dy;
  return Math.hypot(px - projX, py - projY);
}

function rdpSimplify(points, epsilon = 0.0012) {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let maxIndex = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], points[0], points[points.length - 1]);
    if (dist > maxDist) {
      maxDist = dist;
      maxIndex = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, maxIndex + 1), epsilon);
    const right = rdpSimplify(points.slice(maxIndex), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[points.length - 1]];
}

function classifyServiceType(shortName, longName, desc = '') {
  const haystack = `${shortName} ${longName} ${desc}`.toLowerCase();
  if (haystack.includes('supra') || haystack.includes('eurobus') || haystack.includes('premium')) {
    return 'Supra';
  }
  if (
    haystack.includes('nocturn') ||
    haystack.includes('buho') ||
    haystack.includes('búho') ||
    haystack.includes('night')
  ) {
    return 'Nocturno';
  }
  if (haystack.includes('direct') || haystack.includes('expres') || haystack.includes('exprés')) {
    return 'Directo';
  }
  return 'Normal';
}

function sanitizeRouteFileId(routeId) {
  return routeId.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function pickGtfsFileFromDataset(dataset) {
  const ficheros = Array.isArray(dataset?.ficheros) ? dataset.ficheros : [];
  if (ficheros.length === 0) return null;

  const gtfsValid = ficheros.filter(
    (f) =>
      String(f.nombreTipoFichero || f.tipoFichero || '').toLowerCase().includes('gtfs') &&
      f.esValido !== false,
  );
  const pool = gtfsValid.length > 0 ? gtfsValid : ficheros;
  pool.sort((a, b) =>
    String(b.fechaActualizacion || '').localeCompare(String(a.fechaActualizacion || '')),
  );
  return pool[0] || null;
}

async function downloadFromEnlace(downloadUrl, apiKey) {
  let resp = await fetch(downloadUrl);
  if (!resp.ok && (resp.status === 401 || resp.status === 403)) {
    resp = await fetch(downloadUrl, {headers: {ApiKey: apiKey}});
  }
  if (!resp.ok) {
    throw new Error(`Error descargando GTFS ZIP desde enlace (${resp.status})`);
  }
  return Buffer.from(await resp.arrayBuffer());
}

async function fetchNapGtfsZip(apiKey) {
  const jsonHeaders = {
    ApiKey: apiKey,
    Accept: 'application/json',
  };

  let fichero = null;

  // 1. Consulta directa oficial API v2: /api/v2/conjunto-dato/{conjuntoDatoId}
  const v2Url = `${NAP_BASE}/api/v2/conjunto-dato/${TARGET_DATASET_ID}`;
  const v2Resp = await fetch(v2Url, {headers: jsonHeaders});

  if (v2Resp.ok) {
    const v2Json = await v2Resp.json();
    const dataset = v2Json?.data ?? v2Json;
    fichero = pickGtfsFileFromDataset(dataset);
  }

  // 2. Respaldo API v1 /api/Fichero/GetList si v2 no devolvió ficheros
  if (!fichero) {
    const listResp = await fetch(`${NAP_BASE}/api/Fichero/GetList`, {headers: jsonHeaders});
    if (!listResp.ok) {
      throw new Error(
        `NAP API respondió con HTTP ${v2Resp.status} (v2) y HTTP ${listResp.status} (v1 GetList)`,
      );
    }
    const payload = await listResp.json();
    const entries = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.ficheros)
          ? payload.ficheros
          : [];

    const dataset = entries.find((item) => {
      const idStr = String(
        item.id ?? item.conjuntoDatoId ?? item.idConjuntoDato ?? item.datasetId ?? '',
      );
      return idStr === TARGET_DATASET_ID;
    });

    if (dataset) {
      fichero = pickGtfsFileFromDataset(dataset) || dataset;
    }
  }

  if (!fichero) {
    throw new Error(
      `No se encontró ningún fichero GTFS asociado al ConjuntoDato ${TARGET_DATASET_ID} en NAP.`,
    );
  }

  const ficheroId = fichero.id ?? fichero.ficheroId ?? fichero.idFichero;
  const updatedAt = fichero.fechaActualizacion ?? fichero.updatedAt ?? fichero.fecha ?? '';

  if (!ficheroId) {
    throw new Error('El conjunto de datos no devolvió un ficheroId válido.');
  }

  // 3. Descarga oficial API v2: /api/v2/fichero/{ficheroId}/descarga
  const v2DlResp = await fetch(`${NAP_BASE}/api/v2/fichero/${ficheroId}/descarga`, {
    headers: jsonHeaders,
  });

  if (v2DlResp.ok) {
    const ct = v2DlResp.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const linkJson = await v2DlResp.json();
      const dlUrl =
        linkJson?.data?.enlaceDescarga ||
        linkJson?.enlaceDescarga ||
        linkJson?.url ||
        linkJson?.downloadUrl;
      if (dlUrl) {
        const zipBuffer = await downloadFromEnlace(dlUrl, apiKey);
        return {zipBuffer, ficheroId: String(ficheroId), updatedAt: String(updatedAt)};
      }
    } else {
      const zipBuffer = Buffer.from(await v2DlResp.arrayBuffer());
      return {zipBuffer, ficheroId: String(ficheroId), updatedAt: String(updatedAt)};
    }
  }

  // 4. Respaldo API v1: /api/Fichero/download/{ficheroId} o downloadLink/{ficheroId}
  const v1LinkResp = await fetch(`${NAP_BASE}/api/Fichero/downloadLink/${ficheroId}`, {
    headers: jsonHeaders,
  });
  if (v1LinkResp.ok) {
    const ct = v1LinkResp.headers.get('content-type') || '';
    if (ct.includes('application/json') || ct.includes('text/plain')) {
      const linkData = await v1LinkResp.json().catch(async () => ({url: await v1LinkResp.text()}));
      const dlUrl =
        typeof linkData === 'string'
          ? linkData
          : linkData?.data?.enlaceDescarga ||
            linkData?.enlaceDescarga ||
            linkData?.url ||
            linkData?.downloadUrl ||
            linkData?.link;
      if (dlUrl) {
        const zipBuffer = await downloadFromEnlace(dlUrl, apiKey);
        return {zipBuffer, ficheroId: String(ficheroId), updatedAt: String(updatedAt)};
      }
    } else {
      const zipBuffer = Buffer.from(await v1LinkResp.arrayBuffer());
      return {zipBuffer, ficheroId: String(ficheroId), updatedAt: String(updatedAt)};
    }
  }

  const directResp = await fetch(`${NAP_BASE}/api/Fichero/download/${ficheroId}`, {
    headers: {ApiKey: apiKey, Accept: 'application/octet-stream'},
  });
  if (!directResp.ok) {
    throw new Error(
      `Error descargando ficheroId ${ficheroId} (v2: HTTP ${v2DlResp.status}, v1: HTTP ${directResp.status})`,
    );
  }
  const zipBuffer = Buffer.from(await directResp.arrayBuffer());
  return {zipBuffer, ficheroId: String(ficheroId), updatedAt: String(updatedAt)};
}

function readZipCsv(zip, filename) {
  const entry =
    zip.getEntry(filename) ||
    zip.getEntries().find((e) => e.entryName.toLowerCase().endsWith(`/${filename}`));
  if (!entry) return [];
  return parseCsv(entry.getData().toString('utf8'));
}

function readZipCsvStream(zip, filename, onRow) {
  const entry =
    zip.getEntry(filename) ||
    zip.getEntries().find((e) => e.entryName.toLowerCase().endsWith(`/${filename}`));
  if (!entry) return;
  forEachCsvRow(entry.getData().toString('utf8'), onRow);
}

async function main() {
  const {localZip, force} = parseArgs();
  let zipBuffer;
  let ficheroId = 'local';
  let upstreamUpdatedAt = new Date().toISOString();

  if (localZip) {
    zipBuffer = await fs.readFile(path.resolve(process.cwd(), localZip));
  } else {
    const apiKey = process.env.NAP_API_KEY;
    if (!apiKey) {
      console.error('Error: falta la variable de entorno NAP_API_KEY (configurar en GitHub Secrets).');
      process.exit(1);
    }
    const fetched = await fetchNapGtfsZip(apiKey);
    zipBuffer = fetched.zipBuffer;
    ficheroId = fetched.ficheroId;
    if (fetched.updatedAt) upstreamUpdatedAt = fetched.updatedAt;
  }

  const sha256 = crypto.createHash('sha256').update(zipBuffer).digest('hex');

  if (!force) {
    try {
      const prevMetaRaw = await fs.readFile(META_PATH, 'utf8');
      const prevMeta = JSON.parse(prevMetaRaw);
      if (prevMeta.schemaVersion === 2 && prevMeta.sha256 === sha256) {
        console.log(`GTFS sin cambios (SHA-256 ${sha256.slice(0, 12)}). Omitiendo regeneración.`);
        return;
      }
    } catch {
      // No existe metadata previa; se procede a generar
    }
  }

  const zip = new AdmZip(zipBuffer);
  const stopsRows = readZipCsv(zip, 'stops.txt');
  const routesRows = readZipCsv(zip, 'routes.txt');
  const tripsRows = readZipCsv(zip, 'trips.txt');
  const calendarRows = readZipCsv(zip, 'calendar.txt');
  const calendarDateRows = readZipCsv(zip, 'calendar_dates.txt');
  const fareAttrRows = readZipCsv(zip, 'fare_attributes.txt');
  const fareRuleRows = readZipCsv(zip, 'fare_rules.txt');

  // Indexar tarifas por ruta
  const farePriceById = new Map();
  for (const fa of fareAttrRows) {
    const price = Number.parseFloat(fa.price);
    if (!Number.isNaN(price)) farePriceById.set(fa.fare_id, price);
  }
  const routePriceMap = new Map();
  for (const fr of fareRuleRows) {
    if (fr.route_id && farePriceById.has(fr.fare_id)) {
      const price = farePriceById.get(fr.fare_id);
      const prev = routePriceMap.get(fr.route_id);
      if (prev === undefined || price < prev) {
        routePriceMap.set(fr.route_id, price);
      }
    }
  }

  // Indexar shapes en streaming para reducir memoria
  const shapesRaw = new Map();
  readZipCsvStream(zip, 'shapes.txt', (sh) => {
    const lat = Number.parseFloat(sh.shape_pt_lat);
    const lng = Number.parseFloat(sh.shape_pt_lon);
    const seq = Number.parseInt(sh.shape_pt_sequence, 10) || 0;
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;
    if (!shapesRaw.has(sh.shape_id)) shapesRaw.set(sh.shape_id, []);
    shapesRaw.get(sh.shape_id).push({seq, lat, lng});
  });

  const shapesSimplified = new Map();
  for (const [shapeId, pts] of shapesRaw.entries()) {
    pts.sort((a, b) => a.seq - b.seq);
    const coords = pts.map((p) => [Number(p.lat.toFixed(5)), Number(p.lng.toFixed(5))]);
    shapesSimplified.set(shapeId, rdpSimplify(coords, 0.0012));
  }
  shapesRaw.clear();

  // Indexar calendarios
  const calendarsByService = new Map();
  for (const c of calendarRows) {
    calendarsByService.set(c.service_id, {
      days: [
        Number(c.monday) || 0,
        Number(c.tuesday) || 0,
        Number(c.wednesday) || 0,
        Number(c.thursday) || 0,
        Number(c.friday) || 0,
        Number(c.saturday) || 0,
        Number(c.sunday) || 0,
      ],
      startDate: c.start_date,
      endDate: c.end_date,
      added: [],
      removed: [],
    });
  }
  for (const cd of calendarDateRows) {
    if (!calendarsByService.has(cd.service_id)) {
      calendarsByService.set(cd.service_id, {
        days: [0, 0, 0, 0, 0, 0, 0],
        startDate: '20250101',
        endDate: '20291231',
        added: [],
        removed: [],
      });
    }
    const entry = calendarsByService.get(cd.service_id);
    if (cd.exception_type === '1') entry.added.push(cd.date);
    if (cd.exception_type === '2') entry.removed.push(cd.date);
  }

  // Indexar paradas
  const stopMap = new Map();
  for (const s of stopsRows) {
    const lat = Number.parseFloat(s.stop_lat);
    const lng = Number.parseFloat(s.stop_lon);
    if (Number.isNaN(lat) || Number.isNaN(lng)) continue;
    stopMap.set(s.stop_id, {
      id: s.stop_id,
      name: s.stop_name || s.stop_id,
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
      city: s.stop_desc || undefined,
      routes: new Set(),
    });
  }

  // Agrupar stop_times por trip_id en streaming
  const stopTimesByTrip = new Map();
  readZipCsvStream(zip, 'stop_times.txt', (st) => {
    const seq = Number.parseInt(st.stop_sequence, 10) || 0;
    if (!stopTimesByTrip.has(st.trip_id)) stopTimesByTrip.set(st.trip_id, []);
    stopTimesByTrip.get(st.trip_id).push({
      seq,
      stopId: st.stop_id,
      arr: st.arrival_time,
      dep: st.departure_time || st.arrival_time,
      distKm: st.shape_dist_traveled ? Number(Number(st.shape_dist_traveled).toFixed(1)) : undefined,
    });
  });

  for (const list of stopTimesByTrip.values()) {
    list.sort((a, b) => a.seq - b.seq);
  }

  // Agrupar trips por route_id
  const tripsByRoute = new Map();
  for (const t of tripsRows) {
    if (!tripsByRoute.has(t.route_id)) tripsByRoute.set(t.route_id, []);
    tripsByRoute.get(t.route_id).push(t);
  }

  const version = `gtfs-${new Date().toISOString().slice(0, 10)}-${sha256.slice(0, 8)}`;
  await fs.rm(SCHEDULES_DIR, {recursive: true, force: true});
  await fs.mkdir(SCHEDULES_DIR, {recursive: true});

  const routeSummaries = [];

  for (const r of routesRows) {
    const routeTripsRaw = tripsByRoute.get(r.route_id) || [];
    if (routeTripsRaw.length === 0) continue;

    const cleanId = sanitizeRouteFileId(r.route_id);
    const serviceType = classifyServiceType(r.route_short_name, r.route_long_name, r.route_desc);
    const priceEur = routePriceMap.get(r.route_id);

    let bestStops0 = [];
    let bestStops1 = [];
    let shape0 = [];
    let shape1 = [];
    const usedServices = {};
    const scheduleTrips = [];

    for (const t of routeTripsRaw) {
      const rawTimes = stopTimesByTrip.get(t.trip_id) || [];
      if (rawTimes.length < 2) continue;

      const dir = Number(t.direction_id) === 1 ? 1 : 0;
      const stopIds = rawTimes.map((x) => x.stopId);

      for (const sid of stopIds) {
        const stopObj = stopMap.get(sid);
        if (stopObj) stopObj.routes.add(cleanId);
      }

      if (dir === 0 && stopIds.length > bestStops0.length) {
        bestStops0 = stopIds;
        if (t.shape_id && shapesSimplified.has(t.shape_id)) {
          shape0 = shapesSimplified.get(t.shape_id);
        }
      } else if (dir === 1 && stopIds.length > bestStops1.length) {
        bestStops1 = stopIds;
        if (t.shape_id && shapesSimplified.has(t.shape_id)) {
          shape1 = shapesSimplified.get(t.shape_id);
        }
      }

      if (t.service_id && calendarsByService.has(t.service_id)) {
        usedServices[t.service_id] = calendarsByService.get(t.service_id);
      }

      scheduleTrips.push({
        id: t.trip_id,
        dir,
        serviceId: t.service_id,
        headsign: t.trip_headsign || r.route_long_name || r.route_short_name,
        ...(priceEur !== undefined ? {priceEur} : {}),
        stops: rawTimes.map(({stopId, arr, dep, distKm}) => ({
          stopId,
          arr,
          dep,
          ...(distKm !== undefined ? {distKm} : {}),
        })),
      });
    }

    if (scheduleTrips.length === 0) continue;

    const buildFallbackShape = (ids) =>
      ids
        .map((id) => stopMap.get(id))
        .filter(Boolean)
        .map((s) => [s.lat, s.lng]);

    if (shape0.length < 2) shape0 = buildFallbackShape(bestStops0);
    if (shape1.length < 2) {
      shape1 = bestStops1.length >= 2 ? buildFallbackShape(bestStops1) : [...shape0].reverse();
    }

    let distanceKm = 0;
    for (let i = 1; i < shape0.length; i++) {
      distanceKm += haversineKm(shape0[i - 1], shape0[i]);
    }

    const firstStopName = stopMap.get(bestStops0[0])?.name || r.route_short_name || cleanId;
    const lastStopName =
      stopMap.get(bestStops0[bestStops0.length - 1])?.name || r.route_long_name || cleanId;

    routeSummaries.push({
      id: cleanId,
      shortName: r.route_short_name || cleanId,
      longName: r.route_long_name || `${firstStopName} — ${lastStopName}`,
      serviceType,
      originName: firstStopName,
      destinationName: lastStopName,
      stops0: bestStops0,
      stops1: bestStops1.length > 0 ? bestStops1 : [...bestStops0].reverse(),
      distanceKm: Math.round(distanceKm),
      ...(priceEur !== undefined ? {minPriceEur: priceEur} : {}),
      tripCount: scheduleTrips.length,
    });

    const schedulePayload = {
      routeId: cleanId,
      version,
      shape0,
      shape1,
      calendars: usedServices,
      trips: scheduleTrips,
    };
    await fs.writeFile(
      path.join(SCHEDULES_DIR, `${cleanId}.json`),
      JSON.stringify(schedulePayload),
      'utf8',
    );
  }

  const stopsOutput = Array.from(stopMap.values())
    .filter((s) => s.routes.size > 0)
    .map((s) => ({
      id: s.id,
      name: s.name,
      lat: s.lat,
      lng: s.lng,
      ...(s.city ? {city: s.city} : {}),
      routes: Array.from(s.routes),
    }));

  const indexPayload = {
    version,
    generatedAt: new Date().toISOString(),
    sourceUrl: DATASET_URL,
    sha256,
    stops: stopsOutput,
    routes: routeSummaries,
  };

  const indexJson = JSON.stringify(indexPayload);
  await fs.writeFile(INDEX_PATH, indexJson, 'utf8');
  await fs.writeFile(
    META_PATH,
    JSON.stringify(
      {
        schemaVersion: 2,
        version,
        ficheroId,
        upstreamUpdatedAt,
        sha256,
        generatedAt: indexPayload.generatedAt,
        routesCount: routeSummaries.length,
        stopsCount: stopsOutput.length,
        indexSizeBytes: Buffer.byteLength(indexJson, 'utf8'),
      },
      null,
      2,
    ),
    'utf8',
  );

  const indexMb = (Buffer.byteLength(indexJson, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(
    `GTFS procesado: ${routeSummaries.length} líneas, ${stopsOutput.length} paradas, índice ${indexMb} MB (${version}).`,
  );
}

main().catch((err) => {
  console.error('Error procesando GTFS:', err);
  process.exit(1);
});
