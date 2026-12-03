#!/usr/bin/env bash
# نشر خادم منصة مَسار (Firebase Functions + قواعد Firestore). شغّله من Google Cloud Shell أو أي جهاز عليه Node 20.
set -e
P=masar-platform-12046
cd "$(dirname "$0")"
if [ ! -f functions/.env ]; then
  echo "إعدادات Microsoft 365 (تُحفظ في functions/.env ولا تُرفع إلى GitHub):"
  read -rp "Tenant ID (معرّف المستأجر): " T
  read -rp "Client ID (معرّف التطبيق): " C
  read -rp "رابط موقع SharePoint (مثل https://org.sharepoint.com/sites/masar): " S
  read -rp "اسم مكتبة المستندات (اتركه فارغًا للمكتبة الافتراضية): " L
  read -rp "بريد الإرسال (مثل noreply@org.sa): " M
  printf "MS_TENANT_ID=%s\nMS_CLIENT_ID=%s\nSP_SITE_URL=%s\nSP_LIBRARY=%s\nMAIL_SENDER=%s\n" "$T" "$C" "$S" "$L" "$M" > functions/.env
fi
(cd functions && npm ci --omit=dev)
read -rp "إدخال/تحديث Client secret الآن؟ (y/n): " A
if [ "$A" = "y" ]; then npx -y firebase-tools@13 functions:secrets:set MS_CLIENT_SECRET --project "$P"; fi
npx -y firebase-tools@13 deploy --only functions,firestore:rules --project "$P"
echo "تم النشر. افتح المنصة ← التخزين والأرشفة ← اختبار الاتصال."
