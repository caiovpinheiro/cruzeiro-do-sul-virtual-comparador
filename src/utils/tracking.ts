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

export function captureAndGetUtms(): UtmParams {
  if (typeof window === 'undefined') return {};

  const urlParams = new URLSearchParams(window.location.search);
  const currentUtms: UtmParams = {
    utm_source: urlParams.get('utm_source') || undefined,
    utm_medium: urlParams.get('utm_medium') || undefined,
    utm_campaign: urlParams.get('utm_campaign') || undefined,
    utm_content: urlParams.get('utm_content') || undefined,
    utm_term: urlParams.get('utm_term') || undefined,
  };

  const hasCurrent = Object.values(currentUtms).some(Boolean);
  if (hasCurrent) {
    try {
      sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(currentUtms));
    } catch {
      // Ignore storage errors in restricted contexts
    }
    return currentUtms;
  }

  try {
    const saved = sessionStorage.getItem(UTM_STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved) as UtmParams;
    }
  } catch {
    // Ignore parse errors
  }

  return {};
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
