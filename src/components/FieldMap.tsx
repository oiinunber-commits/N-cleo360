import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Check,
  Compass,
  Crosshair,
  MapPin,
  Navigation,
  Pentagon,
  ShieldAlert,
  Trash2,
  Undo2,
  Wind,
} from 'lucide-react';
import type {
  DropletClass,
  LatLngPoint,
  SensitiveZone,
  SensitiveZoneKind,
  WindowStatus,
} from '../lib/spraying';
import {
  SENSITIVE_ZONE_META,
  computeDriftReachM,
  computePolygonAreaHa,
  computePolygonCentroid,
  degreesToCardinal,
  formatPtNumber,
} from '../lib/spraying';

interface FieldMapProps {
  lat: number;
  lng: number;
  fieldName: string;
  polygon?: LatLngPoint[];
  areaHa?: number;
  windKmh?: number;
  windDirDeg?: number;
  dropletClass?: DropletClass;
  status?: WindowStatus;
  sensitiveZones?: SensitiveZone[];
  onAddSensitiveZone?: (zone: Omit<SensitiveZone, 'id'>) => void;
  onDeleteSensitiveZone?: (id: string) => void;
  onSelectCoords: (lat: number, lng: number) => void;
  onSavePolygon: (points: LatLngPoint[], areaHa: number, centroid: LatLngPoint) => void;
  onClearPolygon: () => void;
  quotaExceeded: boolean;
  sunBoost: boolean;
}

/** Projeta um ponto geográfico a partir de origem, rumo (graus) e distância (metros). */
function projectPoint(origin: LatLngPoint, bearingDeg: number, distanceM: number): LatLngPoint {
  const R = 6378137;
  const lat1 = (origin.lat * Math.PI) / 180;
  const lng1 = (origin.lng * Math.PI) / 180;
  const brng = (bearingDeg * Math.PI) / 180;
  const dr = distanceM / R;

  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(dr) + Math.cos(lat1) * Math.sin(dr) * Math.cos(brng));
  const lng2 =
    lng1 +
    Math.atan2(Math.sin(brng) * Math.sin(dr) * Math.cos(lat1), Math.cos(dr) - Math.sin(lat1) * Math.sin(lat2));

  return {
    lat: (lat2 * 180) / Math.PI,
    lng: (lng2 * 180) / Math.PI,
  };
}

/** Mantém o mapa centralizado quando o usuário troca de talhão ou digita coordenadas. */
function CameraSync({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);
  return null;
}

interface PolygonInstance {
  setMap(map: unknown): void;
  setPaths(paths: LatLngPoint[]): void;
  setOptions(options: Record<string, unknown>): void;
}

interface CircleInstance {
  setMap(map: unknown): void;
  setCenter(center: LatLngPoint): void;
  setRadius(radius: number): void;
  setOptions(options: Record<string, unknown>): void;
}

