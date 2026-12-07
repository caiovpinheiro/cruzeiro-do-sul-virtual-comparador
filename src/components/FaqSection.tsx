import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

const FAQ_ITEMS = [
  {
    question: 'Como escolher entre duas graduações?',
    answer:
      'Compare três pontos práticos: o objetivo de cada formação (o que você vai aprender nas disciplinas), a duração em semestres e as áreas de atuação após a conclusão. Use o comparador desta página para visualizar tudo lado a lado e, se ainda restar dúvida, converse com um consultor.',
  },
  {
    question: 'Qual é a diferença entre bacharelado e tecnólogo?',
    answer:
      'O bacharelado oferece uma formação generalista e abrangente, com duração média de 4 a 5 anos, permitindo atuar em diferentes frentes de uma grande área. O tecnólogo é uma graduação de nível superior focada na prática de um segmento específico do mercado, com duração mais enxuta (entre 2 e 2,5 anos).',
  },
  {
    question: 'Qual é a diferença entre EAD e semipresencial?',
    answer:
      'Na modalidade EAD, você realiza a maior parte dos estudos no ambiente virtual de aprendizagem, com flexibilidade de horários e encontros presenciais pontuais previstos no calendário acadêmico. No Semipresencial, atividades online se somam a aulas ou práticas presenciais periódicas em um polo.',
  },
  {
    question: 'Posso fazer faculdade trabalhando em período integral?',
    answer:
      'Sim. A modalidade EAD foi desenhada exatamente para quem tem rotina intensa de trabalho, permitindo organizar seus horários de estudo ao longo da semana sem deslocamentos diários.',
  },
  {
    question: 'Como consultar a mensalidade de um curso?',
    answer:
      'Os valores variam conforme o curso escolhido, a modalidade e o polo selecionado. Você pode solicitar uma consulta direta no formulário desta página ou pelo WhatsApp para receber as condições vigentes para a sua região.',
  },
  {
    question: 'Como saber se existem bolsas disponíveis?',
    answer:
      'Campanhas de bolsas, descontos pontuais e convênios com empresas parceiras podem variar conforme o período letivo e a forma de ingresso. Nossos consultores verificam na hora quais opções estão ativas para o curso desejado.',
  },
  {
    question: 'Preciso pagar para conversar com um consultor?',
    answer:
      'Não. Toda a orientação educacional para tirar dúvidas sobre cursos, modalidades, polos e valores é totalmente gratuita e sem compromisso.',
  },
  {
    question: 'Como faço para iniciar minha matrícula?',
    answer:
      'Após definir o curso e consultar as condições com um consultor, você escolhe a forma de ingresso compatível com o seu momento e conclui a inscrição diretamente pelos canais oficiais da Cruzeiro do Sul Virtual.',
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      aria-labelledby="faq-heading"
      className="py-16 sm:py-20 bg-white"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <p className="text-sm font-semibold text-[#155dfc] mb-2">
            Perguntas frequentes
          </p>
          <h2
            id="faq-heading"
            className="font-display font-bold text-3xl sm:text-4xl text-[#070d19] tracking-tight"
          >
            Tire suas últimas dúvidas antes de decidir
          </h2>
        </div>

        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.question}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${idx}`}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-display font-bold text-base sm:text-lg text-[#070d19]">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-[#155dfc] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div id={`faq-answer-${idx}`} className="pb-5 pr-8">
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      {item.answer}
                    </p>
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
