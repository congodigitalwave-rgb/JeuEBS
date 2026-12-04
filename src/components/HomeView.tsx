import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Ship, PackageCheck, Calendar, ArrowRight, FileText, PhoneCall, Gift, Globe, ExternalLink } from 'lucide-react';
import { ASSETS, CampaignConfig, MysteryBoxConfig, OFFICIAL_WEBSITE_URL } from '../lib/defaults.ts';
import { trackAppInteraction } from '../lib/firestore-service.ts';
import { EuFlagIcon, CongoFlagIcon } from './FlagIcons.tsx';

interface HomeViewProps {
  campaign: CampaignConfig;
  boxes: MysteryBoxConfig[];
  onStartParticipation: () => void;
  onOpenRules: () => void;
}

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function computeCountdown(endDateIso: string): CountdownParts {
  const target = new Date(endDateIso).getTime();
  const diff = target - Date.now();
  if (Number.isNaN(target) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, expired: false };
}

function formatCampaignPeriod(startIso: string, endIso: string): string {
  try {
    const fmt = new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const start = new Date(startIso);
    const end = new Date(endIso);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      const startDay = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(start);
      return `Du ${startDay} au ${fmt.format(end)}`;
    }
  } catch {
    // Fallback
  }
  return 'Du 10 décembre au 31 décembre 2026';
}

