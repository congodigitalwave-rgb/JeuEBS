import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Globe } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Navbar, AppView } from './components/Navbar.tsx';
import { HomeView } from './components/HomeView.tsx';
import { QuestionnaireView } from './components/QuestionnaireView.tsx';
import { MysteryBoxesView } from './components/MysteryBoxesView.tsx';
import { ResultView } from './components/ResultView.tsx';
import { RulesView } from './components/RulesView.tsx';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { PaperRainBackground } from './components/PaperRainBackground.tsx';
import { FireworksBurstOverlay } from './components/FireworksBurstOverlay.tsx';
import { FestiveWelcomeModal } from './components/FestiveWelcomeModal.tsx';
import { FloatingWhatsappShareButton } from './components/FloatingWhatsappShareButton.tsx';
import {
  ASSETS,
  DEFAULT_CAMPAIGN,
  DEFAULT_MYSTERY_BOXES,
  OFFICIAL_WEBSITE_URL,
  CampaignConfig,
  MysteryBoxConfig,
  QuestionnaireData,
  DrawOutcome,
} from './lib/defaults.ts';
import {
  fetchPublicGameData,
  setTrackerParticipantContext,
  trackAppInteraction,
} from './lib/firestore-service.ts';

interface ActiveSession {
  sessionId: string;
  sessionToken: string;
  participantId: string;
  participationNumber: string;
  answers: QuestionnaireData;
}

