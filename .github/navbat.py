"""Kassadan kelgan navbatni bajaradi: rasmlarni ochadi, do'kon ro'yxatini yangilaydi, kanalga post chiqaradi."""
import base64, glob, json, os, re, subprocess, sys, time, urllib.error, urllib.request, uuid

CHANNEL = '@turkiya_telefon_bozori'
APP = 'https://t.me/Turkiya_Telefon_kassa_bot/dokon'
TOKEN = os.environ.get('BOT_TOKEN', '').strip()
IMG = re.compile(r'^img/[\w-]+\.jpg$')
SETUP = {'setChatMenuButton', 'setMyDescription', 'setMyShortDescription', 'setChatDescription', 'editMessageText'}


def git(*a):
    return subprocess.run(['git', *a], check=True, capture_output=True, text=True).stdout


def push(msg):
    git('add', '-A')
    if not git('status', '--porcelain').strip():
        return
    git('commit', '-m', msg)
    for n in range(6):
        try:
            git('pull', '--rebase', '-X', 'theirs', 'origin', 'main')
            git('push', 'origin', 'HEAD:main')
            return
        except subprocess.CalledProcessError as e:
            subprocess.run(['git', 'rebase', '--abort'], capture_output=True)
            print('push qayta:', e.stderr[-200:])
            time.sleep(3 + n * 2)
    raise SystemExit("GitHub'ga yozib bo'lmadi")


def tg(method, fields, photos=(), left=3):
    b = uuid.uuid4().hex
    out = b''
    for k, v in fields.items():
        v = v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)
        out += f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    for n, photo in enumerate(photos):
        name = 'photo' if len(photos) == 1 else f'p{n}'
        out += f'--{b}\r\nContent-Disposition: form-data; name="{name}"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'.encode() + photo + b'\r\n'
    out += f'--{b}--\r\n'.encode()
    q = urllib.request.Request(f'https://api.telegram.org/bot{TOKEN}/{method}', out, {'Content-Type': 'multipart/form-data; boundary=' + b})
    try:
        with urllib.request.urlopen(q, timeout=60) as r:
            return json.load(r)['result']
    except urllib.error.HTTPError as e:
        try:
            d = json.loads(e.read())
        except ValueError:
            d = {}
        if left and (e.code == 429 or e.code >= 500):
            time.sleep(min(60, d.get('parameters', {}).get('retry_after', 4) + 1))
            return tg(method, fields, photos, left - 1)
        raise RuntimeError(d.get('description', e.code)) from None
    except urllib.error.URLError as e:
        raise RuntimeError('aloqa yo\'q') from None


