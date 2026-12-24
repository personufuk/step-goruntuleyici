#!/usr/bin/env bash
# Android paketini (APK) hazırlar: android/paketle.sh çıktı.apk
# Gerekenler: JDK 17+, aapt2, zipalign, apksigner (Ubuntu: apt install aapt apksigner zipalign) ve
#   ANDROID_JAR  Android 16 (API 36) sınıfları: SDK'daki platforms/android-36/android.jar ya da Maven Central'daki
#                org.robolectric:android-all:16-robolectric-13921718-2
#   ANDROID_RES  Kaynak bağlamak için aynı android.jar yeter. Ubuntu'nun eski aapt2'si Android 16 kaynaklarını okuyamaz;
#                onunla android-all:13-robolectric-9030017 içindeki AndroidManifest.xml ve resources.arsc verilir.
#   R8_JAR       https://storage.googleapis.com/r8-releases/raw/8.13.17/r8.jar
#   ANAHTAR      imza anahtarı (.p12), ANAHTAR_SIFRE parolası. Anahtar depoya konmaz: kaybolursa kurulu uygulama güncellenemez.
set -euo pipefail
out=$(realpath -m "$1"); cd "$(dirname "$0")"; site=..
ANDROID_RES=${ANDROID_RES:-${ANDROID_JAR:?}}
: "${R8_JAR:?}" "${ANAHTAR:?}" "${ANAHTAR_SIFRE:?}"
export ANAHTAR_SIFRE
CODE=${SURUM_NO:-1} NAME=${SURUM:-1.0-deneme1}
w=$(mktemp -d); trap 'rm -rf "$w"' EXIT
mkdir -p "$w"/{assets/site,gen,classes,dex}
( cd $site && cp --parents index.html ./*.js site.webmanifest simge-180.png simge-192.png simge-512.png LICENSE $(find vendor -type f) "$w/assets/site/" )
rm "$w/assets/site/sw.js" # internetsiz kullanım için gerekmez, her şey pakettedir
aapt2 compile --dir res -o "$w/res.zip"
aapt2 link -o "$w/a.apk" -I "$ANDROID_RES" --manifest AndroidManifest.xml --java "$w/gen" --custom-package io.github.personufuk.step \
  --min-sdk-version 24 --target-sdk-version 36 --compile-sdk-version-code 36 --compile-sdk-version-name 16 --version-code "$CODE" --version-name "$NAME" -A "$w/assets" "$w/res.zip"
javac -nowarn --release 8 -encoding UTF-8 -cp "$ANDROID_JAR" -d "$w/classes" $(find src "$w/gen" -name '*.java')
java -cp "$R8_JAR" com.android.tools.r8.D8 --release --min-api 24 --lib "$ANDROID_JAR" --lib "${JAVA_HOME:-$(dirname "$(dirname "$(realpath "$(command -v javac)")")")}" --output "$w/dex" $(find "$w/classes" -name '*.class')
( cd "$w/dex" && zip -q -X "$w/a.apk" classes.dex )
zipalign -f -p 4 "$w/a.apk" "$w/b.apk"
apksigner sign --ks "$ANAHTAR" --ks-type PKCS12 --ks-pass env:ANAHTAR_SIFRE --min-sdk-version 24 --out "$out" "$w/b.apk"
rm -f "$out.idsig"
apksigner verify --min-sdk-version 24 "$out" && ls -l "$out"
