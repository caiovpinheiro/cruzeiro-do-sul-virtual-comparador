/**
 * Cursos de graduação vindos do banco do site de ofertas (Postgres, tabelas `cursos` e `curso_ofertas`).
 *
 * Só entram cursos com tipo = 'graduacao' e pelo menos uma oferta: são os cursos que estão à venda.
 * A lista fica em memória por alguns minutos. Se o banco falhar, o servidor usa a última lista boa
 * e, sem nenhuma, o catálogo estático (src/data/courses.ts), para a página nunca ficar vazia.
 */
import pg from 'pg';
import { COURSES_CATALOG } from '../src/data/courses.ts';
import type { Course, DegreeType, Modality, QuizAreaKey, QuizObjectiveKey } from '../src/types/course.ts';

const CACHE_TTL_MS = 10 * 60 * 1000;
const QUERY_TIMEOUT_MS = 8000;
const SOURCE_LABEL = 'Banco de cursos do site de ofertas (Cruzeiro do Sul Virtual)';
const OFFICIAL_BASE_URL = 'https://www.cruzeirodosulvirtual.com.br/graduacao/';

const COMMERCIAL_CONSULTATION = {
  available: false,
  monthlyFeeDisplay: 'Sob consulta conforme polo e campanha vigente',
  commercialConditions: 'Condições de ingresso e planos de pagamento informados pelo consultor oficial.',
  scholarshipsAndDiscounts: 'Consulte bolsas, convênios e campanhas vigentes diretamente no atendimento.',
};

const DEFAULT_OBJECTIVES: QuizObjectiveKey[] = ['diploma_superior', 'mudar_area', 'crescer_empresa', 'explorando'];

interface CourseRow {
  slug: string;
  titulo: string;
  categoria: string | null;
  categoria_raw: string | null;
  sobre: string | null;
  imagem: string | null;
  img_alt: string | null;
  url_path: string | null;
  formacao: string | null;
  duracao: string | null;
  modalidade: string | null;
  meta_description: string | null;
  mercado_trabalho: string | null;
  aprendizados: Array<{ title?: string; description?: string }> | null;
  indicacoes: Array<{ title?: string; description?: string }> | null;
  areas_atuacao: Array<{ title?: string }> | null;
  oferta_modalidades: string[] | null;
}

const COURSES_SQL = `
  select c.slug, c.titulo, c.categoria, c.categoria_raw, c.sobre, c.imagem, c.img_alt, c.url_path,
         c.formacao, c.duracao, c.modalidade, c.meta_description, c.mercado_trabalho,
         c.aprendizados, c.indicacoes, c.areas_atuacao,
         array_remove(array_agg(distinct o.modalidade), null) as oferta_modalidades
    from cursos c
    join curso_ofertas o on o.curso_id = c.id
   where c.tipo = 'graduacao'
   group by c.id
   order by c.titulo`;

let pool: pg.Pool | null = null;
let cache: { at: number; courses: Course[] } | null = null;
let inflight: Promise<Course[]> | null = null;

function dbConfig(): pg.PoolConfig | null {
  const url = process.env.COURSES_DB_URL?.trim();
  if (url) return { connectionString: url };
  const host = process.env.COURSES_DB_HOST?.trim();
  if (!host) return null;
  return {
    host,
    port: Number(process.env.COURSES_DB_PORT) || 5432,
    user: process.env.COURSES_DB_USER?.trim() || 'postgres',
    password: process.env.COURSES_DB_PASSWORD ?? '',
    database: process.env.COURSES_DB_NAME?.trim() || 'site_anhanguera',
  };
}

export function hasCourseDb(): boolean {
  return dbConfig() !== null;
}

function getPool(): pg.Pool | null {
  if (pool) return pool;
  const config = dbConfig();
  if (!config) return null;
  pool = new pg.Pool({ ...config, max: 2, connectionTimeoutMillis: QUERY_TIMEOUT_MS, idleTimeoutMillis: 60000 });
  pool.on('error', (err) => console.error('Banco de cursos: erro na conexão ociosa.', err.message));
  return pool;
}

function clean(text: string | null | undefined): string {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

function titles(list: Array<{ title?: string }> | null | undefined): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => clean(item?.title))
    // O primeiro item de areas_atuacao costuma ser um título ("... em áreas como:"), não uma área.
    .filter((title) => title && !title.endsWith(':'));
}

function degreeType(formacao: string | null): DegreeType {
  const f = clean(formacao).toLowerCase();
  if (f.startsWith('licenc')) return 'Licenciatura';
  if (f.startsWith('tecn')) return 'Tecnólogo';
  return 'Bacharelado';
}

function modalities(row: CourseRow): Modality[] {
  // A oferta é o que está à venda; a coluna cursos.modalidade às vezes diverge dela.
  const raw = row.oferta_modalidades?.length ? row.oferta_modalidades : [row.modalidade ?? ''];
  const set = new Set<Modality>();
  for (const m of raw) {
    const v = clean(m).toLowerCase();
    if (v.startsWith('semi')) set.add('Semipresencial');
    else if (v) set.add('EAD');
  }
  return set.size > 0 ? [...set] : ['EAD'];
}

