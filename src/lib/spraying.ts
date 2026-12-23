/**
 * Núcleo360 — Motor de cálculo de janelas de pulverização agrícola
 * Foco inicial: Paragominas - PA (fuso America/Belem)
 * Fonte meteorológica principal: Open-Meteo (pública, sem chave de API).
 * Fallback automático: usa cache real salvo localmente quando estiver sem sinal.
 */

export type WindowStatus = 'IDEAL' | 'ATENCAO' | 'EVITAR';

export type WeatherSource = 'live' | 'cache' | 'mock';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface FieldPreset {
  id: string;
  name: string;
  farm: string;
  lat: number;
  lng: number;
  notes?: string;
  isCustom?: boolean;
  polygon?: LatLngPoint[];
  areaHa?: number;
}

export type OperationProfileId = 'herbicida' | 'fungicida' | 'inseticida' | 'dessecacao' | 'custom';

export interface OperationPreset {
  id: Exclude<OperationProfileId, 'custom'>;
  label: string;
  shortDesc: string;
  params: SprayParams;
}

export interface SprayParams {
  maxWindKmh: number;      // Velocidade máxima do vento permitida (km/h)
  minHumidityPct: number;  // Umidade relativa mínima do ar (%)
  maxTempC: number;        // Temperatura máxima permitida (°C)
  rainWindowHours: number; // Horas sem chuva exigidas após a aplicação
}

export interface TankPlan {
  areaHa: number;       // Área a aplicar (ha)
  rateLHa: number;      // Vazão de calda (L/ha)
  tankLiters: number;   // Capacidade do tanque (L)
  minutesPerTank: number; // Tempo médio por tanque com abastecimento (min)
  opCostPerHa?: number; // Custo operacional / máquina opcional (R$/ha)
}

export interface TankFitResult {
  totalCaldaL: number;
  tanksNeeded: number;
  totalMinutes: number;
  formattedDuration: string;
  availableMinutes: number;
  fits: boolean;
  marginMinutes: number;
  windowLabel: string;
  windowStatus: WindowStatus | null;
}

export interface HourlyWeather {
  isoTime: string;
  hourLabel: string;
  dayLabel: string;
  shortDate: string;
  tempC: number;
  humidityPct: number;
  windKmh: number;
  gustKmh: number;
  windDirDeg: number;
  rainProbPct: number;
  rainMm: number;
}

export interface EvaluatedHour extends HourlyWeather {
  deltaT: number;         // Diferença entre bulbo seco e úmido (°C)
  status: WindowStatus;
  reasons: string[];      // Motivos de bloqueio (EVITAR)
  warnings: string[];     // Alertas de borda (ATENÇÃO)
  rainRiskInWindow: {
    hasRain: boolean;
    maxProbPct: number;
    totalMm: number;
    firstRainInHours: number | null;
  };
}

export interface SafeWindowRange {
  startIso: string;
  endIso: string;
  startLabel: string;
  endLabel: string;
  dayLabel: string;
  durationHours: number;
  isNow: boolean;
  avgWindKmh: number;
  minHumidityPct: number;
  maxTempC: number;
  maxDeltaT: number;
}

export interface EvaluationResult {
  evaluatedAt: string;
  field: FieldPreset;
  params: SprayParams;
  source: WeatherSource;
  hours: EvaluatedHour[];
  current: EvaluatedHour;
  nextIdealWindow: SafeWindowRange | null;
  nextUsableWindow: SafeWindowRange | null; // Inclui ATENÇÃO caso não haja IDEAL
  primaryBlocker: string;
}

export interface HistoryEntry {
  id: string;
  evaluatedAt: string;
  fieldName: string;
  farmName: string;
  lat: number;
  lng: number;
  params: SprayParams;
  status: WindowStatus;
  primaryBlocker: string;
  nextWindowText: string;
  deltaT: number;
  source: WeatherSource;
}

export type DropletClass = 'fina' | 'media' | 'grossa' | 'ultra_grossa';

export interface SpraySetup {
  nozzle: string;
  dropletClass: DropletClass;
  pressureBar: number;
  speedKmh: number;
}

export const DROPLET_CLASS_META: Record<
  DropletClass,
  { label: string; driftFactor: number; riskNote: string }
> = {
  fina: {
    label: 'Fina',
    driftFactor: 1.45,
    riskNote: 'Maior risco de deriva — prefira vento calmo',
  },
  media: {
    label: 'Média',
    driftFactor: 1.0,
    riskNote: 'Equilíbrio entre cobertura e deriva',
  },
  grossa: {
    label: 'Grossa',
    driftFactor: 0.68,
    riskNote: 'Boa redução de deriva em vento moderado',
  },
  ultra_grossa: {
    label: 'Ultra grossa',
    driftFactor: 0.45,
    riskNote: 'Máxima segurança antideriva',
  },
};

export const DEFAULT_SPRAY_SETUP: SpraySetup = {
  nozzle: 'Leque 11002',
  dropletClass: 'media',
  pressureBar: 3.0,
  speedKmh: 12,
};

export const NOZZLE_PRESETS: { label: string; dropletClass: DropletClass; pressureBar: number }[] = [
  { label: 'Leque 110015 (Fina)', dropletClass: 'fina', pressureBar: 3.5 },
  { label: 'Leque 11002 (Média)', dropletClass: 'media', pressureBar: 3.0 },
  { label: 'Indução ar 11003 (Grossa)', dropletClass: 'grossa', pressureBar: 2.5 },
  { label: 'Indução ar AIXR (Ultra)', dropletClass: 'ultra_grossa', pressureBar: 2.0 },
];

export type MixUnit = 'L/ha' | 'mL/ha' | 'kg/ha' | 'g/ha';
export type MixFormulation = 'WP' | 'SC' | 'EC' | 'SL' | 'ADJ';

export interface TankMixItem {
  id: string;
  name: string;
  dosePerHa: number;
  unit: MixUnit;
  formulation: MixFormulation;
  pricePerUnit?: number; // R$ por L ou kg
}

export const MIX_FORMULATION_META: Record<
  MixFormulation,
  { label: string; order: number; tip: string }
> = {
  WP: { label: 'Sólido / WG / WP', order: 1, tip: 'Pré-diluir antes de colocar no tanque' },
  SC: { label: 'Suspensão (SC)', order: 2, tip: 'Agitar bem a embalagem antes de medir' },
  EC: { label: 'Emulsão (EC)', order: 3, tip: 'Adicionar com agitação constante' },
  SL: { label: 'Solúvel (SL)', order: 4, tip: 'Mistura fácil após emulsões' },
  ADJ: { label: 'Adjuvante / Óleo', order: 5, tip: 'Adicionar por último para evitar espuma' },
};

export interface TankRecipeLine {
  item: TankMixItem;
  perFullTank: number;
  perPartialTank: number;
  totalAmount: number;
  perFullTankCost: number;
  perPartialTankCost: number;
  totalCost: number;
}

export interface TankRecipeSummary {
  totalAreaHa: number;
  totalCaldaL: number;
  fullTanks: number;
  haPerFullTank: number;
  partialTankLiters: number;
  partialTankHa: number;
  waterPerFullTankL: number;
  waterPerPartialTankL: number;
  productsTotalCost: number;
  opTotalCost: number;
  totalCost: number;
  costPerHa: number;
  costPerFullTank: number;
  orderedLines: TankRecipeLine[];
}

