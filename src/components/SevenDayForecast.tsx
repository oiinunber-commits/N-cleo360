import { AlertTriangle, CalendarDays, CheckCircle2, CloudRain, Wind, XCircle } from 'lucide-react';
import type { DailyForecastSummary, WindowStatus } from '../lib/spraying';
import { formatPtNumber } from '../lib/spraying';

interface SevenDayForecastProps {
  days: DailyForecastSummary[];
  sunBoost: boolean;
}

const DAY_STYLE: Record<WindowStatus, { border: string; text: string; label: string }> = {
  IDEAL: { border: 'border-[#22C55E]/40 bg-[#0D2115]', text: 'text-[#4ADE80]', label: 'Bom' },
  ATENCAO: { border: 'border-[#F59E0B]/40 bg-[#21190B]', text: 'text-[#FBBF24]', label: 'Cautela' },
  EVITAR: { border: 'border-[#EF4444]/35 bg-[#201012]', text: 'text-[#F87171]', label: 'Restrito' },
};

function StatusIcon({ status, className }: { status: WindowStatus; className?: string }) {
  if (status === 'IDEAL') return <CheckCircle2 className={className} aria-hidden="true" />;
  if (status === 'ATENCAO') return <AlertTriangle className={className} aria-hidden="true" />;
  return <XCircle className={className} aria-hidden="true" />;
}

export function SevenDayForecast({ days, sunBoost }: SevenDayForecastProps) {
  if (days.length === 0) return null;

  const surfaceClass = sunBoost ? 'bg-[#080C0A] border-white/25' : 'bg-[#111914] border-white/10';

  return (
    <section className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 ${surfaceClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-white font-[var(--font-display)]">
            Visão de 7 dias
          </h2>
        </div>
        <span className="text-xs text-zinc-400">
          Planejamento semanal de calda, abastecimento e equipe
        </span>
      </div>

      <div className="overflow-x-auto pb-1 -mx-1 px-1">
        <div className="grid grid-flow-col auto-cols-[minmax(150px,1fr)] gap-2.5">
          {days.map((day) => {
            const st = DAY_STYLE[day.status];
            return (
              <div
                key={day.date}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${st.border}`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-white truncate">
                      {day.dayLabel === 'Hoje' || day.dayLabel === 'Amanhã'
                        ? day.dayLabel
                        : day.weekdayLabel}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                      {day.shortDate}
                    </span>
                  </div>
                  <div className={`flex items-center gap-1 text-[11px] font-semibold ${st.text}`}>
                    <StatusIcon status={day.status} className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {st.label} · {day.idealHours}h ideal
                    </span>
                  </div>
                </div>

                <div className="rounded-lg bg-black/35 border border-white/10 px-2 py-1.5 text-[11px] font-mono text-zinc-100 tabular-nums">
                  {day.bestWindowText}
                </div>

                <div className="space-y-1 text-[11px] font-mono text-zinc-300 tabular-nums">
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1">
                      <CloudRain className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                      {formatPtNumber(day.totalRainMm)} mm
                    </span>
                    <span className="text-zinc-400">{day.maxRainProbPct}%</span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1">
                      <Wind className="w-3 h-3 text-[#4ADE80]" aria-hidden="true" />
                      {formatPtNumber(day.maxWindKmh)} km/h
                    </span>
                    <span className="text-zinc-400">
                      {Math.round(day.minTempC)}–{Math.round(day.maxTempC)}°
                    </span>
                  </div>
                  <div className="text-zinc-400">ΔT máx. {formatPtNumber(day.maxDeltaT)}°C</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
