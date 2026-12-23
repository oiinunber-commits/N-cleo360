import { Printer, X } from 'lucide-react';
import type { ApplicationRecord } from '../lib/spraying';
import { DROPLET_CLASS_META, degreesToCardinal, formatBrl, formatDateTimeBr, formatPtNumber, readClimateOrigin } from '../lib/spraying';

interface PrintReceiptModalProps {
  record: ApplicationRecord;
  onClose: () => void;
}

export function PrintReceiptModal({ record, onClose }: PrintReceiptModalProps) {
  const climate = readClimateOrigin(record);

  const statusLabel =
    record.status === 'IDEAL'
      ? 'IDEAL — Condição favorável'
      : record.status === 'ATENCAO'
        ? 'ATENÇÃO — Cautela recomendada'
        : 'EVITAR — Risco elevado';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
    >
      <div className="w-full max-w-2xl bg-white text-zinc-900 rounded-2xl shadow-2xl overflow-hidden print-sheet">
        {/* Cabeçalho do comprovante (visível na tela e no PDF) */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b-2 border-zinc-900 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                Comprovante de Aplicação Agrícola
              </p>
              <h2 id="receipt-title" className="text-2xl font-bold tracking-tight text-zinc-900 mt-1">
                Núcleo360
              </h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                Emitido em {formatDateTimeBr(record.recordedAt)} · Protocolo {record.id.slice(-8).toUpperCase()}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs font-semibold uppercase text-zinc-500">Status na aplicação</div>
              <div
                className={`text-sm font-bold mt-0.5 ${
                  record.status === 'IDEAL'
                    ? 'text-emerald-700'
                    : record.status === 'ATENCAO'
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {statusLabel}
              </div>
            </div>
          </div>

          {/* Dados do talhão e operação */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg border border-zinc-200 p-3.5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Local / Talhão</div>
              <div className="font-bold text-zinc-900">{record.fieldName}</div>
              <div className="text-zinc-700">{record.farmName}</div>
              <div className="font-mono text-xs text-zinc-600 tabular-nums">
                {record.lat.toFixed(5)}, {record.lng.toFixed(5)} · Área: {formatPtNumber(record.areaHa)} ha
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 p-3.5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Aplicação</div>
              <div className="font-bold text-zinc-900">{record.product}</div>
              <div className="text-zinc-700">
                {record.operation} · Dose: {record.dose}
              </div>
              <div className="text-zinc-700">Operador: {record.operator}</div>
              {(record.nozzle || record.dropletClass) && (
                <div className="text-xs text-zinc-600 pt-0.5">
                  Ponta: {record.nozzle ?? 'Padrão'}
                  {record.dropletClass ? ` · Gota ${DROPLET_CLASS_META[record.dropletClass].label}` : ''}
                  {record.pressureBar !== undefined ? ` · ${formatPtNumber(record.pressureBar)} bar` : ''}
                  {record.speedKmh !== undefined ? ` · ${formatPtNumber(record.speedKmh)} km/h` : ''}
                </div>
              )}
              {record.totalCost && record.totalCost > 0 ? (
                <div className="text-xs font-semibold text-emerald-700 pt-0.5 font-mono tabular-nums">
                  Custo estimado: {formatBrl(record.totalCost)}
                  {record.costPerHa ? ` (${formatBrl(record.costPerHa)}/ha)` : ''}
                </div>
              ) : null}
            </div>
          </div>

          {/* Condições meteorológicas registradas */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Condições climáticas · {climate.label}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
              <div className="rounded-lg border border-zinc-200 p-2.5">
                <div className="text-[11px] text-zinc-500">Vento</div>
                <div className="font-mono text-sm font-bold text-zinc-900 tabular-nums">
                  {formatPtNumber(record.windKmh)} km/h
                </div>
                <div className="text-[11px] text-zinc-600">
                  {climate.measured
                    ? 'medido no local'
                    : `${degreesToCardinal(record.windDirDeg)} · raj. ${formatPtNumber(record.gustKmh)}`}
                </div>
              </div>
              <div className="rounded-lg border border-zinc-200 p-2.5">
                <div className="text-[11px] text-zinc-500">Umidade</div>
                <div className="font-mono text-sm font-bold text-zinc-900 tabular-nums">
                  {record.humidityPct}%
                </div>
              </div>
              <div className="rounded-lg border border-zinc-200 p-2.5">
                <div className="text-[11px] text-zinc-500">Temperatura</div>
                <div className="font-mono text-sm font-bold text-zinc-900 tabular-nums">
                  {formatPtNumber(record.tempC)}°C
                </div>
              </div>
              <div className="rounded-lg border border-zinc-200 p-2.5">
                <div className="text-[11px] text-zinc-500">Delta T (ΔT)</div>
                <div className="font-mono text-sm font-bold text-zinc-900 tabular-nums">
                  {formatPtNumber(record.deltaT)}°C
                </div>
              </div>
              <div className="rounded-lg border border-zinc-200 p-2.5 col-span-2 sm:col-span-1">
                <div className="text-[11px] text-zinc-500">Chuva prev.</div>
                <div className="font-mono text-sm font-bold text-zinc-900 tabular-nums">
                  {climate.measured ? '—' : `${record.rainProbPct}%`}
                </div>
              </div>
            </div>
          </div>

          {/* Observações */}
          <div className="rounded-lg border border-zinc-200 p-3.5 text-sm">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1">
              Observações de campo
            </div>
            <p className="text-zinc-800 whitespace-pre-wrap">
              {climate.notes || 'Sem observações adicionais registradas.'}
            </p>
          </div>

          {/* Assinaturas */}
          <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs text-zinc-600">
            <div className="border-t border-zinc-400 pt-2">
              Assinatura do Operador ({record.operator})
            </div>
            <div className="border-t border-zinc-400 pt-2">
              Responsável Técnico / Agrônomo
            </div>
          </div>

          <p className="text-[11px] text-zinc-500 text-center pt-1">
            Registro de apoio à decisão baseado nos dados informados e na origem do clima indicada acima. Previsão não é medição no talhão. Siga sempre a bula e verifique as condições no local.
          </p>
        </div>

        {/* Barra de ações (oculta na impressão) */}
        <div className="no-print flex flex-wrap items-center justify-end gap-3 px-6 py-4 bg-zinc-100 border-t border-zinc-200">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-zinc-300 bg-white text-zinc-800 text-sm font-semibold hover:bg-zinc-50 flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Fechar</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Imprimir / Salvar PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