export interface WindowChangeAlert {
  kind: 'opens_ideal' | 'closes_ideal' | 'none';
  headline: string;
  detail: string;
  hourLabel: string;
}

export interface ApplicationRecord {
  id: string;
  recordedAt: string;
  fieldName: string;
  farmName: string;
  lat: number;
  lng: number;
  areaHa: number;
  operation: string;
  product: string;
  dose: string;
  operator: string;
  notes: string;
  status: WindowStatus;
  windKmh: number;
  gustKmh: number;
  windDirDeg: number;
  humidityPct: number;
  tempC: number;
  deltaT: number;
  rainProbPct: number;
  source: WeatherSource;
  nozzle?: string;
  dropletClass?: DropletClass;
  pressureBar?: number;
  speedKmh?: number;
  costPerHa?: number;
  totalCost?: number;
}

export type WorkOrderStatus = 'pendente' | 'em_andamento' | 'concluida';

export interface WorkOrder {
  id: string;
  fieldName: string;
  operation: string;
  product: string;
  dose: string;
  areaHa: number;
  assignee: string;
  scheduledFor: string;
  notes: string;
  status: WorkOrderStatus;
  completedAt?: string;
}

export type StockUnit = 'L' | 'kg';

export interface StockItem {
  id: string;
  name: string;
  quantity: number;
  unit: StockUnit;
  minAlert: number;
  pricePerUnit: number;
  formulation?: MixFormulation;
}

export interface DailyForecastSummary {
  date: string;
  dayLabel: string;
  weekdayLabel: string;
  shortDate: string;
  idealHours: number;
  attentionHours: number;
  totalRainMm: number;
  maxRainProbPct: number;
  maxWindKmh: number;
  minTempC: number;
  maxTempC: number;
  maxDeltaT: number;
  bestWindowText: string;
  status: WindowStatus;
}

export type SensitiveZoneKind = 'rio' | 'casa' | 'apiario' | 'lavoura' | 'outro';

export interface SensitiveZone {
  id: string;
  name: string;
  kind: SensitiveZoneKind;
  lat: number;
  lng: number;
  radiusM: number;
}

export interface DriftAlert {
  zone: SensitiveZone;
  distanceM: number;
  bearingDeg: number;
}

export const SENSITIVE_ZONE_META: Record<SensitiveZoneKind, { label: string; color: string }> = {
  rio: { label: 'Rio / Nascente', color: '#38BDF8' },
  casa: { label: 'Casa / Sede', color: '#FB7185' },
  apiario: { label: 'Apiário', color: '#FACC15' },
  lavoura: { label: 'Lavoura vizinha', color: '#A78BFA' },
  outro: { label: 'Área sensível', color: '#F97316' },
};

// Chaves de armazenamento local (localStorage) para uso offline / sinal fraco
const STORAGE_KEYS = {
  fields: 'rastro.fields.v1',
  selectedFieldId: 'rastro.selectedFieldId.v1',
  params: 'rastro.params.v1',
  history: 'rastro.history.v1',
  weatherCache: 'rastro.weatherCache.v1',
  sunBoost: 'rastro.sunBoost.v1',
  tankPlan: 'rastro.tankPlan.v1',
  applications: 'rastro.applications.v1',
  sensitiveZones: 'nucleo360.sensitiveZones.v1',
  spraySetup: 'nucleo360.spraySetup.v1',
  tankMix: 'nucleo360.tankMix.v1',
  workOrders: 'nucleo360.workOrders.v1',
  stockItems: 'nucleo360.stockItems.v1',
} as const;

export const OPERATION_PRESETS: OperationPreset[] = [
  {
    id: 'herbicida',
    label: 'Herbicida',
    shortDesc: 'Risco baixo de deriva',
    params: { maxWindKmh: 10, minHumidityPct: 60, maxTempC: 28, rainWindowHours: 6 },
  },
  {
    id: 'fungicida',
    label: 'Fungicida',
    shortDesc: 'Cobertura equilibrada',
    params: { maxWindKmh: 12, minHumidityPct: 55, maxTempC: 30, rainWindowHours: 4 },
  },
  {
    id: 'inseticida',
    label: 'Inseticida',
    shortDesc: 'Foco em ação rápida',
    params: { maxWindKmh: 12, minHumidityPct: 55, maxTempC: 30, rainWindowHours: 3 },
  },
  {
    id: 'dessecacao',
    label: 'Dessecação',
    shortDesc: 'Janela um pouco mais ampla',
    params: { maxWindKmh: 14, minHumidityPct: 50, maxTempC: 32, rainWindowHours: 4 },
  },
];

export const DEFAULT_TANK_PLAN: TankPlan = {
  areaHa: 45,
  rateLHa: 100,
  tankLiters: 2000,
  minutesPerTank: 40,
};

// Ponto de partida neutro em Paragominas - PA até o produtor usar GPS,
// desenhar o contorno no mapa ou importar KML / GeoJSON.
export const DEFAULT_FIELDS: FieldPreset[] = [
  {
    id: 'area-inicial',
    name: 'Minha área',
    farm: 'Paragominas - PA',
    lat: -2.9988,
    lng: -47.3526,
    notes: 'Defina sua área real pelo GPS, clicando no mapa ou importando KML/GeoJSON',
  },
];

export const DEFAULT_PARAMS: SprayParams = {
  maxWindKmh: 12,
  minHumidityPct: 55,
  maxTempC: 30,
  rainWindowHours: 4,
};

/** Converte direção do vento em graus para ponto cardeal em português. */
export function degreesToCardinal(deg: number): string {
  const dirs = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 45) % 8];
}

/**
 * Calcula Delta T (°C) = Temperatura de bulbo seco - Temperatura de bulbo úmido
 * usando a aproximação psicrométrica de Stull (2011), precisa em condições tropicais.
 * Faixa ideal de pulverização: 2,0 °C a 8,0 °C.
 */
