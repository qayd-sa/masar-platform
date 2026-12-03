# منصة مَسار

منصة متابعة الخطة التشغيلية والمهام لجمعية التنمية الإيجابية. واجهة عربية في ملف واحد (`index.html`) منشورة على GitHub Pages، وقاعدة بيانات Firebase (Firestore)، وخادم صغير مجاني (Cloudflare Worker) يرفع الشواهد إلى SharePoint ويرسل الإشعارات بالبريد عبر Microsoft 365.

- الرابط: https://qayd-sa.github.io/masar-platform/
- مشروع Firebase: `masar-platform-12046` (Firestore في الدمام me-central2)

## الأدوار (8)
مدير النظام (كل الصلاحيات، ويعرض المنصة بصفة أي دور)، الإدارة التنفيذية، المشرف، مسؤول الإدارة، الموظف، مجلس الإدارة، جهة مانحة، المراجع (قراءة شاملة وملاحظات مراجعة وسجل التدقيق، بلا تعديل). مصفوفة الصلاحيات في صفحة «الأدوار والصلاحيات» هي نفسها التي تفحص بها المنصة كل إجراء.

## الدخول والحسابات
- لا يوجد دخول بحساب Google. يدخل كل مستخدم باسم مستخدم وكلمة مرور.
- مدير النظام ينشئ الحسابات من صفحة «حسابات الدخول»: فرديًا، أو للجميع دفعة واحدة بعد استيراد قالب الهيكل التنظيمي. يولّد النظام اسم المستخدم وكلمة مرور مؤقتة، وتُنزَّل في ملف CSV.
- عند أول دخول يُلزم المستخدم بتغيير كلمة المرور وإدخال بريده الرسمي، وعليه تصله كل الإشعارات.
- إعادة تعيين كلمة المرور من الصفحة نفسها (تحتاج الخادم).
- إيقاف المستخدم من الهيكل يمنعه من الدخول فورًا.

### أول مدير نظام (مرة واحدة)
1. في Firebase Console ← Authentication ← Users ← Add user: البريد `admin@masar-platform-12046.firebaseapp.com` وكلمة مرور مؤقتة تختارها.
2. سجل العضوية `members/admin@masar-platform-12046.firebaseapp.com` موجود مسبقًا بدور admin.
3. ادخل المنصة باسم المستخدم `admin`، ثم غيّر كلمة المرور وأدخل بريدك الرسمي. عند أول دخول تُهيّأ قاعدة البيانات.

## توزيع المهام
- بداية كل سنة تُنشأ لكل مسؤول إدارة مهمة «توزيع مهام الإدارة» على نفسه وفريقه.
- قالب استيراد المهام فيه عمود «مسؤول الإدارة» وعمود «المكلف» الاختياري. المهام بلا مكلّف تذهب لمسؤول الإدارة في قائمة «بانتظار التوزيع» ليوزّعها على فريقه في الهيكل فقط.

## الشواهد على SharePoint
- الموظف يرفع الشاهد من المنصة ولا يرى رابط SharePoint. الخادم يحفظه في `المجلد الجذر/الإدارة/الشهر/`.
- مدير النظام فقط يفتح الملفات (زر «فتح في SharePoint» أو من SharePoint مباشرة).
- حتى 4 ميغابايت يُرفع عبر الخادم، والأكبر (حتى 250) عبر جلسة رفع مؤقتة.

## تشغيل الخادم (مرة واحدة، مجانًا)
الخادم ملف واحد `worker/worker.js` يعمل على الخطة المجانية لـ Cloudflare Workers (100 ألف طلب يوميًا، بلا بطاقة). Firebase يبقى على الخطة المجانية (Spark).

1. **Microsoft Entra ID** (entra.microsoft.com) بحساب مدير Microsoft 365:
   - App registrations ← New registration ← الاسم `Masar Platform` ← حساب في هذا المستأجر فقط.
   - API permissions ← Microsoft Graph ← **Application permissions**: `Sites.ReadWrite.All` و`Mail.Send` ← **Grant admin consent**.
   - Certificates & secrets ← New client secret (انسخ القيمة فورًا).
   - انسخ Directory (tenant) ID وApplication (client) ID.
   - (موصى به) قيّد `Mail.Send` على صندوق الإرسال فقط عبر Application Access Policy في Exchange Online.
