---
name: free-image-generator
description: Generate images from a text description for free, with no API key (no Gemini, no OpenAI). Use whenever the user asks to create, draw, generate or design an image, picture, illustration, poster, product shot, logo idea or social-media visual — in Arabic or English (e.g. "اعملي صورة", "ارسم", "صمم لي صورة", "generate an image"). Uses the free Pollinations.ai image service.
---

# مولّد الصور المجاني (بدون مفتاح)

يولّد صوراً من وصف نصي عبر خدمة Pollinations.ai المجانية. لا يحتاج أي مفتاح API.

## الخطوات

1. **حوّل طلب المستخدم إلى وصف إنجليزي مفصّل** (النماذج تفهم الإنجليزية أفضل):
   الموضوع + الأسلوب (photorealistic / cartoon / 3D / flat illustration) + الإضاءة + الخلفية + زاوية التصوير.
   - إذا طلب المستخدم نصاً عربياً داخل الصورة: نبّهه أن النماذج المجانية تكتب العربي بشكل خاطئ غالباً، واقترح إضافة النص لاحقاً في Canva.
2. **اختر المقاس** حسب الاستخدام:
   - منشور إنستغرام: 1080x1080
   - ستوري / ريلز / تيك توك: 1080x1920
   - غلاف / يوتيوب: 1920x1080
3. **شغّل السكربت** (يحفظ الصورة ويطبع رابطها):

```bash
python3 scripts/generate.py "PROMPT IN ENGLISH" --width 1080 --height 1080 --out image.jpg
```

   خيارات إضافية: `--model flux` (الافتراضي، الأفضل جودة) أو `--model turbo` (أسرع)، `--seed 42` لتكرار نفس النتيجة، `--count 3` لعدة نسخ مختلفة.

4. **اعرض النتيجة**: أرسل ملف الصورة للمستخدم، **وأعطه الرابط دائماً** أيضاً.

## إذا فشل التحميل (شبكة محجوبة)

بيئة تشغيل المهارات قد تمنع الاتصال بالإنترنت. في هذه الحالة لا تتوقف:
- شغّل `python3 scripts/generate.py "PROMPT" --link-only` ليطبع الرابط فقط،
- وأعطِ المستخدم الرابط ليفتحه في المتصفح؛ الصورة تتولّد عند فتحه (قد تأخذ 10–30 ثانية).
- واقترح عليه السماح بالنطاق `image.pollinations.ai` من إعدادات Claude (Settings → Capabilities → السماح بالوصول للشبكة / النطاقات الإضافية) ليعمل التحميل المباشر.

## ملاحظات

- النسخة المجانية بدون تسجيل ترجع غالباً صورة 768×768 بعلامة مائية صغيرة لـ pollinations.ai في الزاوية، حتى لو طُلب مقاس أكبر. أخبر المستخدم بذلك.

- الخدمة مجانية بدون تسجيل، وقد تكون بطيئة أحياناً أو ترجع خطأ مؤقتاً؛ السكربت يعيد المحاولة تلقائياً.
- لا تستخدمها لصور أشخاص حقيقيين أو علامات تجارية لا يملكها المستخدم.
