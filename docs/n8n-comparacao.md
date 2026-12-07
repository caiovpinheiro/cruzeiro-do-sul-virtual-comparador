# Comparador de cursos ↔ N8N

Análise do workflow **ferramenta comercial_v3** (`IHhayTCD5asv96nB`), a partir da execução de exemplo 21143531 (7/12, 15:06, Administração × Agronomia).

## 1. Como funciona hoje

```
POST /webhook/aiduit   body: { "opcao": "comparar", "curso1": "administação ", "curso2": "agronomia " }
  └─ Switch (body.opcao)
       └─ saída 0 "comparar"
            Code in JavaScript   → monta um prompt COMERCIAL (diferenciais, objeções, abordagem p/ vendedor)
            COMPARAR (AI Agent)  → gpt-4o-mini, temperature 0.3, maxTokens 1000, sem ferramentas
            Code in JavaScript2  → faz o parse do JSON (com vários fallbacks)
            Merge (9 entradas)   → junta todas as opções do Switch
            Respond to Webhook   → "allIncomingItems" (devolve um ARRAY), CORS *
```

Quem chama hoje: `https://banco-dcz-crm-sync.6tqx2r.easypanel.host` (a ferramenta comercial interna).

Resposta atual (array com 1 item):

```json
[{
  "analises_md":  "### Curso 1: Administração\n**Diferenciais Competitivos:** ... **Principais Objeções:** ... **Frase Comercial:** ...",
  "tabela_md":    "| Critério | Curso 1 | Curso 2 |\n|---|---|---|\n| Foco Principal | ... |",
  "conclusao_md": "### Conclusão\n...",
  "output":       "<as três partes juntas>"
}]
```

## 2. Por que não serve direto para o site

| Problema | Efeito no site |
|---|---|
| Saída em **markdown livre**, não em campos | O site tem 3 blocos com campos próprios (duração, salário, cargos…). Não dá para distribuir um texto corrido pelos blocos. |
| Conteúdo **voltado ao vendedor** (objeções, "abordagem comercial", "frase de impacto") | O comparador público é para o candidato; esse texto não pode aparecer para ele. |
| Recebe **texto digitado** ("administação ") | Sem vínculo com os cursos que existem; a IA aceita qualquer coisa, até curso que não ofertamos (Agronomia não está no catálogo do site). |
| Agente **sem ferramentas** | Não consulta a base `documents` (graduação) que o próprio workflow já tem; responde só de memória do modelo. |
| `maxTokens: 1000` | Com dois cursos detalhados, o JSON pode ser cortado no meio → cai no fallback de markdown. |
| `conclusao_md` já vem com "### Conclusão" e o Code2 adiciona outro | Título duplicado no `output`. |
| Respond devolve **array** | O site precisa tratar `[0]`. |

**Recomendação:** não mexer na opção `comparar` (a ferramenta comercial depende dela). Criar uma opção nova, `comparar_site`, só para o site.

## 3. Contrato proposto — opção `comparar_site`

### Requisição (o servidor do site → N8N)

```json
POST https://n8n-new-n8n.ca31ey.easypanel.host/webhook/aiduit
{
  "opcao": "comparar_site",
  "cursoA": { "id": "adm-bacharelado", "nome": "Administração", "tipo": "Bacharelado", "duracao": "8 semestres (4 anos)", "modalidades": ["EAD", "Semipresencial"] },
  "cursoB": { "id": "ads-tecnologo",  "nome": "Análise e Desenvolvimento de Sistemas", "tipo": "Tecnólogo", "duracao": "5 semestres (2,5 anos)", "modalidades": ["EAD", "Semipresencial"] }
}
```

Os cursos saem sempre da lista do site (nome oficial + id), nunca de texto livre.

### Resposta (N8N → site) — um objeto, não array

```json
{
  "source": "ai",
  "cursoA": {
    "estagioObrigatorio": "Sim, estágio supervisionado obrigatório, conforme as diretrizes do curso.",
    "areasAtuacao": ["Gestão de pessoas", "Finanças", "Marketing"],
    "cargos": ["Analista administrativo", "Gerente de operações"],
    "mediaSalarial": "R$ 4.000 a R$ 7.000 por mês",
    "faixaSalarialInicial": "R$ 2.500 a R$ 3.800 por mês",
    "trabalhoRemoto": "Média: muitas funções de análise e planejamento permitem home office.",
    "setoresEmpresas": ["Indústria", "Varejo", "Bancos", "Setor público"],
    "perfilProfissional": "Indicado para quem gosta de organizar, liderar e tomar decisões.",
    "afinidade": ["Humanas", "Exatas"],
    "conhecimentos": ["Planejamento estratégico", "Gestão financeira", "Liderança"]
  },
  "cursoB": { "...mesmos campos..." }
}
```

Os campos `duracao`, `tipoFormacao` e `modalidades` **não** vêm do N8N: o site usa os dados do catálogo (são fatos do curso). Se um campo faltar ou vier inválido, o site preenche com o catálogo ou com "Confirme com um consultor" (`mergeAiInsight` em `src/comparison/courseInsights.ts`).

Mapeamento para os blocos da página:

| Bloco | Campos |
|---|---|
| 1. Informações do curso | `duracao`*, `tipoFormacao`*, `modalidades`*, `estagioObrigatorio` |
| 2. Mercado de trabalho | `areasAtuacao`, `cargos`, `mediaSalarial`, `faixaSalarialInicial`, `trabalhoRemoto`, `setoresEmpresas` |
| 3. Perfil do estudante | `perfilProfissional`, `afinidade` (Exatas, Humanas, Biológicas, Tecnologia), `conhecimentos` |

\* vem do catálogo do site.

## 4. O que foi feito no N8N (publicado em 7/12/2026)

Backup antes da mudança: `Documents\n8n-backups\` (versão ativa `e14fad7f` e rascunho `d220ae48`, que eram iguais).

1. **Switch**: regra 11, `{{ $json.body.opcao }}` igual a `comparar_site`.
2. **Preparar comparar_site** (Code): monta o prompt com os dados do curso enviados pelo site.
3. **COMPARAR_SITE** (AI Agent, máx. 4 iterações, em erro continua): ferramenta `docs_grad` (tabela `documents`) + **OpenAI Chat Model comparar_site** (gpt-4o-mini, maxTokens 3000, temperature 0.3, `responseFormat: json_object`). Prompt para o candidato, sem linguagem de venda.
   - Primeira versão usava Structured Output Parser: o agente entrava em loop chamando a ferramenta (12 chamadas) e parava por limite de iterações. Trocado por JSON nativo do modelo.
4. **Formatar comparar_site** (Code): devolve `{ source: "ai", cursoA, cursoB }` ou `{ source: "catalog", erro }`.
5. **Respond comparar_site**: responde direto (não passa pelo Merge), um objeto JSON.

Testes: `comparar_site` Administração × ADS e Pedagogia × Nutrição responderam com todos os campos em ~20 s. A opção `comparar` antiga continua devolvendo o mesmo formato.

## 5. O que foi feito no site

- `server/courseComparison.ts`: com `N8N_COMPARE_URL`, `/api/comparar` chama o N8N primeiro (timeout 60 s); se falhar, OpenAI direto (se houver `OPENAI_API_KEY`); por último, só o catálogo.
- O navegador continua chamando só `/api/comparar` (a URL do N8N não fica exposta).
- Cache de 24 h por dupla de cursos continua no servidor.
- **Falta configurar** `N8N_COMPARE_URL` nas variáveis do serviço no Easypanel.

## 6. Banco de cursos do site (implementado)

Fonte: Postgres do Easypanel, banco `site_anhanguera` (o mesmo do site de ofertas), tabelas `cursos` e `curso_ofertas`.

- Entram só cursos com `tipo = 'graduacao'` **e** com pelo menos uma oferta: hoje **115 cursos** (65 EAD, 50 semipresenciais; 54 tecnólogos, 43 bacharelados, 18 licenciaturas). Os 13 cursos retirados em 04/12 (ex.: Marketing Digital) não aparecem.
- `server/courseRepository.ts` lê o banco (só leitura), monta cada curso no formato do site e guarda em memória por 10 min. Se o banco falhar, usa a última lista boa; sem nenhuma, o catálogo estático.
- `/api/courses` devolve essa lista (`source: "database"`); `/api/comparar` só aceita ids (slug) dessa lista e envia ao N8N nome, formação, duração, modalidades, área e a descrição (`sobre`) do banco.
- Mapeamento: `id`/`slug` = slug; nome = `titulo`; descrição = `sobre`; área = `categoria_raw`; formação = `formacao` ("Bach / Licenc" → Bacharelado); duração = `duracao` + anos; **modalidade = a da oferta** (`curso_ofertas.modalidade`); competências = títulos de `aprendizados`; áreas de atuação = títulos de `areas_atuacao`; perfil = `indicacoes`; imagem = `imagem`.
- Divergência no banco: em 33 dos 115 cursos `cursos.modalidade` é diferente de `curso_ofertas.modalidade` (ex.: Administração diz Semipresencial no curso e EAD na oferta). O site usa a oferta.
- Variáveis: `COURSES_DB_HOST/PORT/USER/PASSWORD/NAME` (ou `COURSES_DB_URL`) e, opcional, `COURSES_SITE_URL`.

## 7. Bases do Supabase usadas pelo N8N

O workflow já usa um Supabase com bases vetoriais:

| Tabela | Conteúdo | Usada por |
|---|---|---|
| `documents` (`match_documents`) | Descrições dos cursos de **graduação** | ferramenta `docs_grad` (opção `informacoes_cursos`) |
| `documents_precos` | Preços padrão de graduação/pós | `precos`, `precos1` |
| `documents_corporativa` | Preços de Educação Corporativa | `preço_coorporativo` |
| `documents_pos` | Descrições de **pós-graduação** | `docs_pos` |
| `polo_loc` | Polos (localização) | opção `localizacao` |

Essas tabelas são vetoriais (pedaços de texto + embedding), não uma lista estruturada de cursos. Para alimentar o seletor do site com "só os cursos que ofertamos", o caminho é ter uma lista oficial (tabela `cursos` ou a fonte do site oficial) e servir via `/api/courses`.
