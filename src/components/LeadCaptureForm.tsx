import { AlertCircle, CheckCircle2, MessageCircle, Send, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { buildWhatsAppUrl, INTEGRATIONS_CONFIG } from '../config/integrations';
import type { Course, LeadContext } from '../types/course';
import { trackEvent } from '../utils/tracking';

interface LeadCaptureFormProps {
  courses: Course[];
  leadContext: LeadContext;
  prefilledInterest?: string;
  prefilledNote?: string;
}

function formatWhatsAppInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function LeadCaptureForm({
  courses,
  leadContext,
  prefilledInterest,
  prefilledNote,
}: LeadCaptureFormProps) {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [courseInterest, setCourseInterest] = useState(prefilledInterest || '');
  const [consentLgpd, setConsentLgpd] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  const [hasTrackedStart, setHasTrackedStart] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedLeadId, setSubmittedLeadId] = useState<string | null>(null);

  useEffect(() => {
    if (!showTermsModal) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowTermsModal(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showTermsModal]);

  useEffect(() => {
    if (prefilledInterest) {
      setCourseInterest(prefilledInterest);
    }
  }, [prefilledInterest]);

  const handleFieldFocus = () => {
    if (!hasTrackedStart) {
      setHasTrackedStart(true);
      trackEvent('lead_form_start', {
        has_course_prefill: Boolean(courseInterest),
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedName = name.trim();
    const digitsPhone = whatsapp.replace(/\D/g, '');
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setSubmitError('Por favor, informe seu nome completo.');
      return;
    }
    if (digitsPhone.length < 10) {
      setSubmitError('Por favor, informe um número de WhatsApp válido com DDD.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSubmitError('Por favor, informe um endereço de e-mail válido.');
      return;
    }
    if (!consentLgpd) {
      setSubmitError(
        'Para receber orientação, confirme a autorização de contato comercial conforme a LGPD.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(INTEGRATIONS_CONFIG.endpoints.leads, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          whatsapp: digitsPhone,
          email: trimmedEmail,
          courseInterest: courseInterest || 'Ainda em definição',
          consentLgpd,
          context: {
            comparedCourses: leadContext.comparedCourses,
            recommendedCourses: leadContext.recommendedCourses,
            preferredModality: leadContext.preferredModality,
            comparisonPriority: leadContext.comparisonPriority,
            campaignOrigin: leadContext.campaignOrigin || 'landing_page_indecisos',
            utm: leadContext.utm,
            prefilledNote: prefilledNote || undefined,
          },
        }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        leadId?: string;
        error?: string;
      };

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Não foi possível concluir o envio agora.');
      }

      setSubmittedLeadId(data.leadId || 'registrado');
      trackEvent('generate_lead', {
        course_interest: courseInterest || 'em_definicao',
        has_comparison: leadContext.comparedCourses.length > 0,
        has_quiz: leadContext.recommendedCourses.length > 0,
        preferred_modality: leadContext.preferredModality || 'unspecified',
        comparison_priority: leadContext.comparisonPriority || 'none',
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Erro de conexão ao registrar seu pedido. Tente novamente ou fale via WhatsApp.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contato-consultor"
      aria-labelledby="lead-form-heading"
      className="py-6 sm:py-12 bg-[#f8fafc] scroll-mt-20"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-10 items-start">
            {/* Left Intro */}
            <div className="lg:col-span-5">
              <p className="text-xs sm:text-sm font-semibold text-[#155dfc] mb-1 sm:mb-2">
                Atendimento consultivo gratuito
              </p>
              <h2
                id="lead-form-heading"
                className="font-display font-bold text-xl sm:text-3xl text-[#070d19] tracking-tight mb-2 sm:mb-4"
              >
                Vamos encontrar juntos a graduação certa para você?
              </h2>
              <p className="text-xs sm:text-base text-slate-600 leading-relaxed">
                Converse com um especialista e dê o próximo passo na sua matrícula.
              </p>
            </div>

            {/* Right Form or Confirmation */}
            <div className="lg:col-span-7">
              {submittedLeadId ? (
                <div
                  role="status"
                  className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 sm:p-8 space-y-4"
                >
                  <div className="flex items-center gap-3 text-emerald-800">
                    <CheckCircle2 className="w-7 h-7 shrink-0" aria-hidden="true" />
                    <h3 className="font-display font-bold text-xl">
                      Solicitação recebida com sucesso!
                    </h3>
                  </div>
                  <p className="text-sm sm:text-base text-emerald-950 leading-relaxed">
                    Recebemos suas informações{courseInterest ? ` sobre ${courseInterest}` : ''}. Um
                    consultor educacional entrará em contato pelo WhatsApp ou e-mail informado.
                  </p>
                  <div className="pt-2 flex flex-wrap gap-3">
                    <a
                      href={buildWhatsAppUrl(
                        prefilledNote ||
                          `Olá! Acabei de enviar meus dados no site${
                            courseInterest ? ` com interesse em ${courseInterest}` : ''
                          } e gostaria de adiantar meu atendimento.`,
                        leadContext.utm,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackEvent('whatsapp_click', {
                          origin: 'lead_confirmation_whatsapp',
                        })
                      }
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      Chamar no WhatsApp agora
                    </a>
                    <button
                      type="button"
                      onClick={() => setSubmittedLeadId(null)}
                      className="px-4 py-3 text-sm font-medium text-emerald-900 hover:underline cursor-pointer"
                    >
                      Enviar outra solicitação
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-3 sm:space-y-4">
                  <div>
                    <label
                      htmlFor="lead-name"
                      className="block text-xs sm:text-sm font-semibold text-[#070d19] mb-1 sm:mb-1.5"
                    >
                      Nome completo
                    </label>
                    <input
                      id="lead-name"
                      type="text"
                      required
                      value={name}
                      onFocus={handleFieldFocus}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Como você gostaria de ser chamado(a)?"
                      className="w-full h-11 sm:h-12 px-3.5 sm:px-4 rounded-xl border border-slate-300 bg-white text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/20"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label
                        htmlFor="lead-whatsapp"
                        className="block text-xs sm:text-sm font-semibold text-[#070d19] mb-1 sm:mb-1.5"
                      >
                        WhatsApp
                      </label>
                      <input
                        id="lead-whatsapp"
                        type="tel"
                        required
                        value={whatsapp}
                        onFocus={handleFieldFocus}
                        onChange={(e) => setWhatsapp(formatWhatsAppInput(e.target.value))}
                        placeholder="(11) 99999-9999"
                        className="w-full h-11 sm:h-12 px-3.5 sm:px-4 rounded-xl border border-slate-300 bg-white text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/20 tabular-nums"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="lead-email"
                        className="block text-xs sm:text-sm font-semibold text-[#070d19] mb-1 sm:mb-1.5"
                      >
                        E-mail
                      </label>
                      <input
                        id="lead-email"
                        type="email"
                        required
                        value={email}
                        onFocus={handleFieldFocus}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="seuemail@exemplo.com"
                        className="w-full h-11 sm:h-12 px-3.5 sm:px-4 rounded-xl border border-slate-300 bg-white text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="lead-course"
                      className="block text-xs sm:text-sm font-semibold text-[#070d19] mb-1 sm:mb-1.5"
                    >
                      Curso de interesse (opcional)
                    </label>
                    <input
                      id="lead-course"
                      type="text"
                      list="lead-courses-datalist"
                      value={courseInterest}
                      onFocus={handleFieldFocus}
                      onChange={(e) => setCourseInterest(e.target.value)}
                      placeholder="Ex.: Administração, ADS ou Ainda estou escolhendo"
                      className="w-full h-11 sm:h-12 px-3.5 sm:px-4 rounded-xl border border-slate-300 bg-white text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/20"
                    />
                    <datalist id="lead-courses-datalist">
                      {courses.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </div>

                  <div className="pt-1">
                    <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentLgpd}
                        onChange={(e) => setConsentLgpd(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-[#155dfc] focus:ring-[#155dfc] shrink-0 cursor-pointer"
                      />
                      <span>
                        Concordo com os{' '}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setShowTermsModal(true);
                          }}
                          className="font-semibold text-[#155dfc] underline hover:text-[#1149cc] cursor-pointer"
                        >
                          termos e normas de privacidade
                        </button>
                        .
                      </span>
                    </label>
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 sm:h-12 px-6 inline-flex items-center justify-center gap-2 text-sm sm:text-base font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] disabled:opacity-70 rounded-xl transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    {submitting ? 'Enviando solicitação...' : 'Quero receber orientação'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Terms & Privacy Rules Modal */}
      {showTermsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lead-terms-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040811]/75 backdrop-blur-xs"
          onClick={() => setShowTermsModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-8 shadow-2xl text-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <h3
                id="lead-terms-modal-title"
                className="font-display font-bold text-xl text-[#070d19]"
              >
                Termos e Normas de Privacidade (LGPD)
              </h3>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="Fechar termos"
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#070d19] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="py-5 space-y-3 text-sm leading-relaxed text-slate-600">
              <p>
                Ao concordar com os termos, você autoriza o contato comercial da rede{' '}
                <strong className="text-[#070d19]">Eduit · Cruzeiro do Sul Virtual</strong> por
                WhatsApp, telefone ou e-mail para orientação sobre cursos, grade curricular,
                disponibilidade de polos e condições de matrícula.
              </p>
              <p>
                Suas preferências de navegação (como cursos comparados, recomendações do orientador
                e parâmetros de campanha) podem ser registradas exclusivamente para personalizar seu
                atendimento educacional, em conformidade com a Lei Geral de Proteção de Dados (LGPD
                — Lei nº 13.709/2018).
              </p>
              <p>
                Você pode solicitar a atualização ou exclusão dos seus dados a qualquer momento nos
                canais oficiais de atendimento.
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-[#070d19] rounded-xl cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConsentLgpd(true);
                  setShowTermsModal(false);
                }}
                className="px-5 py-2.5 text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors cursor-pointer"
              >
                Concordo e fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
