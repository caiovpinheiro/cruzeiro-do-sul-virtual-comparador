import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  GraduationCap,
  Info,
  Laptop,
  Layers,
  MessageCircle,
  Search,
  TrendingUp,
  UserCheck,
  Wand2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildWhatsAppUrl } from '../config/integrations';
import type { ComparisonPriorityKey, Course, UtmParams } from '../types/course';
import { trackEvent } from '../utils/tracking';

interface RichComparisonCell {
  headline?: string;
  headlineMuted?: string;
  subtext?: string;
  bullets?: string[];
  accentText?: string;
  isTabular?: boolean;
}

interface RichComparisonRow {
  criterion: string;
  icon: LucideIcon;
  cellA: RichComparisonCell;
  cellB: RichComparisonCell;
}

interface CourseComparatorProps {
  courses: Course[];
  selectedCourseAId: string;
  selectedCourseBId: string;
  selectedPriority: ComparisonPriorityKey | '';
  onSelectCourses: (idA: string, idB: string) => void;
  onSelectPriority: (priority: ComparisonPriorityKey) => void;
  onCompareExecuted: (courseA: Course, courseB: Course) => void;
  onOpenInterestModal: (course: Course, source: string, customInterestLabel?: string) => void;
  utm: UtmParams;
  hasCompared: boolean;
}

const PRIORITY_OPTIONS: Array<{ key: ComparisonPriorityKey; label: string }> = [
  { key: 'concluir_rapido', label: 'Quero concluir minha graduação mais rápido.' },
  { key: 'flexibilidade', label: 'Quero ter flexibilidade para estudar.' },
  { key: 'crescer_area_atual', label: 'Quero crescer na minha área atual.' },
  { key: 'mudar_carreira', label: 'Quero mudar de carreira.' },
  { key: 'novas_possibilidades', label: 'Quero conhecer novas possibilidades profissionais.' },
];


