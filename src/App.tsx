import React, { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Navbar, AppView } from './components/Navbar.tsx';
import { HomeView } from './components/HomeView.tsx';
import { QuestionnaireView } from './components/QuestionnaireView.tsx';
import { MysteryBoxesView } from './components/MysteryBoxesView.tsx';
import { ResultView } from './components/ResultView.tsx';
import { WhatsappShareView } from './components/WhatsappShareView.tsx';
import { ClaimFormView } from './components/ClaimFormView.tsx';
import { RulesView } from './components/RulesView.tsx';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import {
  ASSETS,
  DEFAULT_CAMPAIGN,
  DEFAULT_MYSTERY_BOXES,
  CampaignConfig,
  MysteryBoxConfig,
  QuestionnaireData,
  DrawOutcome,
} from './lib/defaults.ts';
import { fetchPublicGameData } from './lib/firestore-service.ts';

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
  const [resultId, setResultId] = useState<string>('');
  const [shareDeclared, setShareDeclared] = useState<boolean>(false);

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
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0A192F]">
        <Navbar
          currentView={currentView}
          onNavigate={navigate}
          onStartGame={handleStartGame}
        />

        <main className="flex-1">
          {currentView === 'home' && (
            <HomeView
              campaign={campaign}
              boxes={boxes}
              onStartParticipation={handleStartGame}
              onOpenRules={() => navigate('rules')}
            />
          )}

          {currentView === 'questionnaire' && (
            <QuestionnaireView
              campaignId={campaign.id}
              onBackHome={() => navigate('home')}
              onSessionReady={(session) => {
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
              onDrawCompleted={(outcome, createdResultId) => {
                setDrawOutcome(outcome);
                setResultId(createdResultId);
                navigate('result');
              }}
            />
          )}

          {currentView === 'result' && drawOutcome && activeSession && (
            <ResultView
              outcome={drawOutcome}
              participationNumber={activeSession.participationNumber}
              campaign={campaign}
              onClaimPrize={() => {
                if (campaign.requireWhatsappShare) {
                  navigate('whatsapp');
                } else {
                  navigate('claim');
                }
              }}
              onOpenRules={() => navigate('rules')}
              onBackHome={() => navigate('home')}
            />
          )}

          {currentView === 'whatsapp' && drawOutcome && activeSession && (
            <WhatsappShareView
              campaign={campaign}
              participantId={activeSession.participantId}
              resultId={resultId}
              participationNumber={activeSession.participationNumber}
              onCompleted={() => {
                setShareDeclared(true);
                navigate('claim');
              }}
            />
          )}

          {currentView === 'claim' && drawOutcome && activeSession && (
            <ClaimFormView
              campaign={campaign}
              participantId={activeSession.participantId}
              resultId={resultId}
              participationNumber={activeSession.participationNumber}
              defaultCountry={activeSession.answers.q3EuropeanCountry}
              outcome={drawOutcome}
              shareDeclared={shareDeclared}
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

        <footer className="bg-[#061529] text-slate-300 border-t border-white/10 py-8 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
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
        </footer>
      </div>
    </ErrorBoundary>
  );
}
