import type { UtmParams } from '../types/course';

declare global {
  interface Window {
    dataLayer: Array<Record<string, unknown>>;
  }
}

export type DataLayerEventName =
  | 'page_view'
  | 'course_comparison_start'
  | 'course_selected'
  | 'course_comparison_completed'
  | 'course_comparison_error'
  | 'comparison_feedback_sent'
  | 'course_quiz_start'
  | 'course_quiz_step_completed'
  | 'course_quiz_completed'
  | 'course_recommendation_view'
  | 'recommended_course_selected'
  | 'consultant_cta_click'
  | 'comparator_unlock_click'
  | 'comparator_enrollment_click'
  | 'whatsapp_click'
  | 'lead_form_start'
  | 'generate_lead';

const UTM_STORAGE_KEY = 'csul_utm_params';
const PII_BLOCKED_KEYS = new Set([
  'name',
  'nome',
  'email',
  'e-mail',
  'phone',
  'telefone',
  'whatsapp',
  'cpf',
  'address',
]);

const TRACKED_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'utm_id',
  'gclid',
  'gbraid',
  'wbraid',
  'fbclid',
  'msclkid',
] as const;

/**
 * Lê UTMs e IDs de clique da URL e guarda na sessão, junto com a página de entrada e o
 * referrer da primeira visita. Na navegação seguinte (sem parâmetros) devolve o que foi salvo.
 */
export function captureAndGetUtms(): UtmParams {
  if (typeof window === 'undefined') return {};

  let saved: UtmParams = {};
  try {
    const raw = sessionStorage.getItem(UTM_STORAGE_KEY);
    if (raw) saved = JSON.parse(raw) as UtmParams;
  } catch {
    // Ignore parse/storage errors
  }

  const urlParams = new URLSearchParams(window.location.search);
  const current: UtmParams = {};
  for (const key of TRACKED_PARAMS) {
    const value = urlParams.get(key);
    if (value) current[key] = value.slice(0, 300);
  }

  const hasCurrent = Object.keys(current).length > 0;
  const result: UtmParams = hasCurrent ? current : { ...saved };
  // Uma visita nova de campanha (com parâmetros) redefine a página de entrada e o referrer.
  const firstVisit = hasCurrent || !saved.landing_page;
  result.landing_page = firstVisit ? window.location.href.slice(0, 500) : saved.landing_page;
  result.referrer = firstVisit ? (document.referrer || '').slice(0, 500) : saved.referrer;

  try {
    sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(result));
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return result;
}

function sanitizePayload(payload: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (!PII_BLOCKED_KEYS.has(key.toLowerCase())) {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

export function trackEvent(
  eventName: DataLayerEventName,
  params: Record<string, unknown> = {},
): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];

  const utms = captureAndGetUtms();
  const safeParams = sanitizePayload(params);

  window.dataLayer.push({
    event: eventName,
    timestamp: new Date().toISOString(),
    ...utms,
    ...safeParams,
  });
}
