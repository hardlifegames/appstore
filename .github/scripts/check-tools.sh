#!/usr/bin/env bash
# Recebe apenas ferramentas do runner. A chave de teste nunca sai da pasta temporária.
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tools=$(dirname "$(command -v apksigner)")
android=$(find "$ANDROID_HOME/platforms" -name android.jar | sort -V | tail -1)
cat > "$work/AndroidManifest.xml" <<'MANIFEST'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.example.storefixture">
  <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34"/>
  <application android:hasCode="false" />
</manifest>
MANIFEST
"$tools/aapt" package -M "$work/AndroidManifest.xml" -I "$android" -F "$work/sample.apk"
keytool -genkeypair -alias fixture -keyalg RSA -keysize 2048 -validity 1 -dname CN=Fixture \
  -keystore "$work/test.p12" -storepass changeit -keypass changeit
apksigner sign --ks "$work/test.p12" --ks-pass pass:changeit "$work/sample.apk"
pin=$(keytool -exportcert -alias fixture -keystore "$work/test.p12" -storepass changeit | sha256sum | cut -d ' ' -f1)
node - "$work/sample.apk" "$pin" <<'JS'
const {verifyApk} = require('./.github/scripts/downloads.js');
const [file,pin] = process.argv.slice(2);
verifyApk(file,'demo',{demo:pin});
require('node:assert/strict').throws(()=>verifyApk(file,'demo',{demo:'0'.repeat(64)}),/Certificado/);
console.log('APK temporário validado, segundo certificado recusado.');
JS
if command -v clamscan >/dev/null; then
  clamscan --fail-if-cvd-older-than=3 --max-filesize=256M --max-scansize=1024M \
    --alert-exceeds-max=yes --alert-encrypted=yes "$work/sample.apk"
fi
