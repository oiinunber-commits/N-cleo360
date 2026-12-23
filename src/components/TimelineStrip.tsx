import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Droplets,
  Gauge,
  Thermometer,
  Wind,
  XCircle,
} from 'lucide-react';
import type { EvaluatedHour, SprayParams, WindowStatus } from '../lib/spraying';
import { degreesToCardinal, describeDeltaT, formatPtNumber } from '../lib/spraying';

interface TimelineStripProps {
  hours: EvaluatedHour[];
  params: SprayParams;
  sunBoost: boolean;
}

const STATUS_META: Record<
  WindowStatus,
  {
    label: string;
    shortLabel: string;
    tileClass: string;
    selectedClass: string;
    barClass: string;
    textClass: string;
  }
> = {
  IDEAL: {
    label: 'IDEAL',
    shortLabel: 'Ideal',
    tileClass: 'bg-[#122619] border-[#22C55E]/40 hover:border-[#4ADE80]',
    selectedClass: 'bg-[#193B24] border-[#4ADE80] ring-2 ring-[#4ADE80]/50',
    barClass: 'bg-[#22C55E]',
    textClass: 'text-[#4ADE80]',
  },
  ATENCAO: {
    label: 'ATENÇÃO',
    shortLabel: 'Atenção',
    tileClass: 'bg-[#29200D] border-[#F59E0B]/40 hover:border-[#FBBF24]',
    selectedClass: 'bg-[#3A2C10] border-[#FBBF24] ring-2 ring-[#FBBF24]/50',
    barClass: 'bg-[#F59E0B]',
    textClass: 'text-[#FBBF24]',
  },
  EVITAR: {
    label: 'EVITAR',
    shortLabel: 'Evitar',
    tileClass: 'bg-[#2A1314] border-[#EF4444]/40 hover:border-[#F87171]',
    selectedClass: 'bg-[#3B1719] border-[#F87171] ring-2 ring-[#F87171]/50',
    barClass: 'bg-[#EF4444]',
    textClass: 'text-[#F87171]',
  },
};

function StatusIcon({ status, className }: { status: WindowStatus; className?: string }) {
  if (status === 'IDEAL') return <CheckCircle2 className={className} aria-hidden="true" />;
  if (status === 'ATENCAO') return <AlertTriangle className={className} aria-hidden="true" />;
  return <XCircle className={className} aria-hidden="true" />;
}

