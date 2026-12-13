/**
 * ذخیره امتیاز کاربران تبیین‌یار — نمونه Cloudflare Worker
 *
 * چرا سرور لازم است؟
 *   امتیاز در مرورگر قابل دستکاری است. برای امتیاز معتبر، initData باید در سرور
 *   با توکن برنامک ایتا اعتبارسنجی شود (طبق مستندات: احراز هویت با hash).
 *
 * راه‌اندازی:
 *   1) یک Worker بساز و این فایل را deploy کن.
 *   2) متغیر محیطی BOT_TOKEN را با توکن برنامک ایتا تنظیم کن.
 *   3) یک KV Namespace با نام SCORE_KV بساز و با نام SCORE_KV به Worker bind کن.
 *   4) آدرس Worker را در index.html در متغیر SCORE_API قرار بده.
 *
 * مسیرها:
 *   POST /answer  { initData, correct }  → { points, answered, correct }
 *   POST /score   { initData }           → { points, answered, correct }
 */
export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: cors });
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: 'method_not_allowed' }, 405, cors);
    }

    const url = new URL(request.url);
    if (url.pathname !== '/answer' && url.pathname !== '/score') {
      return json({ ok: false, error: 'not_found' }, 404, cors);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'bad_json' }, 400, cors);
    }

    const user = await validateInitData(body.initData, env.BOT_TOKEN);
    if (!user) {
      return json({ ok: false, error: 'invalid_init_data' }, 401, cors);
    }

    const key = 'score:' + user.id;
    const saved = (await env.SCORE_KV.get(key, 'json')) || { points: 0, answered: 0, correct: 0 };

    if (url.pathname === '/score') {
      return json({ ok: true, ...saved }, 200, cors);
    }

    saved.answered += 1;
    if (body.correct === true) {
      saved.correct += 1;
      saved.points += 25;
    } else {
      saved.points += 5;
    }

    await env.SCORE_KV.put(key, JSON.stringify(saved));
    return json({ ok: true, ...saved }, 200, cors);
  }
};

/* اعتبارسنجی initData طبق مستندات ایتا (HMAC-SHA256) */
async function validateInitData(initData, botToken) {
  if (!initData || !botToken) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;

  /* داده‌های قدیمی‌تر از یک روز پذیرفته نمی‌شوند */
  const authDate = Number(params.get('auth_date') || 0);
  if (!authDate || Date.now() / 1000 - authDate > 86400) return null;

  params.delete('hash');

  const dataCheckString = [...params.entries()]
    .map(([k, v]) => k + '=' + v)
    .sort()
    .join('\n');

  const enc = new TextEncoder();
  const secret = await crypto.subtle.sign(
    'HMAC',
    await crypto.subtle.importKey('raw', enc.encode('WebAppData'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
    enc.encode(botToken)
  );

  const signature = await crypto.subtle.sign(
    'HMAC',
    await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
    enc.encode(dataCheckString)
  );

  const hex = [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (hex !== hash) return null;

  const user = JSON.parse(params.get('user') || 'null');
  return user && typeof user.id === 'number' ? user : null;
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors }
  });
}