export function HomeView({ campaign, boxes, onStartParticipation, onOpenRules }: HomeViewProps) {
  const [countdown, setCountdown] = useState<CountdownParts>(() => computeCountdown(campaign.endDate));
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setCountdown(computeCountdown(campaign.endDate));
    const timer = window.setInterval(() => {
      setCountdown(computeCountdown(campaign.endDate));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [campaign.endDate]);

  const periodLabel = formatCampaignPeriod(campaign.startDate, campaign.endDate);
  const canParticipate = campaign.isActive && !countdown.expired;

  return (
    <div className="relative bg-[#061529] text-white">
      {/* SECTION 1: HERO MARITIME IMMERSIF */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 z-0">
          {!imgFailed.hero ? (
            <img
              src={ASSETS.heroShip}
              alt="Navire porte-conteneurs EBS Fret Maritime entre l'Europe et la République du Congo"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed((prev) => ({ ...prev, hero: true }))}
              className="w-full h-full object-cover opacity-35"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#061529] via-[#0F4C81]/60 to-[#061529]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#061529]/85 via-[#061529]/68 to-[#061529]/95" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            {/* Left Column: Branding & Main Proposition */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="bg-white rounded-2xl px-3.5 py-2 border-2 border-[#D4AF37] shadow-lg shrink-0 flex items-center justify-center">
                    <img
                      src={ASSETS.logo}
                      alt="Logo officiel EBS Fret Maritime"
                      referrerPolicy="no-referrer"
                      className="h-14 sm:h-18 w-auto object-contain"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-[#F5C542]">
                      EBS FRET MARITIME · EUROPE ↔ RÉPUBLIQUE DU CONGO
                    </p>
                    <h1
                      className="font-display font-extrabold tracking-tight text-white mt-1 leading-[1.06]"
                      style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.75rem)', textWrap: 'balance' }}
                    >
                      GRAND JEU-CONCOURS
                    </h1>
                    <p className="font-display text-xl sm:text-2xl font-bold text-[#F5C542] mt-1">
                      TENTEZ VOTRE CHANCE !
                    </p>
                  </div>
                </div>

                {/* Corridor Flags */}
                <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200 pt-1">
                  <div className="inline-flex items-center gap-2.5 bg-white/5 border border-white/10 rounded-xl px-3.5 py-2">
                    <EuFlagIcon className="w-7 h-5 rounded-sm shrink-0" />
                    <span className="font-medium">Europe</span>
                    <span className="text-[#D4AF37]" aria-hidden="true">↔</span>
                    <CongoFlagIcon className="w-7 h-5 rounded-sm shrink-0" />
                    <span className="font-medium">République du Congo</span>
                  </div>
                  <span className="text-slate-400 text-xs">
                    Fret maritime international · Conteneurs &amp; Cartons
                  </span>
                </div>

                {/* Featured Prize Callout */}
                <div className="bg-[#0B2240]/90 border border-[#D4AF37]/40 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#F5C542] shrink-0">
                    <PackageCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-300">Lot principal à remporter</p>
                    <p className="font-display text-lg sm:text-xl font-bold text-white mt-0.5">
                      {campaign.featuredPrizeBanner}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action & Official Period */}
              <div className="space-y-4 pt-2">
                <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200">
                  <Calendar className="w-4 h-4 text-[#F5C542] shrink-0" />
                  <span className="font-medium">{periodLabel}</span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                  <button
                    type="button"
                    disabled={!canParticipate}
                    onClick={() => {
                      void trackAppInteraction({
                        eventType: 'cta_participate_click',
                        page: 'home',
                        targetLabel: 'Bouton Hero Participer Maintenant',
                      });
                      onStartParticipation();
                    }}
                    className={`inline-flex items-center justify-center gap-3 px-8 py-4 rounded-full font-display font-bold text-base tracking-wide transition-all shadow-lg whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      canParticipate
                        ? 'bg-gradient-to-r from-[#D4AF37] via-[#F5C542] to-[#D4AF37] text-[#061529] hover:brightness-105 cursor-pointer'
                        : 'bg-slate-700 text-slate-300 cursor-not-allowed'
                    }`}
                  >
                    <span>
                      {canParticipate
                        ? 'PARTICIPER MAINTENANT'
                        : countdown.expired
                        ? 'CONCOURS CLÔTURÉ'
                        : 'JEU MOMENTANÉMENT SUSPENDU'}
                    </span>
                    {canParticipate && <ArrowRight className="w-5 h-5" />}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenRules}
                    className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full border border-white/20 text-white hover:bg-white/10 font-medium text-sm transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-4 h-4 text-[#F5C542]" />
                    Règlement officiel
                  </button>
                </div>

                <div>
                  <a
                    href={OFFICIAL_WEBSITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      void trackAppInteraction({
                        eventType: 'website_visit_click',
                        page: 'home',
                        targetLabel: 'Lien Hero ebsfret.netlify.app',
                      });
                    }}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#F5C542] hover:text-white transition-colors whitespace-nowrap"
                  >
                    <Globe className="w-4 h-4 shrink-0" />
                    <span>En savoir plus sur notre société EBS</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              </div>
            </motion.div>

            {/* Right Column: Live Countdown + Carton & Ship Visual */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 flex flex-col justify-between gap-5"
            >
              {/* Countdown Card */}
              <div className="bg-[#0B2240]/95 border border-white/15 rounded-2xl p-6">
                <p className="text-xs font-medium text-slate-300 mb-3">
                  {countdown.expired
                    ? 'Période de participation terminée'
                    : 'Compte à rebours jusqu’à la clôture du concours'}
                </p>
                <div className="grid grid-cols-4 gap-2.5 text-center">
                  {[
                    { value: countdown.days, label: 'Jours' },
                    { value: countdown.hours, label: 'Heures' },
                    { value: countdown.minutes, label: 'Min' },
                    { value: countdown.seconds, label: 'Sec' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="bg-[#061529] border border-[#D4AF37]/30 rounded-xl py-3 px-2"
                    >
                      <div className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F5C542]">
                        {String(item.value).padStart(2, '0')}
                      </div>
                      <div className="text-[11px] text-slate-300 mt-1">{item.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Shipping Carton Visual Card */}
              <div className="bg-[#0B2240]/95 border border-white/15 rounded-2xl overflow-hidden flex-1 flex flex-col">
                <div className="relative aspect-[4/3] w-full bg-[#0A192F]">
                  {!imgFailed.carton ? (
                    <img
                      src={ASSETS.carton}
                      alt="Carton d'expédition EBS Fret Maritime 60 x 40 x 40 cm"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed((prev) => ({ ...prev, carton: true }))}
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 gap-2">
                      <Ship className="w-10 h-10 text-[#F5C542]" />
                      <span className="text-sm font-medium">Carton EBS 60 × 40 × 40 cm</span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#0B2240]/70 to-transparent" />
                </div>
                <div className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-white">Carton EBS 60 × 40 × 40 cm</p>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Expédition maritime sécurisée vers Brazzaville &amp; Pointe-Noire
                    </p>
                  </div>
                  <a
                    href={`https://wa.me/${campaign.whatsappContactPhone.replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      void trackAppInteraction({
                        eventType: 'whatsapp_contact_click',
                        page: 'home',
                        targetLabel: 'Bouton WhatsApp EBS carte carton',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
                  >
                    <PhoneCall className="w-3.5 h-3.5 text-[#22C55E]" />
                    WhatsApp EBS
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 2: LES 8 BOÎTES MYSTÈRES (APERÇU INTERACTIF) */}
      <section className="relative overflow-hidden py-16 lg:py-20">
        <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#061529] to-[#0A1E3B]" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold tracking-wider text-[#F5C542] mb-2">
              EXPÉRIENCE INTERACTIVE
            </p>
            <h2
              className="font-display font-extrabold text-white tracking-tight"
              style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', textWrap: 'balance' }}
            >
              8 BOÎTES MYSTÈRES
            </h2>
            <p className="text-base sm:text-lg text-slate-300 mt-3">
              Choisissez une boîte et découvrez votre cadeau !
            </p>
          </div>

          {/* 8 Boxes Preview Grid (2 cols mobile, 4x2 desktop) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {boxes.slice(0, 8).map((box, index) => (
              <motion.button
                key={box.id}
                type="button"
                disabled={!canParticipate}
                onClick={() => {
                  void trackAppInteraction({
                    eventType: 'cta_participate_click',
                    page: 'home',
                    targetLabel: `Aperçu Boîte N° ${box.boxNumber || index + 1}`,
                  });
                  onStartParticipation();
                }}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.05 * index, ease: [0.16, 1, 0.3, 1] }}
                whileHover={canParticipate ? { y: -4, scale: 1.015 } : undefined}
                className="group relative bg-[#0B2240]/95 border border-[#D4AF37]/30 hover:border-[#F5C542] rounded-2xl p-4 text-left transition-all shadow-lg hover:shadow-[#D4AF37]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542]"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono-tabular text-sm font-bold text-[#F5C542]">
                    N° {box.boxNumber || index + 1}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {box.isActive ? 'Disponible' : 'Fermée'}
                  </span>
                </div>

                <div className="aspect-square rounded-xl overflow-hidden bg-[#07162E] mb-3 relative">
                  {!imgFailed[`box_${box.boxNumber}`] ? (
                    <img
                      src={ASSETS.boxClosed}
                      alt={`Boîte Mystère N° ${box.boxNumber}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setImgFailed((prev) => ({ ...prev, [`box_${box.boxNumber}`]: true }))
                      }
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-[#F5C542]">
                      <Gift className="w-10 h-10 mb-2" />
                      <span className="font-mono-tabular font-bold text-lg">
                        #{box.boxNumber}
                      </span>
                    </div>
                  )}
                </div>

                <p className="font-display font-bold text-white text-sm sm:text-base truncate">
                  {box.label}
                </p>
                <p className="text-xs text-slate-300 mt-0.5 truncate">
                  {box.subtitle || 'Mystère EBS'}
                </p>
              </motion.button>
            ))}
          </div>

          <div className="mt-12 text-center">
            <button
              type="button"
              disabled={!canParticipate}
              onClick={() => {
                void trackAppInteraction({
                  eventType: 'cta_participate_click',
                  page: 'home',
                  targetLabel: 'Bouton Section Boîtes Participer',
                });
                onStartParticipation();
              }}
              className={`inline-flex items-center justify-center gap-3 px-10 py-4 rounded-full font-display font-bold text-base transition-all whitespace-nowrap ${
                canParticipate
                  ? 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#061529] shadow-xl cursor-pointer'
                  : 'bg-slate-700 text-slate-300 cursor-not-allowed'
              }`}
            >
              <span>{canParticipate ? 'PARTICIPER MAINTENANT' : 'CONCOURS INDISPONIBLE'}</span>
              {canParticipate && <ArrowRight className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 3: COMMENT ÇA MARCHE (ÉTAPES CLAIRES) */}
      <section className="relative overflow-hidden py-14 text-[#0A192F] border-t border-slate-200">
        <div className="absolute inset-0 z-0 bg-[#F8FAFC]" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#061529]">
              Votre parcours en 4 étapes simples
            </h3>
            <p className="text-slate-600 text-sm sm:text-base mt-2">
              Une participation transparente et rapide, optimisée pour tous les téléphones Android et ordinateurs.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                num: '01.',
                title: 'Questionnaire rapide',
                desc: 'Répondez aux 4 courtes questions sur votre profil et confirmez votre consentement.',
              },
              {
                num: '02.',
                title: 'Choix de la boîte',
                desc: 'Sélectionnez une seule boîte parmi les 8 boîtes mystères numérotées de 1 à 8.',
              },
              {
                num: '03.',
                title: 'Découverte immédiate',
                desc: 'Le résultat sécurisé s’affiche instantanément après l’animation d’ouverture.',
              },
              {
                num: '04.',
                title: 'Partage & Réclamation',
                desc: 'En cas de gain, partagez sur WhatsApp puis transmettez vos coordonnées de remise.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
              >
                <div>
                  <span className="font-mono-tabular text-sm font-bold text-[#0F4C81]">
                    {step.num}
                  </span>
                  <h4 className="font-display font-bold text-lg text-[#061529] mt-2">
                    {step.title}
                  </h4>
                  <p className="text-sm text-slate-600 leading-relaxed mt-2">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
