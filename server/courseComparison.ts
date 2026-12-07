import { GoogleGenAI } from '@google/genai';
import {
  AI_RESPONSE_SCHEMA,
  buildComparisonPrompt,
  catalogInsight,
  mergeAiInsight,
  type CourseComparisonResponse,
} from '../src/comparison/courseInsights.ts';
import type { Course } from '../src/types/course.ts';

const DEFAULT_MODEL = 'gemini-2.5-flash';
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

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!client) client = new GoogleGenAI({ apiKey });
  return client;
}

export async function compareCourses(a: Course, b: Course): Promise<CourseComparisonResponse> {
  const key = cacheKey(a, b);
  const cached = fromCache(key);
  if (cached) return cached;

  const ai = getClient();
  if (!ai) return catalogOnly(a, b);

  try {
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
      contents: buildComparisonPrompt(a, b),
      config: {
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseJsonSchema: AI_RESPONSE_SCHEMA,
        abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
      },
    });
    const parsed = JSON.parse(response.text ?? '') as { cursoA?: unknown; cursoB?: unknown };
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
