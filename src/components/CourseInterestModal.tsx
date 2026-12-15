import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { buildWhatsAppUrl, INTEGRATIONS_CONFIG } from '../config/integrations';
import type { Course, LeadContext } from '../types/course';
import { trackEvent } from '../utils/tracking';

interface CourseInterestModalProps {
  course: Course | null;
  courseInterestLabel?: string;
  leadContext: LeadContext;
  source?: string;
  /**
   * "valores": consultar mensalidade e bolsas (padrão). "ajuda": quer ajuda para escolher o curso.
   * "comparar": libera a comparação completa; ao enviar, chama onLeadCaptured e fecha (sem WhatsApp).
   */
  intent?: 'valores' | 'ajuda' | 'comparar';
  onLeadCaptured?: (lead: CapturedLead) => void;
  onClose: () => void;
}

export interface CapturedLead {
  name: string;
  whatsapp: string;
}

const INTENT_COPY = {
  valores: {
    title: 'Consultar Valores & Bolsas',
    subtitle: 'Preencha seus dados para desbloquear a mensalidade do curso e falar com um consultor.',
    submit: 'Ver Valor da Mensalidade',
    submitting: 'Consultando valores...',
    whatsapp: (label: string) =>
      `Olá! Tenho interesse em ${label} na Cruzeiro do Sul Virtual e gostaria de consultar valores, bolsas e condições de matrícula.`,
  },
  comparar: {
    title: 'Veja a comparação completa',
    subtitle: '',
    submit: 'Liberar comparação completa',
    submitting: 'Liberando...',
    whatsapp: (label: string) =>
      `Olá! Comparei ${label} no comparador da Cruzeiro do Sul Virtual e quero seguir com a inscrição.`,
  },
  ajuda: {
    title: 'Ajuda para escolher seu curso',
    subtitle: 'Preencha seus dados e um consultor vai te ajudar a escolher a graduação ideal para você.',
    submit: 'Quero falar com um consultor',
    submitting: 'Enviando...',
    whatsapp: (label: string) =>
      `Olá! Quero ajuda para escolher meu curso na Cruzeiro do Sul Virtual. Estou considerando: ${label}.`,
  },
} as const;

interface UnlockedConditions {
  monthlyFeeDisplay: string;
  commercialConditions: string;
  scholarshipsAndDiscounts: string;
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

export function CourseInterestModal({
  course,
  courseInterestLabel,
  leadContext,
  source = 'comparator_interest_popup',
  intent = 'valores',
  onLeadCaptured,
  onClose,
}: CourseInterestModalProps) {
  const copy = INTENT_COPY[intent];
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [consentLgpd, setConsentLgpd] = useState(false);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);

