import crypto from 'crypto';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };
import {
  DEFAULT_CAMPAIGN,
  DEFAULT_MYSTERY_BOXES,
  DEFAULT_REWARDS,
  CampaignConfig,
  MysteryBoxConfig,
  RewardConfig,
} from '../lib/defaults.ts';

const DRAW_SIGNING_SECRET =
  process.env.DRAW_SIGNING_SECRET && process.env.DRAW_SIGNING_SECRET.trim().length >= 16
    ? process.env.DRAW_SIGNING_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const BOOTSTRAPPED_ADMIN_EMAIL = 'congodigitalwave@gmail.com';

interface SessionPayload {
  sessionId: string;
  participationNumber: string;
  campaignId: string;
  fingerprintHash: string;
  ipHash: string;
  exp: number;
}

const drawnSessions = new Set<string>();
const playedFingerprints = new Set<string>();
const playedIpCampaigns = new Set<string>();
const awardedRewardCounts = new Map<string, number>();
const ipRateLimits = new Map<string, { count: number; resetAt: number }>();
const trackRateLimits = new Map<string, { count: number; resetAt: number }>();

export function hashValue(input: string): string {
  return crypto.createHmac('sha256', DRAW_SIGNING_SECRET).update(input).digest('hex');
}

export function isRateLimited(clientIp: string): boolean {
  const ipHash = hashValue(clientIp);
  const now = Date.now();
  const entry = ipRateLimits.get(ipHash);
  if (!entry || now > entry.resetAt) {
    ipRateLimits.set(ipHash, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return false;
  }
  if (entry.count >= 45) {
    return true;
  }
  entry.count += 1;
  return false;
}

function parseFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return Array.isArray(val.arrayValue.values)
      ? val.arrayValue.values.map(parseFirestoreValue)
      : [];
  }
  if ('mapValue' in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = parseFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function parseFirestoreDoc(doc: any): { id: string; data: Record<string, any> } | null {
  if (!doc || !doc.name || !doc.fields) return null;
  const parts = String(doc.name).split('/');
  const id = parts[parts.length - 1];
  const data: Record<string, any> = {};
  for (const [k, v] of Object.entries(doc.fields)) {
    data[k] = parseFirestoreValue(v);
  }
  return { id, data };
}

async function fetchPublicCollection(
  collectionName: string,
): Promise<Array<{ id: string; data: Record<string, any> }>> {
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${collectionName}?pageSize=100`;
  try {
    const resp = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!resp.ok) return [];
    const json = (await resp.json()) as { documents?: any[] };
    if (!Array.isArray(json.documents)) return [];
    return json.documents
      .map(parseFirestoreDoc)
      .filter((item): item is { id: string; data: Record<string, any> } => item !== null);
  } catch {
    return [];
  }
}

export async function loadAuthoritativeGameConfig(campaignId: string): Promise<{
  campaign: CampaignConfig;
  boxes: MysteryBoxConfig[];
  rewards: RewardConfig[];
}> {
  const [campaignDocs, boxDocs, rewardDocs] = await Promise.all([
    fetchPublicCollection('campaigns'),
    fetchPublicCollection('mystery_boxes'),
    fetchPublicCollection('rewards'),
  ]);

  const matchedCampaign = campaignDocs.find((d) => d.id === campaignId) || campaignDocs[0];
  const campaign: CampaignConfig = matchedCampaign
    ? { ...DEFAULT_CAMPAIGN, ...matchedCampaign.data, id: matchedCampaign.id }
    : DEFAULT_CAMPAIGN;

  const rewards: RewardConfig[] =
    rewardDocs.length > 0
      ? rewardDocs.map((d) => ({
          id: d.id,
          title: String(d.data.title || 'Lot EBS'),
          description: String(d.data.description || ''),
          dimensions: String(d.data.dimensions || ''),
          totalQuantity: Number(d.data.totalQuantity ?? 0),
          remainingQuantity: Number(d.data.remainingQuantity ?? 0),
          isWinning: Boolean(d.data.isWinning),
          isActive: Boolean(d.data.isActive),
        }))
      : DEFAULT_REWARDS;

  const boxes: MysteryBoxConfig[] =
    boxDocs.length > 0
      ? boxDocs
          .map((d) => ({
            id: d.id,
            boxNumber: Number(d.data.boxNumber || 1),
            label: String(d.data.label || `Boîte N° ${d.data.boxNumber || 1}`),
            subtitle: String(d.data.subtitle || ''),
            rewardId: String(d.data.rewardId || 'reward-carton-60x40x40'),
            probabilityWeight: Number(d.data.probabilityWeight ?? 0),
            isActive: Boolean(d.data.isActive),
          }))
          .sort((a, b) => a.boxNumber - b.boxNumber)
      : DEFAULT_MYSTERY_BOXES;

  return { campaign, boxes, rewards };
}

function signSessionPayload(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', DRAW_SIGNING_SECRET).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

function verifySessionPayload(token: string, expectedSessionId: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', DRAW_SIGNING_SECRET)
    .update(encoded)
    .digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || parsed.sessionId !== expectedSessionId) return null;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function computeDrawSignature(
  participantId: string,
  sessionId: string,
  boxNumber: number,
  won: boolean,
  rewardId: string,
  timestamp: string,
): string {
  const raw = `${participantId}|${sessionId}|${boxNumber}|${won ? 'WIN' : 'LOSE'}|${rewardId}|${timestamp}`;
  return crypto.createHmac('sha256', DRAW_SIGNING_SECRET).update(raw).digest('hex');
}

export async function verifyAdminBearerToken(
  authHeader: string | undefined | null,
): Promise<{ ok: true; user: DecodedIdToken } | { ok: false; status: number; error: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Authentification administrateur requise.' };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      return { ok: false, status: 403, error: 'Adresse e-mail non vérifiée.' };
    }
    const isSuperAdmin = decoded.email === BOOTSTRAPPED_ADMIN_EMAIL;
    if (!isSuperAdmin) {
      const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/administrators/${decoded.uid}`;
      const docResp = await fetch(adminDocUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!docResp.ok) {
        return { ok: false, status: 403, error: 'Accès refusé : droits administrateur requis.' };
      }
      const docJson = await docResp.json();
      const parsed = parseFirestoreDoc(docJson);
      if (!parsed || parsed.data.isActive !== true) {
        return { ok: false, status: 403, error: 'Compte administrateur inactif ou non autorisé.' };
      }
    }
    return { ok: true, user: decoded };
  } catch (err) {
    console.error('Admin token verification failed:', err);
    return { ok: false, status: 401, error: 'Jeton d’authentification invalide.' };
  }
}

