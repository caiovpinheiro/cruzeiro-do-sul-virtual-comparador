import { ChevronDown, Sparkles, Zap } from 'lucide-react';

interface HeroProps {
  onGoToComparator: () => void;
  onGoToQuiz: () => void;
}

const HERO_PHOTO = '/assets/hero/estudante-biblioteca.jpg';
const HERO_PHOTO_ALT = 'Estudante sorridente estudando com notebook e caderno em uma biblioteca';

function HeroTitle({ className = '' }: { className?: string }) {
  return (
    <h1 className={`font-display font-extrabold tracking-tight text-white ${className}`}>
      Seu futuro começa
      <br />
      com a{' '}
      <span className="text-[#fac800] border-b-[3px] border-[#22d3ee] pb-0.5">escolha certa</span>
    </h1>
  );
}

export function Hero({ onGoToComparator, onGoToQuiz }: HeroProps) {
  const primaryBtn =
    'inline-flex items-center justify-center gap-2 font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-2xl transition-colors cursor-pointer shadow-lg shadow-[#070d19]/25';
  const secondaryBtn =
    'inline-flex items-center justify-center gap-2 font-semibold text-white bg-[#0b1329]/85 hover:bg-[#111a2f] border border-white/15 rounded-2xl transition-colors cursor-pointer';

  return (
    <section
      id="topo"
      className="relative text-white overflow-hidden bg-gradient-to-b from-[#16294a] to-[#1d3352] md:bg-none md:bg-[#1d3352] md:min-h-[380px] lg:min-h-[450px] md:flex md:items-center"
    >
      {/* ---------- Mobile: cartão com foto e título sobreposto ---------- */}
      <div className="md:hidden px-3 pt-4 pb-5">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 shadow-xl shadow-[#070d19]/40 aspect-[3/2]">
          <img
            src={HERO_PHOTO}
            alt={HERO_PHOTO_ALT}
            loading="eager"
            fetchPriority="high"
            className="absolute inset-0 w-full h-full object-cover object-[62%_center] select-none pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#070d19]/90 via-[#070d19]/35 to-transparent"
          />
          <HeroTitle className="absolute left-4 right-4 bottom-4 text-[1.75rem] leading-[1.15]" />
        </div>

        <div className="mt-4 flex flex-col gap-2.5">
          <button type="button" onClick={onGoToComparator} className={`${primaryBtn} w-full py-3.5 text-[15px]`}>
            <span>Comparar Cursos Agora</span>
            <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
          </button>
          <button type="button" onClick={onGoToQuiz} className={`${secondaryBtn} w-full py-3.5 text-[15px]`}>
            <Sparkles className="w-4 h-4 text-[#22d3ee]" aria-hidden="true" />
            <span>Fazer Quiz Rápido (2 min)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onGoToComparator}
          className="mx-auto mt-4 flex items-center gap-1 text-[13px] font-medium text-[#a5c8ff] cursor-pointer"
        >
          Role para comparar cursos ao vivo
          <ChevronDown className="w-4 h-4 animate-bounce" aria-hidden="true" />
        </button>
      </div>

      {/* ---------- Desktop: banner original (inalterado) ---------- */}
      <img
        src="/assets/aistudio/Banner_comparativo_LP_cd88d490.png"
        alt="Estudante sorridente segurando caderno amarelo ao ar livre"
        loading="eager"
        className="hidden md:block absolute inset-0 w-full h-full object-cover object-[85%_top] select-none pointer-events-none"
      />

      {/* Subtle protective gradient scrim on tablet widths for text contrast */}
      <div
        aria-hidden="true"
        className="hidden md:block lg:hidden absolute inset-0 bg-gradient-to-r from-[#1d3352]/95 via-[#1d3352]/70 to-transparent pointer-events-none"
      />

      <div className="hidden md:block relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 lg:py-12">
        <div className="max-w-xl">
          <h1 className="font-display font-extrabold text-[1.7rem] sm:text-[clamp(2.2rem,4vw,3.45rem)] leading-[1.08] tracking-tight text-white mb-2.5 sm:mb-4">
            <span className="inline-block border-b-2 border-[#22d3ee]/70 pb-0.5 mb-1">
              Seu futuro começa
            </span>
            <br />
            com a{' '}
            <span className="text-[#fac800] border-b-2 border-[#22d3ee]/70 pb-0.5">
              escolha certa
            </span>
          </h1>

          <p className="text-xs sm:text-base lg:text-lg text-slate-200 leading-relaxed max-w-lg mb-4 sm:mb-7">
            Bacharelado, Tecnólogo ou Licenciatura? EAD ou Semipresencial? Compare os cursos e
            descubra qual é o seu caminho.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onGoToComparator}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 py-2.5 sm:px-6 sm:py-3.5 text-xs sm:text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-[#070d19]/25"
            >
              <span>Comparar Cursos Agora</span>
              <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onGoToQuiz}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 py-2.5 sm:px-6 sm:py-3.5 text-xs sm:text-sm font-semibold text-white bg-[#0b1329]/85 hover:bg-[#111a2f] border border-white/20 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-xs"
            >
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#22d3ee]" aria-hidden="true" />
              <span>Fazer Quiz Rápido (2 min)</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