export function calculateDeltaT(tempC: number, humidityPct: number): number {
  const rh = Math.max(5, Math.min(100, humidityPct));
  const t = tempC;
  const wetBulb =
    t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(t + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035;
  return Number(Math.max(0, t - wetBulb).toFixed(1));
}

/** Classificação prática do Delta T para exibição rápida. */
export function describeDeltaT(deltaT: number): { label: string; tone: 'ok' | 'warn' | 'bad' } {
  if (deltaT > 10) return { label: 'Evaporação alta', tone: 'bad' };
  if (deltaT > 8) return { label: 'Atenção à gota', tone: 'warn' };
  if (deltaT < 1) return { label: 'Secagem muito lenta', tone: 'bad' };
  if (deltaT < 2) return { label: 'Secagem lenta', tone: 'warn' };
  return { label: 'Faixa ideal', tone: 'ok' };
}

/** Detecta qual perfil pronto corresponde aos limites atuais. */
export function detectOperationProfile(params: SprayParams): OperationProfileId {
  const match = OPERATION_PRESETS.find(
    (p) =>
      p.params.maxWindKmh === params.maxWindKmh &&
      p.params.minHumidityPct === params.minHumidityPct &&
      p.params.maxTempC === params.maxTempC &&
      p.params.rainWindowHours === params.rainWindowHours,
  );
  return match ? match.id : 'custom';
}

/** Calcula área aproximada em hectares para um polígono de coordenadas geográficas. */
export function computePolygonAreaHa(points: LatLngPoint[]): number {
  if (points.length < 3) return 0;
  const EARTH_RADIUS = 6378137; // metros (WGS84 equatorial)
  let total = 0;
  const len = points.length;
  for (let i = 0; i < len; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % len];
    const lat1 = (p1.lat * Math.PI) / 180;
    const lat2 = (p2.lat * Math.PI) / 180;
    const dLng = ((p2.lng - p1.lng) * Math.PI) / 180;
    total += dLng * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  const areaM2 = Math.abs((total * EARTH_RADIUS * EARTH_RADIUS) / 2);
  return Number((areaM2 / 10000).toFixed(1));
}

/** Calcula o centroide simples do polígono para ancorar o pino e o cone de deriva. */
export function computePolygonCentroid(points: LatLngPoint[]): LatLngPoint {
  if (points.length === 0) return { lat: DEFAULT_FIELDS[0].lat, lng: DEFAULT_FIELDS[0].lng };
  const sum = points.reduce(
    (acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
    { lat: 0, lng: 0 },
  );
  return {
    lat: Number((sum.lat / points.length).toFixed(5)),
    lng: Number((sum.lng / points.length).toFixed(5)),
  };
}

/** Formata minutos totais em "2h15" ou "45 min". */
export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}

/** Calcula se os tanques necessários cabem na próxima janela contínua segura. */
export function evaluateTankFit(plan: TankPlan, result: EvaluationResult | null): TankFitResult {
  const areaHa = Math.max(0, plan.areaHa);
  const rateLHa = Math.max(1, plan.rateLHa);
  const tankLiters = Math.max(1, plan.tankLiters);
  const minutesPerTank = Math.max(5, plan.minutesPerTank);

  const totalCaldaL = Math.round(areaHa * rateLHa);
  const tanksNeeded = totalCaldaL > 0 ? Math.ceil(totalCaldaL / tankLiters) : 0;
  const totalMinutes = tanksNeeded * minutesPerTank;

  const target = result?.nextIdealWindow ?? result?.nextUsableWindow ?? null;
  const windowStatus: WindowStatus | null = result
    ? result.nextIdealWindow
      ? 'IDEAL'
      : result.nextUsableWindow
        ? 'ATENCAO'
        : 'EVITAR'
    : null;
  const availableMinutes = target ? target.durationHours * 60 : 0;
  const marginMinutes = availableMinutes - totalMinutes;
  const fits = Boolean(target) && totalMinutes > 0 && marginMinutes >= 0;

  const windowLabel = target
    ? `${target.isNow ? 'Agora' : target.dayLabel} · ${target.startLabel}–${target.endLabel} (${target.durationHours}h)`
    : 'Sem janela segura nas próximas 48h';

  return {
    totalCaldaL,
    tanksNeeded,
    totalMinutes,
    formattedDuration: formatDurationMinutes(totalMinutes),
    availableMinutes,
    fits,
    marginMinutes,
    windowLabel,
    windowStatus,
  };
}

/** Formata número decimal com vírgula (padrão pt-BR). */
export function formatPtNumber(value: number, decimals = 1): string {
  return value.toFixed(decimals).replace('.', ',');
}

/** Formata valor monetário em reais (R$). */
export function formatBrl(value: number): string {
  if (!Number.isFinite(value)) return 'R$ 0,00';
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Converte dose textual (ex.: "2,5 L/ha", "500 mL/ha", "300 g/ha") para L ou kg por hectare. */
export function parseDoseToBaseUnit(doseText: string): { amount: number; unit: StockUnit } | null {
  const cleaned = doseText.trim().toLowerCase().replace(',', '.');
  const match = cleaned.match(/(\d+(?:\.\d+)?)\s*(ml|l|g|kg)\b/);
  if (!match) return null;
  const rawVal = parseFloat(match[1]);
  if (!Number.isFinite(rawVal) || rawVal <= 0) return null;
  const rawUnit = match[2];
  if (rawUnit === 'ml') return { amount: rawVal / 1000, unit: 'L' };
  if (rawUnit === 'l') return { amount: rawVal, unit: 'L' };
  if (rawUnit === 'g') return { amount: rawVal / 1000, unit: 'kg' };
  return { amount: rawVal, unit: 'kg' };
}

/** Formata data/hora curta no padrão pt-BR. */
export function formatDateTimeBr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/** Gera chave de cache arredondada (~1 km) para reaproveitar previsão sem sinal. */
function cacheKeyForCoords(lat: number, lng: number): string {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

/** Lê previsão salva em cache local, se existir. */
function loadWeatherCache(lat: number, lng: number): { hours: HourlyWeather[]; fetchedAt: string } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.weatherCache);
    if (!raw) return null;
    const all = JSON.parse(raw) as Record<string, { hours: HourlyWeather[]; fetchedAt: string }>;
    return all[cacheKeyForCoords(lat, lng)] ?? null;
  } catch {
    return null;
  }
}

/** Salva previsão horária no cache local. */
function saveWeatherCache(lat: number, lng: number, hours: HourlyWeather[]): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.weatherCache);
    const all = raw ? (JSON.parse(raw) as Record<string, { hours: HourlyWeather[]; fetchedAt: string }>) : {};
    all[cacheKeyForCoords(lat, lng)] = {
      hours,
      fetchedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEYS.weatherCache, JSON.stringify(all));
  } catch {
    // Silencia falha de quota do navegador em modo privado
  }
}

/** Constrói rótulos de hora/dia a partir de uma string ISO local (ex.: 2026-12-22T06:00). */
function buildTimeLabels(isoLocal: string, todayDateStr: string): { hourLabel: string; dayLabel: string; shortDate: string } {
  const [datePart, timePart = '00:00'] = isoLocal.split('T');
  const hourStr = timePart.slice(0, 2);
  const [, mm = '01', dd = '01'] = datePart.split('-');
  const shortDate = `${dd}/${mm}`;

  let dayLabel = shortDate;
  if (datePart === todayDateStr) {
    dayLabel = 'Hoje';
  } else {
    const todayMs = new Date(`${todayDateStr}T12:00:00`).getTime();
    const targetMs = new Date(`${datePart}T12:00:00`).getTime();
    const diffDays = Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) dayLabel = 'Amanhã';
    else if (diffDays === 2) dayLabel = 'Depois';
  }

  return { hourLabel: `${hourStr}h`, dayLabel, shortDate };
}

