#!/usr/bin/env bash
# Android paketini (APK) hazırlar: android/paketle.sh çıktı.apk
# Gerekenler: JDK 17+ ve Android SDK (platforms;android-36, build-tools;36.0.0; yeri ANDROID_HOME).
#   ANAHTAR      imza anahtarı (.p12), ANAHTAR_SIFRE parolası. Anahtar depoya konmaz: kaybolursa kurulu uygulama güncellenemez.
set -euo pipefail
out=$(realpath -m "$1"); cd "$(dirname "$0")"; site=..
ANDROID_JAR=${ANDROID_HOME:?}/platforms/android-36/android.jar; PATH=$ANDROID_HOME/build-tools/36.0.0:$PATH
: "${ANAHTAR:?}" "${ANAHTAR_SIFRE:?}"
export ANAHTAR_SIFRE
CODE=${SURUM_NO:-1} NAME=${SURUM:-1.0-deneme1}
w=$(mktemp -d); trap 'rm -rf "$w"' EXIT
mkdir -p "$w"/{assets/site,gen,classes,dex}
( cd $site && cp --parents index.html gizlilik.html ./*.js antet.css site.webmanifest simge-180.png simge-192.png simge-512.png LICENSE $(find vendor -type f) "$w/assets/site/" )
rm "$w/assets/site/sw.js" # internetsiz kullanım için gerekmez, her şey pakettedir
aapt2 compile --dir res -o "$w/res.zip"
aapt2 link -o "$w/a.apk" -I "$ANDROID_JAR" --manifest AndroidManifest.xml --java "$w/gen" --custom-package com.horizonsmith.cadstep \
  --min-sdk-version 24 --target-sdk-version 36 --compile-sdk-version-code 36 --compile-sdk-version-name 16 --version-code "$CODE" --version-name "$NAME" -A "$w/assets" "$w/res.zip"
javac -nowarn --release 8 -encoding UTF-8 -cp "$ANDROID_JAR" -d "$w/classes" $(find src "$w/gen" -name '*.java')
d8 --release --min-api 24 --lib "$ANDROID_JAR" --output "$w/dex" $(find "$w/classes" -name '*.class')
( cd "$w/dex" && zip -q -X "$w/a.apk" classes.dex )
zipalign -f -p 4 "$w/a.apk" "$w/b.apk"
apksigner sign --ks "$ANAHTAR" --ks-type PKCS12 --ks-pass env:ANAHTAR_SIFRE --min-sdk-version 24 --out "$out" "$w/b.apk"
rm -f "$out.idsig"
apksigner verify --min-sdk-version 24 "$out" && ls -l "$out"
