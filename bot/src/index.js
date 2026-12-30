/* Turkiya telefon bozori: Basit oflayn paytda uning akkauntidan javob beradigan bot.
   Do'kondagi telefonlarni products.json dan o'qiydi. Token kodda yo'q, Cloudflare sirida turadi (BOT_TOKEN). */
const STOCK = 'https://raw.githubusercontent.com/arabiybola/dokon/main/products.json';
const APP = 'https://t.me/Turkiya_Telefon_kassa_bot/dokon';
const CH = 'https://t.me/turkiya_telefon_bozori';
const PHONE = '+90 551 477 48 01';
const MIN = 60e3, HOUR = 60 * MIN;
const ONLINE = 10 * MIN;      // Basit oxirgi yozganidan keyin shuncha vaqt "onlayn" hisoblanadi
const QUIET = 3 * HOUR;       // Basit shu chatda yozgan bo'lsa, bot shuncha vaqt aralashmaydi
const AGAIN = 6 * HOUR;       // bir xil umumiy javob shu vaqtdan oldin takrorlanmaydi

/* ---------- matnni tushunish ---------- */
const CYR = [[/айфон|айфо́н|афон/g, 'iphone'], [/самсунг/g, 'samsung'], [/галакси/g, 'galaxy'], [/редми/g, 'redmi'], [/ноут|нот(?=\s*\d)/g, 'note'], [/сяоми|ксиоми/g, 'xiaomi'], [/айпад/g, 'ipad'], [/про/g, 'pro'], [/макс/g, 'max'], [/мини/g, 'mini'], [/плюс/g, 'plus'], [/ультра/g, 'ultra']];
export const norm = s => {
  let t = String(s || '').toLowerCase().replace(/[’‘ʻʼ`´]/g, "'");
  for (const [a, b] of CYR) t = t.replace(a, b);
  return t.replace(/i\s*phone|ayfon|aypon|ifon|ayfo'n/g, 'iphone').replace(/samsun[gk]?\b/g, 'samsung').replace(/ay?pad\b/g, 'ipad')
    .replace(/pro\s*max|promaks|pro\s*maks/g, 'pro max').replace(/\bpm\b/g, 'pro max').replace(/\bmaks\b/g, 'max').replace(/(iphone|note|redmi|ipad)(?=\d)/g, '$1 ').replace(/(\d)(?=(pro|max|mini|plus|ultra|fe)\b)/g, '$1 ').replace(/\s+/g, ' ').trim();
};
export const lang = s => {
  const t = String(s || '').toLowerCase();
  if (/[а-яё]/.test(t)) return /[ўқғҳ]|борми|канча|нарх|керак|ассалом|салом/.test(t) ? 'uz' : 'ru';
  return /merhaba|selam\b|fiyat|ne kadar|kaç|\bvar m[ıi]\b|abi\b|kardeş|teşekkür|nerede|takas|ikinci el|günaydın|iyi (günler|akşamlar)|son ne olur|[ığş]/.test(t) ? 'tr' : 'uz';
};
const EXTRA = ['pro', 'max', 'mini', 'plus', 'ultra', 'fe', 'air', 'lite', 'se', 'e'];
const words = s => norm(s).replace(/\+/g, ' plus ').split(/[^a-z0-9]+/).filter(Boolean);
/* model so'ralganmi: {brand, key:['16','pro','max'], mem, label} */
export function asked(text) {
  const t = ' ' + norm(text).replace(/\+/g, ' plus ') + ' ';
  const mem = /\b(64|128|256|512)\s*(gb|г|g|гб|talik|lik)?\b/.exec(t.replace(/\b(?:iphone|note|ipad)\s\d+/g, ''))?.[1] || (/\b1\s*(tb|тб)\b/.test(t) ? '1024' : '');
  const ex = m => (m || '').trim().split(' ').filter(Boolean);
  let m = /\b(?:galaxy |samsung |galaxy s?amsung )?([asmz])\s?(\d{2})\b((?: (?:fe|ultra|plus))*)/.exec(t);
  if (m && (/samsung|galaxy/.test(t) || !/iphone/.test(t))) return { brand: 'samsung', key: [m[1] + m[2], ...ex(m[3])], mem, label: 'Samsung ' + m[1].toUpperCase() + m[2] + ex(m[3]).map(x => ' ' + cap(x)).join('') };
  m = /\b(redmi|xiaomi|poco|mi)\b((?: note)?)\s?(?:([a-z]?\d{1,2}[a-z]?)\b)?((?: (?:pro|plus|ultra|lite|max))*)/.exec(t);
  if (m && m[3]) return { brand: 'redmi', key: [...ex(m[2]), m[3], ...ex(m[4])], mem, label: cap(m[1]) + (m[2] ? ' Note' : '') + ' ' + m[3].toUpperCase() + ex(m[4]).map(x => ' ' + cap(x)).join('') };
  m = /\biphone\b[^\d]{0,12}?\b(1[0-9]|[678]|xs|xr|x|se)\b((?: (?:pro|max|mini|plus|air|e))*)/.exec(t) || /\b(1[1-9]|xs|xr)\b((?: (?:pro|max|mini|plus))+)/.exec(t) || /^ (1[1-9]|xr|xs)(?:-?(?:si|chi))? (?:bormi|bor mi|narx\S*|qancha|necha|var mi|var mı|есть|сколько|kerak)/.exec(t);
  if (m) return { brand: 'iphone', key: [m[1], ...ex(EXTRA.some(e => (m[2] || '').includes(e)) ? m[2] : '')], mem, label: 'iPhone ' + (/^x/.test(m[1]) ? m[1].toUpperCase() : m[1] === 'se' ? 'SE' : m[1]) + ex(EXTRA.some(e => (m[2] || '').includes(e)) ? m[2] : '').map(x => ' ' + cap(x)).join('') };
  m = /\b(iphone|samsung|galaxy|redmi|xiaomi|ipad|honor|poco|oppo|vivo|realme|huawei|macbook|airpods)\b/.exec(t);
  if (m) return { brand: m[1] === 'galaxy' ? 'samsung' : m[1], key: [], mem, label: m[1] === 'iphone' ? 'iPhone' : m[1] === 'ipad' ? 'iPad' : m[1] === 'airpods' ? 'AirPods' : cap(m[1] === 'galaxy' ? 'samsung' : m[1]) };
  return null;
}
const cap = s => s === 'fe' ? 'FE' : s[0].toUpperCase() + s.slice(1);
const num = k => +String(k.find(x => /\d/.test(x)) || '').replace(/\D/g, '') || 0;
export function find(q, items) {
  const L = items.filter(i => i && i.name && +i.price > 0), same = L.filter(i => norm(i.name).includes(q.brand === 'redmi' ? 'redmi' : q.brand));
  let hit = q.key.length ? same.filter(i => { const w = words(i.name); return q.key.every(k => w.includes(k)) && !w.some(x => EXTRA.includes(x) && !q.key.includes(x)) }) : same;
  const memOk = q.mem ? hit.filter(i => String(i.mem || '').replace(/\D/g, '') === (q.mem === '1024' ? '1' : q.mem)) : hit;
  const exact = memOk.length ? memOk : hit;
  const n = num(q.key), near = i => { const w = words(i.name); return Math.abs(num(w) - n) - .4 * q.key.filter(k => w.includes(k)).length };
  const alt = (same.length ? same : L.filter(i => i.kind !== 'acc')).filter(i => !exact.includes(i)).sort((a, b) => near(a) - near(b)).slice(0, 3);
  return { exact: exact.filter(i => !i.held).slice(0, 4), held: exact.filter(i => i.held), alt: alt.filter(i => !i.held), memMiss: !!q.mem && hit.length > 0 && !memOk.length };
}
/* so'z chegarasi JS'da kirillga ishlamaydi, shuning uchun oddiy ro'yxat */
const RX = {
  thanks: /^(rahmat|raxmat|katta rahmat|ok|okay|xop|xo'p|hop|ho'p|mayli|tushunarli|teşekkürler|tamam|sağol|eyvallah|спасибо|ок|хорошо|понял|рахмат)[\s.!🙏👍]*$/,
  addr: /manzil|qayer|qatta|lokatsiya|lakatsiya|joylashuv|adres|nerede|konum|где вы|где наход|адрес|локац/,
  swap: /obmen|almashtir|almashish|takas|обмен|алмашт/,
  deal: /arzon|chegirma|tushib ber|tushir|oxirgi narx|oxiri qancha|kelish|skidka|indirim|son ne olur|son fiyat|скидк|дешевле|уступ|торг|\d{4,6}\s*(₺|tl|lira)?\s*(ga|qa|e|a|ye|за)?\s*(ber|sot|bo'l|olaman|olsam|ver|отда|прода)/,
  pay: /nasiya|bo'lib to'|muddatli|kredit|taksit|рассрочк|кредит|насия/,
  ship: /dostavka|yetkaz|kargo|yubora ol|pochta|доставк|отправ/,
  list: /nima(lar)? bor|qanaqa telefon|qanday telefon|telefon(lar)? bormi|narxlar|telefon kerak|telefon olmoqchi|neler var|hangi telefon|telefon var|что есть|какие телефон|есть телефон|нужен телефон|цены/,
  hello: /^(assalom|asalom|salom|slm|salam|selam|merhaba|alo|привет|здравств|ассалом|салом|добрый|hello|hi\b)/,
  price: /narx|qancha|necha|fiyat|ne kadar|kaç|сколько|цена|нарх|канча|bormi|bor mi|var m[ıi]|есть|борми/,
};
/* ---------- javob matni ---------- */
const money = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '.') + ' ₺';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const T = {
  uz: { hi: "Assalomu alaykum! 👋", off: "Basit hozir onlayn emas, kelishi bilan o'zi yozadi.", have: "Ha, bor ✅", list: "Hozir sotuvda bor telefonlar:", no: m => `Hozir ${m} yo'q 😔`, alt: "Lekin mana bular bor, yoqib qolishi mumkin:", mem: "Bu xotirada yo'q, mana shunisi bor:", held: m => `${m} bor, lekin hozir band qilingan 🔒`, bat: 'batareya', shop: "Rasmlari va hamma telefonlar", want: "Kerakli modelingizni yozib qoldiring, topilsa Basit xabar beradi.", ask: "Qaysi telefon kerak? Modelini yozing, masalan: iPhone 13 Pro.", addr: `📍 Istanbul, Aksaray.\nAniq joyni Basit yuboradi. Telefon: ${PHONE}`, swap: "Ha, obmen qilamiz ♻️\nTelefoningizning modeli, xotirasi, batareyasi va holatini yozing, rasmini ham tashlang. Narxini Basit aytadi.", deal: "Narx bo'yicha Basit bilan kelishasiz, men chegirma ayta olmayman 🙂 Kelishi bilan yozadi.", pay: "To'lov shartlarini Basitning o'zi aytadi, kelishi bilan yozadi.", ship: "Yetkazib berishni Basit bilan kelishasiz. Shahringizni yozib qoldiring.", keep: "Yoqqan bo'lsa yozing, qachon ko'rishni Basit kelishadi.", auto: '🤖 Avtomatik javob' },
  tr: { hi: 'Merhaba! 👋', off: 'Basit şu an çevrimdışı, gelince size yazacak.', have: 'Evet, var ✅', list: 'Şu an satışta olan telefonlar:', no: m => `Şu an ${m} yok 😔`, alt: 'Ama bunlar var, beğenebilirsiniz:', mem: 'Bu hafızada yok, şu var:', held: m => `${m} var ama şu an rezerve 🔒`, bat: 'pil', shop: 'Fotoğraflar ve tüm telefonlar', want: 'İstediğiniz modeli yazın, bulununca Basit haber verir.', ask: 'Hangi telefonu arıyorsunuz? Modelini yazın, örneğin: iPhone 13 Pro.', addr: `📍 İstanbul, Aksaray.\nTam konumu Basit gönderecek. Telefon: ${PHONE}`, swap: 'Evet, takas var ♻️\nTelefonunuzun modelini, hafızasını, pil sağlığını ve durumunu yazın, fotoğraf da gönderin. Fiyatı Basit söyler.', deal: 'Fiyatı Basit ile konuşursunuz, ben indirim yapamıyorum 🙂 Gelince yazacak.', pay: 'Ödeme koşullarını Basit söyler, gelince yazacak.', ship: 'Kargo konusunu Basit ile konuşursunuz. Şehrinizi yazın.', keep: 'Beğendiyseniz yazın, Basit sizinle görüşür.', auto: '🤖 Otomatik yanıt' },
  ru: { hi: 'Здравствуйте! 👋', off: 'Басит сейчас не в сети, как появится — сам напишет.', have: 'Да, есть ✅', list: 'Сейчас в продаже:', no: m => `${m} сейчас нет 😔`, alt: 'Зато есть вот эти, может понравиться:', mem: 'С такой памятью нет, есть такой:', held: m => `${m} есть, но сейчас забронирован 🔒`, bat: 'батарея', shop: 'Фото и все телефоны', want: 'Напишите нужную модель, если найдётся — Басит сообщит.', ask: 'Какой телефон нужен? Напишите модель, например: iPhone 13 Pro.', addr: `📍 Стамбул, Аксарай.\nТочное место отправит Басит. Телефон: ${PHONE}`, swap: 'Да, обмен делаем ♻️\nНапишите модель, память, батарею и состояние вашего телефона, пришлите фото. Цену скажет Басит.', deal: 'О цене договоритесь с Баситом, скидку я дать не могу 🙂 Он напишет, как появится.', pay: 'Условия оплаты скажет Басит, как появится — напишет.', ship: 'Доставку обсудите с Баситом. Напишите ваш город.', keep: 'Если понравилось — напишите, Басит договорится о встрече.', auto: '🤖 Автоматический ответ' }
};
const line = (i, L, rate) => `📱 <a href="${APP}?startapp=${encodeURIComponent(i.id)}">${esc([i.name, i.mem, i.color].filter(Boolean).join(' · '))}</a>\n     ${i.bat ? `${L.bat} ${esc(i.bat)}% · ` : ''}<b>${money(i.price)}</b>${rate > 0 ? ` (≈ ${Math.round(i.price / rate)} $)` : ''}`;
/* text -> {kind, text} yoki null (javob shart emas) */
export function answer(text, stock, o = {}) {
  const lg = o.lang || lang(text), L = T[lg], n = norm(text), items = (stock?.items || []).filter(i => i.kind !== 'acc'), rate = +stock?.rate || 0;
  const ph = l => l.map(i => line(i, L, rate)).join('\n'), shop = `🛍 <a href="${APP}">${L.shop}</a>`, end = `\n\n${L.off}\n<i>${L.auto}</i>`;
  if (n && RX.thanks.test(n)) return null;
  const hi = o.greet ? L.hi + '\n\n' : '';
  const swap = RX.swap.test(n), q = swap ? null : asked(text);
  if (swap) return { kind: 'swap', text: hi + L.swap + end };
  if (q && (q.key.length || RX.price.test(n) || RX.list.test(n) || n.split(' ').length < 5)) {
    const f = find(q, items); let b;
    if (f.exact.length) b = (q.key.length ? (f.memMiss ? L.mem : L.have) : L.list) + '\n\n' + ph(f.exact) + '\n\n' + (RX.deal.test(n) ? L.deal : L.keep);
    else b = (f.held.length ? L.held(esc(f.held[0].name)) : L.no(esc(q.label))) + (f.alt.length ? '\n' + L.alt + '\n\n' + ph(f.alt) : '') + '\n\n' + L.want;
    return { kind: 'model', text: hi + b + '\n' + shop + end };
  }
  if (RX.addr.test(n)) return { kind: 'addr', text: hi + L.addr + end };
  const tail = `\n\n<i>${L.auto}</i>`;
  if (RX.pay.test(n)) return { kind: 'pay', text: hi + L.pay + tail };
  if (RX.ship.test(n)) return { kind: 'ship', text: hi + L.ship + end };
  if (RX.deal.test(n)) return { kind: 'deal', text: hi + L.deal + tail };
  if (RX.list.test(n) && items.length) return { kind: 'list', text: hi + L.list + '\n\n' + ph(items.filter(i => !i.held).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 6)) + '\n\n' + shop + end };
  return { kind: 'hello', text: L.hi + '\n\n' + L.off + '\n\n' + L.ask + '\n' + shop + `\n<i>${L.auto}</i>` };
}
/* ---------- Telegram ---------- */
const hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN.trim()}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!d.ok) console.log(method, d.description || r.status);
  return d;
}
const get = async (env, k) => (await env.XOTIRA.get(k, 'json')) || {};
const put = (env, k, v) => env.XOTIRA.put(k, JSON.stringify(v), { expirationTtl: 60 * 60 * 24 * 7 });
const stockOf = async () => { try { const r = await fetch(STOCK, { cf: { cacheTtl: 60 } }); return r.ok ? await r.json() : null } catch { return null } };
/* botni faqat Basitning o'zi ulay oladi */
async function owner(env, id) {
  const k = 'c:' + id, c = await get(env, k); if (c.at && Date.now() - c.at < 12 * HOUR) return c;
  const d = await tg(env, 'getBusinessConnection', { business_connection_id: id }), b = d.result; if (!b) return {};
  const v = { at: Date.now(), user: b.user.id, ok: b.is_enabled !== false && String(b.user.username || '').toLowerCase() === String(env.OWNER || 'musofir_21').toLowerCase() && (b.rights ? !!b.rights.can_reply : b.can_reply !== false) };
  await put(env, k, v); return v;
}
export async function handle(u, env, now = Date.now()) {
  if (u.business_connection) { const b = u.business_connection; await env.XOTIRA.delete('c:' + b.id); return 'conn' }
  const biz = u.business_message, m = biz || u.message;
  if (!m || m.chat?.type !== 'private' || !m.from || m.from.is_bot || m.from.id === 777000 || m.via_bot || m.sender_business_bot) return 'skip';
  const key = 's:' + m.chat.id, st = await get(env, key);
  if (biz) {
    const c = await owner(env, m.business_connection_id); if (!c.ok) return 'notowner';
    if (m.from.id === c.user) { // Basitning o'zi yozdi
      const on = await get(env, 'on'); if (now - (on.t || 0) > MIN) await put(env, 'on', { t: now });
      if (now - (st.o || 0) > MIN) await put(env, key, { ...st, o: now }); return 'owner';
    }
    if (now - (st.o || 0) < QUIET) return 'quiet';
    if (now - ((await get(env, 'on')).t || 0) < ONLINE) return 'online';
  }
  if (m.date && now - m.date * 1000 > 15 * MIN) return 'old';
  const text = m.text || m.caption || '';
  if (!biz && /^\/start/.test(text)) { await tg(env, 'sendMessage', { chat_id: m.chat.id, parse_mode: 'HTML', text: `Assalomu alaykum! 👋\n\n<b>Turkiya telefon bozori</b> do'koniga xush kelibsiz.\nQaysi telefon kerak? Modelini yozing yoki do'konni oching.`, reply_markup: { inline_keyboard: [[{ text: "🛍 Do'konni ochish", url: APP }], [{ text: '📢 Kanalimiz', url: CH }]] } }); return 'start' }
  const a = answer(text, await stockOf(), { greet: now - (st.g || 0) > AGAIN, lang: text ? undefined : st.l });
  if (!a) return 'thanks';
  /* umumiy javob takrorlanmaydi, aniq savolga esa har safar javob beriladi */
  if (a.kind !== 'model' && now - ((st.k || {})[a.kind] || 0) < AGAIN) return 'repeat';
  const r = await tg(env, 'sendMessage', { ...(biz ? { business_connection_id: m.business_connection_id } : {}), chat_id: m.chat.id, parse_mode: 'HTML', text: a.text, link_preview_options: { is_disabled: true } });
  if (r.ok) await put(env, key, { ...st, g: now, l: text ? lang(text) : st.l, k: { ...(st.k || {}), [a.kind]: now } });
  return a.kind;
}
const page = (t, s) => new Response(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><body style="font:18px/1.5 system-ui;max-width:520px;margin:12vh auto;padding:0 20px"><h1>${t}</h1><p>${s}</p>`, { headers: { 'content-type': 'text/html;charset=utf-8' } });
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!env.BOT_TOKEN) return page("⚠️ Token yo'q", "Cloudflare'da Settings, Variables and Secrets ichiga BOT_TOKEN nomli sir qo'shing.");
    const secret = await hex(env.BOT_TOKEN.trim());
    if (req.method === 'POST' && url.pathname === '/tg') {
      if (req.headers.get('x-telegram-bot-api-secret-token') !== secret) return new Response('no', { status: 403 });
      const u = await req.json().catch(() => null); if (u) ctx.waitUntil(handle(u, env).catch(e => console.log('xato', e?.message)));
      return new Response('ok');
    }
    if (url.pathname !== '/') return new Response('yoq', { status: 404 });
    const d = await tg(env, 'setWebhook', { url: url.origin + '/tg', secret_token: secret, allowed_updates: ['message', 'business_connection', 'business_message'] });
    if (!d.ok) return page("⚠️ Bot ulanmadi", 'Token xato. BotFather bergan tokenni qaytadan qo\'ying.');
    const me = await tg(env, 'getMe', {});
    return page('✅ Bot ishlayapti', me.result?.can_connect_to_business ? "Endi Telegram sozlamalarida botni akkauntingizga ulang." : "Oxirgi qadam: BotFather'da shu bot uchun Business Mode'ni yoqing.");
  }
};
