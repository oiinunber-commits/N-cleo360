import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CloudRain,
  Droplets,
  Gauge,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  Wind,
  XCircle,
} from 'lucide-react';
import type {
  DriftAlert,
  DropletClass,
  EvaluationResult,
  FieldPreset,
  SensitiveZone,
  SprayParams,
  WindowStatus,
} from '../lib/spraying';
import {
  degreesToCardinal,
  detectDriftAlerts,
  evaluateSprayWindows,
  fetchHourlyWeather,
  formatPtNumber,
  formatWindowSummary,
} from '../lib/spraying';

interface MultiFieldBoardProps {
  fields: FieldPreset[];
  selectedFieldId: string;
  params: SprayParams;
  dropletClass?: DropletClass;
  sensitiveZones: SensitiveZone[];
  sunBoost: boolean;
  onSelectFieldAndOpen: (fieldId: string) => void;
}

interface FieldBoardItem {
  field: FieldPreset;
  result: EvaluationResult;
  driftAlerts: DriftAlert[];
}

const STATUS_RANK: Record<WindowStatus, number> = {
  IDEAL: 0,
  ATENCAO: 1,
  EVITAR: 2,
};

const STATUS_META: Record<
  WindowStatus,
  { label: string; card: string; cardSun: string; accent: string }
> = {
  IDEAL: {
    label: 'IDEAL',
    card: 'bg-[#0F2417] border-[#22C55E]/45',
    cardSun: 'bg-[#071A0E] border-[#4ADE80]',
    accent: 'text-[#4ADE80]',
  },
  ATENCAO: {
    label: 'ATENÇÃO',
    card: 'bg-[#261D0B] border-[#F59E0B]/45',
    cardSun: 'bg-[#1D1505] border-[#FBBF24]',
    accent: 'text-[#FBBF24]',
  },
  EVITAR: {
    label: 'EVITAR',
    card: 'bg-[#271113] border-[#EF4444]/45',
    cardSun: 'bg-[#1D080A] border-[#F87171]',
    accent: 'text-[#F87171]',
  },
};

function StatusIcon({ status, className }: { status: WindowStatus; className?: string }) {
  if (status === 'IDEAL') return <CheckCircle2 className={className} aria-hidden="true" />;
  if (status === 'ATENCAO') return <AlertTriangle className={className} aria-hidden="true" />;
  return <XCircle className={className} aria-hidden="true" />;
}

