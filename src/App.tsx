import { useEffect, useMemo, useState } from 'react';
import { BottomSupportSection } from './components/BottomSupportSection';
import { CourseComparator } from './components/CourseComparator';
import { CourseFinderQuiz } from './components/CourseFinderQuiz';
import { CourseInterestModal, type CapturedLead } from './components/CourseInterestModal';
import { FloatingConversionBar } from './components/FloatingConversionBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { ObjectionBreaker } from './components/ObjectionBreaker';
import { INTEGRATIONS_CONFIG } from './config/integrations';
import { COURSES_CATALOG } from './data/courses';
import type {
  Course,
  LeadContext,
  QuizAnswers,
} from './types/course';
import { captureAndGetUtms, trackEvent } from './utils/tracking';

const DEFAULT_QUIZ_ANSWERS: QuizAnswers = {
  objective: '',
  durationPreference: '',
  modalityPreference: '',
  interestAreas: [],
  studyAvailability: '',
  decisionFactor: '',
};

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

const COMPARISON_LEAD_KEY = 'csul_comparador_liberado';

export default function App() {
  const [courses, setCourses] = useState<Course[]>(COURSES_CATALOG);
  const utm = useMemo(() => captureAndGetUtms(), []);

  const [selectedCourseAId, setSelectedCourseAId] = useState<string>('');
  const [selectedCourseBId, setSelectedCourseBId] = useState<string>('');
  const [hasCompared, setHasCompared] = useState<boolean>(false);

  const [quizAnswers, setQuizAnswers] = useState<QuizAnswers>(DEFAULT_QUIZ_ANSWERS);

  const [recommendedCourseNames, setRecommendedCourseNames] = useState<string[]>([]);
  const [preferredModality, setPreferredModality] = useState<string | undefined>(undefined);

  const [prefilledInterest, setPrefilledInterest] = useState<string>('');
  const [prefilledNote, setPrefilledNote] = useState<string>('');
  const [interestPopupState, setInterestPopupState] = useState<{
    course: Course;
    source: string;
    customInterestLabel?: string;
    intent?: 'valores' | 'ajuda' | 'comparar';
  } | null>(null);

  // Comparação liberada nesta visita (só o primeiro nome fica guardado, na aba atual).
  const [comparisonLead, setComparisonLead] = useState<{ name: string } | null>(() => {
    try {
      const raw = sessionStorage.getItem(COMPARISON_LEAD_KEY);
      return raw ? (JSON.parse(raw) as { name: string }) : null;
    } catch {
      return null;
    }
  });

  const handleComparisonLead = (lead: CapturedLead) => {
    const value = { name: lead.name.trim().split(/\s+/)[0] || lead.name.trim() };
    setComparisonLead(value);
    try {
      sessionStorage.setItem(COMPARISON_LEAD_KEY, JSON.stringify(value));
    } catch {
      // Sem sessionStorage (navegação privada): libera só até recarregar a página.
    }
  };

  /**
   * Abre o formulário de interesse antes do WhatsApp (bloco "Ainda está em dúvida?" e
   * "Falar com Consultor" do topo). O curso vem da comparação, do quiz ou de um texto padrão.
   */
  const openInterestModal = (
    intent: 'valores' | 'ajuda',
    source = intent === 'ajuda' ? 'bottom_conversion_block_help' : 'bottom_conversion_block_values',
  ) => {
    const cA = courses.find((c) => c.id === selectedCourseAId);
    const cB = courses.find((c) => c.id === selectedCourseBId);
    if (hasCompared && cA && cB) {
      setInterestPopupState({ course: cA, source, intent, customInterestLabel: `${cA.name} ou ${cB.name}` });
      return;
    }
    const firstRecommended =
      recommendedCourseNames.length > 0
        ? courses.find((c) => c.name === recommendedCourseNames[0])
        : undefined;
    const fallbackCourse = firstRecommended || courses[0];
    if (!fallbackCourse) return;
    setInterestPopupState({
      course: fallbackCourse,
      source,
      intent,
      customInterestLabel: firstRecommended
        ? firstRecommended.name
        : intent === 'ajuda'
          ? 'Ainda estou escolhendo meu curso'
          : 'Graduação Cruzeiro do Sul Virtual',
    });
  };

  // Track initial page_view and hydrate from /api/courses when available
  useEffect(() => {
    trackEvent('page_view', {
      page_title: document.title,
      page_path: window.location.pathname,
    });

    fetch(INTEGRATIONS_CONFIG.endpoints.courses)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { courses?: Course[] } | null) => {
        if (payload && Array.isArray(payload.courses) && payload.courses.length > 0) {
          const ids = new Set(payload.courses.map((c) => c.id));
          setCourses(payload.courses);
          // Seleção feita no catálogo estático antes da lista do banco chegar: limpa o que não existe mais.
          setSelectedCourseAId((id) => (ids.has(id) ? id : ''));
          setSelectedCourseBId((id) => (ids.has(id) ? id : ''));
        }
      })
      .catch(() => {
        // Keep static catalog cleanly
      });
  }, []);

  const handleSelectCourses = (idA: string, idB: string) => {
    setSelectedCourseAId(idA);
    setSelectedCourseBId(idB);
  };

  const handleCompareExecuted = (courseA: Course, courseB: Course) => {
    setHasCompared(true);
    setPrefilledInterest(`${courseA.name} ou ${courseB.name}`);
  };

  const handleUpdateQuizAnswers = (next: QuizAnswers) => {
    setQuizAnswers(next);
  };

  const handleRequestConsultation = (params: {
    courseInterest?: string;
    message: string;
    source: string;
  }) => {
    if (params.courseInterest) {
      setPrefilledInterest(params.courseInterest);
    }
    setPrefilledNote(params.message);
    trackEvent('consultant_cta_click', {
      origin: params.source,
      course_interest: params.courseInterest || 'not_defined',
    });
    // Atalho: abre o formulário direto (em vez de rolar até o bloco de contato) e segue para o WhatsApp.
    openInterestModal(params.source === 'objection_orcamento' ? 'valores' : 'ajuda', params.source);
  };

  const handleSimpleConsultantClick = (source: string) => {
    trackEvent('consultant_cta_click', { origin: source });
    openInterestModal('ajuda', source);
  };

  const comparedNames = useMemo(() => {
    if (!hasCompared) return [];
    const cA = courses.find((c) => c.id === selectedCourseAId);
    const cB = courses.find((c) => c.id === selectedCourseBId);
    return [cA?.name, cB?.name].filter((n): n is string => Boolean(n));
  }, [courses, hasCompared, selectedCourseAId, selectedCourseBId]);

  const leadContext: LeadContext = {
    comparedCourses: comparedNames,
    recommendedCourses: recommendedCourseNames,
    preferredModality,
    selectedCourseInterest: prefilledInterest || undefined,
    campaignOrigin: utm.utm_campaign || 'landing_decisao_graduacao',
    utm,
  };

  const contextualFloatingMessage = useMemo(() => {
    if (prefilledNote) return prefilledNote;
    if (comparedNames.length === 2) {
      return `Olá! Comparei os cursos de ${comparedNames[0]} e ${comparedNames[1]} e gostaria de conhecer as condições disponíveis.`;
    }
    if (recommendedCourseNames.length > 0) {
      return `Olá! Utilizei o orientador de graduação e encontrei opções como ${recommendedCourseNames.join(', ')}. Gostaria de conhecer valores e condições.`;
    }
    return 'Olá! Estou em dúvida sobre qual graduação escolher na Cruzeiro do Sul Virtual e gostaria de conversar com um consultor.';
  }, [comparedNames, prefilledNote, recommendedCourseNames]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header onConsultantClick={handleSimpleConsultantClick} />

      <main className="flex-1">
        <Hero
          onGoToComparator={() => scrollToSection('comparador')}
          onGoToQuiz={() => scrollToSection('encontre-seu-curso')}
        />

        <CourseComparator
          courses={courses}
          selectedCourseAId={selectedCourseAId}
          selectedCourseBId={selectedCourseBId}
          onSelectCourses={handleSelectCourses}
          onCompareExecuted={handleCompareExecuted}
          onOpenInterestModal={(course, source, customInterestLabel) =>
            setInterestPopupState({ course, source, customInterestLabel })
          }
          isUnlocked={Boolean(comparisonLead)}
          leadName={comparisonLead?.name}
          onRequestUnlock={(cA, cB) =>
            setInterestPopupState({
              course: cA,
              source: 'comparator_ver_mais',
              intent: 'comparar',
              customInterestLabel: `${cA.name} e ${cB.name}`,
            })
          }
          utm={utm}
          hasCompared={hasCompared}
        />

        <CourseFinderQuiz
          courses={courses}
          answers={quizAnswers}
          onUpdateAnswers={handleUpdateQuizAnswers}
          onOpenInterestModal={(course, source) => setInterestPopupState({ course, source })}
          onRecommendationsChange={(names, modality) => {
            setRecommendedCourseNames(names);
            setPreferredModality(modality);
            if (!prefilledInterest && names.length > 0) {
              setPrefilledInterest(names[0]);
            }
          }}
          utm={utm}
        />

        <ObjectionBreaker onRequestConsultation={handleRequestConsultation} />

        <BottomSupportSection
          comparedNames={comparedNames}
          comparedCourseSlugs={
            hasCompared
              ? [selectedCourseAId, selectedCourseBId]
                  .map((id) => courses.find((c) => c.id === id)?.slug)
                  .filter((s): s is string => Boolean(s))
              : []
          }
          onOpenValuesModal={() => openInterestModal('valores')}
          onOpenHelpModal={() => openInterestModal('ajuda')}
        />
      </main>

      <Footer />

      <FloatingConversionBar
        whatsappMessage={contextualFloatingMessage}
        utm={utm}
      />

      <CourseInterestModal
        course={interestPopupState?.course ?? null}
        courseInterestLabel={interestPopupState?.customInterestLabel}
        source={interestPopupState?.source}
        intent={interestPopupState?.intent}
        onLeadCaptured={handleComparisonLead}
        leadContext={leadContext}
        onClose={() => setInterestPopupState(null)}
      />
    </div>
  );
}
