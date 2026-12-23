import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  Trash2,
  UploadCloud,
  Users,
} from 'lucide-react';
import type { FarmDetails, FarmLink, FarmMember, FarmRole } from '../lib/cloudSync';
import {
  createFarmInviteCode,
  createSharedFarm,
  fetchFarmDetails,
  fetchFarmMembers,
  joinFarmByInviteCode,
  removeFarmMember,
  updateFarmMemberRole,
} from '../lib/cloudSync';

interface TeamPanelProps {
  user: User | null;
  farmLinks: FarmLink[];
  activeFarmId: string | null;
  cloudSyncing: boolean;
  sunBoost: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onPushLocalToCloud: () => Promise<void>;
  onSelectScope: (farmId: string | null) => void;
  onToast: (msg: string) => void;
}

const ROLE_LABELS: Record<FarmRole, string> = {
  dono: 'Dono',
  agronomo: 'Agrônomo',
  operador: 'Operador',
};

function GoogleLogoMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export function TeamPanel({
  user,
  farmLinks,
  activeFarmId,
  cloudSyncing,
  sunBoost,
  onSignIn,
  onSignOut,
  onPushLocalToCloud,
  onSelectScope,
  onToast,
}: TeamPanelProps) {
  const [newFarmName, setNewFarmName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);

  const [activeFarm, setActiveFarm] = useState<FarmDetails | null>(null);
  const [members, setMembers] = useState<FarmMember[]>([]);
  const [inviteRole, setInviteRole] = useState<'agronomo' | 'operador'>('operador');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const surfaceClass = sunBoost ? 'bg-[#080C0A] border-white/25' : 'bg-[#111914] border-white/10';
  const activeLink = farmLinks.find((f) => f.farmId === activeFarmId) ?? null;
  const isOwner = activeLink?.role === 'dono';

  const loadActiveFarmInfo = useCallback(async () => {
    if (!user?.emailVerified || !activeFarmId) {
      setActiveFarm(null);
      setMembers([]);
      return;
    }
    try {
      const [details, memberList] = await Promise.all([
        fetchFarmDetails(activeFarmId),
        fetchFarmMembers(activeFarmId),
      ]);
      setActiveFarm(details);
      setMembers(memberList);
    } catch {
      onToast('Não foi possível carregar os membros da fazenda.');
    }
  }, [user, activeFarmId, onToast]);

  useEffect(() => {
    void loadActiveFarmInfo();
  }, [loadActiveFarmInfo]);

  const handleCreateFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.emailVerified) return;
    const name = newFarmName.trim();
    if (!name) {
      onToast('Informe o nome da fazenda.');
      return;
    }
    setBusy(true);
    try {
      const created = await createSharedFarm(user, name);
      setNewFarmName('');
      setGeneratedCode(created.inviteCode);
      onSelectScope(created.farmId);
      onToast(`Fazenda "${created.name}" criada! Código: ${created.inviteCode}`);
    } catch {
      onToast('Erro ao criar fazenda compartilhada.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.emailVerified) return;
    setBusy(true);
    try {
      const linked = await joinFarmByInviteCode(user, joinCode);
      setJoinCode('');
      onSelectScope(linked.farmId);
      onToast(`Você entrou na fazenda "${linked.farmName}" como ${ROLE_LABELS[linked.role]}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Código de convite inválido.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateInvite = async () => {
    if (!user || !activeFarm || !isOwner) return;
    setBusy(true);
    try {
      const code = await createFarmInviteCode(user.uid, activeFarm.farmId, activeFarm.name, inviteRole);
      setGeneratedCode(code);
      onToast(`Código criado para ${ROLE_LABELS[inviteRole]}: ${code}`);
    } catch {
      onToast('Erro ao gerar novo convite.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      onToast('Código copiado!');
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onToast(`Código: ${code}`);
    }
  };

  const handleChangeRole = async (memberUid: string, nextRole: 'agronomo' | 'operador') => {
    if (!activeFarmId || !isOwner) return;
    try {
      await updateFarmMemberRole(activeFarmId, memberUid, nextRole);
      await loadActiveFarmInfo();
      onToast('Permissão atualizada.');
    } catch {
      onToast('Não foi possível alterar a permissão.');
    }
  };

  const handleRemoveMember = async (memberUid: string) => {
    if (!activeFarmId) return;
    try {
      await removeFarmMember(activeFarmId, memberUid);
      if (memberUid === user?.uid) {
        onSelectScope(null);
      } else {
        await loadActiveFarmInfo();
      }
      onToast('Membro removido.');
    } catch {
      onToast('Não foi possível remover este membro.');
    }
  };

  // Tela limpa de login com Google quando desconectado
  if (!user) {
    return (
      <section className={`rounded-2xl border p-6 sm:p-10 text-center space-y-5 max-w-2xl mx-auto ${surfaceClass}`}>
        <div className="h-14 w-14 rounded-2xl bg-[#142B1C] border border-[#22C55E]/40 flex items-center justify-center mx-auto">
          <Users className="w-7 h-7 text-[#4ADE80]" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h2 className="font-[var(--font-display)] text-xl sm:text-2xl font-bold text-white">
            Entre com sua conta Google
          </h2>
          <p className="text-sm text-zinc-300 max-w-md mx-auto">
            Salve seus talhões, áreas sensíveis e caderno de campo na nuvem e compartilhe uma fazenda com agrônomos e tratoristas em tempo real.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onSignIn()}
          className="min-h-[50px] px-6 rounded-xl bg-white hover:bg-zinc-100 text-[#0A100C] text-sm sm:text-base font-bold inline-flex items-center gap-3 transition-colors cursor-pointer"
        >
          <GoogleLogoMark />
          <span>Entrar com Google</span>
        </button>

        <p className="text-xs text-zinc-400">
          O app continua funcionando normalmente offline mesmo sem login.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      {/* Perfil Google conectado + alternador Meus dados / Fazenda compartilhada */}
      <div className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${surfaceClass}`}>
        <div className="flex items-center gap-3.5 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName ?? 'Conta Google'}
              className="h-11 w-11 rounded-full border border-white/20 shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="h-11 w-11 rounded-full bg-[#173320] border border-[#4ADE80]/40 text-[#4ADE80] font-bold flex items-center justify-center shrink-0">
              {(user.displayName ?? user.email ?? 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-bold text-white truncate">
              {user.displayName ?? 'Conta Google'}
            </div>
            <div className="text-xs text-zinc-300 truncate">
              {user.email}
              {user.emailVerified ? ' · Verificado' : ' · Confirme seu e-mail'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onPushLocalToCloud()}
            disabled={cloudSyncing}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] disabled:opacity-60 text-[#051208] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {cloudSyncing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <UploadCloud className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Enviar dados atuais</span>
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="min-h-[42px] px-3.5 rounded-xl border border-white/15 hover:border-red-400/60 text-zinc-200 hover:text-red-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {/* Seletor de espaço de trabalho (Pessoal vs Fazendas da equipe) */}
      <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${surfaceClass}`}>
        <h2 className="font-[var(--font-display)] text-base font-bold text-white">
          Espaço ativo
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onSelectScope(null)}
            className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeFarmId === null
                ? 'bg-[#173320] border-[#4ADE80] text-white'
                : 'bg-black/35 border-white/15 text-zinc-200 hover:border-white/35'
            }`}
          >
            Meus dados pessoais
          </button>
          {farmLinks.map((link) => (
            <button
              key={link.farmId}
              type="button"
              onClick={() => onSelectScope(link.farmId)}
              className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeFarmId === link.farmId
                  ? 'bg-[#173320] border-[#4ADE80] text-white'
                  : 'bg-black/35 border-white/15 text-zinc-200 hover:border-white/35'
              }`}
            >
              {link.farmName} · {ROLE_LABELS[link.role]}
            </button>
          ))}
        </div>
      </div>

      {/* Criar fazenda ou entrar por código */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form onSubmit={handleCreateFarm} className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${surfaceClass}`}>
          <h3 className="font-[var(--font-display)] text-base font-bold text-white">
            Criar fazenda compartilhada
          </h3>
          <p className="text-xs text-zinc-300">
            Ideal para compartilhar talhões, áreas sensíveis e o caderno com toda a equipe.
          </p>
          <input
            type="text"
            placeholder="Ex.: Fazenda Boa Vista"
            value={newFarmName}
            onChange={(e) => setNewFarmName(e.target.value)}
            maxLength={80}
            className="w-full min-h-[44px] rounded-xl bg-black/50 border border-white/15 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] disabled:opacity-60 text-[#051208] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Criar fazenda</span>
          </button>
        </form>

        <form onSubmit={handleJoinFarm} className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${surfaceClass}`}>
          <h3 className="font-[var(--font-display)] text-base font-bold text-white">
            Entrar com código de convite
          </h3>
          <p className="text-xs text-zinc-300">
            Peça o código ao dono da fazenda para acessar os dados compartilhados.
          </p>
          <input
            type="text"
            placeholder="Ex.: N360AB12CD"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            maxLength={16}
            className="w-full min-h-[44px] rounded-xl bg-black/50 border border-white/15 px-3 font-mono text-sm uppercase tracking-wider text-white placeholder:text-zinc-500 focus:border-[#4ADE80] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] rounded-xl border border-[#4ADE80]/50 hover:bg-[#173320] text-[#86EFAC] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" aria-hidden="true" />
            <span>Entrar na fazenda</span>
          </button>
        </form>
      </div>

      {/* Gestão de membros e convites da fazenda selecionada */}
      {activeFarm && (
        <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${surfaceClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-[var(--font-display)] text-lg font-bold text-white">
                Equipe · {activeFarm.name}
              </h3>
              <p className="text-xs text-zinc-300">
                Agrônomos editam talhões e áreas sensíveis; operadores registram aplicações feitas.
              </p>
            </div>
          </div>

          {isOwner && (
            <div className="rounded-xl bg-black/35 border border-white/10 p-3.5 flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Papel do convite"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as 'agronomo' | 'operador')}
                className="min-h-[40px] rounded-lg bg-black/60 border border-white/20 px-3 text-xs font-semibold text-white"
              >
                <option value="operador" className="bg-[#0A100C]">Convite: Operador</option>
                <option value="agronomo" className="bg-[#0A100C]">Convite: Agrônomo</option>
              </select>
              <button
                type="button"
                onClick={() => void handleGenerateInvite()}
                disabled={busy}
                className="min-h-[40px] px-3.5 rounded-lg bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-xs font-bold cursor-pointer"
              >
                Gerar código
              </button>
              {(generatedCode ?? activeFarm.inviteCode) && (
                <button
                  type="button"
                  onClick={() => void handleCopyCode(generatedCode ?? activeFarm.inviteCode)}
                  className="min-h-[40px] px-3 rounded-lg border border-white/20 bg-black/50 text-white font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{generatedCode ?? activeFarm.inviteCode}</span>
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          )}

          <ul className="divide-y divide-white/10 rounded-xl border border-white/10 bg-black/25">
            {members.map((member) => (
              <li key={member.userId} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {member.displayName}
                    {member.userId === user.uid && (
                      <span className="text-xs font-normal text-zinc-400"> (você)</span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">
                    {member.email} · {ROLE_LABELS[member.role]}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isOwner && member.role !== 'dono' && (
                    <>
                      <select
                        aria-label={`Permissão de ${member.displayName}`}
                        value={member.role}
                        onChange={(e) =>
                          void handleChangeRole(member.userId, e.target.value as 'agronomo' | 'operador')
                        }
                        className="min-h-[38px] rounded-lg bg-black/60 border border-white/15 px-2 text-xs text-white"
                      >
                        <option value="operador" className="bg-[#0A100C]">Operador</option>
                        <option value="agronomo" className="bg-[#0A100C]">Agrônomo</option>
                      </select>
                      <button
                        type="button"
                        aria-label={`Remover ${member.displayName}`}
                        onClick={() => void handleRemoveMember(member.userId)}
                        className="min-h-[38px] min-w-[38px] rounded-lg border border-white/15 hover:border-red-400/50 text-zinc-300 hover:text-red-300 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
