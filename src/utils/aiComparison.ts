import { INTEGRATIONS_CONFIG } from '../config/integrations';

/**
 * Comparação por IA, com a mesma lógica da tela Comparar Cursos do painel:
 * manda { curso1, curso2 } (o servidor repassa ao webhook do n8n com opcao "comparar")
 * e lê análises, tabela e conclusão em markdown. Sem esses campos, usa output/response/message.
 */
export interface AiComparisonResult {
  analisesMd: string;
  tabelaMd: string;
  conclusaoMd: string;
  /** Texto livre quando a resposta não traz as três seções. */
  textoMd: string;
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Desembrulha a resposta do webhook como o painel: primeiro item do array e depois `body`. */
export function parseComparisonResponse(raw: unknown): AiComparisonResult {
  let data: unknown = raw;
  if (Array.isArray(data) && data.length > 0) data = data[0];
  if (data && typeof data === 'object' && 'body' in data) {
    const body = (data as { body: unknown }).body;
    if (body && typeof body === 'object') data = body;
  }
  const obj = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;

  const analisesMd = asText(obj.analises_md);
  const tabelaMd = asText(obj.tabela_md);
  const conclusaoMd = asText(obj.conclusao_md);
  const hasSections = Boolean(analisesMd || tabelaMd || conclusaoMd);
  const textoMd = hasSections ? '' : asText(obj.output) || asText(obj.response) || asText(obj.message);

  if (!hasSections && !textoMd) {
    throw new Error('A comparação voltou sem conteúdo. Tente novamente.');
  }
  return { analisesMd, tabelaMd, conclusaoMd, textoMd };
}

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    if (body?.error) return body.error;
  } catch {
    // resposta sem JSON
  }
  return fallback;
}

export async function requestAiComparison(
  curso1: string,
  curso2: string,
  signal?: AbortSignal,
): Promise<AiComparisonResult> {
  const res = await fetch(INTEGRATIONS_CONFIG.endpoints.compare, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ curso1, curso2 }),
    signal,
  });
  if (!res.ok) {
    throw new Error(await readError(res, `Erro na requisição: ${res.status}`));
  }
  return parseComparisonResponse(await res.json());
}

export async function sendComparisonFeedback(feedback: string, curso1: string, curso2: string) {
  const res = await fetch(INTEGRATIONS_CONFIG.endpoints.compareFeedback, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ feedback, curso1, curso2 }),
  });
  if (!res.ok) {
    throw new Error(await readError(res, `Erro na requisição: ${res.status}`));
  }
}
