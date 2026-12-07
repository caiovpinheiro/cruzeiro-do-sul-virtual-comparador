import { useEffect, useMemo, useState } from 'react';
import { BottomSupportSection } from './components/BottomSupportSection';
import { CourseComparator } from './components/CourseComparator';
import { CourseFinderQuiz } from './components/CourseFinderQuiz';
import { CourseInterestModal } from './components/CourseInterestModal';
import { FloatingConversionBar } from './components/FloatingConversionBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { ObjectionBreaker } from './components/ObjectionBreaker';
import { INTEGRATIONS_CONFIG } from './config/integrations';
import { COURSES_CATALOG } from './data/courses';
import type {
  ComparisonPriorityKey,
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

export default function App() {
  const [courses, setCourses] = useState<Course[]>(COURSES_CATALOG);
  const utm = useMemo(() => captureAndGetUtms(), []);

  const [selectedCourseAId, setSelectedCourseAId] = useState<string>('');
  const [selectedCourseBId, setSelectedCourseBId] = useState<string>('');
  const [hasCompared, setHasCompared] = useState<boolean>(false);
  const [selectedPriority, setSelectedPriority] = useState<ComparisonPriorityKey | ''>('');

  const [quizAnswers, setQuizAnswers] = useState<QuizAnswers>(DEFAULT_QUIZ_ANSWERS);

  const [recommendedCourseNames, setRecommendedCourseNames] = useState<string[]>([]);
  const [preferredModality, setPreferredModality] = useState<string | undefined>(undefined);

  const [prefilledInterest, setPrefilledInterest] = useState<string>('');
  const [prefilledNote, setPrefilledNote] = useState<string>('');
  const [interestPopupState, setInterestPopupState] = useState<{
    course: Course;
    source: string;
    customInterestLabel?: string;
  } | null>(null);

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
          setCourses(payload.courses);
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

  const handleSelectPriority = (priority: ComparisonPriorityKey) => {
    setSelectedPriority(priority);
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
    scrollToSection('contato-consultor');
  };

  const handleSimpleConsultantClick = (source: string) => {
    trackEvent('consultant_cta_click', { origin: source });
    scrollToSection('contato-consultor');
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
    comparisonPriority: selectedPriority || undefined,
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
          selectedPriority={selectedPriority}
          onSelectCourses={handleSelectCourses}
          onSelectPriority={handleSelectPriority}
          onCompareExecuted={handleCompareExecuted}
          onOpenInterestModal={(course, source, customInterestLabel) =>
            setInterestPopupState({ course, source, customInterestLabel })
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
          whatsappMessage={contextualFloatingMessage}
          utm={utm}
          comparedNames={comparedNames}
          selectedPriority={selectedPriority}
          comparedCourseSlugs={
            hasCompared
              ? [selectedCourseAId, selectedCourseBId]
                  .map((id) => courses.find((c) => c.id === id)?.slug)
                  .filter((s): s is string => Boolean(s))
              : []
          }
          onOpenValuesModal={() => {
            const cA = courses.find((c) => c.id === selectedCourseAId);
            const cB = courses.find((c) => c.id === selectedCourseBId);
            if (hasCompared && cA && cB) {
              setInterestPopupState({
                course: cA,
                source: 'bottom_conversion_block_values',
                customInterestLabel: `${cA.name} ou ${cB.name}`,
              });
              return;
            }
            const firstRecommended =
              recommendedCourseNames.length > 0
                ? courses.find((c) => c.name === recommendedCourseNames[0])
                : undefined;
            const fallbackCourse = firstRecommended || courses[0];
            if (fallbackCourse) {
              setInterestPopupState({
                course: fallbackCourse,
                source: 'bottom_conversion_block_values',
                customInterestLabel: firstRecommended
                  ? firstRecommended.name
                  : 'Graduação Cruzeiro do Sul Virtual',
              });
            }
          }}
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
        leadContext={leadContext}
        onClose={() => setInterestPopupState(null)}
      />
    </div>
  );
}
