'use strict';
// The words the assistant's cards show. Cards are built on the server (in the interface language) so the
// widget renders them as they come. Keep both languages in step.
const { TIME_ZONE } = require('../utils/cairoTime');
const { governorateName } = require('../utils/governorates');

const TEXT = {
  ar: {
    booking: {
      pending_provider: 'مستني رد مقدم الخدمة', pending_payment: 'مستني الدفع', confirmed: 'متأكد', upcoming: 'جاي قريب',
      provider_on_the_way: 'مقدم الخدمة في الطريق', arrived: 'وصل', in_progress: 'شغالة دلوقتي', completed: 'خلصت',
      provider_rejected: 'مقدم الخدمة اعتذر', cancelled: 'اتلغت',
    },
    request: { open: 'مفتوح', assigned: 'اتحجز', cancelled: 'اتلغى', expired: 'انتهى', declined: 'اتعتذر عنه', closed: 'اتقفل' },
    offer: { sent: 'مستني رد المريض', accepted: 'اتقبل', closed: 'اتقفل', withdrawn: 'اتسحب', rejected: 'اترفض' },
    application: {
      requested: 'اتقدّم', submitted: 'اتقدّم', under_review: 'تحت المراجعة', requirements_incomplete: 'ناقصه مستندات',
      assessment_pending: 'مستني ميعاد الاختبار', assessment_scheduled: 'الاختبار اتحدد', assessment_in_progress: 'الاختبار شغال',
      in_assessment: 'في الاختبار', passed: 'نجحت', failed: 'منجحتش', approved: 'معتمد', rejected: 'اترفض', revoked: 'اتوقف',
    },
    document: { approved: 'مقبول', pending_review: 'تحت المراجعة', rejected: 'مرفوض', missing: 'ناقص' },
    identity: { none: 'لسه متبعتش', pending: 'تحت المراجعة', verified: 'موثّق', rejected: 'اترفض، محتاج تبعته تاني' },
    ai: {
      pass: 'الفحص الآلي: الصورة واضحة',
      review: 'الفحص الآلي: محتاج تتأكد إن الصورة واضحة وكاملة',
      nameMismatch: 'الفحص الآلي: الاسم في المستند مش شبه اسمك في البروفايل',
      typeMismatch: 'الفحص الآلي: شكل المستند مش شبه النوع المطلوب',
      waiting: 'الفحص الآلي لسه شغال',
    },
    missing: {
      fullName: 'الاسم الكامل', dateOfBirth: 'تاريخ الميلاد', gender: 'النوع', governorate: 'المحافظة', city: 'المنطقة/المدينة',
      photo: 'الصورة الشخصية', contact: 'رقم التليفون', preferredLanguage: 'اللغة المفضلة', area: 'المنطقة', address: 'العنوان بالتفصيل',
      emergencyContact: 'رقم للطوارئ', careNeeds: 'احتياجاتك من الرعاية', medicalBackground: 'التاريخ الطبي',
      providerType: 'نوع مقدم الخدمة', serviceArea: 'مناطق الشغل',
    },
    progress: {
      basics: 'البيانات الأساسية', identity: 'توثيق الهوية', ready: 'جاهز تحجز', missing: 'ناقص', done: 'تمام', notYet: 'لسه',
      requiredMissing: 'لازم تكمّل', optionalMissing: 'يفضّل تكمّل',
      profile: 'البروفايل', documents: 'المستندات', interview: 'المقابلة', services: 'الخدمات المعتمدة',
    },
    stage: { registration: 'التسجيل', documents: 'المستندات', interview: 'المقابلة', eligible: 'التفعيل' },
    stageStatus: { completed: 'خلص', current: 'دلوقتي', pending: 'لسه', skipped: 'مش مطلوب' },
    labels: {
      service: 'الخدمة', provider: 'مقدم الخدمة', time: 'الميعاد', address: 'العنوان', price: 'السعر', budget: 'المبلغ اللي هتدفعه',
      notes: 'وصف الحالة', reason: 'السبب', patient: 'المريض', duration: 'المدة', request: 'الطلب', offer: 'العرض', message: 'رسالتك',
      area: 'المنطقة', minutes: 'دقيقة', from: 'من', offers: 'عروض', years: 'سنين خبرة', reviews: 'تقييم', building: 'عمارة', apartment: 'شقة',
    },
    cards: {
      services: 'الخدمات المناسبة', providers: 'مقدمين خدمة متاحين', slots: 'مواعيد متاحة', bookings: 'حجوزاتك', visits: 'زياراتك',
      requests: 'طلباتك', offers: 'العروض على طلبك', marketplace: 'طلبات جديدة في منطقتك', direct: 'طلبات مباشرة ليك',
      myOffers: 'عروضك', documents: 'مستنداتك', profile: 'حالة حسابك', verification: 'خطوات تفعيل حسابك',
      availableServices: 'خدمات تقدر تقدّم عليها',
    },
    confirm: {
      directRequest: 'ابعت طلب الحجز ده؟', publicRequest: 'انشر الطلب ده للمقدمين؟', cancelBooking: 'تلغي الحجز ده؟',
      selectOffer: 'تختار العرض ده وتحجز؟', cancelRequest: 'تلغي الطلب ده؟', acceptDirect: 'توافق على الطلب ده؟',
      declineDirect: 'تعتذر عن الطلب ده؟', sendOffer: 'تبعت العرض ده؟', withdrawOffer: 'تسحب العرض ده؟',
      noteDirect: 'الطلب بيروح لمقدم الخدمة، ولما يوافق يتحول لحجز.',
      notePublic: 'الطلب هيظهر للمقدمين المعتمدين في منطقتك، وهيبعتولك عروض تختار منها.',
      noteSelect: 'اختيار العرض بيعمل الحجز على طول ويقفل باقي العروض.',
      noteCancel: 'الإلغاء مش بيرجع.',
    },
    done: {
      directRequest: 'تمام، طلب الحجز اتبعت لـ {name}. هيوصلك إشعار أول ما يرد.',
      publicRequest: 'تمام، طلبك اتنشر. هيوصلك إشعار مع كل عرض جديد.',
      cancelBooking: 'تمام، الحجز اتلغى.', selectOffer: 'تمام، اخترت العرض والحجز اتعمل.',
      cancelRequest: 'تمام، الطلب اتلغى.', acceptDirect: 'تمام، وافقت والحجز اتعمل.', declineDirect: 'تمام، اعتذرت عن الطلب.',
      sendOffer: 'تمام، عرضك اتبعت للمريض.', withdrawOffer: 'تمام، العرض اتسحب.',
      cancelled: 'تمام، لغيت العملية دي.', failed: 'معرفتش أكمّل: {reason}',
    },
    actions: {
      viewProviders: 'شوف المتاحين لـ {service}', times: 'مواعيد {name}', book: 'احجز {service} مع {name} يوم {day} الساعة {time}',
      offers: 'وريني العروض على طلب {service}', chooseOffer: 'اختار عرض {name} على طلب {service}',
      accept: 'وافق على طلب {name}', decline: 'اعتذر عن طلب {name}', offer: 'عايز أبعت عرض على طلب {service} في {area}',
      withdraw: 'اسحب عرضي على طلب {service}',
    },
    links: {
      profile: 'كمّل بروفايلك', verification: 'وثّق هويتك', bookings: 'كل حجوزاتك', booking: 'تفاصيل الحجز', requests: 'كل طلباتك',
      request: 'تفاصيل الطلب', providerPage: 'صفحة مقدم الخدمة', servicePage: 'صفحة الخدمة', payments: 'المدفوعات',
      documents: 'صفحة المستندات', setup: 'خطوات التفعيل', marketplace: 'الطلبات', visits: 'زياراتك', visit: 'تفاصيل الزيارة',
      services: 'خدماتك', wallet: 'المحفظة', availability: 'مواعيد الشغل', notifications: 'الإشعارات', messages: 'الرسائل',
      editRequest: 'عدّل التفاصيل بنفسك', upload: 'ارفع', replace: 'استبدل', applyService: 'قدّم على الخدمة',
      newRequest: 'طلب جديد', reviews: 'التقييمات', dashboard: 'الرئيسية', assessments: 'المقابلات والاختبارات',
    },
    emergency: {
      text: 'الكلام ده ممكن يكون حالة طوارئ. لو الحالة خطيرة اتصل بالإسعاف **123** حالاً ومتستناش. لو مش طوارئ، كمّل كلامك وأنا معاك.',
      title: 'طوارئ؟ اتصل بالإسعاف', call: 'اتصل بـ 123',
    },
    errors: {
      generic: 'حصلت مشكلة وأنا بجهز الرد. جرّب تاني بعد شوية.',
      busy: 'لسه بجهز الرد اللي قبله. استنى ثواني.',
      unavailable: 'المساعد مش متاح دلوقتي.',
      timeout: 'الرد أخد وقت أطول من اللازم. جرّب تاني.',
    },
    free: 'مجاني', egp: 'ج.م',
  },
  en: {
    booking: {
      pending_provider: 'Waiting for the provider', pending_payment: 'Waiting for payment', confirmed: 'Confirmed', upcoming: 'Upcoming',
      provider_on_the_way: 'Provider on the way', arrived: 'Arrived', in_progress: 'In progress', completed: 'Completed',
      provider_rejected: 'Provider declined', cancelled: 'Cancelled',
    },
    request: { open: 'Open', assigned: 'Booked', cancelled: 'Cancelled', expired: 'Expired', declined: 'Declined', closed: 'Closed' },
    offer: { sent: 'Waiting for the patient', accepted: 'Accepted', closed: 'Closed', withdrawn: 'Withdrawn', rejected: 'Rejected' },
    application: {
      requested: 'Applied', submitted: 'Applied', under_review: 'Under review', requirements_incomplete: 'Documents missing',
      assessment_pending: 'Waiting for assessment', assessment_scheduled: 'Assessment scheduled', assessment_in_progress: 'Assessment in progress',
      in_assessment: 'In assessment', passed: 'Passed', failed: 'Not passed', approved: 'Approved', rejected: 'Rejected', revoked: 'Revoked',
    },
    document: { approved: 'Approved', pending_review: 'Under review', rejected: 'Rejected', missing: 'Missing' },
    identity: { none: 'Not sent yet', pending: 'Under review', verified: 'Verified', rejected: 'Rejected, send it again' },
    ai: {
      pass: 'Automatic check: the image is clear',
      review: 'Automatic check: make sure the image is clear and complete',
      nameMismatch: 'Automatic check: the name on the document does not look like your profile name',
      typeMismatch: 'Automatic check: this does not look like the requested document',
      waiting: 'Automatic check still running',
    },
    missing: {
      fullName: 'Full name', dateOfBirth: 'Date of birth', gender: 'Gender', governorate: 'Governorate', city: 'Area / city',
      photo: 'Profile photo', contact: 'Phone number', preferredLanguage: 'Preferred language', area: 'Area', address: 'Detailed address',
      emergencyContact: 'Emergency contact', careNeeds: 'Care needs', medicalBackground: 'Medical background',
      providerType: 'Provider type', serviceArea: 'Service areas',
    },
    progress: {
      basics: 'Basic details', identity: 'Identity verification', ready: 'Ready to book', missing: 'Missing', done: 'Done', notYet: 'Not yet',
      requiredMissing: 'Required', optionalMissing: 'Recommended',
      profile: 'Profile', documents: 'Documents', interview: 'Interview', services: 'Approved services',
    },
    stage: { registration: 'Registration', documents: 'Documents', interview: 'Interview', eligible: 'Activation' },
    stageStatus: { completed: 'Done', current: 'Now', pending: 'Not yet', skipped: 'Not needed' },
    labels: {
      service: 'Service', provider: 'Provider', time: 'Time', address: 'Address', price: 'Price', budget: 'Amount you will pay',
      notes: 'About the case', reason: 'Reason', patient: 'Patient', duration: 'Duration', request: 'Request', offer: 'Offer', message: 'Your message',
      area: 'Area', minutes: 'min', from: 'From', offers: 'offers', years: 'yrs experience', reviews: 'reviews', building: 'Building', apartment: 'Apt',
    },
    cards: {
      services: 'Matching services', providers: 'Available providers', slots: 'Available times', bookings: 'Your bookings', visits: 'Your visits',
      requests: 'Your requests', offers: 'Offers on your request', marketplace: 'New requests in your area', direct: 'Direct requests for you',
      myOffers: 'Your offers', documents: 'Your documents', profile: 'Your account', verification: 'Activation steps',
      availableServices: 'Services you can apply for',
    },
    confirm: {
      directRequest: 'Send this booking request?', publicRequest: 'Post this request to providers?', cancelBooking: 'Cancel this booking?',
      selectOffer: 'Choose this offer and book?', cancelRequest: 'Cancel this request?', acceptDirect: 'Accept this request?',
      declineDirect: 'Decline this request?', sendOffer: 'Send this offer?', withdrawOffer: 'Withdraw this offer?',
      noteDirect: 'The request goes to the provider; it becomes a booking when they accept.',
      notePublic: 'Approved providers in your area will see it and send you offers to choose from.',
      noteSelect: 'Choosing an offer books it right away and closes the other offers.',
      noteCancel: 'This cannot be undone.',
    },
    done: {
      directRequest: 'Done, your booking request was sent to {name}. You will be notified when they answer.',
      publicRequest: 'Done, your request is posted. You will be notified about every new offer.',
      cancelBooking: 'Done, the booking is cancelled.', selectOffer: 'Done, you chose the offer and the booking is made.',
      cancelRequest: 'Done, the request is cancelled.', acceptDirect: 'Done, you accepted and the booking is made.', declineDirect: 'Done, you declined the request.',
      sendOffer: 'Done, your offer was sent to the patient.', withdrawOffer: 'Done, the offer was withdrawn.',
      cancelled: 'Okay, I cancelled that.', failed: 'I could not finish it: {reason}',
    },
    actions: {
      viewProviders: 'Show available providers for {service}', times: 'Available times for {name}', book: 'Book {service} with {name} on {day} at {time}',
      offers: 'Show the offers on my {service} request', chooseOffer: 'Choose the offer from {name} on my {service} request',
      accept: 'Accept the request from {name}', decline: 'Decline the request from {name}', offer: 'I want to send an offer on the {service} request in {area}',
      withdraw: 'Withdraw my offer on the {service} request',
    },
    links: {
      profile: 'Complete your profile', verification: 'Verify your identity', bookings: 'All bookings', booking: 'Booking details', requests: 'All requests',
      request: 'Request details', providerPage: 'Provider page', servicePage: 'Service page', payments: 'Payments',
      documents: 'Documents page', setup: 'Activation steps', marketplace: 'Requests', visits: 'Your visits', visit: 'Visit details',
      services: 'Your services', wallet: 'Wallet', availability: 'Working hours', notifications: 'Notifications', messages: 'Messages',
      editRequest: 'Edit the details yourself', upload: 'Upload', replace: 'Replace', applyService: 'Apply for this service',
      newRequest: 'New request', reviews: 'Reviews', dashboard: 'Home', assessments: 'Interviews and assessments',
    },
    emergency: {
      text: 'This may be an emergency. If it is serious, call the ambulance on **123** now and do not wait. If it is not an emergency, tell me more and I will help.',
      title: 'Emergency? Call the ambulance', call: 'Call 123',
    },
    errors: {
      generic: 'Something went wrong while preparing the answer. Please try again shortly.',
      busy: 'I am still answering your previous message. One moment.',
      unavailable: 'The assistant is not available right now.',
      timeout: 'The answer took too long. Please try again.',
    },
    free: 'Free', egp: 'EGP',
  },
};

