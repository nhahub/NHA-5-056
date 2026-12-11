const root = '/images/landing/editorial';
export const EDITORIAL_IMAGES = {
  carousel: ['life', 'confidence', 'home-nursing', 'companionship'].map(name => `${root}/${name}.webp`),
  services: ['physiotherapy', 'nursing', 'speech'].map(name => `${root}/${name}.webp`),
  specialists: `${root}/specialists.webp`,
};
// Demonstration values only. Replace with verified metrics before publication.
export const LANDING_STATS = [
  { value: 50, suffix: '+', ar: 'متخصص', en: 'Care professionals' },
  { value: 200, suffix: '+', ar: 'زيارة منزلية', en: 'Home visits' },
  { value: 1000, suffix: '+', ar: 'مستفيد', en: 'People supported' },
  { value: 98, suffix: '%', ar: 'رضا العملاء', en: 'Patient satisfaction' },
];
export const EDITORIAL_COPY = {
  ar: {
    carousel: 'لحظات من الرعاية', prev: 'الصورة السابقة', next: 'الصورة التالية', pause: 'إيقاف العرض', play: 'تشغيل العرض', slide: 'الصورة',
    alts: ['زوجان يستمتعان بوقتهما في الحديقة', 'سيدة تستمتع بالهواء الطلق', 'ممرضة تساعد سيدة في المنزل', 'ممرضة تتبادل الابتسامة مع سيدة'],
    demo: 'أرقام توضيحية قابلة للتعديل — ليست إحصاءات فعلية', stats: 'أرقام توضيحية', catalog: 'استكشف الخدمات المتاحة',
    services: [['العلاج الطبيعي', 'جلسات تساعدك على استعادة الحركة في راحة منزلك.'], ['التمريض المنزلي', 'رعاية تمريضية تناسب احتياجاتك اليومية.'], ['جلسات التخاطب لذوي الهمم', 'دعم مهارات التواصل واللغة بخطوات تناسب كل حالة.']],
    teamLabel: 'فريق الرعاية', teamTitle: 'متخصصون في الرعاية، أقرب إليك.', teamBody: 'تعرّف على المتخصصين في العلاج الطبيعي والتمريض والتخاطب، واختر من يناسب احتياجاتك.', teamCta: 'تعرّف على المتخصصين',
  },
  en: {
    carousel: 'Moments of care', prev: 'Previous image', next: 'Next image', pause: 'Pause slideshow', play: 'Play slideshow', slide: 'Image',
    alts: ['Older couple enjoying a garden', 'Woman enjoying the outdoors', 'Nurse assisting a woman at home', 'Nurse sharing a smile with a patient'],
    demo: 'Illustrative figures — not actual statistics', stats: 'Illustrative figures', catalog: 'Explore available services',
    services: [['Physiotherapy', 'Support your mobility in the comfort of your home.'], ['Home nursing', 'Nursing care that fits your everyday needs.'], ['Speech and language therapy', 'Individual support for communication and language skills.']],
    teamLabel: 'Our care team', teamTitle: 'Specialists in care, closer to you.', teamBody: 'Meet professionals in physiotherapy, nursing and speech therapy, and find the right support for your needs.', teamCta: 'Meet the specialists',
  },
};
export const editorialCopy = locale => EDITORIAL_COPY[locale?.startsWith('ar') ? 'ar' : 'en'];