  const [hasTrackedStart, setHasTrackedStart] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedData, setSubmittedData] = useState<{
    leadId: string;
    studentName: string;
    conditions: UnlockedConditions;
  } | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!course) return;
    setSubmitError(null);
    setSubmittedData(null);
    setShowPrivacyPolicy(false);
    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [course]);

  useEffect(() => {
    if (!course) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [course, onClose]);

  if (!course) return null;

  const displayCourseLabel = courseInterestLabel || course.name;

  const handleFieldFocus = () => {
    if (!hasTrackedStart) {
      setHasTrackedStart(true);
      trackEvent('lead_form_start', {
        has_course_prefill: true,
        origin: source,
        course_slug: course.slug,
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
    if (trimmedEmail.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSubmitError('Por favor, informe um e-mail válido ou deixe o campo em branco.');
      return;
    }
    if (!consentLgpd) {
      setSubmitError('Para continuar, confirme que leu e aceita a política de privacidade.');
      return;
    }

    setSubmitting(true);
    try {
      const [leadResponse, conditionsResponse] = await Promise.all([
        fetch(INTEGRATIONS_CONFIG.endpoints.leads, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: trimmedName,
            whatsapp: digitsPhone,
            email: trimmedEmail,
            courseInterest: displayCourseLabel,
            consentLgpd,
            context: {
              comparedCourses: leadContext.comparedCourses,
              recommendedCourses: leadContext.recommendedCourses,
              preferredModality: leadContext.preferredModality,
              comparisonPriority: leadContext.comparisonPriority,
              campaignOrigin: leadContext.campaignOrigin || 'landing_page_indecisos',
              utm: leadContext.utm,
              triggerSource: source,
              courseSlug: course.slug,
              eventId: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
              pageUrl: window.location.href,
              pageTitle: document.title,
            },
          }),
        }),
        fetch(
          `${INTEGRATIONS_CONFIG.endpoints.commercialConditions}?slug=${encodeURIComponent(course.slug)}`,
        )
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      const leadData = (await leadResponse.json()) as {
        success?: boolean;
        leadId?: string;
        error?: string;
      };

      if (!leadResponse.ok || !leadData.success) {
        throw new Error(leadData.error || 'Não foi possível concluir sua solicitação agora.');
      }

      const apiData =
        conditionsResponse &&
        typeof conditionsResponse === 'object' &&
        conditionsResponse.available &&
        conditionsResponse.data
          ? (conditionsResponse.data as Partial<UnlockedConditions>)
          : null;

      const resolvedConditions: UnlockedConditions = {
        monthlyFeeDisplay:
          apiData?.monthlyFeeDisplay || course.commercialInfo.monthlyFeeDisplay,
        commercialConditions:
          apiData?.commercialConditions || course.commercialInfo.commercialConditions,
        scholarshipsAndDiscounts:
          apiData?.scholarshipsAndDiscounts || course.commercialInfo.scholarshipsAndDiscounts,
      };

      if (intent === 'comparar') {
        // Libera a comparação na mesma tela; o WhatsApp fica para o botão do fim da página.
        trackEvent('generate_lead', {
          course_interest: displayCourseLabel,
          course_slug: course.slug,
          origin: source,
          has_comparison: true,
          has_quiz: leadContext.recommendedCourses.length > 0,
          preferred_modality: leadContext.preferredModality || 'unspecified',
        });
        onLeadCaptured?.({ name: trimmedName, whatsapp: digitsPhone });
        onClose();
        return;
      }

      setSubmittedData({
        leadId: leadData.leadId || 'registrado',
        studentName: trimmedName,
        conditions: resolvedConditions,
      });

      trackEvent('generate_lead', {
        course_interest: displayCourseLabel,
        course_slug: course.slug,
        origin: source,
        has_comparison: leadContext.comparedCourses.length > 0,
        has_quiz: leadContext.recommendedCourses.length > 0,
        preferred_modality: leadContext.preferredModality || 'unspecified',
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Erro de conexão ao registrar seus dados. Tente novamente ou fale via WhatsApp.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappMessage = copy.whatsapp(displayCourseLabel);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-interest-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040811]/80 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[490px] bg-[#070d19] border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl text-white my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar janela"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#0b1329] hover:bg-[#15203b] border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Modal Header */}
        <div className="flex items-start gap-3.5 pr-10">
          <div className="w-11 h-11 rounded-xl bg-[#fac800] text-[#070d19] flex items-center justify-center shrink-0 mt-0.5">
            <MessageSquare className="w-5 h-5 fill-current" aria-hidden="true" />
          </div>
          <div>
            <h3
              id="course-interest-modal-title"
              className="font-display font-bold text-xl sm:text-[22px] text-white leading-tight"
            >
              {copy.title}
            </h3>
            {copy.subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">{copy.subtitle}</p>
            )}
          </div>
        </div>

        {submittedData ? (
          <div className="mt-6 space-y-5" role="status">
            <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-4 flex items-start gap-3">
              <CheckCircle2
                className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="font-display font-bold text-base text-white">
                  Solicitação confirmada, {submittedData.studentName.split(' ')[0]}!
                </p>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  {intent === 'ajuda'
                    ? 'Um consultor da Eduit · Cruzeiro do Sul Virtual entrará em contato pelo WhatsApp informado para te ajudar a escolher seu curso.'
                    : `Um consultor da Eduit · Cruzeiro do Sul Virtual entrará em contato pelo WhatsApp informado com os valores atualizados para ${displayCourseLabel}.`}
                </p>
              </div>
            </div>

            <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-4 space-y-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Curso selecionado
                </p>
                <p className="text-base font-bold text-[#fac800] mt-0.5">{displayCourseLabel}</p>
              </div>

              <div className="pt-3 border-t border-slate-800 space-y-2 text-xs sm:text-sm text-slate-300">
                <p>
                  <span className="font-semibold text-white">Mensalidade: </span>
                  {submittedData.conditions.monthlyFeeDisplay}
                </p>
                <p>
                  <span className="font-semibold text-white">Condições: </span>
                  {submittedData.conditions.commercialConditions}
                </p>
                <p>
                  <span className="font-semibold text-white">Bolsas e descontos: </span>
                  {submittedData.conditions.scholarshipsAndDiscounts}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <a
                href={buildWhatsAppUrl(whatsappMessage, leadContext.utm)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent('whatsapp_click', {
                    origin: 'course_interest_popup_unlocked',
                    course_slug: course.slug,
                  })
                }
                className="w-full h-12 rounded-xl bg-[#25d366] hover:bg-[#20ba59] text-[#070d19] font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                Falar com consultor
              </a>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 text-xs sm:text-sm font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                Voltar para a comparação
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {/* Course Selected Box */}
            <div>
              <p className="block text-xs sm:text-sm font-semibold text-white mb-1.5">
                Curso de Interesse
              </p>
              <div className="w-full px-4 py-3.5 rounded-xl bg-[#0b1329] border border-slate-700/80 flex items-center justify-between gap-3">
                <span className="font-bold text-sm sm:text-base text-[#fac800] truncate">
                  {displayCourseLabel}
                </span>
                <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase shrink-0">
                  SELECIONADO
                </span>
              </div>
            </div>

            {/* Name */}
            <div>
              <label
                htmlFor="popup-lead-name"
                className="block text-xs sm:text-sm font-semibold text-white mb-1.5"
              >
                Seu Nome Completo
              </label>
              <input
                ref={nameInputRef}
                id="popup-lead-name"
                type="text"
                required
                value={name}
                onFocus={handleFieldFocus}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Maria Silva"
                className="w-full h-12 px-4 rounded-xl bg-[#0b1329] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#fac800] focus:ring-2 focus:ring-[#fac800]/20 transition-colors"
              />
            </div>

            {/* WhatsApp */}
            <div>
              <label
                htmlFor="popup-lead-whatsapp"
                className="block text-xs sm:text-sm font-semibold text-white mb-1.5"
              >
                WhatsApp com DDD
              </label>
              <input
                id="popup-lead-whatsapp"
                type="tel"
                required
                value={whatsapp}
                onFocus={handleFieldFocus}
                onChange={(e) => setWhatsapp(formatWhatsAppInput(e.target.value))}
                placeholder="(11) 99999-9999"
                className="w-full h-12 px-4 rounded-xl bg-[#0b1329] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#fac800] focus:ring-2 focus:ring-[#fac800]/20 transition-colors tabular-nums"
              />
            </div>

            {/* Optional Email */}
            <div>
              <label
                htmlFor="popup-lead-email"
                className="block text-xs sm:text-sm font-semibold text-white mb-1.5"
              >
                E-mail (opcional)
              </label>
              <input
                id="popup-lead-email"
                type="email"
                value={email}
                onFocus={handleFieldFocus}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Ex: maria@email.com"
                className="w-full h-12 px-4 rounded-xl bg-[#0b1329] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#fac800] focus:ring-2 focus:ring-[#fac800]/20 transition-colors"
              />
            </div>

            {/* Privacy Policy Checkbox */}
            <div className="pt-1 space-y-2">
              <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentLgpd}
                  onChange={(e) => setConsentLgpd(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-600 bg-white accent-[#155dfc] shrink-0 cursor-pointer"
                />
                <span>
                  Li e aceito a{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowPrivacyPolicy((prev) => !prev);
                    }}
                    className="underline text-slate-200 hover:text-[#fac800] cursor-pointer"
                  >
                    política de privacidade
                  </button>
                  .
                </span>
              </label>

              {showPrivacyPolicy && (
                <div className="bg-[#0b1329] border border-slate-800 rounded-xl p-3 text-xs text-slate-300 leading-relaxed">
                  Seus dados são utilizados exclusivamente pela rede Eduit · Cruzeiro do Sul Virtual
                  para informar mensalidades, bolsas disponíveis e orientar sua escolha acadêmica,
                  em conformidade com a LGPD (Lei nº 13.709/2018).
                </div>
              )}
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex items-center gap-2.5 text-xs sm:text-sm text-red-200 bg-red-950/60 border border-red-500/40 rounded-xl px-4 py-3"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 sm:h-[52px] rounded-xl bg-[#fac800] hover:bg-[#edb200] disabled:opacity-70 text-[#070d19] font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors shadow-[0_8px_24px_-6px_rgba(250,200,0,0.4)] cursor-pointer"
            >
              <span>{submitting ? copy.submitting : copy.submit}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            {intent !== 'comparar' && (
              <a
                href={buildWhatsAppUrl(whatsappMessage, leadContext.utm)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent('whatsapp_click', {
                    origin: 'course_interest_popup_direct_consultant',
                    course_slug: course.slug,
                  })
                }
                className="w-full h-11 rounded-xl bg-[#0b1329] hover:bg-[#15203b] border border-slate-700/80 text-slate-100 hover:text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#25d366]" aria-hidden="true" />
                Falar com consultor
              </a>
            )}

            <div className="pt-1 flex items-center justify-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-[#fac800] shrink-0" aria-hidden="true" />
              <span>Seus dados estão 100% seguros e protegidos pela LGPD.</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
