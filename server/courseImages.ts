/**
 * Fotos dos cursos servidas pelo próprio comparador.
 *
 * As fotos cadastradas no banco do site de ofertas ficam no imgbb, que de vez em quando
 * responde 503 com uma imagem "service unavailable". Como essa resposta é uma imagem válida,
 * o navegador a exibe e o fallback do site nunca dispara. Aqui o servidor busca a foto,
 * só aceita resposta 200 com conteúdo de imagem, guarda uma cópia em memória e a entrega
 * com cache longo no navegador. Se o imgbb falhar, entrega a cópia anterior; se não houver
 * cópia, responde 404 e o site mostra o cartão com o nome do curso.
 */
import type { Request, Response } from 'express';
import { findCourse, getCourseImageSource } from './courseRepository.ts';

const FRESH_MS = 24 * 60 * 60 * 1000; // revalida a cópia uma vez por dia
const FETCH_TIMEOUT_MS = 8000;
const ATTEMPTS = 3;
const MAX_BYTES = 3 * 1024 * 1024;

interface CachedImage {
  body: Buffer;
  type: string;
  source: string;
  at: number;
}

const cache = new Map<string, CachedImage>();
const inflight = new Map<string, Promise<CachedImage | null>>();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function download(url: string): Promise<{ body: Buffer; type: string } | null> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      const type = res.headers.get('content-type') || '';
      if (res.ok && type.startsWith('image/')) {
        const body = Buffer.from(await res.arrayBuffer());
        if (body.byteLength > 0 && body.byteLength <= MAX_BYTES) return { body, type };
        return null;
      }
    } catch {
      // timeout ou rede: tenta de novo
    }
    if (attempt < ATTEMPTS) await sleep(400 * attempt);
  }
  return null;
}

async function load(slug: string, source: string): Promise<CachedImage | null> {
  const current = cache.get(slug);
  if (current && current.source === source && Date.now() - current.at < FRESH_MS) return current;

  let pending = inflight.get(slug);
  if (!pending) {
    pending = download(source)
      .then((img) => {
        if (!img) return current && current.source === source ? current : null;
        const entry = { ...img, source, at: Date.now() };
        cache.set(slug, entry);
        return entry;
      })
      .finally(() => inflight.delete(slug));
    inflight.set(slug, pending);
  }
  return pending;
}

export async function courseImageHandler(req: Request, res: Response) {
  const slug = String(req.params.slug || '');
  let source = getCourseImageSource(slug);
  if (!source) {
    await findCourse(slug); // garante que a lista de cursos (e as fontes das fotos) foi carregada
    source = getCourseImageSource(slug);
  }
  if (!source) return res.status(404).end();

  const img = await load(slug, source);
  if (!img) {
    res.set('Cache-Control', 'no-store');
    return res.status(404).end();
  }

  res.set({
    'Content-Type': img.type,
    'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
  });
  return res.send(img.body);
}
