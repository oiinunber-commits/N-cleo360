import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Beaker,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  ClipboardCheck,
  CloudRain,
  Columns3,
  Copy,
  Droplets,
  ExternalLink,
  FileUp,
  Gauge,
  History,
  LayoutGrid,
  Loader2,
  LocateFixed,
  LogOut,
  MapPin,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sliders,
  Sun,
  Thermometer,
  Trash2,
  UploadCloud,
  Users,
  Wind,
  X,
  XCircle,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { FieldMap } from './components/FieldMap';
import { ImportBoundaryModal } from './components/ImportBoundaryModal';
import { InfoModal, type InfoModalTab } from './components/InfoModal';
import { LandingScreen } from './components/LandingScreen';
import { LogbookSection } from './components/LogbookSection';
import { MultiFieldBoard } from './components/MultiFieldBoard';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { PrintReceiptModal } from './components/PrintReceiptModal';
import { SevenDayForecast } from './components/SevenDayForecast';
import { StockSection } from './components/StockSection';
import { TankRecipeCard } from './components/TankRecipeCard';
import { TeamPanel } from './components/TeamPanel';
import { TimelineStrip } from './components/TimelineStrip';
import { WorkOrdersSection } from './components/WorkOrdersSection';
import type { FarmLink } from './lib/cloudSync';
import {
  GUEST_SCOPE,
  addToOutbox,
  loadDataScope,
  mergeWithOutbox,
  outboxFor,
  removeFromOutbox,
  saveDataScope,
  scopeKey,
} from './lib/outbox';
import {
  createCloudApplication,
  seedPersonalData,
  deductCloudStockQuantity,
  deleteCloudApplication,
  deleteCloudField,
  deleteCloudSensitiveZone,
  deleteCloudStockItem,
  deleteCloudWorkOrder,
  subscribeScopedCloudData,
  subscribeUserFarmLinks,
  updateCloudWorkOrderStatus,
  upsertCloudField,
  upsertCloudSensitiveZone,
  upsertCloudStockItem,
  upsertCloudWorkOrder,
} from './lib/cloudSync';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import type {
  ApplicationRecord,
  DropletClass,
  EvaluationResult,
  FieldPreset,
  HistoryEntry,
  HourlyWeather,
  LatLngPoint,
  OperationPreset,
  SensitiveZone,
  SprayParams,
  SpraySetup,
  StockItem,
  TankMixItem,
  TankPlan,
  WindowStatus,
  WorkOrder,
  WorkOrderStatus,
} from './lib/spraying';
import {
  DROPLET_CLASS_META,
  NOZZLE_PRESETS,
  OPERATION_PRESETS,
  buildApplicationsCsv,
  buildSevenDaySummary,
  buildWhatsAppSummary,
  buildWhatsAppUrl,
  computeTankRecipe,
  degreesToCardinal,
  describeDeltaT,
  detectDriftAlerts,
  detectOperationProfile,
  detectWindowChangeAlert,
  evaluateSprayWindows,
  evaluateTankFit,
  fetchHourlyWeather,
  formatBrl,
  formatDateTimeBr,
  formatDurationMinutes,
  formatPtNumber,
  formatWindowSummary,
  loadApplications,
  loadHistory,
  loadSavedFields,
  loadSavedParams,
  loadSelectedFieldId,
  loadSensitiveZones,
  loadSpraySetup,
  loadStockItems,
  loadSunBoost,
  loadTankMix,
  loadTankPlan,
  loadWorkOrders,
  parseDoseToBaseUnit,
  saveApplications,
  currentHourKey,
  DEFAULT_FIELDS,
  buildClimateTag,
  stripClimateTag,
  saveFields,
  saveHistory,
  saveParams,
  saveSelectedFieldId,
  saveSensitiveZones,
  saveSpraySetup,
  saveStockItems,
  saveSunBoost,
  saveTankMix,
  saveTankPlan,
  saveWorkOrders,
} from './lib/spraying';

type ActiveTab = 'painel' | 'talhoes' | 'mapa' | 'registros' | 'equipe';
type RecordsSubTab = 'caderno' | 'ordens' | 'estoque' | 'consultas';

const VERDICT_STYLE: Record<
  WindowStatus,
  {
    badge: string;
    card: string;
    cardSun: string;
    accentText: string;
    headline: string;
  }
> = {
  IDEAL: {
    badge: 'IDEAL',
    card: 'bg-[#0F2417] border-[#22C55E]/50',
    cardSun: 'bg-[#071A0E] border-[#4ADE80]',
    accentText: 'text-[#4ADE80]',
    headline: 'Liberado para pulverizar',
  },
  ATENCAO: {
    badge: 'ATENÇÃO',
    card: 'bg-[#261D0B] border-[#F59E0B]/50',
    cardSun: 'bg-[#1D1505] border-[#FBBF24]',
    accentText: 'text-[#FBBF24]',
    headline: 'Aplicar com cautela',
  },
  EVITAR: {
    badge: 'EVITAR',
    card: 'bg-[#271113] border-[#EF4444]/50',
    cardSun: 'bg-[#1D080A] border-[#F87171]',
    accentText: 'text-[#F87171]',
    headline: 'Aguardar janela segura',
  },
};

function VerdictIcon({ status, className }: { status: WindowStatus; className?: string }) {
  if (status === 'IDEAL') return <CheckCircle2 className={className} aria-hidden="true" />;
  if (status === 'ATENCAO') return <AlertTriangle className={className} aria-hidden="true" />;
  return <XCircle className={className} aria-hidden="true" />;
}

/** Linha numérica com botões grandes de -/+ para ajuste rápido no campo. */
function ParamStepper({
  id,
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
  sunBoost,
}: {
  id: string;
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  sunBoost: boolean;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Number(n.toFixed(1))));

  return (
    <div className="flex items-center justify-between gap-3 py-2.5 border-b border-white/10 last:border-b-0">
      <label htmlFor={id} className="text-sm font-medium text-zinc-100 leading-tight">
        {label}
        <span className="block text-xs text-zinc-400 font-normal">{unit}</span>
      </label>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          aria-label={`Diminuir ${label}`}
          onClick={() => onChange(clamp(value - step))}
          className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer active:scale-95 ${
            sunBoost
              ? 'bg-black border-white/30 text-white hover:border-[#4ADE80]'
              : 'bg-black/40 border-white/15 text-zinc-100 hover:border-[#4ADE80]'
          }`}
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>

        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            if (!Number.isNaN(parsed)) onChange(clamp(parsed));
          }}
          className="w-[62px] min-h-[44px] rounded-xl bg-black/50 border border-white/15 text-center font-mono text-base font-semibold text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
        />

        <button
          type="button"
          aria-label={`Aumentar ${label}`}
          onClick={() => onChange(clamp(value + step))}
          className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer active:scale-95 ${
            sunBoost
              ? 'bg-black border-white/30 text-white hover:border-[#4ADE80]'
              : 'bg-black/40 border-white/15 text-zinc-100 hover:border-[#4ADE80]'
          }`}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Copia texto de forma segura mesmo dentro de iframes com restrição de Clipboard API. */
