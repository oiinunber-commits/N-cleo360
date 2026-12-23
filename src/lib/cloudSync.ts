import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentReference,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, sanitizeDocId } from './firebase';
import type {
  ApplicationRecord,
  DropletClass,
  FieldPreset,
  MixFormulation,
  SensitiveZone,
  SensitiveZoneKind,
  StockItem,
  StockUnit,
  WeatherSource,
  WindowStatus,
  WorkOrder,
  WorkOrderStatus,
} from './spraying';

export type FarmRole = 'dono' | 'agronomo' | 'operador';

export interface FarmLink {
  farmId: string;
  farmName: string;
  role: FarmRole;
  joinedAt?: string;
}

export interface FarmMember {
  userId: string;
  farmId: string;
  displayName: string;
  email: string;
  role: FarmRole;
}

export interface FarmDetails {
  farmId: string;
  ownerId: string;
  name: string;
  inviteCode: string;
}

const clampStr = (value: string, maxLen: number, fallback = ''): string => {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
};

const clampNum = (value: number, min: number, max: number, fallback: number): number => {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
};

function sanitizePolygon(polygon?: { lat: number; lng: number }[]) {
  if (!polygon || polygon.length === 0) return [];
  return polygon.slice(0, 25).map((p) => ({
    lat: clampNum(Number(p.lat), -90, 90, 0),
    lng: clampNum(Number(p.lng), -180, 180, 0),
  }));
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'N360';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function scopeBase(ownerId: string, farmId: string | null): ['users' | 'farms', string] {
  return farmId ? ['farms', sanitizeDocId(farmId)] : ['users', sanitizeDocId(ownerId)];
}

/**
 * O documento já está neste aparelho? Consulta só o cache local, para que a gravação
 * entre na fila na hora, mesmo sem internet.
 */
async function isKnownDoc(ref: DocumentReference): Promise<boolean> {
  try {
    return (await getDocFromCache(ref)).exists();
  } catch {
    return false;
  }
}

/** Cria na nuvem só os itens locais que este aparelho ainda não conhece por lá. */
export async function seedPersonalData(
  ownerId: string,
  data: {
    fields: FieldPreset[];
    zones: SensitiveZone[];
    orders: WorkOrder[];
    stock: StockItem[];
  },
): Promise<void> {
  const uid = sanitizeDocId(ownerId);
  const missing = async (col: string, id: string) =>
    !(await isKnownDoc(doc(db, 'users', uid, col, sanitizeDocId(id))));
  const send = (task: Promise<void>) => void task.catch(() => {});
  for (const f of data.fields) if (await missing('fields', f.id)) send(upsertCloudField(ownerId, f));
  for (const z of data.zones) {
    if (await missing('sensitiveZones', z.id)) send(upsertCloudSensitiveZone(ownerId, z));
  }
  for (const o of data.orders) if (await missing('workOrders', o.id)) send(upsertCloudWorkOrder(ownerId, o));
  for (const s of data.stock) if (await missing('stockItems', s.id)) send(upsertCloudStockItem(ownerId, s));
  // Dá tempo de as gravações acima entrarem na fila local antes de ouvir a nuvem
  await new Promise((resolve) => setTimeout(resolve, 150));
}

export async function upsertCloudField(
  ownerId: string,
  field: FieldPreset,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(field.id);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/fields/${docId}`;
  const ref = doc(db, rootCol, rootId, 'fields', docId);

  const payload: Record<string, unknown> = {
    ownerId,
    name: clampStr(field.name, 80, 'Talhão'),
    farm: clampStr(field.farm, 80, 'Paragominas - PA'),
    lat: clampNum(Number(field.lat), -90, 90, -2.9988),
    lng: clampNum(Number(field.lng), -180, 180, -47.3526),
    updatedAt: serverTimestamp(),
  };

  if (field.areaHa !== undefined && Number.isFinite(field.areaHa)) {
    payload.areaHa = clampNum(Number(field.areaHa), 0, 100000, 0);
  }
  if (field.notes !== undefined) {
    payload.notes = clampStr(field.notes, 240, '');
  }
  if (field.polygon !== undefined && field.polygon.length > 0) {
    payload.polygon = sanitizePolygon(field.polygon);
  }

  try {
    if (await isKnownDoc(ref)) {
      const updatePayload: Record<string, unknown> = { ...payload };
      delete updatePayload.ownerId;
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudField(
  ownerId: string,
  fieldId: string,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(fieldId);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/fields/${docId}`;
  try {
    await deleteDoc(doc(db, rootCol, rootId, 'fields', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudSensitiveZone(
  ownerId: string,
  zone: SensitiveZone,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(zone.id);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/sensitiveZones/${docId}`;
  const ref = doc(db, rootCol, rootId, 'sensitiveZones', docId);

  const payload = {
    ownerId,
    name: clampStr(zone.name, 80, 'Área sensível'),
    kind: zone.kind,
    lat: clampNum(Number(zone.lat), -90, 90, -2.9988),
    lng: clampNum(Number(zone.lng), -180, 180, -47.3526),
    radiusM: clampNum(Math.round(Number(zone.radiusM)), 50, 5000, 200),
    updatedAt: serverTimestamp(),
  };

  try {
    if (await isKnownDoc(ref)) {
      await updateDoc(ref, {
        name: payload.name,
        kind: payload.kind,
        lat: payload.lat,
        lng: payload.lng,
        radiusM: payload.radiusM,
        updatedAt: payload.updatedAt,
      });
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSensitiveZone(
  ownerId: string,
  zoneId: string,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(zoneId);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/sensitiveZones/${docId}`;
  try {
    await deleteDoc(doc(db, rootCol, rootId, 'sensitiveZones', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCloudApplication(
  ownerId: string,
  record: ApplicationRecord,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(record.id);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/applications/${docId}`;
  const ref = doc(db, rootCol, rootId, 'applications', docId);

  const payload: Record<string, unknown> = {
    ownerId,
    fieldName: clampStr(record.fieldName, 80, 'Talhão'),
    farmName: clampStr(record.farmName, 80, 'Paragominas - PA'),
    lat: clampNum(Number(record.lat), -90, 90, -2.9988),
    lng: clampNum(Number(record.lng), -180, 180, -47.3526),
    areaHa: clampNum(Number(record.areaHa), 0, 100000, 0),
    operation: clampStr(record.operation, 40, 'Personalizado'),
    product: clampStr(record.product, 120, 'Produto'),
    dose: clampStr(record.dose, 60, ''),
    operator: clampStr(record.operator, 80, ''),
    notes: clampStr(record.notes, 300, ''),
    status: record.status,
    windKmh: clampNum(Number(record.windKmh), 0, 250, 0),
    gustKmh: clampNum(Number(record.gustKmh), 0, 300, 0),
    windDirDeg: clampNum(Number(record.windDirDeg), 0, 360, 0),
    humidityPct: clampNum(Number(record.humidityPct), 0, 100, 0),
    tempC: clampNum(Number(record.tempC), -20, 70, 25),
    deltaT: clampNum(Number(record.deltaT), 0, 40, 5),
    rainProbPct: clampNum(Number(record.rainProbPct), 0, 100, 0),
    source: record.source,
    recordedAt: clampStr(record.recordedAt, 40, new Date().toISOString()),
    createdAt: serverTimestamp(),
  };

  if (record.nozzle) payload.nozzle = clampStr(record.nozzle, 60, '');
  if (record.dropletClass) payload.dropletClass = record.dropletClass;
  if (record.pressureBar !== undefined && Number.isFinite(record.pressureBar)) {
    payload.pressureBar = clampNum(Number(record.pressureBar), 0, 30, 3);
  }
  if (record.speedKmh !== undefined && Number.isFinite(record.speedKmh)) {
    payload.speedKmh = clampNum(Number(record.speedKmh), 0, 60, 12);
  }
  if (record.costPerHa !== undefined && Number.isFinite(record.costPerHa)) {
    payload.costPerHa = clampNum(Number(record.costPerHa), 0, 100000, 0);
  }
  if (record.totalCost !== undefined && Number.isFinite(record.totalCost)) {
    payload.totalCost = clampNum(Number(record.totalCost), 0, 100000000, 0);
  }

  try {
    const cached = await getDocFromCache(ref).catch(() => null);
    if (cached?.exists() && !cached.metadata.hasPendingWrites) return;
    // Só resolve quando o servidor confirma; sem internet, fica na fila do aparelho
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudApplication(
  ownerId: string,
  appId: string,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(appId);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/applications/${docId}`;
  try {
    await deleteDoc(doc(db, rootCol, rootId, 'applications', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudWorkOrder(
  ownerId: string,
  order: WorkOrder,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(order.id);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/workOrders/${docId}`;
  const ref = doc(db, rootCol, rootId, 'workOrders', docId);

  const payload: Record<string, unknown> = {
    ownerId,
    fieldName: clampStr(order.fieldName, 80, 'Talhão'),
    operation: clampStr(order.operation, 40, 'Pulverização'),
    product: clampStr(order.product, 120, 'Produto'),
    dose: clampStr(order.dose, 60, ''),
    areaHa: clampNum(Number(order.areaHa), 0, 100000, 0),
    assignee: clampStr(order.assignee, 80, ''),
    scheduledFor: clampStr(order.scheduledFor, 40, ''),
    notes: clampStr(order.notes, 300, ''),
    status: order.status,
    updatedAt: serverTimestamp(),
  };
  if (order.completedAt) {
    payload.completedAt = clampStr(order.completedAt, 40, '');
  }

  try {
    if (await isKnownDoc(ref)) {
      const updatePayload: Record<string, unknown> = { ...payload };
      delete updatePayload.ownerId;
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudWorkOrderStatus(
  ownerId: string,
  orderId: string,
  status: WorkOrderStatus,
  completedAt: string | undefined,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(orderId);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/workOrders/${docId}`;
  const ref = doc(db, rootCol, rootId, 'workOrders', docId);
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (completedAt) payload.completedAt = clampStr(completedAt, 40, '');

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudWorkOrder(
  ownerId: string,
  orderId: string,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(orderId);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/workOrders/${docId}`;
  try {
    await deleteDoc(doc(db, rootCol, rootId, 'workOrders', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCloudStockItem(
  ownerId: string,
  item: StockItem,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(item.id);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/stockItems/${docId}`;
  const ref = doc(db, rootCol, rootId, 'stockItems', docId);

  const payload: Record<string, unknown> = {
    ownerId,
    name: clampStr(item.name, 80, 'Produto'),
    quantity: clampNum(Number(item.quantity), 0, 1000000, 0),
    unit: item.unit,
    minAlert: clampNum(Number(item.minAlert), 0, 1000000, 0),
    pricePerUnit: clampNum(Number(item.pricePerUnit), 0, 100000, 0),
    updatedAt: serverTimestamp(),
  };
  if (item.formulation) {
    payload.formulation = item.formulation;
  }

  try {
    if (await isKnownDoc(ref)) {
      const updatePayload: Record<string, unknown> = { ...payload };
      delete updatePayload.ownerId;
      await updateDoc(ref, updatePayload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deductCloudStockQuantity(
  ownerId: string,
  itemId: string,
  nextQuantity: number,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(itemId);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/stockItems/${docId}`;
  const ref = doc(db, rootCol, rootId, 'stockItems', docId);
  try {
    await updateDoc(ref, {
      quantity: clampNum(Number(nextQuantity), 0, 1000000, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudStockItem(
  ownerId: string,
  itemId: string,
  farmId: string | null = null,
): Promise<void> {
  const docId = sanitizeDocId(itemId);
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const path = `${rootCol}/${rootId}/stockItems/${docId}`;
  try {
    await deleteDoc(doc(db, rootCol, rootId, 'stockItems', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Cria uma fazenda compartilhada e define o criador como 'dono'. */
export async function createSharedFarm(
  user: { uid: string; displayName: string | null; email: string | null },
  farmName: string,
): Promise<FarmDetails> {
  const cleanName = clampStr(farmName, 80, 'Fazenda');
  const farmId = sanitizeDocId(`farm-${Date.now()}-${Math.floor(Math.random() * 999)}`);
  const inviteCode = generateInviteCode();

  try {
    await setDoc(doc(db, 'farms', farmId), {
      ownerId: user.uid,
      name: cleanName,
      inviteCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'farms', farmId, 'members', user.uid), {
      farmId,
      userId: user.uid,
      displayName: clampStr(user.displayName ?? user.email ?? 'Dono', 80, 'Dono'),
      email: clampStr(user.email ?? 'usuario@local', 120, 'usuario@local'),
      role: 'dono',
      joinedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'farmInvites', inviteCode), {
      farmId,
      ownerId: user.uid,
      farmName: cleanName,
      defaultRole: 'operador',
      createdAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', user.uid, 'farmLinks', farmId), {
      ownerId: user.uid,
      farmId,
      farmName: cleanName,
      role: 'dono',
      joinedAt: serverTimestamp(),
    });

    return { farmId, ownerId: user.uid, name: cleanName, inviteCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `farms/${farmId}`);
  }
}

/** Gera um novo código de convite com papel escolhido (agronomo ou operador). */
export async function createFarmInviteCode(
  ownerId: string,
  farmId: string,
  farmName: string,
  role: 'agronomo' | 'operador',
): Promise<string> {
  const code = generateInviteCode();
  const path = `farmInvites/${code}`;
  try {
    await setDoc(doc(db, 'farmInvites', code), {
      farmId: sanitizeDocId(farmId),
      ownerId,
      farmName: clampStr(farmName, 80, 'Fazenda'),
      defaultRole: role,
      createdAt: serverTimestamp(),
    });
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/** Entra em uma fazenda compartilhada usando um código de convite válido. */
export async function joinFarmByInviteCode(
  user: { uid: string; displayName: string | null; email: string | null },
  rawCode: string,
): Promise<FarmLink> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (code.length < 6 || code.length > 16) {
    throw new Error('Código de convite inválido.');
  }
  const inviteRef = doc(db, 'farmInvites', code);
  try {
    const inviteSnap = await getDoc(inviteRef);
    if (!inviteSnap.exists()) {
      throw new Error('Convite não encontrado.');
    }
    const invite = inviteSnap.data();
    const farmId = String(invite.farmId);
    const farmName = String(invite.farmName ?? 'Fazenda');
    const role = (invite.defaultRole as 'agronomo' | 'operador') ?? 'operador';

    const memberRef = doc(db, 'farms', farmId, 'members', user.uid);
    const existingMember = await getDoc(memberRef);
    if (!existingMember.exists()) {
      await setDoc(memberRef, {
        farmId,
        userId: user.uid,
        displayName: clampStr(user.displayName ?? user.email ?? 'Membro', 80, 'Membro'),
        email: clampStr(user.email ?? 'usuario@local', 120, 'usuario@local'),
        role,
        inviteCode: code,
        joinedAt: serverTimestamp(),
      });
    }

    const linkRef = doc(db, 'users', user.uid, 'farmLinks', farmId);
    const existingLink = await getDoc(linkRef);
    if (!existingLink.exists()) {
      await setDoc(linkRef, {
        ownerId: user.uid,
        farmId,
        farmName: clampStr(farmName, 80, 'Fazenda'),
        role: existingMember.exists() ? (existingMember.data().role as FarmRole) : role,
        joinedAt: serverTimestamp(),
      });
    }

    return {
      farmId,
      farmName,
      role: existingMember.exists() ? (existingMember.data().role as FarmRole) : role,
    };
  } catch (error) {
    if (error instanceof Error && (error.message === 'Convite não encontrado.' || error.message === 'Código de convite inválido.')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `farmInvites/${code}`);
  }
}

export async function fetchFarmDetails(farmId: string): Promise<FarmDetails | null> {
  const path = `farms/${farmId}`;
  try {
    const snap = await getDoc(doc(db, 'farms', sanitizeDocId(farmId)));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      farmId: snap.id,
      ownerId: String(d.ownerId),
      name: String(d.name ?? 'Fazenda'),
      inviteCode: String(d.inviteCode ?? ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchFarmMembers(farmId: string): Promise<FarmMember[]> {
  const path = `farms/${farmId}/members`;
  try {
    const q = query(collection(db, 'farms', sanitizeDocId(farmId), 'members'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        userId: String(data.userId ?? d.id),
        farmId: String(data.farmId ?? farmId),
        displayName: String(data.displayName ?? 'Membro'),
        email: String(data.email ?? ''),
        role: (data.role as FarmRole) ?? 'operador',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateFarmMemberRole(
  farmId: string,
  memberUid: string,
  nextRole: 'agronomo' | 'operador',
): Promise<void> {
  const path = `farms/${farmId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'farms', sanitizeDocId(farmId), 'members', sanitizeDocId(memberUid)), {
      role: nextRole,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFarmMember(farmId: string, memberUid: string): Promise<void> {
  const path = `farms/${farmId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'farms', sanitizeDocId(farmId), 'members', sanitizeDocId(memberUid)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserFarmLinks(
  ownerId: string,
  onLinks: (links: FarmLink[]) => void,
  onError: (msg: string) => void,
): () => void {
  const path = `users/${ownerId}/farmLinks`;
  return onSnapshot(
    query(collection(db, 'users', ownerId, 'farmLinks'), where('ownerId', '==', ownerId), limit(20)),
    (snapshot) => {
      const links: FarmLink[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          farmId: String(data.farmId ?? d.id),
          farmName: String(data.farmName ?? 'Fazenda'),
          role: (data.role as FarmRole) ?? 'operador',
        };
      });
      onLinks(links);
    },
    (error) => {
      onError('Falha ao carregar fazendas da equipe.');
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    },
  );
}

export function subscribeScopedCloudData(
  ownerId: string,
  farmId: string | null,
  callbacks: {
    onFields: (fields: FieldPreset[]) => void;
    onZones: (zones: SensitiveZone[]) => void;
    onApplications: (records: ApplicationRecord[]) => void;
    onWorkOrders?: (orders: WorkOrder[]) => void;
    onStockItems?: (items: StockItem[]) => void;
    onError: (message: string) => void;
  },
): () => void {
  const [rootCol, rootId] = scopeBase(ownerId, farmId);
  const fieldsPath = `${rootCol}/${rootId}/fields`;
  const zonesPath = `${rootCol}/${rootId}/sensitiveZones`;
  const appsPath = `${rootCol}/${rootId}/applications`;
  const ordersPath = `${rootCol}/${rootId}/workOrders`;
  const stockPath = `${rootCol}/${rootId}/stockItems`;

  const fieldsQuery = farmId
    ? query(collection(db, rootCol, rootId, 'fields'), limit(500))
    : query(collection(db, rootCol, rootId, 'fields'), where('ownerId', '==', ownerId), limit(500));
  const zonesQuery = farmId
    ? query(collection(db, rootCol, rootId, 'sensitiveZones'), limit(500))
    : query(collection(db, rootCol, rootId, 'sensitiveZones'), where('ownerId', '==', ownerId), limit(500));
  const appsQuery = farmId
    ? query(collection(db, rootCol, rootId, 'applications'))
    : query(collection(db, rootCol, rootId, 'applications'), where('ownerId', '==', ownerId));
  const ordersQuery = farmId
    ? query(collection(db, rootCol, rootId, 'workOrders'), limit(500))
    : query(collection(db, rootCol, rootId, 'workOrders'), where('ownerId', '==', ownerId), limit(500));
  const stockQuery = farmId
    ? query(collection(db, rootCol, rootId, 'stockItems'), limit(500))
    : query(collection(db, rootCol, rootId, 'stockItems'), where('ownerId', '==', ownerId), limit(500));

  const unsubFields = onSnapshot(
    fieldsQuery,
    (snapshot) => {
      // Cache vazio sem internet não significa que a nuvem está vazia
      if (snapshot.empty && snapshot.metadata.fromCache) return;
      const list: FieldPreset[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? 'Talhão'),
          farm: String(data.farm ?? 'Paragominas - PA'),
          lat: Number(data.lat ?? -2.9988),
          lng: Number(data.lng ?? -47.3526),
          areaHa: typeof data.areaHa === 'number' ? data.areaHa : undefined,
          notes: typeof data.notes === 'string' ? data.notes : undefined,
          polygon: Array.isArray(data.polygon) ? data.polygon : undefined,
          isCustom: true,
        };
      });
      callbacks.onFields(list);
    },
    (error) => {
      callbacks.onError('Falha ao sincronizar talhões na nuvem.');
      try {
        handleFirestoreError(error, OperationType.LIST, fieldsPath);
      } catch {
        // Logged via handleFirestoreError
      }
    },
  );

  const unsubZones = onSnapshot(
    zonesQuery,
    (snapshot) => {
      // Cache vazio sem internet não significa que a nuvem está vazia
      if (snapshot.empty && snapshot.metadata.fromCache) return;
      const list: SensitiveZone[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? 'Área sensível'),
          kind: (data.kind as SensitiveZoneKind) ?? 'outro',
          lat: Number(data.lat ?? -2.9988),
          lng: Number(data.lng ?? -47.3526),
          radiusM: Number(data.radiusM ?? 200),
        };
      });
      callbacks.onZones(list);
    },
    (error) => {
      callbacks.onError('Falha ao sincronizar áreas sensíveis.');
      try {
        handleFirestoreError(error, OperationType.LIST, zonesPath);
      } catch {
        // Logged via handleFirestoreError
      }
    },
  );

  const unsubApps = onSnapshot(
    appsQuery,
    (snapshot) => {
      // Cache vazio sem internet não significa que a nuvem está vazia
      if (snapshot.empty && snapshot.metadata.fromCache) return;
      const list: ApplicationRecord[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            recordedAt: String(data.recordedAt ?? new Date().toISOString()),
            fieldName: String(data.fieldName ?? 'Talhão'),
            farmName: String(data.farmName ?? 'Paragominas - PA'),
            lat: Number(data.lat ?? -2.9988),
            lng: Number(data.lng ?? -47.3526),
            areaHa: Number(data.areaHa ?? 0),
            operation: String(data.operation ?? 'Personalizado'),
            product: String(data.product ?? ''),
            dose: String(data.dose ?? ''),
            operator: String(data.operator ?? ''),
            notes: String(data.notes ?? ''),
            status: (data.status as WindowStatus) ?? 'IDEAL',
            windKmh: Number(data.windKmh ?? 0),
            gustKmh: Number(data.gustKmh ?? 0),
            windDirDeg: Number(data.windDirDeg ?? 0),
            humidityPct: Number(data.humidityPct ?? 0),
            tempC: Number(data.tempC ?? 25),
            deltaT: Number(data.deltaT ?? 5),
            rainProbPct: Number(data.rainProbPct ?? 0),
            source: (data.source as WeatherSource) ?? 'live',
            nozzle: typeof data.nozzle === 'string' ? data.nozzle : undefined,
            dropletClass: data.dropletClass as DropletClass | undefined,
            pressureBar: typeof data.pressureBar === 'number' ? data.pressureBar : undefined,
            speedKmh: typeof data.speedKmh === 'number' ? data.speedKmh : undefined,
            costPerHa: typeof data.costPerHa === 'number' ? data.costPerHa : undefined,
            totalCost: typeof data.totalCost === 'number' ? data.totalCost : undefined,
          };
        })
        .sort((a, b) => (a.recordedAt < b.recordedAt ? 1 : -1));
      callbacks.onApplications(list);
    },
    (error) => {
      callbacks.onError('Falha ao sincronizar caderno de campo.');
      try {
        handleFirestoreError(error, OperationType.LIST, appsPath);
      } catch {
        // Logged via handleFirestoreError
      }
    },
  );

  const unsubOrders = callbacks.onWorkOrders
    ? onSnapshot(
        ordersQuery,
        (snapshot) => {
          // Cache vazio sem internet não significa que a nuvem está vazia
          if (snapshot.empty && snapshot.metadata.fromCache) return;
          const list: WorkOrder[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              fieldName: String(data.fieldName ?? 'Talhão'),
              operation: String(data.operation ?? 'Pulverização'),
              product: String(data.product ?? ''),
              dose: String(data.dose ?? ''),
              areaHa: Number(data.areaHa ?? 0),
              assignee: String(data.assignee ?? ''),
              scheduledFor: String(data.scheduledFor ?? ''),
              notes: String(data.notes ?? ''),
              status: (data.status as WorkOrderStatus) ?? 'pendente',
              completedAt: typeof data.completedAt === 'string' ? data.completedAt : undefined,
            };
          });
          callbacks.onWorkOrders?.(list);
        },
        (error) => {
          callbacks.onError('Falha ao sincronizar ordens de serviço.');
          try {
            handleFirestoreError(error, OperationType.LIST, ordersPath);
          } catch {
            // Logged via handleFirestoreError
          }
        },
      )
    : () => {};

  const unsubStock = callbacks.onStockItems
    ? onSnapshot(
        stockQuery,
        (snapshot) => {
          // Cache vazio sem internet não significa que a nuvem está vazia
          if (snapshot.empty && snapshot.metadata.fromCache) return;
          const list: StockItem[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name ?? 'Produto'),
              quantity: Number(data.quantity ?? 0),
              unit: (data.unit as StockUnit) ?? 'L',
              minAlert: Number(data.minAlert ?? 0),
              pricePerUnit: Number(data.pricePerUnit ?? 0),
              formulation: data.formulation as MixFormulation | undefined,
            };
          });
          callbacks.onStockItems?.(list);
        },
        (error) => {
          callbacks.onError('Falha ao sincronizar estoque de defensivos.');
          try {
            handleFirestoreError(error, OperationType.LIST, stockPath);
          } catch {
            // Logged via handleFirestoreError
          }
        },
      )
    : () => {};

  return () => {
    unsubFields();
    unsubZones();
    unsubApps();
    unsubOrders();
    unsubStock();
  };
}
