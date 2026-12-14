/**
 * Grades curriculares oficiais dos cursos (server/data/grades-cursos.json), indexadas pelo slug do banco.
 *
 * Fonte: Grades_Curriculares_Lote_01..04.zip. Para atualizar, gere o arquivo de novo a partir das grades
 * e publique. O estágio vem daqui (fato do curso); a IA não estima esse campo quando a grade existe.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

interface GradeEstagio {
  obrigatorio: boolean;
  carga_horas: number;
  disciplinas: string[];
}

interface GradeDisciplina {
  periodo: string;
  nome: string;
  horas: number;
}

export interface CourseGrade {
  titulo: string;
  arquivo: string;
  formacao: string;
  modalidade: string;
  duracao: string;
  carga_total: string;
  estagio: GradeEstagio;
  disciplinas: GradeDisciplina[];
  /** Educação Física: o curso do banco reúne bacharelado e licenciatura. */
  grade_bacharelado?: Omit<CourseGrade, 'titulo' | 'grade_bacharelado'>;
}

interface GradesFile {
  fonte: string;
  gerado_em: string;
  cursos: Record<string, CourseGrade | { titulo: string; grade: null }>;
}

const DATA_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'grades-cursos.json');

let grades: Record<string, CourseGrade> = {};
try {
  const file = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as GradesFile;
  for (const [slug, item] of Object.entries(file.cursos)) {
    if ('estagio' in item) grades[slug] = item;
  }
} catch (error) {
  console.error('Grades curriculares indisponíveis.', error instanceof Error ? error.message : error);
  grades = {};
}

export function getCourseGrade(slug: string): CourseGrade | undefined {
  return grades[slug];
}

function etapas(n: number): string {
  return n === 1 ? '1 etapa' : `${n} etapas`;
}

function describeEstagio(e: GradeEstagio): string {
  return e.obrigatorio ? `${e.carga_horas} h de estágio curricular supervisionado (${etapas(e.disciplinas.length)})` : '';
}

/** Texto do estágio para a página, a partir da grade oficial. Sem grade: undefined. */
export function estagioFromGrade(slug: string): string | undefined {
  const g = grades[slug];
  if (!g) return undefined;
  if (g.grade_bacharelado) {
    const b = g.grade_bacharelado.estagio;
    const l = g.estagio;
    const parte = (nome: string, e: GradeEstagio) =>
      e.obrigatorio ? `${nome}: ${e.carga_horas} h` : `${nome}: sem estágio obrigatório`;
    return `Sim, conforme a grade do curso — ${parte('bacharelado', b)}; ${parte('licenciatura', l)}.`;
  }
  return g.estagio.obrigatorio
    ? `Sim, ${describeEstagio(g.estagio)}, conforme a grade do curso.`
    : 'Não há estágio obrigatório na grade do curso.';
}

/** Disciplinas de conteúdo da grade (sem extensão, acompanhamento de carreira, avaliações e estágio). */
export function gradeSubjects(slug: string, max = 60): string[] {
  const g = grades[slug];
  if (!g) return [];
  const ignore =
    /^(atividades? de extens|plano de acompanhamento|avalia[cç][aã]o integrada|ambienta[cç][aã]o digital|est[aá]gio)/i;
  const names = g.disciplinas.filter((d) => d.horas > 0 && !ignore.test(d.nome)).map((d) => d.nome);
  return [...new Set(names)].slice(0, max);
}
