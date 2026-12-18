#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK path}"
tools="${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
jar="$ANDROID_HOME/platforms/android-35/android.jar"
out=android/out
node build.mjs
mkdir -p "$out"/{classes,assets}
cp dist/*.{png,js,css,webmanifest} "$out/assets/"
sed -E 's/\?v=([a-f0-9]+)/?v=\1\&amp;bundled=1/g' dist/index.html > "$out/assets/index.html"
"$tools/aapt2" compile --dir android/res -o "$out/res.zip"
"$tools/aapt2" link -I "$jar" --manifest android/AndroidManifest.xml -A "$out/assets" -o "$out/app.apk" "$out/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -classpath "$jar" -d "$out/classes" android/src/MainActivity.java
"$tools/d8" --min-api 26 --lib "$jar" --output "$out" "$out"/classes/io/github/nill7676/kapital/*.class
(cd "$out" && zip -q app.apk classes.dex)
"$tools/zipalign" -f -p 4 "$out/app.apk" "$out/Kapital-unsigned.apk"
if [[ -n "${KAPITAL_KEYSTORE:-}" ]]; then
  "$tools/apksigner" sign --ks "$KAPITAL_KEYSTORE" --ks-pass "file:$KAPITAL_PASS_FILE" --out "$out/Kapital-1.0.0.apk" "$out/Kapital-unsigned.apk"
  "$tools/apksigner" verify --verbose --print-certs "$out/Kapital-1.0.0.apk"
fi
