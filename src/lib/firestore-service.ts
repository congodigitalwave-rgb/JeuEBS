import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebase.ts';
import { handleFirestoreError, OperationType } from './firestore-errors.ts';
import {
  DEFAULT_CAMPAIGN,
  DEFAULT_MYSTERY_BOXES,
  DEFAULT_REWARDS,
  CampaignConfig,
  MysteryBoxConfig,
  RewardConfig,
  QuestionnaireData,
  DrawOutcome,
} from './defaults.ts';

export interface ParticipantRecord {
  id: string;
  participationNumber: string;
  campaignId: string;
  fullName: string;
  whatsappNumber: string;
  europeanCountry: string;
  city: string;
  email: string;
  knowsEbs: boolean;
  isCongolese: boolean;
  hasSentBefore: boolean;
  shareDeclared: boolean;
  consentGiven: boolean;
  fingerprintHash: string;
  createdAt: string;
}

export interface AnswerRecord {
  id: string;
  participantId: string;
  campaignId: string;
  q1KnowsEbs: 'Oui' | 'Non';
  q2IsCongolese: 'Oui' | 'Non';
  q3EuropeanCountry: string;
  q4PreviousShipment: 'Oui' | 'Non';
  consentAccepted: boolean;
  createdAt: string;
}

export interface GameResultRecord {
  id: string;
  sessionId: string;
  participantId: string;
  campaignId: string;
  participationNumber: string;
  europeanCountry: string;
  boxNumber: number;
  won: boolean;
  rewardId: string;
  rewardTitle: string;
  drawSignature: string;
  createdAt: string;
}

export interface WhatsappShareRecord {
  id: string;
  participantId: string;
  resultId: string;
  participationNumber: string;
  declaredContactsCount: number;
  proofNote: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  createdAt: string;
}

export interface PrizeClaimRecord {
  id: string;
  referenceCode: string;
  participantId: string;
  resultId: string;
  campaignId: string;
  participationNumber: string;
  fullName: string;
  whatsappNumber: string;
  country: string;
  city: string;
  email: string;
  rewardTitle: string;
  drawSignature: string;
  consentGiven: boolean;
  shareDeclared: boolean;
  claimStatus: 'pending_verification' | 'approved' | 'delivered' | 'rejected';
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdministratorRecord {
  id: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'moderator' | 'logistics';
  isActive: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export type InteractionEventType =
  | 'page_view'
  | 'gift_opened'
  | 'cta_participate_click'
  | 'whatsapp_share_click'
  | 'whatsapp_contact_click'
  | 'website_visit_click'
  | 'questionnaire_completed'
  | 'box_drawn';

export interface InteractionEventRecord {
  id: string;
  visitorId: string;
  eventType: InteractionEventType;
  page: string;
  country: string;
  deviceType: 'Mobile' | 'Ordinateur';
  whatsappNumber: string;
  targetLabel: string;
  createdAt: string;
}

function formatTs(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export function generateClientId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function getClientFingerprint(): Promise<string> {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const scr = typeof screen !== 'undefined' ? screen : null;
  const raw = [
    nav?.userAgent || 'ua',
    nav?.language || 'fr',
    scr ? `${scr.width}x${scr.height}` : '0x0',
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  ].join('|');

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 32);
  }
  return btoa(raw).replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);
}

const TIMEZONE_COUNTRY_MAP: Record<string, string> = {
  'Europe/Paris': 'France',
  'Europe/Brussels': 'Belgique',
  'Europe/Zurich': 'Suisse',
  'Europe/Berlin': 'Allemagne',
  'Europe/London': 'Royaume-Uni',
  'Europe/Rome': 'Italie',
  'Europe/Madrid': 'Espagne',
  'Europe/Lisbon': 'Portugal',
  'Europe/Amsterdam': 'Pays-Bas',
  'Europe/Luxembourg': 'Luxembourg',
  'Europe/Vienna': 'Autriche',
  'Europe/Dublin': 'Irlande',
  'Europe/Stockholm': 'Suède',
  'Europe/Copenhagen': 'Danemark',
  'Europe/Oslo': 'Norvège',
  'Europe/Helsinki': 'Finlande',
  'Europe/Warsaw': 'Pologne',
  'Europe/Athens': 'Grèce',
  'Europe/Prague': 'République tchèque',
  'Africa/Brazzaville': 'République du Congo',
  'Africa/Kinshasa': 'RD Congo',
  'Africa/Lubumbashi': 'RD Congo',
};

