import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Search,
  ShieldCheck,
  AlertCircle,
  MessageCircle,
  Copy,
  Check,
  ShieldAlert,
} from 'lucide-react';
import {
  CampaignConfig,
  EUROPEAN_COUNTRIES,
  OFFICIAL_SHARE_URL,
  QuestionnaireData,
} from '../lib/defaults.ts';
import {
  generateClientId,
  getClientFingerprint,
  persistParticipantAndAnswers,
  setTrackerParticipantContext,
  trackAppInteraction,
} from '../lib/firestore-service.ts';

interface QuestionnaireViewProps {
  campaign: CampaignConfig;
  onBackHome: () => void;
  onSessionReady: (session: {
    sessionId: string;
    sessionToken: string;
    participantId: string;
    participationNumber: string;
    answers: QuestionnaireData;
  }) => void;
}

export function QuestionnaireView({
  campaign,
  onBackHome,
  onSessionReady,
}: QuestionnaireViewProps) {
  const requireShare = Boolean(campaign.requireWhatsappShare);
  const totalSteps = requireShare ? 7 : 6;
  const shareStepIndex = requireShare ? 6 : -1;
  const confirmStepIndex = requireShare ? 7 : 6;

  const [step, setStep] = useState<number>(1);
  const [q1, setQ1] = useState<'Oui' | 'Non' | ''>('');
  const [q2, setQ2] = useState<'Oui' | 'Non' | ''>('');
  const [q3, setQ3] = useState<string>('');
  const [countrySearch, setCountrySearch] = useState<string>('');
  const [q4, setQ4] = useState<'Oui' | 'Non' | ''>('');

  // Required contact details filled BEFORE knowing win/loss
  const [fullName, setFullName] = useState<string>('');
  const [whatsappNumber, setWhatsappNumber] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [email, setEmail] = useState<string>('');

  // WhatsApp share declaration
  const [hasOpenedWhatsapp, setHasOpenedWhatsapp] = useState<boolean>(false);
  const [declaredContactsCount, setDeclaredContactsCount] = useState<number>(
    campaign.whatsappShareTargetCount || 10,
  );
  const [shareProofNote, setShareProofNote] = useState<string>('');
  const [shareConfirmed, setShareConfirmed] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const [consent, setConsent] = useState<boolean>(false);
  const [honeypot, setHoneypot] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [confirmedSession, setConfirmedSession] = useState<{
    sessionId: string;
    sessionToken: string;
    participantId: string;
    participationNumber: string;
    answers: QuestionnaireData;
  } | null>(null);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return EUROPEAN_COUNTRIES;
    return EUROPEAN_COUNTRIES.filter((c) => c.toLowerCase().includes(q));
  }, [countrySearch]);

  const shareText = `Je viens de participer au Grand Jeu-Concours des fêtes de fin d’année 2026 EBS FRET MARITIME — Les 8 Boîtes Mystères ! Tentez votre chance pour gagner 1 carton 60 × 40 × 40 cm gratuit pour un envoi vers la République du Congo : ${OFFICIAL_SHARE_URL}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const validateCurrentStep = (): string | null => {
    if (step === 1 && q1 === '') return 'Veuillez sélectionner une réponse.';
    if (step === 2 && q2 === '') return 'Veuillez sélectionner une réponse.';
    if (step === 3 && q3.trim().length < 2) return 'Veuillez choisir votre pays européen de résidence.';
    if (step === 4 && q4 === '') return 'Veuillez sélectionner une réponse.';
    if (step === 5) {
      if (fullName.trim().length < 2) return 'Veuillez saisir votre nom et prénom.';
      if (whatsappNumber.trim().length < 6) return 'Veuillez saisir un numéro WhatsApp valide.';
      if (city.trim().length < 2) return 'Veuillez saisir votre ville de résidence.';
      if (email.trim().length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return 'Le format de l’adresse e-mail est invalide.';
      }
    }
    if (step === shareStepIndex) {
      if (!shareConfirmed) {
        return 'Veuillez confirmer avoir effectué le partage sur WhatsApp pour continuer.';
      }
    }
    if (step === confirmStepIndex && !consent) {
      return 'Votre consentement explicite est obligatoire pour enregistrer votre participation.';
    }
    return null;
  };

  const handleNext = () => {
    setErrorMsg('');
    const err = validateCurrentStep();
    if (err) {
      setErrorMsg(err);
      return;
    }
    if (step < totalSteps) {
      setStep((s) => s + 1);
    }
  };

  const handlePrev = () => {
    setErrorMsg('');
    if (step > 1) {
      setStep((s) => s - 1);
    } else {
      onBackHome();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const err = validateCurrentStep();
    if (err) {
      setErrorMsg(err);
      return;
    }
    if (!q1 || !q2 || !q3 || !q4) {
      setErrorMsg('Veuillez répondre à toutes les questions.');
      return;
    }

    setSubmitting(true);
    try {
      const fingerprintHash = await getClientFingerprint();
      const resp = await fetch('/api/game/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: campaign.id,
          fingerprintHash,
          europeanCountry: q3,
          consentGiven: true,
          website: honeypot,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error || 'Impossible de valider votre participation.');
        setSubmitting(false);
        return;
      }

      const participantId = generateClientId('part');
      const answers: QuestionnaireData = {
        q1KnowsEbs: q1,
        q2IsCongolese: q2,
        q3EuropeanCountry: q3,
        q4PreviousShipment: q4,
        fullName: fullName.trim(),
        whatsappNumber: whatsappNumber.trim(),
        city: city.trim(),
        email: email.trim(),
        shareDeclared: requireShare ? shareConfirmed : false,
        declaredContactsCount: requireShare ? declaredContactsCount : 0,
        shareProofNote: requireShare ? shareProofNote.trim() : '',
        consentAccepted: true,
      };

      await persistParticipantAndAnswers({
        participantId,
        participationNumber: data.participationNumber,
        campaignId: data.campaignId || campaign.id,
        answers,
        fingerprintHash,
      });

      setTrackerParticipantContext({
        whatsappNumber: answers.whatsappNumber,
        country: answers.q3EuropeanCountry,
      });
      void trackAppInteraction({
        eventType: 'questionnaire_completed',
        page: 'questionnaire',
        whatsappNumber: answers.whatsappNumber,
        countryOverride: answers.q3EuropeanCountry,
        targetLabel: `Participation ${data.participationNumber}`,
      });

      setConfirmedSession({
        sessionId: data.sessionId,
        sessionToken: data.sessionToken,
        participantId,
        participationNumber: data.participationNumber,
        answers,
      });
    } catch (err) {
      console.error('Questionnaire submission failed:', err);
      setErrorMsg('Erreur réseau lors de l’enregistrement. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedSession) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-12 px-4 sm:px-6 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="font-display text-2xl font-bold text-[#061529]">
            Toutes vos informations sont validées !
          </h2>
          <p className="text-slate-600 text-sm leading-relaxed mt-3">
            Vous pouvez maintenant choisir l’une des 8 Boîtes Mystères pour découvrir immédiatement
            si vous avez gagné. Votre numéro de participation :
          </p>
          <div className="mt-5 py-3.5 px-5 bg-[#061529] text-[#F5C542] rounded-xl font-mono-tabular text-lg font-bold tracking-wider">
            {confirmedSession.participationNumber}
          </div>
          <button
            type="button"
            onClick={() => onSessionReady(confirmedSession)}
            className="w-full mt-7 inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-[#D4AF37] hover:bg-[#E5C158] text-[#061529] font-display font-bold text-base transition-colors cursor-pointer"
          >
            <span>Choisir ma Boîte Mystère</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 sm:py-16 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-3">
            <span>Étape 1 · Informations requises avant le tirage</span>
            <span className="font-mono-tabular text-[#061529] font-semibold">
              {step} / {totalSteps}
            </span>
          </div>
          <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-[#0F4C81] origin-left"
              initial={false}
              animate={{ scaleX: step / totalSteps }}
              transition={{ duration: 0.25 }}
            />
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-sm"
        >
          {/* Anti-bot honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website_field">Site web</label>
            <input
              id="website_field"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="q1"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                <div>
                  <span className="text-xs font-semibold text-[#0F4C81]">Question 1 sur 4</span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#061529] mt-1">
                    Connaissez-vous EBS FRET MARITIME ?
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(['Oui', 'Non'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setQ1(option);
                        setErrorMsg('');
                      }}
                      className={`p-5 rounded-xl border-2 text-left font-semibold text-base transition-all cursor-pointer ${
                        q1 === option
                          ? 'border-[#0F4C81] bg-[#0F4C81]/5 text-[#061529]'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="q2"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                <div>
                  <span className="text-xs font-semibold text-[#0F4C81]">Question 2 sur 4</span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#061529] mt-1">
                    Êtes-vous de nationalité congolaise ?
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(['Oui', 'Non'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setQ2(option);
                        setErrorMsg('');
                      }}
                      className={`p-5 rounded-xl border-2 text-left font-semibold text-base transition-all cursor-pointer ${
                        q2 === option
                          ? 'border-[#0F4C81] bg-[#0F4C81]/5 text-[#061529]'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="q3"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-5"
              >
                <div>
                  <span className="text-xs font-semibold text-[#0F4C81]">Question 3 sur 4</span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#061529] mt-1">
                    Dans quel pays européen résidez-vous ?
                  </h2>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="Rechercher un pays..."
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F4C81]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {filteredCountries.map((country) => (
                    <button
                      key={country}
                      type="button"
                      onClick={() => {
                        setQ3(country);
                        setErrorMsg('');
                      }}
                      className={`px-4 py-3 rounded-xl border text-left text-sm font-medium transition-all cursor-pointer ${
                        q3 === country
                          ? 'border-[#0F4C81] bg-[#0F4C81] text-white'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                      }`}
                    >
                      {country}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="q4"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                <div>
                  <span className="text-xs font-semibold text-[#0F4C81]">Question 4 sur 4</span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#061529] mt-1">
                    Avez-vous déjà envoyé un colis vers la République du Congo ?
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(['Oui', 'Non'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setQ4(option);
                        setErrorMsg('');
                      }}
                      className={`p-5 rounded-xl border-2 text-left font-semibold text-base transition-all cursor-pointer ${
                        q4 === option
                          ? 'border-[#0F4C81] bg-[#0F4C81]/5 text-[#061529]'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {step === 5 && (
              <motion.div
                key="contact"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-5"
              >
                <div>
                  <span className="text-xs font-semibold text-[#0F4C81]">Vos coordonnées</span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#061529] mt-1">
                    Informations du participant
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Renseignez vos coordonnées complètes avant de découvrir le contenu de votre
                    boîte mystère.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nom et prénom *
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setErrorMsg('');
                    }}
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
                      maxLength={32}
                      value={whatsappNumber}
                      onChange={(e) => {
                        setWhatsappNumber(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="Ex. +33 6 12 34 56 78"
                      className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C81]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Ville de résidence ({q3}) *
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={city}
                      onChange={(e) => {
                        setCity(e.target.value);
                        setErrorMsg('');
                      }}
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
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="exemple@domaine.com"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C81]"
                  />
                </div>
              </motion.div>
            )}

            {step === shareStepIndex && (
              <motion.div
                key="whatsapp_step"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-5"
              >
                <div>
                  <span className="text-xs font-semibold text-[#0F4C81]">Partage du concours</span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#061529] mt-1">
                    Partagez sur WhatsApp avant le tirage
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5">
                    Partagez le Grand Jeu-Concours EBS FRET MARITIME avec votre entourage et faites
                    découvrir nos services.
                  </p>
                </div>

                <div className="bg-[#061529]/5 border border-slate-200 rounded-xl p-4 flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-[#0F4C81] shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Conformément au règlement, le partage auprès de{' '}
                    <strong className="font-mono-tabular">
                      {campaign.whatsappShareTargetCount} personnes congolaises
                    </strong>{' '}
                    est requis. Cette déclaration sera vérifiée par l’administration en cas de
                    gain.
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-slate-500">Message à partager</span>
                    <button
                      type="button"
                      onClick={handleCopyShare}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C81] hover:underline cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed break-words">{shareText}</p>
                </div>

                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setHasOpenedWhatsapp(true);
                    void trackAppInteraction({
                      eventType: 'whatsapp_share_click',
                      page: 'questionnaire',
                      whatsappNumber: fullName ? whatsappNumber : '',
                      countryOverride: q3 || undefined,
                      targetLabel: 'Partage WhatsApp formulaire',
                    });
                  }}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold text-sm sm:text-base shadow-md transition-colors"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>PARTAGER SUR WHATSAPP</span>
                </a>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Contacts partagés
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={declaredContactsCount}
                      onChange={(e) => setDeclaredContactsCount(Number(e.target.value) || 0)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Précision (facultatif)
                    </label>
                    <input
                      type="text"
                      maxLength={350}
                      value={shareProofNote}
                      onChange={(e) => setShareProofNote(e.target.value)}
                      placeholder="Ex. 10 contacts / groupe famille"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={shareConfirmed}
                    onChange={(e) => {
                      setShareConfirmed(e.target.checked);
                      setErrorMsg('');
                    }}
                    className="mt-1 w-4 h-4 accent-[#16A34A] shrink-0"
                  />
                  <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    Je déclare avoir partagé le jeu-concours sur WhatsApp conformément au règlement
                    {hasOpenedWhatsapp ? ' (partage lancé)' : ''}.
                  </span>
                </label>
              </motion.div>
            )}

            {step === confirmStepIndex && (
              <motion.div
                key="confirm_step"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                <div>
                  <span className="text-xs font-semibold text-[#0F4C81]">Confirmation finale</span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#061529] mt-1">
                    Vérifiez vos informations avant d’ouvrir votre boîte
                  </h2>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Nom et prénom</span>
                    <span className="font-semibold text-[#061529]">{fullName}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">WhatsApp</span>
                    <span className="font-semibold text-[#061529] font-mono-tabular">
                      {whatsappNumber}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Résidence</span>
                    <span className="font-semibold text-[#061529]">
                      {city}, {q3}
                    </span>
                  </div>
                  {email && (
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">E-mail</span>
                      <span className="font-semibold text-[#061529]">{email}</span>
                    </div>
                  )}
                  <div className="border-t border-slate-200 pt-2 mt-2 flex justify-between gap-4">
                    <span className="text-slate-500">Connaît EBS / Congolais / Déjà envoyé</span>
                    <span className="font-semibold text-[#061529]">
                      {q1} · {q2} · {q4}
                    </span>
                  </div>
                </div>

                <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors">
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
                    J’accepte que mes réponses et coordonnées soient enregistrées dans la base de
                    données du Grand Jeu-Concours EBS FRET MARITIME pour gérer ma participation et,
                    en cas de gain, la remise de mon lot.
                  </span>
                </label>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-[#0F4C81] shrink-0" />
                  <span>Données protégées et utilisées exclusivement pour ce concours.</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {errorMsg && (
            <div className="mt-5 p-3.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#B91C1C] text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={handlePrev}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium text-sm transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Précédent
            </button>

            {step < totalSteps ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#061529] hover:bg-[#0B2240] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Suivant
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#061529] font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Enregistrement...' : 'Valider et accéder aux 8 boîtes'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