export async function createGameSession(params: {
  body: any;
  clientIp: string;
  userAgent: string;
}): Promise<{ status: number; payload: Record<string, any> }> {
  const { body, clientIp, userAgent } = params;
  if (isRateLimited(clientIp)) {
    return {
      status: 429,
      payload: {
        error: 'Trop de requêtes détectées. Veuillez patienter quelques minutes avant de réessayer.',
      },
    };
  }

  const { campaignId, fingerprintHash, consentGiven, website } = body || {};

  if (typeof website === 'string' && website.trim().length > 0) {
    return { status: 400, payload: { error: 'Requête rejetée par le filtre anti-robot.' } };
  }

  if (consentGiven !== true) {
    return {
      status: 400,
      payload: {
        error: 'Votre consentement explicite est requis pour enregistrer votre participation.',
      },
    };
  }

  const safeCampaignId =
    typeof campaignId === 'string' && /^[a-zA-Z0-9_-]{2,80}$/.test(campaignId)
      ? campaignId
      : DEFAULT_CAMPAIGN.id;

  const safeFingerprint =
    typeof fingerprintHash === 'string' && fingerprintHash.trim().length >= 8
      ? fingerprintHash.trim().slice(0, 128)
      : hashValue(clientIp + userAgent);

  const { campaign } = await loadAuthoritativeGameConfig(safeCampaignId);

  if (!campaign.isActive) {
    return {
      status: 403,
      payload: {
        error: 'Le jeu-concours est actuellement suspendu ou clôturé par EBS FRET MARITIME.',
      },
    };
  }

  const endMs = new Date(campaign.endDate).getTime();
  if (!Number.isNaN(endMs) && Date.now() > endMs) {
    return {
      status: 403,
      payload: { error: 'La période officielle du Grand Jeu-Concours est clôturée.' },
    };
  }

  const ipHash = hashValue(clientIp);
  const fpKey = `${safeCampaignId}:${safeFingerprint}`;
  const ipKey = `${safeCampaignId}:${ipHash}`;

  if (campaign.singleAttemptPerUser) {
    if (playedFingerprints.has(fpKey) || playedIpCampaigns.has(ipKey)) {
      return {
        status: 409,
        payload: {
          error:
            'Une participation a déjà été enregistrée depuis cet appareil pour ce jeu-concours (1 seule participation autorisée par le règlement).',
          code: 'ALREADY_PARTICIPATED',
        },
      };
    }
  }

  const sessionId = `sess_${crypto.randomBytes(10).toString('hex')}`;
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  const participationNumber = `EBS-2026-${randomPart}`;

  const sessionToken = signSessionPayload({
    sessionId,
    participationNumber,
    campaignId: campaign.id,
    fingerprintHash: safeFingerprint,
    ipHash,
    exp: Date.now() + 2 * 60 * 60 * 1000,
  });

  return {
    status: 200,
    payload: {
      sessionId,
      participationNumber,
      sessionToken,
      campaignId: campaign.id,
    },
  };
}

