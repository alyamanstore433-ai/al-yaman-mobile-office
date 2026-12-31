/**
 * مكتب اليمان للموبايل — إعدادات الربط الأمامية (آمنة للعرض في المتصفح)
 * لا تضع أي SERVICE_ROLE_KEY أو كلمات مرور أو مفاتيح دفع سرية هنا إطلاقاً!
 */
window.YAMAN_CONFIG = {
  // الصق قيم Supabase العامة لتفعيل قاعدة البيانات والتخزين السحابي الحقيقي:
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: "",

  // اسم Bucket التخزين الخاص في Supabase:
  STORAGE_BUCKET: "order-files",

  // رابط API الخلفي لإنشاء جلسة الدفع الرسمية (Mastercard / SuperQi):
  // اتركه فارغاً حتى تزودك شركة الدفع الرسمية بواجهة الربط السرية على الخادم.
  PAYMENT_API_URL: "",

  // رابط Webhook / Edge Function اختياري لإرسال إشعارات Telegram/WhatsApp عند وصول طلب جديد:
  NOTIFICATION_API_URL: "",

  // حدود رفع الملفات:
  MAX_FILE_SIZE_MB: 25,
  MAX_FILES: 10,
  ALLOWED_EXTENSIONS: [".pdf", ".jpg", ".jpeg", ".png"],
};
