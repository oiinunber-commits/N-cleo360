import { useMemo, useState } from 'react';
import { ExternalLink, FlaskConical, Plus, Trash2 } from 'lucide-react';
import type { MixFormulation, MixUnit, StockItem, TankMixItem, TankPlan } from '../lib/spraying';
import {
  MIX_FORMULATION_META,
  buildTankRecipeWhatsApp,
  buildWhatsAppUrl,
  computeTankRecipe,
  formatBrl,
  formatPtNumber,
} from '../lib/spraying';

interface TankRecipeCardProps {
  fieldName: string;
  tankPlan: TankPlan;
  items: TankMixItem[];
  stockItems?: StockItem[];
  onChangeItems: (next: TankMixItem[]) => void;
  onChangeOpCost?: (opCostPerHa: number) => void;
  sunBoost: boolean;
}

export function TankRecipeCard({
  fieldName,
  tankPlan,
  items,
  stockItems = [],
  onChangeItems,
  onChangeOpCost,
  sunBoost,
}: TankRecipeCardProps) {
  const [name, setName] = useState('');
  const [dose, setDose] = useState('1.5');
  const [unit, setUnit] = useState<MixUnit>('L/ha');
  const [formulation, setFormulation] = useState<MixFormulation>('SC');
  const [price, setPrice] = useState('');

  const recipe = useMemo(() => computeTankRecipe(tankPlan, items), [tankPlan, items]);
  const waText = useMemo(
    () => buildTankRecipeWhatsApp(recipe, fieldName, tankPlan.tankLiters, tankPlan.rateLHa),
    [recipe, fieldName, tankPlan.tankLiters, tankPlan.rateLHa],
  );

  const surfaceClass = sunBoost ? 'bg-[#080C0A] border-white/25' : 'bg-[#111914] border-white/10';

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const parsedDose = parseFloat(dose.replace(',', '.'));
    if (!cleanName || Number.isNaN(parsedDose) || parsedDose <= 0) return;

    const parsedPrice = price.trim() ? parseFloat(price.replace(',', '.')) : undefined;
    const item: TankMixItem = {
      id: `mix-${Date.now()}`,
      name: cleanName.slice(0, 60),
      dosePerHa: Number(parsedDose.toFixed(3)),
      unit,
      formulation,
      pricePerUnit:
        parsedPrice !== undefined && Number.isFinite(parsedPrice) && parsedPrice >= 0
          ? Number(parsedPrice.toFixed(2))
          : undefined,
    };
    onChangeItems([...items, item].slice(0, 15));
    setName('');
    setPrice('');
  };

  return (
    <section className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${surfaceClass}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-4 h-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-white font-[var(--font-display)]">
            Receita por tanque
          </h2>
        </div>
        {items.length > 0 && (
          <a
            href={buildWhatsAppUrl(waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#4ADE80] hover:text-[#86EFAC] flex items-center gap-1 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        )}
      </div>

      {/* Resumo de tanques cheios + tanque final parcial */}
      <div className="rounded-xl bg-black/35 border border-white/10 p-3 text-xs space-y-1">
        <div className="font-mono text-white font-bold tabular-nums">
          {recipe.fullTanks} tanque{recipe.fullTanks === 1 ? '' : 's'} cheio{recipe.fullTanks === 1 ? '' : 's'} ({formatPtNumber(recipe.haPerFullTank, 1)} ha cada)
          {recipe.partialTankLiters > 0 && (
            <span className="text-[#FBBF24]">
              {' '}
              + 1 parcial ({recipe.partialTankLiters} L · {formatPtNumber(recipe.partialTankHa, 1)} ha)
            </span>
          )}
        </div>
        <div className="text-zinc-300">
          Água por tanque cheio: ~{recipe.waterPerFullTankL.toLocaleString('pt-BR')} L
          {recipe.partialTankLiters > 0 && ` · Parcial: ~${recipe.waterPerPartialTankL.toLocaleString('pt-BR')} L`}
        </div>
        {recipe.totalCost > 0 && (
          <div className="pt-1 border-t border-white/10 font-mono text-[#86EFAC] tabular-nums">
            {formatBrl(recipe.costPerHa)}/ha · {formatBrl(recipe.costPerFullTank)}/tanque · Total {formatBrl(recipe.totalCost)}
          </div>
        )}
      </div>

      {/* Custo operacional / máquina opcional */}
      {onChangeOpCost && (
        <div className="flex items-center justify-between gap-3 text-xs">
          <label htmlFor="op-cost-ha" className="text-zinc-300">
            Custo máquina / hora (R$/ha)
          </label>
          <input
            id="op-cost-ha"
            type="number"
            min={0}
            step={5}
            value={tankPlan.opCostPerHa ?? 0}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              onChangeOpCost(Number.isFinite(v) && v >= 0 ? v : 0);
            }}
            className="w-24 min-h-[36px] rounded-lg bg-black/50 border border-white/15 px-2 text-center font-mono text-xs text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
          />
        </div>
      )}

      {/* Adicionar produto à mistura */}
      <form onSubmit={handleAdd} className="space-y-2.5">
        <input
          type="text"
          list={stockItems.length > 0 ? 'recipe-stock-list' : undefined}
          placeholder="Produto (ex.: Glifosato, Óleo mineral)"
          value={name}
          onChange={(e) => {
            const val = e.target.value;
            setName(val);
            const match = stockItems.find(
              (s) => s.name.trim().toLowerCase() === val.trim().toLowerCase(),
            );
            if (match) {
              if (match.pricePerUnit > 0) setPrice(String(match.pricePerUnit));
              if (match.formulation) setFormulation(match.formulation);
              setUnit(match.unit === 'kg' ? 'kg/ha' : 'L/ha');
            }
          }}
          className="w-full min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
        />
        {stockItems.length > 0 && (
          <datalist id="recipe-stock-list">
            {stockItems.map((s) => (
              <option key={s.id} value={s.name} />
            ))}
          </datalist>
        )}
        <div className="grid grid-cols-4 gap-2">
          <input
            type="text"
            inputMode="decimal"
            aria-label="Dose por hectare"
            placeholder="Dose"
            value={dose}
            onChange={(e) => setDose(e.target.value)}
            className="min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-2 text-center font-mono text-sm text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
          />
          <select
            aria-label="Unidade da dose"
            value={unit}
            onChange={(e) => setUnit(e.target.value as MixUnit)}
            className="min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-1.5 text-xs text-white focus:border-[#4ADE80] focus:outline-none"
          >
            <option value="L/ha" className="bg-[#0A100C]">L/ha</option>
            <option value="mL/ha" className="bg-[#0A100C]">mL/ha</option>
            <option value="kg/ha" className="bg-[#0A100C]">kg/ha</option>
            <option value="g/ha" className="bg-[#0A100C]">g/ha</option>
          </select>
          <select
            aria-label="Formulação para ordem de mistura"
            value={formulation}
            onChange={(e) => setFormulation(e.target.value as MixFormulation)}
            className="min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-1.5 text-xs text-white focus:border-[#4ADE80] focus:outline-none"
          >
            <option value="WP" className="bg-[#0A100C]">WG/WP</option>
            <option value="SC" className="bg-[#0A100C]">SC</option>
            <option value="EC" className="bg-[#0A100C]">EC</option>
            <option value="SL" className="bg-[#0A100C]">SL</option>
            <option value="ADJ" className="bg-[#0A100C]">Adjuv.</option>
          </select>
          <input
            type="text"
            inputMode="decimal"
            aria-label="Preço por litro ou quilo"
            placeholder="R$/un."
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-2 text-center font-mono text-xs text-white tabular-nums placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="w-full min-h-[42px] rounded-xl bg-black/45 hover:bg-[#173320] border border-[#4ADE80]/40 text-[#86EFAC] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Adicionar produto à mistura</span>
        </button>
      </form>

      {/* Lista ordenada pela sequência correta de mistura */}
      {recipe.orderedLines.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
            Ordem de mistura recomendada
          </div>
          <ul className="divide-y divide-white/10 rounded-xl border border-white/10 bg-black/30">
            {recipe.orderedLines.map((line, idx) => {
              const unitShort = line.item.unit.replace('/ha', '');
              const meta = MIX_FORMULATION_META[line.item.formulation];
              return (
                <li key={line.item.id} className="p-3 flex items-start justify-between gap-2 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-white">
                      {idx + 1}. {line.item.name}{' '}
                      <span className="font-normal text-zinc-400">· {meta.label}</span>
                    </div>
                    <div className="font-mono text-[#86EFAC] tabular-nums">
                      Cheio: {formatPtNumber(line.perFullTank, 2)} {unitShort}
                      {recipe.partialTankLiters > 0 && (
                        <span className="text-[#FBBF24]">
                          {' '}· Parcial: {formatPtNumber(line.perPartialTank, 2)} {unitShort}
                        </span>
                      )}
                      <span className="text-zinc-400">
                        {' '}· Total: {formatPtNumber(line.totalAmount, 2)} {unitShort}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {meta.tip}
                      {line.totalCost > 0 && (
                        <span className="font-mono text-zinc-200 tabular-nums">
                          {' '}· {formatBrl(line.perFullTankCost)}/tanque ({formatBrl(line.totalCost)})
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remover ${line.item.name}`}
                    onClick={() => onChangeItems(items.filter((i) => i.id !== line.item.id))}
                    className="text-zinc-400 hover:text-red-300 p-1 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
