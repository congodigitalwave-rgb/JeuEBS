import {
  createGameSession,
  executeGameDraw,
  getStatsAuthStatusServer,
  loginStatsPasswordServer,
  resetServerSessionCache,
  setupStatsPasswordServer,
  trackInteractionServer,
  verifyAdminBearerToken,
  verifyDrawSignaturePayload,
} from '../../src/server/contest-engine.ts';

function jsonResponse(data: Record<string, any>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/(\.netlify\/functions\/api|api)/, '') || '/';

  const clientIp =
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown';
  const userAgent = req.headers.get('user-agent') || '';

  if (req.method === 'GET' && route === '/health') {
    return jsonResponse({ status: 'ok', service: 'ebs-fret-maritime-contest', runtime: 'netlify' });
  }

  if (req.method === 'POST' && route === '/game/session') {
    try {
      const body = await req.json();
      const result = await createGameSession({ body, clientIp, userAgent });
      return jsonResponse(result.payload, result.status);
    } catch (err) {
      console.error('Netlify /game/session error:', err);
      return jsonResponse({ error: 'Impossible de démarrer la session de jeu.' }, 500);
    }
  }

  if (req.method === 'POST' && route === '/game/draw') {
    try {
      const body = await req.json();
      const result = await executeGameDraw({ body, clientIp });
      return jsonResponse(result.payload, result.status);
    } catch (err) {
      console.error('Netlify /game/draw error:', err);
      return jsonResponse({ error: 'Erreur lors du tirage sécurisé côté serveur.' }, 500);
    }
  }

  if (req.method === 'POST' && route === '/admin/verify-draw') {
    const authCheck = await verifyAdminBearerToken(req.headers.get('authorization'));
    if (!authCheck.ok) {
      return jsonResponse({ error: authCheck.error }, authCheck.status);
    }
    try {
      const body = await req.json();
      const verified = verifyDrawSignaturePayload(body);
      if (verified.error) {
        return jsonResponse({ valid: false, error: verified.error }, 400);
      }
      return jsonResponse({ valid: verified.valid, verifiedBy: authCheck.user.email });
    } catch {
      return jsonResponse({ valid: false, error: 'Requête invalide.' }, 400);
    }
  }

  if (req.method === 'POST' && route === '/admin/reset-session-cache') {
    const authCheck = await verifyAdminBearerToken(req.headers.get('authorization'));
    if (!authCheck.ok) {
      return jsonResponse({ error: authCheck.error }, authCheck.status);
    }
    resetServerSessionCache();
    return jsonResponse({ ok: true });
  }

  if (req.method === 'POST' && route === '/analytics/track') {
    try {
      const body = await req.json();
      const result = trackInteractionServer({
        body,
        clientIp,
        headers: {
          'x-nf-geo': req.headers.get('x-nf-geo') || undefined,
          'x-nf-country': req.headers.get('x-nf-country') || undefined,
          'cf-ipcountry': req.headers.get('cf-ipcountry') || undefined,
          'x-vercel-ip-country': req.headers.get('x-vercel-ip-country') || undefined,
          'x-appengine-country': req.headers.get('x-appengine-country') || undefined,
          'x-country': req.headers.get('x-country') || undefined,
          'accept-language': req.headers.get('accept-language') || undefined,
        },
        userAgent,
      });
      return jsonResponse(result.payload, result.status);
    } catch {
      return jsonResponse({ error: 'Payload analytique invalide.' }, 400);
    }
  }

  if (req.method === 'GET' && route === '/admin/stats-auth/status') {
    return jsonResponse(getStatsAuthStatusServer(req.headers.get('authorization')));
  }

  if (req.method === 'POST' && route === '/admin/stats-auth/setup') {
    try {
      const body = await req.json();
      const result = setupStatsPasswordServer({ body, clientIp });
      return jsonResponse(result.payload, result.status);
    } catch {
      return jsonResponse({ error: 'Requête invalide.' }, 400);
    }
  }

  if (req.method === 'POST' && route === '/admin/stats-auth/login') {
    try {
      const body = await req.json();
      const result = loginStatsPasswordServer({ body, clientIp });
      return jsonResponse(result.payload, result.status);
    } catch {
      return jsonResponse({ error: 'Requête invalide.' }, 400);
    }
  }

  return jsonResponse({ error: 'Route API introuvable.' }, 404);
}
