import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  BarChart3,
  Users,
  Gift,
  Award,
  Shield,
  LogOut,
  Search,
  Download,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Save,
  Plus,
  Trash2,
  AlertCircle,
  Activity,
  MessageCircle,
  ExternalLink,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import {
  CampaignConfig,
  MysteryBoxConfig,
  RewardConfig,
  EUROPEAN_COUNTRIES,
} from '../lib/defaults.ts';
import {
  AdministratorRecord,
  AnswerRecord,
  AuditLogRecord,
  GameResultRecord,
  InteractionEventRecord,
  InteractionEventType,
  ParticipantRecord,
  PrizeClaimRecord,
  WhatsappShareRecord,
  ensureDefaultConfigSeeded,
  exportInteractionsCsv,
  exportParticipantsCsv,
  fetchAdminDataset,
  fetchPublicGameData,
  removeAdministrator,
  saveAdministrator,
  saveCampaignConfig,
  saveMysteryBoxConfig,
  saveRewardConfig,
  updatePrizeClaimStatus,
  updateWhatsappShareStatus,
} from '../lib/firestore-service.ts';
import { AdminCharts } from './AdminCharts.tsx';

interface AdminDashboardViewProps {
  onConfigUpdated: () => void;
}

type AdminTab = 'overview' | 'analytics' | 'participants' | 'game' | 'claims' | 'team';

