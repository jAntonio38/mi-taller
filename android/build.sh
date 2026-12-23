#!/bin/bash
# Compila y firma el APK con las herramientas del SDK de Android (sin Gradle).
# Variables: ANDROID_HOME, FIRMA (ruta del .jks) y FIRMA_CLAVE. Opcionales: VERSION y REPO (las pone GitHub).
set -euo pipefail
cd "$(dirname "$0")/.."
BT=$ANDROID_HOME/build-tools/34.0.0; J=$ANDROID_HOME/platforms/android-34/android.jar
OUT=android/out; rm -rf $OUT dist; mkdir -p $OUT/c dist
cp -r index.html app components helpers static dist/
sed -i "s|^const APP_VERSION=.*|const APP_VERSION='${VERSION:-}';|;s|^const REPO=.*|const REPO='${REPO:-}';|" dist/app/version.js
"$BT/aapt2" compile --dir android/res -o $OUT/res.zip
"$BT/aapt2" link -o $OUT/u.apk -I "$J" --manifest android/AndroidManifest.xml --version-code "${VERSION:-1}" --version-name "1.0.${VERSION:-0}" -A dist $OUT/res.zip
# -parameters evita un fallo de d8 34 con las clases que genera Java 21.
javac -parameters -source 8 -target 8 -nowarn -encoding UTF-8 -cp "$J" -d $OUT/c $(find android/src -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$J" --output $OUT $(find $OUT/c -name '*.class')
(cd $OUT && zip -q u.apk classes.dex)
"$BT/zipalign" -f 4 $OUT/u.apk $OUT/a.apk
"$BT/apksigner" sign --ks "$FIRMA" --ks-pass env:FIRMA_CLAVE --v4-signing-enabled false --out MiTaller.apk $OUT/a.apk
"$BT/apksigner" verify --print-certs MiTaller.apk | grep -i 'SHA-256'