export async function executeGameDraw(params: {
  body: any;
  clientIp: string;
}): Promise<{ status: number; payload: Record<string, any> }> {
  const { body, clientIp } = params;
  if (isRateLimited(clientIp)) {
    return {
      status: 429,
      payload: {
        error: 'Trop de requêtes détectées. Veuillez patienter quelques minutes avant de réessayer.',
      },
    };
  }

  const { sessionId, sessionToken, participantId, boxNumber } = body || {};

  if (
    typeof sessionId !== 'string' ||
    typeof sessionToken !== 'string' ||
    typeof participantId !== 'string' ||
    !/^[a-zA-Z0-9_-]{4,128}$/.test(participantId)
  ) {
    return { status: 400, payload: { error: 'Paramètres de session invalides.' } };
  }

  const parsedBox = Number(boxNumber);
  if (!Number.isInteger(parsedBox) || parsedBox < 1 || parsedBox > 8) {
    return {
      status: 400,
      payload: { error: 'Veuillez choisir une boîte numérotée entre 1 et 8.' },
    };
  }

  const session = verifySessionPayload(sessionToken, sessionId);
  if (!session) {
    return { status: 403, payload: { error: 'Jeton de session invalide ou expiré.' } };
  }

  if (drawnSessions.has(sessionId)) {
    return {
      status: 409,
      payload: {
        error: 'Ce tirage a déjà été effectué pour cette session.',
        code: 'SESSION_ALREADY_DRAWN',
      },
    };
  }

  drawnSessions.add(sessionId);

  const { campaign, boxes, rewards } = await loadAuthoritativeGameConfig(session.campaignId);

  if (!campaign.isActive) {
    return { status: 403, payload: { error: 'Le jeu-concours est désactivé.' } };
  }

  if (campaign.singleAttemptPerUser) {
    playedFingerprints.add(`${session.campaignId}:${session.fingerprintHash}`);
    playedIpCampaigns.add(`${session.campaignId}:${session.ipHash}`);
  }

  const selectedBox = boxes.find((b) => b.boxNumber === parsedBox);
  const linkedReward = selectedBox
    ? rewards.find((r) => r.id === selectedBox.rewardId)
    : undefined;
  const losingReward =
    rewards.find((r) => !r.isWinning) || DEFAULT_REWARDS.find((r) => !r.isWinning)!;

  const serverUsedCount = linkedReward ? awardedRewardCounts.get(linkedReward.id) || 0 : 0;
  const availableStock = linkedReward
    ? Math.max(0, linkedReward.remainingQuantity - serverUsedCount)
    : 0;

  const boxActive = Boolean(selectedBox && selectedBox.isActive);
  const rewardEligible = Boolean(
    linkedReward && linkedReward.isActive && linkedReward.isWinning && availableStock > 0,
  );

  let won = false;
  if (boxActive && rewardEligible && selectedBox) {
    const effectiveWinPercent = Math.min(
      100,
      Math.max(0, (selectedBox.probabilityWeight * campaign.globalWinRatePercent) / 100),
    );
    const roll = crypto.randomInt(0, 10000) / 100;
    won = roll < effectiveWinPercent;
  }

  const finalReward = won && linkedReward ? linkedReward : losingReward;
  if (won && linkedReward) {
    awardedRewardCounts.set(linkedReward.id, serverUsedCount + 1);
  }

  const drawTimestamp = new Date().toISOString();
  const drawSignature = computeDrawSignature(
    participantId,
    sessionId,
    parsedBox,
    won,
    finalReward.id,
    drawTimestamp,
  );
  const referenceCode = `CLM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  return {
    status: 200,
    payload: {
      won,
      boxNumber: parsedBox,
      rewardId: finalReward.id,
      rewardTitle: finalReward.title,
      rewardDimensions: finalReward.dimensions,
      rewardDescription: finalReward.description,
      drawSignature,
      drawTimestamp,
      referenceCode,
    },
  };
}

export function verifyDrawSignaturePayload(body: any): { valid: boolean; error?: string } {
  const { participantId, sessionId, boxNumber, won, rewardId, drawTimestamp, drawSignature } =
    body || {};
  if (
    typeof participantId !== 'string' ||
    typeof sessionId !== 'string' ||
    typeof rewardId !== 'string' ||
    typeof drawTimestamp !== 'string' ||
    typeof drawSignature !== 'string'
  ) {
    return { valid: false, error: 'Données de vérification incomplètes.' };
  }

  const expected = computeDrawSignature(
    participantId,
    sessionId,
    Number(boxNumber),
    Boolean(won),
    rewardId,
    drawTimestamp,
  );

  const a = Buffer.from(drawSignature, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { valid };
}

export function resetServerSessionCache() {
  drawnSessions.clear();
  playedFingerprints.clear();
  playedIpCampaigns.clear();
  awardedRewardCounts.clear();
}

const ISO_COUNTRY_FR: Record<string, string> = {
  FR: 'France',
  BE: 'Belgique',
  CH: 'Suisse',
  DE: 'Allemagne',
  GB: 'Royaume-Uni',
  UK: 'Royaume-Uni',
  IT: 'Italie',
  ES: 'Espagne',
  PT: 'Portugal',
  NL: 'Pays-Bas',
  LU: 'Luxembourg',
  AT: 'Autriche',
  IE: 'Irlande',
  SE: 'Suède',
  DK: 'Danemark',
  NO: 'Norvège',
  FI: 'Finlande',
  PL: 'Pologne',
  GR: 'Grèce',
  CZ: 'République tchèque',
  CG: 'République du Congo',
  CD: 'RD Congo',
  CA: 'Canada',
  US: 'États-Unis',
  MA: 'Maroc',
  SN: 'Sénégal',
  CI: "Côte d'Ivoire",
  CM: 'Cameroun',
  GA: 'Gabon',
};

const VALID_EVENT_TYPES = new Set([
  'page_view',
  'gift_opened',
  'cta_participate_click',
  'whatsapp_share_click',
  'whatsapp_contact_click',
  'website_visit_click',
  'questionnaire_completed',
  'box_drawn',
]);

function isTrackRateLimited(clientIp: string): boolean {
  const ipHash = hashValue(clientIp);
  const now = Date.now();
  const entry = trackRateLimits.get(ipHash);
  if (!entry || now > entry.resetAt) {
    trackRateLimits.set(ipHash, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return false;
  }
  if (entry.count >= 160) {
    return true;
  }
  entry.count += 1;
  return false;
}

export function detectGeoAndDevice(params: {
  headers: Record<string, string | undefined>;
  userAgent: string;
  countryHint?: string;
}): { country: string; deviceType: 'Mobile' | 'Ordinateur' } {
  const { headers, userAgent, countryHint } = params;
  const isMobile = /android|iphone|ipad|ipod|mobile|blackberry|iemobile|opera mini/i.test(
    userAgent,
  );
  const deviceType: 'Mobile' | 'Ordinateur' = isMobile ? 'Mobile' : 'Ordinateur';

  let detectedCountry = '';

  // 1. Netlify x-nf-geo header (base64 JSON)
  const nfGeoRaw = headers['x-nf-geo'];
  if (nfGeoRaw) {
    try {
      const parsed = JSON.parse(Buffer.from(nfGeoRaw, 'base64').toString('utf8'));
      const code = String(parsed?.country?.code || '').toUpperCase();
      if (code && ISO_COUNTRY_FR[code]) {
        detectedCountry = ISO_COUNTRY_FR[code];
      } else if (parsed?.country?.name) {
        detectedCountry = String(parsed.country.name).slice(0, 80);
      }
    } catch {
      // Ignore invalid header
    }
  }

  // 2. Standard proxy/CDN country headers
  if (!detectedCountry) {
    const headerCode = String(
      headers['x-nf-country'] ||
        headers['cf-ipcountry'] ||
        headers['x-vercel-ip-country'] ||
        headers['x-appengine-country'] ||
        headers['x-country'] ||
        '',
    )
      .trim()
      .toUpperCase();

    if (headerCode && headerCode !== 'XX' && headerCode !== 'ZZ') {
      detectedCountry = ISO_COUNTRY_FR[headerCode] || headerCode;
    }
  }

  // 3. Country hint supplied by participant / timezone fallback
  if (!detectedCountry && typeof countryHint === 'string' && countryHint.trim().length >= 2) {
    detectedCountry = countryHint.trim().slice(0, 80);
  }

  // 4. Accept-Language regional tag fallback (e.g., fr-FR, fr-BE)
  if (!detectedCountry && headers['accept-language']) {
    const langMatch = headers['accept-language'].match(/[a-z]{2}-([A-Z]{2})/);
    if (langMatch && ISO_COUNTRY_FR[langMatch[1]]) {
      detectedCountry = ISO_COUNTRY_FR[langMatch[1]];
    }
  }

  if (!detectedCountry) {
    detectedCountry = 'Europe / International';
  }

  return { country: detectedCountry, deviceType };
}

export function trackInteractionServer(params: {
  body: any;
  clientIp: string;
  headers: Record<string, string | undefined>;
  userAgent: string;
}): { status: number; payload: Record<string, any> } {
  if (isTrackRateLimited(params.clientIp)) {
    return { status: 429, payload: { error: 'Limite de suivi atteinte.' } };
  }

  const { eventType, page, countryHint, whatsappNumber, targetLabel, visitorId } =
    params.body || {};

  if (typeof eventType !== 'string' || !VALID_EVENT_TYPES.has(eventType)) {
    return { status: 400, payload: { error: 'Type interaction invalide.' } };
  }

  const safeVisitorId =
    typeof visitorId === 'string' && /^[a-zA-Z0-9_-]{6,80}$/.test(visitorId)
      ? visitorId
      : `vis_${hashValue(params.clientIp + params.userAgent).slice(0, 16)}`;

  const safePage =
    typeof page === 'string' && page.trim().length >= 1
      ? page.trim().slice(0, 60)
      : 'home';

  const safeWhatsapp =
    typeof whatsappNumber === 'string' ? whatsappNumber.trim().slice(0, 32) : '';

  const safeTargetLabel =
    typeof targetLabel === 'string' ? targetLabel.trim().slice(0, 160) : '';

  const { country, deviceType } = detectGeoAndDevice({
    headers: params.headers,
    userAgent: params.userAgent,
    countryHint: typeof countryHint === 'string' ? countryHint : undefined,
  });

  return {
    status: 200,
    payload: {
      ok: true,
      visitorId: safeVisitorId,
      eventType,
      page: safePage,
      country,
      deviceType,
      whatsappNumber: safeWhatsapp,
      targetLabel: safeTargetLabel,
      trackedAt: new Date().toISOString(),
    },
  };
}

// Statistics & Admin Dashboard Passcode Gate
let claimedStatsCredential: { salt: string; hash: string } | null = null;
const statsAuthRateLimits = new Map<string, { count: number; resetAt: number }>();

function getEnvStatsPassword(): string {
  return (process.env.STATS_ADMIN_PASSWORD || '').trim();
}

function getStatsAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  if (getEnvStatsPassword().length > 0) return 'env';
  if (claimedStatsCredential !== null) return 'claimed';
  return 'unclaimed';
}

function getStatsCredentialVersion(): string {
  const mode = getStatsAuthMode();
  if (mode === 'env') {
    return crypto
      .createHash('sha256')
      .update(`env:${getEnvStatsPassword()}`)
      .digest('hex')
      .slice(0, 16);
  }
  if (mode === 'claimed' && claimedStatsCredential) {
    return crypto
      .createHash('sha256')
      .update(`claimed:${claimedStatsCredential.hash}`)
      .digest('hex')
      .slice(0, 16);
  }
  return 'unclaimed';
}

function isStatsAuthRateLimited(clientIp: string): boolean {
  const ipHash = hashValue(clientIp);
  const now = Date.now();
  const entry = statsAuthRateLimits.get(ipHash);
  if (!entry || now > entry.resetAt) {
    statsAuthRateLimits.set(ipHash, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  if (entry.count >= 10) {
    return true;
  }
  entry.count += 1;
  return false;
}

function signStatsToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 4 * 60 * 60 * 1000;
  const payload = {
    scope: 'stats_admin',
    v: getStatsCredentialVersion(),
    exp: expiresAt,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', DRAW_SIGNING_SECRET).update(encoded).digest('hex');
  return { token: `${encoded}.${sig}`, expiresAt };
}

export function verifyStatsBearerToken(authHeader: string | undefined | null): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', DRAW_SIGNING_SECRET)
    .update(encoded)
    .digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      scope?: string;
      v?: string;
      exp?: number;
    };
    if (!parsed || parsed.scope !== 'stats_admin') return false;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return false;
    if (parsed.v !== getStatsCredentialVersion()) return false;
    return true;
  } catch {
    return false;
  }
}

export function getStatsAuthStatusServer(authHeader: string | undefined | null): {
  configured: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
  authorized: boolean;
} {
  const mode = getStatsAuthMode();
  return {
    configured: mode !== 'unclaimed',
    mode,
    authorized: mode !== 'unclaimed' && verifyStatsBearerToken(authHeader),
  };
}

export function setupStatsPasswordServer(params: {
  body: any;
  clientIp: string;
}): { status: number; payload: Record<string, any> } {
  if (isStatsAuthRateLimited(params.clientIp)) {
    return {
      status: 429,
      payload: { error: 'Trop de tentatives. Veuillez patienter quelques minutes.' },
    };
  }

  if (getStatsAuthMode() !== 'unclaimed') {
    return {
      status: 403,
      payload: { error: 'Le mot de passe d’accès aux statistiques est déjà configuré.' },
    };
  }

  const password = params.body?.password;
  if (
    typeof password !== 'string' ||
    password.trim().length < 4 ||
    password.length > 128
  ) {
    return {
      status: 400,
      payload: { error: 'Veuillez saisir un mot de passe valide (au moins 4 caractères).' },
    };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  claimedStatsCredential = { salt, hash };

  statsAuthRateLimits.delete(hashValue(params.clientIp));
  const { token, expiresAt } = signStatsToken();
  return {
    status: 200,
    payload: {
      ok: true,
      token,
      expiresAt,
      mode: 'claimed',
    },
  };
}

export function loginStatsPasswordServer(params: {
  body: any;
  clientIp: string;
}): { status: number; payload: Record<string, any> } {
  if (isStatsAuthRateLimited(params.clientIp)) {
    return {
      status: 429,
      payload: {
        error: 'Trop de tentatives infructueuses. Veuillez réessayer dans 15 minutes.',
      },
    };
  }

  const mode = getStatsAuthMode();
  if (mode === 'unclaimed') {
    return {
      status: 409,
      payload: {
        error: 'Aucun mot de passe configuré pour le moment.',
        needsSetup: true,
      },
    };
  }

  const password = params.body?.password;
  if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
    return { status: 400, payload: { error: 'Veuillez saisir votre mot de passe.' } };
  }

  let matched = false;
  if (mode === 'env') {
    const envPass = getEnvStatsPassword();
    const cmpSalt = crypto.randomBytes(16);
    const suppliedKey = crypto.scryptSync(password, cmpSalt, 64);
    const expectedKey = crypto.scryptSync(envPass, cmpSalt, 64);
    matched = crypto.timingSafeEqual(suppliedKey, expectedKey);
  } else if (claimedStatsCredential) {
    const suppliedKey = crypto.scryptSync(password, claimedStatsCredential.salt, 64);
    const expectedKey = Buffer.from(claimedStatsCredential.hash, 'hex');
    matched =
      suppliedKey.length === expectedKey.length &&
      crypto.timingSafeEqual(suppliedKey, expectedKey);
  }

  if (!matched) {
    return { status: 401, payload: { error: 'Mot de passe incorrect.' } };
  }

  statsAuthRateLimits.delete(hashValue(params.clientIp));
  const { token, expiresAt } = signStatsToken();
  return {
    status: 200,
    payload: {
      ok: true,
      token,
      expiresAt,
      mode,
    },
  };
}

