import { useState } from 'react';
import { Check, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { COMMERCIAL_WHATSAPP_NUMBER, buildWhatsAppUrl } from '../lib/spraying';

export type InfoModalTab = 'planos' | 'termos';

interface InfoModalProps {
  initialTab: InfoModalTab;
  onClose: () => void;
}

const PLANS = [
  {
    id: 'fazenda',
    name: 'Fazenda',
    subtitle: 'Produtor individual',
    priceHint: 'Sob consulta · mensal ou safra',
    highlight: false,
    items: [
      'Janelas de pulverização 48h e visão de 7 dias',
      'Delta T (ΔT), cone de deriva e áreas sensíveis',
      'Mapa com desenho e importação KML / GeoJSON',
      'Receita de tanque, custo/ha e caderno em PDF/CSV',
      'Uso offline com app instalável no celular (PWA)',
    ],
  },
  {
    id: 'equipe',
    name: 'Equipe Pro',
    subtitle: 'Dono + agrônomo + tratoristas',
    priceHint: 'Mais procurado para fazendas',
    highlight: true,
    items: [
      'Tudo do plano Fazenda com sincronização Google',
      'Permissões por papel (dono, agrônomo e operador)',
      'Ordens de serviço em tempo real com link WhatsApp',
      'Estoque de defensivos com baixa automática',
      'Alertas de saldo baixo e histórico compartilhado',
    ],
  },
  {
    id: 'revenda',
    name: 'Prestador / Revenda',
    subtitle: 'Múltiplas fazendas e clientes',
    priceHint: 'Pacote personalizado',
    highlight: false,
    items: [
      'Implantação assistida dos talhões e áreas sensíveis',
      'Comprovantes PDF para auditoria e garantia do serviço',
      'Treinamento rápido da equipe de campo no WhatsApp',
      'Apoio para personalizar operação para vários clientes',
    ],
  },
];

export function InfoModal({ initialTab, onClose }: InfoModalProps) {
  const [tab, setTab] = useState<InfoModalTab>(initialTab);

  const planWaText = (planName: string) =>
    buildWhatsAppUrl(
      `Olá! Tenho interesse no *Núcleo360* — plano *${planName}*. Pode me passar mais detalhes de implantação e valores?`,
      COMMERCIAL_WHATSAPP_NUMBER,
    );

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
    >
      <div className="w-full sm:max-w-3xl rounded-t-3xl sm:rounded-2xl border border-white/15 bg-[#101813] p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="info-modal-title"
              className="font-[var(--font-display)] text-lg sm:text-xl font-bold text-white"
            >
              Núcleo360
            </h2>
            <p className="text-xs text-zinc-300">
              Apresentação comercial, aviso técnico e boas práticas de uso em campo.
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar janela"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-white/15 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Alternador */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/10 w-fit">
          <button
            type="button"
            onClick={() => setTab('planos')}
            className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'planos' ? 'bg-[#22C55E] text-[#051208]' : 'text-zinc-200 hover:text-white'
            }`}
          >
            Planos e formatos
          </button>
          <button
            type="button"
            onClick={() => setTab('termos')}
            className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'termos' ? 'bg-[#22C55E] text-[#051208]' : 'text-zinc-200 hover:text-white'
            }`}
          >
            Aviso técnico e uso
          </button>
        </div>

        {tab === 'planos' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {PLANS.map((plan) => (
                <article
                  key={plan.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                    plan.highlight
                      ? 'bg-[#0F2417] border-[#4ADE80]/60'
                      : 'bg-black/35 border-white/10'
                  }`}
                >
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-[var(--font-display)] text-base font-bold text-white">
                          {plan.name}
                        </h3>
                        {plan.highlight && (
                          <span className="text-[11px] font-bold text-[#4ADE80]">
                            Destaque
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-300 mt-0.5">{plan.subtitle}</p>
                      <p className="text-xs font-mono text-zinc-400 mt-1.5">{plan.priceHint}</p>
                    </div>

                    <ul className="space-y-2 text-xs text-zinc-200">
                      {plan.items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-[#4ADE80] shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <a
                    href={planWaText(plan.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      plan.highlight
                        ? 'bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208]'
                        : 'border border-white/20 hover:border-[#4ADE80] text-white'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Falar no WhatsApp</span>
                  </a>
                </article>
              ))}
            </div>
            <p className="text-xs text-zinc-400">
              Os valores e condições de implantação podem ser definidos livremente por fazenda, hectare ou safra.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-zinc-200 leading-relaxed">
            <div className="rounded-xl border border-[#F59E0B]/40 bg-[#251D0A] p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 text-xs sm:text-sm text-[#FDE68A]">
                <p className="font-bold text-white">Ferramenta de apoio à decisão</p>
                <p>
                  As janelas e alertas do Núcleo360 cruzam dados meteorológicos públicos (Open-Meteo) com os limites configurados por você. Eles <strong>não substituem</strong> a bula do defensivo, a receita agronômica nem a conferência de vento, umidade e inversão térmica no próprio talhão.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-white/10 bg-black/35 p-3.5 space-y-1.5">
                <h3 className="font-bold text-white text-sm">Fontes e modo offline</h3>
                <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                  <li><strong>Ao vivo:</strong> previsão horária Open-Meteo (fuso America/Belem).</li>
                  <li><strong>Cache offline:</strong> última previsão real baixada no aparelho quando cai o sinal.</li>
                  <li><strong>Sem dados simulados:</strong> sem internet e sem cache salvo, o app avisa e não inventa números.</li>
                </ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/35 p-3.5 space-y-1.5">
                <h3 className="font-bold text-white text-sm">Checklist antes de liberar</h3>
                <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                  <li>Conferir rajadas e direção real do vento no talhão.</li>
                  <li>Verificar ponta, pressão e classe de gota na bula.</li>
                  <li>Respeitar áreas sensíveis (rios, casas, apiários e vizinhos).</li>
                  <li>Revisar permissões de equipe e registros salvos na nuvem.</li>
                </ul>
              </div>
            </div>

            <p className="text-xs text-zinc-400">
              Ajuste o ponto inicial com GPS, desenho no mapa ou importação de arquivo KML/GeoJSON da sua fazenda.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
