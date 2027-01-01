"""Paketi emülatörde baştan sona dener: açılış, dosya seçme, başka uygulamadan açma, paylaşma, kaydetme,
geri tuşu, ekran döndürme, bellek yüzünden kapanma. GitHub'daki "Android denemesi" işi çalıştırır.
Kullanım: dene.py paket.apk örnek-klasörü sonuç-klasörü api görüntü bellek"""
import asyncio, json, os, re, subprocess, sys, time, urllib.request
import xml.etree.ElementTree as ET
import websockets

APK, SAMPLES, OUT, API, IMAGE, RAM = sys.argv[1:7]
API = int(API)
PKG = 'com.horizonsmith.cadstep'
ACT = PKG + '/com.horizonsmith.cadstep.MainActivity'
SDK = os.environ['ANDROID_HOME']
os.environ['ANDROID_AVD_HOME'] = os.path.expanduser('~/avd')
os.environ['PATH'] = f"{SDK}/platform-tools:{os.environ['PATH']}"
os.makedirs(os.environ['ANDROID_AVD_HOME'], exist_ok=True)
failed, lines = [], []


def say(ok, name, detail=''):
    line = f"{'TAMAM' if ok else 'HATA '} {name}{' | ' + str(detail) if detail != '' else ''}"
    print(line, flush=True)
    lines.append(line)
    if not ok: failed.append(name)
    return ok


def adb(*a, timeout=90, binary=False):
    try: r = subprocess.run(['adb', *a], capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired: return b'' if binary else ''
    return r.stdout if binary else (r.stdout + r.stderr).decode('utf8', 'replace').strip()


def sh(cmd, **k): return adb('shell', cmd, **k)
def shot(name): open(f'{OUT}/{API}-{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p', binary=True))


def wait(test, seconds=60, step=1):
    end = time.time() + seconds
    while time.time() < end:
        try:
            r = test()
            if r: return r
        except Exception as e: wait.last = repr(e)
        time.sleep(step)
    return None


def js(code, timeout=60):
    """Sayfanın içinde çalıştırır (emülatör görüntülerinde WebView hata ayıklaması açıktır)."""
    names = re.findall(r'@(webview_devtools_remote_\d+)', sh('cat /proc/net/unix'))
    pid = sh(f'pidof {PKG}').split()
    names = [n for n in names if pid and n.endswith('_' + pid[0])]
    if not names: raise RuntimeError('sayfa yok')
    adb('forward', 'tcp:9333', 'localabstract:' + names[0])
    pages = json.load(urllib.request.urlopen('http://127.0.0.1:9333/json', timeout=20))
    page = next(p for p in pages if 'appassets' in p.get('url', ''))

    async def go():
        async with websockets.connect(page['webSocketDebuggerUrl'], max_size=None, open_timeout=20) as w:
            await w.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': code, 'awaitPromise': True, 'returnByValue': True, 'userGesture': True}}))
            while True:
                m = json.loads(await asyncio.wait_for(w.recv(), timeout))
                if m.get('id') == 1:
                    if 'exceptionDetails' in m['result']: raise RuntimeError(json.dumps(m['result']['exceptionDetails'])[:300])
                    return m['result']['result'].get('value')
    return asyncio.run(go())


def top():
    """Öndeki pencere. Eski ve yeni Android'de aynı satırı arar."""
    d = sh('dumpsys activity activities')
    m = re.search(r'(?:topResumedActivity|mResumedActivity|ResumedActivity)[=:].*?u0 (\S+)', d)
    return m.group(1) if m else ''


def nodes():
    sh('uiautomator dump /sdcard/ui.xml')
    text = adb('exec-out', 'cat', '/sdcard/ui.xml')
    try: return list(ET.fromstring(text[text.index('<?xml'):]).iter('node'))
    except (ValueError, ET.ParseError): return []


