import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { ASSETS } from '../lib/defaults.ts';

export type AppView = 'home' | 'questionnaire' | 'boxes' | 'result' | 'whatsapp' | 'claim' | 'rules' | 'admin';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onStartGame: () => void;
}

export function Navbar({ currentView, onNavigate, onStartGame }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#061529]/95 backdrop-blur-md border-b border-white/10 text-white">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark + logo */}
        <button
          type="button"
          onClick={() => handleLink('home')}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded-lg"
        >
          <div className="bg-white rounded-lg px-1.5 py-0.5 border border-[#D4AF37]/60 shrink-0 flex items-center justify-center">
            <img
              src={ASSETS.logo}
              alt="Logo EBS Fret Maritime"
              referrerPolicy="no-referrer"
              className="h-8 w-auto object-contain"
            />
          </div>
          <span className="font-display font-bold text-base sm:text-lg tracking-tight text-white whitespace-nowrap shrink-0">
            EBS FRET MARITIME
          </span>
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => handleLink('home')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              currentView === 'home' ? 'text-white border-[#D4AF37]' : 'border-transparent'
            }`}
          >
            Accueil
          </button>
          <button
            type="button"
            onClick={() => handleLink('boxes')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              currentView === 'boxes' ? 'text-white border-[#D4AF37]' : 'border-transparent'
            }`}
          >
            Les 8 Boîtes
          </button>
          <button
            type="button"
            onClick={() => handleLink('rules')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              currentView === 'rules' ? 'text-white border-[#D4AF37]' : 'border-transparent'
            }`}
          >
            Règlement
          </button>
          <button
            type="button"
            onClick={() => handleLink('admin')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              currentView === 'admin' ? 'text-white border-[#D4AF37]' : 'border-transparent'
            }`}
          >
            Administration
          </button>
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onStartGame();
            }}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2 rounded-full bg-[#D4AF37] hover:bg-[#E5C158] text-[#061529] font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Participer
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            className="md:hidden p-2 rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#061529] border-b border-white/10 px-4 py-4 space-y-2 shadow-xl">
          <button
            type="button"
            onClick={() => handleLink('home')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/10"
          >
            Accueil
          </button>
          <button
            type="button"
            onClick={() => handleLink('boxes')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/10"
          >
            Les 8 Boîtes
          </button>
          <button
            type="button"
            onClick={() => handleLink('rules')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/10"
          >
            Règlement du jeu
          </button>
          <button
            type="button"
            onClick={() => handleLink('admin')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/10"
          >
            Administration
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onStartGame();
            }}
            className="w-full mt-2 px-4 py-3 rounded-xl bg-[#D4AF37] text-[#061529] font-bold text-sm"
          >
            PARTICIPER MAINTENANT
          </button>
        </div>
      )}
    </header>
  );
}
