import type { UtmParams } from '../types/course';

export const INTEGRATIONS_CONFIG = {
  brandName: 'Cruzeiro do Sul Virtual',
  partnerName: 'Eduit · Polo Oficial Cruzeiro do Sul Virtual',
  officialSiteUrl: 'https://www.eduit.com.br/',
  whatsappNumber: (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || '5511917479873',
  endpoints: {
    leads: '/api/leads',
    courses: '/api/courses',
    commercialConditions: '/api/commercial-conditions',
    compare: '/api/comparar',
  },
  analytics: {
    // GTM da Eduit; o snippet está no index.html. GA4, Google Ads e Meta são configurados dentro do GTM.
    gtmId: (import.meta.env.VITE_GTM_ID as string | undefined) || 'GTM-5ZBC2WZ',
    ga4Id: (import.meta.env.VITE_GA4_ID as string | undefined) || '',
    googleAdsId: (import.meta.env.VITE_GOOGLE_ADS_ID as string | undefined) || '',
    metaPixelId: (import.meta.env.VITE_META_PIXEL_ID as string | undefined) || '',
  },
};

export function buildWhatsAppUrl(message: string, utm?: UtmParams): string {
  const cleanNumber = INTEGRATIONS_CONFIG.whatsappNumber.replace(/\D/g, '');
  let fullMessage = message.trim();

  if (utm && (utm.utm_source || utm.utm_campaign)) {
    const campaignTag = [utm.utm_source, utm.utm_campaign].filter(Boolean).join(' / ');
    fullMessage += ` (Ref.: ${campaignTag})`;
  }

  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(fullMessage)}`;
}
