# متطلبات المشروع والمواصفات البرمجية — Project Requirements Specification (`movies-backend`)

توثّق هذه الوثيقة المتطلبات الشاملة لمشروع **Movies Backend API** بناءً على تحليل الشيفرة البرمجية الفعلية، وتشمل: **متطلبات التشغيل والاعتماديات (Prerequisites & Dependencies)**، **المتطلبات الوظيفية (Functional Requirements)**، **المتطلبات غير الوظيفية (Non-Functional Requirements)**، **قواعد البيانات والتحقق (Data & Validation Rules)**، و**مصفوفة الصلاحيات (RBAC Matrix)**.

> **ملاحظة حول لغة المشروع وإدارة الحزم:** المشروع مكتوب بلغة **Go**، ولذلك تُدار الحزم البرمجية تلقائيًا عبر ملفي [go.mod](./go.mod) و[go.sum](./go.sum) وليس عبر ملف `requirements.txt` (المستخدم عادةً في Python). يغني أمر `go mod download` عن أي ملف نصي لتثبيت الحزم.

---

## 1. نظرة عامة على النظام / System Overview

نظام خلفي (**RESTful Backend API**) مبني بلغة **Go** وإطار عمل **Gin** لإدارة منصة أفلام وممثلين، يتيح:
- تصفح الأفلام والممثلين والبحث والفلترة والصفحة الرئيسية.
- تسجيل المستخدمين وإدارة الجلسات عبر **JWT** مع تدوير آمن لرموز التحديث (**Refresh Token Rotation**).
- كتابة التقييمات والمراجعات (**Reviews**) مع احتساب التقييم الداخلي للفيلم تلقائيًا عبر مشغلات قاعدة البيانات (**PostgreSQL Triggers**).
- إدارة قائمة المشاهدة الشخصية (**Watchlist**).
- لوحة تحكم إدارية (**Admin**) لإضافة وتعديل وحذف الأفلام والممثلين وطاقم التمثيل مع رفع الصور على **Cloudinary**.

---

## 2. متطلبات التشغيل والاعتماديات / Prerequisites & Dependencies

### 2.1 متطلبات البيئة والنظام (System Prerequisites)

| المتطلب (Requirement) | المواصفة المطلوبة (Specification) | الغرض (Purpose) |
| --- | --- | --- |
| **Go Toolchain** | `Go 1.26.3` أو أحدث (تم التحقق بالاختبار على `Go 1.27.4`) | بناء وتشغيل واختبار التطبيق |
| **PostgreSQL** | PostgreSQL يدعم `TIMESTAMPTZ` و`ENUM` و`gen_random_uuid()` (الإصدار 13+ موصى به) | قاعدة البيانات الأساسية وتخزين الجلسات والبيانات |
| **Cloudinary Account** | حساب فعّال مع متغير `CLOUDINARY_URL` | رفع وتخزين وحذف ملصقات الأفلام وصور الممثلين |
| **Network Port** | منفذ `8080` متاح (`:8080`) | منفذ استماع خادم HTTP |
| **DB Migration Tool** | `psql` أو `golang-migrate` (اختياري موصى به) | تطبيق ملفات الترحيل في مجلد `migrations/` بالترتيب `001` إلى `006` |

### 2.2 اعتماديات Go (Go Module Dependencies — `go.mod`)

| الحزمة (Module) | الإصدار (Version) | الدور الوظيفي (Role) |
| --- | --- | --- |
| `github.com/gin-gonic/gin` | `v1.12.0` | التوجيه (Routing)، الوسطاء (Middlewares)، وربط JSON/Multipart |
| `github.com/jackc/pgx/v5` | `v5.11.0` | مشغّل الاتصال بقاعدة بيانات PostgreSQL ومعالجة أخطاء `pgconn` |
| `github.com/golang-jwt/jwt/v5` | `v5.3.1` | إنشاء والتحقق من رموز الوصول JWT بتوقيع `HS256` |
| `github.com/cloudinary/cloudinary-go/v2` | `v2.16.1` | رفع الصور وحذفها على Cloudinary |
| `github.com/joho/godotenv` | `v1.5.1` | تحميل متغيرات البيئة من ملف `.env` |
| `github.com/google/uuid` | `v1.5.0` | توليد معرفات `jti` و`family_id` لرموز الجلسات |
| `golang.org/x/crypto` | `v0.58.0` | تشفير كلمات المرور والتحقق منها باستخدام `bcrypt` |

