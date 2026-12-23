import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { FieldPreset, StockItem, WorkOrder, WorkOrderStatus } from '../lib/spraying';
import {
  OPERATION_PRESETS,
  buildWhatsAppUrl,
  buildWorkOrderWhatsApp,
  formatDateTimeBr,
  formatPtNumber,
} from '../lib/spraying';

interface WorkOrdersSectionProps {
  orders: WorkOrder[];
  fields: FieldPreset[];
  activeField: FieldPreset;
  stockItems: StockItem[];
  defaultAreaHa: number;
  canManage: boolean;
  canDelete: boolean;
  onCreateOrder: (order: Omit<WorkOrder, 'id' | 'status'>) => void;
  onAdvanceStatus: (orderId: string, nextStatus: WorkOrderStatus) => void;
  onDeleteOrder: (orderId: string) => void;
}

const STATUS_META: Record<
  WorkOrderStatus,
  { label: string; text: string; bg: string }
> = {
  pendente: {
    label: 'Pendente',
    text: 'text-[#FBBF24]',
    bg: 'bg-[#251D0A] border-[#F59E0B]/40',
  },
  em_andamento: {
    label: 'Em andamento',
    text: 'text-[#38BDF8]',
    bg: 'bg-[#0C1F2B] border-[#38BDF8]/40',
  },
  concluida: {
    label: 'Concluída',
    text: 'text-[#4ADE80]',
    bg: 'bg-[#0F2417] border-[#22C55E]/40',
  },
};

