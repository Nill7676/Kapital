#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK path}"
tools="${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
jar="$ANDROID_HOME/platforms/android-35/android.jar"
out=android/out
node build.mjs
rm -rf "$out"/assets "$out"/classes
mkdir -p "$out"/{classes,assets}
node android/bundle.mjs
"$tools/aapt2" compile --dir android/res -o "$out/res.zip"
"$tools/aapt2" link -I "$jar" --manifest android/AndroidManifest.xml -A "$out/assets" -o "$out/app.apk" "$out/res.zip"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -classpath "$jar" -d "$out/classes" android/src/*.java
"$tools/d8" --min-api 26 --lib "$jar" --output "$out" "$out"/classes/io/github/nill7676/kapital/*.class
(cd "$out" && zip -q app.apk classes.dex)
"$tools/zipalign" -f -p 4 "$out/app.apk" "$out/Kapital-unsigned.apk"
if [[ -n "${KAPITAL_KEYSTORE:-}" ]]; then
  "$tools/apksigner" sign --ks "$KAPITAL_KEYSTORE" --ks-pass "file:$KAPITAL_PASS_FILE" --out "$out/Kapital-1.1.0.apk" "$out/Kapital-unsigned.apk"
  "$tools/apksigner" verify --verbose --print-certs "$out/Kapital-1.1.0.apk"
fi
