import {
  catalogInsight,
  type CourseComparisonResponse,
} from '../comparison/courseInsights';
import { INTEGRATIONS_CONFIG } from '../config/integrations';
import type { Course } from '../types/course';

/**
 * Pede a comparação dos dois cursos ao servidor (/api/comparar).
 * Se o servidor não responder (ex.: página estática sem API), a página mostra o catálogo.
 */
export async function requestCourseComparison(
  courseA: Course,
  courseB: Course,
  signal?: AbortSignal,
): Promise<CourseComparisonResponse> {
  try {
    const res = await fetch(INTEGRATIONS_CONFIG.endpoints.compare, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cursoA: courseA.id, cursoB: courseB.id }),
      signal,
    });
    if (res.ok) {
      const data = (await res.json()) as CourseComparisonResponse;
      if (Array.isArray(data?.courses) && data.courses.length === 2) return data;
    }
  } catch (error) {
    if (signal?.aborted) throw error;
  }
  return { source: 'catalog', courses: [catalogInsight(courseA), catalogInsight(courseB)] };
}