---

## 3. المتطلبات الوظيفية / Functional Requirements

### FR-1: المصادقة وإدارة الجلسات / Authentication & Session Management
- **FR-1.1 التسجيل (`POST /auth/register`):** إنشاء حساب مستخدم جديد بالبريد الإلكتروني، الاسم الكامل، كلمة المرور وتأكيدها، مع تخزين البريد بصيغة موحدة (`Trim` + `Lowercase`) وتعيين الدور الافتراضي `'user'`.
- **FR-1.2 تسجيل الدخول (`POST /auth/login`):** التحقق من البريد وكلمة المرور وإرجاع بيانات المستخدم، مع إرسال رمز الوصول (`Access Token`) في ترويسة `X-Access-Token` ورمز التحديث (`Refresh Token`) في كوكي `HttpOnly` باسم `refresh_token`.
- **FR-1.3 تدوير رمز التحديث (`POST /auth/refresh`):** التحقق من كوكي `refresh_token`، إبطال الرمز القديم وإنشاء رمز جديد ضمن نفس العائلة (`family_id`)، وإرجاع `X-Access-Token` جديد.
- **FR-1.4 كشف إعادة استخدام الرمز (Reuse Detection):** في حال محاولة استخدام رمز تحديث مُستبدل أو مُبطل مسبقًا، يقوم النظام بإبطال جميع رموز العائلة (`family_id`) وتسجيل حدث أمني (`refresh_token_reuse_detected`) وإرجاع `401 Unauthorized`.
- **FR-1.5 تسجيل الخروج (`POST /auth/logout`):** إبطال عائلة رمز التحديث الحالية في قاعدة البيانات وحذف الكوكي من المتصفح.
- **FR-1.6 التنظيف الدوري للرموز (Token Cleanup Worker):** مهمة خلفية تعمل دوريًا لإزالة الرموز المنتهية التي تجاوزت فترة الاحتفاظ (`REFRESH_TOKEN_RETENTION`) مع الحفاظ على العائلات النشطة والرموز الملغاة حديثًا لأغراض التدقيق وكشف إعادة الاستخدام.

### FR-2: إدارة حساب المستخدم والملف الشخصي / User Account & Profile
- **FR-2.1 عرض الملف الشخصي (`GET /users/me` و`GET /users/:id`):** عرض الاسم الكامل للمستخدم، إجمالي عدد مراجعاته (`total_reviews`)، وقائمة مراجعاته مع اسم الفيلم وصورة الملصق.
- **FR-2.2 تحديث بيانات الحساب (`PATCH /users/me`):** السماح للمستخدم المصادق بتحديث الاسم الكامل أو البريد الإلكتروني أو كلمة المرور (يشترط إدخال `old_password` الصحيحة عند تغيير كلمة المرور).
- **FR-2.3 إبطال الجلسات عند تغيير كلمة المرور:** عند تحديث `hashed_password` في جدول `users`، يقوم مشغل قاعدة البيانات تلقائيًا بحذف كافة `refresh_tokens` الخاصة بالمستخدم.
- **FR-2.4 حذف الحساب (`DELETE /users/me`):** حذف حساب المستخدم وبياناته المرتبطة (`ON DELETE CASCADE`) بعد التحقق من كلمة المرور الحالية.

### FR-3: تصفح واكتشاف الأفلام / Movie Catalog & Discovery (Public)
- **FR-3.1 الصفحة الرئيسية (`GET /home`):** إرجاع 4 أقسام مجمعة:
  - `popular_movies`: أعلى 10 أفلام حسب عدد المراجعات (`reviews_count`) ثم `internal_rating`.
  - `top_rated_movies`: أعلى 10 أفلام حسب `imdb_rating`.
  - `upcoming_movies`: أقرب 10 أفلام قادمة (`release_date > CURRENT_DATE` أو `status = 'upcoming'`).
  - `categories`: قائمة التصنيفات الـ 18 المعتمدة.