let memoryVisitorId = '';
let trackerParticipantContext: { whatsappNumber: string; country: string } = {
  whatsappNumber: '',
  country: '',
};
let cachedServerGeo: { country: string; deviceType: 'Mobile' | 'Ordinateur' } | null = null;

export function setTrackerParticipantContext(ctx: {
  whatsappNumber?: string;
  country?: string;
}): void {
  trackerParticipantContext = {
    whatsappNumber:
      typeof ctx.whatsappNumber === 'string'
        ? ctx.whatsappNumber.trim().slice(0, 32)
        : trackerParticipantContext.whatsappNumber,
    country:
      typeof ctx.country === 'string'
        ? ctx.country.trim().slice(0, 80)
        : trackerParticipantContext.country,
  };
}

export function getOrCreateVisitorId(): string {
  if (memoryVisitorId) return memoryVisitorId;
  try {
    const existing = window.localStorage.getItem('ebs_visitor_id');
    if (existing && /^[a-zA-Z0-9_-]{6,80}$/.test(existing)) {
      memoryVisitorId = existing;
      return existing;
    }
    const created = generateClientId('vis');
    window.localStorage.setItem('ebs_visitor_id', created);
    memoryVisitorId = created;
    return created;
  } catch {
    memoryVisitorId = generateClientId('vis');
    return memoryVisitorId;
  }
}

function inferClientCountryAndDevice(): {
  country: string;
  deviceType: 'Mobile' | 'Ordinateur';
} {
  const tz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || ''
      : '';
  const isMobile =
    typeof navigator !== 'undefined' &&
    /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || '');

  return {
    country: trackerParticipantContext.country || TIMEZONE_COUNTRY_MAP[tz] || 'Europe / International',
    deviceType: isMobile ? 'Mobile' : 'Ordinateur',
  };
}

export async function trackAppInteraction(params: {
  eventType: InteractionEventType;
  page: string;
  targetLabel?: string;
  whatsappNumber?: string;
  countryOverride?: string;
}): Promise<void> {
  try {
    const visitorId = getOrCreateVisitorId();
    const fallback = inferClientCountryAndDevice();
    let country = params.countryOverride?.trim() || trackerParticipantContext.country || '';
    let deviceType: 'Mobile' | 'Ordinateur' = cachedServerGeo?.deviceType || fallback.deviceType;

    if (!cachedServerGeo) {
      try {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 2500);
        const resp = await fetch('/api/analytics/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            visitorId,
            eventType: params.eventType,
            page: params.page,
            countryHint: country || fallback.country,
            whatsappNumber: params.whatsappNumber || trackerParticipantContext.whatsappNumber || '',
            targetLabel: params.targetLabel || '',
          }),
        });
        window.clearTimeout(timeoutId);
        if (resp.ok) {
          const data = await resp.json();
          if (typeof data.country === 'string' && data.country.length >= 2) {
            cachedServerGeo = {
              country: data.country,
              deviceType: data.deviceType === 'Mobile' ? 'Mobile' : 'Ordinateur',
            };
          }
        }
      } catch {
        // Fallback silently to client inference if server track fails
      }
    }

    if (!country) {
      country = cachedServerGeo?.country || fallback.country;
    }
    if (cachedServerGeo?.deviceType) {
      deviceType = cachedServerGeo.deviceType;
    }

    const eventId = generateClientId('evt');
    await setDoc(doc(db, 'interaction_events', eventId), {
      visitorId: visitorId.slice(0, 80),
      eventType: params.eventType,
      page: params.page.trim().slice(0, 60) || 'home',
      country: country.trim().slice(0, 80) || 'Europe / International',
      deviceType,
      whatsappNumber: (
        params.whatsappNumber ||
        trackerParticipantContext.whatsappNumber ||
        ''
      )
        .trim()
        .slice(0, 32),
      targetLabel: (params.targetLabel || '').trim().slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-blocking background analytics
    console.debug('Interaction tracking skipped:', err);
  }
}

