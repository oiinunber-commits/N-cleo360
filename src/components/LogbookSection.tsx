import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Filter,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ApplicationRecord, WindowStatus } from '../lib/spraying';
import {
  DROPLET_CLASS_META,
  degreesToCardinal,
  readClimateOrigin,
  formatBrl,
  formatDateTimeBr,
  formatPtNumber,
} from '../lib/spraying';

interface LogbookSectionProps {
  records: ApplicationRecord[];
  rateLHa: number;
  canDelete: boolean;
  onNewRecord: () => void;
  onExportCsv: (filtered: ApplicationRecord[]) => void;
  onOpenReceipt: (record: ApplicationRecord) => void;
  onDeleteRecord: (id: string) => void;
  hasResult: boolean;
}

const STATUS_STYLE: Record<WindowStatus, { text: string; label: string }> = {
  IDEAL: { text: 'text-[#4ADE80]', label: 'IDEAL' },
  ATENCAO: { text: 'text-[#FBBF24]', label: 'ATENÇÃO' },
  EVITAR: { text: 'text-[#F87171]', label: 'EVITAR' },
};

function StatusIcon({ status, className }: { status: WindowStatus; className?: string }) {
  if (status === 'IDEAL') return <CheckCircle2 className={className} aria-hidden="true" />;
  if (status === 'ATENCAO') return <AlertTriangle className={className} aria-hidden="true" />;
  return <XCircle className={className} aria-hidden="true" />;
}