- **FR-3.2 القائمة المرقّمة والفلترة (`GET /movies`):** دعم البحث الجزئي بالعنوان (`search`)، والفلترة بالتصنيف (`category` بدون حساسية لحالة الأحرف)، والترقيم (`page` افتراضي `1`، `limit` افتراضي `10` وبحد أقصى `50`).
- **FR-3.3 نقاط البحث المتخصصة:**
  - البحث بالعنوان: `GET /movies/search/:title`
  - البحث بالتصنيف: `GET /movies/category/:category`
  - البحث باسم المنتج: `GET /movies/producer/:producer_name`
  - جميع الأفلام الأعلى تقييمًا: `GET /movies/top-rated`
  - جميع الأفلام القادمة: `GET /movies/upcoming`
- **FR-3.4 تفاصيل الفيلم (`GET /movies/:id`):** إرجاع كامل تفاصيل الفيلم بما في ذلك قائمة الممثلين المشاركين وأدوارهم وأسماء شخصياتهم.

### FR-4: إدارة الأفلام وطاقم العمل / Movie & Cast Management (Admin)
- **FR-4.1 إضافة فيلم (`POST /movies`):** رفع ملصق الفيلم إلى Cloudinary (مجلد `Movies`) ثم حفظ بيانات الفيلم. في حال فشل الحفظ بقاعدة البيانات، يُحذف الملصق المرفوع تلقائيًا (Rollback).
- **FR-4.2 تعديل فيلم (`PATCH /movies/:id`):** تحديث جزئي لأي حقل من حقول الفيلم و/أو استبدال الملصق مع حذف الملصق القديم من Cloudinary بعد نجاح التحديث.
- **FR-4.3 حذف فيلم (`DELETE /movies/:id`):** حذف الفيلم من قاعدة البيانات ثم تنظيف ملصقه من Cloudinary.
- **FR-4.4 إدارة طاقم التمثيل للفيلم:** ربط ممثل بفيلم (`POST /movies/:id/actors`) وتحديد دوره (`star` أو `guest`) واسم الشخصية الاختياري (`character_name`)، وتعديل العلاقة (`PATCH /movies/:id/actors/:actor_id`)، أو فك الارتباط (`DELETE /movies/:id/actors/:actor_id`).

### FR-5: إدارة الممثلين / Actor Management
- **FR-5.1 البحث عن الممثلين (`GET /actors?name=`):** البحث الجزئي بالاسم وإرجاع ملخص الممثلين.
- **FR-5.2 تفاصيل الممثل (`GET /actors/:id`):** عرض بيانات الممثل الشخصية مع قائمة الأفلام التي شارك فيها ودوره واسم الشخصية.
- **FR-5.3 عمليات المدير على الممثلين:** إضافة ممثل (`POST /actors`) مع التحقق من عدم كون تاريخ الميلاد في المستقبل ورفع صورته إلى Cloudinary (مجلد `Actors`)، تعديل بياناته وصورته (`PATCH /actors/:id`)، وحذف الممثل وصورته (`DELETE /actors/:id`).

### FR-6: المراجعات والتقييمات / Reviews & Rating Engine
- **FR-6.1 إنشاء مراجعة (`POST /movies/:id/reviews`):** السماح للمستخدم المصادق بإضافة مراجعة نصية وتقييم (`0` إلى `10`)، بحد أقصى مراجعة واحدة لكل مستخدم لكل فيلم.
- **FR-6.2 استعراض المراجعات:** عرض مراجعات فيلم (`GET /movies/:id/reviews`)، مراجعات مستخدم (`GET /users/:id/reviews`)، أو تفاصيل مراجعة محددة (`GET /reviews/:id`).
- **FR-6.3 تعديل وحذف المراجعة (`PATCH /reviews/:id` و`DELETE /reviews/:id`):** يقتصر على صاحب المراجعة نفسه (`user_id`).
- **FR-6.4 حساب التقييم الداخلي تلقائيًا:** تحديث حقل `movies.internal_rating` تلقائيًا بمتوسط تقييمات المراجعات (`AVG(rating)`) أو `0.0` عند أي عملية إضافة أو تعديل أو حذف في جدول `reviews`.

