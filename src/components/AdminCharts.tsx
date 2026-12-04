import React, { useMemo, useState } from 'react';
import {
  GameResultRecord,
  InteractionEventRecord,
  InteractionEventType,
  ParticipantRecord,
} from '../lib/firestore-service.ts';

interface AdminChartsProps {
  interactions: InteractionEventRecord[];
  participants: ParticipantRecord[];
  results: GameResultRecord[];
}

const EVENT_TYPE_LABELS: Record<InteractionEventType, string> = {
  page_view: 'Vues de pages',
  gift_opened: 'Ouvertures cadeau',
  cta_participate_click: 'Clics Participer',
  questionnaire_completed: 'Questionnaires validés',
  box_drawn: 'Boîtes ouvertes',
  whatsapp_share_click: 'Partages WhatsApp',
  whatsapp_contact_click: 'Contacts WhatsApp EBS',
  website_visit_click: 'Visites site web EBS',
};

const EVENT_TYPE_COLORS: Record<InteractionEventType, string> = {
  page_view: '#0F4C81',
  gift_opened: '#D4AF37',
  cta_participate_click: '#1E6BB8',
  questionnaire_completed: '#061529',
  box_drawn: '#B45309',
  whatsapp_share_click: '#16A34A',
  whatsapp_contact_click: '#059669',
  website_visit_click: '#4F46E5',
};

function toShortDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

function formatFrenchDay(dayKey: string): string {
  const parts = dayKey.split('-');
  if (parts.length !== 3) return dayKey;
  return `${parts[2]}/${parts[1]}`;
}

