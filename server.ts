import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { COURSES_CATALOG } from './src/data/courses.ts';
import { compareCourses } from './server/courseComparison.ts';
import { findCourse, getCourses, hasCourseDb } from './server/courseRepository.ts';
import { courseImageHandler } from './server/courseImages.ts';
import { sendLeadToN8n } from './server/leadWebhook.ts';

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

  app.get('/api/curso-imagem/:slug', courseImageHandler);

  app.get('/api/courses', async (_req, res) => {
    // Banco do site de ofertas: só os cursos de graduação que estão à venda.
    if (hasCourseDb()) {
      const { source, courses } = await getCourses();
      return res.json({ source, courses });
    }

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

  // Comparação para candidatos: fatos do catálogo + mercado e perfil gerados pela IA (OpenAI).
  // Sem OPENAI_API_KEY ou com falha da IA, responde só com o catálogo (a página nunca quebra).
  app.post('/api/comparar', async (req, res) => {
    const idA = typeof req.body?.cursoA === 'string' ? req.body.cursoA.trim() : '';
    const idB = typeof req.body?.cursoB === 'string' ? req.body.cursoB.trim() : '';
    // Só compara cursos da lista disponível (banco de cursos, ou o catálogo estático sem banco).
    const courseA = idA ? await findCourse(idA) : undefined;
    const courseB = idB ? await findCourse(idB) : undefined;
    if (!courseA || !courseB || courseA.id === courseB.id) {
      return res.status(400).json({ error: 'Escolha dois cursos diferentes para comparar.' });
    }
    const result = await compareCourses(courseA, courseB);
    return res.json(result);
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

    // Automação da N8N que cria ou atualiza o lead no CRM (criacao_lead_preco_v3_csv).
    // O envio não bloqueia a experiência: se falhar, o aluno segue normalmente.
    const n8nLeadsUrl = process.env.N8N_LEADS_URL?.trim();
    if (n8nLeadsUrl && isAllowedExternalUrl(n8nLeadsUrl)) {
      const result = await sendLeadToN8n(n8nLeadsUrl, {
        name,
        whatsappDigits,
        email,
        courseInterest: leadRecord.courseInterest,
        context,
        userAgent: req.get('user-agent'),
      });
      leadRecord.context = { ...context, crm: result };
    }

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