export default function App() {
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [campaign, setCampaign] = useState<CampaignConfig>(DEFAULT_CAMPAIGN);
  const [boxes, setBoxes] = useState<MysteryBoxConfig[]>(DEFAULT_MYSTERY_BOXES);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [drawOutcome, setDrawOutcome] = useState<DrawOutcome | null>(null);
  const [autoClaimRef, setAutoClaimRef] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState<boolean>(true);
  const [fireworkTrigger, setFireworkTrigger] = useState<number>(1);

  const loadConfig = useCallback(async () => {
    try {
      const data = await fetchPublicGameData();
      setCampaign(data.campaign);
      setBoxes(data.boxes);
    } catch (err) {
      console.error('Public config fetch fallback to defaults:', err);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (currentView === 'admin') return;
    void trackAppInteraction({
      eventType: 'page_view',
      page: currentView,
      targetLabel: `Vue ${currentView}`,
    });
  }, [currentView]);

  const navigate = (view: AppView) => {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartGame = () => {
    if (drawOutcome) {
      navigate('result');
    } else if (activeSession) {
      navigate('boxes');
    } else {
      navigate('questionnaire');
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0A192F]">
          {(currentView === 'home' || showWelcome) && (
            <PaperRainBackground
              className={
                showWelcome
                  ? 'fixed inset-0 z-[45] pointer-events-none'
                  : 'fixed inset-0 z-[5] pointer-events-none'
              }
              densityMultiplier={showWelcome ? 1.25 : 1}
            />
          )}

          <FireworksBurstOverlay
            triggerCount={fireworkTrigger}
            className={
              fireworkTrigger > 1
                ? 'fixed inset-0 z-[55] pointer-events-none'
                : 'fixed inset-0 z-[48] pointer-events-none'
            }
          />

          <FestiveWelcomeModal
            open={showWelcome}
            onExplodeGift={() => {
              setFireworkTrigger((c) => c + 1);
              void trackAppInteraction({
                eventType: 'gift_opened',
                page: 'home',
                targetLabel: 'Ouverture coffret accueil 2026',
              });
            }}
            onContinue={() => setShowWelcome(false)}
            prizeBanner={campaign.featuredPrizeBanner}
          />

          <Navbar
            currentView={currentView}
            onNavigate={navigate}
            onStartGame={handleStartGame}
          />

          <main className="flex-1">
          {currentView === 'home' && (
            <HomeView
              key={showWelcome ? 'home-preview' : 'home-revealed'}
              campaign={campaign}
              boxes={boxes}
              onStartParticipation={handleStartGame}
              onOpenRules={() => navigate('rules')}
            />
          )}

          {currentView === 'questionnaire' && (
            <QuestionnaireView
              campaign={campaign}
              onBackHome={() => navigate('home')}
              onSessionReady={(session) => {
                setTrackerParticipantContext({
                  whatsappNumber: session.answers.whatsappNumber,
                  country: session.answers.q3EuropeanCountry,
                });
                setActiveSession(session);
                navigate('boxes');
              }}
            />
          )}

          {currentView === 'boxes' && (
            <MysteryBoxesView
              boxes={boxes}
              session={activeSession}
              campaignId={campaign.id}
              onRequireQuestionnaire={() => navigate('questionnaire')}
              onDrawCompleted={(outcome, _createdResultId, claimRef) => {
                setDrawOutcome(outcome);
                setAutoClaimRef(claimRef);
                navigate('result');
              }}
            />
          )}

          {currentView === 'result' && drawOutcome && activeSession && (
            <ResultView
              outcome={drawOutcome}
              participationNumber={activeSession.participationNumber}
              participantName={activeSession.answers.fullName}
              autoClaimRef={autoClaimRef}
              campaign={campaign}
              onOpenRules={() => navigate('rules')}
              onBackHome={() => navigate('home')}
            />
          )}

          {currentView === 'rules' && (
            <RulesView campaign={campaign} onBackHome={() => navigate('home')} />
          )}

          {currentView === 'admin' && (
            <AdminDashboardView onConfigUpdated={() => void loadConfig()} />
          )}
        </main>

        <footer className="relative z-10 bg-[#061529] text-slate-300 border-t border-white/10 pt-8 pb-20 sm:pb-16 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto space-y-6">
            {currentView !== 'admin' && (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pb-6 border-b border-white/10">
                <FloatingWhatsappShareButton campaign={campaign} variant="inline" page={currentView} />
                <a
                  href={OFFICIAL_WEBSITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void trackAppInteraction({
                      eventType: 'website_visit_click',
                      page: currentView,
                      targetLabel: 'footer_website_ebs',
                    });
                  }}
                  className="inline-flex items-center gap-3 w-full sm:w-auto max-w-sm px-5 py-3 rounded-2xl bg-[#0F4C81] hover:bg-[#135E9E] text-white border border-[#D4AF37]/60 shadow-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542]"
                >
                  <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Globe className="w-5 h-5 text-[#F5C542]" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 text-left leading-tight">
                    <span className="block font-display font-bold text-xs sm:text-sm text-white">
                      En savoir plus sur EBS
                    </span>
                    <span className="block text-[11px] text-slate-200 mt-0.5">
                      Découvrir notre société sur ebsfret.netlify.app
                    </span>
                  </span>
                </a>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3.5">
                <div className="bg-white rounded-xl px-2 py-1 border border-[#D4AF37]/50 shrink-0">
                  <img
                    src={ASSETS.logo}
                    alt="Logo EBS Fret Maritime"
                    referrerPolicy="no-referrer"
                    className="h-9 w-auto object-contain"
                  />
                </div>
                <div>
                  <p className="font-display font-bold text-white text-sm">EBS FRET MARITIME</p>
                  <p className="text-slate-400 mt-1">
                    Fret maritime international Europe – République du Congo · WhatsApp :{' '}
                    <a
                      href={`https://wa.me/${campaign.whatsappContactPhone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        void trackAppInteraction({
                          eventType: 'whatsapp_contact_click',
                          page: currentView,
                          targetLabel: 'footer_whatsapp_ebs',
                          whatsappNumber: campaign.whatsappContactPhone,
                        });
                      }}
                      className="text-[#F5C542] hover:underline"
                    >
                      {campaign.whatsappContactPhone}
                    </a>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => navigate('rules')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Règlement du jeu
                </button>
                <button
                  type="button"
                  onClick={() => navigate('admin')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Espace Administrateur
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
    </MotionConfig>
  );
}
