import React, { useState } from 'react';
import { ArrowRight, Check, Copy, Share2, ShieldAlert, MessageCircle } from 'lucide-react';
import { CampaignConfig } from '../lib/defaults.ts';
import { persistWhatsappShare } from '../lib/firestore-service.ts';

interface WhatsappShareViewProps {
  campaign: CampaignConfig;
  participantId: string;
  resultId: string;
  participationNumber: string;
  onCompleted: () => void;
}

export function WhatsappShareView({
  campaign,
  participantId,
  resultId,
  participationNumber,
  onCompleted,
}: WhatsappShareViewProps) {
  const [hasOpenedWhatsapp, setHasOpenedWhatsapp] = useState(false);
  const [declaredCount, setDeclaredCount] = useState<number>(
    campaign.whatsappShareTargetCount || 10,
  );
  const [proofNote, setProofNote] = useState('');
  const [confirmedDeclaration, setConfirmedDeclaration] = useState(false);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const officialUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareText = `Je viens de participer au Grand Jeu-Concours EBS FRET MARITIME — Les 8 Boîtes Mystères ! Tentez votre chance pour gagner 1 carton 60 × 40 × 40 cm gratuit pour un envoi vers la République du Congo : ${officialUrl}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!confirmedDeclaration) {
      setErrorMsg(
        'Veuillez confirmer avoir effectué le partage sur WhatsApp avant de passer au formulaire de réclamation.',
      );
      return;
    }

    setSubmitting(true);
    try {
      await persistWhatsappShare({
        participantId,
        resultId,
        participationNumber,
        declaredContactsCount: declaredCount,
        proofNote,
      });
      onCompleted();
    } catch (err) {
      console.error('Error saving WhatsApp share declaration:', err);
      setErrorMsg('Impossible d’enregistrer votre confirmation. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 sm:py-14 px-4 sm:px-6 flex items-center justify-center">
      <div className="max-w-2xl w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-sm">
        <div className="text-center mb-7">
          <p className="text-xs font-semibold text-[#0F4C81]">
            Étape 4 · Participation {participationNumber}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#061529] mt-1">
            UNE DERNIÈRE ÉTAPE !
          </h1>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed mt-3">
            Partagez le Grand Jeu-Concours EBS FRET MARITIME avec votre entourage et faites
            découvrir nos services.
          </p>
        </div>

        {/* Honest regulatory note about WhatsApp share verification */}
        <div className="bg-[#061529]/5 border border-slate-200 rounded-xl p-4 mb-6 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            <p className="font-semibold text-[#061529]">Condition du règlement</p>
            <p className="mt-1">
              Conformément au règlement configuré, il est demandé de partager le concours auprès de{' '}
              <strong className="font-mono-tabular">
                {campaign.whatsappShareTargetCount} personnes congolaises
              </strong>{' '}
              sur WhatsApp. La réception sur WhatsApp n’étant pas vérifiable automatiquement, votre
              déclaration fera l’objet d’une vérification administrative par notre équipe (une
              capture d’écran pourra vous être demandée lors du contact WhatsApp EBS).
            </p>
          </div>
        </div>

        {/* Share Message Preview */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6">
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="text-xs font-semibold text-slate-500">Message prêt à partager</span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C81] hover:underline cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copié' : 'Copier le message'}
            </button>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed break-words">
            {shareText}
          </p>
        </div>

        {/* Green WhatsApp Share CTA */}
        <div className="flex flex-col sm:flex-row gap-3 mb-8">
          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setHasOpenedWhatsapp(true)}
            className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold text-base shadow-md transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span>PARTAGER SUR WHATSAPP</span>
          </a>
        </div>

        <form onSubmit={handleContinue} className="space-y-5 pt-6 border-t border-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nombre de contacts partagés
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={declaredCount}
                onChange={(e) => setDeclaredCount(Number(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-tabular focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Précision / preuve (facultatif)
              </label>
              <input
                type="text"
                maxLength={350}
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                placeholder="Ex. Partagé à 10 contacts / groupe famille"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={confirmedDeclaration}
              onChange={(e) => {
                setConfirmedDeclaration(e.target.checked);
                setErrorMsg('');
              }}
              className="mt-1 w-4 h-4 accent-[#16A34A] shrink-0"
            />
            <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              Je déclare avoir partagé le jeu-concours EBS FRET MARITIME sur WhatsApp conformément
              au règlement{hasOpenedWhatsapp ? ' (partage lancé)' : ''}.
            </span>
          </label>

          {errorMsg && (
            <p className="text-sm text-[#DC2626] font-medium">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-[#061529] hover:bg-[#0B2240] text-white font-display font-bold text-base transition-colors cursor-pointer disabled:opacity-60"
          >
            <Share2 className="w-4 h-4 text-[#F5C542]" />
            <span>{submitting ? 'Enregistrement...' : 'Continuer vers ma réclamation'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
