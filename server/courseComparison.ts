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
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 300;

// Mesma dupla de cursos devolve a mesma resposta por 24 h (custo e tempo da IA).
const cache = new Map<string, { at: number; value: CourseComparisonResponse }>();

function cacheKey(a: Course, b: Course) {
  return `${a.id}|${b.id}`;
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

export async function compareCourses(a: Course, b: Course): Promise<CourseComparisonResponse> {
  const key = cacheKey(a, b);
  const cached = fromCache(key);
  if (cached) return cached;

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
