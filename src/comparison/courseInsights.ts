/**
 * Comparação de cursos para candidatos: os três blocos que a página mostra
 * (informações do curso, mercado de trabalho e perfil do estudante).
 *
 * Duração, tipo de formação e modalidades vêm sempre do catálogo (são fatos do curso).
 * O resto vem da IA (OpenAI, no servidor, /api/comparar); sem IA, o catálogo preenche o que tem
 * e o que não tem vira "confirme com um consultor".
 *
 * Arquivo puro: usado pelo servidor (prompt, schema, validação) e pela página (tipos).
 */
import type { Course, QuizAreaKey } from '../types/course';

export interface AreaAtuacaoDetalhe {
  area: string;
  /** O que o profissional faz nessa área. */
  descricao: string;
}

export interface ConhecimentoDetalhe {
  conhecimento: string;
  /** Para que serve na profissão. */
  aplicacao: string;
}

export interface AfinidadeNivel {
  area: string;
  /** 1 = muito baixa … 5 = muito alta. */
  nivel: number;
}

/** As 5 grandes áreas da afinidade, na ordem em que a página mostra. */
export const AFINIDADE_AREAS = ['Gestão e negócios', 'Humanas e sociais', 'Exatas', 'Tecnologia', 'Biológicas'];

export const AFINIDADE_ROTULOS = ['', 'Muito baixa', 'Baixa', 'Moderada', 'Alta', 'Muito alta'];

export interface CourseInsight {
  courseId: string;
  // 1. Informações sobre o curso
  duracao: string;
  tipoFormacao: string;
  modalidades: string[];
  estagioObrigatorio: string;
  // 2. Mercado de trabalho
  areasAtuacao: string[];
  cargos: string[];
  mediaSalarial: string;
  faixaSalarialInicial: string;
  trabalhoRemoto: string;
  setoresEmpresas: string[];
  /** Frase de abertura das áreas de atuação (vazia sem IA). */
  resumoMercado: string;
  /** Áreas com "o que o profissional faz" (sem IA: só o nome, descrição vazia). */
  areasAtuacaoDetalhe: AreaAtuacaoDetalhe[];
  // 3. Perfil do estudante
  perfilProfissional: string;
  /** "Boa opção para pessoas que…" (vazia sem IA: a página usa perfilProfissional). */
  indicadoPara: string[];
  afinidade: string[];
  /** As 5 áreas com nível 1–5 (vazia sem IA: a página usa afinidade). */
  afinidadeNiveis: AfinidadeNivel[];
  conhecimentos: string[];
  /** Conhecimento com aplicação profissional (sem IA: só o nome, aplicação vazia). */
  conhecimentosDetalhe: ConhecimentoDetalhe[];
}

export interface CourseComparisonResponse {
  /** "ai" quando a IA preencheu os campos; "catalog" quando é só o catálogo. */
  source: 'ai' | 'catalog';
  courses: [CourseInsight, CourseInsight];
}

export const CONSULT_TEXT = 'Confirme com um consultor';

/** Campos que a IA preenche (os demais vêm do catálogo). */
export type AiInsightFields = Omit<CourseInsight, 'courseId' | 'duracao' | 'tipoFormacao' | 'modalidades'>;

const AFFINITY_BY_AREA: Record<QuizAreaKey, string> = {
  gestao_negocios: 'Humanas',
  tecnologia_inovacao: 'Tecnologia',
  saude_bem_estar: 'Biológicas',
  comunicacao_criatividade: 'Humanas',
  educacao: 'Humanas',
  engenharia_industria: 'Exatas',
  financas_economia: 'Exatas',
  direito_sociedade: 'Humanas',
  meio_ambiente_sustentabilidade: 'Biológicas',
};

export function catalogAffinity(course: Course): string[] {
  return [...new Set(course.quizAreaKeys.map((k) => AFFINITY_BY_AREA[k]).filter(Boolean))];
}

/** Fatos do curso, sempre do catálogo. */
function courseFacts(course: Course) {
  return {
    courseId: course.id,
    duracao: course.durationLabel,
    tipoFormacao: course.degreeType,
    modalidades: [...course.modalities],
  };
}

