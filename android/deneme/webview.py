"""Emülatör görüntüsünün içindeki WebView paketini çıkarır. Android 11 görüntüsündeki WebView (83) uygulama için eskidir;
gerçek telefonlarda WebView güncellendiğinden deneme, Android 14 görüntüsündeki sürümü (113) Android 11'e kurar. İki paketin imzası aynıdır.
Kullanım: webview.py system.img webview.apk"""
import os, struct, subprocess, sys

img, out = sys.argv[1:3]
f = open(img, 'rb')


def read(at, n):
    f.seek(at)
    return f.read(n)


# Disk bölümleri içinde "super", onun içinde "product" bulunur
table, count, size = struct.unpack('<QII', read(512, 92)[72:88])
parts = [read(table * 512 + i * size, size) for i in range(count)]
base = next(struct.unpack('<Q', p[32:40])[0] * 512 for p in parts if p[56:128].decode('utf-16le').strip('\0') == 'super')
meta = base + 4096 + 8192
head = read(meta, 256)
part_at, part_n, part_size, ext_at, _, ext_size = struct.unpack('<6I', head[80:104])
body = read(meta + struct.unpack('<I', head[8:12])[0], 1 << 16)
with open(out + '.ext', 'wb') as o:
    for i in range(part_n):
        p = body[part_at + i * part_size:][:part_size]
        if p[:36].split(b'\0')[0] != b'product': continue
        first, n = struct.unpack('<II', p[40:48])
        for k in range(first, first + n):
            sectors, _, start, _ = struct.unpack('<QIQI', body[ext_at + k * ext_size:][:24])
            f.seek(base + start * 512)
            left = sectors * 512
            while left:
                b = f.read(min(left, 1 << 24))
                o.write(b)
                left -= len(b)
subprocess.run(['debugfs', '-R', f'dump /app/webview/webview.apk {out}', out + '.ext'], check=True, capture_output=True)
os.remove(out + '.ext')
assert os.path.getsize(out) > 50e6, 'WebView paketi çıkarılamadı'