def finger(x, y):
    """Android 12'den önce "input tap" parmak sayılmaz ve dosya listesi onu yok sayar; orada emülatörün kendi dokunuşu kullanılır."""
    if API >= 31: return sh(f'input tap {round(x)} {round(y)}')
    for down in (1, 0): adb('emu', 'event', 'mouse', str(round(x)), str(round(y)), '0', str(down)); time.sleep(0.08)


def scroll():
    """Listeyi parmakla yukarı kaydırır."""
    if API >= 31: return sh('input swipe 360 1250 360 650 600')
    for y in range(1250, 640, -50): adb('emu', 'event', 'mouse', '360', str(y), '0', '1'); time.sleep(0.03)
    time.sleep(0.3); adb('emu', 'event', 'mouse', '360', '650', '0', '0'); time.sleep(1)


def tap_text(pattern, seconds=25, file=False):
    last = [None]
    def once():
        for n in nodes():
            if re.fullmatch(pattern, n.get('text') or n.get('content-desc') or '', re.I):
                if n.get('bounds') != last[0]: # liste hâlâ yerleşiyor: iki bakışta aynı yerdeyse dokun
                    last[0] = n.get('bounds')
                    return None
                x0, y0, x1, y1 = map(int, re.findall(r'\d+', n.get('bounds')))
                x, y = (x0 + x1) // 2, (y0 + y1) // 2
                if x1 <= x0: # Android 11'in kaydetme ekranı SAVE düğmesinin yerini 0,0 bildiriyor; düğme ekranda sağ altta
                    if 'save' not in pattern: return None
                    x, y = 604, 1416
                finger(x, y) if file else sh(f'input tap {x} {y}')
                return True
    return wait(once, seconds)


def tap(selector):
    """Sayfadaki düğmeye gerçek parmak dokunuşu gibi dokunur."""
    x, y = js(f"(()=>{{const r=document.querySelector({selector!r}).getBoundingClientRect();return [(r.left+r.width/2)*devicePixelRatio,(r.top+r.height/2)*devicePixelRatio]}})()")
    sh(f'input tap {round(x)} {round(y)}')