def main():
    git('config', 'user.name', 'kassa')
    git('config', 'user.email', 'kassa@users.noreply.github.com')
    # navbatdagi ishga eski nusxa tushmasin, aks holda post ikki marta chiqadi
    git('fetch', 'origin', 'main')
    git('checkout', '-f', '-B', 'main', 'origin/main')
    posts, setup, edits = [], [], []
    sent = json.load(open('postlar.json')) if os.path.exists('postlar.json') else {}
    for f in sorted(glob.glob('navbat/*.json')):
        job = json.load(open(f, encoding='utf-8'))
        os.makedirs('img', exist_ok=True)
        for name, src in (job.get('files') or {}).items():
            if IMG.match(name) and re.match(r'^navbat/[\w-]+\.b64$', src) and os.path.exists(src):
                data = base64.b64decode(open(src).read())
                if data[:2] == b'\xff\xd8':
                    open(name, 'wb').write(data)
                os.remove(src)
        for p in job.get('posts') or []:
            ims = [i for i in p.get('imgs') or [p.get('img') or ''] if IMG.match(i) and os.path.exists(i)]
            posts.append((p['caption'], [open(i, 'rb').read() for i in ims[:10]], p.get('id'), p.get('kind'), p.get('n'), p.get('mid')))
        edits += [(e['id'], e['caption'], e.get('mid')) for e in job.get('edits') or []]
        setup += [x for x in job.get('setup') or [] if x[0] in SETUP]
        shop = job.get('shop')
        if shop:
            old = json.load(open('products.json', encoding='utf-8')) if os.path.exists('products.json') else {}
            if shop.get('at', 0) >= old.get('at', 0):
                json.dump(shop, open('products.json', 'w', encoding='utf-8'), ensure_ascii=False)
                keep = {u for i in shop.get('items', []) for u in i.get('imgs') or []}
                for u in glob.glob('img/*.jpg'):
                    if u not in keep:
                        os.remove(u)
        os.remove(f)
    for f in glob.glob('navbat/*.b64'):  # yakunlanmay qolgan rasmlar 6 soatdan keyin tozalanadi
        try:
            if time.time() - int(os.path.basename(f).split('-')[0], 36) / 1000 > 21600:
                os.remove(f)
        except ValueError:
            pass
    push("Do'kon yangilandi")
    bad = 0
    if (posts or setup or edits) and not TOKEN:
        raise SystemExit("BOT_TOKEN qo'yilmagan: Settings > Secrets and variables > Actions")
    for m, f in setup:
        try:
            tg(m, f)
            print(m, 'bajarildi')
        except RuntimeError as e:
            bad += 1
            print(m, 'xato:', e)
    key = {'chat_id': CHANNEL, 'parse_mode': 'HTML', 'reply_markup': {'inline_keyboard': [[{'text': "📱 Barcha telefonlarni ko'ring", 'url': APP}]]}}
    # kassa javobni ololmay qayta yuborsa ham, bitta post yarim soat ichida ikki marta chiqmaydi
    now = int(time.time())
    # albomga tugma qo'yib bo'lmaydi, shuning uchun havola matn ichida turadi
    link = f'\n\n🛍 <a href="{APP}">Barcha telefonlarni ko\'ring</a>'
    for cap, photos, pid, kind, n, mid in posts:
        was = sent.setdefault(pid, {'ids': []}) if pid else {'ids': []}
        if mid and mid not in was['ids']:  # kassa o'zi chiqargan post
            was['ids'].append(mid)
        if now - was.get(kind, 0) < 1800 or n and was.get(f'{kind}N') == n:
            print('takror, tashlab ketildi', pid, kind)
            continue
        try:
            m = None
            if len(photos) > 1 and kind != 'sold':
                media = [{'type': 'photo', 'media': f'attach://p{i}'} for i in range(len(photos))]
                media[0].update(caption=cap + link, parse_mode='HTML')
                try:
                    m = tg('sendMediaGroup', {'chat_id': CHANNEL, 'media': media}, photos)[0]
                    was.setdefault('alb', []).append(m['message_id'])
                except RuntimeError as e:
                    if "aloqa" in str(e):
                        raise
                    print("albom o'tmadi, bitta rasm ketadi:", e)
            if kind == 'sold':  # eski postga javob bo'lib chiqadi, post o'chirilgan bo'lsa oddiy yozuv
                old = {'reply_parameters': {'message_id': was['ids'][-1], 'allow_sending_without_reply': True}} if was['ids'] else {}
                m = tg('sendMessage', {'chat_id': CHANNEL, 'parse_mode': 'HTML', 'text': cap, **old})
            if not m:
                m = tg('sendPhoto', {**key, 'caption': cap}, photos[:1]) if photos else tg('sendMessage', {**key, 'text': cap})
            print('post chiqdi', m['message_id'])
            was[kind], was[f'{kind}N'] = now, n
            if kind == 'new' and photos:
                was['ids'].append(m['message_id'])
        except RuntimeError as e:
            bad += 1
            print('post chiqmadi:', e)
    for pid, cap, own in edits:
        ids = sent.setdefault(pid, {'ids': []})['ids']
        if own and own not in ids:
            ids.append(own)
        for mid in list(ids):
            try:
                if mid in sent[pid].get('alb', []):
                    tg('editMessageCaption', {'chat_id': CHANNEL, 'parse_mode': 'HTML', 'message_id': str(mid), 'caption': cap + link})
                else:
                    tg('editMessageCaption', {**key, 'message_id': str(mid), 'caption': cap})
                print("post o'zgardi", mid)
            except RuntimeError as e:
                if 'not found' in str(e) or "can't be edited" in str(e):
                    sent[pid]['ids'].remove(mid)
                elif 'not modified' not in str(e):
                    bad += 1
                print(mid, e)
    if posts or edits:
        json.dump(sent, open('postlar.json', 'w'))
        push('Postlar raqami')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