export function AdminCharts({ interactions, participants, results }: AdminChartsProps) {
  const [geoMode, setGeoMode] = useState<'interactions' | 'participants'>('interactions');
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);
  const [hoveredBoxNum, setHoveredBoxNum] = useState<number | null>(null);

  // 1. Daily activity series (Views, WhatsApp clicks, Participations)
  const dailySeries = useMemo(() => {
    const map = new Map<
      string,
      { date: string; views: number; whatsapp: number; participations: number }
    >();

    const ensureDay = (day: string) => {
      let entry = map.get(day);
      if (!entry) {
        entry = { date: day, views: 0, whatsapp: 0, participations: 0 };
        map.set(day, entry);
      }
      return entry;
    };

    for (const evt of interactions) {
      const day = toShortDate(evt.createdAt);
      const bucket = ensureDay(day);
      if (evt.eventType === 'page_view') {
        bucket.views += 1;
      } else if (
        evt.eventType === 'whatsapp_share_click' ||
        evt.eventType === 'whatsapp_contact_click'
      ) {
        bucket.whatsapp += 1;
      }
    }

    for (const p of participants) {
      const day = toShortDate(p.createdAt);
      const bucket = ensureDay(day);
      bucket.participations += 1;
    }

    const sorted = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
    return sorted.slice(-14);
  }, [interactions, participants]);

  // 2. Geographic breakdown (Interactions vs Participants)
  const countryStats = useMemo(() => {
    const map = new Map<string, number>();
    if (geoMode === 'interactions') {
      for (const evt of interactions) {
        const key = evt.country && evt.country.trim() ? evt.country.trim() : 'Non détecté';
        map.set(key, (map.get(key) || 0) + 1);
      }
    } else {
      for (const p of participants) {
        const key = p.europeanCountry || 'Non renseigné';
        map.set(key, (map.get(key) || 0) + 1);
      }
    }
    const list = Array.from(map.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count);
    const total = list.reduce((acc, item) => acc + item.count, 0);
    return { items: list.slice(0, 8), total };
  }, [geoMode, interactions, participants]);

  // 3. Interaction type funnel / breakdown
  const interactionBreakdown = useMemo(() => {
    const counts = new Map<InteractionEventType, number>();
    (Object.keys(EVENT_TYPE_LABELS) as InteractionEventType[]).forEach((k) => counts.set(k, 0));
    for (const evt of interactions) {
      counts.set(evt.eventType, (counts.get(evt.eventType) || 0) + 1);
    }
    const items = (Object.keys(EVENT_TYPE_LABELS) as InteractionEventType[]).map((type) => ({
      type,
      label: EVENT_TYPE_LABELS[type],
      color: EVENT_TYPE_COLORS[type],
      count: counts.get(type) || 0,
    }));
    const maxCount = Math.max(1, ...items.map((i) => i.count));
    return { items, maxCount };
  }, [interactions]);

  // 4. Device breakdown (Mobile vs Ordinateur)
  const deviceStats = useMemo(() => {
    let mobile = 0;
    let desktop = 0;
    for (const evt of interactions) {
      if (evt.deviceType === 'Mobile') mobile += 1;
      else desktop += 1;
    }
    const total = mobile + desktop;
    const mobilePct = total > 0 ? Math.round((mobile / total) * 100) : 0;
    const desktopPct = total > 0 ? 100 - mobilePct : 0;
    return { mobile, desktop, total, mobilePct, desktopPct };
  }, [interactions]);

  // 5. 8 Mystery Boxes performance
  const boxPerformance = useMemo(() => {
    const stats = Array.from({ length: 8 }, (_, idx) => ({
      boxNumber: idx + 1,
      opens: 0,
      wins: 0,
    }));
    for (const r of results) {
      if (r.boxNumber >= 1 && r.boxNumber <= 8) {
        stats[r.boxNumber - 1].opens += 1;
        if (r.won) stats[r.boxNumber - 1].wins += 1;
      }
    }
    const maxOpens = Math.max(1, ...stats.map((s) => s.opens));
    return { stats, maxOpens };
  }, [results]);

  // SVG chart dimensions
  const svgW = 640;
  const svgH = 220;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxDailyVal = useMemo(() => {
    const highest = Math.max(
      1,
      ...dailySeries.flatMap((d) => [d.views, d.whatsapp, d.participations]),
    );
    return Math.ceil(highest * 1.15);
  }, [dailySeries]);

  const getCoord = (idx: number, val: number) => {
    const x =
      dailySeries.length <= 1
        ? padL + plotW / 2
        : padL + (idx / (dailySeries.length - 1)) * plotW;
    const y = padT + plotH - (val / maxDailyVal) * plotH;
    return { x, y };
  };

  const buildPolyline = (accessor: (d: (typeof dailySeries)[number]) => number) => {
    if (dailySeries.length === 0) return '';
    if (dailySeries.length === 1) {
      const pt = getCoord(0, accessor(dailySeries[0]));
      return `${padL},${pt.y} ${padL + plotW},${pt.y}`;
    }
    return dailySeries
      .map((d, i) => {
        const { x, y } = getCoord(i, accessor(d));
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const buildAreaPath = (accessor: (d: (typeof dailySeries)[number]) => number) => {
    if (dailySeries.length === 0) return '';
    const baselineY = padT + plotH;
    if (dailySeries.length === 1) {
      const pt = getCoord(0, accessor(dailySeries[0]));
      return `M ${padL},${baselineY} L ${padL},${pt.y} L ${padL + plotW},${pt.y} L ${padL + plotW},${baselineY} Z`;
    }
    const pts = dailySeries.map((d, i) => getCoord(i, accessor(d)));
    const first = pts[0];
    const last = pts[pts.length - 1];
    const lineSegs = pts.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    return `M ${first.x.toFixed(1)},${baselineY} ${lineSegs} L ${last.x.toFixed(1)},${baselineY} Z`;
  };

  // Donut stroke math
  const donutRadius = 52;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const mobileArc =
    deviceStats.total > 0 ? (deviceStats.mobile / deviceStats.total) * donutCircumference : 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Daily activity curve + Interaction types funnel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#061529]">
                Évolution des vues et interactions
              </h2>
              <p className="text-xs text-slate-500">
                Activité quotidienne sur les 14 derniers jours enregistrés
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0F4C81]" />
                Vues
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                Clics WhatsApp
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D4AF37]" />
                Participations
              </span>
            </div>
          </div>

          {dailySeries.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              Aucune donnée d’activité enregistrée pour le moment.
            </div>
          ) : (
            <div className="relative">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-56 overflow-visible select-none"
                role="img"
                aria-label="Graphique quotidien des vues, clics WhatsApp et participations"
              >
                <defs>
                  <linearGradient id="ebsViewsArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0F4C81" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#0F4C81" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = padT + plotH * (1 - ratio);
                  const tickVal = Math.round(maxDailyVal * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padL - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono-tabular"
                      >
                        {tickVal}
                      </text>
                    </g>
                  );
                })}

                <path d={buildAreaPath((d) => d.views)} fill="url(#ebsViewsArea)" />

                <polyline
                  fill="none"
                  stroke="#0F4C81"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={buildPolyline((d) => d.views)}
                />
                <polyline
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={buildPolyline((d) => d.whatsapp)}
                />
                <polyline
                  fill="none"
                  stroke="#D4AF37"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={buildPolyline((d) => d.participations)}
                />

                {dailySeries.map((d, idx) => {
                  const vPt = getCoord(idx, d.views);
                  const wPt = getCoord(idx, d.whatsapp);
                  const pPt = getCoord(idx, d.participations);
                  const isHovered = hoveredDayIndex === idx;
                  const showLabel =
                    dailySeries.length <= 7 ||
                    idx === 0 ||
                    idx === dailySeries.length - 1 ||
                    idx % 2 === 0;

                  return (
                    <g
                      key={d.date}
                      onMouseEnter={() => setHoveredDayIndex(idx)}
                      onMouseLeave={() => setHoveredDayIndex(null)}
                      className="cursor-pointer"
                    >
                      {isHovered && (
                        <line
                          x1={vPt.x}
                          y1={padT}
                          x2={vPt.x}
                          y2={padT + plotH}
                          stroke="#94A3B8"
                          strokeWidth="1"
                          strokeDasharray="2 2"
                        />
                      )}
                      <circle cx={vPt.x} cy={vPt.y} r={isHovered ? 5 : 3.2} fill="#0F4C81" />
                      <circle cx={wPt.x} cy={wPt.y} r={isHovered ? 5 : 3.2} fill="#16A34A" />
                      <circle cx={pPt.x} cy={pPt.y} r={isHovered ? 5 : 3.2} fill="#D4AF37" />
                      <rect
                        x={vPt.x - 16}
                        y={padT}
                        width={32}
                        height={plotH}
                        fill="transparent"
                      />
                      {showLabel && (
                        <text
                          x={vPt.x}
                          y={svgH - 6}
                          textAnchor="middle"
                          className="fill-slate-500 text-[10px] font-mono-tabular"
                        >
                          {formatFrenchDay(d.date)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {hoveredDayIndex !== null && dailySeries[hoveredDayIndex] && (
                <div className="mt-2 px-3 py-2 rounded-lg bg-[#061529] text-white text-xs flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono-tabular font-semibold text-[#F5C542]">
                    {dailySeries[hoveredDayIndex].date}
                  </span>
                  <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
                    <span>Vues : {dailySeries[hoveredDayIndex].views}</span>
                    <span>WhatsApp : {dailySeries[hoveredDayIndex].whatsapp}</span>
                    <span>Participations : {dailySeries[hoveredDayIndex].participations}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Interaction Funnel */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-display text-lg font-bold text-[#061529]">
              Interactions par canal &amp; action
            </h2>
            <p className="text-xs text-slate-500">
              Volume cumulé de chaque action suivie sur l’application
            </p>
          </div>

          <div className="space-y-3">
            {interactionBreakdown.items.map((item) => {
              const pct = Math.round((item.count / interactionBreakdown.maxCount) * 100);
              return (
                <div key={item.type} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-mono-tabular font-semibold text-[#061529]">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${item.count > 0 ? Math.max(4, pct) : 0}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 2: Geographic Country Chart + Device Donut + 8 Mystery Boxes Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Geographic Breakdown */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#061529]">
                Répartition par pays
              </h2>
              <p className="text-xs text-slate-500">Top des pays détectés ou déclarés</p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
              <button
                type="button"
                onClick={() => setGeoMode('interactions')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  geoMode === 'interactions'
                    ? 'bg-[#061529] text-white'
                    : 'text-slate-600 hover:text-[#061529]'
                }`}
              >
                Interactions
              </button>
              <button
                type="button"
                onClick={() => setGeoMode('participants')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  geoMode === 'participants'
                    ? 'bg-[#061529] text-white'
                    : 'text-slate-600 hover:text-[#061529]'
                }`}
              >
                Participants
              </button>
            </div>
          </div>

          {countryStats.items.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Aucune donnée géographique disponible pour ce mode.
            </p>
          ) : (
            <div className="space-y-3">
              {countryStats.items.map((item) => {
                const pct = Math.round((item.count / Math.max(1, countryStats.total)) * 100);
                return (
                  <div key={item.country} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium text-slate-700">
                      <span className="truncate pr-2">{item.country}</span>
                      <span className="font-mono-tabular shrink-0 text-[#061529]">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0F4C81] rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Device Donut */}
        <section className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#061529]">Appareils utilisés</h2>
            <p className="text-xs text-slate-500">Mobile vs Ordinateur</p>
          </div>

          <div className="flex flex-col items-center justify-center my-4">
            <div className="relative w-36 h-36">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={donutRadius}
                  fill="none"
                  stroke={deviceStats.total > 0 ? '#D4AF37' : '#E2E8F0'}
                  strokeWidth="18"
                />
                {deviceStats.total > 0 && (
                  <circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="#0F4C81"
                    strokeWidth="18"
                    strokeDasharray={`${mobileArc} ${donutCircumference}`}
                    strokeLinecap="butt"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono-tabular text-xl font-bold text-[#061529]">
                  {deviceStats.total}
                </span>
                <span className="text-[11px] text-slate-500">actions</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0F4C81]" />
                Mobile
              </span>
              <span className="font-mono-tabular font-semibold text-[#061529]">
                {deviceStats.mobile} ({deviceStats.mobilePct}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D4AF37]" />
                Ordinateur
              </span>
              <span className="font-mono-tabular font-semibold text-[#061529]">
                {deviceStats.desktop} ({deviceStats.desktopPct}%)
              </span>
            </div>
          </div>
        </section>

        {/* 8 Mystery Boxes Performance */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#061529]">
                Popularité des 8 Boîtes
              </h2>
              <p className="text-xs text-slate-500">Ouvertures vs gains par boîte</p>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0F4C81]" />
                Ouvertures
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#16A34A]" />
                Gains
              </span>
            </div>
          </div>

          <div className="grid grid-cols-8 gap-2 items-end h-44 pt-4 border-b border-slate-200 pb-2">
            {boxPerformance.stats.map((b) => {
              const totalH =
                b.opens > 0 ? Math.max(10, Math.round((b.opens / boxPerformance.maxOpens) * 100)) : 0;
              const winH =
                b.wins > 0 ? Math.max(8, Math.round((b.wins / boxPerformance.maxOpens) * 100)) : 0;
              const active = hoveredBoxNum === b.boxNumber;
              return (
                <div
                  key={b.boxNumber}
                  onMouseEnter={() => setHoveredBoxNum(b.boxNumber)}
                  onMouseLeave={() => setHoveredBoxNum(null)}
                  className="flex flex-col items-center justify-end h-full gap-1 cursor-pointer"
                >
                  <span className="text-[10px] font-mono-tabular text-slate-500">
                    {b.opens}
                  </span>
                  <div className="w-full flex items-end justify-center gap-0.5 h-28">
                    <div
                      className={`w-2.5 sm:w-3 rounded-t transition-all ${
                        active ? 'bg-[#061529]' : 'bg-[#0F4C81]'
                      }`}
                      style={{ height: `${totalH}%` }}
                      title={`Boîte N° ${b.boxNumber} : ${b.opens} ouverture(s)`}
                    />
                    <div
                      className="w-2 sm:w-2.5 rounded-t bg-[#16A34A] transition-all"
                      style={{ height: `${winH}%` }}
                      title={`Boîte N° ${b.boxNumber} : ${b.wins} gain(s)`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-8 gap-2 pt-1.5 text-center text-[11px] font-mono-tabular font-semibold text-slate-600">
            {boxPerformance.stats.map((b) => (
              <span key={b.boxNumber}>N°{b.boxNumber}</span>
            ))}
          </div>

          <div className="mt-3 text-xs text-slate-500 min-h-[1.25rem]">
            {hoveredBoxNum !== null ? (
              <span className="font-medium text-[#061529] font-mono-tabular">
                Boîte N° {hoveredBoxNum} :{' '}
                {boxPerformance.stats[hoveredBoxNum - 1].opens} ouverture(s) ·{' '}
                {boxPerformance.stats[hoveredBoxNum - 1].wins} gagnant(s)
              </span>
            ) : (
              <span>Survolez une colonne pour voir le détail d’une boîte.</span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
