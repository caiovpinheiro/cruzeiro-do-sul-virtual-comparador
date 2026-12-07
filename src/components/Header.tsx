import { ArrowRight, Flame, GraduationCap, Menu, X, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';

interface HeaderProps {
  onConsultantClick: (source: string) => void;
}

export function Header({ onConsultantClick }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 16);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { href: '#comparador', label: 'Comparar Cursos' },
    { href: '#encontre-seu-curso', label: 'Quiz Rápido' },
    { href: '#duvidas', label: 'Dúvidas' },
  ];

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-colors duration-200 ${
        scrolled
          ? 'bg-[#070d19]/95 backdrop-blur-md border-b border-slate-800/80 shadow-md'
          : 'bg-[#070d19] border-b border-slate-800/70'
      }`}
    >
      {/* Top Announcement Utility Bar */}
      <div className="bg-[#040811] border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between gap-3 text-[11px] sm:text-xs text-slate-300">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#fac800] text-[#070d19] font-extrabold text-[10px] tracking-wide uppercase shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#070d19]" aria-hidden="true" />
              Novidade
            </span>
            <p className="truncate font-medium flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-[#fac800] shrink-0 hidden sm:inline" aria-hidden="true" />
              <span>
                Bolsas especiais de até <strong className="text-white">40% de desconto</strong> para
                este semestre!
              </span>
            </p>
          </div>

          <div className="hidden md:flex items-center gap-3 text-slate-300 shrink-0">
            <span className="inline-flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-[#fac800]" aria-hidden="true" />
              Matrículas isentas
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="inline-flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5 text-[#22d3ee]" aria-hidden="true" />
              +300 Cursos EAD &amp; Semipresenciais
            </span>
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 md:h-[72px] flex items-center justify-between gap-4">
        {/* Zone 1: Brand Logo */}
        <a
          href="#topo"
          className="flex items-center shrink-0"
          aria-label="Cruzeiro do Sul Virtual - Início"
        >
          <img
            src="/assets/aistudio/cruzeiro_do_sul_virtual_branco_amarelo__1__c2343195.png"
            alt="Cruzeiro do Sul Virtual"
            className="h-8 sm:h-9 md:h-10 w-auto object-contain"
          />
        </a>

        {/* Zone 2: Centered Pill Nav */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-1 bg-[#0b1329] border border-slate-800 rounded-full px-2 py-1"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex items-center px-4 py-1.5 rounded-full text-xs font-semibold text-slate-200 hover:text-white hover:bg-[#131f3d] transition-colors whitespace-nowrap shrink-0"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Primary Consultant CTA + Mobile Menu Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onConsultantClick('header')}
            className="hidden sm:inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" aria-hidden="true" />
            <span>Falar com Consultor</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-200 hover:bg-[#0b1329] transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-800 bg-[#0b1329] px-4 py-3.5 space-y-1.5">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-[#0f172b] hover:text-[#fac800]"
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onConsultantClick('header_mobile');
            }}
            className="w-full mt-2 px-4 py-2.5 text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true" />
            <span>Falar com Consultor</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </header>
  );
}