### FR-7: قائمة المشاهدة / Watchlist
- **FR-7.1 عرض القائمة (`GET /users/me/watchlist`):** عرض الأفلام المضافة لقائمة المستخدم مرتبة تنازليًا حسب تاريخ الإضافة.
- **FR-7.2 إضافة فيلم للقائمة (`POST /movies/:id/watchlist`):** إضافة الفيلم بحالة افتراضية `'listed'` مع منع التكرار (`409 Conflict`).
- **FR-7.3 تحديث حالة المشاهدة (`PATCH /movies/:id/watchlist`):** تغيير الحالة بين `'listed'` و`'watched'` فقط.
- **FR-7.4 إزالة فيلم من القائمة (`DELETE /movies/:id/watchlist`):** حذف الإدخال الخاص بالمستخدم والفيلم.

---

## 4. المتطلبات غير الوظيفية / Non-Functional Requirements

### NFR-1: الأمان وحماية البيانات / Security & Privacy
- **تشفير كلمات المرور:** استخدام `bcrypt` بتكلفة قياسية (`bcrypt.DefaultCost`) مع حد لطول كلمة المرور (8 إلى 72 حرفًا) وتخفيف هجمات التوقيت (`Timing Attacks`) بمقارنة Hash وهمي عند غياب البريد الإلكتروني.
- **أمن الرموز والكوكيز:**
  - اشتراط طول `SECRET_KEY` لا يقل عن **32 بايت** (`HS256` فقط).
  - التحقق الصارم من `iss` و`aud` و`exp` و`jti` و`user_id` و`role` في JWT.
  - فرض `ACCESS_TOKEN_TTL <= 30m` و`ABSOLUTE_SESSION_LIFETIME >= REFRESH_TOKEN_TTL`.
  - منع تفعيل `COOKIE_SAMESITE=none` بدون `COOKIE_SECURE=true`.