function SearchableCourseSelect({
  id,
  label,
  placeholder,
  courses,
  selectedId,
  disabledId,
  onSelect,
}: {
  id: string;
  label: string;
  placeholder: string;
  courses: Course[];
  selectedId: string;
  disabledId?: string;
  onSelect: (courseId: string) => void;
}) {
  const selectedCourse = courses.find((c) => c.id === selectedId);
  const [query, setQuery] = useState(selectedCourse?.name || '');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(selectedCourse?.name || '');
  }, [selectedCourse]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setQuery(selectedCourse?.name || '');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [selectedCourse]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized || (selectedCourse && normalized === selectedCourse.name.toLowerCase())) {
      return courses;
    }
    return courses.filter(
      (c) =>
        c.name.toLowerCase().includes(normalized) ||
        c.knowledgeArea.toLowerCase().includes(normalized) ||
        c.degreeType.toLowerCase().includes(normalized),
    );
  }, [courses, query, selectedCourse]);

  return (
    <div ref={containerRef} className="relative flex-1">
      <label
        htmlFor={id}
        className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
      >
        {label}
      </label>
      <div className="relative">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-controls={`${id}-listbox`}
          value={query}
          placeholder={placeholder}
          onFocus={() => {
            setIsOpen(true);
            if (selectedCourse && query === selectedCourse.name) {
              setQuery('');
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          className="w-full h-11 sm:h-12 pl-10 pr-16 rounded-xl border border-slate-300 bg-white text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/20 transition-colors"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {selectedId && (
            <button
              type="button"
              onClick={() => {
                onSelect('');
                setQuery('');
                setIsOpen(true);
              }}
              aria-label={`Limpar ${label}`}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={`Alternar lista de ${label}`}
            className="p-1.5 text-slate-500 hover:text-[#070d19] rounded-lg cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isOpen && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-30 mt-1.5 w-full max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg py-1.5"
        >
          {filtered.length === 0 ? (
            <li className="px-4 py-3 text-sm text-slate-500">
              Nenhuma graduação encontrada para "{query}".
            </li>
          ) : (
            filtered.map((course) => {
              const isSelected = course.id === selectedId;
              const isOtherSelected = course.id === disabledId;
              return (
                <li key={course.id} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(course.id);
                      setQuery(course.name);
                      setIsOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 text-sm transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#155dfc]/10 text-[#070d19] font-semibold'
                        : isOtherSelected
                          ? 'text-slate-400 hover:bg-slate-50'
                          : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-medium text-[#070d19] truncate">{course.name}</span>
                    {isSelected && <Check className="w-4 h-4 text-[#155dfc] shrink-0" />}
                    {isOtherSelected && !isSelected && (
                      <span className="text-xs text-slate-400 shrink-0">Já selecionado</span>
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

export function CourseComparator({
  courses,
  selectedCourseAId,
  selectedCourseBId,
  selectedPriority,
  onSelectCourses,
  onSelectPriority,
  onCompareExecuted,
  onOpenInterestModal,
  utm,
  hasCompared,
}: CourseComparatorProps) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isLoadingComparison, setIsLoadingComparison] = useState(false);
  const [showAllDetails, setShowAllDetails] = useState(false);

  const courseA = courses.find((c) => c.id === selectedCourseAId);
  const courseB = courses.find((c) => c.id === selectedCourseBId);

  const handleTriggerCompare = () => {
    setValidationError(null);

    if (!selectedCourseAId || !selectedCourseBId) {
      setValidationError('Selecione duas graduações para visualizar a comparação completa.');
      return;
    }

    if (selectedCourseAId === selectedCourseBId) {
      setValidationError(
        'Escolha dois cursos diferentes para comparar suas características lado a lado.',
      );
      return;
    }

    if (!courseA || !courseB) return;

    trackEvent('course_comparison_start', {
      course_a: courseA.slug,
      course_b: courseB.slug,
    });

    setShowAllDetails(false);
    setIsLoadingComparison(true);
    window.setTimeout(() => {
      setIsLoadingComparison(false);
      onCompareExecuted(courseA, courseB);
      trackEvent('course_comparison_completed', {
        course_a: courseA.slug,
        course_b: courseB.slug,
        course_a_type: courseA.degreeType,
        course_b_type: courseB.degreeType,
      });
    }, 220);
  };

  const buildPersonalizedPriorityAnalysis = (cA: Course, cB: Course): string => {
    if (!selectedPriority) {
      return `Selecione abaixo o que mais pesa na sua decisão neste momento para destacarmos como ${cA.name} e ${cB.name} atendem ao seu objetivo.`;
    }

    const faster =
      cA.durationSemesters < cB.durationSemesters
        ? cA
        : cB.durationSemesters < cA.durationSemesters
          ? cB
          : null;

    switch (selectedPriority) {
      case 'concluir_rapido':
        if (faster) {
          return `Como concluir mais rápido é sua prioridade, ${faster.name} (${faster.durationLabel}, ${faster.degreeType}) permite obter o diploma em menos semestres. Já o outro curso oferece uma formação de ${faster.id === cA.id ? cB.durationLabel : cA.durationLabel}, caso decida investir mais tempo na base acadêmica.`;
        }
        return `Ambos os cursos possuem a mesma duração (${cA.durationLabel}). A decisão pode se apoiar no foco das disciplinas e na área de atuação em que você quer atuar primeiro.`;
      case 'flexibilidade': {
        const eadBoth = cA.modalities.includes('EAD') && cB.modalities.includes('EAD');
        if (eadBoth) {
          return `Tanto ${cA.name} quanto ${cB.name} contam com a modalidade EAD, oferecendo autonomia para organizar horários de estudo. Compare a grade de disciplinas e se há opção semipresencial caso deseje encontros presenciais.`;
        }
        const eadOnly = cA.modalities.includes('EAD') ? cA : cB.modalities.includes('EAD') ? cB : null;
        if (eadOnly) {
          return `Se flexibilidade máxima de horários é essencial, ${eadOnly.name} oferece modalidade EAD, enquanto a outra opção é Semipresencial e demanda atividades presenciais periódicas em polo.`;
        }
        return `Ambas as graduações são oferecidas no formato Semipresencial. Vale consultar os horários de encontro do polo mais próximo com um consultor.`;
      }
      case 'crescer_area_atual':
        return `Para crescer na sua área atual, observe as competências de cada graduação: ${cA.name} desenvolve ${cA.competencies[0]?.toLowerCase()}, enquanto ${cB.name} foca em ${cB.competencies[0]?.toLowerCase()}. Escolha a trilha que conversa diretamente com o próximo cargo que você almeja.`;
      case 'mudar_carreira':
        return `Em uma transição de carreira, ${cA.name} abre caminhos em ${cA.workAreas.slice(0, 2).join(' e ').toLowerCase()}, enquanto ${cB.name} direciona para ${cB.workAreas.slice(0, 2).join(' e ').toLowerCase()}. Avalie também o prazo de conclusão (${cA.durationLabel} vs ${cB.durationLabel}) para planejar sua mudança.`;
      case 'novas_possibilidades':
        return `Se você quer ampliar horizontes, compare a amplitude de atuação: ${cA.name} (${cA.degreeType}) conecta você a ${cA.careerPossibilities.slice(0, 2).join(' ou ')}, enquanto ${cB.name} (${cB.degreeType}) prepara para ${cB.careerPossibilities.slice(0, 2).join(' ou ')}.`;
    }
  };

  const priorityLabelText =
    PRIORITY_OPTIONS.find((p) => p.key === selectedPriority)?.label || '';

  const buildContextualComparisonMessage = (cA: Course, cB: Course, intent?: string): string => {
    const base = `Olá! Estou comparando ${cA.name} e ${cB.name} na Cruzeiro do Sul Virtual.`;
    const priorityPart = priorityLabelText
      ? ` Minha prioridade neste momento é: "${priorityLabelText}"`
      : '';
    const ending =
      intent || ' Gostaria de entender melhor as diferenças e consultar as condições de matrícula.';
    return `${base}${priorityPart}${ending}`;
  };

  const showResults = hasCompared && courseA && courseB && courseA.id !== courseB.id;

  const visibleRowsCount = 6;

  const comparisonRows = useMemo<RichComparisonRow[]>(() => {
    if (!courseA || !courseB) return [];

    const formatDurationCell = (course: Course): RichComparisonCell => {
      const years = course.durationSemesters / 2;
      const yearsLabel = Number.isInteger(years)
        ? `${years} ${years === 1 ? 'Ano' : 'Anos'}`
        : `${years.toFixed(1).replace('.', ',')} Anos`;
      return {
        headline: yearsLabel,
        headlineMuted: `(${course.durationSemesters} semestres)`,
        subtext: course.formationFocusSummary,
        isTabular: true,
      };
    };

    const formatMethodologyCell = (course: Course): RichComparisonCell => {
      const hasEad = course.modalities.includes('EAD');
      const hasSemi = course.modalities.includes('Semipresencial');
      const headline =
        hasEad && hasSemi
          ? '100% EAD ou Semipresencial'
          : hasEad
            ? '100% EAD Interativo'
            : 'Semipresencial';
      const subtext =
        hasEad && !hasSemi
          ? 'Ambiente virtual moderno com aulas online, materiais digitais e suporte contínuo de tutores.'
          : hasEad && hasSemi
            ? 'Liberdade para estudar online com opção de atividades práticas periódicas no polo.'
            : 'Combina conteúdos digitais com encontros e práticas presenciais em polo autorizado.';
      return { headline, subtext };
    };

    return [
      {
        criterion: 'Duração',
        icon: Clock,
        cellA: formatDurationCell(courseA),
        cellB: formatDurationCell(courseB),
      },
      {
        criterion: 'Foco da Formação',
        icon: BookOpen,
        cellA: {
          headline: `${courseA.degreeType} · ${courseA.knowledgeArea}`,
          subtext: courseA.description,
        },
        cellB: {
          headline: `${courseB.degreeType} · ${courseB.knowledgeArea}`,
          subtext: courseB.description,
        },
      },
      {
        criterion: 'Áreas de Atuação',
        icon: Briefcase,
        cellA: { bullets: courseA.workAreas },
        cellB: { bullets: courseB.workAreas },
      },
      {
        criterion: 'Possibilidades de Carreira',
        icon: TrendingUp,
        cellA: { bullets: courseA.careerPossibilities },
        cellB: { bullets: courseB.careerPossibilities },
      },
      {
        criterion: 'Metodologia',
        icon: Laptop,
        cellA: formatMethodologyCell(courseA),
        cellB: formatMethodologyCell(courseB),
      },
      {
        criterion: 'Perfil Recomendado',
        icon: UserCheck,
        cellA: { subtext: courseA.idealStudentProfile },
        cellB: { subtext: courseB.idealStudentProfile },
      },
      {
        criterion: 'Exemplos de Disciplinas',
        icon: Layers,
        cellA: { bullets: courseA.subjects },
        cellB: { bullets: courseB.subjects },
      },
      {
        criterion: 'Competências Desenvolvidas',
        icon: Award,
        cellA: { bullets: courseA.competencies },
        cellB: { bullets: courseB.competencies },
      },
      {
        criterion: 'Especializações',
        icon: GraduationCap,
        cellA: { bullets: courseA.specializationPossibilities },
        cellB: { bullets: courseB.specializationPossibilities },
      },
      {
        criterion: 'Mensalidade e Condições',
        icon: DollarSign,
        cellA: {
          headline: courseA.commercialInfo.monthlyFeeDisplay,
          accentText: courseA.commercialInfo.scholarshipsAndDiscounts,
        },
        cellB: {
          headline: courseB.commercialInfo.monthlyFeeDisplay,
          accentText: courseB.commercialInfo.scholarshipsAndDiscounts,
        },
      },
    ];
  }, [courseA, courseB]);

  const getCourseBadgeA = (cA: Course, cB: Course) => {
    if (cA.durationSemesters < cB.durationSemesters) return 'MAIS RÁPIDO · FOCO PRÁTICO';
    return `${cA.degreeType.toUpperCase()} · ${cA.modalities.join(' / ').toUpperCase()}`;
  };

  const getCourseBadgeB = (cA: Course, cB: Course) => {
    if (cB.durationSemesters < cA.durationSemesters) return 'MAIS RÁPIDO · FOCO PRÁTICO';
    return `${cB.degreeType.toUpperCase()} · ${cB.modalities.join(' / ').toUpperCase()}`;
  };

  const renderCellContent = (cell: RichComparisonCell, variant: 'a' | 'b') => {
    const bulletColor = variant === 'a' ? 'bg-[#155dfc]' : 'bg-[#059669]';
    const accentColor = variant === 'a' ? 'text-[#155dfc]' : 'text-[#059669]';

    return (
      <div className="space-y-1">
        {cell.headline && (
          <p
            className={`font-display font-bold text-sm sm:text-base text-[#070d19] leading-snug ${
              cell.isTabular ? 'tabular-nums' : ''
            }`}
          >
            {cell.headline}
            {cell.headlineMuted && (
              <span className="font-sans font-normal text-xs text-slate-500 ml-1.5">
                {cell.headlineMuted}
              </span>
            )}
          </p>
        )}
        {cell.subtext && (
          <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">{cell.subtext}</p>
        )}
        {cell.accentText && (
          <p className={`text-xs font-semibold ${accentColor} leading-snug pt-0.5`}>
            {cell.accentText}
          </p>
        )}
        {cell.bullets && cell.bullets.length > 0 && (
          <ul className="space-y-1 pt-0.5">
            {cell.bullets.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-600 leading-snug"
              >
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${bulletColor} shrink-0 mt-1.5`}
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <section
      id="comparador"
      aria-labelledby="comparator-heading"
      className="py-6 sm:py-12 bg-white scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Section Heading matching layout */}
        <div className="max-w-2xl mx-auto text-center mb-5 sm:mb-9">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eef4ff] text-[#155dfc] text-[10px] sm:text-xs font-bold tracking-wider uppercase mb-2.5 sm:mb-3">
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Comparador de Carreiras</span>
          </div>
          <h2
            id="comparator-heading"
            className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl text-[#070d19] tracking-tight mb-1.5 sm:mb-2.5"
          >
            Encontre o seu curso ideal
          </h2>
          <p className="text-xs sm:text-base text-slate-600 leading-relaxed">
            Analise duração, investimento, áreas de atuação e salário lado a lado. Escolha com
            segurança o caminho que combina com seus sonhos.
          </p>
        </div>

        {/* Searchable Dual Selector Floating Card */}
        <div className="max-w-4xl mx-auto bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-[0_12px_40px_rgba(7,13,25,0.08)] p-4 sm:p-8 mb-5 sm:mb-10">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-end gap-2.5 sm:gap-4">
            <SearchableCourseSelect
              id="course-select-a"
              label="1º Curso em avaliação"
              placeholder="Selecione a 1ª graduação..."
              courses={courses}
              selectedId={selectedCourseAId}
              disabledId={selectedCourseBId}
              onSelect={(id) => {
                setValidationError(null);
                onSelectCourses(id, selectedCourseBId);
                const c = courses.find((item) => item.id === id);
                if (c) {
                  trackEvent('course_selected', { slot: 'first', course_slug: c.slug });
                }
              }}
            />

            {/* Discrete VS element */}
            <div className="flex items-center justify-center py-0 lg:pb-1.5 shrink-0">
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#fac800] text-[#070d19] font-display font-extrabold text-xs tracking-wider shadow-md shadow-[#fac800]/30"
              >
                VS
              </span>
            </div>

            <SearchableCourseSelect
              id="course-select-b"
              label="2º Curso em avaliação"
              placeholder="Selecione a 2ª graduação..."
              courses={courses}
              selectedId={selectedCourseBId}
              disabledId={selectedCourseAId}
              onSelect={(id) => {
                setValidationError(null);
                onSelectCourses(selectedCourseAId, id);
                const c = courses.find((item) => item.id === id);
                if (c) {
                  trackEvent('course_selected', { slot: 'second', course_slug: c.slug });
                }
              }}
            />

            <div className="lg:pb-0.5 shrink-0">
              <button
                type="button"
                onClick={handleTriggerCompare}
                disabled={isLoadingComparison}
                className="w-full lg:w-auto h-11 sm:h-12 px-6 inline-flex items-center justify-center gap-2 text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] disabled:opacity-70 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                {isLoadingComparison ? 'Comparando...' : 'Comparar cursos'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>


          {validationError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}
        </div>

        {/* Loading State */}
        {isLoadingComparison && (
          <div
            aria-live="polite"
            className="py-8 sm:py-12 text-center border border-slate-200 rounded-2xl bg-white mb-5 sm:mb-8"
          >
            <p className="text-sm sm:text-base font-medium text-[#070d19]">
              Organizando os critérios acadêmicos e modalidades para sua comparação...
            </p>
          </div>
        )}

        {/* Initial Empty State (before clicking Compare) */}
        {!showResults && !isLoadingComparison && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-5 sm:p-8 text-center">
            <p className="font-display font-semibold text-base sm:text-lg text-[#070d19] mb-1 sm:mb-2">
              Escolha duas graduações acima para comparar lado a lado
            </p>
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              Você poderá analisar duração, tipo de diploma, modalidades disponíveis, exemplos de
              disciplinas, áreas de atuação e receber um resumo personalizado para sua prioridade.
            </p>
          </div>
        )}

        {/* Comparison Results */}
        {showResults && !isLoadingComparison && (
          <div className="space-y-4 sm:space-y-8">
            {/* Comparative Table (Desktop) + Stacked Cards (Mobile) */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm">
              {/* Dark Navy Header Bar matching print */}
              <div className="px-4 sm:px-7 py-4 sm:py-5 bg-[#070d19] text-white">
                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[#fac800]">
                  Comparação Detalhada
                </p>
                <h3 className="font-display font-extrabold text-lg sm:text-2xl text-white mt-0.5">
                  Tabela Comparativa Direta
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  Parâmetros e critérios essenciais lado a lado para sua decisão
                </p>
              </div>

              {/* Mobile-friendly full stacked comparison */}
              <div className="md:hidden">
                <div className="grid grid-cols-2 divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/70">
                  <div className="p-3">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#155dfc]">
                      {getCourseBadgeA(courseA, courseB)}
                    </p>
                    <p className="font-display font-extrabold text-sm text-[#070d19] mt-0.5">
                      {courseA.name}
                    </p>
                    <p className="text-[11px] text-slate-500">{courseA.degreeType}</p>
                  </div>
                  <div className="p-3">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#059669]">
                      {getCourseBadgeB(courseA, courseB)}
                    </p>
                    <p className="font-display font-extrabold text-sm text-[#070d19] mt-0.5">
                      {courseB.name}
                    </p>
                    <p className="text-[11px] text-slate-500">{courseB.degreeType}</p>
                  </div>
                </div>

                <div className="divide-y divide-slate-200">
                  {(showAllDetails
                    ? comparisonRows
                    : comparisonRows.slice(0, visibleRowsCount)
                  ).map((row) => {
                    const RowIcon = row.icon;
                    return (
                      <div key={`mobile-${row.criterion}`} className="p-3 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#070d19]">
                          <RowIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                          <span>{row.criterion}</span>
                        </div>
                        <div className="grid grid-cols-1 gap-1.5">
                          <div className="bg-[#f8fafc] rounded-xl p-2.5 border border-slate-200/80">
                            <p className="text-[11px] font-bold text-[#155dfc] mb-1">
                              {courseA.name}
                            </p>
                            {renderCellContent(row.cellA, 'a')}
                          </div>
                          <div className="bg-[#f8fafc] rounded-xl p-2.5 border border-slate-200/80">
                            <p className="text-[11px] font-bold text-[#059669] mb-1">
                              {courseB.name}
                            </p>
                            {renderCellContent(row.cellB, 'b')}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Desktop side-by-side table matching print */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-white border-b border-slate-200">
                      <th className="py-5 px-6 w-[22%] text-[11px] font-bold uppercase tracking-wider text-slate-400 align-middle">
                        Critério
                      </th>
                      <th className="py-5 px-6 w-[39%] border-l border-slate-200 align-top">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#155dfc]">
                          {getCourseBadgeA(courseA, courseB)}
                        </p>
                        <p className="font-display font-extrabold text-xl text-[#070d19] mt-0.5">
                          {courseA.name}
                        </p>
                        <p className="text-xs font-normal text-slate-500 mt-0.5">
                          {courseA.degreeType} · {courseA.knowledgeArea}
                        </p>
                      </th>
                      <th className="py-5 px-6 w-[39%] border-l border-slate-200 align-top">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#059669]">
                          {getCourseBadgeB(courseA, courseB)}
                        </p>
                        <p className="font-display font-extrabold text-xl text-[#070d19] mt-0.5">
                          {courseB.name}
                        </p>
                        <p className="text-xs font-normal text-slate-500 mt-0.5">
                          {courseB.degreeType} · {courseB.knowledgeArea}
                        </p>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {(showAllDetails
                      ? comparisonRows
                      : comparisonRows.slice(0, visibleRowsCount)
                    ).map((row) => {
                      const RowIcon = row.icon;
                      return (
                        <tr key={row.criterion} className="align-top hover:bg-slate-50/40">
                          <th
                            scope="row"
                            className="py-5 px-6 font-semibold text-sm text-[#070d19] align-middle"
                          >
                            <div className="flex items-center gap-2.5">
                              <RowIcon
                                className="w-4 h-4 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{row.criterion}</span>
                            </div>
                          </th>
                          <td className="py-5 px-6 border-l border-slate-200">
                            {renderCellContent(row.cellA, 'a')}
                          </td>
                          <td className="py-5 px-6 border-l border-slate-200">
                            {renderCellContent(row.cellB, 'b')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Ver mais / Ver menos Toggle Bar */}
              <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
                <div className="flex items-start gap-2 text-xs text-slate-600">
                  <Info className="w-4 h-4 text-[#155dfc] shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    {showAllDetails
                      ? 'Valores de mensalidade, bolsas e disponibilidade por polo variam conforme a campanha vigente.'
                      : `Exibindo ${visibleRowsCount} de ${comparisonRows.length} critérios (inclui disciplinas, carreira e especializações).`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAllDetails((prev) => !prev)}
                  aria-expanded={showAllDetails}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 text-sm font-semibold text-[#155dfc] bg-white hover:bg-[#155dfc]/5 border border-[#155dfc]/30 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{showAllDetails ? 'Ver menos' : 'Ver mais'}</span>
                  {showAllDetails ? (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Unified Post-Comparison Dark Navy Card */}
            <div className="bg-[#070d19] text-white rounded-2xl border border-slate-800 p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-5">
              <div>
                <h4 className="font-display font-bold text-base sm:text-xl text-white">
                  Gostou de algum desses cursos?
                </h4>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  Garanta bolsas com desconto ou fale diretamente com um consultor.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    trackEvent('consultant_cta_click', {
                      origin: 'comparator_post_table_scholarship',
                      course_a: courseA.slug,
                      course_b: courseB.slug,
                    });
                    onOpenInterestModal(
                      courseA,
                      'comparator_post_table_scholarship',
                      `${courseA.name} ou ${courseB.name}`,
                    );
                  }}
                  className="px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors text-center whitespace-nowrap cursor-pointer"
                >
                  Garanta bolsas com desconto
                </button>

                <a
                  href={buildWhatsAppUrl(buildContextualComparisonMessage(courseA, courseB), utm)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEvent('whatsapp_click', {
                      origin: 'comparator_post_table_wpp',
                      course_a: courseA.slug,
                      course_b: courseB.slug,
                    });
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-[#070d19] bg-white hover:bg-slate-100 rounded-xl transition-colors text-center whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#16a34a] shrink-0" aria-hidden="true" />
                  Fale com o consultor
                </a>
              </div>
            </div>

            {/* Priority Selector */}
            <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-[#070d19] shadow-sm p-4 sm:p-8">
              <div>
                <h3 className="font-display font-extrabold text-lg sm:text-2xl text-[#070d19] tracking-tight mb-1">
                  O que mais importa para você nessa escolha?
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mb-3.5 sm:mb-5">
                  Selecione o critério principal para simularmos a melhor trajetória profissional para o seu perfil.
                </p>

                <div className="flex flex-wrap gap-2 sm:gap-2.5 mb-4 sm:mb-6">
                  {PRIORITY_OPTIONS.map((opt) => {
                    const active = selectedPriority === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          onSelectPriority(opt.key);
                          trackEvent('comparison_priority_selected', {
                            priority: opt.key,
                            course_a: courseA.slug,
                            course_b: courseB.slug,
                          });
                        }}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-full text-xs sm:text-sm border transition-colors text-left cursor-pointer ${
                          active
                            ? 'bg-[#070d19] text-white font-bold border-[#070d19] shadow-sm'
                            : 'bg-white text-slate-700 font-medium border-slate-200 hover:border-[#070d19]/40'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            active ? 'bg-white' : 'bg-slate-400'
                          }`}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div
                  aria-live="polite"
                  className="bg-[#f4f8ff] rounded-xl sm:rounded-2xl border border-[#155dfc]/20 p-3.5 sm:p-5 flex items-start gap-3 sm:gap-4"
                >
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#155dfc] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Wand2 className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <p className="font-display font-bold text-xs sm:text-sm text-[#070d19]">
                        Síntese personalizada para sua prioridade
                      </p>
                      <span className="px-2 py-0.5 rounded-full bg-[#155dfc]/10 text-[#155dfc] text-[10px] sm:text-[11px] font-bold">
                        Recomendação Ativa
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {buildPersonalizedPriorityAnalysis(courseA, courseB)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