/** Hora cheia atual em Paragominas (America/Belem), no formato da Open-Meteo. */
export function currentHourKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Belem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:00`;
}

/**
 * Busca previsão horária real na API pública Open-Meteo (sem chave obrigatória).
 * Retorna também a origem do dado (`live` ou `cache`). Se não houver internet nem cache salvo, lança erro explícito.
 */
export async function fetchHourlyWeather(
  lat: number,
  lng: number,
): Promise<{ hours: HourlyWeather[]; weekHours: HourlyWeather[]; source: WeatherSource; fetchedAt: string }> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat.toFixed(4))}` +
    `&longitude=${encodeURIComponent(lng.toFixed(4))}` +
    `&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,precipitation_probability,precipitation` +
    `&wind_speed_unit=kmh&timezone=America%2FBelem&forecast_days=7`;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const h = data?.hourly;
    if (!h?.time?.length) throw new Error('Resposta meteorológica incompleta');

    // Descobre a hora atual no fuso America/Belem (Paragominas - PA)
    const nowParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Belem',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(new Date());

    const getPart = (type: string) => nowParts.find((p) => p.type === type)?.value ?? '00';
    const currentDateStr = `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
    const currentHour = getPart('hour') === '24' ? '00' : getPart('hour');
    const currentKey = `${currentDateStr}T${currentHour}:00`;

    let startIndex = h.time.findIndex((t: string) => t >= currentKey);
    if (startIndex < 0) startIndex = 0;

    const weekHours: HourlyWeather[] = [];
    const end = Math.min(h.time.length, startIndex + 168);
    for (let i = startIndex; i < end; i++) {
      const isoTime: string = h.time[i];
      const { hourLabel, dayLabel, shortDate } = buildTimeLabels(isoTime, currentDateStr);
      weekHours.push({
        isoTime,
        hourLabel,
        dayLabel,
        shortDate,
        tempC: Number((h.temperature_2m?.[i] ?? 26).toFixed(1)),
        humidityPct: Math.round(h.relative_humidity_2m?.[i] ?? 65),
        windKmh: Number((h.wind_speed_10m?.[i] ?? 8).toFixed(1)),
        gustKmh: Number((h.wind_gusts_10m?.[i] ?? h.wind_speed_10m?.[i] ?? 10).toFixed(1)),
        windDirDeg: Math.round(h.wind_direction_10m?.[i] ?? 90),
        rainProbPct: Math.round(h.precipitation_probability?.[i] ?? 0),
        rainMm: Number((h.precipitation?.[i] ?? 0).toFixed(1)),
      });
    }

    if (weekHours.length === 0) throw new Error('Nenhuma hora disponível');
    const hours = weekHours.slice(0, 48);
    saveWeatherCache(lat, lng, weekHours);
    return { hours, weekHours, source: 'live', fetchedAt: new Date().toISOString() };
  } catch {
    // Usa somente o último cache real salvo para esta região — nunca inventa previsão falsa
    const cached = loadWeatherCache(lat, lng);
    const nowKey = currentHourKey();
    // Descarta as horas que já passaram: a primeira da lista precisa ser a hora atual
    const upcoming = (cached?.hours ?? [])
      .filter((hour) => hour.isoTime >= nowKey)
      .map((hour) => ({ ...hour, ...buildTimeLabels(hour.isoTime, nowKey.slice(0, 10)) }));
    if (cached && upcoming[0]?.isoTime === nowKey) {
      return {
        hours: upcoming.slice(0, 48),
        weekHours: upcoming,
        source: 'cache',
        fetchedAt: cached.fetchedAt,
      };
    }
    throw new Error(
      'Sem conexão e sem previsão salva para agora. Conecte-se à internet ou registre a aplicação com o clima medido no local.',
    );
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/** Agrega a previsão horária de 7 dias em um resumo diário com melhores horas e alertas. */
export function buildSevenDaySummary(
  weekHours: HourlyWeather[],
  params: SprayParams,
  field: FieldPreset,
  source: WeatherSource,
  dropletClass: DropletClass = 'media',
): DailyForecastSummary[] {
  if (weekHours.length === 0) return [];
  const evaluated = evaluateSprayWindows(weekHours, params, field, source, dropletClass).hours;

  const groups = new Map<string, EvaluatedHour[]>();
  for (const h of evaluated) {
    const dateKey = h.isoTime.slice(0, 10);
    const list = groups.get(dateKey) ?? [];
    list.push(h);
    groups.set(dateKey, list);
  }

  const weekdayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });

  return Array.from(groups.entries())
    .slice(0, 7)
    .map(([date, list]) => {
      const idealHours = list.filter((h) => h.status === 'IDEAL').length;
      const attentionHours = list.filter((h) => h.status === 'ATENCAO').length;
      const totalRainMm = Number(list.reduce((acc, h) => acc + h.rainMm, 0).toFixed(1));
      const maxRainProbPct = Math.max(...list.map((h) => h.rainProbPct));
      const maxWindKmh = Number(Math.max(...list.map((h) => h.windKmh)).toFixed(1));
      const minTempC = Number(Math.min(...list.map((h) => h.tempC)).toFixed(1));
      const maxTempC = Number(Math.max(...list.map((h) => h.tempC)).toFixed(1));
      const maxDeltaT = Number(Math.max(...list.map((h) => h.deltaT)).toFixed(1));

      // Maior bloco contínuo de horas seguras (IDEAL preferencial; senão IDEAL/ATENCAO)
      const findBest = (accepted: WindowStatus[]) => {
        let bestLen = 0;
        let bestStart = -1;
        let curLen = 0;
        let curStart = -1;
        list.forEach((h, i) => {
          if (accepted.includes(h.status)) {
            if (curLen === 0) curStart = i;
            curLen += 1;
            if (curLen > bestLen) {
              bestLen = curLen;
              bestStart = curStart;
            }
          } else {
            curLen = 0;
          }
        });
        if (bestStart < 0 || bestLen === 0) return null;
        const startLabel = list[bestStart].hourLabel;
        const endNum = (parseInt(list[bestStart + bestLen - 1].hourLabel, 10) + 1) % 24;
        return `${startLabel}–${String(endNum).padStart(2, '0')}h (${bestLen}h)`;
      };

      const bestIdeal = findBest(['IDEAL']);
      const bestUsable = bestIdeal ?? findBest(['IDEAL', 'ATENCAO']);

      const status: WindowStatus =
        idealHours >= 3 ? 'IDEAL' : idealHours > 0 || attentionHours >= 2 ? 'ATENCAO' : 'EVITAR';

      const dateObj = new Date(`${date}T12:00:00`);
      const weekdayLabel = weekdayFmt.format(dateObj).replace('.', '');

      return {
        date,
        dayLabel: list[0].dayLabel,
        weekdayLabel: weekdayLabel.charAt(0).toUpperCase() + weekdayLabel.slice(1),
        shortDate: list[0].shortDate,
        idealHours,
        attentionHours,
        totalRainMm,
        maxRainProbPct,
        maxWindKmh,
        minTempC,
        maxTempC,
        maxDeltaT,
        bestWindowText: bestUsable ?? 'Sem janela segura',
        status,
      };
    });
}

/**
 * Classifica cada hora em IDEAL, ATENCAO ou EVITAR cruzando:
 * vento, rajadas, umidade relativa, temperatura e janela de chuva pós-aplicação.
 */
export function evaluateSprayWindows(
  hours: HourlyWeather[],
  params: SprayParams,
  field: FieldPreset,
  source: WeatherSource,
  dropletClass: DropletClass = 'media',
): EvaluationResult {
  const rainWindow = Math.max(0, Math.round(params.rainWindowHours));

  const evaluated: EvaluatedHour[] = hours.map((hour, idx) => {
    const reasons: string[] = [];
    const warnings: string[] = [];

    // 1. Vento (deriva)
    if (hour.windKmh > params.maxWindKmh) {
      reasons.push(`Vento acima do limite (${formatPtNumber(hour.windKmh)} > ${params.maxWindKmh} km/h)`);
    } else if (dropletClass === 'fina' && hour.windKmh > params.maxWindKmh * 0.7) {
      warnings.push(`Gota fina com vento moderado (${formatPtNumber(hour.windKmh)} km/h — risco maior de deriva)`);
    } else if (hour.windKmh >= params.maxWindKmh * 0.8) {
      warnings.push(`Vento próximo do teto (${formatPtNumber(hour.windKmh)} km/h)`);
    }

    // Vento quase parado (< 2 km/h) pode indicar inversão térmica em campo aberto
    if (hour.windKmh < 2) {
      warnings.push('Vento muito fraco (risco de inversão térmica)');
    }

    // Rajadas fortes
    if (hour.gustKmh > params.maxWindKmh + 6) {
      reasons.push(`Rajadas fortes (${formatPtNumber(hour.gustKmh)} km/h)`);
    } else if (hour.gustKmh > params.maxWindKmh + 2) {
      warnings.push(`Rajadas até ${formatPtNumber(hour.gustKmh)} km/h`);
    }

    // 2. Umidade relativa (evaporação da gota)
    if (hour.humidityPct < params.minHumidityPct) {
      reasons.push(`Umidade baixa (${hour.humidityPct}% < ${params.minHumidityPct}%)`);
    } else if (hour.humidityPct <= params.minHumidityPct + 5) {
      warnings.push(`Umidade no limite (${hour.humidityPct}%)`);
    }

    // 3. Temperatura (evaporação e fitotoxicidade)
    if (hour.tempC > params.maxTempC) {
      reasons.push(`Temperatura alta (${formatPtNumber(hour.tempC)}°C > ${params.maxTempC}°C)`);
    } else if (hour.tempC >= params.maxTempC - 2) {
      warnings.push(`Temperatura elevada (${formatPtNumber(hour.tempC)}°C)`);
    }

    // 3b. Delta T (evaporação e absorção foliar)
    const deltaT = calculateDeltaT(hour.tempC, hour.humidityPct);
    if (deltaT > 10) {
      reasons.push(`Delta T alto (${formatPtNumber(deltaT)}°C — risco de evaporação)`);
    } else if (deltaT > 8) {
      warnings.push(`Delta T elevado (${formatPtNumber(deltaT)}°C)`);
    } else if (deltaT < 1) {
      reasons.push(`Delta T muito baixo (${formatPtNumber(deltaT)}°C — secagem lenta)`);
    } else if (deltaT < 2) {
      warnings.push(`Delta T baixo (${formatPtNumber(deltaT)}°C)`);
    }

    // 4. Janela de chuva após aplicação (lavagem foliar)
    const lookaheadEnd = Math.min(hours.length - 1, idx + rainWindow);
    let maxProbPct = 0;
    let totalMm = 0;
    let firstRainInHours: number | null = null;

    for (let j = idx; j <= lookaheadEnd; j++) {
      const future = hours[j];
      if (future.rainProbPct > maxProbPct) maxProbPct = future.rainProbPct;
      totalMm += future.rainMm;
      if (firstRainInHours === null && (future.rainProbPct >= 40 || future.rainMm >= 0.2)) {
        firstRainInHours = j - idx;
      }
    }

    totalMm = Number(totalMm.toFixed(1));
    const hasRainRisk = maxProbPct >= 40 || totalMm >= 0.2;

    if (hasRainRisk) {
      const where =
        firstRainInHours === 0
          ? 'agora'
          : firstRainInHours === 1
            ? 'na próxima 1h'
            : `nas próximas ${firstRainInHours}h`;
      const detail = totalMm >= 0.2 ? `${formatPtNumber(totalMm)} mm` : `${maxProbPct}%`;
      reasons.push(`Chuva prevista ${where} (${detail})`);
    } else if (maxProbPct >= 25) {
      warnings.push(`Chance moderada de chuva (${maxProbPct}% em ${rainWindow}h)`);
    }

    let status: WindowStatus = 'IDEAL';
    if (reasons.length > 0) status = 'EVITAR';
    else if (warnings.length > 0) status = 'ATENCAO';

    return {
      ...hour,
      deltaT,
      status,
      reasons,
      warnings,
      rainRiskInWindow: {
        hasRain: hasRainRisk,
        maxProbPct,
        totalMm,
        firstRainInHours,
      },
    };
  });

  const findNextWindow = (acceptedStatuses: WindowStatus[]): SafeWindowRange | null => {
    let startIdx = -1;
    for (let i = 0; i < evaluated.length; i++) {
      if (acceptedStatuses.includes(evaluated[i].status)) {
        startIdx = i;
        break;
      }
    }
    if (startIdx === -1) return null;

    let endIdx = startIdx;
    while (endIdx + 1 < evaluated.length && acceptedStatuses.includes(evaluated[endIdx + 1].status)) {
      endIdx++;
    }

    const slice = evaluated.slice(startIdx, endIdx + 1);
    const startHour = evaluated[startIdx];
    const endHourNum = (parseInt(evaluated[endIdx].hourLabel, 10) + 1) % 24;
    const endLabel = `${String(endHourNum).padStart(2, '0')}h`;

    return {
      startIso: startHour.isoTime,
      endIso: evaluated[endIdx].isoTime,
      startLabel: startHour.hourLabel,
      endLabel,
      dayLabel: startHour.dayLabel,
      durationHours: slice.length,
      isNow: startIdx === 0,
      avgWindKmh: Number((slice.reduce((acc, h) => acc + h.windKmh, 0) / slice.length).toFixed(1)),
      minHumidityPct: Math.min(...slice.map((h) => h.humidityPct)),
      maxTempC: Math.max(...slice.map((h) => h.tempC)),
      maxDeltaT: Math.max(...slice.map((h) => h.deltaT)),
    };
  };

  const nextIdealWindow = findNextWindow(['IDEAL']);
  const nextUsableWindow = findNextWindow(['IDEAL', 'ATENCAO']);
  const current = evaluated[0];

  let primaryBlocker = 'Sem bloqueios ativos no momento';
  if (current.status === 'EVITAR' && current.reasons.length > 0) {
    primaryBlocker = current.reasons[0];
  } else if (current.status === 'ATENCAO' && current.warnings.length > 0) {
    primaryBlocker = current.warnings[0];
  }

  return {
    evaluatedAt: new Date().toISOString(),
    field,
    params,
    source,
    hours: evaluated,
    current,
    nextIdealWindow,
    nextUsableWindow,
    primaryBlocker,
  };
}

/** Formata resumo curto da próxima janela segura para tela e histórico. */
export function formatWindowSummary(result: EvaluationResult): string {
  const target = result.nextIdealWindow ?? result.nextUsableWindow;
  if (!target) return 'Nenhuma janela segura nas próximas 48h';
  const kind = result.nextIdealWindow ? 'IDEAL' : 'ATENÇÃO';
  const prefix = target.isNow ? 'Agora' : target.dayLabel;
  return `${prefix} · ${target.startLabel} às ${target.endLabel} (${target.durationHours}h ${kind})`;
}

/** Gera texto enxuto pronto para colar no WhatsApp do tratorista ou agrônomo. */
export function buildWhatsAppSummary(result: EvaluationResult, driftAlerts: DriftAlert[] = []): string {
  const statusEmoji =
    result.current.status === 'IDEAL' ? '🟢' : result.current.status === 'ATENCAO' ? '🟡' : '🔴';
  const statusText =
    result.current.status === 'IDEAL'
      ? 'IDEAL — LIBERADO'
      : result.current.status === 'ATENCAO'
        ? 'ATENÇÃO — CAUTELA'
        : 'EVITAR — AGUARDAR';

  const nextWin = formatWindowSummary(result);
  const sourceNote =
    result.source === 'live'
      ? 'Previsão ao vivo'
      : result.source === 'cache'
        ? 'Último cache offline'
        : 'Registro anterior';

  const driftLines =
    driftAlerts.length > 0
      ? [
          `⚠️ *ALERTA DE DERIVA:* vento rumo a ${driftAlerts
            .map((a) => `${a.zone.name} (~${a.distanceM} m)`)
            .join(', ')}`,
        ]
      : [];

  const lines = [
    `*NÚCLEO360 · Pulverização*`,
    `Talhão: ${result.field.name} (${result.field.farm})${result.field.areaHa ? ` · ${formatPtNumber(result.field.areaHa)} ha` : ''}`,
    `Coord.: ${result.field.lat.toFixed(4)}, ${result.field.lng.toFixed(4)}`,
    ``,
    `${statusEmoji} Agora: *${statusText}*`,
    `Vento: ${formatPtNumber(result.current.windKmh)} km/h (${degreesToCardinal(result.current.windDirDeg)}) · Rajada ${formatPtNumber(result.current.gustKmh)} km/h`,
    `Umidade: ${result.current.humidityPct}% · Temp: ${formatPtNumber(result.current.tempC)}°C · ΔT: ${formatPtNumber(result.current.deltaT)}°C`,
    `Chuva (${result.params.rainWindowHours}h): máx ${result.current.rainRiskInWindow.maxProbPct}%`,
    ...driftLines,
    ``,
    result.current.status === 'IDEAL'
      ? `✅ Janela contínua: ${nextWin}`
      : `⛔ Motivo: ${result.primaryBlocker}`,
    result.current.status !== 'IDEAL' ? `⏭ Próxima janela: ${nextWin}` : '',
    `Limites: vento ≤${result.params.maxWindKmh} km/h | UR ≥${result.params.minHumidityPct}% | temp ≤${result.params.maxTempC}°C | chuva ${result.params.rainWindowHours}h`,
    `_${sourceNote} · ${formatDateTimeBr(result.evaluatedAt)}_`,
  ].filter(Boolean);

  return lines.join('\n');
}

/** Gera CSV com BOM UTF-8 compatível com Excel em português para o caderno de campo. */
export function buildApplicationsCsv(records: ApplicationRecord[]): string {
  const esc = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const header = [
    'Data/Hora',
    'Talhao',
    'Fazenda',
    'Latitude',
    'Longitude',
    'Area (ha)',
    'Operacao',
    'Produto',
    'Dose',
    'Operador',
    'Status',
    'Vento (km/h)',
    'Rajada (km/h)',
    'Direcao',
    'Umidade (%)',
    'Temp (C)',
    'Delta T (C)',
    'Chuva (%)',
    'Ponta',
    'Gota',
    'Pressao (bar)',
    'Velocidade (km/h)',
    'Custo/ha (R$)',
    'Custo total (R$)',
    'Fonte',
    'Observacoes',
  ];

  const rows = records.map((r) => [
    formatDateTimeBr(r.recordedAt),
    r.fieldName,
    r.farmName,
    r.lat.toFixed(5),
    r.lng.toFixed(5),
    formatPtNumber(r.areaHa),
    r.operation,
    r.product,
    r.dose,
    r.operator,
    r.status,
    formatPtNumber(r.windKmh),
    readClimateOrigin(r).measured ? '' : formatPtNumber(r.gustKmh),
    readClimateOrigin(r).measured ? '' : degreesToCardinal(r.windDirDeg),
    r.humidityPct,
    formatPtNumber(r.tempC),
    formatPtNumber(r.deltaT),
    readClimateOrigin(r).measured ? '' : r.rainProbPct,
    r.nozzle ?? '',
    r.dropletClass ? DROPLET_CLASS_META[r.dropletClass].label : '',
    r.pressureBar !== undefined ? formatPtNumber(r.pressureBar) : '',
    r.speedKmh !== undefined ? formatPtNumber(r.speedKmh) : '',
    r.costPerHa !== undefined ? formatPtNumber(r.costPerHa, 2) : '',
    r.totalCost !== undefined ? formatPtNumber(r.totalCost, 2) : '',
    readClimateOrigin(r).label,
    readClimateOrigin(r).notes,
  ]);

  return '\uFEFF' + [header, ...rows].map((line) => line.map(esc).join(';')).join('\r\n');
}

const CLIMATE_TAG = /^\[((?:Clima medido|Previsão Open-Meteo)[^\]]*)\]\s*/;

/** Etiqueta gravada no início das observações, para a origem do clima acompanhar o registro. */
export function buildClimateTag(measured: boolean, hourIso: string, fetchedAt: string | null): string {
  if (measured) return `[Clima medido no local e informado pelo operador às ${formatDateTimeBr(new Date().toISOString())}]`;
  const [date, time] = hourIso.split('T');
  const [, month, day] = date.split('-');
  const downloaded = fetchedAt ? `, baixada em ${formatDateTimeBr(fetchedAt)}` : '';
  return `[Previsão Open-Meteo para ${day}/${month} às ${time.slice(0, 2)}h${downloaded}]`;
}

/** Separa a origem do clima das observações escritas pela pessoa. */
export function readClimateOrigin(record: ApplicationRecord): {
  measured: boolean;
  label: string;
  notes: string;
} {
  const match = record.notes.match(CLIMATE_TAG);
  if (match) {
    return {
      measured: match[1].startsWith('Clima medido'),
      label: match[1],
      notes: record.notes.slice(match[0].length),
    };
  }
  return {
    measured: false,
    label: record.source === 'live' ? 'Previsão Open-Meteo' : 'Previsão salva no aparelho, horário não registrado',
    notes: record.notes,
  };
}

/** Remove etiqueta de clima digitada à mão nas observações. */
export function stripClimateTag(notes: string): string {
  let out = notes.trim();
  while (CLIMATE_TAG.test(out)) out = out.replace(CLIMATE_TAG, '').trim();
  return out;
}

/** Calcula distância geodésica aproximada em metros (Haversine). */
export function haversineDistanceM(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

/** Calcula azimute (0–360°) saindo do ponto A para o ponto B. */
export function bearingBetweenDeg(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Menor diferença angular entre dois rumos (0–180°). */
function angularDiffDeg(a: number, b: number): number {
  const diff = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return diff;
}

/** Calcula alcance estimado do cone de deriva considerando velocidade do vento e classe de gota. */
export function computeDriftReachM(windKmh: number, dropletClass: DropletClass = 'media'): number {
  const factor = DROPLET_CLASS_META[dropletClass].driftFactor;
  return Math.max(180, Math.min(1800, Math.round(windKmh * 68 * factor)));
}

/**
 * Detecta se o cone de deriva atual (vento soprando para windDirDeg + 180°)
 * está apontando em direção a alguma área sensível cadastrada.
 */
export function detectDriftAlerts(
  origin: LatLngPoint,
  windKmh: number,
  windDirDeg: number,
  zones: SensitiveZone[],
  dropletClass: DropletClass = 'media',
): DriftAlert[] {
  const downwindDeg = (windDirDeg + 180) % 360;
  const reachM = computeDriftReachM(windKmh, dropletClass);
  const alerts: DriftAlert[] = [];

  for (const zone of zones) {
    const distanceM = haversineDistanceM(origin, { lat: zone.lat, lng: zone.lng });
    const bearingDeg = bearingBetweenDeg(origin, { lat: zone.lat, lng: zone.lng });
    const angleDiff = angularDiffDeg(bearingDeg, downwindDeg);
    const hitLimit = reachM + zone.radiusM;
    if (distanceM <= hitLimit && (angleDiff <= 28 || distanceM <= zone.radiusM + 100)) {
      alerts.push({ zone, distanceM, bearingDeg });
    }
  }

  return alerts.sort((x, y) => x.distanceM - y.distanceM);
}

/** Calcula receita completa por tanque cheio, tanque parcial final e custos estimados. */
export function computeTankRecipe(plan: TankPlan, items: TankMixItem[]): TankRecipeSummary {
  const totalAreaHa = Math.max(0, plan.areaHa);
  const rateLHa = Math.max(1, plan.rateLHa);
  const tankLiters = Math.max(1, plan.tankLiters);
  const totalCaldaL = totalAreaHa * rateLHa;
  const haPerFullTank = tankLiters / rateLHa;
  const fullTanks = Math.floor(totalCaldaL / tankLiters);
  const partialTankLiters = Math.max(0, Math.round(totalCaldaL - fullTanks * tankLiters));
  const partialTankHa = partialTankLiters / rateLHa;

  const sortedItems = [...items].sort(
    (a, b) => MIX_FORMULATION_META[a.formulation].order - MIX_FORMULATION_META[b.formulation].order,
  );

  const toLiters = (amount: number, unit: MixUnit): number => {
    if (unit === 'L/ha') return amount;
    if (unit === 'mL/ha') return amount / 1000;
    return 0;
  };

  const toBaseUnitQty = (amount: number, unit: MixUnit): number => {
    if (unit === 'mL/ha' || unit === 'g/ha') return amount / 1000;
    return amount;
  };

  let prodFullL = 0;
  let prodPartialL = 0;
  let productsTotalCost = 0;
  let productsFullTankCost = 0;

  const orderedLines: TankRecipeLine[] = sortedItems.map((item) => {
    const perFullTank = Number((item.dosePerHa * haPerFullTank).toFixed(2));
    const perPartialTank = Number((item.dosePerHa * partialTankHa).toFixed(2));
    const totalAmount = Number((item.dosePerHa * totalAreaHa).toFixed(2));
    const unitPrice = Math.max(0, Number(item.pricePerUnit ?? 0));
    const perFullTankCost = Number((toBaseUnitQty(perFullTank, item.unit) * unitPrice).toFixed(2));
    const perPartialTankCost = Number((toBaseUnitQty(perPartialTank, item.unit) * unitPrice).toFixed(2));
    const totalCost = Number((toBaseUnitQty(totalAmount, item.unit) * unitPrice).toFixed(2));

    prodFullL += toLiters(perFullTank, item.unit);
    prodPartialL += toLiters(perPartialTank, item.unit);
    productsTotalCost += totalCost;
    productsFullTankCost += perFullTankCost;

    return {
      item,
      perFullTank,
      perPartialTank,
      totalAmount,
      perFullTankCost,
      perPartialTankCost,
      totalCost,
    };
  });

  const opCostPerHa = Math.max(0, Number(plan.opCostPerHa ?? 0));
  const opTotalCost = Number((opCostPerHa * totalAreaHa).toFixed(2));
  const totalCost = Number((productsTotalCost + opTotalCost).toFixed(2));
  const costPerHa = totalAreaHa > 0 ? Number((totalCost / totalAreaHa).toFixed(2)) : 0;
  const costPerFullTank = Number((productsFullTankCost + opCostPerHa * haPerFullTank).toFixed(2));

  return {
    totalAreaHa: Number(totalAreaHa.toFixed(1)),
    totalCaldaL: Math.round(totalCaldaL),
    fullTanks,
    haPerFullTank: Number(haPerFullTank.toFixed(2)),
    partialTankLiters,
    partialTankHa: Number(partialTankHa.toFixed(2)),
    waterPerFullTankL: Math.max(0, Math.round(tankLiters - prodFullL)),
    waterPerPartialTankL: Math.max(0, Math.round(partialTankLiters - prodPartialL)),
    productsTotalCost: Number(productsTotalCost.toFixed(2)),
    opTotalCost,
    totalCost,
    costPerHa,
    costPerFullTank,
    orderedLines,
  };
}

/** Gera texto da receita de tanque pronto para mandar ao tratorista no WhatsApp. */
export function buildTankRecipeWhatsApp(
  recipe: TankRecipeSummary,
  fieldName: string,
  tankLiters: number,
  rateLHa: number,
): string {
  const unitLabel = (u: MixUnit) => u.replace('/ha', '');
  const lines = [
    `*NÚCLEO360 · Receita de Tanque*`,
    `Talhão: ${fieldName} · ${formatPtNumber(recipe.totalAreaHa)} ha`,
    `Calda total: ${recipe.totalCaldaL.toLocaleString('pt-BR')} L (${rateLHa} L/ha · tanque ${tankLiters} L)`,
    `Tanques: ${recipe.fullTanks} cheio${recipe.fullTanks === 1 ? '' : 's'}${recipe.partialTankLiters > 0 ? ` + 1 parcial (${recipe.partialTankLiters} L)` : ''}`,
    ``,
    `*Ordem de mistura (por tanque cheio):*`,
    `1. Água limpa: ~${recipe.waterPerFullTankL.toLocaleString('pt-BR')} L`,
    ...recipe.orderedLines.map(
      (line, idx) =>
        `${idx + 2}. ${line.item.name} (${MIX_FORMULATION_META[line.item.formulation].label}): ${formatPtNumber(line.perFullTank, 2)} ${unitLabel(line.item.unit)}`,
    ),
  ];

  if (recipe.partialTankLiters > 0 && recipe.orderedLines.length > 0) {
    lines.push(``);
    lines.push(`*Tanque final parcial (${recipe.partialTankLiters} L · ${formatPtNumber(recipe.partialTankHa, 2)} ha):*`);
    lines.push(`• Água limpa: ~${recipe.waterPerPartialTankL.toLocaleString('pt-BR')} L`);
    for (const line of recipe.orderedLines) {
      lines.push(`• ${line.item.name}: ${formatPtNumber(line.perPartialTank, 2)} ${unitLabel(line.item.unit)}`);
    }
  }

  if (recipe.totalCost > 0) {
    lines.push(``);
    lines.push(
      `Custo estimado: ${formatBrl(recipe.costPerHa)}/ha · ${formatBrl(recipe.costPerFullTank)}/tanque · Total ${formatBrl(recipe.totalCost)}`,
    );
  }

  return lines.join('\n');
}

/** Gera texto de ordem de serviço pronto para enviar ao tratorista no WhatsApp. */
export function buildWorkOrderWhatsApp(order: WorkOrder): string {
  const statusLabel =
    order.status === 'pendente'
      ? 'PENDENTE'
      : order.status === 'em_andamento'
        ? 'EM ANDAMENTO'
        : 'CONCLUÍDA';
  return [
    `*NÚCLEO360 · Ordem de Serviço*`,
    `Status: *${statusLabel}*`,
    `Talhão: ${order.fieldName} (${formatPtNumber(order.areaHa)} ha)`,
    `Operação: ${order.operation}`,
    `Produto: ${order.product}${order.dose ? ` · Dose: ${order.dose}` : ''}`,
    order.assignee ? `Responsável: ${order.assignee}` : '',
    order.scheduledFor ? `Previsão: ${order.scheduledFor}` : '',
    order.notes ? `Obs.: ${order.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Detecta a próxima mudança relevante na janela (abertura ou fechamento de período IDEAL). */
export function detectWindowChangeAlert(result: EvaluationResult): WindowChangeAlert {
  const hours = result.hours;
  if (hours.length < 2) {
    return { kind: 'none', headline: '', detail: '', hourLabel: '' };
  }

  if (result.current.status === 'IDEAL') {
    const closeIdx = hours.findIndex((h, idx) => idx > 0 && h.status !== 'IDEAL');
    if (closeIdx > 0 && closeIdx <= 12) {
      const closing = hours[closeIdx];
      const reason = closing.reasons[0] ?? closing.warnings[0] ?? 'Mudança no clima';
      return {
        kind: 'closes_ideal',
        headline: `Janela ideal fecha às ${closing.hourLabel} (${closing.dayLabel})`,
        detail: `Previsão em ${closeIdx}h: ${reason}`,
        hourLabel: closing.hourLabel,
      };
    }
    return { kind: 'none', headline: '', detail: '', hourLabel: '' };
  }

  const openIdx = hours.findIndex((h, idx) => idx > 0 && h.status === 'IDEAL');
  if (openIdx > 0 && openIdx <= 24) {
    let endIdx = openIdx;
    while (endIdx + 1 < hours.length && hours[endIdx + 1].status === 'IDEAL') endIdx++;
    const duration = endIdx - openIdx + 1;
    const start = hours[openIdx];
    return {
      kind: 'opens_ideal',
      headline: `Janela ideal abre ${start.dayLabel.toLowerCase()} às ${start.hourLabel}`,
      detail: `Daqui a ${openIdx}h · duração estimada de ${duration}h contínua`,
      hourLabel: start.hourLabel,
    };
  }

  return { kind: 'none', headline: '', detail: '', hourLabel: '' };
}

/** Número comercial para contato dos planos (55 + DDD + número). */
export const COMMERCIAL_WHATSAPP_NUMBER = '5591920008379';

/** Monta link direto para abrir mensagem preenchida no WhatsApp (com destinatário opcional). */
export function buildWhatsAppUrl(text: string, phone?: string): string {
  const digits = phone ? phone.replace(/\D/g, '') : '';
  return digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// --- Persistência local (localStorage) ---

export function loadSavedFields(): FieldPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.fields);
    if (!raw) return DEFAULT_FIELDS;
    const parsed = JSON.parse(raw) as FieldPreset[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_FIELDS;

    // Remove automaticamente o conjunto antigo de 3 exemplos se o produtor nunca os personalizou
    const legacyIds = new Set(['pgm-norte', 'pgm-leste', 'pgm-sul']);
    const isUntouchedLegacy =
      parsed.length === 3 &&
      parsed.every((f) => legacyIds.has(f.id) && !f.isCustom && !f.polygon?.length);
    return isUntouchedLegacy ? DEFAULT_FIELDS : parsed;
  } catch {
    return DEFAULT_FIELDS;
  }
}