export function LogbookSection({
  records,
  rateLHa,
  canDelete,
  onNewRecord,
  onExportCsv,
  onOpenReceipt,
  onDeleteRecord,
  hasResult,
}: LogbookSectionProps) {
  const [search, setSearch] = useState('');
  const [fieldFilter, setFieldFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | WindowStatus>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const fieldNames = useMemo(
    () => Array.from(new Set(records.map((r) => r.fieldName))).sort((a, b) => a.localeCompare(b)),
    [records],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (fieldFilter !== 'ALL' && rec.fieldName !== fieldFilter) return false;
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      const day = rec.recordedAt.slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      if (q) {
        const hay = `${rec.product} ${rec.operator} ${rec.fieldName} ${rec.operation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, search, fieldFilter, statusFilter, dateFrom, dateTo]);

  const stats = useMemo(() => {
    const totalHa = filtered.reduce((acc, r) => acc + (r.areaHa || 0), 0);
    const totalCaldaL = Math.round(totalHa * Math.max(1, rateLHa));
    const idealCount = filtered.filter((r) => r.status === 'IDEAL').length;
    const idealPct = filtered.length > 0 ? Math.round((idealCount / filtered.length) * 100) : 0;
    const totalCost = filtered.reduce((acc, r) => acc + (r.totalCost || 0), 0);
    const costedHa = filtered.reduce((acc, r) => acc + (r.totalCost && r.totalCost > 0 ? r.areaHa || 0 : 0), 0);
    const avgCostPerHa = costedHa > 0 ? totalCost / costedHa : 0;

    const byField: Record<string, { ha: number; count: number; cost: number }> = {};
    for (const r of filtered) {
      if (!byField[r.fieldName]) byField[r.fieldName] = { ha: 0, count: 0, cost: 0 };
      byField[r.fieldName].ha += r.areaHa || 0;
      byField[r.fieldName].count += 1;
      byField[r.fieldName].cost += r.totalCost || 0;
    }
    const ranking = Object.entries(byField)
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.ha - a.ha)
      .slice(0, 5);

    return { totalHa, totalCaldaL, idealPct, totalCost, avgCostPerHa, ranking };
  }, [filtered, rateLHa]);

  const maxHa = Math.max(1, ...stats.ranking.map((r) => r.ha));
  const hasFilters = Boolean(search || fieldFilter !== 'ALL' || statusFilter !== 'ALL' || dateFrom || dateTo);

  if (records.length === 0) {
    return (
      <div className="p-10 text-center space-y-3">
        <ClipboardCheck className="w-8 h-8 text-zinc-500 mx-auto" aria-hidden="true" />
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-white">Caderno de campo vazio</h3>
          <p className="text-sm text-zinc-300 max-w-md mx-auto">
            Registre o produto, a dose, a ponta e o operador após cada aplicação para guardar as condições exatas e exportar em CSV ou PDF.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewRecord}
          disabled={!hasResult}
          className="min-h-[44px] px-4 rounded-xl bg-[#22C55E] text-[#051208] text-sm font-bold cursor-pointer disabled:opacity-50"
        >
          Registrar primeira aplicação
        </button>
      </div>
    );
  }

  return (
    <div className="divide-y divide-white/10">
      {/* Resumo da safra */}
      <div className="p-4 sm:p-5 space-y-4 bg-black/20">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-xs text-zinc-400">Aplicações</div>
            <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
              {filtered.length}
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-xs text-zinc-400">Área acumulada</div>
            <div className="font-mono text-2xl font-bold text-[#4ADE80] tabular-nums mt-0.5">
              {formatPtNumber(stats.totalHa, 1)}
              <span className="text-xs font-normal text-zinc-300 ml-1">ha</span>
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-xs text-zinc-400">Calda estimada</div>
            <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
              {stats.totalCaldaL.toLocaleString('pt-BR')}
              <span className="text-xs font-normal text-zinc-300 ml-1">L</span>
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-xs text-zinc-400">Em janela ideal</div>
            <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
              {stats.idealPct}%
            </div>
          </div>
        </div>

        {stats.totalCost > 0 && (
          <div className="rounded-xl bg-[#0F2417] border border-[#22C55E]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-mono tabular-nums">
            <span className="text-zinc-200 font-sans font-medium">
              Custo acumulado da safra (selecionado)
            </span>
            <span className="text-[#4ADE80] font-bold">
              {formatBrl(stats.totalCost)} · média {formatBrl(stats.avgCostPerHa)}/ha
            </span>
          </div>
        )}

        {stats.ranking.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
              Área aplicada por talhão
            </div>
            <div className="space-y-1.5">
              {stats.ranking.map((item) => (
                <div key={item.name} className="flex items-center gap-3 text-xs">
                  <span className="w-36 truncate text-zinc-200 shrink-0">{item.name}</span>
                  <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#22C55E] rounded-full"
                      style={{ width: `${Math.max(4, Math.round((item.ha / maxHa) * 100))}%` }}
                    />
                  </div>
                  <span className="font-mono text-zinc-300 tabular-nums shrink-0 text-right">
                    {formatPtNumber(item.ha, 1)} ha · {item.count}x
                    {item.cost > 0 ? ` · ${formatBrl(item.cost)}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filtros do caderno */}
      <div className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
            <Filter className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
            <span>Filtrar registros</span>
          </div>
          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFieldFilter('ALL');
                  setStatusFilter('ALL');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
            <button
              type="button"
              onClick={() => onExportCsv(filtered)}
              disabled={filtered.length === 0}
              className="min-h-[38px] px-3 rounded-lg border border-white/20 hover:border-[#4ADE80] disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar ({filtered.length})</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              placeholder="Buscar produto, operador ou talhão..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-[42px] rounded-xl bg-black/50 border border-white/15 pl-9 pr-3 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
            />
          </div>
          <select
            aria-label="Filtrar por talhão"
            value={fieldFilter}
            onChange={(e) => setFieldFilter(e.target.value)}
            className="min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-2.5 text-xs sm:text-sm text-white focus:border-[#4ADE80] focus:outline-none"
          >
            <option value="ALL" className="bg-[#0A100C]">Todos os talhões</option>
            {fieldNames.map((name) => (
              <option key={name} value={name} className="bg-[#0A100C]">
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar por status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | WindowStatus)}
            className="min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-2.5 text-xs sm:text-sm text-white focus:border-[#4ADE80] focus:outline-none"
          >
            <option value="ALL" className="bg-[#0A100C]">Todos os status</option>
            <option value="IDEAL" className="bg-[#0A100C]">IDEAL</option>
            <option value="ATENCAO" className="bg-[#0A100C]">ATENÇÃO</option>
            <option value="EVITAR" className="bg-[#0A100C]">EVITAR</option>
          </select>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="date"
              aria-label="Data inicial"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-2 text-xs text-white focus:border-[#4ADE80] focus:outline-none"
            />
            <input
              type="date"
              aria-label="Data final"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-2 text-xs text-white focus:border-[#4ADE80] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Lista filtrada */}
      {filtered.length === 0 ? (
        <div className="p-8 text-center text-sm text-zinc-400">
          Nenhum registro encontrado com esses filtros.
        </div>
      ) : (
        <ul className="divide-y divide-white/10">
          {filtered.map((rec) => {
            const style = STATUS_STYLE[rec.status];
            return (
              <li
                key={rec.id}
                className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4 hover:bg-white/[0.03] transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusIcon status={rec.status} className={`w-4 h-4 shrink-0 ${style.text}`} />
                    <span className="text-sm font-bold text-white">{rec.product}</span>
                    <span aria-hidden="true" className="text-zinc-500">·</span>
                    <span className="text-xs font-medium text-[#4ADE80]">{rec.operation}</span>
                    <span aria-hidden="true" className="text-zinc-500">·</span>
                    <span className="font-mono text-xs text-zinc-400 tabular-nums">
                      {formatDateTimeBr(rec.recordedAt)}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-200">
                    {rec.fieldName} ({formatPtNumber(rec.areaHa)} ha) · Dose: {rec.dose} · Operador: {rec.operator}
                    {rec.totalCost && rec.totalCost > 0 ? (
                      <span className="font-mono text-[#4ADE80] tabular-nums">
                        {' '}· {formatBrl(rec.totalCost)}
                        {rec.costPerHa ? ` (${formatBrl(rec.costPerHa)}/ha)` : ''}
                      </span>
                    ) : null}
                  </p>
                  <p className="font-mono text-xs text-zinc-400 tabular-nums">
                    Vento {formatPtNumber(rec.windKmh)} km/h{readClimateOrigin(rec).measured ? '' : ` (${degreesToCardinal(rec.windDirDeg)})`} · UR {rec.humidityPct}% · {formatPtNumber(rec.tempC)}°C · ΔT {formatPtNumber(rec.deltaT)}°C{readClimateOrigin(rec).measured ? '' : ` · Chuva ${rec.rainProbPct}%`}
                    {rec.dropletClass ? ` · Gota ${DROPLET_CLASS_META[rec.dropletClass].label}` : ''}
                  </p>
                  <p className="text-xs text-zinc-400">{readClimateOrigin(rec).label}</p>
                  {readClimateOrigin(rec).notes && (
                    <p className="text-xs text-zinc-300 italic">{readClimateOrigin(rec).notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(rec)}
                    className="min-h-[42px] px-3 rounded-xl border border-white/20 hover:border-[#4ADE80] text-zinc-100 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                    <span>PDF</span>
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      aria-label="Excluir registro de aplicação"
                      onClick={() => onDeleteRecord(rec.id)}
                      className="min-h-[42px] min-w-[42px] rounded-xl border border-white/15 hover:border-red-400/50 text-zinc-300 hover:text-red-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
