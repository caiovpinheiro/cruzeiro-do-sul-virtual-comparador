import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  DollarSign,
  Flame,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Info,
  Laptop,
  Leaf,
  Lightbulb,
  Megaphone,
  RefreshCw,
  Rocket,
  Scale,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { buildWhatsAppUrl } from '../config/integrations';
import type {
  Course,
  CourseRecommendation,
  QuizAnswers,
  QuizAreaKey,
  UtmParams,
} from '../types/course';
import { recommendCourses } from '../utils/recommendationEngine';
import { trackEvent } from '../utils/tracking';
import { ResilientImage } from './ResilientImage';

interface CourseFinderQuizProps {
  courses: Course[];
  answers: QuizAnswers;
  onUpdateAnswers: (next: QuizAnswers) => void;
  onOpenInterestModal: (course: Course, source: string) => void;
  onRecommendationsChange: (recommendedNames: string[], preferredModality?: string) => void;
  utm: UtmParams;
}

const TOTAL_STEPS = 6;

const STEP_META: Record<number, { eyebrow: string; title: string; hint: string }> = {
  1: {
    eyebrow: 'OBJETIVO PRINCIPAL',
    title: 'Qual é a sua principal prioridade profissional hoje?',
    hint: 'Quase no seu match perfeito!',
  },
  2: {
    eyebrow: 'TEMPO DE FORMAÇÃO',
    title: 'Em quanto tempo você gostaria de concluir sua graduação?',
    hint: 'Ajustando o ritmo ideal!',
  },
  3: {
    eyebrow: 'MODALIDADE DE ESTUDO',
    title: 'Como você prefere estudar?',
    hint: 'Adaptando à sua rotina!',
  },
  4: {
    eyebrow: 'ÁREAS DE INTERESSE',
    title: 'Quais áreas despertam mais seu interesse?',
    hint: 'Falta pouco para o resultado!',
  },
  5: {
    eyebrow: 'ROTINA E DISPONIBILIDADE',
    title: 'Como é sua disponibilidade para estudar?',
    hint: 'Penúltima etapa!',
  },
  6: {
    eyebrow: 'FATOR DECISIVO',
    title: 'O que mais pesa na sua decisão?',
    hint: 'Último passo para seu match!',
  },
};

