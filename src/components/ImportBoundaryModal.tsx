import { useRef, useState } from 'react';
import { Check, FileUp, Upload, X } from 'lucide-react';
import {
  parseFieldBoundaryFile,
  toFieldPreset,
  type ImportedFieldPolygon,
} from '../lib/geoImport';
import type { FieldPreset } from '../lib/spraying';
import { formatPtNumber } from '../lib/spraying';

interface ImportBoundaryModalProps {
  defaultFarm: string;
  onImport: (fields: FieldPreset[]) => void;
  onClose: () => void;
}

export function ImportBoundaryModal({
  defaultFarm,
  onImport,
  onClose,
}: ImportBoundaryModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [farmName, setFarmName] = useState(defaultFarm || 'Paragominas - PA');
  const [parsed, setParsed] = useState<ImportedFieldPolygon[]>([]);
  const [selectedIndexes, setSelectedIndexes] = useState<number[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    try {
      const content = await file.text();
      const items = parseFieldBoundaryFile(file.name, content);
      setParsed(items);
      setSelectedIndexes(items.map((_, i) => i));
    } catch (err) {
      setParsed([]);
      setSelectedIndexes([]);
      setError(err instanceof Error ? err.message : 'Não foi possível ler este arquivo.');
    }
  };

  const toggleIdx = (idx: number) => {
    setSelectedIndexes((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
    );
  };

  const handleConfirm = () => {
    const chosen = selectedIndexes
      .map((i) => parsed[i])
      .filter((item): item is ImportedFieldPolygon => Boolean(item));
    if (chosen.length === 0) return;
    const presets = chosen.map((item, idx) => toFieldPreset(item, farmName, idx));
    onImport(presets);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-boundary-title"
    >
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl border border-white/15 bg-[#101813] p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <h2
              id="import-boundary-title"
              className="font-[var(--font-display)] text-lg font-bold text-white flex items-center gap-2"
            >
              <FileUp className="w-5 h-5 text-[#4ADE80] shrink-0" aria-hidden="true" />
              <span>Importar KML / GeoJSON</span>
            </h2>
            <p className="text-xs text-zinc-300">
              Carregue contornos do Google Earth, CAR ou monitor do trator. Polígonos com mais de 25 pontos são simplificados automaticamente.
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar importador"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-white/15 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="import-farm-name" className="block text-xs font-medium text-zinc-300 mb-1">
              Fazenda / região dos talhões importados
            </label>
            <input
              id="import-farm-name"
              type="text"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              placeholder="Ex.: Fazenda Boa Vista"
              className="w-full min-h-[44px] rounded-xl bg-black/50 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".kml,.geojson,.json,application/vnd.google-earth.kml+xml,application/geo+json,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[84px] rounded-xl border border-dashed border-[#4ADE80]/50 hover:border-[#4ADE80] bg-black/35 hover:bg-[#0F2417] px-4 py-4 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer"
          >
            <Upload className="w-5 h-5 text-[#4ADE80]" aria-hidden="true" />
            <span className="text-sm font-semibold text-white">
              {fileName ? `Arquivo: ${fileName}` : 'Selecionar arquivo .kml ou .geojson'}
            </span>
            <span className="text-xs text-zinc-400">
              Processado localmente no aparelho (funciona offline)
            </span>
          </button>

          {error && (
            <div className="rounded-xl border border-red-400/50 bg-[#2A1113] px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          {parsed.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-zinc-300">
                {parsed.length} talhão{parsed.length === 1 ? '' : 'ões'} encontrado{parsed.length === 1 ? '' : 's'} — selecione os que deseja salvar:
              </div>
              <ul className="divide-y divide-white/10 rounded-xl border border-white/10 bg-black/35 max-h-56 overflow-y-auto">
                {parsed.map((item, idx) => {
                  const checked = selectedIndexes.includes(idx);
                  return (
                    <li key={`${item.name}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => toggleIdx(idx)}
                        className="w-full p-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{item.name}</div>
                          <div className="text-xs font-mono text-zinc-400 tabular-nums">
                            {formatPtNumber(item.areaHa)} ha · {item.polygon.length} pontos
                            {item.originalVertexCount > item.polygon.length
                              ? ` (de ${item.originalVertexCount})`
                              : ''}
                          </div>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-[#22C55E] border-[#22C55E] text-[#051208]'
                              : 'border-white/25 text-transparent'
                          }`}
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-white/15 text-sm font-semibold text-zinc-200 hover:text-white cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={selectedIndexes.length === 0}
            className="min-h-[44px] px-5 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] disabled:opacity-45 text-[#051208] text-sm font-bold cursor-pointer"
          >
            Importar ({selectedIndexes.length})
          </button>
        </div>
      </div>
    </div>
  );
}
