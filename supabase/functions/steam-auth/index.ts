import { createClient } from 'npm:@supabase/supabase-js@2.90.1';

const steam = 'https://steamcommunity.com/openid/login';
const endpoint = Deno.env.get('STEAM_AUTH_URL')!;
const game = new URL(Deno.env.get('STEAM_GAME_URL')!);
const base = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(base, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = {
  'Access-Control-Allow-Origin': game.origin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const hex = /^[a-f0-9]{64}$/;
function json(body: unknown, status = 200) { return Response.json(body, { status, headers: cors }); }
function callback(state: string) {
  const url = new URL(endpoint);
  url.searchParams.set('state', state);
  return url.href;
}
function returnToGame(key: string, value: string) {
  const url = new URL(game);
  url.searchParams.set(key, value);
  return new Response(null, { status: 303, headers: { Location: url.href, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
async function sha256(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function accept(url: URL) {
  const query = url.searchParams;
  const state = query.get('state') ?? '';
  const claimed = query.get('openid.claimed_id') ?? '';
  const steamId = /^https:\/\/steamcommunity\.com\/openid\/id\/([0-9]{17})$/.exec(claimed)?.[1];
  if (!uuid.test(state) || !steamId || query.get('openid.mode') !== 'id_res'
    || query.get('openid.identity') !== claimed || query.get('openid.op_endpoint') !== steam
    || query.get('openid.return_to') !== callback(state)) return returnToGame('steam_error', 'verification');
  const attempt = await admin.from('rumble_steam_attempts').select('id').eq('id', state)
    .is('steam_id', null).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (attempt.error || !attempt.data) return returnToGame('steam_error', 'expired');
  const proof = new URLSearchParams([...query].filter(([key]) => key.startsWith('openid.')));
  proof.set('openid.mode', 'check_authentication');
  const verified = await fetch(steam, { method: 'POST', body: proof, redirect: 'error', signal: AbortSignal.timeout(7000) });
  if (!verified.ok || !(await verified.text()).split(/\r?\n/).includes('is_valid:true')) {
    return returnToGame('steam_error', 'verification');
  }
  const done = await admin.from('rumble_steam_attempts').update({ steam_id: steamId }).eq('id', state)
    .is('steam_id', null).gt('expires_at', new Date().toISOString()).select('id').maybeSingle();
  return done.data ? returnToGame('steam_ticket', state) : returnToGame('steam_error', 'expired');
}

Deno.serve(async req => {
  const url = new URL(req.url);
  try {
    if (req.method === 'GET') return await accept(url);
    if (req.headers.get('Origin') && req.headers.get('Origin') !== game.origin) return json({ error: 'origin' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    const { method, challenge, ticket, verifier } = await req.json();
    if (method === 'begin' && typeof challenge === 'string' && hex.test(challenge)) {
      await admin.from('rumble_steam_attempts').delete().lt('expires_at', new Date().toISOString());
      const { data, error } = await admin.from('rumble_steam_attempts').insert({ challenge }).select('id').single();
      if (error || !data) return json({ error: 'attempt' }, 503);
      const login = new URL(steam);
      login.search = new URLSearchParams({
        'openid.ns': 'http://specs.openid.net/auth/2.0',
        'openid.mode': 'checkid_setup',
        'openid.return_to': callback(data.id),
        'openid.realm': new URL(endpoint).origin + '/',
        'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
        'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
      }).toString();
      return json({ login: login.href });
    }
    if (method === 'redeem' && typeof ticket === 'string' && uuid.test(ticket)
      && typeof verifier === 'string' && hex.test(verifier)) {
      const { data: steamId, error } = await admin.rpc('rumble_take_steam_attempt', { ticket, proof: await sha256(verifier) });
      if (error || typeof steamId !== 'string' || !/^\d{17}$/.test(steamId)) return json({ error: 'ticket' }, 403);
      const account = await admin.from('rumble_steam_accounts').select('user_id').eq('steam_id', steamId).maybeSingle();
      if (account.error) return json({ error: 'account' }, 503);
      let userId = account.data?.user_id as string | undefined;
      if (!userId) {
        const created = await admin.auth.admin.createUser({ email: crypto.randomUUID() + '@steam.invalid', email_confirm: true });
        if (created.error || !created.data.user) return json({ error: 'account' }, 503);
        const id = created.data.user.id;
        const linked = await admin.from('rumble_steam_accounts').upsert({ steam_id: steamId, user_id: id },
          { onConflict: 'steam_id', ignoreDuplicates: true });
        const stored = await admin.from('rumble_steam_accounts').select('user_id').eq('steam_id', steamId).maybeSingle();
        userId = stored.data?.user_id as string | undefined;
        if (id !== userId && !stored.error) await admin.auth.admin.deleteUser(id);
        if (linked.error || !userId) return json({ error: 'account' }, 503);
      }
      const accountUser = await admin.auth.admin.getUserById(userId);
      const email = accountUser.data.user?.email;
      if (accountUser.error || !email?.endsWith('@steam.invalid')) return json({ error: 'account' }, 503);
      const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
      if (linkError || link?.user?.id !== userId || !link.properties?.hashed_token) return json({ error: 'account' }, 503);
      const browser = createClient(base, Deno.env.get('SUPABASE_ANON_KEY')!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error: otpError } = await browser.auth.verifyOtp({ type: 'magiclink', token_hash: link.properties.hashed_token });
      if (otpError || !data.session) return json({ error: 'session' }, 503);
      const { access_token, refresh_token } = data.session;
      return json({ access_token, refresh_token });
    }
    return json({ error: 'parameters' }, 400);
  } catch {
    return req.method === 'GET' ? returnToGame('steam_error', 'verification') : json({ error: 'request' }, 400);
  }
});