- **أمن CORS:** التحقق الصارم من النطاقات المسموح بها في `CORS_ALLOWED_ORIGINS` ورفض الرمز الشامل `*` عند تفعيل `Access-Control-Allow-Credentials`.
- **حماية SQL:** استخدام استعلامات مُعاملَة (Parameterized Queries) مع قوائم بيضاء (Allowlists) للحقول القابلة للتحديث ديناميكيًا، وهروب رموز `LIKE` (`\`, `%`, `_`) في البحث المرقّم.
- **تنقيح السجلات (Log Redaction):** إخفاء كلمات المرور، رموز JWT، ترويسات `Bearer`، كوكيز `refresh_token`، روابط `postgres://` و`cloudinary://`، وعناوين البريد الإلكتروني من جميع السجلات.

### NFR-2: التحكم في معدل الطلبات والاستقرار / Rate Limiting & Availability
- **تحديد معدل الطلبات (Token Bucket):**
  - التسجيل: `5` طلبات / دقيقة لكل IP.
  - تسجيل الدخول: `10` طلبات / دقيقة لكل IP.
  - تحديث الرمز: `30` طلب / دقيقة لكل IP.
  - تعديل/حذف حساب المستخدم: `10` طلبات / دقيقة لكل `User ID`.
  - تنظيف الذاكرة التلقائي عند تجاوز `1024` سجل في محدد المعدل.
- **مهل الخادم والإغلاق الآمن (Timeouts & Graceful Shutdown):**
  - دعم إعداد `ReadHeaderTimeout` (`5s`)، `ReadTimeout` (`15s`)، `WriteTimeout` (`30s`)، `IdleTimeout` (`60s`).
  - إغلاق خادم HTTP بأمان خلال `10s` عند استقبال `SIGINT` أو `SIGTERM`، وانتظار توقف عامل تنظيف الجلسات وإغلاق اتصال قاعدة البيانات.

### NFR-3: الأداء وسلامة قاعدة البيانات / Performance & Database Integrity
- **تجمع الاتصالات (Connection Pooling):** ضبط `MaxOpenConns = 25` و`MaxIdleConns = 25` و`ConnMaxLifetime = 5m`.
- **الفهارس (Indexes):** فهارس مخصصة على أعمدة البحث والعلاقات الشائعة (`movies.title`, `movies.category`, `movies.producer_name`, `movies.imdb_rating`, `actors.name`, `users.email`, `reviews.movie_id`, `reviews(user_id, created_at DESC)`, `watch_list.user_id`, `refresh_tokens(user_id, family_id, expires_at)`).
- **الاتساق التكاملي:** قيود `FOREIGN KEY ... ON DELETE CASCADE` وقيود `UNIQUE` على مستوى الجداول، واستخدام معاملات `READ COMMITTED` مع قفل الصفوف `FOR UPDATE` أثناء تدوير وإبطال رموز التحديث.

### NFR-4: القابلية للاختبار والصيانة / Testability & Maintainability
- فصل الطبقات عبر واجهات (`Interfaces`) مع التحقق وقت الترجمة في `main_test.go`.
- تغطية وحدات الطبقات (`handlers`, `services`, `repositories`, `middlewares`, `routes`, `logging`) باختبارات تعمل دون الحاجة لقاعدة بيانات حية أو حساب Cloudinary أثناء `go test ./...`.

---

## 5. متطلبات البيانات والقيود / Data & Validation Constraints

| الكيان / الحقل | القيود والقيم المعتمدة (Constraints & Allowed Values) |
| --- | --- |
| **User Role (`roles`)** | `'user'` (افتراضي)، `'admin'` |
| **User Password** | الطول بين `8` و`72` حرفًا (`bcrypt` limit) |
| **Movie Status (`status`)** | `'released'` أو `'upcoming'` |
| **Movie Categories** | `Action`, `Adventure`, `Animation`, `Comedy`, `Crime`, `Documentary`, `Drama`, `Family`, `Fantasy`, `History`, `Horror`, `Music`, `Mystery`, `Romance`, `Sci-Fi`, `Thriller`, `War`, `Western` (18 تصنيفًا) |
| **Movie / Review Rating** | قيمة عشرية (`NUMERIC(3,1)`) بين `0` و`10` |
| **Actor Role (`actor_role`)** | `'star'` أو `'guest'` |
| **Actor `date_of_birth`** | بصيغة `YYYY-MM-DD` ولا يمكن أن يكون تاريخًا مستقبليًا |
| **Watchlist Status (`watch_status`)** | `'listed'` (افتراضي) أو `'watched'` |
| **Uploaded Images (`image`)** | حد أقصى **5 MiB** (`5 << 20` بايت)، لا يُقبل ملف فارغ |
| **Movies Pagination** | `page >= 1`، `limit >= 1` (افتراضي `10`، والحد الأقصى الفعلي `50`) |
| **Unique Constraints** | `users.email`، `movies.title`، `actors(name, home_land, date_of_birth)`، `reviews(user_id, movie_id)`، `watch_list(movie_id, user_id)`، `movie_actors(movie_id, actor_id)`، `refresh_tokens.token_hash` |

---

## 6. مصفوفة الصلاحيات / Role-Based Access Control Matrix

| المورد / العملية (Resource / Action) | زائر (`Public`) | مستخدم مسجّل (`user`) | مدير (`admin`) |
| --- | :---: | :---: | :---: |
| المصادقة (`/auth/register`, `/login`, `/refresh`, `/logout`) | ✅ | ✅ | ✅ |
| عرض الصفحة الرئيسية والأفلام والممثلين والمراجعات وملفات المستخدمين | ✅ | ✅ | ✅ |
| عرض وتعديل وحذف الحساب الشخصي (`/users/me`) | ❌ | ✅ | ✅ |
| إدارة قائمة المشاهدة الشخصية (`/watchlist`) | ❌ | ✅ | ✅ |
| إنشاء مراجعة، وتعديل/حذف المراجعات الخاصة بالمستخدم | ❌ | ✅ | ✅ |
| إضافة وتعديل وحذف الأفلام والممثلين وطاقم العمل | ❌ | ❌ (`403`) | ✅ |