function semesters(duracao: string | null): number {
  const n = parseInt(clean(duracao), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function durationLabel(n: number, raw: string | null): string {
  if (!n) return clean(raw) || 'Consulte a duração';
  const years = n / 2;
  const yearsText = Number.isInteger(years) ? `${years}` : String(years).replace('.', ',');
  return `${n} semestres (${yearsText} ${years === 1 ? 'ano' : 'anos'})`;
}

function quizAreas(row: CourseRow): QuizAreaKey[] {
  const cat = clean(row.categoria).toLowerCase();
  const title = clean(row.titulo).toLowerCase();
  const keys = new Set<QuizAreaKey>();
  if (cat.startsWith('neg')) keys.add('gestao_negocios');
  if (cat.startsWith('educ')) keys.add('educacao');
  if (cat.startsWith('sa')) keys.add('saude_bem_estar');
  if (cat.startsWith('comun')) keys.add('comunicacao_criatividade');
  if (cat.startsWith('jur')) keys.add('direito_sociedade');
  if (cat.startsWith('arq')) keys.add('engenharia_industria').add('comunicacao_criatividade');
  if (cat.startsWith('gastr')) keys.add('gestao_negocios').add('saude_bem_estar');
  if (cat.startsWith('tecn')) keys.add(/engenharia/.test(title) ? 'engenharia_industria' : 'tecnologia_inovacao');
  if (/cont[aá]b|econ[oô]m|financ/.test(title)) keys.add('financas_economia');
  if (/ambient|agronom|biol[oó]g|sustent|florest/.test(title)) keys.add('meio_ambiente_sustentabilidade');
  if (keys.size === 0) keys.add('gestao_negocios');
  return [...keys];
}

function officialUrl(row: CourseRow): string {
  // COURSES_SITE_URL: endereço do site de ofertas; a página do curso é url_path (ex.: /graduacao-cruzeiro/administracao).
  const site = process.env.COURSES_SITE_URL?.trim().replace(/\/+$/, '');
  if (site && row.url_path) return `${site}${row.url_path.startsWith('/') ? '' : '/'}${row.url_path}`;
  return `${OFFICIAL_BASE_URL}${encodeURIComponent(row.slug)}/`;
}

// Endereço original (imgbb) de cada foto; o site recebe /api/curso-imagem/:slug no lugar.
const imageSources = new Map<string, string>();

export function getCourseImageSource(slug: string): string | undefined {
  return imageSources.get(slug);
}

function courseImage(row: CourseRow): string {
  const src = clean(row.imagem);
  if (!/^https?:\/\//i.test(src)) return src;
  imageSources.set(row.slug, src);
  return `/api/curso-imagem/${encodeURIComponent(row.slug)}`;
}

export function rowToCourse(row: CourseRow, updatedAt: string): Course {
  const n = semesters(row.duracao);
  const aprendizados = Array.isArray(row.aprendizados) ? row.aprendizados : [];
  const indicacoes = Array.isArray(row.indicacoes) ? row.indicacoes : [];
  const description = clean(row.sobre) || clean(row.meta_description);
  return {
    id: row.slug,
    name: clean(row.titulo),
    slug: row.slug,
    description,
    knowledgeArea: clean(row.categoria_raw) || clean(row.categoria) || 'Graduação',
    quizAreaKeys: quizAreas(row),
    degreeType: degreeType(row.formacao),
    durationSemesters: n,
    durationLabel: durationLabel(n, row.duracao),
    modalities: modalities(row),
    subjects: [],
    competencies: titles(aprendizados),
    workAreas: titles(row.areas_atuacao),
    careerPossibilities: [],
    relatedObjectives: DEFAULT_OBJECTIVES,
    idealStudentProfile: indicacoes.map((i) => clean(i?.description) || clean(i?.title)).filter(Boolean).join(' '),
    specializationPossibilities: [],
    formationFocusSummary: clean(row.meta_description) || description.slice(0, 200),
    image: courseImage(row),
    imageAlt: clean(row.img_alt) || clean(row.titulo),
    officialUrl: officialUrl(row),
    commercialInfo: COMMERCIAL_CONSULTATION,
    availability: 'Disponível para consulta',
    source: SOURCE_LABEL,
    updatedAt,
  };
}

async function loadFromDb(db: pg.Pool): Promise<Course[]> {
  const result = await db.query<CourseRow>({ text: COURSES_SQL, query_timeout: QUERY_TIMEOUT_MS } as pg.QueryConfig);
  const updatedAt = new Date().toISOString().slice(0, 10);
  return result.rows.map((row) => rowToCourse(row, updatedAt)).filter((c) => c.id && c.name);
}

export type CourseSource = 'database' | 'database_cache' | 'demonstrational_catalog';

/** Lista de cursos disponíveis para comparação. Nunca lança erro. */
export async function getCourses(): Promise<{ source: CourseSource; courses: Course[] }> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return { source: 'database', courses: cache.courses };

  const db = getPool();
  if (!db) return { source: 'demonstrational_catalog', courses: COURSES_CATALOG };

  try {
    inflight ??= loadFromDb(db).finally(() => {
      inflight = null;
    });
    const courses = await inflight;
    if (courses.length === 0) throw new Error('nenhum curso de graduação com oferta');
    cache = { at: Date.now(), courses };
    return { source: 'database', courses };
  } catch (error) {
    console.error('Banco de cursos indisponível.', error instanceof Error ? error.message : error);
    if (cache) return { source: 'database_cache', courses: cache.courses };
    return { source: 'demonstrational_catalog', courses: COURSES_CATALOG };
  }
}

export async function findCourse(id: string): Promise<Course | undefined> {
  const { courses } = await getCourses();
  return courses.find((c) => c.id === id);
}