export function TimelineStrip({ hours, params, sunBoost }: TimelineStripProps) {
  const [range, setRange] = useState<24 | 48>(24);
  const [selectedIdx, setSelectedIdx] = useState(0);

  const visibleHours = hours.slice(0, range);
  const safeIdx = Math.min(selectedIdx, Math.max(0, visibleHours.length - 1));
  const activeHour = visibleHours[safeIdx];

  const maxWindScale = Math.max(params.maxWindKmh + 8, ...visibleHours.map((h) => h.windKmh), 16);

  const cardSurface = sunBoost
    ? 'bg-[#080C0A] border-white/25'
    : 'bg-[#111914] border-white/10';

  const idealCount = visibleHours.filter((h) => h.status === 'IDEAL').length;
  const cautionCount = visibleHours.filter((h) => h.status === 'ATENCAO').length;
  const avoidCount = visibleHours.filter((h) => h.status === 'EVITAR').length;

  return (
    <section className={`rounded-2xl border p-4 sm:p-5 space-y-5 ${cardSurface}`}>
      {/* Cabeçalho com resumo numérico sem pílulas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-white tracking-tight font-[var(--font-display)]">
            Previsão hora a hora
          </h2>
          <p className="text-xs sm:text-sm text-zinc-300 tabular-nums">
            <span className="text-[#4ADE80] font-semibold">{idealCount}h ideal</span>
            <span aria-hidden="true" className="mx-2 text-zinc-500">·</span>
            <span className="text-[#FBBF24] font-semibold">{cautionCount}h atenção</span>
            <span aria-hidden="true" className="mx-2 text-zinc-500">·</span>
            <span className="text-[#F87171] font-semibold">{avoidCount}h evitar</span>
          </p>
        </div>

        {/* Alternador 24h / 48h */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/40 border border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setRange(24)}
            className={`min-h-[38px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              range === 24 ? 'bg-[#22C55E] text-[#051208]' : 'text-zinc-200 hover:text-white'
            }`}
          >
            24 horas
          </button>
          <button
            type="button"
            onClick={() => setRange(48)}
            className={`min-h-[38px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              range === 48 ? 'bg-[#22C55E] text-[#051208]' : 'text-zinc-200 hover:text-white'
            }`}
          >
            48 horas
          </button>
        </div>
      </div>

      {/* Faixa horizontal rolável otimizada para polegar */}
      <div className="timeline-scroll flex gap-2 overflow-x-auto pb-2 snap-x">
        {visibleHours.map((hour, idx) => {
          const meta = STATUS_META[hour.status];
          const isSelected = idx === safeIdx;
          const windHeightPct = Math.max(14, Math.min(100, Math.round((hour.windKmh / maxWindScale) * 100)));
          const showDay = idx === 0 || hour.hourLabel === '00h';

          return (
            <button
              key={hour.isoTime}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-pressed={isSelected}
              className={`snap-start shrink-0 w-[82px] sm:w-[88px] min-h-[136px] rounded-xl border p-2.5 flex flex-col items-center justify-between text-center transition-colors cursor-pointer ${
                isSelected ? meta.selectedClass : meta.tileClass
              }`}
            >
              <div className="w-full">
                <div className="text-[11px] font-medium text-zinc-300 leading-none min-h-[13px]">
                  {showDay ? hour.dayLabel : idx === 0 ? 'Agora' : ''}
                </div>
                <div className="font-mono text-sm font-semibold text-white mt-0.5 tabular-nums">
                  {idx === 0 ? 'Agora' : hour.hourLabel}
                </div>
              </div>

              {/* Barra vertical proporcional à velocidade do vento */}
              <div className="w-full flex flex-col items-center gap-1.5 my-1">
                <div className="h-9 w-2.5 rounded-sm bg-black/40 flex items-end overflow-hidden">
                  <div
                    className={`w-full rounded-sm ${meta.barClass}`}
                    style={{ height: `${windHeightPct}%` }}
                  />
                </div>
                <div className="font-mono text-xs font-semibold text-white tabular-nums">
                  {formatPtNumber(hour.windKmh, 0)} <span className="text-[10px] font-normal text-zinc-300">km/h</span>
                </div>
              </div>

              <div className={`flex items-center gap-1 text-[11px] font-bold tracking-wide ${meta.textClass}`}>
                <StatusIcon status={hour.status} className="w-3.5 h-3.5 shrink-0" />
                <span>{meta.shortLabel}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Detalhe da hora selecionada */}
      {activeHour && (
        <div className="border-t border-white/10 pt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <StatusIcon
                status={activeHour.status}
                className={`w-5 h-5 shrink-0 ${STATUS_META[activeHour.status].textClass}`}
              />
              <div>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-mono text-base font-semibold text-white tabular-nums">
                    {activeHour.dayLabel}, {activeHour.hourLabel}
                  </span>
                  <span className={`text-sm font-bold ${STATUS_META[activeHour.status].textClass}`}>
                    {STATUS_META[activeHour.status].label}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-300">
                  {activeHour.reasons.length > 0
                    ? activeHour.reasons.join(' · ')
                    : activeHour.warnings.length > 0
                      ? activeHour.warnings.join(' · ')
                      : 'Condições equilibradas dentro dos limites definidos.'}
                </p>
              </div>
            </div>
          </div>

          {/* 5 leituras rápidas com números tabulares incluindo Delta T */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="rounded-xl bg-black/30 border border-white/10 p-3">
              <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                <Wind className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
                <span>Vento / Rajada</span>
              </div>
              <div className="font-mono text-base font-semibold text-white mt-1 tabular-nums">
                {formatPtNumber(activeHour.windKmh)} <span className="text-xs text-zinc-400">km/h</span>
              </div>
              <div className="font-mono text-xs text-zinc-400 tabular-nums">
                Raj. {formatPtNumber(activeHour.gustKmh)} · {degreesToCardinal(activeHour.windDirDeg)}
              </div>
            </div>

            <div className="rounded-xl bg-black/30 border border-white/10 p-3">
              <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                <Droplets className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
                <span>Umidade</span>
              </div>
              <div className="font-mono text-base font-semibold text-white mt-1 tabular-nums">
                {activeHour.humidityPct}%
              </div>
              <div className="font-mono text-xs text-zinc-400 tabular-nums">
                Mínimo {params.minHumidityPct}%
              </div>
            </div>

            <div className="rounded-xl bg-black/30 border border-white/10 p-3">
              <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                <Thermometer className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
                <span>Temperatura</span>
              </div>
              <div className="font-mono text-base font-semibold text-white mt-1 tabular-nums">
                {formatPtNumber(activeHour.tempC)}°C
              </div>
              <div className="font-mono text-xs text-zinc-400 tabular-nums">
                Máximo {params.maxTempC}°C
              </div>
            </div>

            <div className="rounded-xl bg-black/30 border border-white/10 p-3">
              <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                <Gauge className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
                <span>Delta T (ΔT)</span>
              </div>
              <div className="font-mono text-base font-semibold text-white mt-1 tabular-nums">
                {formatPtNumber(activeHour.deltaT)}°C
              </div>
              <div
                className={`text-xs font-medium ${
                  describeDeltaT(activeHour.deltaT).tone === 'ok'
                    ? 'text-[#4ADE80]'
                    : describeDeltaT(activeHour.deltaT).tone === 'warn'
                      ? 'text-[#FBBF24]'
                      : 'text-[#F87171]'
                }`}
              >
                {describeDeltaT(activeHour.deltaT).label}
              </div>
            </div>

            <div className="rounded-xl bg-black/30 border border-white/10 p-3 col-span-2 sm:col-span-1">
              <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                <CloudRain className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
                <span>Chuva ({params.rainWindowHours}h)</span>
              </div>
              <div className="font-mono text-base font-semibold text-white mt-1 tabular-nums">
                {activeHour.rainRiskInWindow.maxProbPct}%
              </div>
              <div className="font-mono text-xs text-zinc-400 tabular-nums">
                Vol. {formatPtNumber(activeHour.rainRiskInWindow.totalMm)} mm
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