2. في SharePoint: موقع للجمعية (مثل `/sites/masar`) ومكتبة مستندات للشواهد، وصندوق بريد للإرسال (مثل noreply@...).
3. **Cloudflare** (dash.cloudflare.com، حساب مجاني):
   - Workers & Pages ← Create ← Worker ← الاسم `masar-api` ← Deploy ← Edit code ← الصق محتوى `worker/worker.js` ← Deploy.
   - Settings ← Variables and Secrets، أضف:

     | الاسم | النوع | القيمة |
     |---|---|---|
     | `FB_PROJECT` | Text | `masar-platform-12046` |
     | `MS_TENANT_ID` | Text | Directory (tenant) ID |
     | `MS_CLIENT_ID` | Text | Application (client) ID |
     | `SP_SITE_URL` | Text | مثل `https://org.sharepoint.com/sites/masar` |
     | `SP_LIBRARY` | Text | اسم مكتبة المستندات (اختياري) |
     | `MAIL_SENDER` | Text | مثل `noreply@org.sa` |
     | `APP_URL` | Text | `https://qayd-sa.github.io/masar-platform/` |
     | `ALLOWED_ORIGIN` | Text | `https://qayd-sa.github.io` |
     | `MS_CLIENT_SECRET` | **Secret** | قيمة Client secret |
     | `GOOGLE_SA` | **Secret** (اختياري) | مفتاح حساب خدمة Firebase (JSON) لتفعيل إعادة تعيين كلمات المرور من المنصة |
   - انسخ رابط الـ Worker (مثل `https://masar-api.xxxx.workers.dev`) وثبّته في `index.html` في الثابت `API_URL`.
   - بديل بسطر الأوامر: `cd worker && npx wrangler deploy` ثم `npx wrangler secret put MS_CLIENT_SECRET`.
4. افتح المنصة ← التخزين والأرشفة ← «اختبار الاتصال».

### كيف يعمل
- كل طلب يحمل رمز دخول Firebase للمستخدم؛ يتحقق الخادم من توقيعه، ثم يقرأ عضويته من Firestore **بصلاحية المستخدم نفسه** فتنطبق قواعد الأمان.
- البريد: بعد حفظ أي تغيير يرسل المتصفح الإشعارات الجديدة للخادم، فيتأكد أنها محفوظة فعلًا وحديثة (30 دقيقة) قبل الإرسال، ولا يكرر الرسالة نفسها.
- رابط الخادم مثبّت في الكود لا في البيانات المشتركة، حتى لا يمكن تحويل رموز الدخول إلى خادم آخر.
- دون `GOOGLE_SA` تعمل المنصة كاملة عدا إعادة تعيين كلمة المرور؛ وبديلها حذف المستخدم من Firebase Authentication وإنشاء حساب جديد له.

## الأمان
- قواعد Firestore (`firestore.rules`): القراءة للأعضاء المفعّلين فقط، وقائمة الأعضاء يعدّلها مدير النظام، والمستخدم يعدّل فقط كلمة مروره المؤقتة وبريده الرسمي.
- الكتابة في البيانات المشتركة (`masar/state`) مقيّدة بالدور على مستوى الأقسام (حقول المستند):
  - مدير النظام: كل الأقسام.
  - الإدارة التنفيذية والمشرف ومسؤول الإدارة والموظف: كل الأقسام عدا المستخدمين (`users`) والإعدادات (`settings`).
  - مجلس الإدارة: القرارات والمهام الناتجة عنها. الجهة المانحة: الاستبيانات. المراجع: ملاحظات المراجعة على المهام.
  - الجميع يكتبون الإشعارات وسجل التدقيق، وكل تعديل يحمل بريد صاحبه (`by`).
- المتصفح يرسل الأقسام التي تغيّرت فقط، فلا يمسح حفظُ مستخدم تعديلاتِ غيره على أقسام أخرى.
- البريد الرسمي يحفظه كل مستخدم في سجل عضويته، وينقله مدير النظام إلى بيانات الإشعارات تلقائيًا عند دخوله.
- الخادم لا يرسل إشعارًا بالبريد إلا إذا كان محفوظًا وكاتبه هو صاحب الطلب نفسه، ويذكر اسمه في الرسالة.
- الصلاحيات التفصيلية داخل القسم الواحد (مثل: أي مهمة يعدّلها الموظف) ما زالت تُطبَّق في الواجهة فقط. فصلها على الخادم يحتاج تقسيم البيانات إلى مستندات (انظر أدناه).
- البيانات المشتركة في مستند واحد (`masar/state`) بحد 1 ميغابايت، ويكفي لسنة تشغيل تقريبًا ثم يلزم التقسيم.

## الاختبارات
```bash
npm i playwright && node tests/permissions.test.js && node tests/v4.test.js && node tests/org.test.js && node tests/sync.test.js && node tests/worker.test.mjs
```
اختبار قواعد Firestore على المحاكي (يحتاج Java):
```bash
npm i -D firebase-tools @firebase/rules-unit-testing firebase
npx firebase emulators:exec --only firestore --project masar-platform-12046 "node tests/rules.test.mjs"
```
بعد الدمج تُنشر القواعد بـ `npx firebase deploy --only firestore:rules` (أو بلصقها في Firebase Console ← Firestore ← Rules).
