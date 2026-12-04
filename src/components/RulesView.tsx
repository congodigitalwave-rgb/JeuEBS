import React from 'react';
import { ArrowLeft, PhoneCall, ShieldCheck } from 'lucide-react';
import { CampaignConfig } from '../lib/defaults.ts';
import { trackAppInteraction } from '../lib/firestore-service.ts';

interface RulesViewProps {
  campaign: CampaignConfig;
  onBackHome: () => void;
}

export function RulesView({ campaign, onBackHome }: RulesViewProps) {
  const sections = [
    { num: '01.', title: 'Organisateur légal', body: campaign.rulesOrganizer },
    { num: '02.', title: 'Conditions d’éligibilité', body: campaign.rulesEligibility },
    { num: '03.', title: 'Dates officielles du concours', body: campaign.rulesDates },
    { num: '04.', title: 'Modalités de sélection et tirage', body: campaign.rulesSelectionMethod },
    { num: '05.', title: 'Récompenses mises en jeu', body: campaign.rulesRewards },
    { num: '06.', title: 'Conditions d’utilisation du lot', body: campaign.rulesUsageConditions },
    { num: '07.', title: 'Modalités de réclamation et remise', body: campaign.rulesClaimProcess },
    { num: '08.', title: 'Protection des données personnelles', body: campaign.rulesDataProtection },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 sm:py-14 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#061529] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour à l’accueil
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 shadow-sm">
          <div className="border-b border-slate-200 pb-6 mb-8">
            <p className="text-xs font-semibold text-[#0F4C81]">EBS FRET MARITIME</p>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#061529] mt-1">
              Règlement officiel du jeu-concours
            </h1>
            <p className="text-sm text-slate-600 mt-2">
              {campaign.title} · {campaign.subtitle}
            </p>
          </div>

          <div className="space-y-8">
            {sections.map((sec) => (
              <section key={sec.num} className="space-y-2">
                <h2 className="font-display text-lg font-bold text-[#061529]">
                  <span className="font-mono-tabular text-[#0F4C81] mr-2">{sec.num}</span>
                  {sec.title}
                </h2>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                  {sec.body}
                </p>
              </section>
            ))}
          </div>

          <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-[#0F4C81] shrink-0" />
              <span>
                Les drapeaux affichés illustrent la liaison maritime Europe – République du Congo
                sans partenariat institutionnel.
              </span>
            </div>
            <a
              href={`https://wa.me/${campaign.whatsappContactPhone.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                void trackAppInteraction({
                  eventType: 'whatsapp_contact_click',
                  page: 'rules',
                  targetLabel: 'Contact WhatsApp page Règlement',
                });
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Contact WhatsApp {campaign.whatsappContactPhone}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
