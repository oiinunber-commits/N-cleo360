import type { FieldPreset, LatLngPoint } from './spraying';
import { computePolygonAreaHa, computePolygonCentroid } from './spraying';

export interface ImportedFieldPolygon {
  name: string;
  polygon: LatLngPoint[];
  originalVertexCount: number;
  areaHa: number;
  centroid: LatLngPoint;
}

/** Remove ponto final duplicado quando o anel geográfico é fechado (primeiro == último). */
function stripClosingVertex(points: LatLngPoint[]): LatLngPoint[] {
  if (points.length < 4) return points;
  const first = points[0];
  const last = points[points.length - 1];
  const same = Math.abs(first.lat - last.lat) < 1e-6 && Math.abs(first.lng - last.lng) < 1e-6;
  return same ? points.slice(0, -1) : points;
}

/** Distância perpendicular aproximada de um ponto até o segmento AB (graus em plano local). */
function perpendicularDistance(p: LatLngPoint, a: LatLngPoint, b: LatLngPoint): number {
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.lng - a.lng, p.lat - a.lat);
  const t = Math.max(0, Math.min(1, ((p.lng - a.lng) * dx + (p.lat - a.lat) * dy) / lenSq));
  return Math.hypot(p.lng - (a.lng + t * dx), p.lat - (a.lat + t * dy));
}

function douglasPeucker(points: LatLngPoint[], epsilon: number): LatLngPoint[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], points[0], points[points.length - 1]);
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = douglasPeucker(points.slice(0, index + 1), epsilon);
    const right = douglasPeucker(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[points.length - 1]];
}

/** Simplifica um polígono mantendo até maxPoints vértices (compatível com Firestore <= 25). */
export function simplifyPolygon(rawPoints: LatLngPoint[], maxPoints = 25): LatLngPoint[] {
  const cleaned = stripClosingVertex(
    rawPoints.filter(
      (p) =>
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lng) &&
        p.lat >= -90 &&
        p.lat <= 90 &&
        p.lng >= -180 &&
        p.lng <= 180,
    ),
  );
  if (cleaned.length <= maxPoints) {
    return cleaned.map((p) => ({
      lat: Number(p.lat.toFixed(6)),
      lng: Number(p.lng.toFixed(6)),
    }));
  }

  let epsilon = 0.00002;
  let simplified = cleaned;
  for (let attempt = 0; attempt < 12 && simplified.length > maxPoints; attempt++) {
    simplified = douglasPeucker(cleaned, epsilon);
    epsilon *= 1.85;
  }

  if (simplified.length > maxPoints) {
    const step = simplified.length / maxPoints;
    const sampled: LatLngPoint[] = [];
    for (let i = 0; i < maxPoints; i++) {
      sampled.push(simplified[Math.floor(i * step)]);
    }
    simplified = sampled;
  }

  return simplified.slice(0, maxPoints).map((p) => ({
    lat: Number(p.lat.toFixed(6)),
    lng: Number(p.lng.toFixed(6)),
  }));
}

function finalizeImported(name: string, rawPoints: LatLngPoint[], fallbackIdx: number): ImportedFieldPolygon | null {
  const validRaw = rawPoints.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (validRaw.length < 3) return null;
  const polygon = simplifyPolygon(validRaw, 25);
  if (polygon.length < 3) return null;
  const areaHa = computePolygonAreaHa(validRaw);
  const centroid = computePolygonCentroid(polygon);
  return {
    name: (name.trim() || `Talhão importado ${fallbackIdx + 1}`).slice(0, 80),
    polygon,
    originalVertexCount: stripClosingVertex(validRaw).length,
    areaHa,
    centroid,
  };
}

/** Interpreta arquivo KML (Google Earth, CAR, monitores) extraindo polígonos e nomes. */
export function parseKmlPolygons(xmlText: string): ImportedFieldPolygon[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Arquivo KML inválido. Verifique se o formato está correto.');
  }

  const results: ImportedFieldPolygon[] = [];
  const placemarks = Array.from(doc.getElementsByTagName('Placemark'));

  if (placemarks.length > 0) {
    placemarks.forEach((pm) => {
      const nameNode = pm.getElementsByTagName('name')[0];
      const baseName = nameNode?.textContent?.trim() ?? '';
      const polygons = Array.from(pm.getElementsByTagName('Polygon'));
      polygons.forEach((poly, pIdx) => {
        const coordNode = poly.getElementsByTagName('coordinates')[0];
        if (!coordNode?.textContent) return;
        const rawPoints = parseKmlCoordinateList(coordNode.textContent);
        const label = polygons.length > 1 ? `${baseName || 'Talhão'} ${pIdx + 1}` : baseName;
        const item = finalizeImported(label, rawPoints, results.length);
        if (item) results.push(item);
      });
    });
  } else {
    const coordNodes = Array.from(doc.getElementsByTagName('coordinates'));
    coordNodes.forEach((node) => {
      if (!node.textContent) return;
      const item = finalizeImported('', parseKmlCoordinateList(node.textContent), results.length);
      if (item) results.push(item);
    });
  }

  return results;
}

