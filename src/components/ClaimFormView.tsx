import React, { useState } from 'react';
import { CheckCircle2, MessageCircle, AlertCircle, Send, RotateCcw } from 'lucide-react';
import { CampaignConfig, DrawOutcome, EUROPEAN_COUNTRIES } from '../lib/defaults.ts';
import { persistPrizeClaim } from '../lib/firestore-service.ts';

interface ClaimFormViewProps {
  campaign: CampaignConfig;
  participantId: string;
  resultId: string;
  participationNumber: string;
  defaultCountry: string;
  outcome: DrawOutcome;
  shareDeclared: boolean;
  onBackHome: () => void;
}

export function ClaimFormView({
  campaign,
  participantId,
  resultId,
  participationNumber,
  defaultCountry,
  outcome,
  shareDeclared,
  onBackHome,
}: ClaimFormViewProps) {
  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [country, setCountry] = useState(defaultCountry || 'France');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (fullName.trim().length < 2) {
      setErrorMsg('Veuillez saisir votre nom et prénom.');
      return;
    }
    if (whatsappNumber.trim().length < 6) {
      setErrorMsg('Veuillez saisir un numéro WhatsApp valide.');
      return;
    }
    if (city.trim().length < 2) {
      setErrorMsg('Veuillez saisir votre ville de résidence.');
      return;
    }
    if (email.trim().length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Le format de l’adresse e-mail est invalide.');
      return;
    }
    if (!consent) {
      setErrorMsg(
        'Vous devez accepter l’utilisation de vos données pour la gestion et la remise de votre lot.',
      );
      return;
    }

    setSubmitting(true);
    try {
      await persistPrizeClaim({
        referenceCode: outcome.referenceCode,
        participantId,
        resultId,
        campaignId: campaign.id,
        participationNumber,
        fullName,
        whatsappNumber,
        country,
        city,
        email,
        rewardTitle: outcome.rewardTitle,
        drawSignature: outcome.drawSignature,
        shareDeclared,
      });
      setSubmittedRef(outcome.referenceCode);
    } catch (err) {
      console.error('Failed to submit prize claim:', err);
      setErrorMsg('Erreur lors de l’envoi de votre demande. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    const cleanPhone = campaign.whatsappContactPhone.replace(/[^0-9]/g, '');
    const waText = `Bonjour EBS FRET MARITIME, je viens de soumettre ma demande de réclamation de lot.\nRéférence : ${submittedRef}\nNuméro de participation : ${participationNumber}\nNom : ${fullName}`;
    const waHref = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waText)}`;

    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-12 px-4 sm:px-6 flex items-center justify-center">
        <div className="max-w-xl w-full bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#061529]">
            Demande enregistrée !
          </h1>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed mt-3">
            Votre dossier de réclamation a bien été transmis. Votre demande est actuellement{' '}
            <strong className="text-[#061529]">en attente de vérification</strong> par l’équipe EBS
            FRET MARITIME.
          </p>

          <div className="mt-6 bg-[#061529] text-white rounded-xl p-5 space-y-2">
            <p className="text-xs text-slate-300">Numéro de référence de votre réclamation</p>
            <p className="font-mono-tabular text-2xl font-bold text-[#F5C542]">{submittedRef}</p>
            <p className="font-mono-tabular text-xs text-slate-400">
              Participation : {participationNumber}
            </p>
          </div>

          <div className="mt-7 space-y-3">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold text-sm sm:text-base shadow-md transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
              <span>Contacter EBS sur WhatsApp ({campaign.whatsappContactPhone})</span>
            </a>

            <button
              type="button"
              onClick={onBackHome}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium text-sm transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Retour à l’accueil
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 sm:py-14 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-sm">
        <div className="mb-8">
          <p className="text-xs font-semibold text-[#0F4C81]">
            Étape 5 · Réclamation de votre lot
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#061529] mt-1">
            Formulaire de réclamation
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Lot remporté : <strong className="text-[#061529]">{outcome.rewardTitle}</strong>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nom et prénom *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex. Jean-Paul Moukoko"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C81]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Numéro WhatsApp *
              </label>
              <input
                type="tel"
                required
                maxLength={32}
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="Ex. +33 6 12 34 56 78"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C81]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Numéro de participation
              </label>
              <input
                type="text"
                readOnly
                value={participationNumber}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-100 text-sm font-mono-tabular font-semibold text-[#061529]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pays de résidence *
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#0F4C81]"
              >
                {EUROPEAN_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Ville de résidence *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex. Paris, Lyon, Bruxelles..."
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Adresse e-mail (facultative)
            </label>
            <input
              type="email"
              maxLength={140}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="exemple@domaine.com"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C81]"
            />
          </div>

          <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                setErrorMsg('');
              }}
              className="mt-1 w-4 h-4 accent-[#0F4C81] shrink-0"
            />
            <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              J’accepte l’utilisation de mes données personnelles par EBS FRET MARITIME pour gérer
              ma participation, vérifier mon éligibilité et organiser la remise de mon lot.
            </span>
          </label>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#B91C1C] text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full bg-[#D4AF37] hover:bg-[#E5C158] text-[#061529] font-display font-extrabold text-base shadow-md transition-colors cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Envoi en cours...' : 'ENVOYER MA DEMANDE'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