/** Comparação só com o catálogo (sem IA ou quando a IA falha). */
export function catalogInsight(course: Course): CourseInsight {
  const areasAtuacao = course.workAreas.length > 0 ? course.workAreas : [CONSULT_TEXT];
  const conhecimentos = [...course.competencies, ...course.subjects];
  return {
    ...courseFacts(course),
    estagioObrigatorio: CONSULT_TEXT,
    resumoMercado: '',
    areasAtuacao,
    areasAtuacaoDetalhe: areasAtuacao.map((area) => ({ area, descricao: '' })),
    indicadoPara: [],
    afinidadeNiveis: [],
    conhecimentosDetalhe: conhecimentos.map((conhecimento) => ({ conhecimento, aplicacao: '' })),
    cargos: course.careerPossibilities.length > 0 ? course.careerPossibilities : [CONSULT_TEXT],
    mediaSalarial: CONSULT_TEXT,
    faixaSalarialInicial: CONSULT_TEXT,
    trabalhoRemoto: CONSULT_TEXT,
    setoresEmpresas: [CONSULT_TEXT],
    perfilProfissional: course.idealStudentProfile || CONSULT_TEXT,
    afinidade: catalogAffinity(course),
    conhecimentos,
  };
}

const AFFINITY_OPTIONS = ['Exatas', 'Humanas', 'Biológicas', 'Tecnologia'];

const STRING = { type: 'string' };
const STRING_LIST = { type: 'array', items: { type: 'string' } };

const COURSE_SCHEMA = {
  type: 'object',
  properties: {
    estagioObrigatorio: STRING,
    areasAtuacao: STRING_LIST,
    cargos: STRING_LIST,
    mediaSalarial: STRING,
    faixaSalarialInicial: STRING,
    trabalhoRemoto: STRING,
    setoresEmpresas: STRING_LIST,
    perfilProfissional: STRING,
    afinidade: {
      type: 'array',
      items: { type: 'string', enum: AFFINITY_OPTIONS },
    },
    conhecimentos: STRING_LIST,
  },
  required: [
    'estagioObrigatorio',
    'areasAtuacao',
    'cargos',
    'mediaSalarial',
    'faixaSalarialInicial',
    'trabalhoRemoto',
    'setoresEmpresas',
    'perfilProfissional',
    'afinidade',
    'conhecimentos',
  ],
  additionalProperties: false,
};

/** JSON Schema da resposta da IA (modo estrito do OpenAI): um objeto por curso, na ordem pedida. */
export const AI_RESPONSE_SCHEMA = {
  type: 'object',
  properties: { cursoA: COURSE_SCHEMA, cursoB: COURSE_SCHEMA },
  required: ['cursoA', 'cursoB'],
  additionalProperties: false,
};