export function saveFields(fields: FieldPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.fields, JSON.stringify(fields));
  } catch {
    // noop
  }
}

export function loadSelectedFieldId(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.selectedFieldId) ?? DEFAULT_FIELDS[0].id;
  } catch {
    return DEFAULT_FIELDS[0].id;
  }
}

export function saveSelectedFieldId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.selectedFieldId, id);
  } catch {
    // noop
  }
}

export function loadSavedParams(): SprayParams {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.params);
    if (!raw) return DEFAULT_PARAMS;
    const parsed = JSON.parse(raw) as Partial<SprayParams>;
    return {
      maxWindKmh: Number(parsed.maxWindKmh) || DEFAULT_PARAMS.maxWindKmh,
      minHumidityPct: Number(parsed.minHumidityPct) || DEFAULT_PARAMS.minHumidityPct,
      maxTempC: Number(parsed.maxTempC) || DEFAULT_PARAMS.maxTempC,
      rainWindowHours:
        parsed.rainWindowHours !== undefined ? Number(parsed.rainWindowHours) : DEFAULT_PARAMS.rainWindowHours,
    };
  } catch {
    return DEFAULT_PARAMS;
  }
}

export function saveParams(params: SprayParams): void {
  try {
    localStorage.setItem(STORAGE_KEYS.params, JSON.stringify(params));
  } catch {
    // noop
  }
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(entries.slice(0, 30)));
  } catch {
    // noop
  }
}