const pick = (locale) => (locale === 'en' ? TEXT.en : TEXT.ar);

/** t(locale, 'done.directRequest', { name }) */
function t(locale, path, vars) {
  const value = path.split('.').reduce((node, key) => (node && typeof node === 'object' ? node[key] : undefined), pick(locale));
  if (typeof value !== 'string') return path.split('.').pop();
  return vars ? value.replace(/\{(\w+)\}/g, (_, key) => (vars[key] ?? '')) : value;
}

// Arabic text with Western digits (4:00 م، 350 ج.م.), the same as the provider pages
const intlLocale = (locale) => (locale === 'en' ? 'en-EG' : 'ar-EG-u-nu-latn');

// "5:30 م" / "5:30 PM" never breaks between the time and its period on a narrow card
const keepPeriod = (text) => text.replace(/\s(?=(?:ص|م|AM|PM)$)/u, '\u00A0');

/** "الخميس 18 ديسمبر، 4:00 م" in Egypt time. */
function formatWhen(value, locale) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return keepPeriod(new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit',
  }).format(date));
}

function formatDay(value, locale) {
  const date = new Date(value);
  return new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long' }).format(date);
}

function formatTime(value, locale) {
  return keepPeriod(new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' }).format(new Date(value)));
}

function formatMoney(amount, locale, currency = 'EGP') {
  if (!Number.isFinite(Number(amount))) return '';
  if (Number(amount) === 0) return t(locale, 'free');
  try {
    return new Intl.NumberFormat(intlLocale(locale), { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(amount));
  } catch {
    return `${Number(amount)} ${t(locale, 'egp')}`;
  }
}

/** The service / profession name in the interface language. */
const nameOf = (item, locale) => (item ? (locale === 'en' ? item.nameEn || item.nameAr : item.nameAr || item.nameEn) || '' : '');

const placeOf = (governorate, city, locale) =>
  [city, governorate ? governorateName(governorate, locale) || governorate : null].filter(Boolean).join(locale === 'en' ? ', ' : '، ');

module.exports = { t, formatWhen, formatDay, formatTime, formatMoney, nameOf, placeOf, intlLocale };