export function CourseFinderQuiz({
  courses,
  answers,
  onUpdateAnswers,
  onOpenInterestModal,
  onRecommendationsChange,
  utm,
}: CourseFinderQuizProps) {
  const [step, setStep] = useState<number>(1);
  const [showResults, setShowResults] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);

  const result = showResults ? recommendCourses(courses, answers) : null;

  useEffect(() => {
    if (showResults && result) {
      const names = result.recommendations.map((r) => r.course.name);
      const modalityLabel =
        answers.modalityPreference === 'ead'
          ? 'EAD'
          : answers.modalityPreference === 'semipresencial'
            ? 'Semipresencial'
            : undefined;
      onRecommendationsChange(names, modalityLabel);
      trackEvent('course_recommendation_view', {
        recommended_courses: result.recommendations.map((r) => r.course.slug),
        used_fallback: result.usedFallback,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResults]);

  const markQuizStartIfNeeded = () => {
    if (!hasStarted) {
      setHasStarted(true);
      trackEvent('course_quiz_start', { initial_step: step });
    }
  };

  const canAdvance = (): boolean => {
    switch (step) {
      case 1:
        return Boolean(answers.objective);
      case 2:
        return Boolean(answers.durationPreference);
      case 3:
        return Boolean(answers.modalityPreference);
      case 4:
        return answers.interestAreas.length > 0;
      case 5:
        return Boolean(answers.studyAvailability);
      case 6:
        return Boolean(answers.decisionFactor);
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (!canAdvance()) return;

    trackEvent('course_quiz_step_completed', {
      step_number: step,
    });

    if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
    } else {
      setShowResults(true);
      const computed = recommendCourses(courses, answers);
      trackEvent('course_quiz_completed', {
        modality_preference: answers.modalityPreference,
        duration_preference: answers.durationPreference,
        decision_factor: answers.decisionFactor,
        recommended_count: computed.recommendations.length,
      });
    }
  };

  const handleBack = () => {
    if (showResults) {
      setShowResults(false);
      setStep(TOTAL_STEPS);
      return;
    }
    if (step > 1) {
      setStep((s) => s - 1);
    }
  };

  const handleReset = () => {
    onUpdateAnswers({
      objective: '',
      durationPreference: '',
      modalityPreference: '',
      interestAreas: [],
      studyAvailability: '',
      decisionFactor: '',
    });
    setStep(1);
    setShowResults(false);
  };

  const toggleArea = (areaKey: QuizAreaKey | 'sem_preferencia') => {
    markQuizStartIfNeeded();
    if (areaKey === 'sem_preferencia') {
      onUpdateAnswers({
        ...answers,
        interestAreas: answers.interestAreas.includes('sem_preferencia')
          ? []
          : ['sem_preferencia'],
      });
      return;
    }

    const withoutNone = answers.interestAreas.filter((a) => a !== 'sem_preferencia');
    const exists = withoutNone.includes(areaKey);
    const nextAreas = exists
      ? withoutNone.filter((a) => a !== areaKey)
      : [...withoutNone, areaKey];
    onUpdateAnswers({
      ...answers,
      interestAreas: nextAreas,
    });
  };

  const modalityText =
    answers.modalityPreference === 'ead'
      ? 'EAD'
      : answers.modalityPreference === 'semipresencial'
        ? 'Semipresencial'
        : 'EAD ou Semipresencial';

  const progressPercentage = showResults ? 100 : Math.round((step / TOTAL_STEPS) * 100);
  const activeMeta = STEP_META[step] || STEP_META[1];

  return (
    <section
      id="encontre-seu-curso"
      aria-labelledby="quiz-heading"
      className="relative py-7 sm:py-14 bg-[#070d19] text-white border-y border-slate-800/80 scroll-mt-20 overflow-hidden"
    >
      {/* Subtle Ambient Background Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.08),transparent_60%)]"
      />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Header matching layout */}
        <div className="max-w-3xl mx-auto text-center mb-5 sm:mb-9">
          <h2
            id="quiz-heading"
            className="font-display font-extrabold text-2xl sm:text-4xl lg:text-[42px] text-white tracking-tight leading-[1.12] mb-2 sm:mb-3"
          >
            Qual graduação combina{' '}
            <span className="text-[#22d3ee]">mais com o seu momento?</span>
          </h2>

          <p className="text-xs sm:text-base text-slate-300 leading-relaxed max-w-xl mx-auto">
            Em dúvida? Responda a um quiz rápido e encontre o curso ideal para a sua rotina.
          </p>
        </div>

        {/* Quiz Flow */}
        {!showResults && (
          <div className="max-w-5xl mx-auto bg-[#0c1425] rounded-2xl border border-slate-800/90 shadow-2xl p-4 sm:p-8 lg:p-10">
            {/* Centered Progress Bar & Step Indicator */}
            <div className="max-w-lg mx-auto mb-5 sm:mb-8">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs sm:text-sm font-semibold mb-2.5">
                <span className="inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#fac800] text-[#070d19] font-bold text-xs tabular-nums">
                  {step}
                </span>
                <span className="text-white tabular-nums">
                  Etapa {step} de {TOTAL_STEPS}
                </span>
                <span className="inline-flex items-center gap-1 text-[#22d3ee] font-semibold">
                  <Flame className="w-3.5 h-3.5 text-[#fac800]" aria-hidden="true" />
                  <span>{activeMeta.hint}</span>
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#fac800] via-[#a3e635] to-[#22d3ee] transition-all duration-300 rounded-full"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>

            {/* Centered Question Title */}
            <div className="text-center mb-4 sm:mb-7">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[#22d3ee] mb-1 sm:mb-1.5">
                {activeMeta.eyebrow}
              </p>
              <h3 className="font-display font-bold text-lg sm:text-2xl text-white">
                {activeMeta.title}
              </h3>
              {step === 4 && (
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Você pode selecionar uma ou mais opções.
                </p>
              )}
            </div>

            {/* Question 1 */}
            {step === 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {[
                  {
                    key: 'primeiro_emprego',
                    label: 'Conseguir meu 1º emprego',
                    desc: 'Quero entrar rápido no mercado e ter um currículo forte.',
                    icon: Briefcase,
                  },
                  {
                    key: 'crescer_empresa',
                    label: 'Subir de cargo / Promoção',
                    desc: 'Já trabalho, mas preciso de um diploma superior para ser promovido.',
                    icon: TrendingUp,
                  },
                  {
                    key: 'mudar_area',
                    label: 'Mudar de área (Transição)',
                    desc: 'Quero migrar para tecnologia, finanças ou gestão com segurança.',
                    icon: Compass,
                  },
                  {
                    key: 'empreender',
                    label: 'Abrir meu próprio negócio',
                    desc: 'Quero conhecimento prático para empreender e liderar projetos.',
                    icon: Rocket,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = answers.objective === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        markQuizStartIfNeeded();
                        onUpdateAnswers({
                          ...answers,
                          objective: opt.key as QuizAnswers['objective'],
                        });
                      }}
                      className={`group p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border text-left flex items-start sm:flex-col gap-3 sm:gap-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#162038] border-2 border-[#fac800] ring-1 ring-[#fac800]/30'
                          : 'bg-[#121c30] border-slate-700/60 hover:bg-[#16223a] hover:border-slate-500'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 sm:mb-4 transition-colors ${
                          active
                            ? 'bg-[#fac800] text-[#070d19]'
                            : 'bg-[#1b2740] border border-slate-700/60 text-[#22d3ee]'
                        }`}
                      >
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p
                          className={`font-display font-bold text-sm sm:text-[15px] leading-snug mb-0.5 sm:mb-1.5 ${
                            active ? 'text-[#fac800]' : 'text-white'
                          }`}
                        >
                          {opt.label}
                        </p>
                        <p className="text-xs text-slate-400 leading-relaxed">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Question 2 */}
            {step === 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {[
                  {
                    key: 'ate_2',
                    label: 'Até 2 anos',
                    desc: 'Formação Tecnóloga focada e rápida para atuar logo.',
                    icon: Clock,
                  },
                  {
                    key: '2_a_3',
                    label: 'Entre 2 e 3 anos',
                    desc: 'Equilíbrio entre ritmo ágil e base prática sólida.',
                    icon: CalendarClock,
                  },
                  {
                    key: 'mais_4',
                    label: '4 anos ou mais',
                    desc: 'Bacharelado ou Licenciatura com formação completa.',
                    icon: Award,
                  },
                  {
                    key: 'sem_prioridade',
                    label: 'Sem preferência',
                    desc: 'O foco é escolher a área certa para o meu perfil.',
                    icon: Lightbulb,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = answers.durationPreference === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        markQuizStartIfNeeded();
                        onUpdateAnswers({
                          ...answers,
                          durationPreference: opt.key as QuizAnswers['durationPreference'],
                        });
                      }}
                      className={`p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border text-left flex items-start sm:flex-col gap-3 sm:gap-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#162038] border-2 border-[#fac800] ring-1 ring-[#fac800]/30'
                          : 'bg-[#121c30] border-slate-700/60 hover:bg-[#16223a] hover:border-slate-500'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 sm:mb-4 transition-colors ${
                          active
                            ? 'bg-[#fac800] text-[#070d19]'
                            : 'bg-[#1b2740] border border-slate-700/60 text-[#22d3ee]'
                        }`}
                      >
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p
                          className={`font-display font-bold text-sm sm:text-[15px] leading-snug mb-0.5 sm:mb-1.5 ${
                            active ? 'text-[#fac800]' : 'text-white'
                          }`}
                        >
                          {opt.label}
                        </p>
                        <p className="text-xs text-slate-400 leading-relaxed">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Question 3 */}
            {step === 3 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {[
                  {
                    key: 'ead',
                    label: '100% EAD',
                    desc: 'Estude no seu ritmo com máxima flexibilidade de horários.',
                    icon: Laptop,
                  },
                  {
                    key: 'semipresencial',
                    label: 'Semipresencial',
                    desc: 'Conteúdo online aliado a atividades práticas em polo.',
                    icon: Building2,
                  },
                  {
                    key: 'ambas',
                    label: 'Aberto às duas',
                    desc: 'Posso avaliar tanto cursos EAD quanto Semipresenciais.',
                    icon: CheckCircle2,
                  },
                  {
                    key: 'nao_sei',
                    label: 'Ainda não sei',
                    desc: 'Quero ver as opções mais indicadas para a minha rotina.',
                    icon: HelpCircle,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = answers.modalityPreference === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        markQuizStartIfNeeded();
                        onUpdateAnswers({
                          ...answers,
                          modalityPreference: opt.key as QuizAnswers['modalityPreference'],
                        });
                      }}
                      className={`p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border text-left flex items-start sm:flex-col gap-3 sm:gap-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#162038] border-2 border-[#fac800] ring-1 ring-[#fac800]/30'
                          : 'bg-[#121c30] border-slate-700/60 hover:bg-[#16223a] hover:border-slate-500'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 sm:mb-4 transition-colors ${
                          active
                            ? 'bg-[#fac800] text-[#070d19]'
                            : 'bg-[#1b2740] border border-slate-700/60 text-[#22d3ee]'
                        }`}
                      >
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p
                          className={`font-display font-bold text-sm sm:text-[15px] leading-snug mb-0.5 sm:mb-1.5 ${
                            active ? 'text-[#fac800]' : 'text-white'
                          }`}
                        >
                          {opt.label}
                        </p>
                        <p className="text-xs text-slate-400 leading-relaxed">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Question 4 (Multi-select) */}
            {step === 4 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
                {[
                  { key: 'gestao_negocios', label: 'Gestão, administração e negócios', icon: Briefcase },
                  { key: 'tecnologia_inovacao', label: 'Tecnologia e inovação', icon: Cpu },
                  { key: 'saude_bem_estar', label: 'Saúde e bem-estar', icon: HeartPulse },
                  { key: 'comunicacao_criatividade', label: 'Comunicação e criatividade', icon: Megaphone },
                  { key: 'educacao', label: 'Educação e docência', icon: GraduationCap },
                  { key: 'engenharia_industria', label: 'Engenharia e indústria', icon: Building2 },
                  { key: 'financas_economia', label: 'Finanças e economia', icon: Wallet },
                  { key: 'direito_sociedade', label: 'Direito e sociedade', icon: Scale },
                  {
                    key: 'meio_ambiente_sustentabilidade',
                    label: 'Meio ambiente e sustentabilidade',
                    icon: Leaf,
                  },
                  { key: 'sem_preferencia', label: 'Ainda não tenho preferência', icon: HelpCircle },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = answers.interestAreas.includes(
                    opt.key as QuizAreaKey | 'sem_preferencia',
                  );
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => toggleArea(opt.key as QuizAreaKey | 'sem_preferencia')}
                      className={`p-3 sm:p-4 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#162038] border-2 border-[#fac800] ring-1 ring-[#fac800]/30'
                          : 'bg-[#121c30] border-slate-700/60 hover:bg-[#16223a] hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            active
                              ? 'bg-[#fac800] text-[#070d19]'
                              : 'bg-[#1b2740] border border-slate-700/60 text-[#22d3ee]'
                          }`}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <span
                          className={`text-xs sm:text-sm font-semibold leading-snug ${
                            active ? 'text-[#fac800]' : 'text-white'
                          }`}
                        >
                          {opt.label}
                        </span>
                      </div>
                      {active && <Check className="w-4 h-4 text-[#fac800] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Question 5 */}
            {step === 5 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {[
                  {
                    key: 'integral',
                    label: 'Trabalho integral',
                    desc: 'Estudo antes ou depois do expediente com flexibilidade.',
                    icon: Briefcase,
                  },
                  {
                    key: 'meio_periodo',
                    label: 'Trabalho meio período',
                    desc: 'Tenho metade do dia disponível para me dedicar às aulas.',
                    icon: Clock,
                  },
                  {
                    key: 'horarios_variaveis',
                    label: 'Horários variáveis',
                    desc: 'Minha rotina muda por turnos e exige estudo sob demanda.',
                    icon: CalendarClock,
                  },
                  {
                    key: 'maior_disponibilidade',
                    label: 'Maior disponibilidade',
                    desc: 'Consigo dedicar várias horas semanais ao curso.',
                    icon: CheckCircle2,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = answers.studyAvailability === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        markQuizStartIfNeeded();
                        onUpdateAnswers({
                          ...answers,
                          studyAvailability: opt.key as QuizAnswers['studyAvailability'],
                        });
                      }}
                      className={`p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border text-left flex items-start sm:flex-col gap-3 sm:gap-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#162038] border-2 border-[#fac800] ring-1 ring-[#fac800]/30'
                          : 'bg-[#121c30] border-slate-700/60 hover:bg-[#16223a] hover:border-slate-500'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 sm:mb-4 transition-colors ${
                          active
                            ? 'bg-[#fac800] text-[#070d19]'
                            : 'bg-[#1b2740] border border-slate-700/60 text-[#22d3ee]'
                        }`}
                      >
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p
                          className={`font-display font-bold text-sm sm:text-[15px] leading-snug mb-0.5 sm:mb-1.5 ${
                            active ? 'text-[#fac800]' : 'text-white'
                          }`}
                        >
                          {opt.label}
                        </p>
                        <p className="text-xs text-slate-400 leading-relaxed">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Question 6 */}
            {step === 6 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
                {[
                  {
                    key: 'valor_mensalidade',
                    label: 'Valor da mensalidade',
                    desc: 'Quero uma opção acessível e com ótimas bolsas.',
                    icon: DollarSign,
                  },
                  {
                    key: 'duracao',
                    label: 'Duração da graduação',
                    desc: 'Priorizo concluir o diploma no menor prazo possível.',
                    icon: Clock,
                  },
                  {
                    key: 'flexibilidade_horarios',
                    label: 'Flexibilidade de horários',
                    desc: 'Preciso estudar nos dias e horários que funcionam para mim.',
                    icon: Laptop,
                  },
                  {
                    key: 'crescimento_profissional',
                    label: 'Crescimento profissional',
                    desc: 'Busco retorno de carreira, promoção e melhores salários.',
                    icon: TrendingUp,
                  },
                  {
                    key: 'modalidade',
                    label: 'Modalidade de ensino',
                    desc: 'O formato EAD ou Semipresencial é decisivo para mim.',
                    icon: Building2,
                  },
                  {
                    key: 'afinidade_area',
                    label: 'Afinidade com a área',
                    desc: 'Quero me identificar com as matérias e a profissão.',
                    icon: HeartPulse,
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = answers.decisionFactor === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        markQuizStartIfNeeded();
                        onUpdateAnswers({
                          ...answers,
                          decisionFactor: opt.key as QuizAnswers['decisionFactor'],
                        });
                      }}
                      className={`p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#162038] border-2 border-[#fac800] ring-1 ring-[#fac800]/30'
                          : 'bg-[#121c30] border-slate-700/60 hover:bg-[#16223a] hover:border-slate-500'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? 'bg-[#fac800] text-[#070d19]'
                            : 'bg-[#1b2740] border border-slate-700/60 text-[#22d3ee]'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p
                          className={`font-display font-bold text-sm leading-snug mb-0.5 ${
                            active ? 'text-[#fac800]' : 'text-white'
                          }`}
                        >
                          {opt.label}
                        </p>
                        <p className="text-xs text-slate-400 leading-relaxed">{opt.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Step Controls */}
            <div className="mt-5 pt-4 sm:mt-8 sm:pt-6 border-t border-slate-800/80 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={step === 1}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs sm:text-sm font-medium text-slate-400 hover:text-white disabled:opacity-40 disabled:pointer-events-none rounded-xl transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  Voltar
                </button>

                {step > 1 && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-300 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    Reiniciar
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleNext}
                disabled={!canAdvance()}
                className="inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 text-xs sm:text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors shadow-lg shadow-[#fac800]/10 cursor-pointer"
              >
                {step === TOTAL_STEPS ? 'Ver opções compatíveis' : `Avançar para Passo ${step + 1}`}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Quiz Recommendations View */}
        {showResults && result && (
          <div className="max-w-5xl mx-auto space-y-5 sm:space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 bg-[#0c1425] rounded-2xl border border-slate-800 p-4 sm:p-6">
              <div>
                <h3 className="font-display font-bold text-lg sm:text-2xl text-white mb-1">
                  Encontramos algumas possibilidades para o seu próximo passo!
                </h3>
                <p className="text-xs sm:text-sm text-slate-300">
                  Confira as graduações compatíveis com o seu perfil, conheça as condições ou
                  converse diretamente com um consultor.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleBack}
                  className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-200 bg-[#121c30] hover:bg-slate-800 border border-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  Ajustar respostas
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white rounded-xl transition-colors cursor-pointer"
                >
                  Recomeçar
                </button>
              </div>
            </div>

            {result.usedFallback && result.fallbackExplanation && (
              <div
                role="status"
                className="flex items-start gap-3 bg-amber-950/50 border border-amber-500/40 text-amber-100 rounded-2xl p-4 sm:p-5 text-xs sm:text-sm"
              >
                <Info className="w-5 h-5 text-[#fac800] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">{result.fallbackExplanation}</p>
              </div>
            )}

            {/* Up to 3 Course Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
              {result.recommendations.map((rec: CourseRecommendation) => {
                return (
                  <article
                    key={rec.course.id}
                    className="bg-[#0c1425] rounded-2xl border border-slate-800 overflow-hidden flex flex-col justify-between transition-colors"
                  >
                    <div>
                      <div className="aspect-[16/9] sm:aspect-[4/3] bg-[#121c30] relative overflow-hidden">
                        <ResilientImage
                          src={rec.course.image}
                          alt={rec.course.imageAlt}
                          className="w-full h-full object-cover"
                          fallbackTitle={rec.course.name}
                        />
                      </div>

                      <div className="p-4 sm:p-6">
                        <p className="text-xs font-medium text-[#22d3ee] mb-1 sm:mb-1.5">
                          {rec.course.degreeType} · {rec.course.durationLabel} ·{' '}
                          {rec.course.modalities.join(' / ')}
                        </p>

                        <h4 className="font-display font-bold text-lg sm:text-xl text-white mb-1.5 sm:mb-2">
                          {rec.course.name}
                        </h4>

                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-3 sm:mb-4">
                          {rec.course.description}
                        </p>

                        {/* Compatibility Indicators */}
                        <div className="space-y-1 sm:space-y-1.5 mb-3 sm:mb-4 pt-2.5 sm:pt-3 border-t border-slate-800">
                          {rec.compatibilityLabels.map((label) => (
                            <div
                              key={label}
                              className="flex items-center gap-2 text-xs font-medium text-emerald-400"
                            >
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{label}</span>
                            </div>
                          ))}
                        </div>

                        {/* Why Recommended */}
                        <div className="bg-[#121c30] border border-slate-800/80 rounded-xl p-3 sm:p-3.5 mb-3 sm:mb-4">
                          <p className="text-xs font-semibold text-white mb-1 sm:mb-1.5">
                            Por que apareceu para você:
                          </p>
                          <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                            {rec.reasons.map((reason) => (
                              <li key={reason}>• {reason}</li>
                            ))}
                          </ul>
                        </div>

                        {rec.unmetCriteria.length > 0 && (
                          <div className="text-xs text-amber-100 bg-amber-950/50 border border-amber-500/30 rounded-xl p-2.5 sm:p-3 mb-3 sm:mb-4">
                            <span className="font-semibold block mb-1 text-[#fac800]">
                              Atenção a este ponto:
                            </span>
                            {rec.unmetCriteria.join(' ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-4 pb-4 sm:px-6 sm:pb-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            trackEvent('recommended_course_selected', {
                              course_slug: rec.course.slug,
                              action: 'conhecer_condicoes',
                            });
                            onOpenInterestModal(rec.course, 'quiz_card_conditions');
                          }}
                          className="py-2.5 px-3 text-xs font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors cursor-pointer"
                        >
                          Conhecer condições
                        </button>

                        <a
                          href={buildWhatsAppUrl(
                            `Olá! Utilizei a ferramenta de recomendação e gostaria de conversar sobre ${rec.course.name} (${modalityText}).`,
                            utm,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            trackEvent('whatsapp_click', {
                              origin: 'quiz_card_consultant',
                              course_slug: rec.course.slug,
                            });
                          }}
                          className="py-2.5 px-3 text-xs font-semibold text-slate-100 bg-[#121c30] hover:bg-slate-800 border border-slate-700 rounded-xl transition-colors text-center"
                        >
                          Conversar com um consultor
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