export function MultiFieldBoard({
  fields,
  selectedFieldId,
  params,
  dropletClass = 'media',
  sensitiveZones,
  sunBoost,
  onSelectFieldAndOpen,
}: MultiFieldBoardProps) {
  const [items, setItems] = useState<FieldBoardItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const evaluateAll = useCallback(async () => {
    if (fields.length === 0) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const settled = await Promise.allSettled(
        fields.map(async (field) => {
          const { hours, source } = await fetchHourlyWeather(field.lat, field.lng);
          const result = evaluateSprayWindows(hours, params, field, source, dropletClass);
          const driftAlerts = detectDriftAlerts(
            { lat: field.lat, lng: field.lng },
            result.current.windKmh,
            result.current.windDirDeg,
            sensitiveZones,
            dropletClass,
          );
          return { field, result, driftAlerts };
        }),
      );

      const evaluated = settled
        .filter((res): res is PromiseFulfilledResult<FieldBoardItem> => res.status === 'fulfilled')
        .map((res) => res.value);

      evaluated.sort((a, b) => {
        const byStatus = STATUS_RANK[a.result.current.status] - STATUS_RANK[b.result.current.status];
        if (byStatus !== 0) return byStatus;
        if (a.driftAlerts.length !== b.driftAlerts.length) {
          return a.driftAlerts.length - b.driftAlerts.length;
        }
        return a.result.current.windKmh - b.result.current.windKmh;
      });

      setItems(evaluated);
      setLastUpdated(
        new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date()),
      );
    } finally {
      setLoading(false);
    }
  }, [fields, params, dropletClass, sensitiveZones]);

  useEffect(() => {
    void evaluateAll();
  }, [evaluateAll]);

  const idealCount = items.filter((i) => i.result.current.status === 'IDEAL').length;
  const surfaceClass = sunBoost ? 'bg-[#080C0A] border-white/25' : 'bg-[#111914] border-white/10';

  return (
    <section className="space-y-4">
      <div className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${surfaceClass}`}>
        <div className="space-y-1">
          <h2 className="font-[var(--font-display)] text-lg sm:text-xl font-bold text-white">
            Talhões lado a lado
          </h2>
          <p className="text-xs sm:text-sm text-zinc-300">
            {items.length > 0 ? (
              <>
                <span className="font-mono tabular-nums text-[#4ADE80] font-semibold">
                  {idealCount} de {items.length}
                </span>{' '}
                em condição ideal agora · ordenado do melhor para começar
                {lastUpdated ? ` · atualizado às ${lastUpdated}` : ''}
              </>
            ) : (
              'Comparando condições atuais para todos os talhões cadastrados.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void evaluateAll()}
          disabled={loading}
          className="min-h-[44px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] disabled:opacity-60 text-[#051208] text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{loading ? 'Atualizando...' : 'Atualizar todos'}</span>
        </button>
      </div>

      {loading && items.length === 0 ? (
        <div className={`rounded-2xl border p-10 text-center space-y-3 ${surfaceClass}`}>
          <Loader2 className="w-7 h-7 text-[#4ADE80] animate-spin mx-auto" aria-hidden="true" />
          <p className="text-sm text-zinc-300">Consultando previsão para {fields.length} talhões...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map(({ field, result, driftAlerts }, idx) => {
            const meta = STATUS_META[result.current.status];
            const isSelected = field.id === selectedFieldId;
            return (
              <article
                key={field.id}
                className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                  sunBoost ? meta.cardSun : meta.card
                } ${isSelected ? 'ring-1 ring-[#4ADE80]/70' : ''}`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className={`flex items-center gap-1.5 text-xs font-bold ${meta.accent}`}>
                        <StatusIcon status={result.current.status} className="w-4 h-4 shrink-0" />
                        <span>{meta.label}</span>
                        {idx === 0 && result.current.status === 'IDEAL' && (
                          <>
                            <span aria-hidden="true" className="text-white/40">·</span>
                            <span className="text-white">Melhor opção</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-[var(--font-display)] text-base sm:text-lg font-bold text-white truncate mt-1">
                        {field.name}
                      </h3>
                      <p className="text-xs text-zinc-300 truncate">
                        {field.farm}
                        {field.areaHa ? ` · ${formatPtNumber(field.areaHa)} ha` : ''}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-zinc-100 leading-snug">
                    {result.current.status === 'IDEAL'
                      ? formatWindowSummary(result)
                      : result.primaryBlocker}
                  </p>

                  {driftAlerts.length > 0 && (
                    <div className="rounded-xl bg-[#2F1606] border border-[#F97316]/50 px-3 py-2 flex items-start gap-2 text-xs text-[#FED7AA]">
                      <ShieldAlert className="w-4 h-4 text-[#FB923C] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Alerta de deriva: vento rumo a{' '}
                        <strong className="text-white">{driftAlerts[0].zone.name}</strong> (~
                        {driftAlerts[0].distanceM} m)
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums text-zinc-200 pt-1">
                    <div className="flex items-center gap-1.5 bg-black/30 border border-white/10 rounded-lg px-2.5 py-2">
                      <Wind className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" aria-hidden="true" />
                      <span>
                        {formatPtNumber(result.current.windKmh)} km/h{' '}
                        {degreesToCardinal(result.current.windDirDeg)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-black/30 border border-white/10 rounded-lg px-2.5 py-2">
                      <Droplets className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" aria-hidden="true" />
                      <span>UR {result.current.humidityPct}%</span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-black/30 border border-white/10 rounded-lg px-2.5 py-2">
                      <Thermometer className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" aria-hidden="true" />
                      <span>{formatPtNumber(result.current.tempC)}°C</span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-black/30 border border-white/10 rounded-lg px-2.5 py-2">
                      <Gauge className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" aria-hidden="true" />
                      <span>ΔT {formatPtNumber(result.current.deltaT)}°C</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <span className="flex items-center gap-1 text-[11px] font-mono text-zinc-300 tabular-nums">
                    <CloudRain className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                    Chuva {result.current.rainRiskInWindow.maxProbPct}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectFieldAndOpen(field.id)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-black/45 hover:bg-[#22C55E] border border-white/20 hover:border-[#22C55E] text-white hover:text-[#051208] text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Abrir no painel</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
