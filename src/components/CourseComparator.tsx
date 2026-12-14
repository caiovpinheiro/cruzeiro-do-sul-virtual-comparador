import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Briefcase,
  Check,
  ChevronDown,
  GraduationCap,
  Info,
  Lock,
  MessageCircle,
  Search,
  UserCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AFINIDADE_ROTULOS,
  type AfinidadeNivel,
  type CourseComparisonResponse,
  type CourseInsight,
} from '../comparison/courseInsights';
import { buildWhatsAppUrl } from '../config/integrations';
import type { Course, UtmParams } from '../types/course';
import { requestCourseComparison } from '../utils/aiComparison';
import { trackEvent } from '../utils/tracking';

interface CourseComparatorProps {
  courses: Course[];
  selectedCourseAId: string;
  selectedCourseBId: string;
  onSelectCourses: (idA: string, idB: string) => void;
  onCompareExecuted: (courseA: Course, courseB: Course) => void;
  onOpenInterestModal: (course: Course, source: string, customInterestLabel?: string) => void;
  /** Mercado de trabalho e perfil do estudante ficam com blur até o candidato preencher o formulário. */
  isUnlocked: boolean;
  /** Nome informado no formulário (para a mensagem do WhatsApp). */
  leadName?: string;
  onRequestUnlock: (courseA: Course, courseB: Course) => void;
  utm: UtmParams;
  hasCompared: boolean;
}

interface ComparedResult {
  courseA: Course;
  courseB: Course;
  response: CourseComparisonResponse;
}

/** Item com título e explicação (ex.: área → o que o profissional faz). */
interface PairItem {
  title: string;
  text: string;
}

type CellValue =
  | string
  | string[]
  | { kind: 'list'; intro?: string; items: string[] }
  | { kind: 'pairs'; intro?: string; items: PairItem[] }
  | { kind: 'levels'; items: AfinidadeNivel[] };

interface ComparisonRow {
  criterion: string;
  value: (insight: CourseInsight) => CellValue;
}

interface ComparisonBlock {
  title: string;
  icon: LucideIcon;
  rows: ComparisonRow[];
}

/** Os três blocos que o candidato vê, na ordem pedida. */
const COMPARISON_BLOCKS: ComparisonBlock[] = [
  {
    title: 'Informações sobre o curso',
    icon: GraduationCap,
    rows: [
      { criterion: 'Duração do curso', value: (i) => i.duracao },
      { criterion: 'Tipo de formação', value: (i) => i.tipoFormacao },
      { criterion: 'Modalidades disponíveis', value: (i) => i.modalidades.join(' · ') },
      { criterion: 'Obrigatoriedade de estágio', value: (i) => i.estagioObrigatorio },
    ],
  },
  {
    title: 'Mercado de trabalho',
    icon: Briefcase,
    rows: [
      {
        criterion: 'Principais áreas de atuação',
        value: (i) => ({
          kind: 'pairs',
          intro: i.resumoMercado || undefined,
          items: i.areasAtuacaoDetalhe.map((a) => ({ title: a.area, text: a.descricao })),
        }),
      },
      { criterion: 'Cargos que pode ocupar', value: (i) => i.cargos },
      { criterion: 'Média salarial', value: (i) => i.mediaSalarial },
      { criterion: 'Salário em início de carreira', value: (i) => i.faixaSalarialInicial },
      { criterion: 'Trabalho remoto', value: (i) => i.trabalhoRemoto },
      { criterion: 'Setores e empresas que contratam', value: (i) => i.setoresEmpresas },
    ],
  },
  {
    title: 'Perfil do estudante',
    icon: UserCheck,
    rows: [
      {
        criterion: 'Para quem o curso é indicado',
        value: (i) =>
          i.indicadoPara.length > 0
            ? { kind: 'list', intro: 'Boa opção para pessoas que:', items: i.indicadoPara }
            : i.perfilProfissional,
      },
      {
        criterion: 'Afinidade com áreas do conhecimento',
        value: (i) =>
          i.afinidadeNiveis.length > 0 ? { kind: 'levels', items: i.afinidadeNiveis } : i.afinidade.join(' · '),
      },
      {
        criterion: 'Conhecimentos desenvolvidos',
        value: (i) => ({
          kind: 'pairs',
          items: i.conhecimentosDetalhe.map((c) => ({ title: c.conhecimento, text: c.aplicacao })),
        }),
      },
    ],
  },
];