export function WorkOrdersSection({
  orders,
  fields,
  activeField,
  stockItems,
  defaultAreaHa,
  canManage,
  canDelete,
  onCreateOrder,
  onAdvanceStatus,
  onDeleteOrder,
}: WorkOrdersSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [fieldName, setFieldName] = useState(activeField.name);
  const [operation, setOperation] = useState(OPERATION_PRESETS[0].label);
  const [product, setProduct] = useState('');
  const [dose, setDose] = useState('');
  const [areaHa, setAreaHa] = useState(String(activeField.areaHa ?? defaultAreaHa));
  const [assignee, setAssignee] = useState('');
  const [scheduledFor, setScheduledFor] = useState('Amanhã · 06h');
  const [notes, setNotes] = useState('');
  const [filter, setFilter] = useState<'ALL' | WorkOrderStatus>('ALL');

  const pendingCount = orders.filter((o) => o.status === 'pendente').length;
  const activeCount = orders.filter((o) => o.status === 'em_andamento').length;
  const doneCount = orders.filter((o) => o.status === 'concluida').length;

  const visible = filter === 'ALL' ? orders : orders.filter((o) => o.status === filter);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanProduct = product.trim();
    if (!cleanProduct) return;
    const parsedArea = parseFloat(areaHa.replace(',', '.'));
    onCreateOrder({
      fieldName: fieldName || activeField.name,
      operation: operation || 'Pulverização',
      product: cleanProduct,
      dose: dose.trim(),
      areaHa: Number.isFinite(parsedArea) && parsedArea >= 0 ? parsedArea : 0,
      assignee: assignee.trim(),
      scheduledFor: scheduledFor.trim(),
      notes: notes.trim(),
    });
    setProduct('');
    setDose('');
    setNotes('');
    setShowForm(false);
  };

  return (
    <div className="divide-y divide-white/10">
      {/* Resumo e criação */}
      <div className="p-4 sm:p-5 space-y-4 bg-black/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-mono tabular-nums">
            <span className="text-[#FBBF24] font-semibold">
              {pendingCount} pendente{pendingCount === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span className="text-[#38BDF8] font-semibold">
              {activeCount} em andamento
            </span>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span className="text-[#4ADE80] font-semibold">
              {doneCount} concluída{doneCount === 1 ? '' : 's'}
            </span>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => {
                setFieldName(activeField.name);
                setAreaHa(String(activeField.areaHa ?? defaultAreaHa));
                setShowForm((v) => !v);
              }}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{showForm ? 'Cancelar' : 'Nova ordem'}</span>
            </button>
          )}
        </div>

        {/* Filtro rápido */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {([
            { id: 'ALL', label: `Todas (${orders.length})` },
            { id: 'pendente', label: `Pendentes (${pendingCount})` },
            { id: 'em_andamento', label: `Em andamento (${activeCount})` },
            { id: 'concluida', label: `Concluídas (${doneCount})` },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[34px] px-3 rounded-lg border font-semibold transition-colors cursor-pointer ${
                filter === item.id
                  ? 'bg-[#173320] border-[#4ADE80] text-white'
                  : 'bg-black/35 border-white/10 text-zinc-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-white/15 bg-black/40 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="wo-field" className="block text-[11px] text-zinc-400 mb-1">
                  Talhão
                </label>
                <select
                  id="wo-field"
                  value={fieldName}
                  onChange={(e) => {
                    const next = e.target.value;
                    setFieldName(next);
                    const found = fields.find((f) => f.name === next);
                    if (found?.areaHa) setAreaHa(String(found.areaHa));
                  }}
                  className="w-full min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-2.5 text-sm text-white focus:border-[#4ADE80] focus:outline-none"
                >
                  {fields.map((f) => (
                    <option key={f.id} value={f.name} className="bg-[#0A100C]">
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wo-op" className="block text-[11px] text-zinc-400 mb-1">
                  Operação
                </label>
                <select
                  id="wo-op"
                  value={operation}
                  onChange={(e) => setOperation(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-2.5 text-sm text-white focus:border-[#4ADE80] focus:outline-none"
                >
                  {OPERATION_PRESETS.map((p) => (
                    <option key={p.id} value={p.label} className="bg-[#0A100C]">
                      {p.label}
                    </option>
                  ))}
                  <option value="Personalizado" className="bg-[#0A100C]">
                    Personalizado
                  </option>
                </select>
              </div>
              <div>
                <label htmlFor="wo-area" className="block text-[11px] text-zinc-400 mb-1">
                  Área (ha)
                </label>
                <input
                  id="wo-area"
                  type="text"
                  inputMode="decimal"
                  value={areaHa}
                  onChange={(e) => setAreaHa(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-3 font-mono text-sm text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="wo-product" className="block text-[11px] text-zinc-400 mb-1">
                  Produto / receita *
                </label>
                <input
                  id="wo-product"
                  list="stock-product-options"
                  required
                  placeholder="Ex.: Glifosato 480 + Óleo"
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                />
                {stockItems.length > 0 && (
                  <datalist id="stock-product-options">
                    {stockItems.map((s) => (
                      <option key={s.id} value={s.name} />
                    ))}
                  </datalist>
                )}
              </div>
              <div>
                <label htmlFor="wo-dose" className="block text-[11px] text-zinc-400 mb-1">
                  Dose
                </label>
                <input
                  id="wo-dose"
                  placeholder="Ex.: 2,5 L/ha"
                  value={dose}
                  onChange={(e) => setDose(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="wo-assignee" className="block text-[11px] text-zinc-400 mb-1">
                  Tratorista / responsável
                </label>
                <input
                  id="wo-assignee"
                  placeholder="Ex.: Carlos"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="wo-schedule" className="block text-[11px] text-zinc-400 mb-1">
                  Previsão de início
                </label>
                <input
                  id="wo-schedule"
                  placeholder="Ex.: Amanhã · 06h"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                />
              </div>
            </div>

            <input
              type="text"
              placeholder="Instruções (ex.: ponta AIXR, evitar borda do apiário)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[42px] px-4 rounded-xl border border-white/15 text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-xs font-bold cursor-pointer"
              >
                Criar ordem de serviço
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Lista de ordens */}
      {visible.length === 0 ? (
        <div className="p-10 text-center space-y-3">
          <ClipboardList className="w-8 h-8 text-zinc-500 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-white">Nenhuma ordem de serviço</h3>
            <p className="text-sm text-zinc-300 max-w-md mx-auto">
              Emita ordens por talhão para o tratorista acompanhar o status em tempo real e receber tudo direto no WhatsApp.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-white/10">
          {visible.map((order) => {
            const st = STATUS_META[order.status];
            return (
              <li
                key={order.id}
                className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4 hover:bg-white/[0.03] transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${st.bg} ${st.text}`}>
                      {order.status === 'pendente' && <Clock className="w-3 h-3" aria-hidden="true" />}
                      {order.status === 'em_andamento' && <Play className="w-3 h-3" aria-hidden="true" />}
                      {order.status === 'concluida' && <CheckCircle2 className="w-3 h-3" aria-hidden="true" />}
                      {st.label}
                    </span>
                    <span className="text-sm font-bold text-white">{order.fieldName}</span>
                    <span aria-hidden="true" className="text-zinc-500">·</span>
                    <span className="text-xs font-medium text-[#4ADE80]">{order.operation}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-200">
                    {order.product}
                    {order.dose ? ` · Dose: ${order.dose}` : ''}
                    {order.areaHa > 0 ? ` · ${formatPtNumber(order.areaHa)} ha` : ''}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {order.assignee ? `Responsável: ${order.assignee}` : 'Sem responsável definido'}
                    {order.scheduledFor ? ` · ${order.scheduledFor}` : ''}
                    {order.completedAt ? ` · Concluída em ${formatDateTimeBr(order.completedAt)}` : ''}
                  </p>
                  {order.notes && <p className="text-xs text-zinc-300 italic">{order.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {order.status === 'pendente' && (
                    <button
                      type="button"
                      onClick={() => onAdvanceStatus(order.id, 'em_andamento')}
                      className="min-h-[40px] px-3 rounded-xl bg-[#0C2636] border border-[#38BDF8]/50 text-[#7DD3FC] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Iniciar</span>
                    </button>
                  )}
                  {order.status === 'em_andamento' && (
                    <button
                      type="button"
                      onClick={() => onAdvanceStatus(order.id, 'concluida')}
                      className="min-h-[40px] px-3 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Concluir</span>
                    </button>
                  )}
                  {order.status === 'concluida' && canDelete && (
                    <button
                      type="button"
                      onClick={() => onAdvanceStatus(order.id, 'pendente')}
                      className="min-h-[40px] px-3 rounded-xl border border-white/15 text-zinc-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reabrir</span>
                    </button>
                  )}
                  <a
                    href={buildWhatsAppUrl(buildWorkOrderWhatsApp(order))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3 rounded-xl border border-white/20 hover:border-[#4ADE80] text-zinc-100 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                  {canDelete && (
                    <button
                      type="button"
                      aria-label="Excluir ordem de serviço"
                      onClick={() => onDeleteOrder(order.id)}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-white/15 hover:border-red-400/50 text-zinc-300 hover:text-red-300 flex items-center justify-center cursor-pointer"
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
