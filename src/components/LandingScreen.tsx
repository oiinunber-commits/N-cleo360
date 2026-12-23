import {
  ArrowRight,
  Check,
  CloudOff,
  Compass,
  ExternalLink,
  FileSpreadsheet,
  Map as MapIcon,
  ShieldCheck,
  Users,
  Wind,
} from 'lucide-react';
import heroSprayDawn from '../assets/images/hero_spray_dawn_1798039324522.jpg';
import featureFieldMap from '../assets/images/feature_field_map_1798039325898.jpg';
import featureOperatorCab from '../assets/images/feature_operator_cab_1798039324681.jpg';
import featureTankMix from '../assets/images/feature_tank_mix_1798039326141.jpg';
import { COMMERCIAL_WHATSAPP_NUMBER, buildWhatsAppUrl } from '../lib/spraying';

interface LandingScreenProps {
  onEnterApp: () => void;
  onSignInAndEnter: () => void;
  onOpenInfo: (tab: 'planos' | 'termos') => void;
  signedInEmail?: string | null;
}

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Avalie a janela',
    description:
      'Veja em segundos se o horário está Ideal, em Atenção ou para Evitar cruzando vento, rajada, umidade, temperatura, chuva e Delta T (ΔT).',
    meta: 'Previsão 48h e resumo de 7 dias',
  },
  {
    number: '02',
    title: 'Planeje o mapa e a calda',
    description:
      'Importe polígonos KML ou GeoJSON, confira o cone de deriva diante de rios e vizinhos e calcule tanques, dose e custo por hectare.',
    meta: 'Perfis para herbicida, fungicida, inseticida e dessecação',
  },
  {
    number: '03',
    title: 'Execute e comprove',
    description:
      'Envie a ordem de serviço pelo WhatsApp, dê baixa automática no estoque e emita comprovante imprimível em PDF ou planilha CSV.',
    meta: 'Caderno de campo salvo no aparelho e na nuvem',
  },
];

const SHOWCASE_ROWS = [
  {
    id: 'mapa',
    eyebrow: 'Mapa e segurança de deriva',
    title: 'Enxergue o talhão e proteja áreas sensíveis antes de sair do pátio.',
    description:
      'Desenhe o contorno direto no satélite ou suba arquivos KML e GeoJSON com cálculo automático de área. Marque rios, casas, apiários e lavouras vizinhas para receber alerta quando o vento apontar na direção errada.',
    points: [
      'Cone de deriva dinâmico pela direção do vento e classe de gota',
      'Importação KML / GeoJSON com simplificação automática de vértices',
      'Comparação rápida lado a lado entre vários talhões da fazenda',
    ],
    image: featureFieldMap,
    alt: 'Vista aérea de talhões de soja separados por estradas de terra e mata ciliar',
    reverse: false,
    Icon: MapIcon,
  },
  {
    id: 'calda',
    eyebrow: 'Calda, estoque e custos',
    title: 'Saiba quantos tanques vai precisar e quanto custa cada hectare.',
    description:
      'Monte a receita com bico, pressão e velocidade da barra. Os preços cadastrados no estoque preenchem o cálculo automaticamente, dão baixa no saldo ao registrar a aplicação e avisam quando um defensivo está acabando.',
    points: [
      'Divisão automática de tanques e volume total de calda',
      'Custo por tanque, por hectare e acumulado da safra em reais',
      'Alerta visual de estoque baixo e ajuste rápido no campo',
    ],
    image: featureTankMix,
    alt: 'Bicos de pulverizador liberando gotas sobre folhas de soja ao amanhecer',
    reverse: true,
    Icon: FileSpreadsheet,
  },
  {
    id: 'equipe',
    eyebrow: 'Equipe e uso sem sinal',
    title: 'Do escritório à cabine do trator, mesmo quando a internet cai.',
    description:
      'Conecte dono, agrônomo e operadores com permissões diferentes pela conta Google. Emita ordens de serviço com link pronto para WhatsApp e continue consultando o último cache em áreas sem cobertura, com modo alto contraste para sol forte.',
    points: [
      'Papéis definidos: dono, agrônomo e operador de campo',
      'Ordens de serviço com status de pendente até concluída',
      'App instalável no celular (PWA) com cache offline e modo sol',
    ],
    image: featureOperatorCab,
    alt: 'Operador dentro da cabine de pulverizador observando a lavoura ao nascer do sol',
    reverse: false,
    Icon: Users,
  },
];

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
    subtitle: 'Dono, agrônomo e operadores',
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
      'Organização dedicada para atendimento a vários clientes',
    ],
  },
];