function parseKmlCoordinateList(text: string): LatLngPoint[] {
  return text
    .trim()
    .split(/\s+/)
    .map((tuple) => {
      const parts = tuple.split(',');
      if (parts.length < 2) return null;
      const lng = parseFloat(parts[0]);
      const lat = parseFloat(parts[1]);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
      return { lat, lng };
    })
    .filter((p): p is LatLngPoint => p !== null);
}

/** Interpreta GeoJSON (Polygon, MultiPolygon, Feature ou FeatureCollection). */
export function parseGeoJsonPolygons(jsonText: string): ImportedFieldPolygon[] {
  let data: unknown;
  try {
    data = JSON.parse(jsonText);
  } catch {
    throw new Error('Arquivo GeoJSON inválido. Não foi possível ler o JSON.');
  }

  const results: ImportedFieldPolygon[] = [];

  const toPoints = (ring: unknown): LatLngPoint[] => {
    if (!Array.isArray(ring)) return [];
    return ring
      .map((coord) => {
        if (!Array.isArray(coord) || coord.length < 2) return null;
        const lng = Number(coord[0]);
        const lat = Number(coord[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return { lat, lng };
      })
      .filter((p): p is LatLngPoint => p !== null);
  };

  const extractName = (props: Record<string, unknown> | null | undefined): string => {
    if (!props) return '';
    for (const key of ['name', 'nome', 'talhao', 'label', 'NOME', 'TALHAO', 'Name', 'id']) {
      const val = props[key];
      if (typeof val === 'string' && val.trim()) return val.trim();
    }
    return '';
  };

  const visitGeometry = (geometry: Record<string, unknown> | null | undefined, name: string) => {
    if (!geometry || typeof geometry.type !== 'string') return;
    if (geometry.type === 'Polygon' && Array.isArray(geometry.coordinates)) {
      const outer = toPoints(geometry.coordinates[0]);
      const item = finalizeImported(name, outer, results.length);
      if (item) results.push(item);
    } else if (geometry.type === 'MultiPolygon' && Array.isArray(geometry.coordinates)) {
      geometry.coordinates.forEach((polyCoords, idx) => {
        if (!Array.isArray(polyCoords)) return;
        const outer = toPoints(polyCoords[0]);
        const label =
          (geometry.coordinates as unknown[]).length > 1
            ? `${name || 'Talhão'} ${idx + 1}`
            : name;
        const item = finalizeImported(label, outer, results.length);
        if (item) results.push(item);
      });
    } else if (geometry.type === 'GeometryCollection' && Array.isArray(geometry.geometries)) {
      geometry.geometries.forEach((g) => {
        if (g && typeof g === 'object') visitGeometry(g as Record<string, unknown>, name);
      });
    }
  };

  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (obj.type === 'FeatureCollection' && Array.isArray(obj.features)) {
      obj.features.forEach((feat) => {
        if (!feat || typeof feat !== 'object') return;
        const f = feat as Record<string, unknown>;
        const name = extractName(f.properties as Record<string, unknown> | null);
        visitGeometry(f.geometry as Record<string, unknown> | null, name);
      });
    } else if (obj.type === 'Feature') {
      const name = extractName(obj.properties as Record<string, unknown> | null);
      visitGeometry(obj.geometry as Record<string, unknown> | null, name);
    } else {
      visitGeometry(obj, '');
    }
  }

  return results;
}

/** Detecta automaticamente se o arquivo é KML ou GeoJSON e retorna os talhões encontrados. */
export function parseFieldBoundaryFile(fileName: string, content: string): ImportedFieldPolygon[] {
  const lower = fileName.toLowerCase();
  const trimmed = content.trim();
  const isGeoJson = lower.endsWith('.geojson') || lower.endsWith('.json') || trimmed.startsWith('{');
  const parsed = isGeoJson ? parseGeoJsonPolygons(content) : parseKmlPolygons(content);
  if (parsed.length === 0) {
    throw new Error('Nenhum polígono válido foi encontrado neste arquivo.');
  }
  return parsed.slice(0, 20);
}

/** Converte um polígono importado em um FieldPreset pronto para salvar. */
export function toFieldPreset(item: ImportedFieldPolygon, farm: string, idx: number): FieldPreset {
  return {
    id: `imp-${Date.now()}-${idx}`,
    name: item.name,
    farm: farm.trim() || 'Paragominas - PA',
    lat: Number(item.centroid.lat.toFixed(5)),
    lng: Number(item.centroid.lng.toFixed(5)),
    areaHa: item.areaHa,
    polygon: item.polygon,
    notes: `Contorno importado (${item.originalVertexCount} vértices → ${item.polygon.length} pontos)`,
    isCustom: true,
  };
}