// Public read of campaign, rewards, and boxes (falls back to default blueprint if unseeded)
export async function fetchPublicGameData(): Promise<{
  campaign: CampaignConfig;
  rewards: RewardConfig[];
  boxes: MysteryBoxConfig[];
  isSeeded: boolean;
}> {
  let campaign = DEFAULT_CAMPAIGN;
  let rewards = DEFAULT_REWARDS;
  let boxes = DEFAULT_MYSTERY_BOXES;
  let isSeeded = false;

  try {
    const campSnap = await getDocs(collection(db, 'campaigns'));
    if (!campSnap.empty) {
      const d = campSnap.docs[0];
      campaign = { ...DEFAULT_CAMPAIGN, ...(d.data() as Partial<CampaignConfig>), id: d.id };
      isSeeded = true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'campaigns');
  }

  try {
    const rewSnap = await getDocs(collection(db, 'rewards'));
    if (!rewSnap.empty) {
      rewards = rewSnap.docs.map((d) => ({
        id: d.id,
        title: String(d.data().title || ''),
        description: String(d.data().description || ''),
        dimensions: String(d.data().dimensions || ''),
        totalQuantity: Number(d.data().totalQuantity ?? 0),
        remainingQuantity: Number(d.data().remainingQuantity ?? 0),
        isWinning: Boolean(d.data().isWinning),
        isActive: Boolean(d.data().isActive),
      }));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'rewards');
  }

  try {
    const boxSnap = await getDocs(collection(db, 'mystery_boxes'));
    if (!boxSnap.empty) {
      boxes = boxSnap.docs
        .map((d) => ({
          id: d.id,
          boxNumber: Number(d.data().boxNumber || 1),
          label: String(d.data().label || ''),
          subtitle: String(d.data().subtitle || ''),
          rewardId: String(d.data().rewardId || ''),
          probabilityWeight: Number(d.data().probabilityWeight ?? 0),
          isActive: Boolean(d.data().isActive),
        }))
        .sort((a, b) => a.boxNumber - b.boxNumber);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'mystery_boxes');
  }

  return { campaign, rewards, boxes, isSeeded };
}

