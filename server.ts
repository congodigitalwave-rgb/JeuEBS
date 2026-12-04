import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  DEFAULT_CAMPAIGN,
  DEFAULT_MYSTERY_BOXES,
  DEFAULT_REWARDS,
  CampaignConfig,
  MysteryBoxConfig,
  RewardConfig,
} from './src/lib/defaults.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const DRAW_SIGNING_SECRET =
  process.env.DRAW_SIGNING_SECRET && process.env.DRAW_SIGNING_SECRET.trim().length >= 16
    ? process.env.DRAW_SIGNING_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const BOOTSTRAPPED_ADMIN_EMAIL = 'congodigitalwave@gmail.com';

interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

interface ServerSessionRecord {
  sessionId: string;
  participationNumber: string;
  campaignId: string;
  fingerprintHash: string;
  ipHash: string;
  createdAtMs: number;
  drawn: boolean;
}

// Authoritative in-memory anti-replay & rate-limit state
const issuedSessions = new Map<string, ServerSessionRecord>();
const playedFingerprints = new Set<string>();
const playedIpCampaigns = new Set<string>();
const awardedRewardCounts = new Map<string, number>();
const ipRateLimits = new Map<string, { count: number; resetAt: number }>();

function hashValue(input: string): string {
  return crypto.createHmac('sha256', DRAW_SIGNING_SECRET).update(input).digest('hex');
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(req: Request, res: Response, next: NextFunction) {
  const ipHash = hashValue(getClientIp(req));
  const now = Date.now();
  const entry = ipRateLimits.get(ipHash);
  if (!entry || now > entry.resetAt) {
    ipRateLimits.set(ipHash, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return next();
  }
  if (entry.count >= 45) {
    return res.status(429).json({
      error: 'Trop de requêtes détectées. Veuillez patienter quelques minutes avant de réessayer.',
    });
  }
  entry.count += 1;
  return next();
}

// Parse Firestore REST API typed field values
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

async function fetchPublicCollection(collectionName: string): Promise<Array<{ id: string; data: Record<string, any> }>> {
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

async function loadAuthoritativeGameConfig(campaignId: string): Promise<{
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

function signSessionToken(sessionId: string, participantNonce: string): string {
  const payload = `${sessionId}.${participantNonce}`;
  const sig = crypto.createHmac('sha256', DRAW_SIGNING_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string, expectedSessionId: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [sessionId, nonce, sig] = parts;
  if (sessionId !== expectedSessionId) return false;
  const expectedSig = crypto
    .createHmac('sha256', DRAW_SIGNING_SECRET)
    .update(`${sessionId}.${nonce}`)
    .digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

function computeDrawSignature(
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

async function requireAdminAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentification administrateur requise.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      return res.status(403).json({ error: 'Adresse e-mail non vérifiée.' });
    }
    const isSuperAdmin = decoded.email === BOOTSTRAPPED_ADMIN_EMAIL;
    if (!isSuperAdmin) {
      // Check administrators collection via Firestore REST API using caller's ID token
      const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/administrators/${decoded.uid}`;
      const docResp = await fetch(adminDocUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!docResp.ok) {
        return res.status(403).json({ error: 'Accès refusé : droits administrateur requis.' });
      }
      const docJson = await docResp.json();
      const parsed = parseFirestoreDoc(docJson);
      if (!parsed || parsed.data.isActive !== true) {
        return res.status(403).json({ error: 'Compte administrateur inactif ou non autorisé.' });
      }
    }
    req.user = decoded;
    return next();
  } catch (err) {
    console.error('Admin token verification failed:', err);
    return res.status(401).json({ error: 'Jeton d’authentification invalide.' });
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ebs-fret-maritime-contest' });
  });

  // Step 1/2: Initialize a server-authoritative game session after questionnaire consent
  app.post('/api/game/session', checkRateLimit, async (req, res) => {
    try {
      const { campaignId, fingerprintHash, consentGiven, website } = req.body || {};

      // Anti-bot honeypot check
      if (typeof website === 'string' && website.trim().length > 0) {
        return res.status(400).json({ error: 'Requête rejetée par le filtre anti-robot.' });
      }

      if (consentGiven !== true) {
        return res.status(400).json({
          error: 'Votre consentement explicite est requis pour enregistrer votre participation.',
        });
      }

      const safeCampaignId =
        typeof campaignId === 'string' && /^[a-zA-Z0-9_-]{2,80}$/.test(campaignId)
          ? campaignId
          : DEFAULT_CAMPAIGN.id;

      const safeFingerprint =
        typeof fingerprintHash === 'string' && fingerprintHash.trim().length >= 8
          ? fingerprintHash.trim().slice(0, 128)
          : hashValue(getClientIp(req) + (req.headers['user-agent'] || ''));

      const { campaign } = await loadAuthoritativeGameConfig(safeCampaignId);

      if (!campaign.isActive) {
        return res.status(403).json({
          error: 'Le jeu-concours est actuellement suspendu ou clôturé par EBS FRET MARITIME.',
        });
      }

      const endMs = new Date(campaign.endDate).getTime();
      if (!Number.isNaN(endMs) && Date.now() > endMs) {
        return res.status(403).json({
          error: 'La période officielle du Grand Jeu-Concours est clôturée.',
        });
      }

      const ipHash = hashValue(getClientIp(req));
      const fpKey = `${safeCampaignId}:${safeFingerprint}`;
      const ipKey = `${safeCampaignId}:${ipHash}`;

      if (campaign.singleAttemptPerUser) {
        if (playedFingerprints.has(fpKey) || playedIpCampaigns.has(ipKey)) {
          return res.status(409).json({
            error:
              'Une participation a déjà été enregistrée depuis cet appareil pour ce jeu-concours (1 seule participation autorisée par le règlement).',
            code: 'ALREADY_PARTICIPATED',
          });
        }
      }

      const sessionId = `sess_${crypto.randomBytes(10).toString('hex')}`;
      const nonce = crypto.randomBytes(12).toString('hex');
      const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
      const participationNumber = `EBS-2026-${randomPart}`;

      issuedSessions.set(sessionId, {
        sessionId,
        participationNumber,
        campaignId: campaign.id,
        fingerprintHash: safeFingerprint,
        ipHash,
        createdAtMs: Date.now(),
        drawn: false,
      });

      const sessionToken = signSessionToken(sessionId, nonce);
      return res.json({
        sessionId,
        participationNumber,
        sessionToken,
        campaignId: campaign.id,
      });
    } catch (error) {
      console.error('Error creating game session:', error);
      return res.status(500).json({ error: 'Impossible de démarrer la session de jeu.' });
    }
  });

  // Step 2: Execute authoritative server-side mystery box draw
  app.post('/api/game/draw', checkRateLimit, async (req, res) => {
    try {
      const { sessionId, sessionToken, participantId, boxNumber } = req.body || {};

      if (
        typeof sessionId !== 'string' ||
        typeof sessionToken !== 'string' ||
        typeof participantId !== 'string' ||
        !/^[a-zA-Z0-9_-]{4,128}$/.test(participantId)
      ) {
        return res.status(400).json({ error: 'Paramètres de session invalides.' });
      }

      const parsedBox = Number(boxNumber);
      if (!Number.isInteger(parsedBox) || parsedBox < 1 || parsedBox > 8) {
        return res.status(400).json({ error: 'Veuillez choisir une boîte numérotée entre 1 et 8.' });
      }

      if (!verifySessionToken(sessionToken, sessionId)) {
        return res.status(403).json({ error: 'Jeton de session invalide ou altéré.' });
      }

      const session = issuedSessions.get(sessionId);
      if (!session) {
        return res.status(404).json({ error: 'Session de jeu introuvable ou expirée.' });
      }

      if (session.drawn) {
        return res.status(409).json({
          error: 'Ce tirage a déjà été effectué pour cette session.',
          code: 'SESSION_ALREADY_DRAWN',
        });
      }

      // Lock session immediately to prevent race-condition double draws
      session.drawn = true;

      const { campaign, boxes, rewards } = await loadAuthoritativeGameConfig(session.campaignId);

      if (!campaign.isActive) {
        return res.status(403).json({ error: 'Le jeu-concours est désactivé.' });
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
        const roll = crypto.randomInt(0, 10000) / 100; // 0.00 to 99.99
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

      return res.json({
        won,
        boxNumber: parsedBox,
        rewardId: finalReward.id,
        rewardTitle: finalReward.title,
        rewardDimensions: finalReward.dimensions,
        rewardDescription: finalReward.description,
        drawSignature,
        drawTimestamp,
        referenceCode,
      });
    } catch (error) {
      console.error('Error executing game draw:', error);
      return res.status(500).json({ error: 'Erreur lors du tirage sécurisé côté serveur.' });
    }
  });

  // Admin verification endpoint (zero IAM required; verifies ID token + HMAC draw signature)
  app.post('/api/admin/verify-draw', requireAdminAuth, (req: AuthRequest, res) => {
    const { participantId, sessionId, boxNumber, won, rewardId, drawTimestamp, drawSignature } =
      req.body || {};

    if (
      typeof participantId !== 'string' ||
      typeof sessionId !== 'string' ||
      typeof rewardId !== 'string' ||
      typeof drawTimestamp !== 'string' ||
      typeof drawSignature !== 'string'
    ) {
      return res.status(400).json({ valid: false, error: 'Données de vérification incomplètes.' });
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
    return res.json({ valid, verifiedBy: req.user?.email });
  });

  // Admin reset server anti-replay memory cache (e.g., when admin tests or resets campaign)
  app.post('/api/admin/reset-session-cache', requireAdminAuth, (_req: AuthRequest, res) => {
    playedFingerprints.clear();
    playedIpCampaigns.clear();
    awardedRewardCounts.clear();
    return res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EBS Fret Maritime server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
