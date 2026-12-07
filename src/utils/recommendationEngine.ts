import { QUIZ_AREA_LABELS } from '../data/courses';
import type {
  Course,
  CourseRecommendation,
  QuizAnswers,
  QuizObjectiveKey,
} from '../types/course';

const OBJECTIVE_LABELS: Record<QuizObjectiveKey, string> = {
  primeiro_emprego: 'conseguir o primeiro emprego',
  crescer_empresa: 'crescer na empresa atual',
  mudar_area: 'fazer uma transição de área profissional',
  diploma_superior: 'conquistar o diploma de ensino superior',
  empreender: 'empreender ou abrir um negócio',
  explorando: 'explorar novas possibilidades profissionais',
};

function matchesDurationRange(
  semesters: number,
  pref: QuizAnswers['durationPreference'],
): boolean {
  if (!pref || pref === 'sem_prioridade') return true;
  if (pref === 'ate_2') return semesters <= 4;
  if (pref === '2_a_3') return semesters >= 4 && semesters <= 6;
  if (pref === '3_a_4') return semesters >= 6 && semesters <= 8;
  if (pref === 'mais_4') return semesters >= 8;
  return true;
}

export function recommendCourses(
  catalog: Course[],
  answers: QuizAnswers,
): {
  recommendations: CourseRecommendation[];
  usedFallback: boolean;
  fallbackExplanation: string | null;
} {
  const strictModality =
    answers.modalityPreference === 'ead'
      ? 'EAD'
      : answers.modalityPreference === 'semipresencial'
        ? 'Semipresencial'
        : null;

  const isDurationHardConstraint =
    answers.decisionFactor === 'duracao' || answers.durationPreference === 'ate_2';

  const hasSpecificAreas =
    answers.interestAreas.length > 0 &&
    !answers.interestAreas.includes('sem_preferencia');

  const evaluateCourse = (course: Course): CourseRecommendation => {
    let score = 0;
    const reasons: string[] = [];
    const compatibilityLabels: string[] = [];
    const unmetCriteria: string[] = [];

    // 1. Modality compatibility
    if (strictModality) {
      if (course.modalities.includes(strictModality)) {
        score += 30;
        compatibilityLabels.push('Compatível com sua preferência de modalidade');
        reasons.push(`Oferecido na modalidade ${strictModality}, como você preferiu.`);
      } else {
        unmetCriteria.push(
          `Disponível em ${course.modalities.join(' / ')} (diferente da sua preferência por ${strictModality}).`,
        );
      }
    } else {
      score += 15;
      compatibilityLabels.push('Compatível com sua preferência de modalidade');
    }

    // 2. Duration compatibility
    if (answers.durationPreference && answers.durationPreference !== 'sem_prioridade') {
      if (matchesDurationRange(course.durationSemesters, answers.durationPreference)) {
        score += answers.decisionFactor === 'duracao' ? 35 : 25;
        compatibilityLabels.push('Dentro do tempo de formação desejado');
        reasons.push(`Duração de ${course.durationLabel}, alinhada ao prazo que você busca.`);
      } else {
        unmetCriteria.push(
          `Duração de ${course.durationLabel}, fora da faixa de tempo escolhida.`,
        );
      }
    } else {
      score += 10;
    }

    // 3. Area of interest
    if (hasSpecificAreas) {
      const matchedAreas = course.quizAreaKeys.filter((k) =>
        answers.interestAreas.includes(k),
      );
      if (matchedAreas.length > 0) {
        score += answers.decisionFactor === 'afinidade_area' ? 45 : 35;
        compatibilityLabels.push('Alinhado à área de interesse');
        const areaNames = matchedAreas.map((k) => QUIZ_AREA_LABELS[k]).join(' e ');
        reasons.push(`Atua diretamente em ${areaNames.toLowerCase()}.`);
      } else {
        unmetCriteria.push('Pertence a uma área diferente das selecionadas.');
      }
    } else {
      score += 15;
    }

    // 4. Objective alignment
    if (answers.objective && answers.objective !== 'explorando') {
      if (course.relatedObjectives.includes(answers.objective)) {
        score += answers.decisionFactor === 'crescimento_profissional' ? 30 : 20;
        compatibilityLabels.push('Compatível com seu objetivo profissional');
        reasons.push(
          `Indicado para quem deseja ${OBJECTIVE_LABELS[answers.objective]}.`,
        );
      }
    } else if (answers.objective === 'explorando') {
      score += 10;
      compatibilityLabels.push('Compatível com seu objetivo profissional');
    }

    // 5. Study availability & flexibility weighting
    const needsHighFlexibility =
      answers.studyAvailability === 'integral' ||
      answers.studyAvailability === 'horarios_variaveis' ||
      answers.studyAvailability === 'muita_flexibilidade' ||
      answers.decisionFactor === 'flexibilidade_horarios';

    if (needsHighFlexibility) {
      if (course.modalities.includes('EAD')) {
        score += 20;
        if (!compatibilityLabels.includes('Compatível com sua preferência de modalidade')) {
          compatibilityLabels.push('Flexibilidade para rotina corrida');
        }
        reasons.push('A opção EAD facilita conciliar os estudos com trabalho e horários variáveis.');
      } else {
        score -= 5;
        if (answers.studyAvailability === 'integral') {
          unmetCriteria.push('Exige atividades presenciais periódicas (Semipresencial).');
        }
      }
    }

    // 6. Decision factor tuning (monthly fee focus tends to favor shorter technologist degrees)
    if (answers.decisionFactor === 'valor_mensalidade' && course.degreeType === 'Tecnólogo') {
      score += 12;
      reasons.push('Por ser Tecnólogo, permite concluir a graduação em menor tempo total.');
    }

    // Ensure every card has at least 2 concrete reasons from catalog
    if (reasons.length === 0) {
      reasons.push(course.formationFocusSummary);
    }

    const isExactMatch = unmetCriteria.length === 0;
    return {
      course,
      reasons: reasons.slice(0, 3),
      compatibilityLabels: compatibilityLabels.slice(0, 3),
      isExactMatch,
      unmetCriteria,
      score,
    };
  };

  const evaluated = catalog.map(evaluateCourse);

  // Apply hard filters first (Modality when explicit; Duration when strictly requested)
  const hardFiltered = evaluated.filter((item) => {
    if (strictModality && !item.course.modalities.includes(strictModality)) {
      return false;
    }
    if (
      isDurationHardConstraint &&
      !matchesDurationRange(item.course.durationSemesters, answers.durationPreference)
    ) {
      return false;
    }
    if (hasSpecificAreas) {
      const hasArea = item.course.quizAreaKeys.some((k) =>
        answers.interestAreas.includes(k),
      );
      if (!hasArea) return false;
    }
    return true;
  });

  if (hardFiltered.length > 0) {
    const sorted = [...hardFiltered].sort((a, b) => b.score - a.score);
    return {
      recommendations: sorted.slice(0, 3),
      usedFallback: false,
      fallbackExplanation: null,
    };
  }

  // Fallback: relax hard filter while explaining which criteria were not met
  const fallbackSorted = [...evaluated].sort((a, b) => b.score - a.score);
  const topThree = fallbackSorted.slice(0, 3);

  return {
    recommendations: topThree,
    usedFallback: true,
    fallbackExplanation:
      'Nenhum curso atendeu simultaneamente a todos os filtros selecionados. Selecionamos as alternativas mais próximas do seu perfil e detalhamos abaixo o que difere da sua seleção inicial.',
  };
}
