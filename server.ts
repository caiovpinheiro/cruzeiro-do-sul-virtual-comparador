import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { COURSES_CATALOG } from './src/data/courses.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface StoredLead {
  id: string;
  receivedAt: string;
  name: string;
  whatsapp: string;
  email: string;
  courseInterest: string;
  consentLgpd: boolean;
  context: Record<string, unknown>;
}

const recentLeadsBuffer: StoredLead[] = [];

// Mesmo webhook usado pela tela Comparar Cursos do painel (static/eduit/index.js).
const DEFAULT_COMPARE_WEBHOOK_URL = 'https://n8n-new-n8n.ca31ey.easypanel.host/webhook/aiduit';

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isAllowedExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function createServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/courses', async (_req, res) => {
    const officialApiUrl = process.env.OFFICIAL_COURSES_API_URL?.trim();
    if (officialApiUrl && isAllowedExternalUrl(officialApiUrl)) {
      try {
        const upstream = await fetch(officialApiUrl, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(4000),
        });
        if (upstream.ok) {
          const data = await upstream.json();
          return res.json({
            source: 'official_api',
            courses: data,
          });
        }
      } catch {
        // Fallback smoothly to structured demonstrational catalog
      }
    }

    return res.json({
      source: 'demonstrational_catalog',
      courses: COURSES_CATALOG,
    });
  });

  app.get('/api/commercial-conditions', async (req, res) => {
    const slug = typeof req.query.slug === 'string' ? req.query.slug.trim() : '';
    const officialConditionsUrl = process.env.OFFICIAL_CONDITIONS_API_URL?.trim();

    if (officialConditionsUrl && isAllowedExternalUrl(officialConditionsUrl)) {
      try {
        const target = new URL(officialConditionsUrl);
        if (slug) target.searchParams.set('slug', slug);
        const upstream = await fetch(target.toString(), {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(4000),
        });
        if (upstream.ok) {
          const data = await upstream.json();
          return res.json({ available: true, data });
        }
      } catch {
        // Fall through to consultation guidance
      }
    }

    return res.json({
      available: false,
      message:
        'Consulte mensalidades, bolsas e condições vigentes diretamente com um consultor oficial da Cruzeiro do Sul Virtual.',
    });
  });

  // Comparação por IA: mesma lógica da tela Comparar Cursos do painel (static/eduit),
  // que manda os dois cursos para o webhook do n8n e recebe análises, tabela e conclusão em markdown.
  const compareWebhookUrl = () => {
    const url = process.env.COMPARE_WEBHOOK_URL?.trim() || DEFAULT_COMPARE_WEBHOOK_URL;
    return isAllowedExternalUrl(url) ? url : '';
  };

  app.post('/api/comparar', async (req, res) => {
    const curso1 = typeof req.body?.curso1 === 'string' ? req.body.curso1.trim() : '';
    const curso2 = typeof req.body?.curso2 === 'string' ? req.body.curso2.trim() : '';
    if (!curso1 || !curso2 || curso1.length > 120 || curso2.length > 120) {
      return res.status(400).json({ error: 'Informe os dois cursos para comparar.' });
    }
    const url = compareWebhookUrl();
    if (!url) {
      return res.status(503).json({ error: 'Comparação indisponível no momento.' });
    }
    try {
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opcao: 'comparar', curso1, curso2 }),
        signal: AbortSignal.timeout(90000),
      });
      if (!upstream.ok) {
        return res.status(502).json({ error: `Erro na comparação (${upstream.status}).` });
      }
      return res.json(await upstream.json());
    } catch {
      return res.status(504).json({ error: 'A comparação demorou demais. Tente novamente.' });
    }
  });

  app.post('/api/comparar/feedback', async (req, res) => {
    const feedback = typeof req.body?.feedback === 'string' ? req.body.feedback.trim() : '';
    const curso1 = typeof req.body?.curso1 === 'string' ? req.body.curso1.trim() : '';
    const curso2 = typeof req.body?.curso2 === 'string' ? req.body.curso2.trim() : '';
    if (!feedback || feedback.length > 2000) {
      return res.status(400).json({ error: 'Escreva seu feedback.' });
    }
    const url = compareWebhookUrl();
    if (!url) {
      return res.status(503).json({ error: 'Feedback indisponível no momento.' });
    }
    try {
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opcao: 'feedback_comparacao', feedback, curso1, curso2 }),
        signal: AbortSignal.timeout(15000),
      });
      if (!upstream.ok) {
        return res.status(502).json({ error: `Erro ao enviar feedback (${upstream.status}).` });
      }
      return res.status(201).json({ success: true });
    } catch {
      return res.status(504).json({ error: 'Não foi possível enviar o feedback. Tente novamente.' });
    }
  });

  app.post('/api/leads', async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const whatsapp = typeof body?.whatsapp === 'string' ? body.whatsapp.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const courseInterest =
      typeof body?.courseInterest === 'string' ? body.courseInterest.trim() : '';
    const consentLgpd = body?.consentLgpd === true;
    const context =
      body?.context && typeof body.context === 'object' && !Array.isArray(body.context)
        ? (body.context as Record<string, unknown>)
        : {};

    if (name.length < 2 || name.length > 120) {
      return res.status(400).json({ error: 'Informe um nome válido.' });
    }
    const whatsappDigits = whatsapp.replace(/\D/g, '');
    if (whatsappDigits.length < 10 || whatsappDigits.length > 13) {
      return res.status(400).json({ error: 'Informe um WhatsApp válido com DDD.' });
    }
    if (email.length > 0 && (!isValidEmail(email) || email.length > 160)) {
      return res.status(400).json({ error: 'Informe um e-mail válido.' });
    }
    if (!consentLgpd) {
      return res
        .status(400)
        .json({ error: 'É necessário autorizar o contato comercial conforme a LGPD.' });
    }

    const leadRecord: StoredLead = {
      id: `lead_${Date.now()}`,
      receivedAt: new Date().toISOString(),
      name,
      whatsapp: whatsappDigits,
      email,
      courseInterest: courseInterest || 'Ainda em definição',
      consentLgpd,
      context,
    };

    const crmWebhookUrl = process.env.CRM_WEBHOOK_URL?.trim();
    const crmToken = process.env.CRM_API_TOKEN?.trim();

    if (crmWebhookUrl && isAllowedExternalUrl(crmWebhookUrl)) {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (crmToken) {
          headers.Authorization = `Bearer ${crmToken}`;
        }
        await fetch(crmWebhookUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(leadRecord),
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        // Keep safe local fallback so the student experience never fails
      }
    }

    recentLeadsBuffer.push(leadRecord);
    if (recentLeadsBuffer.length > 100) {
      recentLeadsBuffer.shift();
    }

    return res.status(201).json({
      success: true,
      leadId: leadRecord.id,
      receivedAt: leadRecord.receivedAt,
      message: 'Solicitação registrada com sucesso. Um consultor entrará em contato.',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

createServer();
