import {
  AI_RESPONSE_SCHEMA,
  buildComparisonPrompt,
  catalogInsight,
  mergeAiInsight,
  type CourseComparisonResponse,
} from '../src/comparison/courseInsights.ts';
import type { Course } from '../src/types/course.ts';

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_MODEL = 'gpt-5.4-mini';
const AI_TIMEOUT_MS = 45000;
// O agente do N8N consulta a base de cursos antes de responder (cerca de 20 s).
const N8N_TIMEOUT_MS = 60000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 300;

// Mesma dupla de cursos devolve a mesma resposta por 24 h (custo e tempo da IA).
const cache = new Map<string, { at: number; value: CourseComparisonResponse }>();

// "v2": formato com áreas, perfil, afinidade e conhecimentos detalhados.
function cacheKey(a: Course, b: Course) {
  return `v2|${a.id}|${b.id}`;
}

function fromCache(key: string): CourseComparisonResponse | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function saveCache(key: string, value: CourseComparisonResponse) {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), value });
}

function catalogOnly(a: Course, b: Course): CourseComparisonResponse {
  return { source: 'catalog', courses: [catalogInsight(a), catalogInsight(b)] };
}

/** Pede ao GPT os campos de mercado e perfil, em JSON no formato do schema (modo estrito). */
async function askOpenAi(apiKey: string, a: Course, b: Course): Promise<{ cursoA?: unknown; cursoB?: unknown }> {
  const res = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL,
      messages: [{ role: 'user', content: buildComparisonPrompt(a, b) }],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'comparacao_cursos', strict: true, schema: AI_RESPONSE_SCHEMA },
      },
    }),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`OpenAI ${res.status}: ${detail.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null; refusal?: string | null } }>;
  };
  const message = data.choices?.[0]?.message;
  if (!message?.content) throw new Error(`OpenAI sem conteúdo${message?.refusal ? `: ${message.refusal}` : ''}`);
  return JSON.parse(message.content);
}

function n8nCourse(course: Course) {
  return {
    id: course.id,
    nome: course.name,
    tipo: course.degreeType,
    duracao: course.durationLabel,
    modalidades: course.modalities,
    area: course.knowledgeArea,
    descricao: course.description,
    competencias: course.competencies,
    areasAtuacao: course.workAreas,
  };
}

/**
 * Pede a comparação à automação do N8N (opção "comparar_site" do webhook).
 * Resposta esperada: { source: "ai", cursoA: {...}, cursoB: {...} }.
 */
async function askN8n(url: string, a: Course, b: Course): Promise<{ cursoA?: unknown; cursoB?: unknown }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ opcao: 'comparar_site', cursoA: n8nCourse(a), cursoB: n8nCourse(b) }),
    signal: AbortSignal.timeout(N8N_TIMEOUT_MS),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`N8N ${res.status}: ${detail.slice(0, 300)}`);
  }
  const data = (await res.json()) as { source?: string; cursoA?: unknown; cursoB?: unknown; erro?: string };
  if (data?.source !== 'ai' || !data.cursoA || !data.cursoB) {
    throw new Error(`N8N sem comparação${data?.erro ? `: ${data.erro}` : ''}`);
  }
  return data;
}

export async function compareCourses(a: Course, b: Course): Promise<CourseComparisonResponse> {
  const key = cacheKey(a, b);
  const cached = fromCache(key);
  if (cached) return cached;

  // 1º N8N (quando configurado); se falhar, OpenAI direto; por último, só o catálogo.
  const n8nUrl = process.env.N8N_COMPARE_URL?.trim();
  if (n8nUrl) {
    try {
      const parsed = await askN8n(n8nUrl, a, b);
      const value: CourseComparisonResponse = {
        source: 'ai',
        courses: [mergeAiInsight(a, parsed.cursoA), mergeAiInsight(b, parsed.cursoB)],
      };
      saveCache(key, value);
      return value;
    } catch (error) {
      console.error('Falha na comparação pelo N8N.', error instanceof Error ? error.message : error);
    }
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return catalogOnly(a, b);

  try {
    const parsed = await askOpenAi(apiKey, a, b);
    const value: CourseComparisonResponse = {
      source: 'ai',
      courses: [mergeAiInsight(a, parsed.cursoA), mergeAiInsight(b, parsed.cursoB)],
    };
    saveCache(key, value);
    return value;
  } catch (error) {
    console.error('Falha na comparação por IA; usando o catálogo.', error instanceof Error ? error.message : error);
    return catalogOnly(a, b);
  }
}
