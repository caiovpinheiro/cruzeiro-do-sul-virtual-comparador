import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  ClipboardList,
  Lightbulb,
  MessageCircle,
  MessageSquare,
  Search,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { buildWhatsAppUrl } from '../config/integrations';
import type { Course, UtmParams } from '../types/course';
import {
  requestAiComparison,
  sendComparisonFeedback,
  type AiComparisonResult,
} from '../utils/aiComparison';
import { trackEvent } from '../utils/tracking';

interface CourseComparatorProps {
  courses: Course[];
  selectedCourseAId: string;
  selectedCourseBId: string;
  onSelectCourses: (idA: string, idB: string) => void;
  onCompareExecuted: (courseA: Course, courseB: Course) => void;
  onOpenInterestModal: (course: Course, source: string, customInterestLabel?: string) => void;
  utm: UtmParams;
  hasCompared: boolean;
}

interface ComparedResult {
  courseA: Course;
  courseB: Course;
  result: AiComparisonResult;
}

/** Markdown da IA com o visual da LP (títulos, listas e tabela). */
const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h4 className="font-display font-extrabold text-base sm:text-lg text-[#070d19] mt-4 first:mt-0 mb-2">{children}</h4>
  ),
  h2: ({ children }) => (
    <h4 className="font-display font-extrabold text-base sm:text-lg text-[#070d19] mt-4 first:mt-0 mb-2">{children}</h4>
  ),
  h3: ({ children }) => (
    <h4 className="font-display font-bold text-sm sm:text-base text-[#070d19] mt-4 first:mt-0 mb-2">{children}</h4>
  ),
  p: ({ children }) => <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-2 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-[#070d19]">{children}</strong>,
  ul: ({ children }) => <ul className="space-y-1.5 mb-2 last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1.5 mb-2 last:mb-0">{children}</ol>,
  li: ({ children }) => (
    <li className="flex items-start gap-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
      <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#155dfc] shrink-0 mt-2" />
      <span>{children}</span>
    </li>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-left border-collapse min-w-[520px]">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="border-b border-slate-200">{children}</thead>,
  tbody: ({ children }) => <tbody className="divide-y divide-slate-200">{children}</tbody>,
  th: ({ children }) => (
    <th className="py-3 px-3 sm:px-4 text-[11px] font-bold uppercase tracking-wider text-slate-500 align-bottom">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="py-3 px-3 sm:px-4 text-xs sm:text-sm text-slate-600 align-top first:font-semibold first:text-[#070d19]">
      {children}
    </td>
  ),
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#155dfc] underline">
      {children}
    </a>
  ),
};

function MarkdownBlock({ text }: { text: string }) {
  return (
    <Markdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
      {text}
    </Markdown>
  );
}

