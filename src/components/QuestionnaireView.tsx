import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCircle2, Search, ShieldCheck, AlertCircle } from 'lucide-react';
import { EUROPEAN_COUNTRIES, QuestionnaireData } from '../lib/defaults.ts';
import {
  generateClientId,
  getClientFingerprint,
  persistParticipantAndAnswers,
} from '../lib/firestore-service.ts';

interface QuestionnaireViewProps {
  campaignId: string;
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
  campaignId,
  onBackHome,
  onSessionReady,
}: QuestionnaireViewProps) {
  const [step, setStep] = useState<number>(1);
  const [q1, setQ1] = useState<'Oui' | 'Non' | ''>('');
  const [q2, setQ2] = useState<'Oui' | 'Non' | ''>('');
  const [q3, setQ3] = useState<string>('');
  const [countrySearch, setCountrySearch] = useState<string>('');
  const [q4, setQ4] = useState<'Oui' | 'Non' | ''>('');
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

  const totalSteps = 5;
  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return EUROPEAN_COUNTRIES;
    return EUROPEAN_COUNTRIES.filter((c) => c.toLowerCase().includes(q));
  }, [countrySearch]);

  const canAdvanceCurrentStep = (): boolean => {
    if (step === 1) return q1 !== '';
    if (step === 2) return q2 !== '';
    if (step === 3) return q3.trim().length >= 2;
    if (step === 4) return q4 !== '';
    if (step === 5) return consent;
    return false;
  };

  const handleNext = () => {
    setErrorMsg('');
    if (!canAdvanceCurrentStep()) {
      setErrorMsg('Veuillez sélectionner une réponse pour continuer.');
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
    if (!q1 || !q2 || !q3 || !q4) {
      setErrorMsg('Veuillez répondre à toutes les questions.');
      return;
    }
    if (!consent) {
      setErrorMsg(
        'Votre consentement explicite est obligatoire pour enregistrer vos réponses et accéder aux boîtes mystères.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const fingerprintHash = await getClientFingerprint();
      const resp = await fetch('/api/game/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId,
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
        consentAccepted: true,
      };

      await persistParticipantAndAnswers({
        participantId,
        participationNumber: data.participationNumber,
        campaignId: data.campaignId || campaignId,
        answers,
        fingerprintHash,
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
            Participation enregistrée !
          </h2>
          <p className="text-slate-600 text-sm leading-relaxed mt-3">
            Vos réponses ont bien été validées avec votre consentement. Conservez votre numéro de
            participation :
          </p>
          <div className="mt-5 py-3.5 px-5 bg-[#061529] text-[#F5C542] rounded-xl font-mono-tabular text-lg font-bold tracking-wider">
            {confirmedSession.participationNumber}
          </div>
          <button
            type="button"
            onClick={() => onSessionReady(confirmedSession)}
            className="w-full mt-7 inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-[#D4AF37] hover:bg-[#E5C158] text-[#061529] font-display font-bold text-base transition-colors cursor-pointer"
          >
            <span>Accéder aux 8 Boîtes Mystères</span>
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
            <span>Étape 1 · Questionnaire de participation</span>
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
                key="q5"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-6"
              >
                <div>
                  <span className="text-xs font-semibold text-[#0F4C81]">Confirmation</span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#061529] mt-1">
                    Vérifiez vos réponses et validez
                  </h2>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Connaît EBS FRET MARITIME</span>
                    <span className="font-semibold text-[#061529]">{q1}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Nationalité congolaise</span>
                    <span className="font-semibold text-[#061529]">{q2}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Pays de résidence</span>
                    <span className="font-semibold text-[#061529]">{q3}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Déjà envoyé un colis vers le Congo</span>
                    <span className="font-semibold text-[#061529]">{q4}</span>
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
                    J’accepte que mes réponses soient enregistrées dans la base de données du Grand
                    Jeu-Concours EBS FRET MARITIME uniquement pour gérer ma participation,
                    conformément au règlement officiel.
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
                {submitting ? 'Enregistrement...' : 'Valider et jouer'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
