export type DegreeType = 'Bacharelado' | 'Licenciatura' | 'Tecnólogo';

export type Modality = 'EAD' | 'Semipresencial';

export type QuizAreaKey =
  | 'gestao_negocios'
  | 'tecnologia_inovacao'
  | 'saude_bem_estar'
  | 'comunicacao_criatividade'
  | 'educacao'
  | 'engenharia_industria'
  | 'financas_economia'
  | 'direito_sociedade'
  | 'meio_ambiente_sustentabilidade';

export type QuizObjectiveKey =
  | 'primeiro_emprego'
  | 'crescer_empresa'
  | 'mudar_area'
  | 'diploma_superior'
  | 'empreender'
  | 'explorando';

export type ComparisonPriorityKey =
  | 'concluir_rapido'
  | 'flexibilidade'
  | 'crescer_area_atual'
  | 'mudar_carreira'
  | 'novas_possibilidades';

export interface CommercialInfo {
  available: boolean;
  monthlyFeeDisplay: string;
  commercialConditions: string;
  scholarshipsAndDiscounts: string;
}

export interface Course {
  id: string;
  name: string;
  slug: string;
  description: string;
  knowledgeArea: string;
  quizAreaKeys: QuizAreaKey[];
  degreeType: DegreeType;
  durationSemesters: number;
  durationLabel: string;
  modalities: Modality[];
  subjects: string[];
  competencies: string[];
  workAreas: string[];
  careerPossibilities: string[];
  relatedObjectives: QuizObjectiveKey[];
  idealStudentProfile: string;
  specializationPossibilities: string[];
  formationFocusSummary: string;
  image: string;
  imageAlt: string;
  officialUrl: string;
  commercialInfo: CommercialInfo;
  availability: 'Disponível para consulta' | 'Sob consulta por polo';
  source: string;
  updatedAt: string;
}

export interface QuizAnswers {
  objective: QuizObjectiveKey | '';
  durationPreference: 'ate_2' | '2_a_3' | '3_a_4' | 'mais_4' | 'sem_prioridade' | '';
  modalityPreference: 'ead' | 'semipresencial' | 'ambas' | 'nao_sei' | '';
  interestAreas: Array<QuizAreaKey | 'sem_preferencia'>;
  studyAvailability:
    | 'integral'
    | 'meio_periodo'
    | 'horarios_variaveis'
    | 'maior_disponibilidade'
    | 'muita_flexibilidade'
    | '';
  decisionFactor:
    | 'valor_mensalidade'
    | 'duracao'
    | 'flexibilidade_horarios'
    | 'crescimento_profissional'
    | 'modalidade'
    | 'afinidade_area'
    | '';
}

export interface CourseRecommendation {
  course: Course;
  reasons: string[];
  compatibilityLabels: string[];
  isExactMatch: boolean;
  unmetCriteria: string[];
  score: number;
}

export interface UtmParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  utm_id?: string;
  /** IDs de clique de anúncios (Google, Meta, Microsoft) usados pelo CRM. */
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  fbclid?: string;
  msclkid?: string;
  /** Primeira página da visita (com a query) e de onde a pessoa veio. */
  landing_page?: string;
  referrer?: string;
}

export interface LeadContext {
  comparedCourses: string[];
  recommendedCourses: string[];
  preferredModality?: string;
  comparisonPriority?: string;
  selectedCourseInterest?: string;
  campaignOrigin?: string;
  utm: UtmParams;
}