async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Segue para fallback com textarea
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export default function App() {
  const [fields, setFields] = useState<FieldPreset[]>(() => loadSavedFields());
  const [selectedFieldId, setSelectedFieldId] = useState<string>(() => {
    const initialFields = loadSavedFields();
    const savedId = loadSelectedFieldId();
    return initialFields.some((f) => f.id === savedId) ? savedId : initialFields[0].id;
  });

  const activeField = useMemo(
    () => fields.find((f) => f.id === selectedFieldId) ?? fields[0],
    [fields, selectedFieldId],
  );

  // Inputs de latitude/longitude sincronizados com o talhão selecionado
  const [latInput, setLatInput] = useState<string>(() => activeField.lat.toFixed(4));
  const [lngInput, setLngInput] = useState<string>(() => activeField.lng.toFixed(4));

  const [params, setParams] = useState<SprayParams>(() => loadSavedParams());
  const [tankPlan, setTankPlan] = useState<TankPlan>(() => loadTankPlan());
  const [tankMix, setTankMix] = useState<TankMixItem[]>(() => loadTankMix());
  const [spraySetup, setSpraySetup] = useState<SpraySetup>(() => loadSpraySetup());
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [applications, setApplications] = useState<ApplicationRecord[]>(() => loadApplications());
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>(() => loadWorkOrders());
  const [stockItems, setStockItems] = useState<StockItem[]>(() => loadStockItems());
  const [sensitiveZones, setSensitiveZones] = useState<SensitiveZone[]>(() => loadSensitiveZones());
  const [sunBoost, setSunBoost] = useState<boolean>(() => loadSunBoost());
  const [alertsEnabled, setAlertsEnabled] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('painel');
  const [recordsTab, setRecordsTab] = useState<RecordsSubTab>('caderno');

  // Novo talhão / editar talhão existente inline / importar KML-GeoJSON
  const [showNewFieldForm, setShowNewFieldForm] = useState(false);
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldFarm, setNewFieldFarm] = useState('');
  const [showEditFieldForm, setShowEditFieldForm] = useState(false);
  const [editFieldName, setEditFieldName] = useState('');
  const [editFieldFarm, setEditFieldFarm] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [infoModalTab, setInfoModalTab] = useState<InfoModalTab | null>(null);
  const [showLanding, setShowLanding] = useState(true);

  // Registro de aplicação realizada (caderno de campo) e comprovante PDF
  const [showLogModal, setShowLogModal] = useState(false);
  const [logProduct, setLogProduct] = useState('');
  const [logDose, setLogDose] = useState('');
  const [logOperator, setLogOperator] = useState('');
  const [logNotes, setLogNotes] = useState('');
  const [logWind, setLogWind] = useState('');
  const [logHumidity, setLogHumidity] = useState('');
  const [logTemp, setLogTemp] = useState('');
  const [receiptRecord, setReceiptRecord] = useState<ApplicationRecord | null>(null);

  // Sincronização em nuvem e fazendas compartilhadas (Firebase Auth + Firestore)
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [farmLinks, setFarmLinks] = useState<FarmLink[]>([]);
  const [activeFarmId, setActiveFarmId] = useState<string | null>(null);

  // Avaliação meteorológica
  const [weatherFetchedAt, setWeatherFetchedAt] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluationResult | null>(null);
  const [weekHours, setWeekHours] = useState<HourlyWeather[]>([]);
  const [loading, setLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [showWhatsAppPreview, setShowWhatsAppPreview] = useState(false);

  // Banner global de cota do Google Maps (Demo Key)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const feedbackTimerRef = useRef<number | null>(null);
  const initializedRef = useRef(false);

  const activeProfileId = useMemo(() => detectOperationProfile(params), [params]);
  const tankFit = useMemo(() => evaluateTankFit(tankPlan, result), [tankPlan, result]);
  const tankRecipeSummary = useMemo(() => computeTankRecipe(tankPlan, tankMix), [tankPlan, tankMix]);
  const sevenDaySummary = useMemo(
    () =>
      result && weekHours.length > 0
        ? buildSevenDaySummary(weekHours, params, activeField, result.source, spraySetup.dropletClass)
        : [],
    [result, weekHours, params, activeField, spraySetup.dropletClass],
  );
  const pendingOrdersCount = useMemo(
    () => workOrders.filter((o) => o.status !== 'concluida').length,
    [workOrders],
  );
  const lowStockCount = useMemo(
    () => stockItems.filter((s) => s.quantity <= s.minAlert).length,
    [stockItems],
  );
  const activeCloudUid = cloudUser?.emailVerified ? cloudUser.uid : null;
  const activeFarmLink = useMemo(
    () => farmLinks.find((f) => f.farmId === activeFarmId) ?? null,
    [farmLinks, activeFarmId],
  );
  const canDeleteRecords = !activeFarmId || activeFarmLink?.role === 'dono';
  const canManageFields = !activeFarmId || activeFarmLink?.role !== 'operador';

  const showToast = useCallback((message: string) => {
    setFeedback(message);
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 3200);
  }, []);

  // Aplica classe de alto contraste para sol forte no <html>
  useEffect(() => {
    document.documentElement.classList.toggle('sun-boost', sunBoost);
    saveSunBoost(sunBoost);
  }, [sunBoost]);

  // Ouve evento de cota atingida do Google Maps Platform
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Verifica conexão Firebase e acompanha autenticação Google
  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      if (!user) {
        setFarmLinks([]);
        setActiveFarmId(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Lista de fazendas compartilhadas do usuário
  useEffect(() => {
    if (!authReady || !activeCloudUid) return;
    const unsub = subscribeUserFarmLinks(activeCloudUid, setFarmLinks, (msg) => showToast(msg));
    return () => unsub();
  }, [authReady, activeCloudUid, showToast]);

  // Dados locais atuais, para enviar ao entrar na conta
  const localDataRef = useRef({ fields, sensitiveZones, applications, workOrders, stockItems });
  localDataRef.current = { fields, sensitiveZones, applications, workOrders, stockItems };

  /** Tenta enviar as aplicações que a nuvem ainda não confirmou. */
  const flushOutbox = useCallback(() => {
    if (!activeCloudUid) return;
    const scope = scopeKey(activeCloudUid, activeFarmId);
    for (const record of outboxFor(scope)) {
      void createCloudApplication(activeCloudUid, record, activeFarmId)
        .then(() => removeFromOutbox(scope, record.id))
        .catch(() => {});
    }
  }, [activeCloudUid, activeFarmId]);

  useEffect(() => {
    window.addEventListener('online', flushOutbox);
    return () => window.removeEventListener('online', flushOutbox);
  }, [flushOutbox]);

  // Sincronização em tempo real (pessoal ou fazenda compartilhada)
  useEffect(() => {
    if (!authReady || !activeCloudUid) return;
    let cancelled = false;
    let unsub = () => {};
    const scope = scopeKey(activeCloudUid, activeFarmId);
    const previousScope = loadDataScope();
    const isGuestData = previousScope === GUEST_SCOPE && !activeFarmId;
    const local = localDataRef.current;

    if (!isGuestData && previousScope !== scope) {
      // Os dados na tela são de outra conta ou fazenda: não misturar
      setSensitiveZones([]);
      setApplications(mergeWithOutbox([], scope));
      setWorkOrders([]);
      setStockItems([]);
      setFields(DEFAULT_FIELDS);
      setSelectedFieldId(DEFAULT_FIELDS[0].id);
    } else if (isGuestData) {
      addToOutbox(scope, local.applications);
    }

    const start = () => {
      if (cancelled) return;
      saveDataScope(scope);
      flushOutbox();
      unsub = subscribeScopedCloudData(activeCloudUid, activeFarmId, {
      onFields: (remoteFields) => {
        if (remoteFields.length > 0) {
          setFields(remoteFields);
          setSelectedFieldId((prev) =>
            remoteFields.some((f) => f.id === prev) ? prev : remoteFields[0].id,
          );
        }
      },
      onZones: (remoteZones) => {
        setSensitiveZones(remoteZones);
      },
      onApplications: (remoteApps) => {
        setApplications(mergeWithOutbox(remoteApps, scope));
      },
      onWorkOrders: (remoteOrders) => {
        setWorkOrders(remoteOrders);
      },
      onStockItems: (remoteStock) => {
        setStockItems(remoteStock);
      },
      onError: (msg) => {
        showToast(msg);
      },
      });
    };

    if (!activeFarmId && (isGuestData || previousScope === scope)) {
      const untouched = JSON.stringify(DEFAULT_FIELDS[0]);
      void seedPersonalData(activeCloudUid, {
        fields: local.fields.filter((f) => JSON.stringify(f) !== untouched),
        zones: local.sensitiveZones,
        orders: local.workOrders,
        stock: local.stockItems,
      })
        .catch(() => {})
        .then(start);
    } else {
      start();
    }
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, activeCloudUid, activeFarmId, flushOutbox, showToast]);

  // Persiste dados no localStorage para operação offline instantânea
  useEffect(() => saveFields(fields), [fields]);
  useEffect(() => saveSelectedFieldId(selectedFieldId), [selectedFieldId]);
  useEffect(() => saveParams(params), [params]);
  useEffect(() => saveTankPlan(tankPlan), [tankPlan]);
  useEffect(() => saveTankMix(tankMix), [tankMix]);
  useEffect(() => saveSpraySetup(spraySetup), [spraySetup]);
  useEffect(() => saveHistory(history), [history]);
  useEffect(() => saveApplications(applications), [applications]);
  useEffect(() => saveWorkOrders(workOrders), [workOrders]);
  useEffect(() => saveStockItems(stockItems), [stockItems]);
  useEffect(() => saveSensitiveZones(sensitiveZones), [sensitiveZones]);

  // Sincroniza campos numéricos e área salva ao trocar de talhão
  const handleSelectField = (id: string) => {
    const target = fields.find((f) => f.id === id);
    if (!target) return;
    setSelectedFieldId(id);
    setLatInput(target.lat.toFixed(4));
    setLngInput(target.lng.toFixed(4));
    if (target.areaHa && target.areaHa > 0) {
      setTankPlan((prev) => ({ ...prev, areaHa: target.areaHa! }));
    }
  };

  /** Avalia a janela agora para as coordenadas e parâmetros atuais. */
  const handleEvaluate = useCallback(
    async (
      overrideCoords?: { lat: number; lng: number },
      overrideParams?: SprayParams,
      overrideField?: FieldPreset,
      recordHistory = true,
    ) => {
      const targetField = overrideField ?? activeField;
      const parsedLat = overrideCoords?.lat ?? parseFloat(latInput.replace(',', '.'));
      const parsedLng = overrideCoords?.lng ?? parseFloat(lngInput.replace(',', '.'));

      if (
        Number.isNaN(parsedLat) ||
        Number.isNaN(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        showToast('Coordenadas inválidas. Verifique latitude e longitude.');
        return;
      }

      const usedParams = overrideParams ?? params;
      const effectiveField: FieldPreset = {
        ...targetField,
        lat: Number(parsedLat.toFixed(5)),
        lng: Number(parsedLng.toFixed(5)),
      };

      setLoading(true);
      setWeatherError(null);
      try {
        const { hours, weekHours: fetchedWeek, source, fetchedAt } = await fetchHourlyWeather(
          effectiveField.lat,
          effectiveField.lng,
        );
        const evaluated = evaluateSprayWindows(
          hours,
          usedParams,
          effectiveField,
          source,
          spraySetup.dropletClass,
        );
        setResult(evaluated);
        setWeekHours(fetchedWeek);
        setWeatherFetchedAt(fetchedAt);

        setFields((prev) =>
          prev.map((item) =>
            item.id === effectiveField.id
              ? { ...item, lat: effectiveField.lat, lng: effectiveField.lng }
              : item,
          ),
        );

        if (recordHistory) {
          const entry: HistoryEntry = {
            id: `${Date.now()}`,
            evaluatedAt: evaluated.evaluatedAt,
            fieldName: effectiveField.name,
            farmName: effectiveField.farm,
            lat: effectiveField.lat,
            lng: effectiveField.lng,
            params: { ...usedParams },
            status: evaluated.current.status,
            primaryBlocker: evaluated.primaryBlocker,
            nextWindowText: formatWindowSummary(evaluated),
            deltaT: evaluated.current.deltaT,
            source: evaluated.source,
          };
          setHistory((prev) => [entry, ...prev].slice(0, 30));
        }

        if (source === 'live') showToast('Previsão atualizada.');
        else showToast('Sem internet: usando último cache real salvo neste aparelho.');
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Não foi possível buscar a previsão agora. Verifique sua conexão e tente novamente.';
        setWeatherError(message);
        showToast(message);
      } finally {
        setLoading(false);
      }
    },
    [activeField, latInput, lngInput, params, spraySetup.dropletClass, showToast],
  );

  // Primeira avaliação automática ao abrir o app
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    void handleEvaluate(undefined, undefined, undefined, false);
  }, [handleEvaluate]);

  // Troca a previsão quando a hora vira ou quando o app volta para a tela
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible' || loading) return;
      if (result && result.hours[0].isoTime < currentHourKey()) {
        void handleEvaluate(undefined, undefined, undefined, false);
      }
    };
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [handleEvaluate, loading, result]);

  /** Aplica um perfil pronto de operação e recalcula na hora. */
  const handleApplyPreset = (preset: OperationPreset) => {
    setParams(preset.params);
    if (result) {
      const updated = evaluateSprayWindows(
        result.hours,
        preset.params,
        activeField,
        result.source,
        spraySetup.dropletClass,
      );
      setResult(updated);
      showToast(`Perfil "${preset.label}" aplicado.`);
    } else {
      void handleEvaluate(undefined, preset.params, undefined, false);
    }
  };

  /** Atualiza coordenadas diretamente ao clicar no mapa. */
  const handleMapSelectCoords = useCallback(
    (lat: number, lng: number) => {
      setLatInput(lat.toFixed(5));
      setLngInput(lng.toFixed(5));
      setFields((prev) =>
        prev.map((item) => {
          if (item.id !== selectedFieldId) return item;
          const updated = { ...item, lat, lng };
          if (activeCloudUid && canManageFields) {
            void upsertCloudField(activeCloudUid, updated, activeFarmId).catch(() => {});
          }
          return updated;
        }),
      );
      showToast('Coordenada atualizada pelo mapa. Toque em Avaliar janela agora.');
    },
    [selectedFieldId, activeCloudUid, activeFarmId, canManageFields, showToast],
  );

  /** Salva o contorno desenhado no mapa e sincroniza área no planejador de tanques. */
  const handleSavePolygon = useCallback(
    (points: LatLngPoint[], areaHa: number, centroid: LatLngPoint) => {
      setLatInput(centroid.lat.toFixed(5));
      setLngInput(centroid.lng.toFixed(5));
      setFields((prev) =>
        prev.map((item) => {
          if (item.id !== selectedFieldId) return item;
          const updated: FieldPreset = {
            ...item,
            lat: centroid.lat,
            lng: centroid.lng,
            polygon: points.slice(0, 25),
            areaHa,
          };
          if (activeCloudUid && canManageFields) {
            void upsertCloudField(activeCloudUid, updated, activeFarmId).catch(() => {});
          }
          return updated;
        }),
      );
      if (areaHa > 0) {
        setTankPlan((prev) => ({ ...prev, areaHa }));
      }
      showToast(`Contorno salvo (${formatPtNumber(areaHa)} ha). Área atualizada no cálculo de calda.`);
    },
    [selectedFieldId, activeCloudUid, activeFarmId, canManageFields, showToast],
  );

  const handleClearPolygon = useCallback(() => {
    setFields((prev) =>
      prev.map((item) => {
        if (item.id !== selectedFieldId) return item;
        const updated: FieldPreset = { ...item, polygon: undefined, areaHa: undefined };
        if (activeCloudUid && canManageFields) {
          void upsertCloudField(activeCloudUid, updated, activeFarmId).catch(() => {});
        }
        return updated;
      }),
    );
    showToast('Contorno removido do talhão.');
  }, [selectedFieldId, activeCloudUid, activeFarmId, canManageFields, showToast]);

  /** Adiciona uma área sensível (rio, casa, apiário, lavoura vizinha) para alertas de deriva. */
  const handleAddSensitiveZone = useCallback(
    (zoneData: Omit<SensitiveZone, 'id'>) => {
      const created: SensitiveZone = {
        ...zoneData,
        id: `zone-${Date.now()}`,
      };
      setSensitiveZones((prev) => [created, ...prev].slice(0, 500));
      if (activeCloudUid && canManageFields) {
        void upsertCloudSensitiveZone(activeCloudUid, created, activeFarmId).catch(() => {
          showToast('Salvo no aparelho. Erro ao enviar área sensível para a nuvem.');
        });
      }
      showToast(`Área sensível "${created.name}" marcada no mapa.`);
    },
    [activeCloudUid, activeFarmId, canManageFields, showToast],
  );

  const handleDeleteSensitiveZone = useCallback(
    (id: string) => {
      setSensitiveZones((prev) => prev.filter((z) => z.id !== id));
      if (activeCloudUid && canDeleteRecords) {
        void deleteCloudSensitiveZone(activeCloudUid, id, activeFarmId).catch(() => {});
      }
      showToast('Área sensível removida.');
    },
    [activeCloudUid, activeFarmId, canDeleteRecords, showToast],
  );

  /** Usa localização GPS do aparelho no campo. */
  const handleUseGps = () => {
    if (!navigator.geolocation) {
      showToast('GPS indisponível neste aparelho.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setLatInput(lat.toFixed(5));
        setLngInput(lng.toFixed(5));
        setFields((prev) =>
          prev.map((item) => {
            if (item.id !== selectedFieldId) return item;
            const updated = { ...item, lat, lng };
            if (activeCloudUid && canManageFields) {
              void upsertCloudField(activeCloudUid, updated, activeFarmId).catch(() => {});
            }
            return updated;
          }),
        );
        setGpsLoading(false);
        showToast('Posição GPS capturada.');
      },
      () => {
        setGpsLoading(false);
        showToast('Não foi possível obter o GPS. Digite as coordenadas ou toque no mapa.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  /** Adiciona novo talhão personalizado com proteção contra duplicados. */
  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFieldName.trim();
    const farm = newFieldFarm.trim() || 'Paragominas - PA';
    const lat = parseFloat(latInput.replace(',', '.'));
    const lng = parseFloat(lngInput.replace(',', '.'));

    if (!name) {
      showToast('Informe o nome do talhão.');
      return;
    }
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      showToast('Informe latitude e longitude válidas.');
      return;
    }

    const existingDuplicate = fields.find(
      (f) => f.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (existingDuplicate) {
      handleSelectField(existingDuplicate.id);
      setShowNewFieldForm(false);
      showToast(`"${existingDuplicate.name}" já existe e foi selecionado.`);
      return;
    }

    const created: FieldPreset = {
      id: `custom-${Date.now()}`,
      name,
      farm,
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
      isCustom: true,
    };

    setFields((prev) => [created, ...prev]);
    setSelectedFieldId(created.id);
    setNewFieldName('');
    setNewFieldFarm('');
    setShowNewFieldForm(false);
    if (activeCloudUid && canManageFields) {
      void upsertCloudField(activeCloudUid, created, activeFarmId).catch(() => {
        showToast('Talhão salvo no aparelho. Falha ao enviar para a nuvem.');
      });
    }
    showToast(`Talhão "${name}" salvo.`);
  };

  /** Permite renomear ou atualizar a fazenda de qualquer talhão existente. */
  const handleOpenEditField = () => {
    setEditFieldName(activeField.name);
    setEditFieldFarm(activeField.farm);
    setShowNewFieldForm(false);
    setShowEditFieldForm((v) => !v);
  };

  const handleSaveEditField = (e: React.FormEvent) => {
    e.preventDefault();
    const name = editFieldName.trim();
    const farm = editFieldFarm.trim() || 'Paragominas - PA';
    if (!name) {
      showToast('Informe o nome do talhão.');
      return;
    }
    const updated: FieldPreset = { ...activeField, name, farm };
    setFields((prev) => prev.map((f) => (f.id === activeField.id ? updated : f)));
    setShowEditFieldForm(false);
    if (activeCloudUid && canManageFields) {
      void upsertCloudField(activeCloudUid, updated, activeFarmId).catch(() => {});
    }
    showToast(`Talhão atualizado para "${name}".`);
  };

  const handleDeleteField = (id: string) => {
    if (fields.length <= 1) {
      showToast('Mantenha pelo menos 1 talhão cadastrado.');
      return;
    }
    const next = fields.filter((f) => f.id !== id);
    setFields(next);
    if (selectedFieldId === id) {
      setSelectedFieldId(next[0].id);
      setLatInput(next[0].lat.toFixed(4));
      setLngInput(next[0].lng.toFixed(4));
    }
    if (activeCloudUid && canDeleteRecords) {
      void deleteCloudField(activeCloudUid, id, activeFarmId).catch(() => {});
    }
    showToast('Talhão removido.');
  };

  /** Importa talhões vindos de arquivo KML ou GeoJSON. */
  const handleImportFields = useCallback(
    (imported: FieldPreset[]) => {
      if (imported.length === 0) return;
      setFields((prev) => [...imported, ...prev]);
      const first = imported[0];
      setSelectedFieldId(first.id);
      setLatInput(first.lat.toFixed(5));
      setLngInput(first.lng.toFixed(5));
      if (first.areaHa && first.areaHa > 0) {
        setTankPlan((prev) => ({ ...prev, areaHa: first.areaHa! }));
      }
      if (activeCloudUid && canManageFields) {
        imported.forEach((f) => {
          void upsertCloudField(activeCloudUid, f, activeFarmId).catch(() => {});
        });
      }
      setActiveTab('mapa');
      showToast(
        `${imported.length} talhão${imported.length === 1 ? '' : 'ões'} importado${imported.length === 1 ? '' : 's'} com sucesso.`,
      );
    },
    [activeCloudUid, activeFarmId, canManageFields, showToast],
  );

  /** Ordens de serviço para o tratorista. */
  const handleCreateWorkOrder = useCallback(
    (data: Omit<WorkOrder, 'id' | 'status'>) => {
      const order: WorkOrder = {
        ...data,
        id: `wo-${Date.now()}`,
        status: 'pendente',
      };
      setWorkOrders((prev) => [order, ...prev].slice(0, 500));
      if (activeCloudUid && canManageFields) {
        void upsertCloudWorkOrder(activeCloudUid, order, activeFarmId).catch(() => {});
      }
      showToast(`Ordem de serviço criada para ${order.fieldName}.`);
    },
    [activeCloudUid, activeFarmId, canManageFields, showToast],
  );

  const handleAdvanceWorkOrderStatus = useCallback(
    (orderId: string, nextStatus: WorkOrderStatus) => {
      const completedAt = nextStatus === 'concluida' ? new Date().toISOString() : undefined;
      setWorkOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus, completedAt } : o)),
      );
      if (activeCloudUid) {
        void updateCloudWorkOrderStatus(activeCloudUid, orderId, nextStatus, completedAt, activeFarmId).catch(
          () => {},
        );
      }
      const label =
        nextStatus === 'em_andamento'
          ? 'em andamento'
          : nextStatus === 'concluida'
            ? 'concluída'
            : 'reaberta';
      showToast(`Ordem marcada como ${label}.`);
    },
    [activeCloudUid, activeFarmId, showToast],
  );

  const handleDeleteWorkOrder = useCallback(
    (orderId: string) => {
      setWorkOrders((prev) => prev.filter((o) => o.id !== orderId));
      if (activeCloudUid && canDeleteRecords) {
        void deleteCloudWorkOrder(activeCloudUid, orderId, activeFarmId).catch(() => {});
      }
      showToast('Ordem removida.');
    },
    [activeCloudUid, activeFarmId, canDeleteRecords, showToast],
  );

  /** Estoque de defensivos. */
  const handleSaveStockItem = useCallback(
    (item: StockItem) => {
      setStockItems((prev) => [item, ...prev].slice(0, 500));
      if (activeCloudUid && canManageFields) {
        void upsertCloudStockItem(activeCloudUid, item, activeFarmId).catch(() => {});
      }
      showToast(`${item.name} adicionado ao estoque.`);
    },
    [activeCloudUid, activeFarmId, canManageFields, showToast],
  );

  const handleAdjustStockQuantity = useCallback(
    (id: string, delta: number) => {
      const current = stockItems.find((s) => s.id === id);
      if (!current) return;
      const nextQty = Math.max(0, Number((current.quantity + delta).toFixed(2)));
      setStockItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, quantity: nextQty } : item)),
      );
      if (activeCloudUid) {
        if (delta < 0) {
          void deductCloudStockQuantity(activeCloudUid, id, nextQty, activeFarmId).catch(() => {});
        } else if (canManageFields) {
          void upsertCloudStockItem(activeCloudUid, { ...current, quantity: nextQty }, activeFarmId).catch(
            () => {},
          );
        }
      }
    },
    [activeCloudUid, activeFarmId, canManageFields, stockItems],
  );

  const handleDeleteStockItem = useCallback(
    (id: string) => {
      setStockItems((prev) => prev.filter((s) => s.id !== id));
      if (activeCloudUid && canDeleteRecords) {
        void deleteCloudStockItem(activeCloudUid, id, activeFarmId).catch(() => {});
      }
      showToast('Item removido do estoque.');
    },
    [activeCloudUid, activeFarmId, canDeleteRecords, showToast],
  );

  /** Envia todos os dados locais atuais para a nuvem (espaço pessoal ou fazenda). */
  const handlePushLocalToCloud = useCallback(async () => {
    if (!activeCloudUid) return;
    if (!navigator.onLine) {
      showToast('Sem internet. Tudo fica salvo no aparelho e é enviado quando o sinal voltar.');
      return;
    }
    setCloudSyncing(true);
    try {
      await Promise.all([
        ...(canManageFields ? fields.map((f) => upsertCloudField(activeCloudUid, f, activeFarmId)) : []),
        ...(canManageFields
          ? sensitiveZones.map((z) => upsertCloudSensitiveZone(activeCloudUid, z, activeFarmId))
          : []),
        ...(canManageFields
          ? workOrders.map((o) => upsertCloudWorkOrder(activeCloudUid, o, activeFarmId))
          : []),
        ...(canManageFields
          ? stockItems.map((s) => upsertCloudStockItem(activeCloudUid, s, activeFarmId))
          : []),
        ...applications.map((a) => createCloudApplication(activeCloudUid, a, activeFarmId)),
      ]);
      showToast(
        activeFarmLink
          ? `Dados enviados para "${activeFarmLink.farmName}".`
          : 'Dados enviados e sincronizados na nuvem.',
      );
    } catch {
      showToast('Não foi possível enviar todos os dados agora. Tente novamente.');
    } finally {
      setCloudSyncing(false);
    }
  }, [
    activeCloudUid,
    activeFarmId,
    activeFarmLink,
    canManageFields,
    fields,
    sensitiveZones,
    workOrders,
    stockItems,
    applications,
    showToast,
  ]);

  const handleCloudSignIn = async () => {
    try {
      const cred = await signInWithGoogle();
      if (cred.user?.emailVerified) {
        showToast(`Conectado como ${cred.user.email}.`);
      } else {
        showToast('Confirme seu e-mail Google para ativar a sincronização.');
      }
    } catch {
      showToast('Login cancelado ou bloqueado no navegador.');
    }
  };

  const handleCloudSignOut = async () => {
    await signOutUser();
    showToast('Desconectado da nuvem. Seus dados continuam salvos neste aparelho.');
  };

  /** Salva comprovante de aplicação no caderno de campo local e na nuvem. */
  const handleSaveApplicationLog = (e: React.FormEvent) => {
    e.preventDefault();
    const measuredRaw = [logWind, logHumidity, logTemp].map((v) => v.trim().replace(',', '.'));
    const measuredCount = measuredRaw.filter(Boolean).length;
    const [mWind, mHumidity, mTemp] = measuredRaw.map(Number);
    const isMeasured = measuredCount === 3;
    if (measuredCount > 0 && !isMeasured) {
      showToast('Preencha vento, umidade e temperatura, ou deixe os três vazios.');
      return;
    }
    if (
      isMeasured &&
      !(mWind >= 0 && mWind <= 150 && mHumidity >= 1 && mHumidity <= 100 && mTemp >= -10 && mTemp <= 60)
    ) {
      showToast('Confira os valores medidos de vento, umidade e temperatura.');
      return;
    }
    const nowKey = currentHourKey();
    const upcoming = (result?.hours ?? []).filter((h) => h.isoTime >= nowKey);
    const hasForecast = upcoming[0]?.isoTime === nowKey;
    if (!isMeasured && !hasForecast) {
      showToast('Sem previsão para agora. Informe o clima medido no local.');
      return;
    }
    const baseHours: HourlyWeather[] = hasForecast
      ? upcoming
      : [
          {
            isoTime: nowKey,
            hourLabel: `${nowKey.slice(11, 13)}h`,
            dayLabel: 'Hoje',
            shortDate: '',
            tempC: mTemp,
            humidityPct: mHumidity,
            windKmh: mWind,
            gustKmh: mWind,
            windDirDeg: 0,
            rainProbPct: 0,
            rainMm: 0,
          },
        ];
    const climateHours = isMeasured
      ? [
          { ...baseHours[0], tempC: mTemp, humidityPct: mHumidity, windKmh: mWind, gustKmh: mWind },
          ...baseHours.slice(1),
        ]
      : baseHours;
    const climateNow = evaluateSprayWindows(
      climateHours,
      params,
      activeField,
      result?.source ?? 'cache',
      spraySetup.dropletClass,
    ).current;
    const climateTag = buildClimateTag(isMeasured, climateNow.isoTime, weatherFetchedAt);
    const product = logProduct.trim();
    if (!product) {
      showToast('Informe o nome do produto aplicado.');
      return;
    }

    const opLabel =
      OPERATION_PRESETS.find((p) => p.id === activeProfileId)?.label ?? 'Personalizado';

    const appliedAreaHa = activeField.areaHa ?? tankPlan.areaHa;
    const doseRaw = logDose.trim() || 'Não informada';
    const parsedDose = parseDoseToBaseUnit(doseRaw);

    // Localiza item correspondente no estoque para baixa automática e cálculo de custo
    const matchedStock = stockItems.find(
      (s) =>
        s.name.trim().toLowerCase() === product.toLowerCase() ||
        product.toLowerCase().includes(s.name.trim().toLowerCase()),
    );

    let computedTotalCost = 0;
    let computedCostPerHa = 0;
    if (matchedStock && parsedDose && matchedStock.pricePerUnit > 0) {
      const usedQty = parsedDose.amount * appliedAreaHa;
      computedTotalCost = Number(
        (usedQty * matchedStock.pricePerUnit + (tankPlan.opCostPerHa ?? 0) * appliedAreaHa).toFixed(2),
      );
      computedCostPerHa = appliedAreaHa > 0 ? Number((computedTotalCost / appliedAreaHa).toFixed(2)) : 0;
    } else if (tankRecipeSummary.totalCost > 0) {
      computedCostPerHa = tankRecipeSummary.costPerHa;
      computedTotalCost = Number((tankRecipeSummary.costPerHa * appliedAreaHa).toFixed(2));
    }

    const record: ApplicationRecord = {
      id: `app-${Date.now()}`,
      recordedAt: new Date().toISOString(),
      fieldName: activeField.name,
      farmName: activeField.farm,
      lat: currentLat,
      lng: currentLng,
      areaHa: appliedAreaHa,
      operation: opLabel,
      product,
      dose: doseRaw,
      operator: logOperator.trim() || 'Não informado',
      notes: `${climateTag} ${stripClimateTag(logNotes)}`.trim(),
      status: climateNow.status,
      windKmh: climateNow.windKmh,
      gustKmh: climateNow.gustKmh,
      windDirDeg: climateNow.windDirDeg,
      humidityPct: climateNow.humidityPct,
      tempC: climateNow.tempC,
      deltaT: climateNow.deltaT,
      rainProbPct: climateNow.rainRiskInWindow.maxProbPct,
      source: result?.source ?? 'cache',
      nozzle: spraySetup.nozzle,
      dropletClass: spraySetup.dropletClass,
      pressureBar: spraySetup.pressureBar,
      speedKmh: spraySetup.speedKmh,
      costPerHa: computedCostPerHa > 0 ? computedCostPerHa : undefined,
      totalCost: computedTotalCost > 0 ? computedTotalCost : undefined,
    };

    setApplications((prev) => [record, ...prev]);
    const outboxScope = activeCloudUid ? scopeKey(activeCloudUid, activeFarmId) : loadDataScope();
    if (outboxScope !== GUEST_SCOPE) addToOutbox(outboxScope, [record]);
    if (activeCloudUid) {
      void createCloudApplication(activeCloudUid, record, activeFarmId)
        .then(() => removeFromOutbox(outboxScope, record.id))
        .catch(() => {
          setApplications((prev) => (prev.some((a) => a.id === record.id) ? prev : [record, ...prev]));
          showToast('Salvo no aparelho. O envio será tentado de novo.');
        });
    }

    let stockToastNote = '';
    if (matchedStock && parsedDose && matchedStock.unit === parsedDose.unit) {
      const deducted = Number((parsedDose.amount * appliedAreaHa).toFixed(2));
      const nextQty = Math.max(0, Number((matchedStock.quantity - deducted).toFixed(2)));
      setStockItems((prev) =>
        prev.map((s) => (s.id === matchedStock.id ? { ...s, quantity: nextQty } : s)),
      );
      if (activeCloudUid) {
        void deductCloudStockQuantity(activeCloudUid, matchedStock.id, nextQty, activeFarmId).catch(() => {});
      }
      const lowAlert = nextQty <= matchedStock.minAlert ? ' (ESTOQUE BAIXO!)' : '';
      stockToastNote = ` Baixa de ${formatPtNumber(deducted, 1)} ${matchedStock.unit} em ${matchedStock.name}${lowAlert}.`;
    }

    setLogProduct('');
    setLogDose('');
    setLogOperator('');
    setLogNotes('');
    setLogWind('');
    setLogHumidity('');
    setLogTemp('');
    setShowLogModal(false);
    setRecordsTab('caderno');
    showToast(
      `Aplicação registrada${computedTotalCost > 0 ? ` (${formatBrl(computedTotalCost)})` : ''}.${stockToastNote}`,
    );
  };

  const handleDeleteApplication = (id: string) => {
    setApplications((prev) => prev.filter((item) => item.id !== id));
    removeFromOutbox(activeCloudUid ? scopeKey(activeCloudUid, activeFarmId) : loadDataScope(), id);
    if (activeCloudUid && canDeleteRecords) {
      void deleteCloudApplication(activeCloudUid, id, activeFarmId).catch(() => {});
    }
    showToast('Registro removido.');
  };

  /** Exporta o caderno (completo ou filtrado) como arquivo CSV compatível com Excel. */
  const handleExportCsv = (subset?: ApplicationRecord[]) => {
    const list = subset ?? applications;
    if (list.length === 0) {
      showToast('Nenhuma aplicação registrada para exportar.');
      return;
    }
    const csv = buildApplicationsCsv(list);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nucleo360-caderno-campo-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('CSV exportado com sucesso.');
  };

  const handleToggleWindowAlerts = async () => {
    if (alertsEnabled) {
      setAlertsEnabled(false);
      showToast('Alertas de mudança de janela desativados.');
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // segue com aviso visual dentro do app
      }
    }
    setAlertsEnabled(true);
    showToast('Alertas de mudança de janela ativados.');
  };

  const currentLat = Number.isNaN(parseFloat(latInput.replace(',', '.')))
    ? activeField.lat
    : parseFloat(latInput.replace(',', '.'));
  const currentLng = Number.isNaN(parseFloat(lngInput.replace(',', '.')))
    ? activeField.lng
    : parseFloat(lngInput.replace(',', '.'));

  const driftAlerts = useMemo(
    () =>
      result
        ? detectDriftAlerts(
            { lat: currentLat, lng: currentLng },
            result.current.windKmh,
            result.current.windDirDeg,
            sensitiveZones,
            spraySetup.dropletClass,
          )
        : [],
    [result, currentLat, currentLng, sensitiveZones, spraySetup.dropletClass],
  );

  const windowAlert = useMemo(() => (result ? detectWindowChangeAlert(result) : null), [result]);

  /** Dispara aviso discreto quando alertas estão ligados e há abertura/fechamento próximo. */
  useEffect(() => {
    if (!alertsEnabled || !windowAlert || windowAlert.kind === 'none') return;
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('Núcleo360 · Janela de pulverização', {
          body: `${windowAlert.headline}. ${windowAlert.detail}`,
        });
      } catch {
        // fallback silencioso dentro de iframe
      }
    }
  }, [alertsEnabled, windowAlert?.kind, windowAlert?.hourLabel]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Copia resumo formatado para WhatsApp (incluindo alertas de deriva se houver). */
  const whatsappText = useMemo(
    () => (result ? buildWhatsAppSummary(result, driftAlerts) : ''),
    [result, driftAlerts],
  );

  const handleCopyWhatsApp = async () => {
    if (!whatsappText) {
      showToast('Avalie uma janela primeiro.');
      return;
    }
    const ok = await copyTextSafely(whatsappText);
    if (ok) {
      setCopiedWhatsApp(true);
      showToast('Resumo copiado para colar no WhatsApp.');
      window.setTimeout(() => setCopiedWhatsApp(false), 2600);
    } else {
      setShowWhatsAppPreview(true);
      showToast('Selecione e copie o texto exibido abaixo.');
    }
  };

  const handleReloadHistory = (entry: HistoryEntry) => {
    setLatInput(entry.lat.toFixed(5));
    setLngInput(entry.lng.toFixed(5));
    setParams(entry.params);
    setActiveTab('painel');
    const tempField: FieldPreset = {
      id: activeField.id,
      name: entry.fieldName,
      farm: entry.farmName,
      lat: entry.lat,
      lng: entry.lng,
    };
    void handleEvaluate({ lat: entry.lat, lng: entry.lng }, entry.params, tempField, false);
  };

  const surfaceClass = sunBoost
    ? 'bg-[#080C0A] border-white/25'
    : 'bg-[#111914] border-white/10';

  const sourceLabel =
    result?.source === 'live'
      ? 'Previsão ao vivo (Open-Meteo)'
      : result?.source === 'cache'
        ? 'Offline · último cache salvo'
        : 'Registro anterior';

  if (showLanding) {
    return (
      <>
        <LandingScreen
          onEnterApp={() => {
            setShowLanding(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSignInAndEnter={() => {
            void handleCloudSignIn().then(() => {
              setShowLanding(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            });
          }}
          onOpenInfo={(tab) => setInfoModalTab(tab)}
          signedInEmail={cloudUser?.emailVerified ? cloudUser.email : null}
        />
        {infoModalTab && (
          <InfoModal initialTab={infoModalTab} onClose={() => setInfoModalTab(null)} />
        )}
      </>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col pb-20 md:pb-8 ${sunBoost ? 'bg-black text-white' : 'bg-[#0A100C] text-[#F1F5F2]'}`}>
      {/* Banner não intrusivo caso a cota Demo do Google Maps seja atingida */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Aviso de modo offline */}
      <OfflineBanner />

      {/* Top Bar Contract: exatamente 3 zonas em linha única */}
      <header className={`no-print sticky ${mapsQuotaExceeded ? 'top-[40px]' : 'top-0'} z-40 border-b border-white/10 backdrop-blur-md ${sunBoost ? 'bg-black/95' : 'bg-[#0A100C]/90'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zona 1: Wordmark em linha única */}
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('painel');
            }}
            className="font-[var(--font-display)] text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Núcleo360
          </a>

          {/* Zona 2: Links de navegação em texto limpo (5 links curtos) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {([
              { id: 'painel', label: 'Painel' },
              { id: 'talhoes', label: 'Talhões' },
              { id: 'mapa', label: 'Mapa' },
              { id: 'registros', label: 'Registros' },
              { id: 'equipe', label: 'Equipe' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 cursor-pointer ${
                  activeTab === item.id
                    ? 'text-white border-[#22C55E]'
                    : 'text-zinc-300 border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zona 3: 1 ação primária */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={whatsappText ? buildWhatsAppUrl(whatsappText) : '#'}
              target={whatsappText ? '_blank' : undefined}
              rel={whatsappText ? 'noopener noreferrer' : undefined}
              onClick={(e) => {
                if (!whatsappText) {
                  e.preventDefault();
                  showToast('Avalie uma janela primeiro.');
                }
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      {/* Área principal */}
      <main id="inicio" className="no-print flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {/* Faixa de contexto + barra de utilidades (PWA, Nuvem, Sol forte) fora do cabeçalho */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Janela segura de pulverização
            </h1>
            <p className="text-xs sm:text-sm text-zinc-300">
              <span>{activeField.name}</span>
              <span aria-hidden="true" className="mx-2 text-zinc-500">·</span>
              <span>{activeField.farm}</span>
              {activeField.areaHa ? (
                <>
                  <span aria-hidden="true" className="mx-2 text-zinc-500">·</span>
                  <span className="font-mono tabular-nums text-[#4ADE80]">{formatPtNumber(activeField.areaHa)} ha</span>
                </>
              ) : null}
              {result && (
                <>
                  <span aria-hidden="true" className="mx-2 text-zinc-500">·</span>
                  <span>{sourceLabel}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PWAInstallButton />

            {activeCloudUid ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('equipe')}
                  className="min-h-[44px] px-3 rounded-xl border border-[#22C55E]/40 bg-[#0F2417] hover:bg-[#173523] text-xs font-semibold text-[#86EFAC] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title={`Conectado como ${cloudUser?.email ?? ''}`}
                >
                  <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{activeFarmLink ? activeFarmLink.farmName.slice(0, 14) : 'Nuvem ativa'}</span>
                </button>
                <button
                  type="button"
                  aria-label="Sair da conta Google"
                  onClick={() => void handleCloudSignOut()}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-white/15 bg-[#111914] hover:border-red-400/50 text-zinc-300 hover:text-red-300 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleCloudSignIn()}
                className="min-h-[44px] px-3.5 rounded-xl bg-white hover:bg-zinc-100 text-[#0A100C] text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
                </svg>
                <span>Entrar com Google</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSunBoost((v) => !v)}
              aria-pressed={sunBoost}
              className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sunBoost
                  ? 'bg-white text-black border-white'
                  : 'bg-[#111914] text-zinc-100 border-white/15 hover:border-[#4ADE80]'
              }`}
            >
              <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sol forte: {sunBoost ? 'Ativo' : 'Normal'}</span>
            </button>
          </div>
        </div>

        {/* Feedback inline discreto */}
        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#22C55E]/40 bg-[#102418] px-4 py-3 text-sm font-medium text-[#BBF7D0]"
          >
            {feedback}
          </div>
        )}

        {/* Aba PAINEL (principal) */}
        {activeTab === 'painel' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Coluna esquerda: Talhão + Perfis + Parâmetros + Planejador de Calda */}
            <aside className="lg:col-span-4 space-y-5">
              {/* Seletor de Talhão / Coordenadas */}
              <section className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${surfaceClass}`}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-white font-[var(--font-display)]">
                    Talhão e coordenadas
                  </h2>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleOpenEditField}
                        className="min-h-[36px] px-2 text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowEditFieldForm(false);
                          setShowNewFieldForm((v) => !v);
                        }}
                        className="min-h-[36px] px-2.5 text-xs font-semibold text-[#4ADE80] hover:text-[#86EFAC] transition-colors cursor-pointer"
                      >
                        {showNewFieldForm ? 'Cancelar' : '+ Novo'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="field-select" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Selecionar talhão salvo
                    </label>
                    <div className="flex gap-2">
                      <select
                        id="field-select"
                        value={selectedFieldId}
                        onChange={(e) => handleSelectField(e.target.value)}
                        className="flex-1 min-h-[46px] rounded-xl bg-black/50 border border-white/15 px-3 text-sm font-medium text-white focus:border-[#4ADE80] focus:outline-none"
                      >
                        {fields.map((f) => (
                          <option key={f.id} value={f.id} className="bg-[#0A100C] text-white">
                            {f.name} — {f.farm}
                            {f.areaHa ? ` (${formatPtNumber(f.areaHa)} ha)` : ''}
                          </option>
                        ))}
                      </select>
                      {fields.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Excluir ${activeField.name}`}
                          onClick={() => handleDeleteField(activeField.id)}
                          className="min-h-[46px] min-w-[46px] rounded-xl border border-white/15 bg-black/40 text-zinc-300 hover:text-red-400 hover:border-red-400/50 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {showEditFieldForm && (
                    <form
                      onSubmit={handleSaveEditField}
                      className="space-y-3 rounded-xl bg-black/35 border border-white/15 p-3.5"
                    >
                      <div className="text-xs font-semibold text-zinc-200">Renomear talhão atual</div>
                      <input
                        type="text"
                        placeholder="Nome do talhão"
                        value={editFieldName}
                        onChange={(e) => setEditFieldName(e.target.value)}
                        className="w-full min-h-[44px] rounded-lg bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Fazenda / região"
                        value={editFieldFarm}
                        onChange={(e) => setEditFieldFarm(e.target.value)}
                        className="w-full min-h-[44px] rounded-lg bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShowEditFieldForm(false)}
                          className="flex-1 min-h-[42px] rounded-lg border border-white/15 text-xs font-semibold text-zinc-200 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="flex-1 min-h-[42px] rounded-lg bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-xs font-bold cursor-pointer"
                        >
                          Salvar nome
                        </button>
                      </div>
                    </form>
                  )}

                  {showNewFieldForm && (
                    <form
                      onSubmit={handleAddField}
                      className="space-y-3 rounded-xl bg-black/35 border border-white/10 p-3.5"
                    >
                      <input
                        type="text"
                        placeholder="Nome do talhão (ex.: Talhão 04 - Soja)"
                        value={newFieldName}
                        onChange={(e) => setNewFieldName(e.target.value)}
                        className="w-full min-h-[44px] rounded-lg bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Fazenda / região (ex.: Paragominas - PA)"
                        value={newFieldFarm}
                        onChange={(e) => setNewFieldFarm(e.target.value)}
                        className="w-full min-h-[44px] rounded-lg bg-black/60 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="w-full min-h-[44px] rounded-lg bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-sm font-bold transition-colors cursor-pointer"
                      >
                        Salvar talhão com coordenadas atuais
                      </button>
                    </form>
                  )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="lat-input" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Latitude
                    </label>
                    <input
                      id="lat-input"
                      type="text"
                      inputMode="decimal"
                      value={latInput}
                      onChange={(e) => setLatInput(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl bg-black/50 border border-white/15 px-3 font-mono text-sm font-medium text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="lng-input" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Longitude
                    </label>
                    <input
                      id="lng-input"
                      type="text"
                      inputMode="decimal"
                      value={lngInput}
                      onChange={(e) => setLngInput(e.target.value)}
                      className="w-full min-h-[46px] rounded-xl bg-black/50 border border-white/15 px-3 font-mono text-sm font-medium text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleUseGps}
                    disabled={gpsLoading}
                    className="min-h-[44px] px-3 rounded-xl border border-white/15 bg-black/40 hover:border-[#4ADE80] text-zinc-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {gpsLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <LocateFixed className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                    )}
                    <span>Usar GPS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('mapa')}
                    className="min-h-[44px] px-3 rounded-xl border border-white/15 bg-black/40 hover:border-[#4ADE80] text-zinc-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                    <span>Desenhar área</span>
                  </button>
                </div>

                {canManageFields && (
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-dashed border-white/20 hover:border-[#4ADE80] bg-black/30 text-xs font-semibold text-zinc-200 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                    <span>Importar contornos (.kml / .geojson)</span>
                  </button>
                )}
              </section>

              {/* Perfis prontos + Parâmetros da aplicação */}
              <section className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${surfaceClass}`}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-white font-[var(--font-display)]">
                    Parâmetros da aplicação
                  </h2>
                  {activeProfileId === 'custom' && (
                    <span className="text-xs text-zinc-400">Personalizado</span>
                  )}
                </div>

                {/* Perfis rápidos de 1 toque */}
                <div className="grid grid-cols-2 gap-2 pb-1">
                  {OPERATION_PRESETS.map((preset) => {
                    const isActive = activeProfileId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset)}
                        aria-pressed={isActive}
                        className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#173320] border-[#4ADE80] text-white'
                            : 'bg-black/35 border-white/10 text-zinc-200 hover:border-white/30'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-bold leading-tight">{preset.label}</div>
                        <div className="text-[11px] text-zinc-300 leading-tight mt-0.5 truncate">
                          {preset.shortDesc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <ParamStepper
                    id="param-wind"
                    label="Vento máximo"
                    unit="km/h"
                    value={params.maxWindKmh}
                    min={4}
                    max={30}
                    step={1}
                    onChange={(v) => setParams((p) => ({ ...p, maxWindKmh: v }))}
                    sunBoost={sunBoost}
                  />
                  <ParamStepper
                    id="param-humidity"
                    label="Umidade mínima"
                    unit="% relativa"
                    value={params.minHumidityPct}
                    min={25}
                    max={90}
                    step={5}
                    onChange={(v) => setParams((p) => ({ ...p, minHumidityPct: v }))}
                    sunBoost={sunBoost}
                  />
                  <ParamStepper
                    id="param-temp"
                    label="Temperatura máxima"
                    unit="°C no ar"
                    value={params.maxTempC}
                    min={18}
                    max={42}
                    step={1}
                    onChange={(v) => setParams((p) => ({ ...p, maxTempC: v }))}
                    sunBoost={sunBoost}
                  />
                  <ParamStepper
                    id="param-rain"
                    label="Janela sem chuva"
                    unit="horas após aplicar"
                    value={params.rainWindowHours}
                    min={0}
                    max={12}
                    step={1}
                    onChange={(v) => setParams((p) => ({ ...p, rainWindowHours: v }))}
                    sunBoost={sunBoost}
                  />
                </div>

                {/* Botão principal de ação */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => void handleEvaluate()}
                    disabled={loading}
                    className="w-full min-h-[54px] rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] active:scale-[0.99] disabled:opacity-70 text-[#051208] text-base font-bold flex items-center justify-center gap-2.5 transition-all cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="w-5 h-5" aria-hidden="true" />
                    )}
                    <span>{loading ? 'Consultando previsão...' : 'Avaliar janela agora'}</span>
                  </button>
                </div>
              </section>

              {/* Calculadora "Cabe na janela?" (tanques × tempo) */}
              <section className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${surfaceClass}`}>
                <div className="flex items-center gap-2">
                  <Beaker className="w-4 h-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-white font-[var(--font-display)]">
                    Cabe na janela?
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="tank-area" className="block text-xs font-medium text-zinc-300 mb-1">
                      Área (ha)
                    </label>
                    <input
                      id="tank-area"
                      type="number"
                      min={1}
                      step={0.5}
                      value={tankPlan.areaHa}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!Number.isNaN(val)) setTankPlan((p) => ({ ...p, areaHa: Math.max(0.5, val) }));
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-black/50 border border-white/15 px-3 font-mono text-sm font-semibold text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="tank-rate" className="block text-xs font-medium text-zinc-300 mb-1">
                      Vazão (L/ha)
                    </label>
                    <input
                      id="tank-rate"
                      type="number"
                      min={10}
                      step={10}
                      value={tankPlan.rateLHa}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!Number.isNaN(val)) setTankPlan((p) => ({ ...p, rateLHa: Math.max(10, val) }));
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-black/50 border border-white/15 px-3 font-mono text-sm font-semibold text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="tank-size" className="block text-xs font-medium text-zinc-300 mb-1">
                      Tanque (L)
                    </label>
                    <input
                      id="tank-size"
                      type="number"
                      min={100}
                      step={100}
                      value={tankPlan.tankLiters}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!Number.isNaN(val)) setTankPlan((p) => ({ ...p, tankLiters: Math.max(100, val) }));
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-black/50 border border-white/15 px-3 font-mono text-sm font-semibold text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="tank-min" className="block text-xs font-medium text-zinc-300 mb-1">
                      Min / tanque
                    </label>
                    <input
                      id="tank-min"
                      type="number"
                      min={10}
                      step={5}
                      value={tankPlan.minutesPerTank}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (!Number.isNaN(val)) setTankPlan((p) => ({ ...p, minutesPerTank: Math.max(5, val) }));
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-black/50 border border-white/15 px-3 font-mono text-sm font-semibold text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Resultado do encaixe na janela */}
                <div
                  className={`rounded-xl border p-3.5 space-y-1.5 ${
                    !result
                      ? 'bg-black/30 border-white/10'
                      : tankFit.fits
                        ? 'bg-[#102619] border-[#22C55E]/40'
                        : 'bg-[#281314] border-[#EF4444]/40'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 font-mono text-sm text-white tabular-nums">
                    <span className="font-bold">
                      {tankFit.tanksNeeded} tanque{tankFit.tanksNeeded === 1 ? '' : 's'} · {tankFit.formattedDuration}
                    </span>
                    <span className="text-xs text-zinc-300">
                      {tankFit.totalCaldaL.toLocaleString('pt-BR')} L
                    </span>
                  </div>
                  {result && (
                    <p
                      className={`text-xs font-semibold ${
                        tankFit.fits ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      {tankFit.availableMinutes === 0
                        ? 'Sem janela contínua segura para encaixar esta aplicação.'
                        : tankFit.fits
                          ? `Cabe com folga de ${formatDurationMinutes(tankFit.marginMinutes)} em ${tankFit.windowLabel}.`
                          : `Faltam ${formatDurationMinutes(Math.abs(tankFit.marginMinutes))} — divida em etapas (${tankFit.windowLabel}).`}
                    </p>
                  )}
                </div>
              </section>

              {/* Calibração: Ponta, classe de gota, pressão e velocidade */}
              <section className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${surfaceClass}`}>
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-white font-[var(--font-display)]">
                    Ponta e gota
                  </h2>
                </div>
                <select
                  aria-label="Selecionar ponta de pulverização"
                  value={NOZZLE_PRESETS.find((p) => p.label === spraySetup.nozzle)?.label ?? 'custom'}
                  onChange={(e) => {
                    const found = NOZZLE_PRESETS.find((p) => p.label === e.target.value);
                    if (found) {
                      setSpraySetup((prev) => ({
                        ...prev,
                        nozzle: found.label,
                        dropletClass: found.dropletClass,
                        pressureBar: found.pressureBar,
                      }));
                    }
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-black/50 border border-white/15 px-3 text-sm text-white focus:border-[#4ADE80] focus:outline-none"
                >
                  {NOZZLE_PRESETS.map((p) => (
                    <option key={p.label} value={p.label} className="bg-[#0A100C]">
                      {p.label}
                    </option>
                  ))}
                  {!NOZZLE_PRESETS.some((p) => p.label === spraySetup.nozzle) && (
                    <option value="custom" className="bg-[#0A100C]">
                      {spraySetup.nozzle}
                    </option>
                  )}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label htmlFor="droplet-select" className="block text-[11px] text-zinc-400 mb-1">
                      Gota
                    </label>
                    <select
                      id="droplet-select"
                      value={spraySetup.dropletClass}
                      onChange={(e) =>
                        setSpraySetup((p) => ({ ...p, dropletClass: e.target.value as DropletClass }))
                      }
                      className="w-full min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-2 text-xs text-white focus:border-[#4ADE80] focus:outline-none"
                    >
                      {(Object.keys(DROPLET_CLASS_META) as DropletClass[]).map((k) => (
                        <option key={k} value={k} className="bg-[#0A100C]">
                          {DROPLET_CLASS_META[k].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="pressure-input" className="block text-[11px] text-zinc-400 mb-1">
                      Pressão (bar)
                    </label>
                    <input
                      id="pressure-input"
                      type="number"
                      min={0.5}
                      max={15}
                      step={0.5}
                      value={spraySetup.pressureBar}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v)) setSpraySetup((p) => ({ ...p, pressureBar: v }));
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-2 text-center font-mono text-sm text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="speed-input" className="block text-[11px] text-zinc-400 mb-1">
                      Veloc. (km/h)
                    </label>
                    <input
                      id="speed-input"
                      type="number"
                      min={2}
                      max={35}
                      step={1}
                      value={spraySetup.speedKmh}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!Number.isNaN(v)) setSpraySetup((p) => ({ ...p, speedKmh: v }));
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-black/50 border border-white/15 px-2 text-center font-mono text-sm text-white tabular-nums focus:border-[#4ADE80] focus:outline-none"
                    />
                  </div>
                </div>
                <p className="text-xs text-zinc-400">
                  {DROPLET_CLASS_META[spraySetup.dropletClass].riskNote}.
                </p>
              </section>

              {/* Receita por tanque (ordem de mistura + tanque parcial + custos) */}
              <TankRecipeCard
                fieldName={activeField.name}
                tankPlan={tankPlan}
                items={tankMix}
                stockItems={stockItems}
                onChangeItems={setTankMix}
                onChangeOpCost={(opCostPerHa) =>
                  setTankPlan((prev) => ({ ...prev, opCostPerHa }))
                }
                sunBoost={sunBoost}
              />
            </aside>

            {/* Coluna direita: Veredito acionável + Timeline + Mapa integrado */}
            <div className="lg:col-span-8 space-y-6">
              {/* Veredito principal */}
              {result ? (
                <section
                  className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${
                    sunBoost ? VERDICT_STYLE[result.current.status].cardSun : VERDICT_STYLE[result.current.status].card
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className={`flex items-center gap-2 text-sm font-bold tracking-wide ${VERDICT_STYLE[result.current.status].accentText}`}>
                        <VerdictIcon status={result.current.status} className="w-5 h-5 shrink-0" />
                        <span>{VERDICT_STYLE[result.current.status].badge}</span>
                        <span aria-hidden="true" className="text-white/40">·</span>
                        <span className="font-mono font-medium text-zinc-200 tabular-nums">
                          {formatDateTimeBr(result.evaluatedAt)}
                        </span>
                      </div>
                      <h2 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-white tracking-tight">
                        {VERDICT_STYLE[result.current.status].headline}
                      </h2>
                      <p className="text-sm sm:text-base text-zinc-100">
                        {result.current.status === 'IDEAL'
                          ? `Próxima janela contínua: ${formatWindowSummary(result)}`
                          : `Bloqueio principal: ${result.primaryBlocker}`}
                      </p>
                    </div>
                  </div>

                  {/* Alerta de abertura / fechamento de janela segura */}
                  {windowAlert && windowAlert.kind !== 'none' && (
                    <div
                      className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm ${
                        windowAlert.kind === 'opens_ideal'
                          ? 'bg-[#0F2417] border-[#22C55E]/45 text-[#BBF7D0]'
                          : 'bg-[#2B1F0A] border-[#F59E0B]/45 text-[#FDE68A]'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold text-white">{windowAlert.headline}</div>
                        <div>{windowAlert.detail}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleWindowAlerts()}
                        className="min-h-[38px] px-3 rounded-lg bg-black/45 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        {alertsEnabled ? (
                          <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Bell className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
                        )}
                        <span>{alertsEnabled ? 'Silenciar' : 'Avisar'}</span>
                      </button>
                    </div>
                  )}

                  {/* Alerta de deriva caso o vento aponte para uma área sensível */}
                  {driftAlerts.length > 0 && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[#341906] border border-[#F97316]/60 px-4 py-3 flex items-start gap-2.5 text-sm text-[#FED7AA]"
                    >
                      <ShieldAlert className="w-5 h-5 text-[#FB923C] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <strong className="text-white">Alerta de deriva ativo:</strong>{' '}
                        o vento atual está levando a nuvem de calda em direção a{' '}
                        <strong className="text-white">
                          {driftAlerts.map((a) => `${a.zone.name} (~${a.distanceM} m)`).join(', ')}
                        </strong>
                        . Ajuste a ponta ou aguarde o vento mudar de direção.
                      </div>
                    </div>
                  )}

                  {/* Próxima janela contínua segura */}
                  {result.current.status !== 'IDEAL' && (
                    <div className="rounded-xl bg-black/35 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-medium text-zinc-300">Próxima janela contínua</div>
                        <div className="font-mono text-base sm:text-lg font-bold text-white tabular-nums">
                          {formatWindowSummary(result)}
                        </div>
                      </div>
                      {(result.nextIdealWindow ?? result.nextUsableWindow) && (
                        <div className="text-xs sm:text-sm text-zinc-200 font-mono tabular-nums">
                          Vento{' '}
                          {formatPtNumber((result.nextIdealWindow ?? result.nextUsableWindow)!.avgWindKmh)}{' '}
                          km/h · UR mín. {(result.nextIdealWindow ?? result.nextUsableWindow)!.minHumidityPct}%
                          {' '}· ΔT máx. {formatPtNumber((result.nextIdealWindow ?? result.nextUsableWindow)!.maxDeltaT)}°C
                        </div>
                      )}
                    </div>
                  )}

                  {/* 5 indicadores do momento incluindo Delta T */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                        <Wind className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                        <span>Vento agora</span>
                      </div>
                      <div className="font-mono text-xl font-bold text-white mt-1 tabular-nums">
                        {formatPtNumber(result.current.windKmh)}
                        <span className="text-xs font-normal text-zinc-300 ml-1">km/h</span>
                      </div>
                      <div className="font-mono text-xs text-zinc-300 tabular-nums">
                        {degreesToCardinal(result.current.windDirDeg)} · raj. {formatPtNumber(result.current.gustKmh)}
                      </div>
                    </div>

                    <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                        <Droplets className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                        <span>Umidade</span>
                      </div>
                      <div className="font-mono text-xl font-bold text-white mt-1 tabular-nums">
                        {result.current.humidityPct}%
                      </div>
                      <div className="font-mono text-xs text-zinc-300 tabular-nums">
                        Mín. {params.minHumidityPct}%
                      </div>
                    </div>

                    <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                        <Thermometer className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                        <span>Temperatura</span>
                      </div>
                      <div className="font-mono text-xl font-bold text-white mt-1 tabular-nums">
                        {formatPtNumber(result.current.tempC)}°C
                      </div>
                      <div className="font-mono text-xs text-zinc-300 tabular-nums">
                        Máx. {params.maxTempC}°C
                      </div>
                    </div>

                    <div className="rounded-xl bg-black/35 border border-white/10 p-3.5">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                        <Gauge className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                        <span>Delta T (ΔT)</span>
                      </div>
                      <div className="font-mono text-xl font-bold text-white mt-1 tabular-nums">
                        {formatPtNumber(result.current.deltaT)}°C
                      </div>
                      <div
                        className={`text-xs font-medium ${
                          describeDeltaT(result.current.deltaT).tone === 'ok'
                            ? 'text-[#4ADE80]'
                            : describeDeltaT(result.current.deltaT).tone === 'warn'
                              ? 'text-[#FBBF24]'
                              : 'text-[#F87171]'
                        }`}
                      >
                        {describeDeltaT(result.current.deltaT).label}
                      </div>
                    </div>

                    <div className="rounded-xl bg-black/35 border border-white/10 p-3.5 col-span-2 sm:col-span-1">
                      <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                        <CloudRain className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                        <span>Chuva em {params.rainWindowHours}h</span>
                      </div>
                      <div className="font-mono text-xl font-bold text-white mt-1 tabular-nums">
                        {result.current.rainRiskInWindow.maxProbPct}%
                      </div>
                      <div className="font-mono text-xs text-zinc-300 tabular-nums">
                        {formatPtNumber(result.current.rainRiskInWindow.totalMm)} mm acum.
                      </div>
                    </div>
                  </div>

                  {/* Ações de campo: WhatsApp direto + Copiar + Registrar Aplicação + Prévia */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href={buildWhatsAppUrl(whatsappText)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] px-5 rounded-xl bg-white hover:bg-zinc-100 text-[#0A100C] text-sm font-bold flex items-center gap-2 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Enviar no WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleCopyWhatsApp}
                      className="min-h-[48px] px-4 rounded-xl border border-white/25 hover:border-white text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      {copiedWhatsApp ? (
                        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{copiedWhatsApp ? 'Copiado!' : 'Copiar texto'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowLogModal(true)}
                      className="min-h-[48px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Registrar aplicação feita</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowWhatsAppPreview((v) => !v)}
                      className="min-h-[48px] px-4 rounded-xl border border-white/25 hover:border-white text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      {showWhatsAppPreview ? 'Ocultar prévia' : 'Ver texto'}
                    </button>
                  </div>

                  {showWhatsAppPreview && (
                    <pre className="whitespace-pre-wrap rounded-xl bg-black/60 border border-white/15 p-4 font-mono text-xs sm:text-sm text-zinc-100 leading-relaxed select-all">
                      {whatsappText}
                    </pre>
                  )}
                </section>
              ) : weatherError ? (
                <section className={`rounded-2xl border border-[#F59E0B]/40 p-8 flex flex-col items-center justify-center text-center gap-4 min-h-[220px] ${surfaceClass}`}>
                  <AlertTriangle className="w-7 h-7 text-[#FBBF24]" aria-hidden="true" />
                  <div className="space-y-1 max-w-md">
                    <h2 className="font-[var(--font-display)] text-lg font-bold text-white">
                      Previsão real indisponível agora
                    </h2>
                    <p className="text-sm text-zinc-300">{weatherError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleEvaluate(undefined, undefined, undefined, false)}
                    className="min-h-[44px] px-5 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Tentar novamente</span>
                  </button>
                </section>
              ) : (
                <section className={`rounded-2xl border p-8 flex flex-col items-center justify-center text-center gap-3 min-h-[220px] ${surfaceClass}`}>
                  <Loader2 className="w-7 h-7 text-[#4ADE80] animate-spin" aria-hidden="true" />
                  <p className="text-sm text-zinc-200">Calculando previsão horária para {activeField.name}...</p>
                </section>
              )}

              {/* Previsão hora a hora */}
              {result && <TimelineStrip hours={result.hours} params={params} sunBoost={sunBoost} />}

              {/* Visão de 7 dias */}
              {sevenDaySummary.length > 0 && (
                <SevenDayForecast days={sevenDaySummary} sunBoost={sunBoost} />
              )}

              {/* Mapa compacto integrado no desktop */}
              <div className="hidden lg:block">
                <FieldMap
                  lat={currentLat}
                  lng={currentLng}
                  fieldName={activeField.name}
                  polygon={activeField.polygon}
                  areaHa={activeField.areaHa}
                  windKmh={result?.current.windKmh}
                  windDirDeg={result?.current.windDirDeg}
                  dropletClass={spraySetup.dropletClass}
                  status={result?.current.status}
                  sensitiveZones={sensitiveZones}
                  onAddSensitiveZone={handleAddSensitiveZone}
                  onDeleteSensitiveZone={handleDeleteSensitiveZone}
                  onSelectCoords={handleMapSelectCoords}
                  onSavePolygon={handleSavePolygon}
                  onClearPolygon={handleClearPolygon}
                  quotaExceeded={mapsQuotaExceeded}
                  sunBoost={sunBoost}
                />
              </div>
            </div>
          </div>
        )}

        {/* Aba TALHÕES: comparação lado a lado */}
        {activeTab === 'talhoes' && (
          <MultiFieldBoard
            fields={fields}
            selectedFieldId={selectedFieldId}
            params={params}
            dropletClass={spraySetup.dropletClass}
            sensitiveZones={sensitiveZones}
            sunBoost={sunBoost}
            onSelectFieldAndOpen={(fieldId) => {
              handleSelectField(fieldId);
              setActiveTab('painel');
              const target = fields.find((f) => f.id === fieldId);
              if (target) {
                void handleEvaluate({ lat: target.lat, lng: target.lng }, params, target, false);
              }
            }}
          />
        )}

        {/* Aba MAPA dedicada (desenhar contorno + áreas sensíveis + cone de deriva) */}
        {activeTab === 'mapa' && (
          <section className="space-y-4">
            <FieldMap
              lat={currentLat}
              lng={currentLng}
              fieldName={activeField.name}
              polygon={activeField.polygon}
              areaHa={activeField.areaHa}
              windKmh={result?.current.windKmh}
              windDirDeg={result?.current.windDirDeg}
              dropletClass={spraySetup.dropletClass}
              status={result?.current.status}
              sensitiveZones={sensitiveZones}
              onAddSensitiveZone={handleAddSensitiveZone}
              onDeleteSensitiveZone={handleDeleteSensitiveZone}
              onSelectCoords={handleMapSelectCoords}
              onSavePolygon={handleSavePolygon}
              onClearPolygon={handleClearPolygon}
              quotaExceeded={mapsQuotaExceeded}
              sunBoost={sunBoost}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-zinc-300">
                Ponto atual:{' '}
                <span className="font-mono text-white tabular-nums">
                  {currentLat.toFixed(5)}, {currentLng.toFixed(5)}
                </span>
                {activeField.areaHa ? (
                  <span className="ml-2 text-[#4ADE80] font-semibold font-mono tabular-nums">
                    · {formatPtNumber(activeField.areaHa)} ha
                  </span>
                ) : null}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {canManageFields && (
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="min-h-[48px] px-4 rounded-xl border border-white/20 hover:border-[#4ADE80] text-zinc-100 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                    <span>Importar KML</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('painel');
                    void handleEvaluate({ lat: currentLat, lng: currentLng });
                  }}
                  className="min-h-[48px] px-5 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Avaliar este ponto agora</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Aba REGISTROS: Caderno de Campo + Histórico de Consultas */}
        {activeTab === 'registros' && (
          <section className={`rounded-2xl border overflow-hidden ${surfaceClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 border-b border-white/10">
              {/* Alternador segmentado Caderno / Ordens / Estoque / Consultas */}
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/10">
                <button
                  type="button"
                  onClick={() => setRecordsTab('caderno')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    recordsTab === 'caderno'
                      ? 'bg-[#22C55E] text-[#051208]'
                      : 'text-zinc-200 hover:text-white'
                  }`}
                >
                  Caderno ({applications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRecordsTab('ordens')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    recordsTab === 'ordens'
                      ? 'bg-[#22C55E] text-[#051208]'
                      : 'text-zinc-200 hover:text-white'
                  }`}
                >
                  Ordens ({pendingOrdersCount})
                </button>
                <button
                  type="button"
                  onClick={() => setRecordsTab('estoque')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    recordsTab === 'estoque'
                      ? 'bg-[#22C55E] text-[#051208]'
                      : lowStockCount > 0
                        ? 'text-[#FBBF24] hover:text-white'
                        : 'text-zinc-200 hover:text-white'
                  }`}
                >
                  Estoque ({stockItems.length}
                  {lowStockCount > 0 ? ` · ${lowStockCount}!` : ''})
                </button>
                <button
                  type="button"
                  onClick={() => setRecordsTab('consultas')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    recordsTab === 'consultas'
                      ? 'bg-[#22C55E] text-[#051208]'
                      : 'text-zinc-200 hover:text-white'
                  }`}
                >
                  Consultas ({history.length})
                </button>
              </div>

              <div className="flex items-center gap-2">
                {recordsTab === 'caderno' ? (
                  <button
                    type="button"
                    onClick={() => setShowLogModal(true)}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] disabled:opacity-50 text-[#051208] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Novo registro</span>
                  </button>
                ) : recordsTab === 'consultas' && history.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setHistory([]);
                      showToast('Histórico limpo.');
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl border border-white/15 hover:border-red-400/60 text-xs font-semibold text-zinc-200 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    Limpar tudo
                  </button>
                ) : null}
              </div>
            </div>

            {recordsTab === 'caderno' ? (
              <LogbookSection
                records={applications}
                rateLHa={tankPlan.rateLHa}
                canDelete={canDeleteRecords}
                onNewRecord={() => setShowLogModal(true)}
                onExportCsv={handleExportCsv}
                onOpenReceipt={(rec) => setReceiptRecord(rec)}
                onDeleteRecord={handleDeleteApplication}
                hasResult
              />
            ) : recordsTab === 'ordens' ? (
              <WorkOrdersSection
                orders={workOrders}
                fields={fields}
                activeField={activeField}
                stockItems={stockItems}
                defaultAreaHa={tankPlan.areaHa}
                canManage={canManageFields}
                canDelete={canDeleteRecords}
                onCreateOrder={handleCreateWorkOrder}
                onAdvanceStatus={handleAdvanceWorkOrderStatus}
                onDeleteOrder={handleDeleteWorkOrder}
              />
            ) : recordsTab === 'estoque' ? (
              <StockSection
                items={stockItems}
                canManage={canManageFields}
                canDelete={canDeleteRecords}
                onSaveItem={handleSaveStockItem}
                onAdjustQuantity={handleAdjustStockQuantity}
                onDeleteItem={handleDeleteStockItem}
              />
            ) : history.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <History className="w-8 h-8 text-zinc-500 mx-auto" aria-hidden="true" />
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-white">Nenhuma consulta registrada</h3>
                  <p className="text-sm text-zinc-300 max-w-md mx-auto">
                    Cada vez que você tocar em "Avaliar janela agora", o resultado e os limites ficam salvos aqui para uso offline.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('painel')}
                  className="min-h-[44px] px-4 rounded-xl bg-[#22C55E] text-[#051208] text-sm font-bold cursor-pointer"
                >
                  Fazer primeira avaliação
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {history.map((entry) => {
                  const style = VERDICT_STYLE[entry.status];
                  return (
                    <li key={entry.id} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <VerdictIcon status={entry.status} className={`w-4 h-4 shrink-0 ${style.accentText}`} />
                          <span className={`text-xs font-bold ${style.accentText}`}>{style.badge}</span>
                          <span aria-hidden="true" className="text-zinc-500">·</span>
                          <span className="text-sm font-semibold text-white truncate">{entry.fieldName}</span>
                          <span aria-hidden="true" className="text-zinc-500">·</span>
                          <span className="font-mono text-xs text-zinc-400 tabular-nums">
                            {formatDateTimeBr(entry.evaluatedAt)}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-zinc-200">
                          {entry.status === 'IDEAL' ? entry.nextWindowText : entry.primaryBlocker}
                        </p>
                        <p className="font-mono text-xs text-zinc-400 tabular-nums">
                          {entry.lat.toFixed(4)}, {entry.lng.toFixed(4)} · ΔT {formatPtNumber(entry.deltaT ?? 0)}°C · vento ≤{entry.params.maxWindKmh} km/h · UR ≥{entry.params.minHumidityPct}%
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReloadHistory(entry)}
                          className="min-h-[42px] px-3.5 rounded-xl border border-white/15 hover:border-[#4ADE80] text-xs font-semibold text-white transition-colors cursor-pointer"
                        >
                          Reavaliar
                        </button>
                        <button
                          type="button"
                          aria-label="Excluir registro do histórico"
                          onClick={() => setHistory((prev) => prev.filter((item) => item.id !== entry.id))}
                          className="min-h-[42px] min-w-[42px] rounded-xl border border-white/15 hover:border-red-400/50 text-zinc-300 hover:text-red-300 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
        {/* Aba EQUIPE: Login com Google + Fazendas compartilhadas */}
        {activeTab === 'equipe' && (
          <TeamPanel
            user={cloudUser}
            farmLinks={farmLinks}
            activeFarmId={activeFarmId}
            cloudSyncing={cloudSyncing}
            sunBoost={sunBoost}
            onSignIn={handleCloudSignIn}
            onSignOut={handleCloudSignOut}
            onPushLocalToCloud={handlePushLocalToCloud}
            onSelectScope={(farmId) => setActiveFarmId(farmId)}
            onToast={showToast}
          />
        )}
      </main>

      {/* Rodapé discreto com aviso técnico e acesso a planos / termos */}
      <footer className="no-print max-w-7xl w-full mx-auto px-4 sm:px-6 pt-8 pb-4">
        <div className="border-t border-white/10 pt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
          <p className="max-w-2xl leading-relaxed">
            <strong className="text-zinc-200">Núcleo360</strong> · Apoio à decisão de pulverização. A previsão não substitui a bula nem a conferência de vento e umidade no talhão.
          </p>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowLanding(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="font-semibold text-zinc-300 hover:text-[#4ADE80] transition-colors cursor-pointer"
            >
              Apresentação
            </button>
            <button
              type="button"
              onClick={() => setInfoModalTab('planos')}
              className="font-semibold text-zinc-300 hover:text-[#4ADE80] transition-colors cursor-pointer"
            >
              Planos
            </button>
            <button
              type="button"
              onClick={() => setInfoModalTab('termos')}
              className="font-semibold text-zinc-300 hover:text-[#4ADE80] transition-colors cursor-pointer"
            >
              Aviso técnico
            </button>
          </div>
        </div>
      </footer>

      {/* Modal de registro de aplicação no caderno de campo */}
      {showLogModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-modal-title"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-white/15 bg-[#101813] p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 id="log-modal-title" className="font-[var(--font-display)] text-lg font-bold text-white">
                  Registrar aplicação feita
                </h2>
                <p className="text-xs text-zinc-300">
                  Sem medição no local, o registro usa a previsão desta hora e avisa isso no comprovante.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar janela"
                onClick={() => setShowLogModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-white/15 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl bg-black/40 border border-white/10 p-3 font-mono text-xs text-zinc-200 tabular-nums">
              {(() => {
                const hour = result?.hours.find((h) => h.isoTime === currentHourKey());
                return hour
                  ? `${activeField.name} · Previsão: vento ${formatPtNumber(hour.windKmh)} km/h · UR ${hour.humidityPct}% · ${formatPtNumber(hour.tempC)}°C · ΔT ${formatPtNumber(hour.deltaT)}°C`
                  : `${activeField.name} · Sem previsão para agora. Informe o clima medido abaixo.`;
              })()}
            </div>

            <form onSubmit={handleSaveApplicationLog} className="space-y-3">
              <fieldset>
                <legend className="block text-xs font-medium text-zinc-300 mb-1">Clima medido no local</legend>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    ['log-wind', 'Vento km/h', logWind, setLogWind],
                    ['log-humidity', 'Umidade %', logHumidity, setLogHumidity],
                    ['log-temp', 'Temp. °C', logTemp, setLogTemp],
                  ] as const).map(([id, label, value, setValue]) => (
                    <input
                      key={id}
                      id={id}
                      type="text"
                      inputMode="decimal"
                      aria-label={`${label} medido no local`}
                      placeholder={label}
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      className="w-full min-w-0 min-h-[46px] rounded-xl bg-black/50 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                    />
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="log-product" className="block text-xs font-medium text-zinc-300 mb-1">
                  Produto aplicado *
                </label>
                <input
                  id="log-product"
                  list={stockItems.length > 0 ? 'log-stock-options' : undefined}
                  type="text"
                  required
                  placeholder="Ex.: Glifosato 480 ou Fungicida triazol"
                  value={logProduct}
                  onChange={(e) => setLogProduct(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl bg-black/50 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                />
                {stockItems.length > 0 && (
                  <datalist id="log-stock-options">
                    {stockItems.map((s) => (
                      <option key={s.id} value={s.name} />
                    ))}
                  </datalist>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="log-dose" className="block text-xs font-medium text-zinc-300 mb-1">
                    Dose
                  </label>
                  <input
                    id="log-dose"
                    type="text"
                    placeholder="Ex.: 2,5 L/ha"
                    value={logDose}
                    onChange={(e) => setLogDose(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl bg-black/50 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="log-operator" className="block text-xs font-medium text-zinc-300 mb-1">
                    Operador / tratorista
                  </label>
                  <input
                    id="log-operator"
                    type="text"
                    placeholder="Nome"
                    value={logOperator}
                    onChange={(e) => setLogOperator(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl bg-black/50 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="log-notes" className="block text-xs font-medium text-zinc-300 mb-1">
                  Observações (opcional)
                </label>
                <textarea
                  id="log-notes"
                  rows={2}
                  maxLength={190}
                  placeholder="Ex.: ponta leque 11002, pressão 3 bar, vento constante..."
                  value={logNotes}
                  onChange={(e) => setLogNotes(e.target.value)}
                  className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="min-h-[46px] px-4 rounded-xl border border-white/15 text-sm font-semibold text-zinc-200 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[46px] px-5 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-sm font-bold cursor-pointer"
                >
                  Salvar no caderno
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de comprovante imprimível em PDF */}
      {receiptRecord && (
        <PrintReceiptModal record={receiptRecord} onClose={() => setReceiptRecord(null)} />
      )}

      {/* Modal de importação KML / GeoJSON */}
      {showImportModal && (
        <ImportBoundaryModal
          defaultFarm={activeField.farm}
          onImport={handleImportFields}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {/* Modal de planos e aviso técnico */}
      {infoModalTab && (
        <InfoModal initialTab={infoModalTab} onClose={() => setInfoModalTab(null)} />
      )}

      {/* Navegação inferior mobile compacta (5 itens) */}
      <nav
        aria-label="Navegação principal"
        className={`no-print md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 backdrop-blur-md ${sunBoost ? 'bg-black/95' : 'bg-[#0A100C]/95'}`}
      >
        <div className="grid grid-cols-5 h-15">
          {([
            { id: 'painel', label: 'Painel', Icon: LayoutGrid },
            { id: 'talhoes', label: 'Talhões', Icon: Columns3 },
            { id: 'mapa', label: 'Mapa', Icon: MapPin },
            { id: 'registros', label: 'Registros', Icon: ClipboardCheck },
            { id: 'equipe', label: 'Equipe', Icon: Users },
          ] as const).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active ? 'text-[#4ADE80]' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