function Bullets({ items, variant }: { items: string[]; variant: 'a' | 'b' }) {
  const bulletColor = variant === 'a' ? 'bg-[#155dfc]' : 'bg-[#059669]';
  return (
    <ul className="space-y-1">
      {items.map((item, idx) => (
        <li
          key={`${idx}-${item}`}
          className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-600 leading-snug"
        >
          <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${bulletColor} shrink-0 mt-1.5`} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Intro({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed mb-2">{text}</p>;
}

/** Barras de 5 segmentos: intensidade de contato com cada área durante a graduação. */
function AffinityLevels({ items, variant }: { items: AfinidadeNivel[]; variant: 'a' | 'b' }) {
  const fill = variant === 'a' ? 'bg-[#155dfc]' : 'bg-[#059669]';
  return (
    <ul className="space-y-2">
      {items.map(({ area, nivel }) => (
        <li key={area}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs sm:text-[13px] font-semibold text-slate-700">{area}</span>
            <span className="text-[11px] text-slate-500">{AFINIDADE_ROTULOS[nivel]}</span>
          </div>
          <div
            className="mt-1 grid grid-cols-5 gap-1"
            role="img"
            aria-label={`${area}: ${AFINIDADE_ROTULOS[nivel]} (${nivel} de 5)`}
          >
            {[1, 2, 3, 4, 5].map((step) => (
              <span key={step} className={`h-1.5 rounded-full ${step <= nivel ? fill : 'bg-slate-200'}`} />
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

function CellContent({ value, variant }: { value: CellValue; variant: 'a' | 'b' }) {
  if (typeof value === 'string') {
    return <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">{value}</p>;
  }
  if (Array.isArray(value)) {
    return <Bullets items={value} variant={variant} />;
  }
  if (value.kind === 'levels') {
    return <AffinityLevels items={value.items} variant={variant} />;
  }
  if (value.kind === 'list') {
    return (
      <>
        <Intro text={value.intro} />
        <Bullets items={value.items} variant={variant} />
      </>
    );
  }
  // Pares título + explicação; sem explicação (só catálogo), vira lista simples.
  const hasText = value.items.some((item) => item.text);
  if (!hasText) {
    return (
      <>
        <Intro text={value.intro} />
        <Bullets items={value.items.map((item) => item.title)} variant={variant} />
      </>
    );
  }
  const titleColor = variant === 'a' ? 'text-[#155dfc]' : 'text-[#059669]';
  return (
    <>
      <Intro text={value.intro} />
      <dl className="divide-y divide-slate-200/80">
        {value.items.map((item, idx) => (
          <div key={`${idx}-${item.title}`} className="py-1.5 first:pt-0 last:pb-0">
            <dt className={`text-xs sm:text-[13px] font-semibold ${titleColor}`}>{item.title}</dt>
            {item.text && <dd className="text-xs sm:text-[13px] text-slate-600 leading-snug">{item.text}</dd>}
          </div>
        ))}
      </dl>
    </>
  );
}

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
  onSelectCourses,
  onCompareExecuted,
  onOpenInterestModal,
  isUnlocked,
  leadName,
  onRequestUnlock,
  utm,
  hasCompared,
}: CourseComparatorProps) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isLoadingComparison, setIsLoadingComparison] = useState(false);
  const [compared, setCompared] = useState<ComparedResult | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  const courseA = courses.find((c) => c.id === selectedCourseAId);
  const courseB = courses.find((c) => c.id === selectedCourseBId);

  const handleTriggerCompare = async () => {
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

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setIsLoadingComparison(true);

    try {
      const response = await requestCourseComparison(courseA, courseB, controller.signal);
      if (controller.signal.aborted) return;
      setCompared({ courseA, courseB, response });
      onCompareExecuted(courseA, courseB);
      trackEvent('course_comparison_completed', {
        course_a: courseA.slug,
        course_b: courseB.slug,
        course_a_type: courseA.degreeType,
        course_b_type: courseB.degreeType,
        source: response.source,
      });
    } catch {
      // Só chega aqui quando outra comparação substituiu esta.
    } finally {
      if (!controller.signal.aborted) setIsLoadingComparison(false);
    }
  };

  const buildEnrollmentMessage = (cA: Course, cB: Course): string => {
    const firstName = leadName?.trim().split(/\s+/)[0];
    return `Olá!${firstName ? ` Sou ${firstName}.` : ''} Comparei ${cA.name} e ${cB.name} no comparador da Cruzeiro do Sul Virtual e quero seguir com a inscrição.`;
  };

  const buildContextualComparisonMessage = (cA: Course, cB: Course): string =>
    `Olá! Estou comparando ${cA.name} e ${cB.name} na Cruzeiro do Sul Virtual. Gostaria de entender melhor as diferenças e consultar as condições de matrícula.`;

  const getCourseBadge = (course: Course, other: Course) => {
    if (course.durationSemesters < other.durationSemesters) return 'MAIS RÁPIDO · FOCO PRÁTICO';
    return `${course.degreeType.toUpperCase()} · ${course.modalities.join(' / ').toUpperCase()}`;
  };

  const showResults = Boolean(hasCompared && compared) && !isLoadingComparison;

  const renderBlock = (block: ComparisonBlock, response: CourseComparisonResponse) => {
    const BlockIcon = block.icon;
    return (
      <div key={block.title} className="border-b border-slate-200 last:border-b-0">
        <div className="px-4 sm:px-6 py-3 bg-[#eef4ff] flex items-center gap-2">
          <BlockIcon className="w-4 h-4 text-[#155dfc] shrink-0" aria-hidden="true" />
          <h4 className="font-display font-bold text-sm sm:text-base text-[#070d19]">
            {block.title}
          </h4>
        </div>

        {/* Mobile: critério por critério, um curso embaixo do outro */}
        <div className="md:hidden divide-y divide-slate-200">
          {block.rows.map((row) => (
            <div key={row.criterion} className="p-3 space-y-2">
              <p className="text-xs font-bold text-[#070d19]">{row.criterion}</p>
              {header.map(({ course, color, variant }, idx) => (
                <div key={course.id} className="bg-[#f8fafc] rounded-xl p-2.5 border border-slate-200/80">
                  <p className={`text-[11px] font-bold mb-1 ${color}`}>{course.name}</p>
                  <CellContent value={row.value(response.courses[idx])} variant={variant} />
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Desktop: tabela lado a lado */}
        <table className="hidden md:table w-full text-left border-collapse table-fixed">
          <caption className="sr-only">{block.title}</caption>
          <colgroup>
            <col className="w-[22%]" />
            <col className="w-[39%]" />
            <col className="w-[39%]" />
          </colgroup>
          <tbody className="divide-y divide-slate-200">
            {block.rows.map((row) => (
              <tr key={row.criterion} className="align-top hover:bg-slate-50/40">
                <th scope="row" className="py-4 px-6 font-semibold text-sm text-[#070d19]">
                  {row.criterion}
                </th>
                {header.map(({ course, variant }, idx) => (
                  <td key={course.id} className="py-4 px-6 border-l border-slate-200">
                    <CellContent value={row.value(response.courses[idx])} variant={variant} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };


  const header = useMemo(
    () =>
      compared
        ? [
            { course: compared.courseA, other: compared.courseB, color: 'text-[#155dfc]', variant: 'a' as const },
            { course: compared.courseB, other: compared.courseA, color: 'text-[#059669]', variant: 'b' as const },
          ]
        : [],
    [compared],
  );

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
            <div
              aria-hidden="true"
              className="w-8 h-8 mx-auto mb-3 rounded-full border-[3px] border-slate-200 border-t-[#155dfc] animate-spin"
            />
            <p className="text-sm sm:text-base font-medium text-[#070d19]">
              Preparando a comparação dos cursos...
            </p>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Estamos reunindo informações sobre o curso, o mercado de trabalho e o perfil do estudante.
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
              Você verá duração, tipo de formação, modalidades, estágio, áreas de atuação, cargos,
              salários, trabalho remoto e o perfil de estudante de cada curso.
            </p>
          </div>
        )}

        {/* Comparison Results */}
        {showResults && compared && (
          <div className="space-y-4 sm:space-y-8">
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
                  Curso, mercado de trabalho e perfil do estudante lado a lado
                </p>
              </div>

              {/* Course names */}
              <div className="grid grid-cols-2 md:grid-cols-[22%_39%_39%] divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/70">
                <div className="hidden md:flex items-center px-6 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Critério
                </div>
                {header.map(({ course, other, color }) => (
                  <div key={course.id} className="p-3 sm:px-6 sm:py-5">
                    <p className={`text-[10px] font-extrabold uppercase tracking-wider ${color}`}>
                      {getCourseBadge(course, other)}
                    </p>
                    <p className="font-display font-extrabold text-sm sm:text-xl text-[#070d19] mt-0.5">
                      {course.name}
                    </p>
                    <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                      {course.degreeType} · {course.knowledgeArea}
                    </p>
                  </div>
                ))}
              </div>

              {renderBlock(COMPARISON_BLOCKS[0], compared.response)}

              {isUnlocked ? (
                COMPARISON_BLOCKS.slice(1).map((block) => renderBlock(block, compared.response))
              ) : (
                <div className="relative">
                  {/* Prévia com blur: só para mostrar que há mais conteúdo; não é lida nem focável. */}
                  <div
                    aria-hidden="true"
                    inert
                    className="max-h-[300px] sm:max-h-[280px] overflow-hidden blur-[5px] select-none pointer-events-none"
                  >
                    {COMPARISON_BLOCKS.slice(1).map((block) => renderBlock(block, compared.response))}
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-b from-white/30 via-white/60 to-white" />
                  <div className="absolute inset-0 flex items-center justify-center px-4 py-3">
                    <div className="w-full max-w-md bg-white/95 backdrop-blur-sm border border-slate-200 rounded-2xl shadow-xl p-5 sm:p-6 text-center">
                      <div className="w-10 h-10 mx-auto rounded-xl bg-[#eef4ff] text-[#155dfc] flex items-center justify-center">
                        <Lock className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <p className="font-display font-bold text-base sm:text-lg text-[#070d19] mt-3">
                        Veja a comparação completa
                      </p>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1">
                        Mercado de trabalho, salários, trabalho remoto e perfil do estudante de{' '}
                        {compared.courseA.name} e {compared.courseB.name}.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          trackEvent('comparator_unlock_click', {
                            course_a: compared.courseA.slug,
                            course_b: compared.courseB.slug,
                          });
                          onRequestUnlock(compared.courseA, compared.courseB);
                        }}
                        className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors cursor-pointer"
                      >
                        Ver mais
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-50 border-t border-slate-200 flex items-start gap-2 text-xs text-slate-600">
                <Info className="w-4 h-4 text-[#155dfc] shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  Salários são estimativas do mercado brasileiro e variam conforme região, empresa e
                  experiência. Estágio, modalidades e disponibilidade por polo devem ser confirmados
                  com um consultor.
                </p>
              </div>
            </div>

            {isUnlocked ? (
              /* Fim da comparação liberada: o pedido do formulário segue para o WhatsApp. */
              <div className="bg-[#070d19] text-white rounded-2xl border border-slate-800 p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-5">
                <div>
                  <h4 className="font-display font-bold text-base sm:text-xl text-white">
                    {leadName ? `Pronto para o próximo passo, ${leadName}?` : 'Pronto para o próximo passo?'}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                    Um consultor da Cruzeiro do Sul Virtual continua com você pelo WhatsApp, com bolsas e
                    condições para {compared.courseA.name} ou {compared.courseB.name}.
                  </p>
                </div>
                <a
                  href={buildWhatsAppUrl(buildEnrollmentMessage(compared.courseA, compared.courseB), utm)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEvent('comparator_enrollment_click', {
                      course_a: compared.courseA.slug,
                      course_b: compared.courseB.slug,
                    });
                    trackEvent('whatsapp_click', {
                      origin: 'comparator_enrollment',
                      course_a: compared.courseA.slug,
                      course_b: compared.courseB.slug,
                    });
                  }}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 sm:py-3.5 text-sm sm:text-base font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors text-center whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Vamos seguir com a inscrição
                </a>
              </div>
            ) : (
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
                        course_a: compared.courseA.slug,
                        course_b: compared.courseB.slug,
                      });
                      onOpenInterestModal(
                        compared.courseA,
                        'comparator_post_table_scholarship',
                        `${compared.courseA.name} ou ${compared.courseB.name}`,
                      );
                    }}
                    className="px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors text-center whitespace-nowrap cursor-pointer"
                  >
                    Garanta bolsas com desconto
                  </button>

                  <a
                    href={buildWhatsAppUrl(
                      buildContextualComparisonMessage(compared.courseA, compared.courseB),
                      utm,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      trackEvent('whatsapp_click', {
                        origin: 'comparator_post_table_wpp',
                        course_a: compared.courseA.slug,
                        course_b: compared.courseB.slug,
                      });
                    }}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-[#070d19] bg-white hover:bg-slate-100 rounded-xl transition-colors text-center whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 text-[#16a34a] shrink-0" aria-hidden="true" />
                    Fale com o consultor
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
