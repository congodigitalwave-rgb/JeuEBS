import React from 'react';
import { motion } from 'motion/react';
import { CampaignConfig, OFFICIAL_SHARE_URL } from '../lib/defaults.ts';
import { trackAppInteraction } from '../lib/firestore-service.ts';

interface FloatingWhatsappShareButtonProps {
  campaign: CampaignConfig;
  variant?: 'floating' | 'inline';
  page?: string;
}

export function FloatingWhatsappShareButton({
  campaign,
  variant = 'floating',
  page = 'home',
}: FloatingWhatsappShareButtonProps) {
  const shareText = `Je participe au Grand Jeu-Concours des fêtes de fin d’année 2026 ${campaign.title ? 'EBS FRET MARITIME' : ''} — Les 8 Boîtes Mystères ! Tentez de gagner ${campaign.featuredPrizeBanner.toLowerCase()} : ${OFFICIAL_SHARE_URL}`;

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const isFloating = variant === 'floating';

  return (
    <motion.a
      href={whatsappShareUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        void trackAppInteraction({
          eventType: 'whatsapp_share_click',
          page,
          targetLabel: 'Bouton Partager sur WhatsApp',
        });
      }}
      aria-label="Partager l'application sur WhatsApp à votre entourage pour avoir plus de chances de gagner"
      initial={isFloating ? { opacity: 0, y: 16 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: isFloating ? 0.2 : 0, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2, scale: 1.02 }}
      className={
        isFloating
          ? 'fixed bottom-[4.5rem] right-4 sm:bottom-[4.75rem] sm:right-6 z-30 flex items-center gap-3 max-w-[290px] sm:max-w-xs px-4 py-2.5 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white border border-[#F5C542]/70 shadow-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542]'
          : 'inline-flex items-center gap-3 w-full sm:w-auto max-w-sm px-5 py-3 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white border border-[#F5C542]/70 shadow-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542]'
      }
    >
      <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5 fill-current"
          aria-hidden="true"
        >
          <path d="M12.03 2C6.51 2 2.04 6.47 2.04 11.99c0 1.76.46 3.48 1.33 4.99L2 22l5.15-1.35a9.95 9.95 0 0 0 4.88 1.25h.01c5.51 0 9.98-4.47 9.98-9.99C22.02 6.47 17.55 2 12.03 2Zm5.81 14.18c-.25.7-1.44 1.34-2 1.42-.52.08-1.18.11-1.91-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.37-5.16-4.57-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.05-2.52.27-.3.6-.38.8-.38.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.31.31-.13.61.18.3.79 1.3 1.7 2.11 1.17 1.04 2.15 1.36 2.45 1.51.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.58.35.08.13.08.73-.17 1.43Z" />
        </svg>
      </span>
      <span className="min-w-0 text-left leading-tight">
        <span className="block font-display font-bold text-xs sm:text-sm text-white">
          Partager sur WhatsApp
        </span>
        <span className="block text-[11px] text-emerald-50/95 mt-0.5">
          Partagez à votre entourage pour avoir plus de chances de gagner
        </span>
      </span>
    </motion.a>
  );
}
