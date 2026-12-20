# توثيق وهندسة نظام المصادقة والتحكم بالوصول لمنصة طبيبي جو الإدارية
# Tabibi Go Admin – Authentication & Authorization Architecture Reference

> **الوثيقة المرجعية الشاملة للهندسة العكسية والتحليل الفني لنظام المصادقة (Reverse Engineering & Security Specification)**  
> **الإصدار المرجعي:** 2.0 (مستند بنسبة 100% إلى الكود المصدري الفعلي لـ `apps/admin/api` و `apps/admin/web`)  
> **تاريخ التوثيق الفني:** نوفمبر 2026  
> **حالة التدقيق:** تم التحقق والمطابقة مع كود Express.js 4 و Node.js 22 و MongoDB/Mongoose 9 و React 19

---

## فهرس المحتويات (Table of Contents)

1. [الملخص التنفيذي (Executive Summary)](#1-الملخص-التنفيذي-executive-summary)
2. [الهندسة الكاملة لنظام المصادقة (Complete Authentication Architecture)](#2-الهندسة-الكاملة-لنظام-المصادقة-complete-authentication-architecture)
3. [دورة حياة حساب المالك (Owner Account Lifecycle)](#3-دورة-حياة-حساب-المالك-owner-account-lifecycle)
4. [دورة حياة حسابات الموظفين والأدوار (Staff Accounts & Role Lifecycle)](#4-دورة-حياة-حسابات-الموظفين-والأدوار-staff-accounts--role-lifecycle)
5. [مسار تسجيل الدخول الكامل (Complete Login Flow)](#5-مسار-تسجيل-الدخول-الكامل-complete-login-flow)
6. [التكامل مع Google Authenticator والتحقق الثنائي (Google Authenticator & TOTP Flow)](#6-التكامل-مع-google-authenticator-والتحقق-الثنائي-google-authenticator--totp-flow)
7. [الإعداد الأولي الإلزامي للتحقق الثنائي (First-Time MFA Enrollment)](#7-الإعداد-الأولي-الإلزامي-للتحقق-الثنائي-first-time-mfa-enrollment)
8. [تسجيل الدخول الاعتيادي مع التحقق الثنائي (Normal MFA Verification)](#8-تسجيل-الدخول-الاعتيادي-مع-التحقق-الثنائي-normal-mfa-verification)
9. [رموز الاسترداد للطوارئ (Recovery Codes Architecture)](#9-رموز-الاسترداد-للطوارئ-recovery-codes-architecture)
10. [إدارة كلمات المرور (Password Management & Reset)](#10-إدارة-كلمات-المرور-password-management--reset)
11. [رموز الوصول والتوثيق عبر JWT (JWT & Access Tokens)](#11-رموز-الوصول-والتوثيق-عبر-jwt-jwt--access-tokens)
12. [رموز التحديث وملفات تعريف الارتباط (Refresh Tokens & Cookie Security)](#12-رموز-التحديث-وملفات-تعريف-الارتباط-refresh-tokens--cookie-security)
13. [تدوير الرموز واكتشاف السرقة (Token Rotation & Reuse Detection)](#13-تدوير-الرموز-واكتشاف-السرقة-token-rotation--reuse-detection)
14. [إدارة الجلسات وسجل الأجهزة (Session Management & Multi-Device Policy)](#14-إدارة-الجلسات-وسجل-الأجهزة-session-management--multi-device-policy)
15. [برمجيات المصادقة والتحقق الوسيطة (Authentication Middlewares)](#15-برمجيات-المصادقة-والتحقق-الوسيطة-authentication-middlewares)
16. [التفويض والتحكم بالوصول المبني على الأدوار (Authorization & RBAC)](#16-التفويض-والتحكم-بالوصول-المبني-على-الأدوار-authorization--rbac)
17. [مصفوفة الصلاحيات والعمليات الشاملة (Access & Authorization Matrix)](#17-مصفوفة-الصلاحيات-والعمليات-الشاملة-access--authorization-matrix)
18. [هندسة المصادقة في الواجهة الأمامية React (Frontend Auth Architecture)](#18-هندسة-المصادقة-في-الواجهة-الأمامية-react-frontend-auth-architecture)
19. [هندسة المصادقة في الواجهة الخلفية Express (Backend Auth Architecture)](#19-هندسة-المصادقة-في-الواجهة-الخلفية-express-backend-auth-architecture)
20. [الدليل المرجعي الكامل لنقاط النهاية (API Endpoint Reference)](#20-الدليل-المرجعي-الكامل-لنقاط-النهاية-api-endpoint-reference)
21. [الهندسة الأمنية وضوابط الحماية وسجل التدقيق (Security Architecture & Audit Logging)](#21-الهندسة-الأمنية-وضوابط-الحماية-وسجل-التدقيق-security-architecture--audit-logging)
22. [تسجيل الخروج وإلغاء الجلسات (Logout & Session Revocation)](#22-تسجيل-الخروج-وإلغاء-الجلسات-logout--session-revocation)
23. [معالجة الأخطاء وحالات الاستثناء (Error Handling & Exceptions)](#23-معالجة-الأخطاء-وحالات-الاستثناء-error-handling--exceptions)
24. [التحقيق في المشاكل والاستفسارات المرصودة سابقاً (Investigation of Observed Issues)](#24-التحقيق-في-المشاكل-والاستفسارات-المرصودة-سابقاً-investigation-of-observed-issues)
25. [الميزات المؤجلة والفجوات التقنية (Missing Features & Backlog Gaps)](#25-الميزات-المؤجلة-والفجوات-التقنية-missing-features--backlog-gaps)
26. [المخططات الانسيابية ومخططات التسلسل (Mermaid Flow & Sequence Diagrams)](#26-المخططات-الانسيابية-ومخططات-التسلسل-mermaid-flow--sequence-diagrams)
27. [فهرس الملفات المرجعي الشامل (File-by-File Reference)](#27-فهرس-الملفات-المرجعي-الشامل-file-by-file-reference)
28. [قاموس مصطلحات المصادقة والأمان (Glossary of Authentication Terms)](#28-قاموس-مصطلحات-المصادقة-والأمان-glossary-of-authentication-terms)

---

## 1. الملخص التنفيذي (Executive Summary)

يمثل نظام المصادقة والتحكم بالوصول في لوحة تحكم منصة **طبيبي جو (Tabibi Go Admin)** نموذجاً معمارياً متقدماً للأمان السيبراني المخصص لإدارة المنصات الطبية الحساسة. تم تصميم النظام وفقاً لمعايير أمنية مشددة مستندة إلى وثائق القرارات المعمارية (`ADR-025` و `ADR-028`)، حيث يفصل تماماً بين صلاحيات المستخدمين، ويوفر حماية متعددة الطبقات ضد هجمات سرقة الجلسات وتخمين كلمات المرور وانتحال الهوية.

### الركائز الأساسية للنظام:
1. **هوية المستخدم وجلسات الأجهزة:** لا يتعامل النظام مع المستخدم كرمز مجرد؛ بل يربط كل جلسة مسجلة بوثيقة في قاعدة البيانات تمثل جهازاً محدداً (`Session Document`).
2. **عزل الرموز (Token Segregation):**
   - **رمز وصول قصير الأجل (Access Token):** بصيغة JWT صالح لمدة **5 دقائق فقط**، يقتصر حمله في الذاكرة الحية (RAM) ولا يُخزن نهائياً في التخزين الدائم للمتصفح (`localStorage` أو `sessionStorage`).
   - **رمز تحديث مشفر (Refresh Token):** عشوائي بطول 256 بت، يُرسل حصرياً عبر ملف تعريف ارتباط محمي (`HttpOnly`, `SameSite=Strict`, مع بادئة `__Host-` في بيئة الإنتاج)، ولا يُخزن في قاعدة البيانات إلا بعد توليد بصمة تجزئة SHA-256 له.
3. **تدوير الرموز الصارم مع كشف السرقة (Rotation with Reuse Detection - ADR-028):** كل عملية تجديد لرمز الوصول تُنتج رمز تحديث جديداً وتبطل الرمز السابق فوراً. وفي حال استلام رمز تحديث مستخدم سابقاً، يعتبر النظام الجلسة مسروقة ويقوم بإلغائها فوراً من كافة الأجهزة.
4. **التحقق الثنائي عبر Google Authenticator (TOTP - RFC 6238 - ADR-025):** ليس تسجيلاً عبر حساب Google OAuth، بل تكامل قياسي مع تطبيق Authenticator يولد رموزاً مؤقتة كل 30 ثانية باستخدام `HMAC-SHA1`. التحقق الثنائي **إلزامي وغير قابل للتعطيل** لرتبتي المالك (`owner`) والمشرف العام (`super-admin`).
5. **تشفير الأسرار أثناء التخزين (Encryption at Rest):** يتم تشفير المفاتيح السرية للتحقق الثنائي باستخدام خوارزمية `AES-256-GCM`، مع ربط المفتاح بالمعرّف الفريد للموظف كبيانات مصادقة إضافية (`AAD`).
6. **التحكم بالوصول المزدوج (RBAC + Permissions):** يجمع النظام بين رتب الموظفين (`ROLE_RANK`: المالك 3، المشرف العام 2، المشرف 1) وبين مصفوفة تراخيص تغطي 7 قطاعات تشغيلية (`PERMISSIONS`).

---

## 2. الهندسة الكاملة لنظام المصادقة (Complete Authentication Architecture)

يعتمد النظام على بنية ثلاثية الطبقات:
1. **الواجهة الأمامية (Admin Web):** مبنية بـ React 19 و TypeScript، تدير حالة المصادقة في الذاكرة الحية وتتعامل مع نقاط النهاية عبر مسار وكيل محلي (`/api/v1`) لتجاوز قيود ملفات تعريف الارتباط عبر النطاقات (`Cross-Origin Cookie Restrictions`).
2. **الواجهة الخلفية (Admin API):** مبنية بـ Express.js و Node.js 22، تعتمد على خط دفاع وسيط (`Middleware Pipeline`) يتحقق من الترويسات ومحددات المعدل وبصمة الجلسة وصلاحية المستخدم قبل وصول الطلب إلى وحدات التحكم.
3. **قاعدة البيانات (MongoDB & Mongoose 9):** تخزن بيانات الموظفين في جدول `staffs`، والجلسات في `sessions`، وبيانات التحقق الثنائي المشفرة في `mfacredentials`، وسجلات التدقيق غير القابلة للتعديل في `auditlogs`.

### تدفق المعمارية العامة:

```
[ المتصفح / العميل ]
       │
       ▼
[ proxy: /api/v1 ]
       │
       ▼
[ Express Router ] ──▶ [ Rate Limiters (IP / Account) ]
       │
       ▼
[ protect Middleware ] ──▶ التحقق من JWT (HS256)
       │
       ├─▶ قراءة sid (Session ID) و gen (Generation)
       ├─▶ جلب المستخدم من staffs وجلب الجلسة من sessions
       ├─▶ التحقق من خمول الجلسة (Idle Timeout) والحد الأقصى (Max Hours)
       └─▶ التأكد من مطابقة جيل الرمز (gen === session.generation)
       │
       ▼
[ restrictTo / requirePermission ] ──▶ تدقيق الرتبة والصلاحيات
       │
       ▼
[ reauthenticate ] ──▶ (للعمليات الحساسة: إعادة طلب كلمة المرور الحالية)
       │
       ▼
[ Controller & Service ] ──▶ تنفيذ العملية + تسجيل الحدث في auditlogs
```

---

## 3. دورة حياة حساب المالك (Owner Account Lifecycle)

المالك (`owner`) هو الحساب الأعلى رتبة في النظام، ويتمتع بخصائص استثنائية:
- يوجد **مالك واحد فقط** في النظام بأكمله.
- لا توجد واجهة مستخدم أو نقطة نهاية عامة لإنشاء حساب المالك.
- يمتلك المالك كافة الصلاحيات تلقائياً وبشكل دائم.
- التحقق الثنائي (`MFA`) إلزامي للمالك ولا يمكن إلغاؤه إطلاقاً.

### 1. إنشاء حساب المالك الأولي (`npm run seed`)
يتم إنشاء حساب المالك حصرياً عبر تشغيل السكربت الإداري من خلال الطرفية:
**المسار المصدري:** `apps/admin/api/src/scripts/createOwner.js`

**خطوات التنفيذ البرمجية:**
1. استدعاء `loadEnv()` لقراءة إعدادات البيئة من `.env`.
2. استدعاء `runWithDatabase` للاتصال الآمن بقاعدة البيانات والتأكد من وجود المتغيرات: `MONGO_URI`, `OWNER_NAME`, `OWNER_EMAIL`.
3. استدعاء `await Staff.init()` لبناء الفهارس في MongoDB لضمان تفعيل قيد الفهرس الجزئي الفريد.
4. البحث عن أي مالك موجود مسبقاً باستخدام:
   ```javascript
   const existing = await Staff.findOne({ role: 'owner' }).setOptions({ includeInactive: true });
   ```
   إذا وجد المالك، يطبع السكربت رسالة تفيد بوجوده ويتوقف بأمان دون أي تعديل.
5. في حال عدم وجوده، يقوم السكربت بتوليد كلمة مرور عشوائية مشفرة فائقة القوة:
   ```javascript
   const password = crypto.randomBytes(18).toString('base64url'); // 24 حرفاً آمناً
   ```
6. إنشاء وثيقة المالك في قاعدة البيانات عبر `Staff.create(...)` برتبة `'owner'`.
7. طباعة كلمة المرور المولدة **لمرة واحدة فقط** في الطرفية مع تحذير المطور بحفظها فوراً:
   ```text
   Owner created: admin@tabibi.com
   Password: <RANDOM_24_CHAR_PASSWORD>
   SAVE THIS PASSWORD NOW. It is shown only once and cannot be recovered.
   ```

### 2. قيد المالك الوحيد في قاعدة البيانات (Unique Owner DB Constraint)
**المسار المصدري:** `apps/admin/api/src/models/staffModel.js` (سطر 108)
```javascript
staffSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: 'owner' } });
```
هذا الفهرس يضمن على مستوى محرك MongoDB نفسه أنه يستحيل وجود وثيقتين تمتلكان `role: 'owner'`. أي محاولة لإدخال مالك ثانٍ ستلقي خطأ `E11000 duplicate key error`.

### 3. تسجيل الدخول الأول للمالك وإلزامية التحقق الثنائي
1. يدخل المالك بريده الإلكتروني وكلمة المرور المستلمة في صفحة تسجيل الدخول.
2. تتحقق الخدمة من صحة كلمة المرور وتلاحظ أن `staff.role === 'owner'` بينما `staff.mfaEnabled === false`.
3. لا يتم إنشاء أي جلسة عمل (`Session`) أو رمز وصول (`Access Token`).
4. تُرجع الدالة `authService.login` حالة `mfa_enroll` وتصدر رمز `mfaToken` موقّعاً وخاصاً بالإعداد مدته **10 دقائق** (`MFA.setupMinutes`).
5. ينتقل المتصفح مباشرة إلى شاشة الإعداد (`MfaEnrollForm`).
6. يقوم المالك بمسح رمز الاستجابة السريعة (QR Code) أو كتابة المفتاح يدوياً في Google Authenticator، ثم إدخال أول رمز مكون من 6 أرقام.
7. عند التأكيد الناجح، يتم تفعيل التحقق الثنائي للمالك (`mfaEnabled = true`)، وتوليد 10 رموز استرداد طوارئ تعرض له لمرة واحدة، وبدء أول جلسة رسمية للمالك.

### 4. استرداد كلمة المرور المنسية للمالك (`resetOwnerPassword.js`)
نظراً لعدم وجود خدمة بريد إلكتروني (SMTP) في النظام، لا يوجد مسار `Forgot Password` عبر المتصفح. لاستعادة وصول المالك في حال نسيان كلمة المرور:
**المسار المصدري:** `apps/admin/api/src/scripts/resetOwnerPassword.js`

**أمر التشغيل:**
```bash
npm run reset-owner-password -- --yes
```
**الإجراءات الأمنية المنفذة برمجياً:**
- اشتراط الراية `--yes` لمنع التنفيذ العرضي أو الخاطئ.
- توليد كلمة مرور جديدة عشوائياً بطول 18 بايت (24 حرف base64url).
- تصفير عداد المحاولات الفاشلة وإزالة قفل الحساب:
  ```javascript
  owner.failedLoginAttempts = 0;
  owner.lockedUntil = undefined;
  ```
- تشغيل خطاف الحفظ `owner.save()` الذي يشفر كلمة المرور عبر `bcrypt` ويحدث طابع `passwordChangedAt`.
- **إلغاء فوري لكافة الجلسات السابقة:** يمنع طابع `passwordChangedAt` قبول أي رمز وصول قديم تم إصداره قبل هذه اللحظة.
- تسجيل العملية في سجل التدقيق غير القابل للحذف:
  ```javascript
  await auditService.record(SCRIPT, 'password.changed', { target: owner._id });
  ```
- طباعة كلمة المرور الجديدة في الطرفية لمرة واحدة فقط.

### 5. إعادة تعيين التحقق الثنائي للمالك عند فقدان الهاتف (`resetOwnerMfa.js`)
إذا فقد المالك هاتفه وفقد رموز الاسترداد:
**المسار المصدري:** `apps/admin/api/src/scripts/resetOwnerMfa.js`

**أمر التشغيل:**
```bash
npm run reset-owner-mfa -- --yes
```
**الإجراءات الأمنية:**
1. حذف وثيقة التحقق الثنائي للمالك بالكامل من `mfacredentials`.
2. تحويل `mfaEnabled` إلى `false` في جدول `staffs`.
3. إلغاء كافة الجلسات النشطة للمالك فوراً: `Session.revokeAll(owner._id)`.
4. عند محاولة المالك تسجيل الدخول التالية بكلمة مروره، سيفرض عليه النظام مجدداً إعداد Google Authenticator من الصفر قبل تمكينه من فتح أي جلسة.

---

## 4. دورة حياة حسابات الموظفين والأدوار (Staff Accounts & Role Lifecycle)

### 1. التسلسل الهرمي للأدوار وتصنيف الرتب (`ROLE_RANK`)
**المسار المصدري:** `apps/admin/api/src/constants/roles.js`
```javascript
const ROLE_RANK = { owner: 3, 'super-admin': 2, admin: 1 };
const ROLES = Object.keys(ROLE_RANK); // ['owner', 'super-admin', 'admin']
```
تحدد الرتبة الرقمية مبدأ جوهرياً: **"صاحب الرتبة الأعلى يدير من هو أدنى منه فقط"** (`outranks = (roleA, roleB) => ROLE_RANK[roleA] > ROLE_RANK[roleB]`):
- **المالك (`owner` - رتبة 3):** يدير المشرفين العامين والمشرفين. لا أحد يمكنه تعديل أو حذف المالك.
- **المشرف العام (`super-admin` - رتبة 2):** يدير المشرفين فقط (`admin`). لا يمكنه إدارة مشرف عام آخر ولا يمكنه المساس بالمالك.
- **المشرف (`admin` - رتبة 1):** مستخدم تشغيلي لا يمتلك أي صلاحيات إدارية على الموظفين (`/staff`).

### 2. قطاعات الصلاحيات المتاحة (`PERMISSIONS`)
**المسار المصدري:** `apps/admin/api/src/constants/roles.js` (سطر 11)
```javascript
const PERMISSIONS = ['providers', 'patients', 'services', 'bookings', 'reports', 'balance', 'commission'];
```
- المالك يمتلك جميع الصلاحيات الـ 7 حكماً ودائماً (`ret.role === 'owner' ? PERMISSIONS : ...`).
- المشرف العام والمشرف يحصلان فقط على الصلاحيات المحددة لهما في حقل `permissions: [String]`.

### 3. قواعد إنشاء وتعديل الموظفين (`staffService.js`)
**المسار المصدري:** `apps/admin/api/src/services/staffService.js`
- **قيد منح الأدوار (`checkCanGiveRole`):** لا يمكن لأي موظف ترقية حساب إلى رتبته أو إلى رتبة أعلى منه. المشرف العام يمكنه إنشاء مشرفين (`admin`) فقط.
- **قيد منح الصلاحيات (`checkCanGrant`):** "فاقد الشيء لا يعطيه"؛ لا يمكن للمشرف العام منح صلاحية لموظف آخر ما لم يكن المشرف العام نفسه حاملاً لتلك الصلاحية:
  ```javascript
  const denied = permissions.filter((area) => !actor.hasPermission(area) && !target?.permissions.includes(area));
  if (denied.length) throw new AppError(`You cannot give permissions you do not have: ${denied.join(', ')}`, 403);
  ```
- **إلغاء التفعيل (`deactivate`):** عند تعطيل موظف، يتم إلغاء كافة جلساته المفتوحة فوراً، ويُسجل طابع `passwordChangedAt = new Date()` لإبطال كافة الرموز السارية في الهواء فوراً، ويصبح الموظف مخفياً من استعلامات البحث العادية عبر خطاف Mongoose المسبق:
  ```javascript
  staffSchema.pre(/^find/, function () {
    if (this.getOptions().includeInactive === true) return;
    this.find({ active: mongoose.trusted({ $ne: false }) });
  });
  ```
- **إعادة تعيين التحقق الثنائي للموظف (`resetMfa`):** يمكن للمالك أو المشرف العام إعادة تعيين التحقق الثنائي لموظف أدنى منه رتبة في حال فقدان جهازه، مما يلغي جلساته ويحذف مفاتيحه السابقة ويجبره على إعداد جديد عند تسجيل الدخول القادم.
- **إعادة المصادقة الإلزامية (`reauthenticate`):** كل عملية تعديل أو إنشاء أو ترقية أو تعطيل في واجهة الموظفين تتطلب إرسال كلمة المرور الحالية للمنفذ في جسم الطلب (`currentPassword`)، وتمر عبر محدد معدل خاص لمنع التخمين (`reauthLimiter`).

---

## 5. مسار تسجيل الدخول الكامل (Complete Login Flow)

تتبع تفصيلي خطوة بخطوة للعملية من المتصفح إلى محرك MongoDB والعودة:

```
[ Frontend: LoginForm ]
       │  (email, password)
       ▼
[ POST /api/v1/auth/login ]
       │
       ▼
[ loginLimiter ] ──▶ (بحد أقصى 20 محاولة فاشلة لكل 15 دقيقة لكل IP)
       │
       ▼
[ authValidator.login ] ──▶ التحقق من وجود الحقول ونوعها كنصوص صريحة
       │
       ▼
[ authController.login ] ──▶ استخراج سياق الطلب requestContext(req)
       │
       ▼
[ authService.login ]
       │
       ├─▶ البحث عن المستخدم: Staff.findOne({ email }).select('+password')
       │     └─▶ إذا لم يوجد: مقارنة كلمة المرور مع DUMMY_HASH لمنع هجمات التوقيت!
       │           ثم رمي 401: 'Incorrect email or password'
       │
       ├─▶ فحص القفل الزمني: staff.lockedUntil > Date.now()
       │     └─▶ إذا كان مقفلاً: رمي 429 مع حساب الدقائق المتبقية
       │
       ├─▶ فحص مطابقة كلمة المرور: staff.correctPassword(password, staff.password)
       │     └─▶ إذا كانت خاطئة:
       │           ├─ زيادة failedLoginAttempts ذرياً ($inc)
       │           ├─ إذا بلغت 5 محاولات: قفل الحساب لمدة 15 دقيقة (lockedUntil)
       │           └─ رمي 401: 'Incorrect email or password'
       │
       ├─▶ كلمة المرور صحيحة:
       │     └─ تصفير failedLoginAttempts وإزالة lockedUntil
       │
       ├─▶ فرع 1: staff.mfaEnabled === true
       │     └─ إصدار mfaToken (غرض: mfa_login، صلاحية: 5 دقائق)
       │     └─ استجابة 200: { status: 'success', mfaRequired: true, mfaToken, message }
       │
       ├─▶ فرع 2: MFA.requiredRoles.includes(staff.role) && !staff.mfaEnabled
       │     └─ إصدار mfaToken (غرض: mfa_enroll، صلاحية: 10 دقائق)
       │     └─ استجابة 200: { status: 'success', mfaSetupRequired: true, mfaToken, message }
       │
       └─▶ فرع 3: لا يتطلب تحقق ثنائي (حساب admin لم يقم بتفعيله)
             ├─ تحديث lastLoginAt في staffs
             ├─ توليد جلسة جديدة Session.create() مع هاش رمز التحديث
             ├─ تعيين كوكيز التحديث المشفرة HttpOnly
             └─ استجابة 200: { status: 'success', token, data: { staff } }
```

---

## 6. التكامل مع Google Authenticator والتحقق الثنائي (Google Authenticator & TOTP Flow)

### أ. البنية التحتية للخوارزمية (`totp.js`)
**المسار المصدري:** `apps/admin/api/src/security/totp.js`
تم بناء محرك التحقق الثنائي باستخدام حزمة `node:crypto` المدمجة بالكامل دون الاعتماد على أي مكتبات خارجية طرف ثالث:
- **المعيار المتبع:** RFC 6238 (Time-Based One-Time Password Algorithm).
- **الخوارزمية المشفرة:** HMAC-SHA1.
- **طول الرمز:** 6 أرقام عشرية.
- **نافذة الخطوة الزمنية (Time Step):** 30 ثانية.
- **توليد المفتاح السري (`createSecret`):** توليد 20 بايت عشوائية (160 بت) وترميزها بنظام Base32 لإنتاج مفتاح بطول 32 حرفاً (`ABCDEFGHIJKLMNOPQRSTUVWXYZ234567`).
- **تحمل فارق التوقيت (Clock Drift Tolerance):** يقبل المحرك الخطوة الزمنية الحالية بالإضافة إلى خطوة سابقة وخطوة لاحقة (`[now - 1, now, now + 1]`) للتعامل مع أي عدم تزامن طفيف في ساعة هاتف المستخدم.
- **منع هجمات إعادة الإرسال (Replay Prevention):**
  يخزن النظام رقم آخر خطوة تم قبولها في الحقل `lastUsedStep`. إذا تم إدخال نفس الرمز خلال نفس نافذة الـ 30 ثانية مجدداً، يرفضه النظام فوراً مع إرجاع الخطأ:
  `'This code was already used. Wait for the next one.'`
- **رابط الإعداد الموحد (`otpauthUrl`):**
  ```text
  otpauth://totp/Tabibi%20Go%20Admin:<EMAIL>?secret=<BASE32_SECRET>&issuer=Tabibi+Go+Admin&algorithm=SHA1&digits=6&period=30
  ```

---

## 7. الإعداد الأولي الإلزامي للتحقق الثنائي (First-Time MFA Enrollment)

يتم هذا المسار عندما يقوم المالك أو المشرف العام بتسجيل الدخول لأول مرة وتكون نتيجة الدخول `mfaSetupRequired: true`.

```
[ Frontend: MfaEnrollForm ]
       │  يستلم mfaToken في الذاكرة الحية (صلاحية 10 دقائق)
       ▼
[ POST /api/v1/auth/mfa/enroll/start ]
       │  Body: { mfaToken }
       ▼
[ mfaService.enrollStart ]
       ├─ التحقق من صحة mfaToken وأن غرضه هو 'mfa_enroll'
       ├─ توليد مفتاح سري جديد Base32 عبر totp.createSecret()
       ├─ تشفير المفتاح السري بـ AES-256-GCM وتخزينه في pendingSecret في mfacredentials
       ├─ ضبط وقت انتهاء الصلاحية المؤقت pendingExpiresAt (10 دقائق)
       └─ إرجاع { secret, otpauthUrl, expiresAt }
       │
       ▼
[ Frontend العرض ]
       ├─ توليد صورة رمز الاستجابة السريعة QR Code من otpauthUrl
       ├─ عرض المفتاح النصي السري للإدخال اليدوي
       └─ يقوم المستخدم بمسح الرمز عبر Google Authenticator
       │
       ▼
[ POST /api/v1/auth/mfa/enroll/confirm ]
       │  Body: { mfaToken, code }
       ▼
[ mfaService.enrollConfirm ]
       ├─ التحقق من صحة mfaToken وفك تشفير pendingSecret
       ├─ فحص الرمز المدخل عبر totp.verifyCode
       ├─ توليد 10 رموز استرداد طوارئ مخصصة
       ├─ تحديث mfacredentials:
       │     secret = pendingSecret, enabledAt = new Date(),
       │     recoveryCodeHashes = [...تجزئة الرموز عبر SHA256],
       │     حذف pendingSecret و pendingExpiresAt
       ├─ تحديث staffs: mfaEnabled = true
       ├─ بدء أول جلسة عمل رسمية للمستخدم (Session.create)
       └─ إرجاع: { token, data: { staff, recoveryCodes } } + ضبط كوكيز التحديث
       │
       ▼
[ Frontend: لوحة رموز الاسترداد ]
       └─ عرض رموز الاسترداد الـ 10 لمرة واحدة وإجبار المستخدم على تأكيد حفظها
```

---

## 8. تسجيل الدخول الاعتيادي مع التحقق الثنائي (Normal MFA Verification)

عندما يكون التحقق الثنائي مفعلاً مسبقاً (`staff.mfaEnabled === true`):
1. عند نجاح خطوة كلمة المرور، تُرجع الواجهة الخلفية استجابة:
   ```json
   {
     "status": "success",
     "mfaRequired": true,
     "mfaToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
     "message": "Enter the 6-digit code from your authenticator app within 5 minutes"
   }
   ```
2. تقوم الواجهة الأمامية بالانتقال إلى `MfaVerifyForm` محتفظة بالرمز `mfaToken` في الذاكرة الحية.
3. يقوم المستخدم بفتح تطبيق Google Authenticator وقراءة الرمز المكون من 6 أرقام.
4. إرسال الطلب:
   `POST /api/v1/auth/mfa/verify`  
   **جسم الطلب:** `{ "mfaToken": "...", "code": "123456" }`
5. تتحقق الواجهة الخلفية من:
   - فك تشفير وتدقيق `mfaToken` (صلاحية 5 دقائق، هدف `mfa_login`).
   - جلب وثيقة الاعتماد `mfacredentials` وفك تشفير المفتاح السري باستخدام مفتاح التشفير الخاص بالنظام ومعرف الموظف كـ AAD.
   - التحقق من عدم قفل الحساب بسبب محاولات سابقة خاطئة (`lockedUntil`).
   - تدقيق الرمز عبر `totp.verifyCode` ومطابقته لمنع التكرار (`lastUsedStep`).
6. عند النجاح:
   - يتم تحديث `lastUsedStep` وتصفير محاولات الفشل.
   - استدعاء `sessionService.finishLogin` لتسجيل `lastLoginAt`.
   - إنشاء جلسة جديدة في جدول `sessions`.
   - إصدار `Access Token` في جسم الاستجابة وتثبيت `Refresh Token` في ملف تعريف الارتباط الآمن.
   - توجيه المستخدم مباشرة إلى لوحة التحكم الرئيسية (`Dashboard`).

---

## 9. رموز الاسترداد للطوارئ (Recovery Codes Architecture)

تُستخدم رموز الاسترداد حصرياً في حال فقدان هاتف المستخدم أو تعذر الوصول إلى تطبيق Authenticator.

### المواصفات الفنية للرموز:
- **العدد:** 10 رموز يتم توليدها عند تفعيل التحقق الثنائي أو عند إعادة توليدها.
- **التكوين والإنتروبيا:** كل رمز يتكون من 16 حرفاً يتم اختيارها عشوائياً من أبجدية نقية خالية من الحروف والأرقام الملتبسة بصرياً (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789` - تم استبعاد 0, O, 1, I).
- **التنسيق:** تُعرض الرموز مقسمة إلى أربع مجموعات رباعية لسهولة القراءة: `XXXX-XXXX-XXXX-XXXX` (توفر 80 بت من العشوائية المشفرة).
- **التخزين في قاعدة البيانات (`mfaCredentialModel.js`):**
  لا تُخزن الرموز نصياً أبداً. يتم تطبيع الرمز (إزالة المسافات والشرطات وتحويله إلى أحرف كبيرة) ثم توليد بصمة تجزئة له باستخدام `SHA-256`:
  ```javascript
  exports.hashRecoveryCode = (code) =>
    crypto.createHash('sha256').update(String(code).toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');
  ```
- **سلوك الاستخدام الفردي (Single-Use Invalidation):**
  الرمز صالح للاستخدام **لمرة واحدة فقط**. عند إدخال رمز استرداد في مسار التحقق (`POST /auth/mfa/verify`)، يتم حذفه ذرياً وفورياً من مصفوفة الرموز المخزنة في قاعدة البيانات داخل نفس استعلام التحقق:
  ```javascript
  const after = await MfaCredential.findOneAndUpdate(
    { _id: credential._id, recoveryCodeHashes: hash },
    { $pull: { recoveryCodeHashes: hash }, $set: { failedAttempts: 0 }, $unset: { lockedUntil: 1 } },
    { returnDocument: 'after' }
  );
  ```
- **نفاد الرموز:** عندما يستهلك المستخدم جميع الرموز الـ 10، تصبح المصفوفة فارغة. لن يتمكن المستخدم من الدخول عبر الاسترداد ويجب عليه استخدام Google Authenticator، أو طلب إعادة تعيين MFA من مسؤول أعلى منه رتبة (أو عبر السكربت الإداري للمالك).

---

## 10. إدارة كلمات المرور (Password Management & Reset)

### 1. معايير كلمة المرور والتشفير
- **الحد الأدنى للطول:** 10 أحرف.
- **الحد الأقصى للحجم:** 72 بايت صريحة (بسبب الحد الأقصى المتأصل في خوارزمية bcrypt، حيث تتجاهل أي محتوى بعد 72 بايت، لذلك يرفض النظام برمجياً أي كلمة مرور تتجاوز 72 بايت لمنع الثغرات).
- **الخوارزمية:** `bcryptjs` بمعدل تكلفة تفريغ بطيء (Cost Factor / Salt Rounds) يبلغ **12**.
- **المقارنة الآمنة:** تتم المقارنة دائماً عبر دوال ثابتة التوقيت لمنع هجمات توقيت المعالجة (`Timing Attacks`).

### 2. تغيير كلمة المرور للموظف المسجل (`PATCH /api/v1/auth/change-password`)
**المسار المصدري:** `apps/admin/api/src/services/authService.js` (سطر 94)
**الشروط والخطوات:**
1. إرسال كلمة المرور الحالية `currentPassword`، وكلمة المرور الجديدة `newPassword` وتأكيدها `newPasswordConfirm`.
2. التحقق من كلمة المرور الحالية عبر وسيط `reauthenticate`.
3. التحقق من أن كلمة المرور الجديدة تختلف تماماً عن كلمة المرور الحالية.
4. حفظ كلمة المرور المشفرة وتحديث طابع `passwordChangedAt`.
5. **إلغاء كافة الجلسات الأخرى للمستخدم:**
   ```javascript
   await Session.revokeAll(staff._id);
   ```
6. بدء جلسة عمل جديدة حصرية للجهاز الحالي الذي أجرى عملية التغيير وتزويده برموز جديدة.

---

## 11. رموز الوصول والتوثيق عبر JWT (JWT & Access Tokens)

### 1. الخصائص الفنية لرمز الوصول
- **المكتبة المستخدمة:** `jsonwebtoken`.
- **الخوارزمية:** مقيدة ومثبتة صراحة على `HS256` لمنع هجمات انتحال الخوارزمية (`Algorithm Confusion / alg: none`).
- **المفتاح السري:** `process.env.JWT_SECRET` (مشترط ألا يقل عن 32 حرفاً برمجياً).
- **مدة الصلاحية:** **5 دقائق فقط** لكافة الأدوار (`accessTokenMinutes: 5` في `SESSION_POLICY`).

### 2. حمولة الرمز المشفرة (Payload Claims)
يتبع النظام مبدأ التقليلية في بيانات الرمز (Minimalist Stateless Pointer):
```json
{
  "sub": "6561f2b1849a2b0012345678",
  "sid": "6561f3a9849a2b0012349999",
  "gen": 1,
  "jti": "d3b07384-d113-4944-9346-608a113d0a2d",
  "iat": 1700940000,
  "exp": 1700940300
}
```
**تحليل محتويات الحمولة:**
- `sub` (Subject): المعرف الفريد للموظف (`staff._id`).
- `sid` (Session ID): المعرف الفريد لوثيقة الجلسة في MongoDB (`session._id`).
- `gen` (Generation): رقم جيل جلسة التحديث المرتبط بهذا الرمز لمنع سباقات التزامن.
- `jti` (JWT ID): معرّف عشوائي فريد لكل رمز مولد.
- **ملاحظة أمنية حرجة:** الرمز **لا يحتوي** على مصفوفة الصلاحيات (`permissions`) أو الرتبة (`role`). يتم جلب هذه البيانات طازجة ومباشرة من قاعدة البيانات في كل طلب لضمان سريان أي تعديل إداري في التو واللحظة دون انتظار انتهاء الرمز!

---

## 12. رموز التحديث وملفات تعريف الارتباط (Refresh Tokens & Cookie Security)

### 1. توليد وتخزين رمز التحديث
- يتم توليد رمز عشوائي خوارزمي مشفر بطول 32 بايت (256 بت) مرمزة كـ base64url (تنتج نصاً عشوائياً بطول 43 حرفاً).
- **التخزين في المتصفح:** يتم حفظه حصرياً في ملف تعريف ارتباط (Cookie) بالخصائص التالية:
  - `httpOnly: true`: يمنع قراءته أو الوصول إليه نهائياً من أي كود JavaScript (حماية كاملة ضد هجمات XSS).
  - `sameSite: 'strict'`: يمنع المتصفح من إرسال الكوكيز في أي طلبات قادمة من مواقع أخرى (حماية ضد CSRF).
  - في بيئة الإنتاج: يحمل بادئة الحماية الصارمة `__Host-refreshToken` مع اشتراط `secure: true` ومسار `path: '/'`.
  - في بيئة التطوير: يحمل اسم `refreshToken` ومسار محدد `/api/v1/auth`.
- **التخزين في السيرفر:** يُخزن في جدول `sessions` مشفراً ببصمة `SHA-256` فقط في الحقل `tokenHash`. السيرفر لا يعرف الرمز الصريح الأصلي.

---

## 13. تدوير الرموز واكتشاف السرقة (Token Rotation & Reuse Detection)

تطبيق دقيق وصارم للمعيار `ADR-028`:

```
الطلب: POST /api/v1/auth/refresh (يحمل كوكيز الرمز القديم RT-1)
       │
       ▼
حساب بصمة الرمز: hash(RT-1)
       │
       ▼
البحث في جدول sessions:
Session.findOne({ $or: [{ tokenHash: hash }, { previousTokenHash: hash }] })
       │
       ├─▶ الحالة أ0: الرمز يطابق previousTokenHash، والحقل retryUntil ما زال قائماً ولم ينتهِ وقته
       │     └─ التفسير: الرد الذي حمل RT-2 لم يصل (أُعيد تحميل الصفحة أثناء الطلب، أو انقطع الاتصال)،
       │        ولم يُستخدم RT-2 قط. هذا المتصفح نفسه يعيد الطلب، وليس نسخة مسروقة.
       │     └─ الإجراء: رمز جديد RT-3 (tokenHash = hash(RT-3)، generation += 1)، ويبقى previousTokenHash و
       │        retryUntil كما هما، فلا تمتد المهلة مهما تكرر الطلب (REFRESH_RETRY_SECONDS = 60 ثانية).
       │     └─ يُحذف retryUntil عند أول استخدام لرمز الوصول الجديد في أي طلب (authenticate)، ومن بعدها يصبح RT-1 ميتاً.
       │
       ├─▶ الحالة أ: الرمز يطابق previousTokenHash (بعد استخدام الرموز الجديدة، أو بعد انتهاء المهلة)
       │     └─ الإنذار الأمني: تم رصد إعادة استخدام رمز مستهلك!
       │     └─ التفسير: الرمز تعرض للسرقة وتم استخدامه من طرفين مختلفين.
       │     └─ الإجراء الأمني الفوري:
       │           ├─ إلغاء وثيقة الجلسة فوراً (revokedAt = new Date())
       │           ├─ تسجيل حدث refresh.reuse_detected في سجل التدقيق
       │           ├─ حذف ملف تعريف الارتباط من المتصفح
       │           └─ رفض الطلب بـ 401: "This login was used from another place..."
       │
       └─▶ الحالة ب: الرمز يطابق tokenHash الحالي
             ├─ توليد رمز تحديث جديد كلياً RT-2
             ├─ تنفيذ تحديث ذري وحيد (Atomic Find & Update):
             │     session.previousTokenHash = hash(RT-1)
             │     session.tokenHash = hash(RT-2)
             │     session.generation += 1
             │     session.retryUntil = الآن + 60 ثانية
             ├─ إذا فشل التحديث المشروط (طلبان بالرمز نفسه في اللحظة نفسها): تُقرأ الجلسة من جديد وتُطبق الحالة أ0،
             │  فينجح الطلبان بدلاً من إلغاء الجلسة بالكامل
             ├─ إنشاء رمز وصول جديد JWT يحمل gen المحدث
             └─ إرسال الكوكيز الجديدة RT-2 وتحديث رمز الوصول في الذاكرة
```

---

### أكواد الرفض (`code` في رد الخطأ)
كل رفض من `/auth/refresh` يعيد `code` ثابتاً، وتشرح الواجهة السبب للمستخدم في صفحة الدخول:
`NO_REFRESH_TOKEN`، `SESSION_ENDED`، `SESSION_IDLE`، `SESSION_MAX_LENGTH`، `SESSION_PASSWORD_CHANGED`،
`SESSION_MFA_REQUIRED`، `SESSION_REUSED` (السرقة)، `STAFF_INACTIVE`، و `ORIGIN_NOT_ALLOWED` (403 من `checkOrigin`).
يتجاهل `checkOrigin` و `CORS_ORIGINS` الشرطة المائلة في النهاية وحالة الأحرف، فتعمل القيمة `http://localhost:5173/` في `.env`.

---

## 14. إدارة الجلسات وسجل الأجهزة (Session Management & Multi-Device Policy)

### 1. سياسة الجلسات حسب الدور (`SESSION_POLICY`)
**المسار المصدري:** `apps/admin/api/src/constants/security.js`

| الدور (Role) | مدة رمز الوصول (Access Token) | مهلة الخمول (Idle Timeout) | الحد الأقصى للجلسة (Max Lifetime) |
|---|---|---|---|
| **المالك (`owner`)** | 5 دقائق | 15 دقيقة | 8 ساعات |
| **المشرف العام (`super-admin`)** | 5 دقائق | 15 دقيقة | 12 ساعة |
| **المشرف (`admin`)** | 5 دقائق | 30 دقيقة | 12 ساعة |

### 2. منطق التحقق من صلاحية الجلسة (`checkSession`)
في كل طلب محمي يتم فحص القيود التالية بالترتيب:
1. هل الجلسة ملغاة؟ (`session.revokedAt != null`) -> انتهاء الجلسة.
2. هل المستخدم ترقى لدور يتطلب MFA بينما حسابه لا يفعله؟ -> إجبار على الإعداد فوراً.
3. هل تجاوزت الجلسة الحد الأقصى لعمرها المسموح به للدور الحالي؟ -> إنهاء بـ Max Lifetime.
4. هل تم تغيير كلمة المرور بعد تاريخ بدء الجلسة؟ -> إنهاء فوري.
5. هل مرت فترة الخمول المحددة دون أي نشاط طبيعي؟ -> إنهاء الجلسة بسبب عدم النشاط.
*(ملاحظة: طلب التحديث `/refresh` بمفرده لا يعتبر نشاطاً حياً ولا يحرك طابع `lastUsedAt`؛ النشاط الحقيقي هو الطلبات المحمية على واجهات البيانات).*
*(استثناء: ترسل لوحة الإدارة مع كل refresh الترويسة `X-Admin-Idle-Seconds`، وهي عدد الثواني منذ آخر استخدام فعلي للصفحة (نقرة، كتابة، تمرير)، فيحرك السيرفر `lastUsedAt` إلى تلك اللحظة. يحدث ذلك للجلسة الحية فقط (الفحص يسبقه)، ولا يعيد `lastUsedAt` إلى الوراء أبداً. التبويب المفتوح الذي لا يستخدمه أحد لا يرسل نشاطاً جديداً، فتظل مهلة الخمول تُنهي الجلسة غير المستخدمة).*

---

## 15. برمجيات المصادقة والتحقق الوسيطة (Authentication Middlewares)

### 1. سلسلة التنفيذ القياسية للطلبات (Middleware Pipeline Execution Order)

```
1. Express Global Middlewares:
   - helmet()
   - cors({ origin: allowedOrigins(), credentials: true })
   - globalLimiter (300 req / 10 min)
   - express.json({ limit: '10kb' })

2. Router Level Middlewares:
   - router.param('id', checkIdParam): فحص سلامة معرّفات MongoDB بنيةً قبل أي استعلام.

3. Authentication & Authorization Chain (للواجهات المحمية):
   [1] protect: فحص الترويسة واستخراج Bearer JWT واستدعاء sessionService.authenticate.
   [2] restrictTo('owner', ...): التحقق من رتبة المستخدم.
   [3] requirePermission('services'): التحقق من امتلاك الصلاحية (المالك يتجاوز الفحص دائماً).
   [4] reauthLimiter: تحديد معدل محاولات كلمات المرور الخاطئة للعمليات الحساسة (10 / 15 دقيقة).
   [5] reauthenticate: فحص كلمة المرور الحالية المدخلة في جسم الطلب.
   [6] Route Validator: تدقيق وتطهير حقول جسم الطلب عبر دالة pick().
   [7] Controller Handler: استلام الطلب وتمرير سياق الطلب requestContext(req) إلى طبقة الخدمة.
```

---

## 16. التفويض والتحكم بالوصول المبني على الأدوار (Authorization & RBAC)

### الفرق الجوهري بين RBAC و Permission-Based في طبيبي جو:
- **التحكم المبني على الدور (RBAC):** يعتمد على التسلسل الهرمي الصارم للموظفين (`role`: owner, super-admin, admin). يتحكم في:
  - إدارة الموظفين الآخرين (`/staff`).
  - الوصول إلى سجلات التدقيق السرية (`/audit-logs` للمالك فقط).
  - تعديل نسب العمولة والمهن والكتالوج وحركات التسوية المالية.
- **التحكم المبني على الصلاحيات (Permission-Based Authorization):** يعتمد على توزيع مجالات العمل الـ 7 (`PERMISSIONS`). المشرف قد يكون لديه صلاحية `bookings` فقط، وبالتالي لا يستطيع عرض واجهات `providers` حتى لو كان موظفاً معتمداً.
- **استثناء المالك المطلق:** تم برمجة دالة `hasPermission` في نموذج الموظف لتعيد `true` دائماً للمالك أياً كان القطاع المطلوب:
  ```javascript
  staffSchema.methods.hasPermission = function (area) {
    return this.role === 'owner' || this.permissions.includes(area);
  };
  ```

---

## 17. مصفوفة الصلاحيات والعمليات الشاملة (Access & Authorization Matrix)

| العملية التشغيلية (Operation) | المالك (Owner) | المشرف العام (Super-Admin) | المشرف (Admin) | شروط إضافية وملاحظات الكود |
|---|---|---|---|---|
| تسجيل الدخول (`POST /auth/login`) | متاح | متاح | متاح | يتطلب MFA إجبارياً للمالك والمشرف العام |
| إعداد التحقق الثنائي الأولي (`enroll`) | إلزامي | إلزامي | اختياري | يتم قبل فتح أول جلسة للمالك والمشرف العام |
| تعطيل التحقق الثنائي لحسابه الشخصي | ممنوع (403) | ممنوع (403) | متاح | الحسابات الإلزامية محظورة برمجياً من التعطيل |
| تغيير كلمة المرور الشخصية | متاح | متاح | متاح | يتطلب كلمة المرور الحالية ويُلغي الجلسات الأخرى |
| عرض قائمة الموظفين (`GET /staff`) | متاح (الكل) | متاح (Admins فقط) | ممنوع (403) | المشرف العام يرى فقط من هم أدنى منه رتبة |
| إنشاء موظف جديد (`POST /staff`) | متاح | متاح (Admins فقط) | ممنوع (403) | المشرف العام يمنح فقط الصلاحيات التي يمتلكها |
| تعديل رتبة موظف (`PATCH /staff/:id/role`) | متاح | ممنوع (403) | ممنوع (403) | المشرف العام لا يمكنه ترقية أحد لمستواه |
| تعطيل/تنشيط موظف | متاح | متاح (Admins فقط) | ممنوع (403) | لا أحد يستطيع تعطيل أو تعديل المالك |
| إعادة تعيين MFA لموظف فقد هاتفه | متاح | متاح (Admins فقط) | ممنوع (403) | إعادة تعيين المالك تتم فقط عبر سكربت الخادم |
| عرض سجل التدقيق (`GET /audit-logs`) | متاح حصرياً | ممنوع (403) | ممنوع (403) | `restrictTo('owner')` صريحة في الراوتر |
| مراجعة طلبات مقدمي الخدمة | متاح دائماً | بشرط صلاحية `providers` | بشرط صلاحية `providers` | `requirePermission('providers')` |
| التحقق من هوية المرضى | متاح دائماً | بشرط صلاحية `patients` | بشرط صلاحية `patients` | `requirePermission('patients')` |
| تعديل كتالوج الخدمات | متاح | متاح (بشرط `services`) | ممنوع (403) | القراءة تتطلب صلاحية، والكتابة تتطلب رتبة عليا |
| إلغاء اعتماد خدمة لمقدم (`revoke`) | متاح | متاح (بشرط `services`) | ممنوع (403) | يتطلب إعادة إدخال كلمة المرور الحالية |
| شحن المحافظ والتسويات المالية | متاح | متاح (بشرط `balance`) | ممنوع (403) | يتطلب كلمة المرور الحالية ويُسجل في دفتر الأستاذ |
| تعديل نسبة عمولة المنصة | متاح | متاح (بشرط `commission`)| ممنوع (403) | يتطلب كلمة المرور الحالية |
| استعراض الحجوزات والتقارير | متاح دائماً | بشرط `bookings`/`reports`| بشرط `bookings`/`reports`| قراءة فقط لكافة الرتب |

---

## 18. هندسة المصادقة في الواجهة الأمامية React (Frontend Auth Architecture)

### 1. إدارة الحالة وتأمين الرموز في الذاكرة الحية
- تم نقل تخزين الرمز المميز `Access Token` ليكون محصوراً بالكامل داخل متغير حالة في الذاكرة الحية (`In-Memory State`) عبر `lib/api.ts` و `AuthContext.tsx`.
- تم استئصال أي كتابة لرموز الوصول أو رموز التحديث في `localStorage` منعاً لثغرات استخراج الرموز عبر هجمات XSS.
- يتم ربط استعادة الجلسة عند إعادة تحميل الصفحة (`Page Reload`) بطلب تلقائي غير متزامن إلى نقطة النهاية `POST /api/v1/auth/refresh`. إذا كان ملف تعريف الارتباط صالحاً، تعود الجلسة للعمل بسلاسة.
- **الرفض الصريح وحده يُخرج المستخدم:** رد 401/403 من `/auth/refresh` يعيده إلى صفحة الدخول، وتعرض الصفحة السبب حسب `code` (الخمول، أقصى مدة، الاستخدام من مكان آخر، تغيير كلمة المرور، عدم احتفاظ المتصفح بملف الارتباط...). إذا لم يستجب السيرفر (إعادة تشغيل، انقطاع الشبكة، 5xx، 429): عند فتح الصفحة تُعاد المحاولة عدة مرات (نحو 10 ثوانٍ)، ثم تظهر شاشة "تعذّر الوصول إلى الخادم" التي تعيد المحاولة تلقائياً، لا صفحة الدخول. وأثناء العمل يُعاد الـ refresh الذي لم يُستجب له بعد 15 ثانية وتبقى الجلسة كما هي.
- **الـ refresh المجدول:** كل 4 دقائق يجدد الرمز فعلياً إذا بقي له أقل من 90 ثانية (سابقاً كان يعيد استخدام الرمز المشترك نفسه حتى ينتهي)، ويرسل معه ترويسة النشاط.
- علامة `tabibi_admin_signed_in` في `sessionStorage` (علامة فقط، وليست رمزاً) تميز بين الزيارة الأولى وبين "كنت مسجلاً وضاع ملف الارتباط".

### 2. مسارات وتكامل واجهات المصادقة
- **`LoginForm.tsx`:** واجهة احترافية متكاملة مقسمة إلى لوحة علامة تجارية ولوحة إدخال، تدعم التحقق المسبق بـ Zod، وتتعامل مع استجابات الواجهة الخلفية سواء بالدخول المباشر، أو التحويل لشاشة التحقق، أو التحويل للإعداد الأولي.
- **`MfaVerifyForm.tsx`:** واجهة إدخال رمز التحقق الثنائي عبر خلايا OTP تفاعلية تدعم التنقل التلقائي، واللصق الكامل للرمز، والتبديل إلى رموز الاسترداد للطوارئ، والعد التنازلي التجميلي لانتهاء الجلسة.
- **`MfaEnrollForm.tsx`:** واجهة متخصصة تعرض رمز الاستجابة السريعة المولّد حياً، مع خيار نسخ المفتاح يدوياً، وتأكيد أول رمز، وعرض رموز الاسترداد في شبكة تفاعلية مع زر النسخ السريع قبل الدخول للوحة التحكم.

---

## 19. هندسة المصادقة في الواجهة الخلفية Express (Backend Auth Architecture)

تتوزع مسؤوليات المصادقة في الواجهة الخلفية بدقة جراحية عبر طبقات هندسية معزولة:
- **`src/security/tokens.js`:** توقيع والتحقق من JWT عبر HS256، توليد وتجزئة رموز التحديث، وضبط وقراءة وحذف ملفات تعريف الارتباط الآمنة.
- **`src/security/totp.js`:** محرك الحسابات الرياضية لرموز Google Authenticator بدون أي مكتبات إضافية.
- **`src/security/mfaCrypto.js`:** تشفير أسرار MFA بخوارزمية AES-256-GCM، وتوليد وتجزئة رموز الاسترداد.
- **`src/services/authService.js`:** التحقق من كلمات المرور، وإدارة أقفال محاولات الدخول، وإعادة المصادقة للعمليات الحساسة.
- **`src/services/sessionService.js`:** إدارة دورة حياة الجلسات، التحقق من الخمول وعمر الجلسة، وتدوير رموز التحديث وكشف السرقة.
- **`src/services/mfaService.js`:** تنسيق خطوات التحقق والتفعيل والتعطيل وإعادة التعيين.
- **`src/controllers/helpers/sessionResponse.js`:** بناء مظروف الاستجابة الموحد وحقن ملف تعريف الارتباط في ترويسة المتصفح.

---

## 20. الدليل المرجعي الكامل لنقاط النهاية (API Endpoint Reference)

| المسار (Endpoint) | الطريقة (Method) | سلسلة البرمجيات الوسيطة (Middleware Chain) | جسم الطلب (Request Body) | الاستجابة المتوقعة (Expected Response) | رموز الحالة (Status Codes) |
|---|---|---|---|---|---|
| `/auth/login` | POST | `loginLimiter`, `authValidator.login` | `{ email, password }` | `{ token, data: { staff } }` أو `{ mfaRequired, mfaToken }` أو `{ mfaSetupRequired, mfaToken }` | 200, 400, 401, 429 |
| `/auth/mfa/verify` | POST | `mfaLimiter` | `{ mfaToken, code }` أو `{ mfaToken, recoveryCode }` | `{ token, data: { staff } }` + تعيين الكوكيز | 200, 400, 401, 429 |
| `/auth/mfa/enroll/start` | POST | `mfaLimiter` | `{ mfaToken }` | `{ data: { secret, otpauthUrl, expiresAt } }` | 200, 400, 401, 429 |
| `/auth/mfa/enroll/confirm`| POST | `mfaLimiter` | `{ mfaToken, code }` | `{ token, data: { staff, recoveryCodes } }` | 200, 400, 401, 409, 429 |
| `/auth/refresh` | POST | `checkOrigin` | فارغ (يعتمد على الكوكيز) | `{ token, data: { staff } }` + تدوير الكوكيز | 200, 401, 403 |
| `/auth/me` | GET | `protect` | فارغ | `{ data: { staff } }` | 200, 401 |
| `/auth/change-password` | PATCH | `protect`, `reauthLimiter`, `reauthenticate`, `validator` | `{ currentPassword, newPassword, newPasswordConfirm }` | `{ token, data: { staff } }` + جلسة جديدة | 200, 400, 401, 403, 429 |
| `/auth/logout` | POST | `protect` | فارغ | `{ message: "Logged out" }` + مسح الكوكيز | 200, 401 |
| `/auth/logout-all` | POST | `protect` | فارغ | `{ message: "Logged out from every device" }` | 200, 401 |
| `/auth/sessions` | GET | `protect` | فارغ | `{ results, data: { sessions } }` | 200, 401 |
| `/auth/sessions/:id` | DELETE | `protect` | فارغ | `{ message: "Session ended" }` | 200, 401, 404 |
| `/auth/mfa/setup` | POST | `protect`, `reauthLimiter`, `reauthenticate` | `{ currentPassword }` | `{ data: { secret, otpauthUrl } }` | 200, 400, 401, 403, 429 |
| `/auth/mfa/enable` | POST | `protect`, `mfaLimiter` | `{ code }` | `{ data: { recoveryCodes } }` + جلسة جديدة | 200, 400, 401, 403, 429 |
| `/auth/mfa/disable` | POST | `protect`, `reauthLimiter`, `reauthenticate` | `{ currentPassword, code \| recoveryCode }` | `{ message: "...", data: { staff } }` | 200, 400, 401, 403, 429 |
| `/auth/mfa/recovery-codes`| POST| `protect`, `reauthLimiter`, `reauthenticate` | `{ currentPassword, code }` | `{ data: { recoveryCodes } }` | 200, 400, 401, 403, 429 |
| `/staff` | GET | `protect`, `restrictTo('owner', 'super-admin')`, `validator` | Query: `?status=&page=&limit=` | `{ results, page, data: { staff } }` | 200, 401, 403 |
| `/staff` | POST | `protect`, `restrictTo('owner', 'super-admin')`, `sensitive`, `validator` | `{ name, email, password, passwordConfirm, role, permissions, currentPassword }` | `{ data: { staff } }` | 201, 400, 401, 403, 429 |
| `/staff/:id/permissions` | PATCH | `protect`, `restrictTo('owner', 'super-admin')`, `sensitive`, `validator` | `{ permissions, currentPassword }` | `{ data: { staff } }` | 200, 400, 401, 403, 429 |
| `/staff/:id/role` | PATCH | `protect`, `restrictTo('owner', 'super-admin')`, `sensitive`, `validator` | `{ role, currentPassword }` | `{ data: { staff } }` | 200, 400, 401, 403, 429 |
| `/staff/:id/deactivate` | PATCH | `protect`, `restrictTo('owner', 'super-admin')`, `sensitive` | `{ currentPassword }` | `{ data: { staff } }` | 200, 401, 403, 404, 429 |
| `/staff/:id/reactivate` | PATCH | `protect`, `restrictTo('owner', 'super-admin')`, `sensitive` | `{ currentPassword }` | `{ data: { staff } }` | 200, 400, 401, 403, 404, 429 |
| `/staff/:id/mfa/reset` | PATCH | `protect`, `restrictTo('owner', 'super-admin')`, `sensitive` | `{ currentPassword }` | `{ data: { staff } }` | 200, 400, 401, 403, 404, 429 |

---

## 21. الهندسة الأمنية وضوابط الحماية وسجل التدقيق (Security Architecture & Audit Logging)

### 1. سجل التدقيق غير القابل للتعديل (Append-Only Audit Logging)
**المسار المصدري:** `apps/admin/api/src/models/auditLogModel.js`
- **الحماية البرمجية الصارمة:** تم حظر جميع دوال التعديل والحذف في Mongoose على وثائق سجل التدقيق بشكل قطعي:
  ```javascript
  const blocked = () => { throw new Error('Audit logs are append-only'); };
  ['updateOne', 'updateMany', 'replaceOne', 'findOneAndUpdate', 'findOneAndReplace', 'findOneAndDelete', 'deleteOne', 'deleteMany'].forEach(...);
  ```
- **تطهير البيانات الحساسة:** يحتوي نموذج السجل على مصفوفة بيضاء (`Meta Whitelist`) محددة سلفاً. يستحيل برمجياً تسجيل كلمات مرور أو أسرار أو أرقام هواتف كاملة في سجل التدقيق.

### 2. محددات المعدل والحماية من هجمات القوة الغاشمة (Rate Limiting)
- **`globalLimiter`:** 300 طلب لكل 10 دقائق لكل عنوان IP.
- **`loginLimiter`:** 20 محاولة دخول فاشلة لكل 15 دقيقة لكل عنوان IP.
- **`mfaLimiter`:** 30 محاولة رمز تحقق فاشلة لكل 15 دقيقة لكل عنوان IP.
- **`reauthLimiter`:** 10 محاولات إدخال كلمة مرور حالية خاطئة لكل 15 دقيقة **لكل حساب موظف** (Keyed by `req.staff.id`).

### 3. الحماية ضد ثغرات التزامن وحقن NoSQL
- **`sanitizeFilter`:** مفعّل عاماً على Mongoose في `config/database.js` لمنع تمرير عوامل تشغيل الاستعلامات المشبوهة (`$gt`, `$where`).
- **المعاملات المالية والقرارات الإدارية:** تُنفذ جميعها داخل معاملات MongoDB الموزعة (`inTransaction`).

---

## 22. تسجيل الخروج وإلغاء الجلسات (Logout & Session Revocation)

### 1. تسجيل الخروج من الجهاز الحالي (`POST /auth/logout`)
- يقوم بتحديث حقل `revokedAt = new Date()` لوثيقة الجلسة المحددة للجهاز الحالي.
- استدعاء `tokens.clearRefreshCookie(res)` لحذف ملف تعريف الارتباط من المتصفح.
- تسجيل العملية في سجل التدقيق كـ `logout`.

### 2. تسجيل الخروج من كافة الأجهزة (`POST /auth/logout-all`)
- استدعاء `Session.revokeAll(ctx.staff._id)` الذي يحدث `revokedAt = new Date()` لكافة الجلسات التابعة لهذا الحساب دفعة واحدة.
- حذف الكوكيز للجهاز الحالي.
- أي محاولة استخدام لأي رمز وصول صادر سابقاً على أي جهاز ستصطدم بفحص `checkSession` وتُرفض فوراً بـ 401.

---

## 23. معالجة الأخطاء وحالات الاستثناء (Error Handling & Exceptions)

تتم معالجة كافة الأخطاء مركزياً في `middlewares/errorHandler.js`:
- الأخطاء التشغيلية المعروفة (`AppError`) تُرسل للمتصفح مع رمز الحالة المناسب ورسالة واضحة.
- خطأ انتهاء صلاحية JWT يعيد صراحة:
  `'Your access token has expired. Refresh it to get a new one.'` (رمز 401).
- أخطاء الخوادم غير المتوقعة (500) في بيئة الإنتاج تُخفي تفاصيل الخطأ وترجع نصاً ثابتاً:
  `'Something went wrong!'` لحماية البنية التحتية من تسريب أي تفاصيل داخلية.

---

## 24. التحقيق في المشاكل والاستفسارات المرصودة سابقاً (Investigation of Observed Issues)

### 1. مشكلة: `api/v1/auth/refresh: 401 Unauthorized`
- **التشخيص الدقيق:** تحدث هذه الرسالة في حالتين:
  - **الحالة الطبيعية (Expected):** عند فتح المتصفح للمرة الأولى من قِبل زائر غير مسجل الدخول، يحاول تطبيق React فحص استمرارية الجلسة عبر استدعاء `/refresh`. لعدم وجود ملف تعريف الارتباط `refreshToken`، يرجع السيرفر 401 (`No refresh token was sent`). هذا سلوك سليم ومبرمج لإبلاغ الواجهة بضرورة إظهار صفحة تسجيل الدخول.
  - **حالة الخلل (Defect):** كانت تحدث لمستخدمين مسجلين سابقاً بسبب قيام الواجهة باستدعاء الرابط المباشر `http://localhost:3000` بدون مسار الوكيل (Proxy)، مما جعل المتصفح يحظر إرسال الكوكيز المشفرة الصارمة (`SameSite=Strict`). تم حلها بضبط وكيل Vite الداخلي ليتم إرسال الطلبات كـ `/api/v1/auth/refresh` ضمن نفس النطاق.

### 1ب. مشكلة: إعادة تحميل صفحة الإدارة تُخرج المستخدم وتطلب رمز التحقق الثنائي من جديد
- **التشخيص:** ثلاثة أسباب: (1) إعادة التحميل أثناء طلب `/auth/refresh` (السيرفر بطيء مع Atlas، أو إعادة تحميل مرتين متتاليتين) تُضيّع رد التدوير، فيرسل المتصفح الرمز القديم ويعتبره السيرفر مسروقاً ويُنهي الجلسة كلها (`refresh.reuse_detected`). (2) إعادة تشغيل Admin API (nodemon) لحظة التحميل: كانت الواجهة تعتبر أي فشل خروجاً. (3) مهلة الخمول (15 دقيقة للمالك) كانت تحسب الطلبات فقط لا استخدام الصفحة، ودون أي رسالة.
- **الحل:** مهلة إعادة المحاولة (الحالة أ0 في القسم 13)، ولا تُخرج الواجهة المستخدم إلا عند رفض صريح مع عرض السبب، وترويسة النشاط مع الـ refresh.

### 2. رسالة: `Two-factor authentication is required for your role. Set it up within 10 minutes.`
- **التشخيص:** ليست خطأً برمجياً؛ بل هي الاستجابة النظامية القياسية عند تسجيل دخول حساب مالك أو مشرف عام لم يقم بإعداد Google Authenticator بعد (`mfaSetupRequired: true`). تتطلب من الواجهة الانتقال لشاشة عرض QR Code وتأكيد الرمز خلال مهلة الـ 10 دقائق المحددة بالرمز `mfaToken`.

### 3. رسالة: `Enter the 6-digit code from your authenticator app within 5 minutes.`
- **التشخيص:** الاستجابة النظامية القياسية لحساب موظف مفعّل عليه التحقق الثنائي بنجاح (`mfaRequired: true`). تنقل الواجهة لشاشة إدخال رمز الأرقام الستة من تطبيق Authenticator قبل انتهاء صلاحية الرمز المؤقت (5 دقائق).

### 4. مشكلة: `Store does not have a valid reducer.`
- **التشخيص:** مشكلة بنيوية منفصلة في الواجهة الأمامية ناتجة عن تهيئة متجر Redux Toolkit بـ `reducer: {}` فارغ. تتطلب مكتبة Redux وجود مخفض معتمد واحد على الأقل (`reducer function`) في شجرة المتجر لتبدأ عملها بنجاح دون إلقاء استثناء أثناء التهيئة.

---

## 25. الميزات المؤجلة والفجوات التقنية (Missing Features & Backlog Gaps)

استناداً إلى ملفات المشروع الرسمية (`BACKLOG.md` و `SECURITY-REVIEW-ADMIN.md`):
1. **استعادة كلمة المرور عبر البريد (Self-Service Forgot Password):** غير مطبقة عن قصد ومؤجلة لعدم وجود خادم بريد إلكتروني (SMTP) مخصص للإدارة حالياً؛ البديل المعتمد هو سكربت الطرفية `resetOwnerPassword.js`.
2. **تخزين محددات المعدل في Redis:** تعتمد محددات المعدل الحالية على الذاكرة المحلية لخادم Express، مما يعني تصفير العدادات عند إعادة تشغيل السيرفر. تم توثيق نقلها إلى Redis عند التوسع لأكثر من خادم.
3. **نافذة السماح للتزامن في تدوير الرموز (Grace Window):** ✅ نُفذت. يظل الرمز المستبدل مقبولاً 60 ثانية كحد أقصى، بشرط ألا تكون الرموز الجديدة قد استُخدمت (رد ضائع)، ولا تمتد المهلة. بعد أول استخدام للرموز الجديدة، عودة الرمز القديم تعني السرقة كما كانت (القسم 13).

---

## 26. المخططات الانسيابية ومخططات التسلسل (Mermaid Flow & Sequence Diagrams)

### المخطط العام لهندسة المصادقة وتدفق البيانات:

```mermaid
flowchart TD
    Client["الواجهة الأمامية React 19"] -->|POST /auth/login| ExpressRouter["موجه Express"]
    ExpressRouter --> RateLimit["محدد المعدل loginLimiter"]
    RateLimit --> AuthVal["المدقق authValidator"]
    AuthVal --> AuthCtrl["وحدة التحكم authController"]
    AuthCtrl --> AuthService["خدمة المصادقة authService"]
    AuthService --> MongoDB[("قاعدة البيانات MongoDB")]
    
    AuthService --> CheckMfa{"حالة الحساب؟"}
    CheckMfa -->|مفعل مسبقاً| MfaChallenge["إصدار mfaToken (5 دقائق)"]
    CheckMfa -->|إلزامي وغير مفعل| MfaEnroll["إصدار mfaToken (10 دقائق)"]
    CheckMfa -->|غير مفعل وغير إلزامي| IssueSession["إنشاء جلسة عمل Session"]
    
    IssueSession --> IssueTokens["توليد JWT + Refresh Cookie"]
    IssueTokens --> Client
```

### مخطط تسلسل التحقق الثنائي وتأكيد الإعداد الأول:

```mermaid
sequenceDiagram
    autonumber
    actor User as المستخدم (المالك)
    participant Web as المتصفح (React)
    participant API as خادم الإدارة (Express)
    participant DB as قاعدة البيانات (MongoDB)
    participant App as تطبيق Google Authenticator

    User->>Web: إدخال البريد الإلكتروني وكلمة المرور
    Web->>API: POST /api/v1/auth/login
    API->>DB: فحص المستخدم وكلمة المرور
    DB-->>API: المستخدم صحيح + mfaEnabled: false + role: owner
    API-->>Web: 200 OK { mfaSetupRequired: true, mfaToken }
    
    Web->>API: POST /api/v1/auth/mfa/enroll/start { mfaToken }
    API->>DB: حفظ pendingSecret مشفراً بـ AES-256-GCM
    API-->>Web: 200 OK { secret, otpauthUrl }
    
    Web->>User: عرض رمز QR Code والمفتاح
    User->>App: مسح رمز QR عبر الكاميرا
    App-->>User: ظهور الرمز المؤقت (6 أرقام)
    
    User->>Web: كتابة الرمز المكون من 6 أرقام
    Web->>API: POST /api/v1/auth/mfa/enroll/confirm { mfaToken, code }
    API->>API: فحص الرمز عبر totp.verifyCode
    API->>DB: تفعيل mfaEnabled + حفظ recoveryCodes + إنشاء Session
    API-->>Web: 200 OK { token, recoveryCodes } + HttpOnly Refresh Cookie
    Web->>User: عرض رموز الاسترداد وتوجيهه للوحة التحكم
```

---

## 27. فهرس الملفات المرجعي الشامل (File-by-File Reference)

### 1. ملفات الواجهة الخلفية (`apps/admin/api`):
- `src/constants/roles.js`: تعريف الرتب `ROLE_RANK` والمجالات السبعة `PERMISSIONS`.
- `src/constants/security.js`: إعدادات `SESSION_POLICY` وقيود `MFA` و `LOGIN_LOCK`.
- `src/models/staffModel.js`: نموذج الموظف، فهرس قيد المالك الوحيد، وخطافات التشفير بـ bcrypt.
- `src/models/sessionModel.js`: نموذج الجلسة، إدارة أجيال الرموز وبصمات التجزئة.
- `src/models/mfaCredentialModel.js`: تخزين الأسرار المشفرة للتحقق الثنائي ورموز الاسترداد.
- `src/models/auditLogModel.js`: سجل التدقيق غير القابل للتعديل (`Append-Only`).
- `src/security/tokens.js`: توقيع وتدقيق JWT والتعامل مع ملفات تعريف الارتباط.
- `src/security/totp.js`: محرك حسابات Google Authenticator المعتمد على RFC 6238.
- `src/security/mfaCrypto.js`: تشفير وفك تشفير الأسرار باستخدام AES-256-GCM.
- `src/services/authService.js`: منطق فحص كلمات المرور وإعادة المصادقة.
- `src/services/sessionService.js`: التحقق من الجلسات وتدوير رموز التحديث واكتشاف السرقة.
- `src/services/mfaService.js`: تنسيق مسارات التحقق الثنائي والتفعيل وإعادة التعيين.
- `src/services/staffService.js`: إدارة الموظفين وتطبيق قيود الرتب والصلاحيات.
- `src/middlewares/authenticate.js`: وسيط `protect` لتدقيق رموز الوصول والجلسات.
- `src/middlewares/authorize.js`: وسائط `restrictTo`, `requirePermission`, `reauthenticate`.
- `src/middlewares/rateLimiters.js`: محددات المعدل للأمان وحماية كلمات المرور.
- `src/middlewares/checkOrigin.js`: حماية CSRF لطلبات التحديث.
- `src/scripts/createOwner.js`: سكربت إنشاء المالك الأولي وطباعة كلمته لمرة واحدة.
- `src/scripts/resetOwnerPassword.js`: سكربت إعادة تعيين كلمة مرور المالك وإلغاء جلساته.
- `src/scripts/resetOwnerMfa.js`: سكربت إعادة تعيين التحقق الثنائي للمالك عند فقدان الهاتف.

### 2. ملفات الواجهة الأمامية (`apps/admin/web`):
- `src/lib/api.ts`: عميل HTTP الموحد، إدارة رمز الوصول في الذاكرة الحية، وتدوير الرموز عبر الوكيل.
- `src/contexts/AuthContext.tsx`: سياق المصادقة، استعادة الجلسة، والتحكم بالتدفق الأمني.
- `src/contexts/AuthContext.types.ts`: تعريفات الأنواع والواجهات البرمجية للمصادقة.
- `src/components/auth/LoginForm.tsx`: واجهة تسجيل الدخول الاحترافية.
- `src/components/auth/MfaVerifyForm.tsx`: واجهة تأكيد رمز التحقق الثنائي والاسترداد.
- `src/components/auth/MfaEnrollForm.tsx`: واجهة الإعداد الأولي وعرض QR ورموز الاسترداد.
- `src/App.tsx`: حراسة المسارات المحمية وتوجيه المستخدمين غير الموثقين.
- `vite.config.ts`: إعداد وكيل التطوير لتمرير الكوكيز بسلاسة إلى المنفذ 3000.

---

## 28. قاموس مصطلحات المصادقة والأمان (Glossary of Authentication Terms)

- **JWT (JSON Web Token):** معيار مفتوح (RFC 7519) لنقل المعلومات بأمان بين الأطراف ككائن JSON موقع رقمياً.
- **Access Token:** رمز مميز قصير الأجل (5 دقائق) يُرسل في ترويسة الطلب لإثبات هوية وصلاحية المستخدم لجلسة محددة.
- **Refresh Token:** رمز مشفر عشوائي طويل الأجل يُستخدم لطلب رمز وصول جديد عند انتهاء الرمز الحالي دون إجبار المستخدم على إدخال كلمة المرور مجدداً.
- **HttpOnly Cookie:** خاصية أمان لملفات تعريف الارتباط تمنع كود JavaScript في المتصفح من قراءتها، مما يحمي الرمز من السرقة في حال وجود ثغرة XSS.
- **SameSite=Strict:** سياسة أمان تمنع المتصفح من إرسال ملف تعريف الارتباط مع أي طلب ينشأ من موقع خارجي، مما يوفر حماية قوية ضد هجمات تزوير الطلبات عبر المواقع (CSRF).
- **TOTP (Time-Based One-Time Password):** خوارزمية قياسية (RFC 6238) تولد كلمة مرور مؤقتة لمرة واحدة استناداً إلى وقت مشترك ومفتاح سري مشفر.
- **Google Authenticator:** تطبيق جوال قياسي يطبق خوارزمية TOTP لتوليد أكواد مكونة من 6 أرقام تتغير كل 30 ثانية.
- **AAD (Additional Authenticated Data):** بيانات إضافية تُمرر أثناء التشفير بـ AES-GCM لضمان عدم إمكانية فك التشفير إذا تم نقل النص المشفر إلى وثيقة أو مستخدم آخر.
- **Token Rotation:** آلية أمنية يتم فيها استبدال رمز التحديث نفسه برمز تحديث جديد كلياً في كل مرة يتم فيها تجديد رمز الوصول.
- **Reuse Detection:** تقنية لاكتشاف ما إذا كان رمز تحديث قديم تم استخدامه مجدداً، مما يشير إلى تعرضه للسرقة، ويترتب عليها إبطال الجلسة على الفور.
- **RBAC (Role-Based Access Control):** نموذج التحكم في الوصول استناداً إلى أدوار ورتب المستخدمين داخل المؤسسة.
- **PBAC (Permission-Based Access Control):** نموذج التحكم في الوصول استناداً إلى صلاحيات دقيقة ومحددة لكل قسم وظيفي.
- **Reauthentication:** مطالبة المستخدم بإعادة إدخال كلمة مروره الحالية لتأكيد هويته قبل تنفيذ إجراء عالي الخطورة أو الحساسية.
- **Append-Only Log:** سجل بيانات هندسي يسمح بالإضافة فقط ويمنع منعاً باتاً أي تعديل أو حذف لأي مدخلة سابقة.

---
**نهاية الوثيقة الفنية المرجعية لنظام مصادقة طبيبي جو الإداري**  
*تم إعداد هذا التوثيق الفني بدقة وصرامة معمارية ليكون مرجعاً هندسياً دائماً للمهندسين والمطورين وفرق الأمان.*
