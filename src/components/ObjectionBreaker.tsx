import { ArrowRight, ChevronDown, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { trackEvent } from '../utils/tracking';

interface ObjectionBreakerProps {
  onRequestConsultation: (params: {
    courseInterest?: string;
    message: string;
    source: string;
  }) => void;
}

const OBJECTIONS = [
  {
    id: 'curso-errado',
    question: 'Tenho medo de escolher o curso errado.',
    answer:
      'É natural sentir insegurança antes de investir em uma graduação. Comparar a grade de disciplinas, o tempo de formação e as áreas de atuação reduz muito esse risco — e você também pode conversar gratuitamente com um consultor para alinhar expectativas antes da matrícula.',
    ctaLabel: 'Tirar dúvidas sobre minha escolha',
    contextMessage:
      'Olá! Tenho receio de escolher o curso errado e gostaria de orientação para comparar minhas opções.',
  },
  {
    id: 'conciliar-trabalho',
    question: 'Não sei se vou conseguir conciliar trabalho e faculdade.',
    answer:
      'Os cursos EAD foram pensados para quem trabalha ou tem rotina variável, permitindo acessar aulas e materiais no melhor horário do seu dia, sem deslocamentos diários.',
    ctaLabel: 'Entender como organizar os estudos',
    contextMessage:
      'Olá! Trabalho em horário comercial e gostaria de entender como funciona a rotina de estudos no EAD.',
  },
  {
    id: 'ead-vs-semipresencial',
    question: 'Não entendo a diferença entre EAD e semipresencial.',
    answer:
      'No EAD, você estuda no ambiente virtual com flexibilidade e realiza encontros presenciais pontuais previstos no calendário acadêmico. No Semipresencial, o conteúdo online é combinado com atividades e práticas presenciais periódicas em um polo.',
    ctaLabel: 'Consultar modalidades disponíveis',
    contextMessage:
      'Olá! Gostaria de entender melhor as diferenças entre EAD e semipresencial para o curso que procuro.',
  },
  {
    id: 'orcamento',
    question: 'Não sei qual graduação cabe no meu orçamento.',
    answer:
      'As condições variam conforme o curso, o polo, a modalidade e eventuais convênios ou bolsas vigentes. Consultar diretamente com um consultor permite visualizar os valores reais antes de tomar qualquer decisão.',
    ctaLabel: 'Consultar valores e bolsas vigentes',
    contextMessage:
      'Olá! Gostaria de consultar valores de mensalidade e opções de bolsas disponíveis.',
  },
  {
    id: 'atuacao',
    question: 'Não conheço as possibilidades de atuação do curso.',
    answer:
      'Muitos cursos parecem semelhantes no título, mas formam profissionais para rotinas bem diferentes. No nosso comparador acima, você visualiza exemplos de disciplinas, competências e caminhos de carreira lado a lado.',
    ctaLabel: 'Conversar sobre áreas de atuação',
    contextMessage:
      'Olá! Quero entender melhor onde posso atuar após concluir a graduação.',
  },
  {
    id: 'tempo-formacao',
    question: 'Tenho dúvidas sobre o tempo de formação.',
    answer:
      'Graduações Tecnólogas costumam durar entre 2 e 2,5 anos, com foco prático rápido para o mercado. Bacharelados e Licenciaturas têm formação mais abrangente, geralmente entre 4 e 5 anos. Todos conferem diploma de ensino superior.',
    ctaLabel: 'Comparar prazos com um consultor',
    contextMessage:
      'Olá! Tenho dúvidas sobre o tempo de formação entre tecnólogo e bacharelado.',
  },
];

export function ObjectionBreaker({ onRequestConsultation }: ObjectionBreakerProps) {
  const [openId, setOpenId] = useState<string | null>(OBJECTIONS[0].id);

  return (
    <section
      id="duvidas"
      aria-labelledby="objections-heading"
      className="py-6 sm:py-12 bg-white scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-5 sm:mb-10">
          <p className="text-xs sm:text-sm font-semibold text-[#155dfc] mb-1 sm:mb-2">
            Dúvidas comuns antes da matrícula
          </p>
          <h2
            id="objections-heading"
            className="font-display font-bold text-2xl sm:text-4xl text-[#070d19] tracking-tight"
          >
            O que está impedindo você de dar o próximo passo?
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-5">
          {OBJECTIONS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-2xl border transition-colors ${
                  isOpen
                    ? 'border-[#155dfc]/40 bg-[#f8fafc]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`objection-panel-${item.id}`}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="w-full p-3.5 sm:p-6 text-left flex items-center justify-between gap-3 sm:gap-4 cursor-pointer"
                >
                  <span className="font-display font-bold text-sm sm:text-lg text-[#070d19]">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 sm:w-5 sm:h-5 text-[#155dfc] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div
                    id={`objection-panel-${item.id}`}
                    className="px-3.5 sm:px-6 pb-4 sm:pb-6 pt-0 space-y-2.5 sm:space-y-4"
                  >
                    <p className="text-xs sm:text-base text-slate-600 leading-relaxed">
                      {item.answer}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        trackEvent('consultant_cta_click', {
                          origin: `objection_${item.id}`,
                        });
                        onRequestConsultation({
                          message: item.contextMessage,
                          source: `objection_${item.id}`,
                        });
                      }}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#155dfc] hover:text-[#1149cc] transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>{item.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