function ResultSection({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="px-4 sm:px-7 py-4 sm:py-6">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="w-4 h-4 text-[#155dfc] shrink-0" aria-hidden="true" />
        <h4 className="font-display font-bold text-sm sm:text-base text-[#070d19]">{title}</h4>
      </div>
      <MarkdownBlock text={text} />
    </div>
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
  utm,
  hasCompared,
}: CourseComparatorProps) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isLoadingComparison, setIsLoadingComparison] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [compared, setCompared] = useState<ComparedResult | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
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
    setRequestError(null);
    setFeedbackText('');
    setFeedbackStatus('idle');

    try {
      const result = await requestAiComparison(courseA.name, courseB.name, controller.signal);
      if (controller.signal.aborted) return;
      setCompared({ courseA, courseB, result });
      onCompareExecuted(courseA, courseB);
      trackEvent('course_comparison_completed', {
        course_a: courseA.slug,
        course_b: courseB.slug,
        course_a_type: courseA.degreeType,
        course_b_type: courseB.degreeType,
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      setCompared(null);
      setRequestError(
        error instanceof Error && error.message
          ? `Erro ao processar solicitação: ${error.message}`
          : 'Erro ao processar solicitação. Tente novamente.',
      );
      trackEvent('course_comparison_error', { course_a: courseA.slug, course_b: courseB.slug });
    } finally {
      if (!controller.signal.aborted) setIsLoadingComparison(false);
    }
  };

  const handleSendFeedback = async (e: FormEvent) => {
    e.preventDefault();
    if (!compared || !feedbackText.trim()) return;
    setFeedbackStatus('sending');
    try {
      await sendComparisonFeedback(feedbackText.trim(), compared.courseA.name, compared.courseB.name);
      setFeedbackStatus('sent');
      setFeedbackText('');
      trackEvent('comparison_feedback_sent', {
        course_a: compared.courseA.slug,
        course_b: compared.courseB.slug,
      });
    } catch {
      setFeedbackStatus('error');
    }
  };

  const buildContextualComparisonMessage = (cA: Course, cB: Course): string =>
    `Olá! Estou comparando ${cA.name} e ${cB.name} na Cruzeiro do Sul Virtual. Gostaria de entender melhor as diferenças e consultar as condições de matrícula.`;

  const getCourseBadge = (course: Course, other: Course) => {
    if (course.durationSemesters < other.durationSemesters) return 'MAIS RÁPIDO · FOCO PRÁTICO';
    return `${course.degreeType.toUpperCase()} · ${course.modalities.join(' / ').toUpperCase()}`;
  };

  const showResults = Boolean(hasCompared && compared) && !isLoadingComparison;

  const sections = useMemo(() => {
    if (!compared) return [];
    const r = compared.result;
    return [
      { icon: ClipboardList, title: 'Análises Individuais dos Cursos', text: r.analisesMd },
      { icon: BarChart3, title: 'Tabela Comparativa', text: r.tabelaMd },
      { icon: Lightbulb, title: 'Conclusão e Recomendações', text: r.conclusaoMd },
      { icon: ClipboardList, title: 'Análise Inteligente', text: r.textoMd },
    ].filter((s) => s.text);
  }, [compared]);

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
              Processando sua solicitação...
            </p>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Nossa análise inteligente pode levar alguns segundos.
            </p>
          </div>
        )}

        {/* Request error */}
        {requestError && !isLoadingComparison && (
          <div
            role="alert"
            className="mb-5 sm:mb-8 flex items-center gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl px-4 py-3"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{requestError}</span>
          </div>
        )}

        {/* Initial Empty State (before clicking Compare) */}
        {!showResults && !isLoadingComparison && !requestError && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-5 sm:p-8 text-center">
            <p className="font-display font-semibold text-base sm:text-lg text-[#070d19] mb-1 sm:mb-2">
              Escolha duas graduações acima para comparar lado a lado
            </p>
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              Você receberá uma análise de cada curso, uma tabela comparativa direta e uma conclusão
              com recomendações para a sua escolha.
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
                  Análise Inteligente
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  {compared.courseA.name} vs {compared.courseB.name}
                </p>
              </div>

              <div className="grid grid-cols-2 divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/70">
                {[
                  { course: compared.courseA, other: compared.courseB, color: 'text-[#155dfc]' },
                  { course: compared.courseB, other: compared.courseA, color: 'text-[#059669]' },
                ].map(({ course, other, color }) => (
                  <div key={course.id} className="p-3 sm:px-7 sm:py-4">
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

              <div className="divide-y divide-slate-200">
                {sections.map((s) => (
                  <ResultSection key={s.title} icon={s.icon} title={s.title} text={s.text} />
                ))}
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

            {/* Feedback sobre a comparação (mesma lógica do painel) */}
            <form
              onSubmit={handleSendFeedback}
              className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-[#070d19] shadow-sm p-4 sm:p-8"
            >
              <div className="flex items-center gap-2 mb-1">
                <MessageSquare className="w-5 h-5 text-[#155dfc]" aria-hidden="true" />
                <h3 className="font-display font-extrabold text-lg sm:text-2xl text-[#070d19] tracking-tight">
                  Feedback sobre a comparação
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mb-3.5 sm:mb-5">
                Conte o que achou desta análise. Sua opinião ajuda a melhorar as próximas comparações.
              </p>
              <label htmlFor="comparison-feedback" className="sr-only">
                Feedback sobre a comparação
              </label>
              <textarea
                id="comparison-feedback"
                required
                maxLength={2000}
                rows={4}
                value={feedbackText}
                onChange={(e) => {
                  setFeedbackText(e.target.value);
                  if (feedbackStatus !== 'sending') setFeedbackStatus('idle');
                }}
                placeholder="Escreva seu feedback sobre a comparação aqui..."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/20 transition-colors"
              />
              <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3">
                <button
                  type="submit"
                  disabled={feedbackStatus === 'sending' || !feedbackText.trim()}
                  className="h-11 px-6 inline-flex items-center justify-center gap-2 text-sm font-bold text-white bg-[#070d19] hover:bg-[#1a2333] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                >
                  {feedbackStatus === 'sending' ? 'Enviando...' : 'Enviar avaliação'}
                </button>
                <p aria-live="polite" className="text-sm">
                  {feedbackStatus === 'sent' && (
                    <span className="inline-flex items-center gap-1.5 text-[#059669] font-medium">
                      <Check className="w-4 h-4" aria-hidden="true" />
                      Feedback enviado com sucesso! Obrigado pela sua avaliação.
                    </span>
                  )}
                  {feedbackStatus === 'error' && (
                    <span className="text-red-700">Erro ao enviar feedback. Tente novamente.</span>
                  )}
                </p>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