export function loadSunBoost(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.sunBoost) === '1';
  } catch {
    return false;
  }
}

export function saveSunBoost(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.sunBoost, enabled ? '1' : '0');
  } catch {
    // noop
  }
}

export function loadTankPlan(): TankPlan {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tankPlan);
    if (!raw) return DEFAULT_TANK_PLAN;
    const parsed = JSON.parse(raw) as Partial<TankPlan>;
    return {
      areaHa: Number(parsed.areaHa) || DEFAULT_TANK_PLAN.areaHa,
      rateLHa: Number(parsed.rateLHa) || DEFAULT_TANK_PLAN.rateLHa,
      tankLiters: Number(parsed.tankLiters) || DEFAULT_TANK_PLAN.tankLiters,
      minutesPerTank: Number(parsed.minutesPerTank) || DEFAULT_TANK_PLAN.minutesPerTank,
      opCostPerHa: parsed.opCostPerHa !== undefined ? Number(parsed.opCostPerHa) || 0 : 0,
    };
  } catch {
    return DEFAULT_TANK_PLAN;
  }
}

export function saveTankPlan(plan: TankPlan): void {
  try {
    localStorage.setItem(STORAGE_KEYS.tankPlan, JSON.stringify(plan));
  } catch {
    // noop
  }
}

