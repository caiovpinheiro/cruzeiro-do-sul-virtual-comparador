import { buildWhatsAppUrl } from '../config/integrations';
import type { UtmParams } from '../types/course';
import { trackEvent } from '../utils/tracking';

interface FloatingConversionBarProps {
  whatsappMessage: string;
  utm: UtmParams;
}

export function FloatingConversionBar({
  whatsappMessage,
  utm,
}: FloatingConversionBarProps) {
  const whatsappHref = buildWhatsAppUrl(whatsappMessage, utm);

  return (
    <a
      href={whatsappHref}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackEvent('whatsapp_click', { origin: 'floating_desktop' })}
      aria-label="Falar pelo WhatsApp com um consultor da Cruzeiro do Sul Virtual"
      title="Falar no WhatsApp"
      className="hidden md:inline-flex fixed bottom-6 right-6 z-40 w-14 h-14 items-center justify-center rounded-full bg-[#25D366] hover:bg-[#20ba59] text-white shadow-lg transition-transform duration-200 hover:-translate-y-0.5"
    >
      <svg
        viewBox="0 0 32 32"
        className="w-7 h-7 fill-current"
        aria-hidden="true"
      >
        <path d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 28.8l6.58-1.73a12.76 12.76 0 0 0 6.33 1.68h.01c7.06 0 12.79-5.73 12.79-12.8 0-3.42-1.33-6.64-3.75-9.05A12.71 12.71 0 0 0 16.01 3.2Zm0 23.38h-.01a10.6 10.6 0 0 1-5.4-1.48l-.39-.23-3.9 1.02 1.04-3.8-.25-.4a10.61 10.61 0 0 1-1.63-5.67c0-5.87 4.78-10.65 10.66-10.65 2.84 0 5.51 1.11 7.52 3.12a10.58 10.58 0 0 1 3.11 7.53c0 5.87-4.78 10.65-10.65 10.65Zm5.84-7.97c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.58-1.59-.95-.85-1.6-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.99-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.15 3.09 1.31 3.31.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.68.77.24 1.47.21 2.02.13.62-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37Z" />
      </svg>
    </a>
  );
}
