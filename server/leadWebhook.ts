/**
 * Envio do lead para a automação da N8N que cria ou atualiza o negócio no CRM
 * (workflow "criacao_lead_preco_v3_csv", webhook /webhook/criacao_csv_leads_v3).
 *
 * O formato segue o que os outros sites já enviam para essa automação: celular com DDD e
 * sem o 55, tipo "Graduação", origem própria do comparador, UTMs e IDs de clique.
 */

export const LEAD_ORIGIN = 'form-comparador';

export interface LeadInput {
  name: string;
  whatsappDigits: string;
  email: string;
  courseInterest: string;
  context: Record<string, unknown>;
  userAgent?: string;
}

export interface LeadWebhookResult {
  sent: boolean;
  status?: number;
  hasWhatsapp?: boolean | null;
}

const str = (value: unknown, max = 300) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

/** DDD + número, sem o código do país (a automação acrescenta o 55). */
export function toCelular(digits: string): string {
  const d = digits.replace(/\D/g, '');
  return (d.length === 12 || d.length === 13) && d.startsWith('55') ? d.slice(2) : d;
}

export function buildLeadPayload(lead: LeadInput): Record<string, string> {
  const ctx = lead.context;
  const utm = (ctx.utm && typeof ctx.utm === 'object' ? ctx.utm : {}) as Record<string, unknown>;

  const payload: Record<string, string> = {
    nome: lead.name,
    email: lead.email,
    celular: toCelular(lead.whatsappDigits),
    origem: LEAD_ORIGIN,
    tipo: 'Graduação',
    formulario: str(ctx.triggerSource, 80),
    curso: lead.courseInterest,
    curso_id: str(ctx.courseSlug, 120),
    modalidade: str(ctx.preferredModality, 60),
    politica_privacidade: 'aceito',
    event_id: str(ctx.eventId, 80) || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    pagina: str(ctx.pageUrl, 500),
    pagina_titulo: str(ctx.pageTitle, 200),
    landing_page: str(utm.landing_page, 500),
    referrer: str(utm.referrer, 500),
    user_agent: str(lead.userAgent, 400),
  };

  for (const key of [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'utm_id',
    'gclid',
    'gbraid',
    'wbraid',
    'fbclid',
    'msclkid',
  ]) {
    const value = str(utm[key]);
    if (value) payload[key] = value;
  }

  // Campos vazios não ajudam o CRM; mantém só o que tem valor.
  return Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== ''));
}

export async function sendLeadToN8n(url: string, lead: LeadInput): Promise<LeadWebhookResult> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildLeadPayload(lead)),
      signal: AbortSignal.timeout(10000),
    });
    let hasWhatsapp: boolean | null | undefined;
    try {
      const data = (await res.json()) as { hasWhatsapp?: boolean | null };
      hasWhatsapp = data?.hasWhatsapp;
    } catch {
      // resposta sem JSON: segue sem a informação
    }
    if (!res.ok) console.error(`Webhook de leads respondeu ${res.status}.`);
    return { sent: res.ok, status: res.status, hasWhatsapp };
  } catch (error) {
    console.error('Falha ao enviar lead para a N8N.', error instanceof Error ? error.message : error);
    return { sent: false };
  }
}