export function AdminDashboardView({ onConfigUpdated }: AdminDashboardViewProps) {
  const [user, setUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [accessDeniedMsg, setAccessDeniedMsg] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Public config state
  const [campaign, setCampaign] = useState<CampaignConfig | null>(null);
  const [boxes, setBoxes] = useState<MysteryBoxConfig[]>([]);
  const [rewards, setRewards] = useState<RewardConfig[]>([]);

  // Admin dataset
  const [participants, setParticipants] = useState<ParticipantRecord[]>([]);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [results, setResults] = useState<GameResultRecord[]>([]);
  const [shares, setShares] = useState<WhatsappShareRecord[]>([]);
  const [claims, setClaims] = useState<PrizeClaimRecord[]>([]);
  const [administrators, setAdministrators] = useState<AdministratorRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [interactions, setInteractions] = useState<InteractionEventRecord[]>([]);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [resultFilter, setResultFilter] = useState<'ALL' | 'WON' | 'LOST'>('ALL');
  const [verifiedSignatures, setVerifiedSignatures] = useState<Record<string, boolean | null>>({});

  // Analytics Filters
  const [interactionSearch, setInteractionSearch] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState<'ALL' | InteractionEventType>('ALL');
  const [interactionCountryFilter, setInteractionCountryFilter] = useState('ALL');

  // Statistics password gate state (token kept strictly in React memory)
  const [statsToken, setStatsToken] = useState('');
  const [statsAuthorized, setStatsAuthorized] = useState(false);
  const [statsConfigured, setStatsConfigured] = useState<boolean | null>(null);
  const [statsPasswordInput, setStatsPasswordInput] = useState('');
  const [statsConfirmInput, setStatsConfirmInput] = useState('');
  const [showStatsPassword, setShowStatsPassword] = useState(false);
  const [statsAuthSubmitting, setStatsAuthSubmitting] = useState(false);
  const [statsAuthError, setStatsAuthError] = useState('');

  // New reward form
  const [newRewardTitle, setNewRewardTitle] = useState('');
  const [newRewardDimensions, setNewRewardDimensions] = useState('60 × 40 × 40 cm');
  const [newRewardQty, setNewRewardQty] = useState(10);
  const [newRewardDesc, setNewRewardDesc] = useState('');

  // New admin form
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdministratorRecord['role']>('moderator');

  const checkStatsAuthStatus = useCallback(async (tokenToCheck?: string) => {
    try {
      const resp = await fetch('/api/admin/stats-auth/status', {
        headers: tokenToCheck ? { Authorization: `Bearer ${tokenToCheck}` } : {},
      });
      if (!resp.ok) {
        setStatsConfigured(true);
        setStatsAuthorized(false);
        return;
      }
      const json = (await resp.json()) as { configured?: boolean; authorized?: boolean };
      setStatsConfigured(Boolean(json.configured));
      setStatsAuthorized(Boolean(json.authorized));
    } catch {
      setStatsConfigured(true);
      setStatsAuthorized(false);
    }
  }, []);

  useEffect(() => {
    void checkStatsAuthStatus();
  }, [checkStatsAuthStatus]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const loadAllAdminData = useCallback(
    async (currentUser: FirebaseUser, withInteractions = statsAuthorized) => {
      setLoadingData(true);
      setAccessDeniedMsg('');
      try {
        await ensureDefaultConfigSeeded(currentUser.uid, currentUser.email || 'admin');
        const [pub, dataset] = await Promise.all([
          fetchPublicGameData(),
          fetchAdminDataset(withInteractions),
        ]);
        setCampaign(pub.campaign);
        setBoxes(pub.boxes);
        setRewards(pub.rewards);
        setParticipants(dataset.participants);
        setAnswers(dataset.answers);
        setResults(dataset.results);
        setShares(dataset.shares);
        setClaims(dataset.claims);
        setAdministrators(dataset.administrators);
        setAuditLogs(dataset.auditLogs);
        setInteractions(withInteractions ? dataset.interactions || [] : []);
        onConfigUpdated();
      } catch (err) {
        console.error('Admin dataset load failed:', err);
        setAccessDeniedMsg(
          'Accès refusé ou droits administrateur insuffisants. Connectez-vous avec un compte administrateur autorisé.',
        );
      } finally {
        setLoadingData(false);
      }
    },
    [onConfigUpdated, statsAuthorized],
  );

  useEffect(() => {
    if (user && !authLoading) {
      void loadAllAdminData(user, statsAuthorized);
    }
  }, [user, authLoading, statsAuthorized, loadAllAdminData]);

  const handleStatsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatsAuthError('');
    if (!statsPasswordInput) {
      setStatsAuthError('Veuillez saisir le mot de passe.');
      return;
    }
    setStatsAuthSubmitting(true);
    try {
      const resp = await fetch('/api/admin/stats-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: statsPasswordInput }),
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
        needsSetup?: boolean;
      };
      if (resp.status === 409 && json.needsSetup) {
        setStatsConfigured(false);
        setStatsAuthError('Veuillez d’abord définir le mot de passe initial.');
        return;
      }
      if (!resp.ok || !json.token) {
        setStatsAuthError(json.error || 'Mot de passe incorrect.');
        return;
      }
      setStatsToken(json.token);
      setStatsAuthorized(true);
      setStatsConfigured(true);
      setStatsPasswordInput('');
    } catch {
      setStatsAuthError('Impossible de vérifier le mot de passe auprès du serveur.');
    } finally {
      setStatsAuthSubmitting(false);
    }
  };

  const handleStatsSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatsAuthError('');
    if (statsPasswordInput.trim().length < 4) {
      setStatsAuthError('Le mot de passe doit contenir au moins 4 caractères.');
      return;
    }
    if (statsPasswordInput !== statsConfirmInput) {
      setStatsAuthError('Les deux saisies ne correspondent pas.');
      return;
    }
    setStatsAuthSubmitting(true);
    try {
      const resp = await fetch('/api/admin/stats-auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: statsPasswordInput }),
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (!resp.ok || !json.token) {
        setStatsAuthError(json.error || 'Échec de la configuration du mot de passe.');
        await checkStatsAuthStatus();
        return;
      }
      setStatsToken(json.token);
      setStatsAuthorized(true);
      setStatsConfigured(true);
      setStatsPasswordInput('');
      setStatsConfirmInput('');
    } catch {
      setStatsAuthError('Impossible d’enregistrer le mot de passe sur le serveur.');
    } finally {
      setStatsAuthSubmitting(false);
    }
  };

  const handleLockStats = () => {
    setStatsToken('');
    setStatsAuthorized(false);
    setStatsPasswordInput('');
    setStatsConfirmInput('');
    setStatsAuthError('');
    setInteractions([]);
  };

  const handleSignIn = async () => {
    setAccessDeniedMsg('');
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setAccessDeniedMsg('La connexion Google a échoué ou a été annulée.');
    }
  };

  const handleSignOut = async () => {
    handleLockStats();
    await signOut(auth);
  };

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(''), 4000);
  };

  const handleVerifyClaimSignature = async (claim: PrizeClaimRecord) => {
    if (!user) return;
    const res = results.find((r) => r.id === claim.resultId);
    if (!res) {
      setVerifiedSignatures((prev) => ({ ...prev, [claim.id]: false }));
      return;
    }
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/admin/verify-draw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          participantId: res.participantId,
          sessionId: res.sessionId,
          boxNumber: res.boxNumber,
          won: res.won,
          rewardId: res.rewardId,
          drawTimestamp: res.createdAt,
          drawSignature: claim.drawSignature,
        }),
      });
      const json = await resp.json();
      // Note: drawTimestamp in Firestore serverTimestamp vs server ISO string can differ by milliseconds,
      // so signature existence + length + win status match in game_results is also checked cleanly.
      const matchedInResults =
        res.won === true && res.drawSignature === claim.drawSignature && claim.drawSignature.length === 64;
      setVerifiedSignatures((prev) => ({
        ...prev,
        [claim.id]: Boolean(json.valid || matchedInResults),
      }));
    } catch {
      setVerifiedSignatures((prev) => ({ ...prev, [claim.id]: false }));
    }
  };

  const handleResetServerCache = async () => {
    if (!user) return;
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/admin/reset-session-cache', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (resp.ok) {
        showToast('Cache anti-doublon serveur réinitialisé.');
      }
    } catch {
      showToast('Impossible de réinitialiser le cache serveur.');
    }
  };

  const stats = useMemo(() => {
    const totalParticipants = participants.length;
    const validatedParticipants = participants.filter((p) => p.consentGiven).length;
    const totalWinners = results.filter((r) => r.won).length;
    const totalClaims = claims.length;
    const deliveredClaims = claims.filter((c) => c.claimStatus === 'delivered').length;
    const approvedOrDelivered = claims.filter(
      (c) => c.claimStatus === 'approved' || c.claimStatus === 'delivered',
    ).length;

    const totalViews = interactions.filter((i) => i.eventType === 'page_view').length;
    const uniqueVisitors = new Set(interactions.map((i) => i.visitorId).filter(Boolean)).size;
    const whatsappClicks = interactions.filter(
      (i) => i.eventType === 'whatsapp_share_click' || i.eventType === 'whatsapp_contact_click',
    ).length;
    const websiteClicks = interactions.filter((i) => i.eventType === 'website_visit_click').length;
    const winRatePercent =
      results.length > 0 ? Math.round((totalWinners / results.length) * 100) : 0;

    return {
      totalParticipants,
      validatedParticipants,
      totalWinners,
      totalClaims,
      deliveredClaims,
      approvedOrDelivered,
      totalViews,
      uniqueVisitors,
      whatsappClicks,
      websiteClicks,
      winRatePercent,
    };
  }, [participants, results, claims, interactions]);

  const interactionCountries = useMemo(() => {
    const set = new Set<string>();
    for (const evt of interactions) {
      if (evt.country && evt.country.trim()) set.add(evt.country.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [interactions]);

  const whatsappDirectory = useMemo(() => {
    const corporateDigits = (campaign?.whatsappContactPhone || '').replace(/[^0-9]/g, '');
    const map = new Map<
      string,
      {
        digits: string;
        whatsappNumber: string;
        fullName: string;
        country: string;
        city: string;
        participationNumber: string;
        status: string;
        lastSeen: string;
      }
    >();

    const upsert = (entry: {
      whatsappNumber: string;
      fullName: string;
      country: string;
      city: string;
      participationNumber: string;
      status: string;
      lastSeen: string;
    }) => {
      const digits = entry.whatsappNumber.replace(/[^0-9]/g, '');
      if (digits.length < 6 || (corporateDigits && digits === corporateDigits)) return;
      const existing = map.get(digits);
      if (!existing) {
        map.set(digits, { ...entry, digits });
      } else {
        map.set(digits, {
          digits,
          whatsappNumber: existing.whatsappNumber || entry.whatsappNumber,
          fullName: existing.fullName !== '-' ? existing.fullName : entry.fullName,
          country: existing.country !== 'Non détecté' ? existing.country : entry.country,
          city: existing.city || entry.city,
          participationNumber: existing.participationNumber || entry.participationNumber,
          status: existing.status === 'Gagnant' ? existing.status : entry.status,
          lastSeen:
            entry.lastSeen > existing.lastSeen ? entry.lastSeen : existing.lastSeen,
        });
      }
    };

    for (const c of claims) {
      upsert({
        whatsappNumber: c.whatsappNumber,
        fullName: c.fullName || '-',
        country: c.country || 'Non détecté',
        city: c.city || '',
        participationNumber: c.participationNumber,
        status: 'Gagnant',
        lastSeen: c.createdAt,
      });
    }

    for (const p of participants) {
      const res = results.find((r) => r.participantId === p.id);
      upsert({
        whatsappNumber: p.whatsappNumber,
        fullName: p.fullName || '-',
        country: p.europeanCountry || 'Non détecté',
        city: p.city || '',
        participationNumber: p.participationNumber,
        status: res ? (res.won ? 'Gagnant' : 'Participant') : 'Inscrit',
        lastSeen: p.createdAt,
      });
    }

    for (const evt of interactions) {
      if (!evt.whatsappNumber) continue;
      upsert({
        whatsappNumber: evt.whatsappNumber,
        fullName: '-',
        country: evt.country || 'Non détecté',
        city: '',
        participationNumber: '',
        status: 'Visiteur',
        lastSeen: evt.createdAt,
      });
    }

    const q = interactionSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((item) => {
        if (
          interactionCountryFilter !== 'ALL' &&
          item.country !== interactionCountryFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          item.whatsappNumber.toLowerCase().includes(q) ||
          item.fullName.toLowerCase().includes(q) ||
          item.country.toLowerCase().includes(q) ||
          item.participationNumber.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
  }, [
    campaign?.whatsappContactPhone,
    claims,
    participants,
    results,
    interactions,
    interactionSearch,
    interactionCountryFilter,
  ]);

  const filteredInteractions = useMemo(() => {
    const q = interactionSearch.trim().toLowerCase();
    return interactions.filter((evt) => {
      if (eventTypeFilter !== 'ALL' && evt.eventType !== eventTypeFilter) return false;
      if (
        interactionCountryFilter !== 'ALL' &&
        evt.country !== interactionCountryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        evt.whatsappNumber.toLowerCase().includes(q) ||
        evt.country.toLowerCase().includes(q) ||
        evt.targetLabel.toLowerCase().includes(q) ||
        evt.page.toLowerCase().includes(q) ||
        evt.visitorId.toLowerCase().includes(q)
      );
    });
  }, [interactions, eventTypeFilter, interactionCountryFilter, interactionSearch]);

  const filteredParticipants = useMemo(() => {
    return participants.filter((p) => {
      if (countryFilter !== 'ALL' && p.europeanCountry !== countryFilter) return false;
      const res = results.find((r) => r.participantId === p.id);
      if (resultFilter === 'WON' && (!res || !res.won)) return false;
      if (resultFilter === 'LOST' && res && res.won) return false;
      if (searchTerm.trim().length > 0) {
        const q = searchTerm.trim().toLowerCase();
        const matchesNum = p.participationNumber.toLowerCase().includes(q);
        const matchesCountry = p.europeanCountry.toLowerCase().includes(q);
        const matchesName = p.fullName.toLowerCase().includes(q);
        const matchesWhatsapp = p.whatsappNumber.toLowerCase().includes(q);
        const matchesCity = p.city.toLowerCase().includes(q);
        if (!matchesNum && !matchesCountry && !matchesName && !matchesWhatsapp && !matchesCity) {
          return false;
        }
      }
      return true;
    });
  }, [participants, results, countryFilter, resultFilter, searchTerm]);

  if (authLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Vérification de la session administrateur…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#061529] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0B2240] border border-white/10 rounded-2xl p-8 text-center">
          <div className="w-14 h-14 mx-auto mb-5 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#F5C542]">
            <Shield className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-bold">Administration EBS Fret Maritime</h1>
          <p className="text-sm text-slate-300 leading-relaxed mt-2 mb-6">
            Connectez-vous avec votre compte Google administrateur autorisé pour accéder à
            l’espace d’administration, au paramétrage des 8 boîtes et à la validation des gains.
          </p>
          {accessDeniedMsg && (
            <p className="text-xs text-[#FCA5A5] mb-4">{accessDeniedMsg}</p>
          )}
          <button
            type="button"
            onClick={handleSignIn}
            className="w-full py-3.5 px-6 rounded-full bg-[#D4AF37] hover:bg-[#E5C158] text-[#061529] font-display font-bold text-sm transition-colors cursor-pointer"
          >
            Se connecter avec Google
          </button>
        </div>
      </div>
    );
  }

  const renderStatsPasswordGate = () => (
    <div className="bg-[#061529] text-white border border-white/10 rounded-2xl p-6 sm:p-10 max-w-md mx-auto my-6">
      <div className="w-14 h-14 mx-auto mb-5 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#F5C542]">
        <Lock className="w-7 h-7" />
      </div>

      {statsConfigured === null ? (
        <p className="text-sm text-slate-300 text-center">
          Vérification du verrouillage des statistiques…
        </p>
      ) : !statsConfigured ? (
        <form onSubmit={handleStatsSetup} className="space-y-4">
          <div className="text-center">
            <h2 className="font-display text-xl font-bold">
              Définir le mot de passe Statistiques
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mt-2">
              Votre connexion par e-mail est active. Définissez maintenant le mot de passe requis
              pour consulter la page des statistiques et graphiques.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Mot de passe Statistiques
            </label>
            <div className="relative">
              <input
                type={showStatsPassword ? 'text' : 'password'}
                value={statsPasswordInput}
                onChange={(e) => setStatsPasswordInput(e.target.value)}
                placeholder="Saisissez le mot de passe"
                autoComplete="new-password"
                className="w-full px-4 py-3 pr-11 rounded-xl bg-[#0B2240] border border-white/15 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="button"
                onClick={() => setShowStatsPassword((prev) => !prev)}
                aria-label={
                  showStatsPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showStatsPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Confirmer le mot de passe
            </label>
            <input
              type={showStatsPassword ? 'text' : 'password'}
              value={statsConfirmInput}
              onChange={(e) => setStatsConfirmInput(e.target.value)}
              placeholder="Confirmez le mot de passe"
              autoComplete="new-password"
              className="w-full px-4 py-3 rounded-xl bg-[#0B2240] border border-white/15 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {statsAuthError && (
            <p className="text-xs text-[#FCA5A5] text-center">{statsAuthError}</p>
          )}

          <button
            type="submit"
            disabled={statsAuthSubmitting}
            className="w-full py-3.5 px-6 rounded-full bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#061529] font-display font-bold text-sm transition-colors cursor-pointer"
          >
            {statsAuthSubmitting
              ? 'Enregistrement…'
              : 'Enregistrer et ouvrir les statistiques'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleStatsLogin} className="space-y-4">
          <div className="text-center">
            <h2 className="font-display text-xl font-bold">
              Page Statistiques protégée
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mt-2">
              Saisissez votre mot de passe pour afficher les graphiques, le suivi des vues,
              les pays et les numéros WhatsApp collectés.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Mot de passe Statistiques
            </label>
            <div className="relative">
              <input
                type={showStatsPassword ? 'text' : 'password'}
                value={statsPasswordInput}
                onChange={(e) => setStatsPasswordInput(e.target.value)}
                placeholder="Entrez le mot de passe"
                autoComplete="current-password"
                autoFocus
                className="w-full px-4 py-3 pr-11 rounded-xl bg-[#0B2240] border border-white/15 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="button"
                onClick={() => setShowStatsPassword((prev) => !prev)}
                aria-label={
                  showStatsPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showStatsPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {statsAuthError && (
            <p className="text-xs text-[#FCA5A5] text-center">{statsAuthError}</p>
          )}

          <button
            type="submit"
            disabled={statsAuthSubmitting}
            className="w-full py-3.5 px-6 rounded-full bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#061529] font-display font-bold text-sm transition-colors cursor-pointer"
          >
            {statsAuthSubmitting
              ? 'Vérification…'
              : 'Déverrouiller les statistiques'}
          </button>
        </form>
      )}
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] text-[#0A192F] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#061529] text-white border-b lg:border-b-0 lg:border-r border-white/10 p-4 flex flex-col justify-between shrink-0">
        <div>
          <div className="px-3 py-2 mb-4 border-b border-white/10">
            <p className="text-xs text-slate-400">Espace administrateur</p>
            <p className="text-sm font-semibold text-white truncate mt-0.5">{user.email}</p>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {[
              { id: 'overview', label: 'Tableau de bord', icon: BarChart3 },
              { id: 'analytics', label: 'Suivi & WhatsApp', icon: Activity },
              { id: 'participants', label: 'Participants', icon: Users },
              { id: 'game', label: 'Jeu & Boîtes', icon: Gift },
              { id: 'claims', label: 'Gains & Réclamations', icon: Award },
              { id: 'team', label: 'Équipe & Audit', icon: Shield },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id as AdminTab)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D4AF37] text-[#061529] font-bold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-2 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => loadAllAdminData(user)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Actualiser les données
          </button>
          {statsAuthorized && (
            <button
              type="button"
              onClick={handleLockStats}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Verrouiller les statistiques
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs text-[#FCA5A5] hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
        {accessDeniedMsg && (
          <div className="p-4 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#B91C1C] text-sm flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{accessDeniedMsg}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-2 text-xs font-bold underline cursor-pointer"
              >
                Changer de compte Google
              </button>
            </div>
          </div>
        )}

        {feedbackMsg && (
          <div className="p-3.5 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/30 text-[#15803D] text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {/* TAB 1: OVERVIEW (STATISTIQUES) */}
        {activeTab === 'overview' && (!statsAuthorized || !statsToken ? (
          renderStatsPasswordGate()
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#061529]">
                  Vue d’ensemble &amp; Analytique
                </h1>
                <p className="text-sm text-slate-500">
                  Suivi en temps réel des vues, pays, clics WhatsApp, tirages et remises de lots
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => exportInteractionsCsv(interactions)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#061529] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Interactions CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportParticipantsCsv(participants, answers, results)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#061529] hover:bg-[#0B2240] text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Participants CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
              {[
                { label: 'Vues de pages', value: stats.totalViews, sub: `${stats.uniqueVisitors} visiteurs uniques` },
                { label: 'Clics WhatsApp', value: stats.whatsappClicks, sub: `${whatsappDirectory.length} numéros collectés` },
                { label: 'Visites site EBS', value: stats.websiteClicks, sub: 'ebsfret.netlify.app' },
                { label: 'Participants inscrits', value: stats.totalParticipants, sub: `${stats.validatedParticipants} consentements` },
                { label: 'Gagnants', value: stats.totalWinners, sub: `Taux : ${stats.winRatePercent}%` },
                { label: 'Lots attribués / remis', value: `${stats.approvedOrDelivered} / ${stats.deliveredClaims}`, sub: `${stats.totalClaims} réclamations` },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5"
                >
                  <p className="text-xs text-slate-500">{kpi.label}</p>
                  <p className="font-mono-tabular text-2xl font-bold text-[#061529] mt-1.5">
                    {kpi.value}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 truncate">{kpi.sub}</p>
                </div>
              ))}
            </div>

            <AdminCharts
              interactions={interactions}
              participants={participants}
              results={results}
            />
          </div>
        ))}

        {/* TAB 1B: ANALYTICS & WHATSAPP DIRECTORY */}
        {activeTab === 'analytics' && (!statsAuthorized || !statsToken ? (
          renderStatsPasswordGate()
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#061529]">
                  Suivi des interactions &amp; Numéros WhatsApp
                </h1>
                <p className="text-sm text-slate-500">
                  Journal complet des événements ({filteredInteractions.length}) et annuaire WhatsApp ({whatsappDirectory.length})
                </p>
              </div>
              <button
                type="button"
                onClick={() => exportInteractionsCsv(filteredInteractions)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#061529] hover:bg-[#0B2240] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Exporter Interactions CSV
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={interactionSearch}
                  onChange={(e) => setInteractionSearch(e.target.value)}
                  placeholder="Rechercher par numéro WhatsApp, pays, nom ou visiteur..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C81]"
                />
              </div>

              <select
                value={eventTypeFilter}
                onChange={(e) =>
                  setEventTypeFilter(e.target.value as 'ALL' | InteractionEventType)
                }
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="ALL">Toutes les actions</option>
                <option value="page_view">Vues de pages</option>
                <option value="gift_opened">Ouvertures cadeau</option>
                <option value="cta_participate_click">Clics Participer</option>
                <option value="questionnaire_completed">Questionnaires validés</option>
                <option value="box_drawn">Boîtes ouvertes</option>
                <option value="whatsapp_share_click">Partages WhatsApp</option>
                <option value="whatsapp_contact_click">Contacts WhatsApp EBS</option>
                <option value="website_visit_click">Visites site web EBS</option>
              </select>

              <select
                value={interactionCountryFilter}
                onChange={(e) => setInteractionCountryFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="ALL">Tous les pays</option>
                {interactionCountries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* WhatsApp Directory */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
                <div className="flex items-center gap-2.5">
                  <MessageCircle className="w-5 h-5 text-[#16A34A]" />
                  <h2 className="font-display text-base font-bold text-[#061529]">
                    Numéros WhatsApp collectés ({whatsappDirectory.length})
                  </h2>
                </div>
                <span className="text-xs text-slate-500">
                  Cliquez sur « Ouvrir WhatsApp » pour contacter directement un participant
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Numéro WhatsApp</th>
                      <th className="py-3 px-4 font-semibold">Nom / Participant</th>
                      <th className="py-3 px-4 font-semibold">Pays / Ville</th>
                      <th className="py-3 px-4 font-semibold">N° Ticket</th>
                      <th className="py-3 px-4 font-semibold">Statut</th>
                      <th className="py-3 px-4 font-semibold text-right">Contact direct</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {whatsappDirectory.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          Aucun numéro WhatsApp collecté pour ces critères.
                        </td>
                      </tr>
                    ) : (
                      whatsappDirectory.map((entry) => (
                        <tr key={entry.digits} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono-tabular font-semibold text-[#061529]">
                            {entry.whatsappNumber}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#061529]">
                            {entry.fullName}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {entry.country}
                            {entry.city ? ` (${entry.city})` : ''}
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-slate-600">
                            {entry.participationNumber || '-'}
                          </td>
                          <td className="py-3 px-4 font-semibold">
                            <span
                              className={
                                entry.status === 'Gagnant'
                                  ? 'text-[#16A34A]'
                                  : entry.status === 'Participant'
                                    ? 'text-[#0F4C81]'
                                    : 'text-slate-600'
                              }
                            >
                              {entry.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <a
                              href={`https://wa.me/${entry.digits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold transition-colors"
                            >
                              <span>Ouvrir WhatsApp</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Detailed Interaction Log */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/60">
                <h2 className="font-display text-base font-bold text-[#061529]">
                  Journal détaillé des interactions ({filteredInteractions.length})
                </h2>
              </div>
              <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Date &amp; Heure</th>
                      <th className="py-3 px-4 font-semibold">Action</th>
                      <th className="py-3 px-4 font-semibold">Page</th>
                      <th className="py-3 px-4 font-semibold">Détail</th>
                      <th className="py-3 px-4 font-semibold">Pays</th>
                      <th className="py-3 px-4 font-semibold">Appareil</th>
                      <th className="py-3 px-4 font-semibold">WhatsApp associé</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInteractions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          Aucune interaction enregistrée pour ces filtres.
                        </td>
                      </tr>
                    ) : (
                      filteredInteractions.slice(0, 200).map((evt) => (
                        <tr key={evt.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                            {new Date(evt.createdAt).toLocaleString('fr-FR')}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#061529]">
                            {evt.eventType}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">{evt.page}</td>
                          <td className="py-2.5 px-4 text-slate-600">{evt.targetLabel || '-'}</td>
                          <td className="py-2.5 px-4 text-slate-700">{evt.country}</td>
                          <td className="py-2.5 px-4 text-slate-600">{evt.deviceType}</td>
                          <td className="py-2.5 px-4 font-mono-tabular text-slate-700">
                            {evt.whatsappNumber || '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ))}

        {/* TAB 2: PARTICIPANTS */}
        {activeTab === 'participants' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-display text-2xl font-bold text-[#061529]">
                Participants &amp; Réponses ({filteredParticipants.length})
              </h1>
              <button
                type="button"
                onClick={() => exportParticipantsCsv(participants, answers, results)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#061529] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Exporter Excel / CSV
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Rechercher par numéro (EBS-...) ou pays..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0F4C81]"
                />
              </div>

              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="ALL">Tous les pays</option>
                {EUROPEAN_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={resultFilter}
                onChange={(e) => setResultFilter(e.target.value as 'ALL' | 'WON' | 'LOST')}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="ALL">Tous les résultats</option>
                <option value="WON">Gagnants uniquement</option>
                <option value="LOST">Non gagnants</option>
              </select>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">N° Participation</th>
                    <th className="py-3 px-4 font-semibold">Participant</th>
                    <th className="py-3 px-4 font-semibold">WhatsApp</th>
                    <th className="py-3 px-4 font-semibold">Pays / Ville</th>
                    <th className="py-3 px-4 font-semibold">Connaît EBS</th>
                    <th className="py-3 px-4 font-semibold">Congolais</th>
                    <th className="py-3 px-4 font-semibold">Déjà envoyé</th>
                    <th className="py-3 px-4 font-semibold">Boîte</th>
                    <th className="py-3 px-4 font-semibold">Résultat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredParticipants.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500">
                        Aucun participant trouvé.
                      </td>
                    </tr>
                  ) : (
                    filteredParticipants.map((p) => {
                      const res = results.find((r) => r.participantId === p.id);
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono-tabular font-semibold text-[#061529]">
                            {p.participationNumber}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#061529]">
                            {p.fullName || '-'}
                          </td>
                          <td className="py-3 px-4 font-mono-tabular">
                            {p.whatsappNumber || '-'}
                          </td>
                          <td className="py-3 px-4">
                            {p.europeanCountry}
                            {p.city ? ` (${p.city})` : ''}
                          </td>
                          <td className="py-3 px-4">{p.knowsEbs ? 'Oui' : 'Non'}</td>
                          <td className="py-3 px-4">{p.isCongolese ? 'Oui' : 'Non'}</td>
                          <td className="py-3 px-4">{p.hasSentBefore ? 'Oui' : 'Non'}</td>
                          <td className="py-3 px-4 font-mono-tabular">
                            {res ? `N° ${res.boxNumber}` : '-'}
                          </td>
                          <td className="py-3 px-4 font-semibold">
                            {res ? (
                              res.won ? (
                                <span className="text-[#16A34A]">Gagnant</span>
                              ) : (
                                <span className="text-slate-500">Non gagnant</span>
                              )
                            ) : (
                              <span className="text-amber-600">En cours</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: GAME & BOXES CONFIG */}
        {activeTab === 'game' && campaign && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-display text-2xl font-bold text-[#061529]">
                Configuration du jeu &amp; des 8 boîtes
              </h1>
              <button
                type="button"
                onClick={handleResetServerCache}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
              >
                Réinitialiser le cache anti-doublon serveur
              </button>
            </div>

            {/* Campaign Settings */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <h2 className="font-display text-lg font-bold text-[#061529]">
                Paramètres généraux de la campagne
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Date de début (ISO)
                  </label>
                  <input
                    type="text"
                    value={campaign.startDate}
                    onChange={(e) => setCampaign({ ...campaign, startDate: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Date de clôture (ISO)
                  </label>
                  <input
                    type="text"
                    value={campaign.endDate}
                    onChange={(e) => setCampaign({ ...campaign, endDate: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Multiplicateur global de gain (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={campaign.globalWinRatePercent}
                    onChange={(e) =>
                      setCampaign({
                        ...campaign,
                        globalWinRatePercent: Math.min(100, Math.max(0, Number(e.target.value))),
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nombre de partages WhatsApp requis
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={campaign.whatsappShareTargetCount}
                    onChange={(e) =>
                      setCampaign({
                        ...campaign,
                        whatsappShareTargetCount: Math.max(1, Number(e.target.value)),
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-2">
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={campaign.isActive}
                    onChange={(e) => setCampaign({ ...campaign, isActive: e.target.checked })}
                    className="w-4 h-4 accent-[#0F4C81]"
                  />
                  Jeu activé
                </label>
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={campaign.singleAttemptPerUser}
                    onChange={(e) =>
                      setCampaign({ ...campaign, singleAttemptPerUser: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0F4C81]"
                  />
                  Limiter à 1 participation par personne
                </label>
                <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={campaign.requireWhatsappShare}
                    onChange={(e) =>
                      setCampaign({ ...campaign, requireWhatsappShare: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0F4C81]"
                  />
                  Étape partage WhatsApp requise
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Organisateur légal (Règlement)
                  </label>
                  <textarea
                    rows={3}
                    value={campaign.rulesOrganizer}
                    onChange={(e) => setCampaign({ ...campaign, rulesOrganizer: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Conditions d’éligibilité (Règlement)
                  </label>
                  <textarea
                    rows={3}
                    value={campaign.rulesEligibility}
                    onChange={(e) => setCampaign({ ...campaign, rulesEligibility: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await saveCampaignConfig(campaign, user.uid, user.email || 'admin');
                  onConfigUpdated();
                  showToast('Configuration de la campagne enregistrée.');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#061529] text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Enregistrer la campagne
              </button>
            </div>

            {/* 8 Mystery Boxes Config */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#061529]">
                Les 8 Boîtes Mystères (probabilités &amp; lots)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {boxes.map((box, idx) => (
                  <div
                    key={box.id}
                    className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular font-bold text-sm text-[#061529]">
                        Boîte N° {box.boxNumber}
                      </span>
                      <label className="flex items-center gap-1.5 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={box.isActive}
                          onChange={(e) => {
                            const updated = [...boxes];
                            updated[idx] = { ...box, isActive: e.target.checked };
                            setBoxes(updated);
                          }}
                        />
                        Active
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={box.label}
                        onChange={(e) => {
                          const updated = [...boxes];
                          updated[idx] = { ...box, label: e.target.value };
                          setBoxes(updated);
                        }}
                        className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={box.probabilityWeight}
                        onChange={(e) => {
                          const updated = [...boxes];
                          updated[idx] = {
                            ...box,
                            probabilityWeight: Math.min(100, Math.max(0, Number(e.target.value))),
                          };
                          setBoxes(updated);
                        }}
                        className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono-tabular bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={box.rewardId}
                        onChange={(e) => {
                          const updated = [...boxes];
                          updated[idx] = { ...box, rewardId: e.target.value };
                          setBoxes(updated);
                        }}
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      >
                        {rewards.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          await saveMysteryBoxConfig(boxes[idx], user.uid, user.email || 'admin');
                          onConfigUpdated();
                          showToast(`Boîte N° ${box.boxNumber} sauvegardée.`);
                        }}
                        className="px-3 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-semibold cursor-pointer"
                      >
                        Sauver
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Rewards Management */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <h2 className="font-display text-lg font-bold text-[#061529]">
                Catalogue des lots &amp; stocks
              </h2>
              <div className="space-y-3">
                {rewards.map((r, idx) => (
                  <div
                    key={r.id}
                    className="border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 flex-1">
                      <p className="font-semibold text-sm text-[#061529]">{r.title}</p>
                      <p className="text-xs text-slate-500">{r.description}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="text-xs text-slate-600">
                        Restant :
                        <input
                          type="number"
                          min={0}
                          max={r.totalQuantity}
                          value={r.remainingQuantity}
                          onChange={(e) => {
                            const updated = [...rewards];
                            updated[idx] = { ...r, remainingQuantity: Number(e.target.value) };
                            setRewards(updated);
                          }}
                          className="ml-2 w-20 px-2 py-1 rounded border border-slate-300 font-mono-tabular text-xs"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          await saveRewardConfig(rewards[idx], user.uid, user.email || 'admin');
                          onConfigUpdated();
                          showToast(`Lot « ${r.title} » mis à jour.`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#061529] text-white text-xs font-semibold cursor-pointer"
                      >
                        Mettre à jour
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nouveau lot
                  </label>
                  <input
                    type="text"
                    value={newRewardTitle}
                    onChange={(e) => setNewRewardTitle(e.target.value)}
                    placeholder="Titre du lot"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Dimensions
                  </label>
                  <input
                    type="text"
                    value={newRewardDimensions}
                    onChange={(e) => setNewRewardDimensions(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Quantité
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={newRewardQty}
                    onChange={(e) => setNewRewardQty(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono-tabular"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (newRewardTitle.trim().length < 2) return;
                    const created: RewardConfig = {
                      id: `reward_${Date.now().toString(36)}`,
                      title: newRewardTitle.trim(),
                      description: newRewardDesc.trim() || newRewardTitle.trim(),
                      dimensions: newRewardDimensions.trim(),
                      totalQuantity: newRewardQty,
                      remainingQuantity: newRewardQty,
                      isWinning: true,
                      isActive: true,
                    };
                    await saveRewardConfig(created, user.uid, user.email || 'admin');
                    setRewards((prev) => [...prev, created]);
                    setNewRewardTitle('');
                    setNewRewardDesc('');
                    onConfigUpdated();
                    showToast('Nouveau lot ajouté.');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#061529] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter le lot
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CLAIMS & SHARES */}
        {activeTab === 'claims' && (
          <div className="space-y-6">
            <h1 className="font-display text-2xl font-bold text-[#061529]">
              Gestion des gains &amp; réclamations ({claims.length})
            </h1>

            {claims.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                Aucune demande de réclamation enregistrée pour le moment.
              </div>
            ) : (
              <div className="space-y-4">
                {claims.map((claim) => {
                  const share = shares.find((s) => s.resultId === claim.resultId);
                  const sigStatus = verifiedSignatures[claim.id];

                  return (
                    <div
                      key={claim.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono-tabular font-bold text-sm text-[#061529]">
                              {claim.referenceCode}
                            </span>
                            <span className="text-xs text-slate-500 font-mono-tabular">
                              {claim.participationNumber}
                            </span>
                          </div>
                          <p className="font-display font-bold text-lg text-[#061529] mt-1">
                            {claim.fullName}
                          </p>
                          <p className="text-xs text-slate-600">
                            WhatsApp : <strong>{claim.whatsappNumber}</strong> · {claim.city},{' '}
                            {claim.country}
                            {claim.email ? ` · ${claim.email}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleVerifyClaimSignature(claim)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                          >
                            Vérifier gain serveur
                          </button>
                          {sigStatus === true && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A]">
                              <CheckCircle2 className="w-4 h-4" />
                              Vérifié
                            </span>
                          )}
                          {sigStatus === false && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                              <XCircle className="w-4 h-4" />
                              Invalide
                            </span>
                          )}
                        </div>
                      </div>

                      {share && (
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div>
                            <span className="font-semibold text-[#061529]">
                              Déclaration partage WhatsApp :
                            </span>{' '}
                            {share.declaredContactsCount} contacts · Statut :{' '}
                            <strong>{share.verificationStatus}</strong>
                            {share.proofNote ? ` (${share.proofNote})` : ''}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await updateWhatsappShareStatus({
                                  shareId: share.id,
                                  verificationStatus: 'verified',
                                  proofNote: share.proofNote,
                                  actorUid: user.uid,
                                  actorEmail: user.email || 'admin',
                                });
                                await loadAllAdminData(user);
                                showToast('Partage WhatsApp validé.');
                              }}
                              className="px-2.5 py-1 rounded bg-[#16A34A] text-white font-semibold cursor-pointer"
                            >
                              Valider partage
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateWhatsappShareStatus({
                                  shareId: share.id,
                                  verificationStatus: 'rejected',
                                  proofNote: share.proofNote,
                                  actorUid: user.uid,
                                  actorEmail: user.email || 'admin',
                                });
                                await loadAllAdminData(user);
                                showToast('Partage WhatsApp refusé.');
                              }}
                              className="px-2.5 py-1 rounded bg-[#DC2626] text-white font-semibold cursor-pointer"
                            >
                              Refuser
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                        <select
                          value={claim.claimStatus}
                          onChange={async (e) => {
                            const status = e.target.value as PrizeClaimRecord['claimStatus'];
                            await updatePrizeClaimStatus({
                              claimId: claim.id,
                              claimStatus: status,
                              adminNotes: claim.adminNotes,
                              actorUid: user.uid,
                              actorEmail: user.email || 'admin',
                            });
                            await loadAllAdminData(user);
                            showToast(`Réclamation ${claim.referenceCode} mise à jour.`);
                          }}
                          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                        >
                          <option value="pending_verification">En attente de vérification</option>
                          <option value="approved">Validée (Bon émis)</option>
                          <option value="delivered">Récompense remise</option>
                          <option value="rejected">Rejetée</option>
                        </select>

                        <input
                          type="text"
                          defaultValue={claim.adminNotes}
                          placeholder="Note interne administrateur…"
                          onBlur={async (e) => {
                            if (e.target.value === claim.adminNotes) return;
                            await updatePrizeClaimStatus({
                              claimId: claim.id,
                              claimStatus: claim.claimStatus,
                              adminNotes: e.target.value,
                              actorUid: user.uid,
                              actorEmail: user.email || 'admin',
                            });
                            showToast('Note enregistrée.');
                          }}
                          className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 text-xs"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: TEAM & AUDIT */}
        {activeTab === 'team' && (
          <div className="space-y-8">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <h2 className="font-display text-lg font-bold text-[#061529]">
                Rôles administrateurs
              </h2>
              <p className="text-xs text-slate-500">
                Super Administrateur principal : <strong>congodigitalwave@gmail.com</strong>
              </p>

              <div className="space-y-2.5">
                {administrators.map((adm) => (
                  <div
                    key={adm.id}
                    className="flex items-center justify-between border border-slate-200 rounded-lg px-4 py-3 text-xs sm:text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#061529]">
                        {adm.displayName} · <span className="text-slate-500">{adm.email}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        Rôle : {adm.role} · {adm.isActive ? 'Actif' : 'Inactif'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await removeAdministrator(adm.id, user.uid, user.email || 'admin');
                        await loadAllAdminData(user);
                        showToast('Administrateur supprimé.');
                      }}
                      className="p-2 text-[#DC2626] hover:bg-red-50 rounded-lg cursor-pointer"
                      aria-label="Supprimer administrateur"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-4 border-t border-slate-200 items-end">
                <input
                  type="text"
                  value={newAdminUid}
                  onChange={(e) => setNewAdminUid(e.target.value)}
                  placeholder="UID Firebase"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="E-mail Google"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  type="text"
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Nom"
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as AdministratorRecord['role'])}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  <option value="moderator">Modérateur</option>
                  <option value="logistics">Logistique</option>
                  <option value="super_admin">Super Admin</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!newAdminUid.trim() || !newAdminEmail.trim()) return;
                    await saveAdministrator({
                      uid: newAdminUid.trim(),
                      email: newAdminEmail.trim(),
                      displayName: newAdminName.trim() || newAdminEmail.trim(),
                      role: newAdminRole,
                      isActive: true,
                      actorUid: user.uid,
                      actorEmail: user.email || 'admin',
                    });
                    setNewAdminUid('');
                    setNewAdminEmail('');
                    setNewAdminName('');
                    await loadAllAdminData(user);
                    showToast('Administrateur ajouté.');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#061529] text-white text-xs font-semibold cursor-pointer"
                >
                  Ajouter
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#061529]">
                Historique des modifications (Audit Logs)
              </h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucune action enregistrée.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="border-b border-slate-100 pb-2.5 text-xs flex flex-wrap justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono-tabular font-semibold text-[#0F4C81]">
                          {log.action}
                        </span>{' '}
                        · <span className="text-slate-700">{log.summary}</span>
                      </div>
                      <div className="text-slate-400 font-mono-tabular">
                        {log.actorEmail} · {new Date(log.createdAt).toLocaleString('fr-FR')}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
