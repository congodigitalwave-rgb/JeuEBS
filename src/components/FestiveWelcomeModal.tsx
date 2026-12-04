import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, PartyPopper, X } from 'lucide-react';
import { ASSETS } from '../lib/defaults.ts';

interface FestiveWelcomeModalProps {
  open: boolean;
  onContinue: () => void;
  prizeBanner: string;
}

export function FestiveWelcomeModal({
  open,
  onContinue,
  prizeBanner,
}: FestiveWelcomeModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onContinue();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onContinue]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="welcome-backdrop"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onContinue}
          className="fixed inset-0 z-40 bg-[#061529]/55 backdrop-blur-[2px]"
        />
      )}
      {open && (
        <motion.div
          key="welcome-dialog"
          role="dialog"
            aria-modal="true"
            aria-labelledby="festive-welcome-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={onContinue}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md bg-white text-[#061529] rounded-3xl shadow-2xl border border-[#D4AF37]/40 px-6 py-8 sm:px-8 sm:py-9 text-center"
            >
            <button
              type="button"
              onClick={onContinue}
              aria-label="Fermer la fenêtre de bienvenue"
              className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center text-slate-400 hover:text-[#061529] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Logo officiel EBS Fret Maritime sans déformation */}
            <div className="mb-4 flex justify-center">
              <div className="bg-white rounded-2xl px-3 py-1.5 border border-slate-100 shadow-sm">
                <img
                  src={ASSETS.logo}
                  alt="Logo officiel EBS Fret Maritime"
                  referrerPolicy="no-referrer"
                  className="h-20 sm:h-24 w-auto object-contain mx-auto"
                />
              </div>
            </div>

            {/* Emblème festif doré inspiré du médaillon de célébration */}
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.1, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto w-48 sm:w-52 mb-4"
            >
              <svg
                viewBox="0 0 240 175"
                className="w-full h-auto drop-shadow-sm"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="ebsGoldRing" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#F5C542" />
                    <stop offset="45%" stopColor="#D4AF37" />
                    <stop offset="100%" stopColor="#9A7209" />
                  </linearGradient>
                  <linearGradient id="ebsRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#B8860B" />
                    <stop offset="25%" stopColor="#F5C542" />
                    <stop offset="50%" stopColor="#FDE68A" />
                    <stop offset="75%" stopColor="#D4AF37" />
                    <stop offset="100%" stopColor="#9A7209" />
                  </linearGradient>
                </defs>

                {/* Double anneau doré */}
                <circle
                  cx="120"
                  cy="76"
                  r="64"
                  fill="none"
                  stroke="url(#ebsGoldRing)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="120"
                  cy="76"
                  r="57"
                  fill="none"
                  stroke="url(#ebsGoldRing)"
                  strokeWidth="1.5"
                  opacity="0.7"
                />

                {/* Chiffre 8 central */}
                <text
                  x="120"
                  y="95"
                  textAnchor="middle"
                  fontFamily="Outfit, sans-serif"
                  fontWeight="800"
                  fontSize="64"
                  fill="url(#ebsGoldRing)"
                >
                  8
                </text>

                {/* Ruban doré inférieur */}
                <path
                  d="M28 112 L18 134 L48 130 L42 118 Z"
                  fill="#9A7209"
                />
                <path
                  d="M212 112 L222 134 L192 130 L198 118 Z"
                  fill="#9A7209"
                />
                <path
                  d="M36 108 Q120 124 204 108 L196 138 Q120 152 44 138 Z"
                  fill="url(#ebsRibbon)"
                  stroke="#9A7209"
                  strokeWidth="1.2"
                />
                <text
                  x="120"
                  y="131"
                  textAnchor="middle"
                  fontFamily="Outfit, sans-serif"
                  fontWeight="800"
                  fontSize="14.5"
                  letterSpacing="1.2"
                  fill="#061529"
                >
                  BOÎTES MYSTÈRES
                </text>
              </svg>
            </motion.div>

            {/* Titre festif */}
            <div className="inline-flex items-center justify-center gap-2.5 mb-2">
              <h2
                id="festive-welcome-title"
                className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-[#061529]"
              >
                Grand Jeu-Concours !
              </h2>
              <PartyPopper className="w-6 h-6 text-[#D4AF37] shrink-0" aria-hidden="true" />
            </div>

            <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-sm mx-auto mb-6">
              Pour célébrer nos envois Europe – République du Congo, tentez de remporter{' '}
              <span className="font-bold text-[#0F4C81]">
                {prizeBanner.toLowerCase()}
              </span>
            </p>

            {/* Bouton Continuer */}
            <button
              type="button"
              onClick={onContinue}
              className="w-full py-3.5 px-6 rounded-xl bg-[#0F2D6B] hover:bg-[#061529] text-white font-display font-bold text-base shadow-lg transition-all flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <span>Continuer</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
