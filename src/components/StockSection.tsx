import { useState } from 'react';
import {
  AlertTriangle,
  Minus,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import type { MixFormulation, StockItem, StockUnit } from '../lib/spraying';
import { formatBrl, formatPtNumber } from '../lib/spraying';

interface StockSectionProps {
  items: StockItem[];
  canManage: boolean;
  canDelete: boolean;
  onSaveItem: (item: StockItem) => void;
  onAdjustQuantity: (id: string, delta: number) => void;
  onDeleteItem: (id: string) => void;
}

export function StockSection({
  items,
  canManage,
  canDelete,
  onSaveItem,
  onAdjustQuantity,
  onDeleteItem,
}: StockSectionProps) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('20');
  const [unit, setUnit] = useState<StockUnit>('L');
  const [minAlert, setMinAlert] = useState('10');
  const [pricePerUnit, setPricePerUnit] = useState('45');
  const [formulation, setFormulation] = useState<MixFormulation>('SC');

  const lowStockItems = items.filter((i) => i.quantity <= i.minAlert);
  const totalValue = items.reduce((acc, i) => acc + i.quantity * i.pricePerUnit, 0);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    const qty = Math.max(0, parseFloat(quantity.replace(',', '.')) || 0);
    const min = Math.max(0, parseFloat(minAlert.replace(',', '.')) || 0);
    const price = Math.max(0, parseFloat(pricePerUnit.replace(',', '.')) || 0);

    onSaveItem({
      id: `stk-${Date.now()}`,
      name: cleanName.slice(0, 80),
      quantity: Number(qty.toFixed(2)),
      unit,
      minAlert: Number(min.toFixed(2)),
      pricePerUnit: Number(price.toFixed(2)),
      formulation,
    });
    setName('');
  };

  return (
    <div className="divide-y divide-white/10">
      {/* KPIs e alerta de estoque baixo */}
      <div className="p-4 sm:p-5 space-y-4 bg-black/20">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-xs text-zinc-400">Produtos cadastrados</div>
            <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
              {items.length}
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-xs text-zinc-400">Alertas de reposição</div>
            <div
              className={`font-mono text-2xl font-bold tabular-nums mt-0.5 ${
                lowStockItems.length > 0 ? 'text-[#FBBF24]' : 'text-[#4ADE80]'
              }`}
            >
              {lowStockItems.length}
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
            <div className="text-xs text-zinc-400">Valor em estoque</div>
            <div className="font-mono text-2xl font-bold text-[#4ADE80] tabular-nums mt-0.5">
              {formatBrl(totalValue)}
            </div>
          </div>
        </div>

        {lowStockItems.length > 0 && (
          <div
            role="alert"
            className="rounded-xl bg-[#2B1F0A] border border-[#F59E0B]/50 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-[#FDE68A]"
          >
            <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong className="text-white">Estoque baixo:</strong>{' '}
              {lowStockItems
                .map((i) => `${i.name} (${formatPtNumber(i.quantity, 1)} ${i.unit})`)
                .join(', ')}
              . Programe reposição antes da próxima janela.
            </div>
          </div>
        )}

        {canManage && (
          <form
            onSubmit={handleAdd}
            className="rounded-xl border border-white/15 bg-black/40 p-4 space-y-3"
          >
            <div className="text-xs font-semibold text-zinc-200">Cadastrar defensivo / adjuvante</div>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
              <input
                type="text"
                required
                placeholder="Nome (ex.: Glifosato 480)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="sm:col-span-2 min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
              />
              <input
                type="text"
                inputMode="decimal"
                aria-label="Quantidade atual"
                placeholder="Qtd"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-2.5 text-center font-mono text-sm text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
              />
              <select
                aria-label="Unidade"
                value={unit}
                onChange={(e) => setUnit(e.target.value as StockUnit)}
                className="min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-2 text-xs text-white focus:border-[#4ADE80] focus:outline-none"
              >
                <option value="L" className="bg-[#0A100C]">Litros (L)</option>
                <option value="kg" className="bg-[#0A100C]">Quilos (kg)</option>
              </select>
              <input
                type="text"
                inputMode="decimal"
                aria-label="Estoque mínimo para alerta"
                placeholder="Mín."
                value={minAlert}
                onChange={(e) => setMinAlert(e.target.value)}
                className="min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-2.5 text-center font-mono text-sm text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
              />
              <input
                type="text"
                inputMode="decimal"
                aria-label="Preço por litro ou quilo"
                placeholder="R$/unid."
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                className="min-h-[42px] rounded-xl bg-black/60 border border-white/15 px-2.5 text-center font-mono text-sm text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <label htmlFor="stk-form">Formulação:</label>
                <select
                  id="stk-form"
                  value={formulation}
                  onChange={(e) => setFormulation(e.target.value as MixFormulation)}
                  className="min-h-[36px] rounded-lg bg-black/60 border border-white/15 px-2 text-xs text-white focus:border-[#4ADE80] focus:outline-none"
                >
                  <option value="WP" className="bg-[#0A100C]">WG/WP</option>
                  <option value="SC" className="bg-[#0A100C]">SC</option>
                  <option value="EC" className="bg-[#0A100C]">EC</option>
                  <option value="SL" className="bg-[#0A100C]">SL</option>
                  <option value="ADJ" className="bg-[#0A100C]">Adjuvante</option>
                </select>
                <span className="hidden sm:inline">· Baixa automática ao registrar aplicação no Caderno</span>
              </div>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Adicionar</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Lista de itens */}
      {items.length === 0 ? (
        <div className="p-10 text-center space-y-3">
          <Package className="w-8 h-8 text-zinc-500 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-white">Estoque vazio</h3>
            <p className="text-sm text-zinc-300 max-w-md mx-auto">
              Cadastre seus defensivos com preço por L/kg e alerta de mínimo. Ao registrar uma aplicação no Caderno, o consumo é descontado automaticamente.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-white/10">
          {items.map((item) => {
            const isLow = item.quantity <= item.minAlert;
            const total = item.quantity * item.pricePerUnit;
            return (
              <li
                key={item.id}
                className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">{item.name}</span>
                    {isLow && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/50 bg-[#2B1F0A] px-2 py-0.5 text-[11px] font-bold text-[#FBBF24]">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        Baixo
                      </span>
                    )}
                    {item.formulation && (
                      <span className="text-xs text-zinc-400">· {item.formulation}</span>
                    )}
                  </div>
                  <p className="font-mono text-xs text-zinc-300 tabular-nums">
                    Saldo:{' '}
                    <strong className={isLow ? 'text-[#FBBF24]' : 'text-[#4ADE80]'}>
                      {formatPtNumber(item.quantity, 1)} {item.unit}
                    </strong>{' '}
                    · Mín.: {formatPtNumber(item.minAlert, 1)} {item.unit} · {formatBrl(item.pricePerUnit)}/{item.unit}
                    {total > 0 ? ` · Total ${formatBrl(total)}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Descontar 5 ${item.unit} de ${item.name}`}
                    onClick={() => onAdjustQuantity(item.id, -5)}
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-white/15 hover:border-white/40 text-zinc-200 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      aria-label={`Repor 5 ${item.unit} de ${item.name}`}
                      onClick={() => onAdjustQuantity(item.id, 5)}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-[#22C55E]/40 bg-[#0F2417] text-[#4ADE80] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      aria-label={`Excluir ${item.name}`}
                      onClick={() => onDeleteItem(item.id)}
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