/** Gerencia overlays imperativos (polígono, cone de deriva e círculos de áreas sensíveis) usando useRef. */
function FieldOverlays({
  lat,
  lng,
  polygonPoints,
  isDrawing,
  showDriftCone,
  windKmh,
  windDirDeg,
  dropletClass,
  status,
  sensitiveZones,
}: {
  lat: number;
  lng: number;
  polygonPoints: LatLngPoint[];
  isDrawing: boolean;
  showDriftCone: boolean;
  windKmh?: number;
  windDirDeg?: number;
  dropletClass: DropletClass;
  status?: WindowStatus;
  sensitiveZones: SensitiveZone[];
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const fieldPolyRef = useRef<PolygonInstance | null>(null);
  const driftPolyRef = useRef<PolygonInstance | null>(null);
  const zoneCirclesRef = useRef<Record<string, CircleInstance>>({});

  const polygonKey = polygonPoints.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|');
  const zonesKey = sensitiveZones
    .map((z) => `${z.id}:${z.lat.toFixed(5)},${z.lng.toFixed(5)}:${z.radiusM}:${z.kind}`)
    .join('|');

  // Polígono do talhão salvo ou em desenho
  useEffect(() => {
    if (!map || !mapsLib) return;

    if (polygonPoints.length < 2) {
      if (fieldPolyRef.current) {
        fieldPolyRef.current.setMap(null);
        fieldPolyRef.current = null;
      }
      return;
    }

    const stroke = isDrawing ? '#FBBF24' : '#4ADE80';
    const fill = isDrawing ? '#F59E0B' : '#22C55E';

    if (!fieldPolyRef.current) {
      fieldPolyRef.current = new mapsLib.Polygon({
        map,
        paths: polygonPoints,
        strokeColor: stroke,
        strokeOpacity: 0.95,
        strokeWeight: 2.5,
        fillColor: fill,
        fillOpacity: isDrawing ? 0.16 : 0.22,
        clickable: false,
      }) as unknown as PolygonInstance;
    } else {
      fieldPolyRef.current.setPaths(polygonPoints);
      fieldPolyRef.current.setOptions({
        map,
        strokeColor: stroke,
        fillColor: fill,
        fillOpacity: isDrawing ? 0.16 : 0.22,
      });
    }
  }, [map, mapsLib, polygonKey, isDrawing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cone de deriva projetado a favor do vento (rumo downwind = windDirDeg + 180)
  useEffect(() => {
    if (!map || !mapsLib) return;

    if (!showDriftCone || windKmh === undefined || windDirDeg === undefined) {
      if (driftPolyRef.current) {
        driftPolyRef.current.setMap(null);
        driftPolyRef.current = null;
      }
      return;
    }

    const origin: LatLngPoint = { lat, lng };
    const downwindDeg = (windDirDeg + 180) % 360;
    const distanceM = computeDriftReachM(windKmh, dropletClass);
    const halfSpreadDeg = 22;

    const conePath: LatLngPoint[] = [origin];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const angle = downwindDeg - halfSpreadDeg + (halfSpreadDeg * 2 * i) / steps;
      conePath.push(projectPoint(origin, angle, distanceM));
    }

    const color =
      status === 'IDEAL' ? '#22C55E' : status === 'ATENCAO' ? '#F59E0B' : '#EF4444';

    if (!driftPolyRef.current) {
      driftPolyRef.current = new mapsLib.Polygon({
        map,
        paths: conePath,
        strokeColor: color,
        strokeOpacity: 0.9,
        strokeWeight: 2,
        fillColor: color,
        fillOpacity: 0.2,
        clickable: false,
      }) as unknown as PolygonInstance;
    } else {
      driftPolyRef.current.setPaths(conePath);
      driftPolyRef.current.setOptions({
        map,
        strokeColor: color,
        fillColor: color,
      });
    }
  }, [map, mapsLib, lat, lng, showDriftCone, windKmh, windDirDeg, dropletClass, status]);

  // Círculos das áreas sensíveis (rios, casas, apiários, lavouras vizinhas)
  useEffect(() => {
    if (!map || !mapsLib) return;

    const currentIds: Record<string, true> = {};
    for (const zone of sensitiveZones) {
      currentIds[zone.id] = true;
      const color = SENSITIVE_ZONE_META[zone.kind].color;
      const existing = zoneCirclesRef.current[zone.id];
      if (!existing) {
        zoneCirclesRef.current[zone.id] = new mapsLib.Circle({
          map,
          center: { lat: zone.lat, lng: zone.lng },
          radius: zone.radiusM,
          strokeColor: color,
          strokeOpacity: 0.85,
          strokeWeight: 2,
          fillColor: color,
          fillOpacity: 0.16,
          clickable: false,
        }) as unknown as CircleInstance;
      } else {
        existing.setCenter({ lat: zone.lat, lng: zone.lng });
        existing.setRadius(zone.radiusM);
        existing.setOptions({
          map,
          strokeColor: color,
          fillColor: color,
        });
      }
    }

    for (const id of Object.keys(zoneCirclesRef.current)) {
      if (!currentIds[id]) {
        zoneCirclesRef.current[id].setMap(null);
        delete zoneCirclesRef.current[id];
      }
    }
  }, [map, mapsLib, zonesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Limpeza ao desmontar
  useEffect(() => {
    return () => {
      if (fieldPolyRef.current) {
        fieldPolyRef.current.setMap(null);
        fieldPolyRef.current = null;
      }
      if (driftPolyRef.current) {
        driftPolyRef.current.setMap(null);
        driftPolyRef.current = null;
      }
      for (const id of Object.keys(zoneCirclesRef.current)) {
        zoneCirclesRef.current[id].setMap(null);
      }
      zoneCirclesRef.current = {};
    };
  }, []);

  return null;
}

export function FieldMap({
  lat,
  lng,
  fieldName,
  polygon,
  areaHa,
  windKmh,
  windDirDeg,
  dropletClass = 'media',
  status,
  sensitiveZones = [],
  onAddSensitiveZone,
  onDeleteSensitiveZone,
  onSelectCoords,
  onSavePolygon,
  onClearPolygon,
  quotaExceeded,
  sunBoost,
}: FieldMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [mapTypeId, setMapTypeId] = useState<'hybrid' | 'roadmap'>('hybrid');
  const [mode, setMode] = useState<'pin' | 'draw' | 'zone'>('pin');
  const [showDriftCone, setShowDriftCone] = useState(true);
  const [draftPoints, setDraftPoints] = useState<LatLngPoint[]>([]);

  // Campos para nova área sensível
  const [zoneName, setZoneName] = useState('');
  const [zoneKind, setZoneKind] = useState<SensitiveZoneKind>('rio');
  const [zoneRadiusM, setZoneRadiusM] = useState(200);

  const activePolygon = mode === 'draw' ? draftPoints : (polygon ?? []);
  const draftAreaHa = mode === 'draw' ? computePolygonAreaHa(draftPoints) : (areaHa ?? 0);

  const markerBg =
    status === 'IDEAL' ? '#16A34A' : status === 'ATENCAO' ? '#D97706' : status === 'EVITAR' ? '#DC2626' : '#22C55E';
  const markerBorder =
    status === 'IDEAL' ? '#86EFAC' : status === 'ATENCAO' ? '#FDE68A' : status === 'EVITAR' ? '#FECACA' : '#BBF7D0';

  const cardSurface = sunBoost
    ? 'bg-[#080C0A] border-white/25'
    : 'bg-[#111914] border-white/10';

  const handleToggleDrawMode = () => {
    if (mode === 'draw') {
      setMode('pin');
      setDraftPoints([]);
    } else {
      setMode('draw');
      setDraftPoints([]);
    }
  };

  const handleToggleZoneMode = () => {
    setDraftPoints([]);
    setMode((prev) => (prev === 'zone' ? 'pin' : 'zone'));
  };

  const handleFinishPolygon = () => {
    if (draftPoints.length < 3) return;
    const computedArea = computePolygonAreaHa(draftPoints);
    const centroid = computePolygonCentroid(draftPoints);
    onSavePolygon(draftPoints, computedArea, centroid);
    setDraftPoints([]);
    setMode('pin');
  };

  // Fallback limpo caso não exista chave ou cota do mapa tenha sido atingida
  if (!apiKey || quotaExceeded) {
    return (
      <div className={`rounded-2xl border p-6 ${cardSurface}`}>
        <div className="flex flex-col items-center justify-center text-center gap-3 min-h-[260px]">
          <MapPin className="w-8 h-8 text-[#4ADE80]" aria-hidden="true" />
          <div className="space-y-1 max-w-md">
            <h3 className="text-base font-semibold text-white">Mapa temporariamente indisponível</h3>
            <p className="text-sm text-zinc-300">
              {quotaExceeded
                ? 'O limite diário de mapas foi atingido. Você pode continuar editando latitude e longitude manualmente e avaliando as janelas normalmente.'
                : 'Configure a chave do Google Maps para visualizar o talhão em satélite. A previsão e o cálculo continuam funcionando.'}
            </p>
          </div>
          <div className="font-mono text-sm tabular-nums text-[#4ADE80] pt-2">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
      {/* Barra superior compacta do mapa */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <Crosshair className="w-4 h-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
          <span className="text-sm font-semibold text-white truncate">
            {mode === 'draw'
              ? `Toque nos cantos do talhão (${draftPoints.length} ponto${draftPoints.length === 1 ? '' : 's'})`
              : mode === 'zone'
                ? 'Toque no mapa para marcar a área sensível'
                : 'Toque no mapa para marcar o talhão'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Alternador Cone de deriva */}
          <button
            type="button"
            onClick={() => setShowDriftCone((v) => !v)}
            aria-pressed={showDriftCone}
            className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showDriftCone
                ? 'bg-[#173020] border-[#4ADE80]/60 text-[#86EFAC]'
                : 'bg-black/40 border-white/15 text-zinc-300 hover:text-white'
            }`}
          >
            <Wind className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Deriva</span>
          </button>

          {/* Alternador Área sensível */}
          {onAddSensitiveZone && (
            <button
              type="button"
              onClick={handleToggleZoneMode}
              aria-pressed={mode === 'zone'}
              className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'zone'
                  ? 'bg-[#F97316] border-[#FDBA74] text-[#1A0D03]'
                  : 'bg-black/40 border-white/15 text-zinc-200 hover:border-[#F97316]'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{mode === 'zone' ? 'Cancelar área' : 'Área sensível'}</span>
            </button>
          )}

          {/* Alternador Desenhar talhão */}
          <button
            type="button"
            onClick={handleToggleDrawMode}
            aria-pressed={mode === 'draw'}
            className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'draw'
                ? 'bg-[#F59E0B] border-[#FBBF24] text-[#1A1203]'
                : 'bg-black/40 border-white/15 text-zinc-200 hover:border-[#4ADE80]'
            }`}
          >
            <Pentagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{mode === 'draw' ? 'Cancelar desenho' : 'Desenhar talhão'}</span>
          </button>

          {/* Alternador segmentado Satélite / Mapa */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/40 border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setMapTypeId('hybrid')}
              className={`min-h-[34px] px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mapTypeId === 'hybrid'
                  ? 'bg-[#22C55E] text-[#051208]'
                  : 'text-zinc-200 hover:text-white'
              }`}
            >
              Satélite
            </button>
            <button
              type="button"
              onClick={() => setMapTypeId('roadmap')}
              className={`min-h-[34px] px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mapTypeId === 'roadmap'
                  ? 'bg-[#22C55E] text-[#051208]'
                  : 'text-zinc-200 hover:text-white'
              }`}
            >
              Mapa
            </button>
          </div>
        </div>
      </div>

      {/* Barra de controle durante o desenho do polígono */}
      {mode === 'draw' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#241B0A] border-b border-[#F59E0B]/30 text-xs sm:text-sm">
          <span className="text-[#FDE68A] font-medium tabular-nums">
            {draftPoints.length < 3
              ? 'Marque pelo menos 3 cantos para calcular a área.'
              : `Área estimada: ${formatPtNumber(draftAreaHa)} ha (${draftPoints.length} vértices)`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraftPoints((prev) => prev.slice(0, -1))}
              disabled={draftPoints.length === 0}
              className="min-h-[36px] px-3 rounded-lg bg-black/40 border border-white/20 text-white text-xs font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Desfazer</span>
            </button>
            <button
              type="button"
              onClick={handleFinishPolygon}
              disabled={draftPoints.length < 3}
              className="min-h-[36px] px-3 rounded-lg bg-[#22C55E] hover:bg-[#4ADE80] disabled:opacity-40 text-[#051208] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Salvar contorno</span>
            </button>
          </div>
        </div>
      )}

      {/* Barra de configuração de área sensível antes de tocar no mapa */}
      {mode === 'zone' && (
        <div className="flex flex-wrap items-center gap-2.5 px-4 py-2.5 bg-[#291507] border-b border-[#F97316]/35 text-xs">
          <select
            aria-label="Tipo de área sensível"
            value={zoneKind}
            onChange={(e) => setZoneKind(e.target.value as SensitiveZoneKind)}
            className="min-h-[38px] rounded-lg bg-black/60 border border-white/20 px-2.5 text-white font-medium focus:border-[#F97316] focus:outline-none"
          >
            {(Object.keys(SENSITIVE_ZONE_META) as SensitiveZoneKind[]).map((k) => (
              <option key={k} value={k} className="bg-[#0A100C] text-white">
                {SENSITIVE_ZONE_META[k].label}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Nome (ex.: Rio Capim, Apiário João)"
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            maxLength={60}
            className="flex-1 min-w-[160px] min-h-[38px] rounded-lg bg-black/60 border border-white/20 px-3 text-white placeholder:text-zinc-400 focus:border-[#F97316] focus:outline-none"
          />
          <label className="flex items-center gap-1.5 text-[#FED7AA]">
            <span>Raio (m):</span>
            <input
              type="number"
              min={50}
              max={5000}
              step={50}
              value={zoneRadiusM}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (!Number.isNaN(n)) setZoneRadiusM(Math.min(5000, Math.max(50, n)));
              }}
              className="w-[74px] min-h-[38px] rounded-lg bg-black/60 border border-white/20 px-2 text-center font-mono text-white tabular-nums focus:border-[#F97316] focus:outline-none"
            />
          </label>
          <span className="text-[#FDBA74] font-medium">Toque no mapa para posicionar</span>
        </div>
      )}

      {/* Container com altura explícita (previne colapso 0x0) */}
      <div className="relative h-[300px] sm:h-[360px] lg:h-[420px] w-full">
        <APIProvider apiKey={apiKey} language="pt-BR" region="BR">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={{ lat, lng }}
            defaultZoom={13}
            mapTypeId={mapTypeId}
            gestureHandling="greedy"
            disableDefaultUI={false}
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={true}
            zoomControl={true}
            onClick={(ev) => {
              const clickedLatLng = ev.detail.latLng;
              if (!clickedLatLng) return;
              const point = {
                lat: Number(clickedLatLng.lat.toFixed(5)),
                lng: Number(clickedLatLng.lng.toFixed(5)),
              };
              if (mode === 'draw') {
                setDraftPoints((prev) => [...prev, point].slice(0, 25));
              } else if (mode === 'zone' && onAddSensitiveZone) {
                const label = zoneName.trim() || SENSITIVE_ZONE_META[zoneKind].label;
                onAddSensitiveZone({
                  name: label,
                  kind: zoneKind,
                  lat: point.lat,
                  lng: point.lng,
                  radiusM: zoneRadiusM,
                });
                setZoneName('');
                setMode('pin');
              } else {
                onSelectCoords(point.lat, point.lng);
              }
            }}
            style={{ width: '100%', height: '100%' }}
          >
            <CameraSync lat={lat} lng={lng} />
            <FieldOverlays
              lat={lat}
              lng={lng}
              polygonPoints={activePolygon}
              isDrawing={mode === 'draw'}
              showDriftCone={showDriftCone}
              windKmh={windKmh}
              windDirDeg={windDirDeg}
              dropletClass={dropletClass}
              status={status}
              sensitiveZones={sensitiveZones}
            />

            {/* Pino central do talhão */}
            <AdvancedMarker
              position={{ lat, lng }}
              title={`${fieldName} (${lat.toFixed(4)}, ${lng.toFixed(4)})`}
            >
              <Pin
                background={markerBg}
                borderColor={markerBorder}
                glyphColor="#FFFFFF"
                scale={1.1}
              />
            </AdvancedMarker>

            {/* Marcadores das áreas sensíveis */}
            {sensitiveZones.map((zone) => {
              const meta = SENSITIVE_ZONE_META[zone.kind];
              return (
                <AdvancedMarker
                  key={zone.id}
                  position={{ lat: zone.lat, lng: zone.lng }}
                  title={`${zone.name} (${meta.label} · ${zone.radiusM} m)`}
                >
                  <div
                    className="h-6 px-2 rounded-md border-2 border-white text-[#0A100C] text-[10px] font-bold flex items-center justify-center shadow whitespace-nowrap"
                    style={{ backgroundColor: meta.color }}
                  >
                    {zone.name.slice(0, 14)}
                  </div>
                </AdvancedMarker>
              );
            })}

            {/* Marcadores dos vértices enquanto desenha o contorno */}
            {mode === 'draw' &&
              draftPoints.map((pt, idx) => (
                <AdvancedMarker key={`${pt.lat}-${pt.lng}-${idx}`} position={pt} title={`Canto ${idx + 1}`}>
                  <div className="h-5 w-5 rounded-full bg-[#F59E0B] border-2 border-white text-[#1A1203] text-[10px] font-bold flex items-center justify-center shadow">
                    {idx + 1}
                  </div>
                </AdvancedMarker>
              ))}
          </GoogleMap>
        </APIProvider>

        {/* Indicador discreto de direção e alcance do cone de deriva */}
        {windKmh !== undefined && windDirDeg !== undefined && (
          <div className="pointer-events-none absolute left-3 bottom-3 flex items-center gap-2.5 rounded-xl bg-[#0A100C]/90 border border-white/15 px-3 py-2 backdrop-blur-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
              <Navigation
                className="w-4 h-4 text-[#4ADE80]"
                style={{ transform: `rotate(${windDirDeg + 180}deg)` }}
                aria-hidden="true"
              />
            </div>
            <div className="leading-tight">
              <div className="text-[11px] font-medium text-zinc-300">
                Deriva rumo {degreesToCardinal((windDirDeg + 180) % 360)}
              </div>
              <div className="font-mono text-sm font-semibold text-white tabular-nums">
                {formatPtNumber(windKmh)} km/h
                {showDriftCone && (
                  <span className="text-xs font-normal text-zinc-300">
                    {' '}· ~{computeDriftReachM(windKmh, dropletClass)} m
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Lista compacta de áreas sensíveis cadastradas */}
      {sensitiveZones.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 bg-black/30 border-t border-white/10">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400 mr-1">
            Áreas sensíveis ({sensitiveZones.length}):
          </span>
          {sensitiveZones.map((zone) => {
            const meta = SENSITIVE_ZONE_META[zone.kind];
            return (
              <span
                key={zone.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/50 border border-white/15 text-xs text-zinc-100"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                />
                <span>{zone.name}</span>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {zone.radiusM}m
                </span>
                {onDeleteSensitiveZone && (
                  <button
                    type="button"
                    aria-label={`Remover área sensível ${zone.name}`}
                    onClick={() => onDeleteSensitiveZone(zone.id)}
                    className="ml-0.5 text-zinc-400 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      {/* Rodapé com coordenadas, área do polígono e botão de limpar contorno */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-zinc-300 border-t border-white/10">
        <div className="flex items-center gap-2 font-mono tabular-nums flex-wrap">
          <Compass className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
          <span>{lat.toFixed(5)}</span>
          <span aria-hidden="true">·</span>
          <span>{lng.toFixed(5)}</span>
          {polygon && polygon.length >= 3 && areaHa ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#4ADE80] font-semibold">Contorno {formatPtNumber(areaHa)} ha</span>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          {polygon && polygon.length >= 3 && mode === 'pin' && (
            <button
              type="button"
              onClick={onClearPolygon}
              className="text-xs font-medium text-zinc-300 hover:text-red-300 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Limpar contorno</span>
            </button>
          )}
          <span className="text-zinc-400">Paragominas - PA · GMT-3</span>
        </div>
      </div>
    </div>
  );
}