export async function persistParticipantAndAnswers(params: {
  participantId: string;
  participationNumber: string;
  campaignId: string;
  answers: QuestionnaireData;
  fingerprintHash: string;
}): Promise<void> {
  const { participantId, participationNumber, campaignId, answers, fingerprintHash } = params;

  try {
    await setDoc(doc(db, 'participants', participantId), {
      participationNumber,
      campaignId,
      fullName: answers.fullName.trim().slice(0, 120),
      whatsappNumber: answers.whatsappNumber.trim().slice(0, 32),
      europeanCountry: answers.q3EuropeanCountry,
      city: answers.city.trim().slice(0, 80),
      email: answers.email.trim().slice(0, 140),
      knowsEbs: answers.q1KnowsEbs === 'Oui',
      isCongolese: answers.q2IsCongolese === 'Oui',
      hasSentBefore: answers.q4PreviousShipment === 'Oui',
      shareDeclared: answers.shareDeclared,
      consentGiven: true,
      fingerprintHash,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `participants/${participantId}`);
  }

  const answerId = generateClientId('ans');
  try {
    await setDoc(doc(db, 'questionnaire_answers', answerId), {
      participantId,
      campaignId,
      q1KnowsEbs: answers.q1KnowsEbs,
      q2IsCongolese: answers.q2IsCongolese,
      q3EuropeanCountry: answers.q3EuropeanCountry,
      q4PreviousShipment: answers.q4PreviousShipment,
      consentAccepted: true,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `questionnaire_answers/${answerId}`);
  }
}

export async function persistGameSessionAndResult(params: {
  sessionId: string;
  participantId: string;
  campaignId: string;
  participationNumber: string;
  europeanCountry: string;
  outcome: DrawOutcome;
}): Promise<string> {
  const {
    sessionId,
    participantId,
    campaignId,
    participationNumber,
    europeanCountry,
    outcome,
  } = params;

  try {
    await setDoc(doc(db, 'game_sessions', sessionId), {
      participantId,
      campaignId,
      participationNumber,
      selectedBoxNumber: outcome.boxNumber,
      status: 'completed',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `game_sessions/${sessionId}`);
  }

  const resultId = generateClientId('res');
  try {
    await setDoc(doc(db, 'game_results', resultId), {
      sessionId,
      participantId,
      campaignId,
      participationNumber,
      europeanCountry,
      boxNumber: outcome.boxNumber,
      won: outcome.won,
      rewardId: outcome.rewardId,
      rewardTitle: outcome.rewardTitle,
      drawSignature: outcome.drawSignature,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `game_results/${resultId}`);
  }

  return resultId;
}

export async function persistWhatsappShare(params: {
  participantId: string;
  resultId: string;
  participationNumber: string;
  declaredContactsCount: number;
  proofNote: string;
}): Promise<string> {
  const shareId = generateClientId('share');
  try {
    await setDoc(doc(db, 'whatsapp_shares', shareId), {
      participantId: params.participantId,
      resultId: params.resultId,
      participationNumber: params.participationNumber,
      declaredContactsCount: params.declaredContactsCount,
      proofNote: params.proofNote.trim().slice(0, 400),
      verificationStatus: 'pending',
      createdAt: serverTimestamp(),
    });
    return shareId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `whatsapp_shares/${shareId}`);
  }
}

export async function persistPrizeClaim(params: {
  referenceCode: string;
  participantId: string;
  resultId: string;
  campaignId: string;
  participationNumber: string;
  fullName: string;
  whatsappNumber: string;
  country: string;
  city: string;
  email: string;
  rewardTitle: string;
  drawSignature: string;
  shareDeclared: boolean;
}): Promise<string> {
  const claimId = generateClientId('clm');
  try {
    await setDoc(doc(db, 'prize_claims', claimId), {
      referenceCode: params.referenceCode,
      participantId: params.participantId,
      resultId: params.resultId,
      campaignId: params.campaignId,
      participationNumber: params.participationNumber,
      fullName: params.fullName.trim().slice(0, 120),
      whatsappNumber: params.whatsappNumber.trim().slice(0, 32),
      country: params.country.trim().slice(0, 80),
      city: params.city.trim().slice(0, 80),
      email: params.email.trim().slice(0, 140),
      rewardTitle: params.rewardTitle.slice(0, 160),
      drawSignature: params.drawSignature,
      consentGiven: true,
      shareDeclared: params.shareDeclared,
      claimStatus: 'pending_verification',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return claimId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `prize_claims/${claimId}`);
  }
}

// Admin operations
export async function ensureDefaultConfigSeeded(actorUid: string, actorEmail: string): Promise<void> {
  const campSnap = await getDocs(collection(db, 'campaigns'));
  if (!campSnap.empty) return;

  const batch = writeBatch(db);
  const { id: campId, ...campFields } = DEFAULT_CAMPAIGN;
  batch.set(doc(db, 'campaigns', campId), {
    ...campFields,
    updatedAt: serverTimestamp(),
  });

  for (const r of DEFAULT_REWARDS) {
    const { id: rId, ...rFields } = r;
    batch.set(doc(db, 'rewards', rId), {
      ...rFields,
      updatedAt: serverTimestamp(),
    });
  }

  for (const b of DEFAULT_MYSTERY_BOXES) {
    const { id: bId, ...bFields } = b;
    batch.set(doc(db, 'mystery_boxes', bId), {
      ...bFields,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'audit_logs', generateClientId('log')), {
    actorUid,
    actorEmail,
    action: 'SEED_DEFAULT_CAMPAIGN',
    targetCollection: 'campaigns',
    targetId: campId,
    summary: 'Initialisation automatique de la campagne EBS Fret Maritime et des 8 boîtes mystères.',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'campaigns/seed');
  }
}

export async function logAdminAction(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
}): Promise<void> {
  const logId = generateClientId('log');
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: params.action.slice(0, 120),
      targetCollection: params.targetCollection.slice(0, 80),
      targetId: params.targetId.slice(0, 128),
      summary: params.summary.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `audit_logs/${logId}`);
  }
}

export async function fetchAdminDataset(includeInteractions = true): Promise<{
  participants: ParticipantRecord[];
  answers: AnswerRecord[];
  results: GameResultRecord[];
  shares: WhatsappShareRecord[];
  claims: PrizeClaimRecord[];
  administrators: AdministratorRecord[];
  auditLogs: AuditLogRecord[];
  interactions: InteractionEventRecord[];
}> {
  const loadCol = async (name: string, orderField = 'createdAt', maxRows = 250) => {
    try {
      const q = query(collection(db, name), orderBy(orderField, 'desc'), limit(maxRows));
      const snap = await getDocs(q);
      return snap.docs;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, name);
    }
  };

  const [pDocs, aDocs, rDocs, sDocs, cDocs, admDocs, logDocs, evtDocs] = await Promise.all([
    loadCol('participants'),
    loadCol('questionnaire_answers'),
    loadCol('game_results'),
    loadCol('whatsapp_shares'),
    loadCol('prize_claims'),
    loadCol('administrators'),
    loadCol('audit_logs'),
    includeInteractions ? loadCol('interaction_events', 'createdAt', 1000) : Promise.resolve([]),
  ]);

  return {
    participants: pDocs.map((d) => ({
      id: d.id,
      participationNumber: String(d.data().participationNumber || ''),
      campaignId: String(d.data().campaignId || ''),
      fullName: String(d.data().fullName || ''),
      whatsappNumber: String(d.data().whatsappNumber || ''),
      europeanCountry: String(d.data().europeanCountry || ''),
      city: String(d.data().city || ''),
      email: String(d.data().email || ''),
      knowsEbs: Boolean(d.data().knowsEbs),
      isCongolese: Boolean(d.data().isCongolese),
      hasSentBefore: Boolean(d.data().hasSentBefore),
      shareDeclared: Boolean(d.data().shareDeclared),
      consentGiven: Boolean(d.data().consentGiven),
      fingerprintHash: String(d.data().fingerprintHash || ''),
      createdAt: formatTs(d.data().createdAt),
    })),
    answers: aDocs.map((d) => ({
      id: d.id,
      participantId: String(d.data().participantId || ''),
      campaignId: String(d.data().campaignId || ''),
      q1KnowsEbs: d.data().q1KnowsEbs === 'Oui' ? 'Oui' : 'Non',
      q2IsCongolese: d.data().q2IsCongolese === 'Oui' ? 'Oui' : 'Non',
      q3EuropeanCountry: String(d.data().q3EuropeanCountry || ''),
      q4PreviousShipment: d.data().q4PreviousShipment === 'Oui' ? 'Oui' : 'Non',
      consentAccepted: Boolean(d.data().consentAccepted),
      createdAt: formatTs(d.data().createdAt),
    })),
    results: rDocs.map((d) => ({
      id: d.id,
      sessionId: String(d.data().sessionId || ''),
      participantId: String(d.data().participantId || ''),
      campaignId: String(d.data().campaignId || ''),
      participationNumber: String(d.data().participationNumber || ''),
      europeanCountry: String(d.data().europeanCountry || ''),
      boxNumber: Number(d.data().boxNumber || 1),
      won: Boolean(d.data().won),
      rewardId: String(d.data().rewardId || ''),
      rewardTitle: String(d.data().rewardTitle || ''),
      drawSignature: String(d.data().drawSignature || ''),
      createdAt: formatTs(d.data().createdAt),
    })),
    shares: sDocs.map((d) => ({
      id: d.id,
      participantId: String(d.data().participantId || ''),
      resultId: String(d.data().resultId || ''),
      participationNumber: String(d.data().participationNumber || ''),
      declaredContactsCount: Number(d.data().declaredContactsCount || 0),
      proofNote: String(d.data().proofNote || ''),
      verificationStatus: d.data().verificationStatus || 'pending',
      createdAt: formatTs(d.data().createdAt),
    })),
    claims: cDocs.map((d) => ({
      id: d.id,
      referenceCode: String(d.data().referenceCode || ''),
      participantId: String(d.data().participantId || ''),
      resultId: String(d.data().resultId || ''),
      campaignId: String(d.data().campaignId || ''),
      participationNumber: String(d.data().participationNumber || ''),
      fullName: String(d.data().fullName || ''),
      whatsappNumber: String(d.data().whatsappNumber || ''),
      country: String(d.data().country || ''),
      city: String(d.data().city || ''),
      email: String(d.data().email || ''),
      rewardTitle: String(d.data().rewardTitle || ''),
      drawSignature: String(d.data().drawSignature || ''),
      consentGiven: Boolean(d.data().consentGiven),
      shareDeclared: Boolean(d.data().shareDeclared),
      claimStatus: d.data().claimStatus || 'pending_verification',
      adminNotes: String(d.data().adminNotes || ''),
      createdAt: formatTs(d.data().createdAt),
      updatedAt: formatTs(d.data().updatedAt),
    })),
    administrators: admDocs.map((d) => ({
      id: d.id,
      email: String(d.data().email || ''),
      displayName: String(d.data().displayName || ''),
      role: d.data().role || 'moderator',
      isActive: Boolean(d.data().isActive),
      createdAt: formatTs(d.data().createdAt),
    })),
    auditLogs: logDocs.map((d) => ({
      id: d.id,
      actorUid: String(d.data().actorUid || ''),
      actorEmail: String(d.data().actorEmail || ''),
      action: String(d.data().action || ''),
      targetCollection: String(d.data().targetCollection || ''),
      targetId: String(d.data().targetId || ''),
      summary: String(d.data().summary || ''),
      createdAt: formatTs(d.data().createdAt),
    })),
    interactions: evtDocs.map((d) => ({
      id: d.id,
      visitorId: String(d.data().visitorId || ''),
      eventType: (d.data().eventType || 'page_view') as InteractionEventType,
      page: String(d.data().page || 'home'),
      country: String(d.data().country || 'Europe / International'),
      deviceType: d.data().deviceType === 'Mobile' ? 'Mobile' : 'Ordinateur',
      whatsappNumber: String(d.data().whatsappNumber || ''),
      targetLabel: String(d.data().targetLabel || ''),
      createdAt: formatTs(d.data().createdAt),
    })),
  };
}

export async function saveCampaignConfig(
  campaign: CampaignConfig,
  actorUid: string,
  actorEmail: string,
): Promise<void> {
  const { id, ...fields } = campaign;
  try {
    await setDoc(doc(db, 'campaigns', id), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actorUid,
      actorEmail,
      action: 'UPDATE_CAMPAIGN',
      targetCollection: 'campaigns',
      targetId: id,
      summary: `Campagne mise à jour (active=${campaign.isActive}, taux=${campaign.globalWinRatePercent}%).`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `campaigns/${id}`);
  }
}

export async function saveMysteryBoxConfig(
  box: MysteryBoxConfig,
  actorUid: string,
  actorEmail: string,
): Promise<void> {
  const { id, ...fields } = box;
  try {
    await setDoc(doc(db, 'mystery_boxes', id), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actorUid,
      actorEmail,
      action: 'UPDATE_MYSTERY_BOX',
      targetCollection: 'mystery_boxes',
      targetId: id,
      summary: `Boîte N° ${box.boxNumber} modifiée (poids=${box.probabilityWeight}%, active=${box.isActive}).`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `mystery_boxes/${id}`);
  }
}

export async function saveRewardConfig(
  reward: RewardConfig,
  actorUid: string,
  actorEmail: string,
): Promise<void> {
  const { id, ...fields } = reward;
  try {
    await setDoc(doc(db, 'rewards', id), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actorUid,
      actorEmail,
      action: 'UPSERT_REWARD',
      targetCollection: 'rewards',
      targetId: id,
      summary: `Lot « ${reward.title} » enregistré (stock=${reward.remainingQuantity}/${reward.totalQuantity}).`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rewards/${id}`);
  }
}

export async function updatePrizeClaimStatus(params: {
  claimId: string;
  claimStatus: PrizeClaimRecord['claimStatus'];
  adminNotes: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'prize_claims', params.claimId), {
      claimStatus: params.claimStatus,
      adminNotes: params.adminNotes.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'UPDATE_CLAIM_STATUS',
      targetCollection: 'prize_claims',
      targetId: params.claimId,
      summary: `Statut de réclamation passé à « ${params.claimStatus} ».`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `prize_claims/${params.claimId}`);
  }
}

export async function updateWhatsappShareStatus(params: {
  shareId: string;
  verificationStatus: WhatsappShareRecord['verificationStatus'];
  proofNote: string;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'whatsapp_shares', params.shareId), {
      verificationStatus: params.verificationStatus,
      proofNote: params.proofNote.slice(0, 400),
    });
    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'UPDATE_SHARE_STATUS',
      targetCollection: 'whatsapp_shares',
      targetId: params.shareId,
      summary: `Statut du partage WhatsApp passé à « ${params.verificationStatus} ».`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `whatsapp_shares/${params.shareId}`);
  }
}

export async function saveAdministrator(params: {
  uid: string;
  email: string;
  displayName: string;
  role: AdministratorRecord['role'];
  isActive: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'administrators', params.uid), {
      email: params.email.trim(),
      displayName: params.displayName.trim(),
      role: params.role,
      isActive: params.isActive,
      createdAt: serverTimestamp(),
    });
    await logAdminAction({
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: 'UPSERT_ADMIN',
      targetCollection: 'administrators',
      targetId: params.uid,
      summary: `Administrateur ${params.email} configuré avec rôle ${params.role}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `administrators/${params.uid}`);
  }
}

export async function removeAdministrator(
  adminId: string,
  actorUid: string,
  actorEmail: string,
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'administrators', adminId));
    await logAdminAction({
      actorUid,
      actorEmail,
      action: 'DELETE_ADMIN',
      targetCollection: 'administrators',
      targetId: adminId,
      summary: `Suppression de l'accès administrateur ${adminId}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `administrators/${adminId}`);
  }
}

export function exportParticipantsCsv(
  participants: ParticipantRecord[],
  answers: AnswerRecord[],
  results: GameResultRecord[],
): void {
  const headers = [
    'Numéro Participation',
    'Date',
    'Nom et Prénom',
    'Numéro WhatsApp',
    'Pays Européen',
    'Ville',
    'E-mail',
    'Connaît EBS',
    'Nationalité Congolaise',
    'Déjà envoyé colis',
    'Partage WhatsApp déclaré',
    'Boîte choisie',
    'Résultat',
    'Lot attribué',
  ];

  const rows = participants.map((p) => {
    const ans = answers.find((a) => a.participantId === p.id);
    const res = results.find((r) => r.participantId === p.id);
    return [
      p.participationNumber,
      p.createdAt,
      p.fullName || '-',
      p.whatsappNumber || '-',
      p.europeanCountry,
      p.city || '-',
      p.email || '-',
      ans ? ans.q1KnowsEbs : p.knowsEbs ? 'Oui' : 'Non',
      ans ? ans.q2IsCongolese : p.isCongolese ? 'Oui' : 'Non',
      ans ? ans.q4PreviousShipment : p.hasSentBefore ? 'Oui' : 'Non',
      p.shareDeclared ? 'Oui' : 'Non',
      res ? `Boîte ${res.boxNumber}` : '-',
      res ? (res.won ? 'Gagnant' : 'Non gagnant') : 'En attente',
      res ? res.rewardTitle : '-',
    ];
  });

  const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
  const csvContent =
    '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsv).join(';')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ebs-fret-maritime-participants-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportInteractionsCsv(interactions: InteractionEventRecord[]): void {
  const headers = [
    'Date / Heure',
    'Type interaction',
    'Page',
    'Détail / Cible',
    'Pays',
    'Appareil',
    'Numéro WhatsApp',
    'ID Visiteur',
  ];

  const rows = interactions.map((evt) => [
    evt.createdAt,
    evt.eventType,
    evt.page,
    evt.targetLabel || '-',
    evt.country,
    evt.deviceType,
    evt.whatsappNumber || '-',
    evt.visitorId,
  ]);

  const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
  const csvContent =
    '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsv).join(';')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ebs-interactions-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