function describeCourse(course: Course): string {
  return [
    `Nome: ${course.name}`,
    `Tipo de formação: ${course.degreeType}`,
    `Duração: ${course.durationLabel}`,
    `Modalidades: ${course.modalities.join(', ')}`,
    `Área: ${course.knowledgeArea}`,
    `Descrição: ${course.description}`,
    course.subjects.length > 0 && `Disciplinas de exemplo: ${course.subjects.join('; ')}`,
    course.competencies.length > 0 && `Competências: ${course.competencies.join('; ')}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildComparisonPrompt(courseA: Course, courseB: Course): string {
  return `Você ajuda candidatos (futuros alunos) a escolher uma graduação EAD da Cruzeiro do Sul Virtual.
Escreva para o candidato, em português do Brasil, com linguagem clara, acolhedora e objetiva.
Não escreva para vendedores ou consultores: nada de objeções, abordagem comercial, argumentos de venda ou frases de efeito.
Seja realista sobre o mercado de trabalho brasileiro e não prometa empregabilidade nem salários.

Para cada curso, preencha:
- estagioObrigatorio: se o estágio supervisionado costuma ser obrigatório nesse tipo de graduação no Brasil, em uma frase curta (ex.: "Sim, estágio supervisionado obrigatório, conforme as diretrizes do curso."). Se não for possível afirmar, diga que depende da matriz curricular.
- areasAtuacao: principais áreas de atuação (3 a 5 itens curtos).
- cargos: cargos que o profissional pode ocupar (3 a 5 itens curtos).
- mediaSalarial: média salarial aproximada no Brasil, em reais, como faixa (ex.: "R$ 4.000 a R$ 7.000 por mês").
- faixaSalarialInicial: faixa salarial em início de carreira, em reais (ex.: "R$ 2.500 a R$ 3.800 por mês").
- trabalhoRemoto: possibilidade de trabalhar remotamente, em uma frase curta (alta, média ou baixa, e por quê).
- setoresEmpresas: setores e tipos de empresas que contratam (3 a 5 itens curtos).
- perfilProfissional: perfil profissional mais relacionado ao curso, em uma ou duas frases dirigidas ao candidato.
- afinidade: com quais grandes áreas o curso tem mais afinidade (Exatas, Humanas, Biológicas, Tecnologia).
- conhecimentos: conhecimentos que serão desenvolvidos durante a graduação (4 a 6 itens curtos).

Itens de lista: curtos, sem ponto final. Valores salariais são estimativas de mercado.

Curso A:
${describeCourse(courseA)}

Curso B:
${describeCourse(courseB)}`;
}

function cleanText(value: unknown, fallback: string, max = 400): string {
  if (typeof value !== 'string') return fallback;
  const text = value.replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, max) : fallback;
}

function cleanList(value: unknown, fallback: string[], maxItems = 6): string[] {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .map((v) => cleanText(v, '', 160))
    .filter(Boolean)
    .slice(0, maxItems);
  return items.length > 0 ? items : fallback;
}

/** Junta os fatos do catálogo com o que a IA devolveu; campo inválido cai no catálogo. */
function cleanPairs<K extends string, V extends string>(
  value: unknown,
  key: K,
  valueKey: V,
  fallback: Array<Record<K | V, string>>,
  maxItems: number,
): Array<Record<K | V, string>> {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .map((item) => {
      const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return { [key]: cleanText(obj[key], '', 120), [valueKey]: cleanText(obj[valueKey], '', 240) } as Record<
        K | V,
        string
      >;
    })
    .filter((item) => item[key])
    .slice(0, maxItems);
  return items.length > 0 ? items : fallback;
}

function cleanLevels(value: unknown): AfinidadeNivel[] {
  if (!Array.isArray(value)) return [];
  const levels = new Map<string, number>();
  for (const item of value) {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const area = cleanText(obj.area, '');
    const nivel = Math.round(Number(obj.nivel));
    if (AFINIDADE_AREAS.includes(area) && nivel >= 1 && nivel <= 5) levels.set(area, nivel);
  }
  if (levels.size === 0) return [];
  return AFINIDADE_AREAS.map((area) => ({ area, nivel: levels.get(area) ?? 1 }));
}

/**
 * Junta os fatos do catálogo com o que a IA devolveu; campo inválido cai no catálogo.
 * Aceita o formato v2 do N8N (areasAtuacaoDetalhe, indicadoPara, afinidadeNiveis, conhecimentosDetalhe)
 * e o formato antigo (só listas de textos).
 */
export function mergeAiInsight(course: Course, ai: unknown): CourseInsight {
  const base = catalogInsight(course);
  const a = (ai && typeof ai === 'object' ? ai : {}) as Record<string, unknown>;
  const afinidade = cleanList(a.afinidade, base.afinidade, 4).filter((x) => AFFINITY_OPTIONS.includes(x));
  const areasAtuacao = cleanList(a.areasAtuacao, base.areasAtuacao);
  const conhecimentos = cleanList(a.conhecimentos, base.conhecimentos, 12);
  return {
    ...courseFacts(course),
    estagioObrigatorio: cleanText(a.estagioObrigatorio, base.estagioObrigatorio),
    resumoMercado: cleanText(a.resumoMercado, '', 300),
    areasAtuacao,
    areasAtuacaoDetalhe: cleanPairs(
      a.areasAtuacaoDetalhe,
      'area',
      'descricao',
      areasAtuacao.map((area) => ({ area, descricao: '' })),
      6,
    ),
    cargos: cleanList(a.cargos, base.cargos),
    mediaSalarial: cleanText(a.mediaSalarial, base.mediaSalarial, 160),
    faixaSalarialInicial: cleanText(a.faixaSalarialInicial, base.faixaSalarialInicial, 160),
    trabalhoRemoto: cleanText(a.trabalhoRemoto, base.trabalhoRemoto),
    setoresEmpresas: cleanList(a.setoresEmpresas, base.setoresEmpresas),
    perfilProfissional: cleanText(a.perfilProfissional, base.perfilProfissional, 600),
    indicadoPara: cleanList(a.indicadoPara, [], 6),
    afinidade: afinidade.length > 0 ? afinidade : base.afinidade,
    afinidadeNiveis: cleanLevels(a.afinidadeNiveis),
    conhecimentos,
    conhecimentosDetalhe: cleanPairs(
      a.conhecimentosDetalhe,
      'conhecimento',
      'aplicacao',
      conhecimentos.map((conhecimento) => ({ conhecimento, aplicacao: '' })),
      12,
    ),
  };
}
