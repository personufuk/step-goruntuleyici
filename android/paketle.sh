#!/usr/bin/env bash
# Android paketini hazırlar: android/paketle.sh çıktı.apk (doğrudan kurulan paket) ya da çıktı.aab (Google Play paketi)
# Gerekenler: JDK 17+ ve Android SDK (platforms;android-36, build-tools;36.0.0; yeri ANDROID_HOME).
#   ANAHTAR      imza anahtarı (.p12), ANAHTAR_SIFRE parolası. Anahtar depoya konmaz: kaybolursa kurulu uygulama güncellenemez.
#   BUNDLETOOL   yalnız .aab için: bundletool-all.jar yeri. SURUM_NO her Play yüklemesinde artar, sürüm adı uygulama.js içindeki VERSION satırından gelir.
set -euo pipefail
out=$(realpath -m "$1"); cd "$(dirname "$0")"; site=..
ANDROID_JAR=${ANDROID_HOME:?}/platforms/android-36/android.jar; PATH=$ANDROID_HOME/build-tools/36.0.0:$PATH
: "${ANAHTAR:?}" "${ANAHTAR_SIFRE:?}"
export ANAHTAR_SIFRE
CODE=${SURUM_NO:-1} NAME=${SURUM:-$(sed -n "s/^const VERSION = '\(.*\)';$/\1/p" $site/uygulama.js)}; : "${NAME:?}"
w=$(mktemp -d); trap 'rm -rf "$w"' EXIT
mkdir -p "$w"/{assets/site,gen,classes,dex}
( cd $site && cp --parents index.html gizlilik.html ./*.js antet.css site.webmanifest simge-180.png simge-192.png simge-512.png LICENSE $(find vendor -type f) "$w/assets/site/" )
rm "$w/assets/site/sw.js" # internetsiz kullanım için gerekmez, her şey pakettedir
aapt2 compile --dir res -o "$w/res.zip"
proto=; [[ $out == *.aab ]] && proto=--proto-format
aapt2 link $proto -o "$w/a.apk" -I "$ANDROID_JAR" --manifest AndroidManifest.xml --java "$w/gen" --custom-package com.horizonsmith.cadstep \
  --min-sdk-version 24 --target-sdk-version 36 --compile-sdk-version-code 36 --compile-sdk-version-name 16 --version-code "$CODE" --version-name "$NAME" -A "$w/assets" "$w/res.zip"
javac -nowarn --release 8 -encoding UTF-8 -cp "$ANDROID_JAR" -d "$w/classes" $(find src "$w/gen" -name '*.java')
d8 --release --min-api 24 --lib "$ANDROID_JAR" --output "$w/dex" $(find "$w/classes" -name '*.class')
if [[ $out == *.aab ]]; then
  : "${BUNDLETOOL:?}"
  mkdir -p "$w/m" && cd "$w/m" && unzip -q "$w/a.apk" && mkdir manifest dex && mv AndroidManifest.xml manifest/ && cp "$w/dex/classes.dex" dex/ && zip -q -r -X "$w/base.zip" .
  rm -f "$out"; java -jar "$BUNDLETOOL" build-bundle --modules="$w/base.zip" --output="$out"
  jarsigner -keystore "$ANAHTAR" -storetype PKCS12 -storepass:env ANAHTAR_SIFRE -sigalg SHA256withRSA -digestalg SHA-256 "$out" "${ANAHTAR_AD:-yukleme}" >/dev/null
  jarsigner -verify "$out" | grep -q 'jar verified' && java -jar "$BUNDLETOOL" validate --bundle="$out" >/dev/null && ls -l "$out"
  exit
fi
( cd "$w/dex" && zip -q -X "$w/a.apk" classes.dex )
zipalign -f -p 4 "$w/a.apk" "$w/b.apk"
apksigner sign --ks "$ANAHTAR" --ks-type PKCS12 --ks-pass env:ANAHTAR_SIFRE --min-sdk-version 24 --out "$out" "$w/b.apk"
rm -f "$out.idsig"
apksigner verify --min-sdk-version 24 "$out" && ls -l "$out"
