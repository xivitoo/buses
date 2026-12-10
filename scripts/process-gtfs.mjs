#!/usr/bin/env node
/**
 * Procesador GTFS para Buses by XivIoT (Schedule Sharding + Ramer-Douglas-Peucker)
 * Fuente oficial: https://nap.transportes.gob.es/ConjuntoDato/Detail/932
 *
 * Uso en GitHub Actions (con secret NAP_API_KEY):
 *   NAP_API_KEY="..." node scripts/process-gtfs.mjs
 *
 * Uso local con archivo ZIP descargado manualmente:
 *   node scripts/process-gtfs.mjs --local ./gtfs-buses.zip
 */

import AdmZip from 'adm-zip';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const NAP_API_BASE = 'https://nap.transportes.gob.es/api/Fichero';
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

function parseCsv(content) {
  const clean = content.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const headers = parseCsvLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j] ?? '';
    }
    rows.push(row);
  }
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
  if (haystack.includes('nocturn') || haystack.includes('buho') || haystack.includes('búho') || haystack.includes('night')) {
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

async function fetchNapGtfsZip(apiKey) {
  const headers = {
    ApiKey: apiKey,
    Accept: 'application/json',
  };
  const listResp = await fetch(`${NAP_API_BASE}/GetList`, {headers});
  if (!listResp.ok) {
    throw new Error(`NAP GetList respondió con HTTP ${listResp.status}`);
  }
  const payload = await listResp.json();
  const entries = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.ficheros)
      ? payload.ficheros
      : Array.isArray(payload?.data)
        ? payload.data
        : [];

  const candidate =
    entries.find((item) => {
      const idStr = String(item.conjuntoDatoId ?? item.idConjuntoDato ?? item.datasetId ?? '');
      return idStr === TARGET_DATASET_ID;
    }) ||
    entries.find((item) => {
      const str = JSON.stringify(item).toLowerCase();
      return str.includes('932') || (str.includes('gtfs') && str.includes('bus'));
    });

  if (!candidate) {
    throw new Error('No se encontró el fichero GTFS (ConjuntoDato 932) en NAP GetList.');
  }

  const ficheroId = candidate.ficheroId ?? candidate.id ?? candidate.idFichero;
  const updatedAt = candidate.fechaActualizacion ?? candidate.updatedAt ?? candidate.fecha ?? '';

  const dlResp = await fetch(`${NAP_API_BASE}/downloadLink/${ficheroId}`, {
    headers: {ApiKey: apiKey},
  });
  if (!dlResp.ok) {
    throw new Error(`NAP downloadLink/${ficheroId} respondió con HTTP ${dlResp.status}`);
  }

  const contentType = dlResp.headers.get('content-type') || '';
  let zipBuffer;
  if (contentType.includes('application/json') || contentType.includes('text/plain')) {
    const linkData = await dlResp.json().catch(async () => ({url: await dlResp.text()}));
    const downloadUrl = typeof linkData === 'string' ? linkData : linkData.url || linkData.downloadUrl || linkData.link;
    if (!downloadUrl) {
      throw new Error('La respuesta de downloadLink no incluyó URL de descarga.');
    }
    const fileResp = await fetch(downloadUrl, {headers: {ApiKey: apiKey}});
    if (!fileResp.ok) {
      throw new Error(`Error descargando GTFS ZIP (${fileResp.status})`);
    }
    zipBuffer = Buffer.from(await fileResp.arrayBuffer());
  } else {
    zipBuffer = Buffer.from(await dlResp.arrayBuffer());
  }

  return {zipBuffer, ficheroId: String(ficheroId), updatedAt: String(updatedAt)};
}

function readZipCsv(zip, filename) {
  const entry = zip.getEntry(filename);
  if (!entry) return [];
  return parseCsv(entry.getData().toString('utf8'));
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
      if (prevMeta.sha256 === sha256) {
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
  const stopTimesRows = readZipCsv(zip, 'stop_times.txt');
  const calendarRows = readZipCsv(zip, 'calendar.txt');
  const calendarDateRows = readZipCsv(zip, 'calendar_dates.txt');
  const shapesRows = readZipCsv(zip, 'shapes.txt');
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

  // Indexar shapes
  const shapesRaw = new Map();
  for (const sh of shapesRows) {
    const lat = Number.parseFloat(sh.shape_pt_lat);
    const lng = Number.parseFloat(sh.shape_pt_lon);
    const seq = Number.parseInt(sh.shape_pt_sequence, 10) || 0;
    if (Number.isNaN(lat) || Number.isNaN(lng)) continue;
    if (!shapesRaw.has(sh.shape_id)) shapesRaw.set(sh.shape_id, []);
    shapesRaw.get(sh.shape_id).push({seq, lat, lng});
  }
  const shapesSimplified = new Map();
  for (const [shapeId, pts] of shapesRaw.entries()) {
    pts.sort((a, b) => a.seq - b.seq);
    const coords = pts.map((p) => [
      Number(p.lat.toFixed(5)),
      Number(p.lng.toFixed(5)),
    ]);
    shapesSimplified.set(shapeId, rdpSimplify(coords, 0.0012));
  }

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

  // Agrupar stop_times por trip_id
  const stopTimesByTrip = new Map();
  for (const st of stopTimesRows) {
    const seq = Number.parseInt(st.stop_sequence, 10) || 0;
    if (!stopTimesByTrip.has(st.trip_id)) stopTimesByTrip.set(st.trip_id, []);
    stopTimesByTrip.get(st.trip_id).push({
      seq,
      stopId: st.stop_id,
      arr: st.arrival_time,
      dep: st.departure_time || st.arrival_time,
      distKm: st.shape_dist_traveled ? Number(Number(st.shape_dist_traveled).toFixed(1)) : undefined,
    });
  }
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
      shape0,
      shape1,
      distanceKm: Math.round(distanceKm),
      ...(priceEur !== undefined ? {minPriceEur: priceEur} : {}),
      tripCount: scheduleTrips.length,
    });

    const schedulePayload = {
      routeId: cleanId,
      version,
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

  await fs.writeFile(INDEX_PATH, JSON.stringify(indexPayload), 'utf8');
  await fs.writeFile(
    META_PATH,
    JSON.stringify(
      {
        version,
        ficheroId,
        upstreamUpdatedAt,
        sha256,
        generatedAt: indexPayload.generatedAt,
        routesCount: routeSummaries.length,
        stopsCount: stopsOutput.length,
      },
      null,
      2,
    ),
    'utf8',
  );

  console.log(
    `GTFS procesado: ${routeSummaries.length} líneas, ${stopsOutput.length} paradas (${version}).`,
  );
}

main().catch((err) => {
  console.error('Error procesando GTFS:', err);
  process.exit(1);
});
