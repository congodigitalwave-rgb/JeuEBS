import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  FileText,
  Gift,
  MessageCircle,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { ASSETS, CampaignConfig, DrawOutcome } from '../lib/defaults.ts';
import { trackAppInteraction } from '../lib/firestore-service.ts';

interface ResultViewProps {
  outcome: DrawOutcome;
  participationNumber: string;
  participantName: string;
  autoClaimRef: string | null;
  campaign: CampaignConfig;
  onOpenRules: () => void;
  onBackHome: () => void;
}

export function ResultView({
  outcome,
  participationNumber,
  participantName,
  autoClaimRef,
  campaign,
  onOpenRules,
  onBackHome,
}: ResultViewProps) {
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (outcome.won) {
      try {
        confetti({
          particleCount: 70,
          spread: 70,
          origin: { y: 0.55 },
          colors: ['#D4AF37', '#F5C542', '#FFFFFF', '#0F4C81', '#DC2626'],
        });
      } catch {
        // Ignore confetti errors
      }
    }
  }, [outcome.won]);

  const cleanPhone = campaign.whatsappContactPhone.replace(/[^0-9]/g, '');
  const whatsappUrl = `https://wa.me/${cleanPhone}`;
  const winnerWaText = `Bonjour EBS FRET MARITIME, je viens de gagner au Grand Jeu-Concours !\nRéférence de réclamation : ${autoClaimRef || outcome.referenceCode}\nNuméro de participation : ${participationNumber}\nNom : ${participantName}`;
  const winnerWhatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(winnerWaText)}`;

  if (!outcome.won) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-12 px-4 sm:px-6 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="max-w-xl w-full bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center shadow-sm"
        >
          <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-[#061529]/5 border border-slate-200 flex items-center justify-center text-[#0F4C81]">
            <Gift className="w-8 h-8" />
          </div>

          <p className="font-mono-tabular text-xs font-semibold text-slate-500">
            Boîte N° {outcome.boxNumber} · Participation {participationNumber}
          </p>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#061529] mt-2">
            Résultat de votre tirage — Non gagnant
          </h1>

          <p className="text-slate-700 text-base leading-relaxed mt-4">
            Merci d'avoir participé au Grand Jeu-Concours EBS FRET MARITIME. Nous vous remercions
            pour votre confiance.
          </p>

          <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-600 text-left space-y-2">
            <p className="font-semibold text-[#061529]">Conditions du concours</p>
            <p>
              Votre participation ({participationNumber}) a bien été enregistrée. Besoin d’expédier
              un colis entre l’Europe et la République du Congo ? Contactez notre équipe
              directement sur WhatsApp.
            </p>
          </div>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                void trackAppInteraction({
                  eventType: 'whatsapp_contact_click',
                  page: 'result',
                  targetLabel: `Contact WhatsApp résultat (Non gagnant - Boîte ${outcome.boxNumber})`,
                });
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-sm transition-colors"
            >
              <PhoneCall className="w-4 h-4" />
              Contacter EBS ({campaign.whatsappContactPhone})
            </a>
            <button
              type="button"
              onClick={onOpenRules}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium text-sm transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Règlement
            </button>
          </div>

          <button
            type="button"
            onClick={onBackHome}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#061529] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retour à l’accueil
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-[#061529] to-[#0B2240] text-white py-12 px-4 sm:px-6 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="max-w-3xl w-full bg-[#0B2240] border-2 border-[#D4AF37] rounded-2xl p-6 sm:p-10 shadow-2xl"
      >
        <div className="text-center mb-8">
          <p className="font-mono-tabular text-xs sm:text-sm text-[#F5C542]">
            Boîte N° {outcome.boxNumber} · Participation {participationNumber}
          </p>
          <h1
            className="font-display font-extrabold text-white mt-2"
            style={{ fontSize: 'clamp(1.75rem, 3.8vw, 2.75rem)', textWrap: 'balance' }}
          >
            FÉLICITATIONS ! VOUS AVEZ GAGNÉ !
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center mb-8">
          <div className="rounded-xl overflow-hidden bg-[#07162E] border border-[#D4AF37]/30 aspect-square">
            {!imgFailed.openBox ? (
              <img
                src={ASSETS.boxOpen}
                alt="Grande boîte cadeau ouverte EBS Fret Maritime"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed((prev) => ({ ...prev, openBox: true }))}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#F5C542]">
                <Gift className="w-16 h-16" />
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden bg-[#061529] border border-white/10 aspect-[4/3]">
              {!imgFailed.carton ? (
                <img
                  src={ASSETS.carton}
                  alt="Carton EBS 60 x 40 x 40 cm"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed((prev) => ({ ...prev, carton: true }))}
                  className="w-full h-full object-cover"
                />
              ) : null}
            </div>
            <div className="bg-[#061529] border border-[#D4AF37]/40 rounded-xl p-4">
              <p className="text-xs font-semibold text-[#F5C542]">Lot remporté</p>
              <p className="font-display font-bold text-lg text-white mt-0.5">
                {outcome.rewardTitle}
              </p>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mt-2">
                {outcome.rewardDescription ||
                  'Vous avez remporté un carton EBS de 60 × 40 × 40 cm pour un envoi gratuit, selon les conditions du règlement du concours.'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-[#061529] border border-[#22C55E]/40 rounded-xl p-5 mb-7 space-y-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              <p className="font-semibold text-white">
                Réclamation enregistrée — En attente de vérification
              </p>
              <p className="mt-1">
                Votre demande a été enregistrée automatiquement avec vos coordonnées ({participantName}).
                Conservez votre numéro de référence :{' '}
                <strong className="font-mono-tabular text-[#F5C542]">
                  {autoClaimRef || outcome.referenceCode}
                </strong>
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/10">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
              Tirage certifié côté serveur
            </span>
            <span className="font-mono-tabular">Sig: {outcome.drawSignature.slice(0, 14)}…</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <a
            href={winnerWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              void trackAppInteraction({
                eventType: 'whatsapp_contact_click',
                page: 'result',
                targetLabel: `Contact WhatsApp Gagnant (${autoClaimRef || outcome.referenceCode})`,
              });
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-extrabold text-sm sm:text-base shadow-xl transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>CONTACTER EBS SUR WHATSAPP ({campaign.whatsappContactPhone})</span>
          </a>

          <button
            type="button"
            onClick={onBackHome}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full border border-white/20 text-white hover:bg-white/10 font-medium text-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Accueil
          </button>
        </div>
      </motion.div>
    </div>
  );
}