export function loadApplications(): ApplicationRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.applications);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ApplicationRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveApplications(records: ApplicationRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.applications, JSON.stringify(records));
  } catch {
    // noop
  }
}

export function loadSensitiveZones(): SensitiveZone[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sensitiveZones);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SensitiveZone[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSensitiveZones(zones: SensitiveZone[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.sensitiveZones, JSON.stringify(zones.slice(0, 500)));
  } catch {
    // noop
  }
}

export function loadSpraySetup(): SpraySetup {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.spraySetup);
    if (!raw) return DEFAULT_SPRAY_SETUP;
    const parsed = JSON.parse(raw) as Partial<SpraySetup>;
    const validDroplet: DropletClass =
      parsed.dropletClass && parsed.dropletClass in DROPLET_CLASS_META
        ? parsed.dropletClass
        : 'media';
    return {
      nozzle: typeof parsed.nozzle === 'string' && parsed.nozzle.trim() ? parsed.nozzle : DEFAULT_SPRAY_SETUP.nozzle,
      dropletClass: validDroplet,
      pressureBar: Number(parsed.pressureBar) || DEFAULT_SPRAY_SETUP.pressureBar,
      speedKmh: Number(parsed.speedKmh) || DEFAULT_SPRAY_SETUP.speedKmh,
    };
  } catch {
    return DEFAULT_SPRAY_SETUP;
  }
}

export function saveSpraySetup(setup: SpraySetup): void {
  try {
    localStorage.setItem(STORAGE_KEYS.spraySetup, JSON.stringify(setup));
  } catch {
    // noop
  }
}

export function loadTankMix(): TankMixItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.tankMix);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TankMixItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTankMix(items: TankMixItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.tankMix, JSON.stringify(items.slice(0, 15)));
  } catch {
    // noop
  }
}

export function loadWorkOrders(): WorkOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.workOrders);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorkOrder[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWorkOrders(orders: WorkOrder[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.workOrders, JSON.stringify(orders.slice(0, 500)));
  } catch {
    // noop
  }
}

export function loadStockItems(): StockItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.stockItems);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StockItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStockItems(items: StockItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.stockItems, JSON.stringify(items.slice(0, 500)));
  } catch {
    // noop
  }
}


