import React, { useState } from 'react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Gift, Sparkles, AlertCircle, Lock } from 'lucide-react';
import { ASSETS, DrawOutcome, MysteryBoxConfig, QuestionnaireData } from '../lib/defaults.ts';
import {
  persistGameSessionAndResult,
  persistPrizeClaim,
  persistWhatsappShare,
  trackAppInteraction,
} from '../lib/firestore-service.ts';

interface MysteryBoxesViewProps {
  boxes: MysteryBoxConfig[];
  session: {
    sessionId: string;
    sessionToken: string;
    participantId: string;
    participationNumber: string;
    answers: QuestionnaireData;
  } | null;
  campaignId: string;
  onRequireQuestionnaire: () => void;
  onDrawCompleted: (
    outcome: DrawOutcome,
    resultId: string,
    autoClaimRef: string | null,
  ) => void;
}

export function MysteryBoxesView({
  boxes,
  session,
  campaignId,
  onRequireQuestionnaire,
  onDrawCompleted,
}: MysteryBoxesViewProps) {
  const [selectedBox, setSelectedBox] = useState<number | null>(null);
  const [stage, setStage] = useState<'idle' | 'zooming' | 'opening' | 'done'>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  if (!session) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#061529] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0B2240] border border-white/10 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#F5C542] mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-bold">Informations requises</h2>
          <p className="text-sm text-slate-300 leading-relaxed mt-2 mb-6">
            Veuillez d’abord remplir toutes les informations requises dans le formulaire de
            participation pour débloquer les 8 Boîtes Mystères et découvrir votre résultat.
          </p>
          <button
            type="button"
            onClick={onRequireQuestionnaire}
            className="w-full py-3.5 px-6 rounded-full bg-[#D4AF37] hover:bg-[#E5C158] text-[#061529] font-display font-bold text-sm transition-colors cursor-pointer"
          >
            Remplir les informations
          </button>
        </div>
      </div>
    );
  }

  const handleSelectBox = async (box: MysteryBoxConfig) => {
    if (stage !== 'idle' || !box.isActive) return;

    setErrorMsg('');
    setSelectedBox(box.boxNumber);
    setStage('zooming');

    try {
      const [drawResp] = await Promise.all([
        fetch('/api/game/draw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: session.sessionId,
            sessionToken: session.sessionToken,
            participantId: session.participantId,
            boxNumber: box.boxNumber,
          }),
        }),
        new Promise((resolve) => setTimeout(resolve, 650)),
      ]);

      const outcomeData = await drawResp.json();
      if (!drawResp.ok) {
        setStage('idle');
        setSelectedBox(null);
        setErrorMsg(outcomeData.error || 'Le tirage n’a pas pu aboutir.');
        return;
      }

      const outcome = outcomeData as DrawOutcome;
      setStage('opening');

      const resultId = await persistGameSessionAndResult({
        sessionId: session.sessionId,
        participantId: session.participantId,
        campaignId,
        participationNumber: session.participationNumber,
        europeanCountry: session.answers.q3EuropeanCountry,
        outcome,
      });

      void trackAppInteraction({
        eventType: 'box_drawn',
        page: 'boxes',
        whatsappNumber: session.answers.whatsappNumber,
        countryOverride: session.answers.q3EuropeanCountry,
        targetLabel: `Boîte N° ${outcome.boxNumber} — ${outcome.won ? 'Gagnant' : 'Non gagnant'}`,
      });

      if (session.answers.shareDeclared) {
        await persistWhatsappShare({
          participantId: session.participantId,
          resultId,
          participationNumber: session.participationNumber,
          declaredContactsCount: session.answers.declaredContactsCount,
          proofNote: session.answers.shareProofNote,
        });
      }

      let autoClaimRef: string | null = null;
      if (outcome.won) {
        await persistPrizeClaim({
          referenceCode: outcome.referenceCode,
          participantId: session.participantId,
          resultId,
          campaignId,
          participationNumber: session.participationNumber,
          fullName: session.answers.fullName,
          whatsappNumber: session.answers.whatsappNumber,
          country: session.answers.q3EuropeanCountry,
          city: session.answers.city,
          email: session.answers.email,
          rewardTitle: outcome.rewardTitle,
          drawSignature: outcome.drawSignature,
          shareDeclared: session.answers.shareDeclared,
        });
        autoClaimRef = outcome.referenceCode;
      }

      await new Promise((resolve) => setTimeout(resolve, 900));

      if (outcome.won) {
        try {
          confetti({
            particleCount: 95,
            spread: 75,
            origin: { y: 0.6 },
            colors: ['#D4AF37', '#F5C542', '#FFFFFF', '#0F4C81', '#DC2626'],
          });
        } catch {
          // Ignore confetti errors
        }
      }

      setStage('done');
      await new Promise((resolve) => setTimeout(resolve, 450));
      onDrawCompleted(outcome, resultId, autoClaimRef);
    } catch (err) {
      console.error('Error during box draw:', err);
      setStage('idle');
      setSelectedBox(null);
      setErrorMsg('Erreur de connexion lors de l’ouverture de la boîte. Veuillez réessayer.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-b from-[#061529] via-[#091D3A] to-[#061529] text-white py-10 sm:py-14 px-4 sm:px-6 relative overflow-hidden">
      <div className="max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="font-mono-tabular text-xs sm:text-sm text-[#F5C542] mb-2">
            {session.answers.fullName} · {session.participationNumber} ·{' '}
            {session.answers.q3EuropeanCountry}
          </p>
          <h1
            className="font-display font-extrabold text-white tracking-tight"
            style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', textWrap: 'balance' }}
          >
            À VOUS DE JOUER !
          </h1>
          <p className="text-slate-300 text-base sm:text-lg mt-2">
            Choisissez une seule boîte parmi les huit pour découvrir si vous avez gagné.
          </p>
        </div>

        {errorMsg && (
          <div className="max-w-xl mx-auto mb-8 p-4 rounded-xl bg-[#DC2626]/20 border border-[#DC2626]/40 text-[#FCA5A5] text-sm flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {boxes.slice(0, 8).map((box) => {
            const isSelected = selectedBox === box.boxNumber;
            const isOtherDimmed = selectedBox !== null && !isSelected;

            return (
              <motion.button
                key={box.id}
                type="button"
                disabled={stage !== 'idle' || !box.isActive}
                onClick={() => handleSelectBox(box)}
                animate={{
                  scale: isSelected
                    ? stage === 'zooming'
                      ? 1.07
                      : stage === 'opening' || stage === 'done'
                      ? 1.1
                      : 1.03
                    : isOtherDimmed
                    ? 0.94
                    : 1,
                  opacity: isOtherDimmed ? 0.35 : 1,
                }}
                whileHover={
                  stage === 'idle' && box.isActive ? { y: -6, scale: 1.02 } : undefined
                }
                whileTap={stage === 'idle' && box.isActive ? { scale: 0.98 } : undefined}
                transition={{ duration: 0.25 }}
                className={`group relative rounded-2xl p-4 sm:p-5 text-left transition-colors border-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542] ${
                  isSelected
                    ? 'bg-[#0F2C52] border-[#F5C542] shadow-2xl shadow-[#D4AF37]/30 z-20'
                    : box.isActive
                    ? 'bg-[#0B2240] border-[#D4AF37]/35 hover:border-[#F5C542] hover:shadow-xl hover:shadow-[#D4AF37]/20'
                    : 'bg-[#0B2240]/50 border-white/10 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#D4AF37] text-[#061529] font-mono-tabular font-extrabold text-base shadow-sm">
                    {box.boxNumber}
                  </span>
                  {isSelected && stage !== 'idle' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5C542]">
                      <Sparkles className="w-3.5 h-3.5" />
                      Ouverture...
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400 group-hover:text-[#F5C542] transition-colors">
                      {box.isActive ? 'Ouvrir' : 'Indisponible'}
                    </span>
                  )}
                </div>

                <div className="aspect-square rounded-xl overflow-hidden bg-[#07162E] relative mb-3">
                  {!imgFailed ? (
                    <img
                      src={
                        isSelected && (stage === 'opening' || stage === 'done')
                          ? ASSETS.boxOpen
                          : ASSETS.boxClosed
                      }
                      alt={`Boîte Mystère ${box.boxNumber}`}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#F5C542]">
                      <Gift className="w-12 h-12 mb-2" />
                      <span className="font-mono-tabular font-bold text-xl">
                        {box.boxNumber}
                      </span>
                    </div>
                  )}

                  {isSelected && (stage === 'opening' || stage === 'done') && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="absolute inset-0 bg-gradient-to-t from-[#F5C542]/25 via-transparent to-transparent pointer-events-none"
                    />
                  )}
                </div>

                <p className="font-display font-bold text-white text-sm sm:text-base truncate">
                  {box.label}
                </p>
                <p className="text-xs text-slate-300 mt-0.5 truncate">
                  {box.subtitle || 'Boîte mystère EBS'}
                </p>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