OPEN = "!document.getElementById('partsBtn').disabled && document.getElementById('busy').hidden && document.getElementById('start').hidden"
def facts(): return js("document.getElementById('fname').textContent+' | '+[...document.querySelectorAll('#facts dt')].map(e=>e.textContent+': '+e.nextSibling.textContent).join(' | ')")
def visible():
    """Model ekranda gerçekten görünüyor mu: çizim alanında zeminden farklı noktaların payı."""
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p', binary=True))).convert('L')
    w, h = im.size
    im = im.crop((w * 8 // 100, h * 14 // 100, w * 92 // 100, h * 52 // 100)).resize((150, 150))
    px = list(im.getdata()); ground = max(set(px), key=px.count)
    return round(sum(abs(v - ground) > 12 for v in px) / len(px), 3)


def shown(i): return js(f"!document.getElementById('{i}').hidden")


def kill_page():
    """WebView'in görüntü sürecini kapatır: bellek bitince Android'in yaptığı."""
    pids = [l.split()[0] for l in sh('ps -A -o PID,NAME').splitlines() if 'sandboxed_process' in l and 'webview' in l]
    print('kapatılan süreç', pids, flush=True)
    for p in pids: sh(f'kill -9 {p}')


def close_all():
    """Açık dosyaları kaydetmeden kapatır; sonraki açılışta geri gelmezler."""
    js("document.getElementById('closeAll').click()"); time.sleep(1)
    for _ in range(4):
        if shown('keep'): js("document.getElementById('keepSkip').click()"); time.sleep(0.7)
    time.sleep(1)


def boot():
    avd = f'{SDK}/cmdline-tools/latest/bin/avdmanager'
    subprocess.run([avd, 'create', 'avd', '-n', 'd', '-k', f'system-images;android-{API};{IMAGE};x86_64', '-d', 'pixel_5', '--force'], input=b'no\n', check=True, capture_output=True)
    subprocess.Popen([f'{SDK}/emulator/emulator', '-avd', 'd', '-no-window', '-no-audio', '-no-boot-anim', '-no-snapshot', '-no-metrics', '-gpu', 'swiftshader_indirect', '-memory', RAM, '-cores', '3', '-skin', '720x1560', '-accel', 'on'], stdout=open(f'{OUT}/{API}-emulator.txt', 'w'), stderr=subprocess.STDOUT)
    ok = wait(lambda: adb('shell', 'getprop sys.boot_completed') == '1', 420, 4)
    time.sleep(10)
    return ok


def main():
    if not say(boot(), 'emülatör açıldı'): return
    for s in ('window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'): sh(f'settings put global {s} 0')
    adb('root'); time.sleep(3); adb('wait-for-device')
    sh('wm density 320')
    if os.environ.get('WEBVIEW'): r = adb('install', '-r', os.environ['WEBVIEW'], timeout=300); say('Success' in r, 'WebView güncellendi', '' if 'Success' in r else r[-300:])
    say('Success' in adb('install', '-r', APK, timeout=240), 'kuruldu')
    for f in ('ornek-parca.stp', 'ornek-montaj.stp'): adb('push', f'{SAMPLES}/{f}', f'/sdcard/Download/{f}')
    sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/ornek-parca.stp')
    sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/ornek-montaj.stp')
    engine = re.search(r'versionName=(\S+)', sh('dumpsys package com.google.android.webview') + sh('dumpsys package com.android.webview') + sh('dumpsys package com.android.chrome'))
    engine = engine.group(1) if engine else '?'
    say(True, 'WebView', engine)
    # Yeni açılan emülatörde Google Play Hizmetleri ilk ayarlarını alınca kendini kapatır; Android onun yazı tipi
    # sağlayıcısını kullanan bütün WebView uygulamalarını da birlikte kapatır. Deneme bu ilk kurulum durulunca başlar.
    gms, since, end = None, time.time(), time.time() + 360
    while time.time() < end:
        now = sh('pidof com.google.android.gms.persistent')
        if now != gms: gms, since = now, time.time()
        if time.time() - since > (75 if gms else 15): break
        time.sleep(3)
    print('Google Play Hizmetleri', gms or 'yok', f'{time.time() - since:.0f} sn durağan', flush=True)
    adb('logcat', '-c')
    sh(f'am start -W -n {ACT}')

    if engine != '?' and int(engine.split('.')[0]) < 100: # eski telefon: anlaşılır uyarı çıkmalı
        ok = wait(lambda: any('WebView' in (n.get('text') or '') for n in nodes()), 40)
        shot('eski-webview')
        return say(ok and PKG in top(), 'eski WebView uyarısı görünüyor')

    t = time.time()
    if not say(wait(lambda: js('!!window.uygulama'), 90), 'sayfa açıldı', f'{time.time() - t:.1f} sn'): return shot('acilmadi')
    time.sleep(3)
    say(True, 'ekran', js("innerWidth+'x'+innerHeight+' '+document.documentElement.style.cssText+' koyu:'+matchMedia('(prefers-color-scheme:dark)').matches+' bellek:'+Android.bellek()"))
    shot('1-acilis')

    # Sürüm yazısı, kendi malzemesi, sıfırlama ve silip yeniden kurma
    version = re.search(r'versionName=(\S+)', sh(f'dumpsys package {PKG}')).group(1)
    seen = js("document.querySelector('#start footer p').textContent+' | '+document.getElementById('setVersion').textContent")
    say(f'CADStep {version} ' in seen and seen.endswith(f'| {version}'), 'sürüm yazısı paketle aynı', seen)
    SAVED = "localStorage.getItem('ayarlar')||Object.entries(localStorage).map(e=>e.join('=')).join('|')"
    def enter():
        tap('#startSettings'); time.sleep(1)
        js("document.getElementById('own_material').value='Deneme alasimi';document.getElementById('own_density').value='8.1';document.querySelector('#own_soft [data-soft=\"0\"]').click();document.querySelector('[data-add=material]').click()"); time.sleep(0.5)
        return js("!!document.getElementById('price_material_Deneme alasimi')")
    say(enter(), 'malzeme eklendi')
    js("document.getElementById('setVersion').scrollIntoView()"); time.sleep(0.7); shot('1-ayar-surum')
    js("document.getElementById('setReset').scrollIntoView({block:'center'})"); time.sleep(0.5)
    tap('#setReset'); time.sleep(0.7); shot('1-sifirla'); tap('#wipeYes'); time.sleep(1)
    say(not js("document.getElementById('price_material_Deneme alasimi')") and js("document.getElementById('resetNote').textContent") and 'Deneme' not in js(SAVED), 'ayarlar sıfırlandı', js("document.getElementById('resetNote').textContent"))
    enter() if not shown('settings') else js("document.getElementById('own_material').value='Deneme alasimi';document.getElementById('own_density').value='8.1';document.querySelector('#own_soft [data-soft=\"1\"]').click();document.querySelector('[data-add=material]').click()"); time.sleep(0.5)
    js("document.getElementById('settingsSave').click()"); time.sleep(1)
    kept = 'Deneme' in js(SAVED)
    adb('uninstall', PKG); adb('install', APK, timeout=240); sh(f'am start -W -n {ACT}')
    wait(lambda: js('!!window.uygulama'), 90); time.sleep(3)
    say(kept and 'Deneme' not in js(SAVED) and shown('start'), 'silip yeniden kurunca ayarlar boş', f'kaydedilmişti: {kept}')

    # Gizlilik politikası uygulamanın içinde, internetsiz açılmalı
    js("document.querySelector('#start footer a').click()")
    say(wait(lambda: 'Horizonsmith' in js("document.getElementById('license').hidden?'':document.getElementById('licenseText').textContent"), 15), 'gizlilik politikası açıldı')
    time.sleep(1.5); shot('1-gizlilik'); sh('input keyevent 4'); time.sleep(1)
    say(not shown('license') and PKG in top(), 'geri tuşu gizlilik politikasını kapattı')

    # Telefonun kendi dosya seçicisinden
    tap('#openBig')
    say(wait(lambda: 'documentsui' in top().lower(), 25), 'dosya seçici açıldı', top())
    def choose(name):
        """Dosyaya dokunur ve seçicinin kapandığını görür."""
        closed = lambda: 'documentsui' not in top().lower()
        for k in range(3):
            if k == 2: # dokunuş işe yaramadıysa tuşlarla
                for _ in range(14):
                    sh('input keyevent 20'); time.sleep(0.3)
                    if any(n.get('focused') == 'true' and any(m.get('text') == name for m in n.iter('node')) and not any(c.get('focused') == 'true' for m in n for c in m.iter('node')) for n in nodes()): sh('input keyevent 66'); break
            elif not tap_text(re.escape(name), 8, True) and not closed():
                scroll() # aranan dosya ekranın altında kalmış olabilir
                if tap_text(re.escape(name), 8, True) and wait(closed, 6): return True
                if tap_text('Show roots', 6): tap_text('Downloads', 8); time.sleep(1.5)
                tap_text(re.escape(name), 10, True)
            if wait(closed, 6): return True
            print('seçici açık kaldı', k + 1, flush=True)
        shot('secici')
    say(choose('ornek-parca.stp'), 'dosya seçildi')
    say(wait(lambda: js(OPEN), 60), 'parça açıldı', wait(facts, 10))
    time.sleep(1); shot('2-parca')
    part = visible()
    say(part > 0.05, 'model ekranda görünüyor', part)
    if part <= 0.05: # nedeni
        js("window.V=document.getElementById('view')")
        print('GORUNTU', js("JSON.stringify([V.width,V.height,V.clientWidth,V.clientHeight,(V.getContext('webgl2')||V.getContext('webgl')).isContextLost(),document.hidden,document.visibilityState])"), flush=True)
        for what, code in (('yeniden çizim', "document.getElementById('fit').click()"), ('tampon yenileme', "V.width=V.width;document.getElementById('fit').click()"), ('boyut değişimi', "V.style.height='90%';setTimeout(()=>{V.style.height=''},300)")):
            js(code); time.sleep(2); print('GORUNTU', what, visible(), flush=True)

    # Ölçü: modelin ortasına dokun
    tap('#measureBtn'); time.sleep(1); tap('#view'); time.sleep(2)
    say(js("document.getElementById('lead').textContent"), 'ölçü', js("document.getElementById('leadName').textContent+' '+document.getElementById('lead').textContent"))
    shot('3-olcu')
    sh('input keyevent 4'); time.sleep(1)
    say(not shown('measure') and PKG in top(), 'geri tuşu paneli kapattı')

    # Teknik resim → PDF paylaş / kaydet / aç
    tap('#viewBtn'); time.sleep(0.5); tap('#drawing')
    say(wait(lambda: js("!document.getElementById('drawShare').disabled"), 90), 'teknik resim hazır')
    shot('4-teknik-resim')
    tap('#drawShare'); time.sleep(1); shot('5-gonder'); tap('#sendShare')
    say(wait(lambda: re.search('chooser|resolver', top(), re.I), 20), 'paylaşma ekranı açıldı (PDF)', top())
    time.sleep(2); shot('6-paylas'); sh('input keyevent 4'); time.sleep(2)
    say(PKG in top(), 'paylaşmadan geri dönüldü', top())

    def keep(button, magic, name):
        tap(button); time.sleep(1); tap('#sendSave')
        wait(lambda: 'documentsui' in top().lower(), 20)
        ok = tap_text('save|kaydet', 20)
        wait(lambda: PKG in top(), 15); time.sleep(2)
        files = sh('find /sdcard/ -type f -newer /sdcard/Download/ornek-montaj.stp 2>/dev/null').splitlines()
        hit = [f for f in files if f.endswith(name)]
        local = f'{OUT}/{API}-kaydedilen{name}'
        if hit: adb('pull', hit[0], local)
        data = open(local, 'rb').read() if os.path.exists(local) else b''
        say(ok and data.startswith(magic) and len(data) > 5000, f'telefona kaydedildi ({name})', f'{hit} {len(data)} bayt')
        if PKG not in top():
            shot('kaydetme' + name)
            print('KAYIT', [(n.get('text') or n.get('content-desc'), n.get('bounds'), n.get('enabled')) for n in nodes() if n.get('text') or n.get('content-desc')], flush=True)
            for l in [l for l in adb('logcat', '-d', timeout=60).splitlines() if re.search('Documents|Download|MediaProvider|SaveFragment|StorageProvider|obscured', l)][-25:]: print('KAYIT', l[:260], flush=True)
            if name == '.pdf':
                finger_ok = tap_text('save|kaydet', 8, True); time.sleep(4); print('KAYIT parmakla', finger_ok, top(), flush=True)
            if PKG not in top(): sh('input keyevent 4')
    keep('#drawShare', b'%PDF', '.pdf')
    sh('input keyevent 4'); time.sleep(1)

    tap('#partsBtn'); time.sleep(0.7); tap('#bomBtn')
    say(wait(lambda: js("!document.getElementById('bomExcel').disabled"), 60), 'parça listesi hazır')
    shot('7-liste')
    keep('#bomExcel', b'PK', '.xlsx')
    sh('input keyevent 4'); time.sleep(1); sh('input keyevent 4'); time.sleep(1)

    # Teklif: fiyat gir, hesapla
    js("document.getElementById('quoteBtn').click()"); time.sleep(1.5)
    say(js("document.querySelectorAll('#quoteRows .item').length") > 0 or shown('quoteForm'), 'teklif açıldı')
    if not shown('quoteForm'): tap('#quoteRows .item button'); time.sleep(1)
    js("document.querySelector('#quoteMaterials button').click()"); time.sleep(1)
    js("document.getElementById('quoteGo').click()")
    say(wait(lambda: js("document.querySelectorAll('#quoteTimes *').length") > 0, 60), 'işleme süresi hesaplandı', js("document.getElementById('quoteTimes').textContent.slice(0,120)"))
    shot('7-teklif')
    js("document.getElementById('quoteSettings').click()"); time.sleep(1)
    say(shown('settings'), 'tekliften teklif ayarları açıldı'); shot('7-teklif-ayar')
    js("document.getElementById('settingsClose').click()"); time.sleep(0.7)
    for _ in range(4):
        if shown('quote'): sh('input keyevent 4'); time.sleep(1)
    say(not shown('quote'), 'geri tuşu teklifi kapattı')

    # STEP olarak farklı kaydet: klasör seçerken uygulama arka plana geçer, model ve bilgiler durmalı
    js("document.getElementById('keepAsBtn').click()"); time.sleep(1.5)
    js("document.getElementById('keepName').value='deneme-kayit'"); shot('7-kaydet'); tap('#keepGo')
    wait(lambda: 'documentsui' in top().lower(), 20)
    ok = tap_text('save|kaydet', 20); wait(lambda: PKG in top(), 15); time.sleep(3)
    saved = sh('find /sdcard/ -type f -name "deneme-kayit*" 2>/dev/null').splitlines()
    text = adb('exec-out', 'cat', saved[0], binary=True) if saved else b''
    say(ok and text.startswith(b'ISO-10303-21') and b'/*CADSTEP1' in text, 'STEP olarak kaydedildi', f'{saved} {len(text)} bayt')
    say(js(OPEN) and 'deneme-kayit' in js("document.getElementById('fname').textContent"), 'kaydettikten sonra model açık', js("document.getElementById('fname').textContent"))
    if shown('keep'): sh('input keyevent 4'); time.sleep(1)

    # Not: klavye, yazı ve resim
    tap('#viewBtn'); time.sleep(0.5); tap('#notes'); time.sleep(0.7); tap('[data-tool=text]'); time.sleep(0.5)
    x, y = js("[innerWidth*devicePixelRatio/2,innerHeight*devicePixelRatio*0.35]")
    sh(f'input tap {round(x)} {round(y)}'); time.sleep(4)
    keyboard = 'mInputShown=true' in sh('dumpsys input_method')
    sh('input text deneme'); time.sleep(1)
    say(js("document.getElementById('noteText').value") == 'deneme', 'not yazıldı', f"klavye açık: {keyboard}, sayfa boyu {js('innerHeight')}")
    shot('8-klavye'); sh('input keyevent 66'); time.sleep(2)
    keep('#noteShare', b'\x89PNG', '.png')
    if keyboard and 'mInputShown=true' in sh('dumpsys input_method'): sh('input keyevent 4')
    js('uygulama.geri()'); time.sleep(1)

    # Yatay ekran: model açık kalmalı
    sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); time.sleep(5)
    say(js(OPEN) and js('innerWidth>innerHeight'), 'yatayda model açık kaldı', js("innerWidth+'x'+innerHeight+' '+document.documentElement.style.cssText"))
    tap('#partsBtn'); time.sleep(1.5); shot('9-yatay'); tap('#partsBtn')
    sh('settings put system user_rotation 0'); time.sleep(4)

    # Geri tuşu: kapatacak panel yoksa arka plana geçer, dönünce model durur
    sh('input keyevent 4'); time.sleep(3)
    away = PKG not in top()
    sh(f'am start -W -n {ACT}'); time.sleep(2)
    say(away and js(OPEN), 'arka plana geçip dönünce model açık')

    # Başka uygulamadan gelen dosya (dosya yöneticisi, WhatsApp)
    found = re.search(r'_id=(\d+)', sh("content query --uri content://media/external/file --projection _id --where \"_display_name='ornek-parca.stp'\""))
    if found:
        r = sh(f'su shell am start -a android.intent.action.VIEW -t application/octet-stream --grant-read-uri-permission -d content://media/external/file/{found.group(1)} -n {ACT}')
        ok = wait(lambda: js("!document.getElementById('opener').hidden && !document.getElementById('openerName').hidden"), 20)
        shot('10-gelen')
        say(ok, 'gelen dosya soruldu', js("document.getElementById('openerName').textContent") or r)
        if ok:
            tap('#openAdd'); time.sleep(1)
            say(wait(lambda: js(OPEN) and js("/^2/.test(document.getElementById('fname').textContent)"), 40), 'gelen dosya yanına eklendi')
            shot('10-eklendi')
    else: say(True, 'gelen dosya denenemedi', 'emülatörde dosya kaydı yok')

    # Telefon uygulamayı arkada kapatınca model ve girilen bilgiler geri gelmeli
    NOTE = "JSON.stringify((JSON.parse(localStorage.getItem('yarim'))||{docs:[]}).docs.map(d=>[d.name,d.note]))"
    js("document.getElementById('bomBtn').click()"); time.sleep(2)
    js("document.querySelector('#bomRows .item button').click()"); time.sleep(0.7)
    js("document.querySelectorAll('#bomMaterials button')[1].click()"); time.sleep(0.5)
    for i in ('bomDone', 'bomClose'): js(f"document.getElementById('{i}').click()"); time.sleep(0.5)
    sh('input keyevent 3'); time.sleep(2)
    before = js(NOTE)
    sh(f'am kill {PKG}'); time.sleep(2)
    how = 'am kill'
    if sh(f'pidof {PKG}'): how = 'kill -9'; sh(f'kill -9 $(pidof {PKG})'); time.sleep(2)
    gone = not sh(f'pidof {PKG}')
    sh(f'am start -W -n {ACT}'); wait(lambda: js('!!window.uygulama'), 60)
    ok = wait(lambda: js(OPEN), 90); time.sleep(3)
    shot('10-geri-geldi')
    say(gone and ok and '"m":[' in before and js(NOTE) == before, 'arkada kapanınca model ve bilgiler geri geldi', f"{how}; {js('document.getElementById(`fname`).textContent')}; {js('document.getElementById(`failText`).textContent')}; {before[:200]}")
    close_all()
    say(shown('start') and not js("localStorage.getItem('yarim')"), 'dosyalar kapatılınca geçici kopya silindi')

    # Uygulama kapalıyken telefonun kendi Dosyalar uygulamasından açma
    sh(f'am force-stop {PKG}')
    sh('rm -f /sdcard/Download/ornek-parca-* /sdcard/Download/deneme-kayit*') # az önce kaydedilenler; aranan dosya listenin altında kalmasın
    sh('''content delete --uri content://media/external/file --where "_display_name LIKE 'ornek-parca-%' OR _display_name LIKE 'deneme-kayit%'"''')
    sh("am start -W -a android.intent.action.VIEW -d content://com.android.externalstorage.documents/document/primary%3ADownload -t vnd.android.document/directory")
    time.sleep(3)
    if tap_text(r'ornek-parca\.stp', 15, True):
        wait(lambda: PKG in top() or re.search('resolver', top(), re.I), 15)
        shot('10-dosyalar')
        if re.search('resolver', top(), re.I): # aynı türü açan başka uygulama varsa telefon hangisiyle açılacağını sorar
            time.sleep(2); shot('10-hangisiyle')
            say(tap_text('.*CADStep.*', 15), '“Birlikte aç” listesinde görünüyor')
            time.sleep(1)
            if PKG not in top(): tap_text('just once|yalnızca bir defa', 8)
        say(wait(lambda: js(OPEN), 60), 'Dosyalar uygulamasından açıldı', wait(facts, 5) or top())
    else: say(True, 'Dosyalar uygulaması denenemedi', top()); shot('10-dosyalar')

    # Büyük montaj
    close_all()
    sh(f'am force-stop {PKG}'); sh(f'am start -W -n {ACT}'); wait(lambda: js('!!window.uygulama'), 60); time.sleep(2)
    tap('#openBig'); wait(lambda: 'documentsui' in top().lower(), 25)
    say(choose('ornek-montaj.stp'), 'montaj seçildi')
    say(wait(lambda: js(OPEN), 240, 2), 'montaj açıldı', wait(facts, 10))
    say(True, 'bellek', ' '.join(re.findall(r'TOTAL(?: PSS)?:\s+\d+', sh(f'dumpsys meminfo {PKG}'))[:1]))
    shot('11-montaj')

    # Android görüntü sürecini kapatırsa uygulama ayakta kalmalı, açık model geri gelmeli
    kill_page(); time.sleep(3)
    ok = wait(lambda: js('!!window.uygulama') and js(OPEN), 240, 2)
    shot('12-bellek')
    say(ok, 'görüntü süreci kapanınca montaj geri geldi', wait(facts, 10))

    # Büyük dosya açılırken kapanırsa dosya kendiliğinden yeniden açılmalı
    close_all()
    tap('#openBig'); wait(lambda: 'documentsui' in top().lower(), 25); choose('ornek-montaj.stp')
    if say(wait(lambda: not js("document.getElementById('busy').hidden"), 20, 0.3), 'montaj yeniden seçildi'):
        time.sleep(2)
        busy = not js("document.getElementById('busy').hidden")
        kill_page(); time.sleep(3)
        say(not busy or wait(lambda: js(OPEN), 240, 2), 'yarım kalan montaj kendiliğinden açıldı', f'açılırken kapatıldı: {busy}; ' + str(js("document.getElementById('failTitle').textContent")))
    log = adb('logcat', '-d', timeout=60)
    crash = [l for l in log.splitlines() if 'FATAL EXCEPTION' in l or f'ANR in {PKG}' in l]
    say(not crash, 'çökme ya da donma kaydı yok', crash[:3] or '')
    slow = [l for l in log.splitlines() if 'yardimci' in l]
    say(not slow, 'büyük montaj yardımcı okuyucularla açıldı', slow[:2] or '')


try: main()
except Exception as e:
    say(False, 'deneme yarıda kaldı', repr(e)); shot('yarida')
    import traceback; traceback.print_exc()
open(f'{OUT}/{API}-sonuc.txt', 'w', encoding='utf8').write('\n'.join(lines))
open(f'{OUT}/{API}-log.txt', 'wb').write(adb('logcat', '-d', timeout=60, binary=True))
for l in adb('logcat', '-d', '-s', 'STEP:*', 'AndroidRuntime:E', timeout=60).splitlines()[-60:]: print('GUNLUK', l[:300])
if failed: # uygulama kapandıysa nedeni
    print('acilis suresi', sh('uptime'))
    for l in sh(f'dumpsys activity exit-info {PKG}').splitlines()[:40]: print('KAPANMA', l[:300])
    why = re.compile(rf'{re.escape(PKG)}|FATAL|Fatal signal|libc *:|DEBUG *:|lowmemorykiller|lmkd|Killing|has died|system_server|WebViewUpdate|installd|ActivityManager: Force', re.I)
    for l in [l for l in adb('logcat', '-d', '-b', 'all', timeout=60).splitlines() if why.search(l)][-150:]: print('NEDEN', l[:260])
adb('emu', 'kill')
# Ekran görüntülerinin küçük hâli iş günlüğüne de yazılır
import base64, glob, io
from PIL import Image
for p in sorted(glob.glob(f'{OUT}/*.png')):
    if 'kaydedilen' in p: continue
    try: im = Image.open(p).convert('RGB')
    except OSError: continue
    im.thumbnail((780, 780)); b = io.BytesIO(); im.save(b, 'JPEG', quality=60)
    print('RESIM', os.path.basename(p)[:-4], base64.b64encode(b.getvalue()).decode())
sys.exit(1 if failed else 0)