const PROOF_ITEMS = [
  { value: '48h + 7 dias', label: 'Horizonte de decisão', Icon: Wind },
  { value: 'ΔT e deriva', label: 'Risco real na aplicação', Icon: Compass },
  { value: 'KML / GeoJSON', label: 'Talhões e áreas sensíveis', Icon: MapIcon },
  { value: 'PWA Offline', label: 'Cache local e alto contraste', Icon: CloudOff },
];

export function LandingScreen({
  onEnterApp,
  onSignInAndEnter,
  onOpenInfo,
  signedInEmail,
}: LandingScreenProps) {
  const planWaUrl = (planName: string) =>
    buildWhatsAppUrl(
      `Olá! Tenho interesse no *Núcleo360* — plano *${planName}*. Pode me passar mais detalhes de implantação e valores?`,
      COMMERCIAL_WHATSAPP_NUMBER,
    );

  return (
    <div className="min-h-screen bg-[#0A100C] text-[#F1F5F2] flex flex-col">
      {/* Top Bar Contract: exatamente 3 zonas em linha única */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A100C]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-8">
          <a
            href="#topo"
            className="font-[var(--font-display)] text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Núcleo360
          </a>

          <nav
            aria-label="Navegação da apresentação"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-300"
          >
            <a href="#como-funciona" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Como funciona
            </a>
            <a href="#recursos" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Recursos
            </a>
            <a href="#planos" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Planos
            </a>
            <a href="#seguranca" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Segurança
            </a>
          </nav>

          <button
            type="button"
            onClick={onEnterApp}
            className="min-h-[40px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Entrar no app</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main id="topo" className="flex-1">
        {/* Hero editorial com imagem 16:9 e contraste reforçado */}
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="relative min-h-[540px] lg:min-h-[640px] flex items-end bg-[#0E1812]">
            <img
              src={heroSprayDawn}
              alt="Pulverizador autopropelido percorrendo lavoura de soja ao amanhecer"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0A100C] via-[#0A100C]/68 to-[#0A100C]/28"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#0A100C]/92 via-[#0A100C]/58 to-transparent"
            />

            <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-28 pb-12 sm:pb-16 lg:pb-20">
              <div className="max-w-3xl space-y-6">
                <p className="text-xs sm:text-sm font-medium tracking-wide text-[#4ADE80]">
                  Paragominas - PA · Previsão Open-Meteo · Operação offline
                </p>

                <h1
                  className="font-[var(--font-display)] font-bold tracking-tight text-white leading-[1.06]"
                  style={{
                    fontSize: 'clamp(2.15rem, 4.4vw, 3.85rem)',
                    textWrap: 'balance',
                  }}
                >
                  Decida a hora certa de pulverizar, do mapa ao caderno de campo.
                </h1>

                <p className="text-base sm:text-lg text-zinc-200 max-w-2xl leading-relaxed">
                  O Núcleo360 cruza clima horário, Delta T, direção do vento e áreas sensíveis para dizer quando aplicar com segurança — e ainda calcula calda, custo por hectare, estoque e comprovantes em PDF.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onEnterApp}
                    className="min-h-[50px] px-6 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-sm sm:text-base font-bold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Abrir o aplicativo</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>

                  {signedInEmail ? (
                    <button
                      type="button"
                      onClick={onEnterApp}
                      className="min-h-[50px] px-5 rounded-xl border border-white/25 bg-[#0A100C]/65 hover:border-[#4ADE80] text-sm font-semibold text-white transition-colors cursor-pointer"
                    >
                      Continuar como {signedInEmail}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignInAndEnter}
                      className="min-h-[50px] px-5 rounded-xl border border-white/25 bg-[#0A100C]/65 hover:border-[#4ADE80] text-sm font-semibold text-white transition-colors cursor-pointer"
                    >
                      Entrar com Google
                    </button>
                  )}
                </div>
              </div>

              {/* Linha de capacidades sem caixas nem pills */}
              <div className="mt-12 pt-6 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6">
                {PROOF_ITEMS.map(({ value, label, Icon }) => (
                  <div key={value} className="flex items-start gap-3">
                    <Icon className="w-4 h-4 text-[#4ADE80] shrink-0 mt-1" aria-hidden="true" />
                    <div>
                      <p className="font-mono text-sm sm:text-base font-semibold text-white tabular-nums">
                        {value}
                      </p>
                      <p className="text-xs text-zinc-300 mt-0.5">{label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Como funciona: lista editorial numerada */}
        <section id="como-funciona" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4ADE80]">
                Fluxo de trabalho
              </p>
              <h2
                className="font-[var(--font-display)] text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Da previsão ao registro pronto para auditoria.
              </h2>
              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                Feito para ser rápido no celular com luva ou sol forte, sem menus confusos e sem depender de planilha espalhada.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-white/10 border-t border-b border-white/10">
              {WORKFLOW_STEPS.map((step) => (
                <div
                  key={step.number}
                  className="py-7 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 items-baseline"
                >
                  <span className="sm:col-span-2 font-mono text-sm font-semibold text-[#4ADE80] tabular-nums">
                    {step.number}.
                  </span>
                  <div className="sm:col-span-10 space-y-2">
                    <h3 className="font-[var(--font-display)] text-xl sm:text-2xl font-bold text-white">
                      {step.title}
                    </h3>
                    <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl">
                      {step.description}
                    </p>
                    <p className="font-mono text-xs text-zinc-400 pt-1">{step.meta}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Recursos principais em faixas alternadas com fotos reais geradas */}
        <section id="recursos" className="border-t border-white/10 bg-[#0D140F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 space-y-20 sm:space-y-28">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4ADE80]">
                O que o app entrega
              </p>
              <h2
                className="font-[var(--font-display)] text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Tudo o que a operação de pulverização precisa no mesmo lugar.
              </h2>
            </div>

            {SHOWCASE_ROWS.map((row) => {
              const Icon = row.Icon;
              return (
                <article
                  key={row.id}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
                >
                  <div
                    className={`lg:col-span-6 ${row.reverse ? 'lg:order-2' : 'lg:order-1'}`}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#131E17]">
                      <img
                        src={row.image}
                        alt={row.alt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  </div>

                  <div
                    className={`lg:col-span-6 space-y-5 ${row.reverse ? 'lg:order-1' : 'lg:order-2'}`}
                  >
                    <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#4ADE80]">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{row.eyebrow}</span>
                    </div>

                    <h3
                      className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight text-white leading-snug"
                      style={{ textWrap: 'balance' }}
                    >
                      {row.title}
                    </h3>

                    <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                      {row.description}
                    </p>

                    <ul className="space-y-2.5 pt-1 text-sm text-zinc-200">
                      {row.points.map((point) => (
                        <li key={point} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Planos e formatos */}
        <section id="planos" className="border-t border-white/10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-xl space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4ADE80]">
                Formatos de uso
              </p>
              <h2
                className="font-[var(--font-display)] text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Da fazenda individual à prestação de serviços.
              </h2>
            </div>
            <p className="text-sm text-zinc-400 max-w-sm">
              Valores e implantação ajustados por área, equipe ou safra diretamente pelo WhatsApp.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {PLANS.map((plan) => (
              <article
                key={plan.id}
                className={`lg:col-span-4 rounded-2xl border p-6 flex flex-col justify-between gap-6 ${
                  plan.highlight
                    ? 'bg-[#0F2417] border-[#4ADE80]/55'
                    : 'bg-[#111914] border-white/10'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-[var(--font-display)] text-xl font-bold text-white">
                        {plan.name}
                      </h3>
                      {plan.highlight && (
                        <span className="text-xs font-semibold text-[#4ADE80]">
                          Recomendado
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-zinc-300 mt-1">{plan.subtitle}</p>
                    <p className="font-mono text-xs text-zinc-400 mt-2">{plan.priceHint}</p>
                  </div>

                  <ul className="space-y-2.5 text-sm text-zinc-200 border-t border-white/10 pt-4">
                    {plan.items.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href={planWaUrl(plan.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`min-h-[46px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    plan.highlight
                      ? 'bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208]'
                      : 'border border-white/20 hover:border-[#4ADE80] text-white'
                  }`}
                >
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Conversar no WhatsApp</span>
                </a>
              </article>
            ))}
          </div>
        </section>

        {/* Segurança, transparência e aviso técnico */}
        <section id="seguranca" className="border-t border-white/10 bg-[#0D140F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#FBBF24]">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Transparência de dados</span>
              </div>
              <h2 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-white leading-snug">
                Apoio à decisão com aviso claro sobre a origem da previsão.
              </h2>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm text-zinc-300 leading-relaxed">
              <div className="space-y-2 border-t border-white/10 pt-4">
                <h3 className="font-semibold text-white">Ao vivo ou cache real</h3>
                <p>
                  O painel indica sempre se os dados vêm da Open-Meteo ao vivo ou do último cache real salvo no aparelho — sem inventar previsão simulada quando falta sinal. Em decisões reais de campo, confira vento e umidade no próprio talhão.
                </p>
              </div>
              <div className="space-y-2 border-t border-white/10 pt-4">
                <h3 className="font-semibold text-white">Permissões e bula</h3>
                <p>
                  Os dados de equipe usam login Google verificado com regras por função. Nenhuma janela substitui a bula do produto, a receita agronômica nem a inspeção visual da área.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Chamada final limpa */}
        <section className="border-t border-white/10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="rounded-2xl border border-white/10 bg-[#111914] p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <h2 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Pronto para testar na sua área agora?
              </h2>
              <p className="text-sm sm:text-base text-zinc-300">
                Abra o painel, escolha seu talhão no mapa e veja a janela recomendada em poucos segundos.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onEnterApp}
                className="min-h-[48px] px-6 rounded-xl bg-[#22C55E] hover:bg-[#4ADE80] text-[#051208] text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Entrar no app</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onOpenInfo('termos')}
                className="min-h-[48px] px-5 rounded-xl border border-white/20 hover:border-[#4ADE80] text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                Ler aviso técnico
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-[var(--font-display)] text-sm font-bold text-white">Núcleo360</span>
            <span>·</span>
            <span>Paragominas - PA · Ferramenta de apoio à decisão de pulverização</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onEnterApp}
              className="font-semibold text-zinc-300 hover:text-[#4ADE80] transition-colors cursor-pointer"
            >
              Abrir app
            </button>
            <button
              type="button"
              onClick={() => onOpenInfo('planos')}
              className="font-semibold text-zinc-300 hover:text-[#4ADE80] transition-colors cursor-pointer"
            >
              Planos
            </button>
            <button
              type="button"
              onClick={() => onOpenInfo('termos')}
              className="font-semibold text-zinc-300 hover:text-[#4ADE80] transition-colors cursor-pointer"
            >
              Aviso técnico
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
