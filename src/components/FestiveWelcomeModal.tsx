import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Gift, PartyPopper, Sparkles, X } from 'lucide-react';
import { ASSETS } from '../lib/defaults.ts';

interface FestiveWelcomeModalProps {
  open: boolean;
  onExplodeGift: () => void;
  onContinue: () => void;
  prizeBanner: string;
}

export function FestiveWelcomeModal({
  open,
  onExplodeGift,
  onContinue,
  prizeBanner,
}: FestiveWelcomeModalProps) {
  const [phase, setPhase] = useState<'ready' | 'opening'>('ready');

  useEffect(() => {
    if (open) {
      setPhase('ready');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExplodeGift();
        onContinue();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onContinue, onExplodeGift]);

  const handleOpenGift = () => {
    if (phase === 'opening') return;
    setPhase('opening');
    onExplodeGift();
    window.setTimeout(() => {
      onContinue();
    }, 780);
  };

  const handleQuickClose = () => {
    onExplodeGift();
    onContinue();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="welcome-backdrop"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          onClick={handleOpenGift}
          className="fixed inset-0 z-40 bg-gradient-to-b from-[#040E1F]/80 via-[#061529]/70 to-[#061529]/85 backdrop-blur-[3px]"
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
          exit={{ opacity: 0, scale: 1.06 }}
          transition={{ duration: 0.32 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={handleOpenGift}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 24 }}
            animate={
              phase === 'opening'
                ? { opacity: 1, scale: 1.04, y: -4 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={{ opacity: 0, scale: 1.08, y: -12 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-white text-[#061529] rounded-3xl shadow-2xl border-2 border-[#D4AF37]/60 px-6 py-7 sm:px-8 sm:py-8 text-center overflow-hidden"
          >
            {/* Éclat doré intérieur lors de l'explosion du cadeau */}
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.3 }}
              animate={
                phase === 'opening'
                  ? { opacity: [0, 0.95, 0], scale: [0.3, 1.8, 2.2] }
                  : { opacity: 0, scale: 0.3 }
              }
              transition={{ duration: 0.72, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,#FDE68A_0%,#F5C542_30%,transparent_72%)]"
            />

            <button
              type="button"
              onClick={handleQuickClose}
              aria-label="Fermer et accéder à l'accueil"
              className="absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-full flex items-center justify-center text-slate-400 hover:text-[#061529] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Logo officiel EBS Fret Maritime */}
            <div className="relative z-10 mb-3 flex justify-center">
              <div className="bg-white rounded-2xl px-3 py-1.5 border border-slate-100 shadow-sm">
                <img
                  src={ASSETS.logo}
                  alt="Logo officiel EBS Fret Maritime"
                  referrerPolicy="no-referrer"
                  className="h-16 sm:h-20 w-auto object-contain mx-auto"
                />
              </div>
            </div>

            {/* Boîte Cadeau Interactive de Gala + Médaillon 8 Boîtes Mystères */}
            <button
              type="button"
              onClick={handleOpenGift}
              aria-label="Ouvrir le cadeau de bienvenue"
              className="relative z-10 mx-auto block w-52 sm:w-56 mb-3 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-2xl"
            >
              <svg
                viewBox="0 0 260 200"
                className="w-full h-auto overflow-visible drop-shadow-md"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="galaNavyBox" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#0F4C81" />
                    <stop offset="100%" stopColor="#061529" />
                  </linearGradient>
                  <linearGradient id="galaGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FDE68A" />
                    <stop offset="45%" stopColor="#F5C542" />
                    <stop offset="100%" stopColor="#B8860B" />
                  </linearGradient>
                </defs>

                {/* Halo lumineux derrière la boîte */}
                <motion.circle
                  cx="130"
                  cy="108"
                  r="70"
                  fill="#F5C542"
                  animate={
                    phase === 'opening'
                      ? { opacity: [0.2, 0.75, 0.3], scale: [1, 1.35, 1.5] }
                      : { opacity: [0.12, 0.25, 0.12], scale: [0.95, 1.05, 0.95] }
                  }
                  transition={
                    phase === 'opening'
                      ? { duration: 0.7, ease: 'easeOut' }
                      : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                  }
                />

                {/* Rayons festifs sortant de la boîte à l'ouverture */}
                <motion.g
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={
                    phase === 'opening'
                      ? { opacity: [0, 1, 0.4], scale: [0.4, 1.15, 1.25] }
                      : { opacity: 0, scale: 0.4 }
                  }
                  transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: '130px 108px' }}
                >
                  <polygon points="130,108 82,12 108,8" fill="#FDE68A" opacity="0.85" />
                  <polygon points="130,108 152,8 178,12" fill="#FDE68A" opacity="0.85" />
                  <polygon points="130,108 32,48 52,28" fill="#F5C542" opacity="0.7" />
                  <polygon points="130,108 208,28 228,48" fill="#F5C542" opacity="0.7" />
                </motion.g>

                {/* Médaillon 8 qui jaillit du cadeau à l'ouverture */}
                <motion.g
                  initial={{ y: 20, opacity: 0, scale: 0.5 }}
                  animate={
                    phase === 'opening'
                      ? { y: -26, opacity: 1, scale: 1.08 }
                      : { y: 12, opacity: 0, scale: 0.6 }
                  }
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: '130px 84px' }}
                >
                  <circle
                    cx="130"
                    cy="76"
                    r="34"
                    fill="#FFFFFF"
                    stroke="url(#galaGold)"
                    strokeWidth="4"
                  />
                  <text
                    x="130"
                    y="89"
                    textAnchor="middle"
                    fontFamily="Outfit, sans-serif"
                    fontWeight="800"
                    fontSize="36"
                    fill="#D4AF37"
                  >
                    8
                  </text>
                </motion.g>

                {/* Corps de la boîte cadeau */}
                <rect
                  x="62"
                  y="98"
                  width="136"
                  height="84"
                  rx="10"
                  fill="url(#galaNavyBox)"
                  stroke="url(#galaGold)"
                  strokeWidth="2.5"
                />
                {/* Ruban vertical doré sur le coffre */}
                <rect x="118" y="98" width="24" height="84" fill="url(#galaGold)" />
                {/* Ruban horizontal doré sur le coffre */}
                <rect x="62" y="132" width="136" height="16" fill="url(#galaGold)" opacity="0.92" />

                {/* Couvercle + nœud doré qui s'ouvrent */}
                <motion.g
                  animate={
                    phase === 'opening'
                      ? { y: -44, x: -10, rotate: -26, opacity: 0.95 }
                      : { y: [0, -3, 0], rotate: [0, -1.5, 1.5, 0] }
                  }
                  transition={
                    phase === 'opening'
                      ? { duration: 0.55, ease: [0.16, 1, 0.3, 1] }
                      : { duration: 2.1, repeat: Infinity, ease: 'easeInOut' }
                  }
                  style={{ transformOrigin: '62px 98px' }}
                >
                  <rect
                    x="54"
                    y="72"
                    width="152"
                    height="28"
                    rx="7"
                    fill="url(#galaNavyBox)"
                    stroke="url(#galaGold)"
                    strokeWidth="2.5"
                  />
                  <rect x="118" y="72" width="24" height="28" fill="url(#galaGold)" />

                  {/* Boucles du nœud papillon doré */}
                  <path
                    d="M130 72 C108 42, 82 50, 95 72 Z"
                    fill="url(#galaGold)"
                    stroke="#9A7209"
                    strokeWidth="1.2"
                  />
                  <path
                    d="M130 72 C152 42, 178 50, 165 72 Z"
                    fill="url(#galaGold)"
                    stroke="#9A7209"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx="130"
                    cy="70"
                    r="8"
                    fill="#FDE68A"
                    stroke="#9A7209"
                    strokeWidth="1.4"
                  />
                </motion.g>
              </svg>
            </button>

            {/* Titre festif */}
            <div className="relative z-10 inline-flex items-center justify-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-[#D4AF37] shrink-0" aria-hidden="true" />
              <h2
                id="festive-welcome-title"
                className="font-display font-extrabold text-2xl sm:text-[1.7rem] tracking-tight text-[#061529]"
              >
                Fêtes de fin d’année 2026 !
              </h2>
              <PartyPopper className="w-5 h-5 text-[#D4AF37] shrink-0" aria-hidden="true" />
            </div>

            <p className="relative z-10 text-sm sm:text-base text-slate-700 leading-relaxed max-w-sm mx-auto mb-5">
              Pour célébrer les fêtes de fin d’année 2026, ouvrez votre cadeau d’accueil et
              tentez de remporter{' '}
              <span className="font-bold text-[#0F4C81]">
                {prizeBanner.toLowerCase()}
              </span>
            </p>

            {/* Bouton d'ouverture du cadeau */}
            <button
              type="button"
              onClick={handleOpenGift}
              disabled={phase === 'opening'}
              className="relative z-10 w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#0F2D6B] via-[#0F4C81] to-[#0F2D6B] hover:brightness-110 text-white font-display font-bold text-base shadow-lg border border-[#F5C542]/70 transition-all flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <Gift className="w-5 h-5 text-[#F5C542]" aria-hidden="true" />
              <span>
                {phase === 'opening' ? 'Ouverture festive en cours…' : 'Ouvrir le cadeau'}
              </span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
