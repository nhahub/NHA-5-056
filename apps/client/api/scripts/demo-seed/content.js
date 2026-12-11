// The fixed content of the demo world: places, people, services and the words they use. build.js turns it into
// documents. Everything here is invented for development and demos: no real person, address or phone number.

// Governorate key (utils/governorates.js), its English name (what a patient profile stores) and areas with a rough
// centre point [longitude, latitude] so "nearest" can measure distance.
const PLACES = [
  { key: 'cairo', en: 'Cairo', areas: [['مدينة نصر', 31.34, 30.06], ['مصر الجديدة', 31.33, 30.09], ['المعادي', 31.26, 29.96], ['الزمالك', 31.22, 30.06], ['التجمع الخامس', 31.47, 30.01]] },
  { key: 'giza', en: 'Giza', areas: [['الدقي', 31.21, 30.04], ['المهندسين', 31.2, 30.06], ['الهرم', 31.15, 29.99], ['الشيخ زايد', 30.98, 30.04], ['6 أكتوبر', 30.93, 29.97]] },
  { key: 'alexandria', en: 'Alexandria', areas: [['سموحة', 29.95, 31.21], ['سيدي جابر', 29.94, 31.22], ['ميامي', 30.01, 31.27], ['العجمي', 29.78, 31.1], ['محرم بك', 29.91, 31.19]] },
  { key: 'qalyubia', en: 'Qalyubia', areas: [['بنها', 31.18, 30.46], ['شبرا الخيمة', 31.24, 30.13]] },
  { key: 'dakahlia', en: 'Dakahlia', areas: [['المنصورة', 31.38, 31.04], ['طلخا', 31.37, 31.05]] },
  { key: 'sharqia', en: 'Sharqia', areas: [['الزقازيق', 31.5, 30.59], ['العاشر من رمضان', 31.74, 30.3]] },
  { key: 'gharbia', en: 'Gharbia', areas: [['طنطا', 31.0, 30.79], ['المحلة الكبرى', 31.17, 30.97]] },
  { key: 'monufia', en: 'Monufia', areas: [['شبين الكوم', 31.01, 30.55], ['منوف', 30.93, 30.46]] },
];

const STREETS = ['شارع عباس العقاد', 'شارع مصطفى النحاس', 'شارع التحرير', 'شارع الجمهورية', 'شارع النصر', 'شارع 9', 'شارع البحر', 'شارع الجيش', 'شارع الثورة', 'شارع المحطة', 'شارع النيل', 'شارع السلام'];
const LANDMARKS = ['جنب صيدلية العزبي', 'قدام مدرسة الصفا', 'ورا الجامع الكبير', 'جنب بنك مصر', 'قصاد محطة البنزين', 'فوق سوبر ماركت الرحمة', 'جنب كافيه بيانكو'];

// Categories of the catalog (servicecategories)
const CATEGORIES = [
  { code: 'home-nursing', nameAr: 'التمريض المنزلي', nameEn: 'Home nursing', descriptionAr: 'ممرضين وممرضات معتمدين يزوروك في البيت.', descriptionEn: 'Certified nurses who visit you at home.', icon: 'stethoscope', displayOrder: 1 },
  { code: 'physiotherapy', nameAr: 'العلاج الطبيعي', nameEn: 'Physiotherapy', descriptionAr: 'جلسات علاج طبيعي وتأهيل في البيت.', descriptionEn: 'Physiotherapy and rehabilitation sessions at home.', icon: 'activity', displayOrder: 2 },
  { code: 'elderly-care', nameAr: 'رعاية كبار السن', nameEn: 'Elderly care', descriptionAr: 'رعاية ومتابعة لكبار السن في بيوتهم.', descriptionEn: 'Care and follow-up for older people in their homes.', icon: 'heart-handshake', displayOrder: 3 },
  { code: 'lab-samples', nameAr: 'التحاليل وسحب العينات', nameEn: 'Lab samples', descriptionAr: 'سحب عينات في البيت وتوصيلها للمعمل.', descriptionEn: 'Samples taken at home and delivered to the lab.', icon: 'test-tube', displayOrder: 4 },
  { code: 'mother-child', nameAr: 'رعاية الأم والطفل', nameEn: 'Mother and baby care', descriptionAr: 'متابعة الأم بعد الولادة ورعاية المولود.', descriptionEn: 'Post-birth follow-up for mothers and newborn care.', icon: 'baby', displayOrder: 5 },
];

const MAIN_GOVERNORATES = ['cairo', 'giza', 'alexandria', 'qalyubia', 'dakahlia', 'sharqia', 'gharbia', 'monufia'];

// Catalog services. profession: who may offer it. image: a picture shipped with the Client Web (public/images).
const SERVICES = [
  { code: 'home-nursing-visit', category: 'home-nursing', profession: 'nurse', nameAr: 'زيارة تمريض منزلية', nameEn: 'Home nursing visit', shortAr: 'ممرض أو ممرضة يزوروك لمتابعة الحالة والعلامات الحيوية والأدوية.', shortEn: 'A nurse visits to check on you, your vital signs and your medicines.', price: 250, unit: 'visit', minutes: 60, image: 'landing/service-nursing.webp', featured: true },
  { code: 'wound-dressing', category: 'home-nursing', profession: 'nurse', nameAr: 'غيار على الجروح', nameEn: 'Wound dressing', shortAr: 'تنظيف الجرح وتغيير الضمادة بأدوات معقمة ومتابعة علامات الالتهاب.', shortEn: 'Wound cleaning and a fresh dressing with sterile tools, watching for infection.', price: 200, unit: 'visit', minutes: 45, featured: true },
  { code: 'home-injections', category: 'home-nursing', profession: 'nurse', nameAr: 'حقن في البيت', nameEn: 'Injections at home', shortAr: 'حقن عضل أو وريد حسب الروشتة، بأدوات جديدة.', shortEn: 'Muscle or vein injections as prescribed, with new equipment.', price: 120, unit: 'visit', minutes: 20 },
  { code: 'iv-cannula-drip', category: 'home-nursing', profession: 'nurse', nameAr: 'تركيب كانيولا ومحاليل', nameEn: 'Cannula and IV drip', shortAr: 'تركيب كانيولا وتعليق محاليل أو مضاد حيوي وريدي ومتابعة لحد ما يخلص.', shortEn: 'A cannula and an IV drip or antibiotic, watched until it is done.', price: 300, unit: 'visit', minutes: 60 },
  { code: 'vital-signs-check', category: 'home-nursing', profession: 'nurse', nameAr: 'قياس الضغط والسكر والعلامات الحيوية', nameEn: 'Blood pressure, sugar and vital signs', shortAr: 'قياس الضغط والسكر والحرارة والأكسجين وتسجيلهم لطبيبك.', shortEn: 'Blood pressure, sugar, temperature and oxygen, written down for your doctor.', price: 100, unit: 'visit', minutes: 20, image: 'landing/service-doctor-visit.webp' },
  { code: 'urinary-catheter-care', category: 'home-nursing', profession: 'nurse', nameAr: 'تركيب ومتابعة القسطرة البولية', nameEn: 'Urinary catheter care', shortAr: 'تركيب أو تغيير القسطرة البولية ومتابعتها بطريقة معقمة.', shortEn: 'Fitting or changing a urinary catheter and looking after it, sterile.', price: 350, unit: 'visit', minutes: 45 },
  { code: 'post-surgery-nursing', category: 'home-nursing', profession: 'nurse', nameAr: 'رعاية بعد العمليات', nameEn: 'Post-surgery nursing', shortAr: 'متابعة الجرح والأدوية والعلامات الحيوية بعد الخروج من المستشفى.', shortEn: 'Wound, medicine and vital-sign follow-up after leaving hospital.', price: 400, unit: 'visit', minutes: 60 },
  { code: 'home-blood-sample', category: 'lab-samples', profession: 'nurse', nameAr: 'سحب عينة دم في البيت', nameEn: 'Blood sample at home', shortAr: 'سحب العينة في البيت وتوصيلها للمعمل اللي تختاره.', shortEn: 'The sample is taken at home and delivered to the lab you choose.', price: 150, unit: 'visit', minutes: 20, image: 'landing/service-laboratory.webp' },
  { code: 'elderly-care-hourly', category: 'elderly-care', profession: 'nurse', nameAr: 'رعاية كبار السن بالساعة', nameEn: 'Hourly elderly care', shortAr: 'مرافق تمريض يساعد في الأكل والأدوية والحركة والنظافة الشخصية.', shortEn: 'A nursing companion helps with meals, medicines, moving and hygiene.', price: 120, unit: 'hour', minutes: 240, image: 'landing/intro-elderly-care.webp', featured: true },
  { code: 'newborn-care', category: 'mother-child', profession: 'nurse', nameAr: 'رعاية حديثي الولادة', nameEn: 'Newborn care', shortAr: 'متابعة المولود والرضاعة والسرة، ونصايح للأم في أول أسابيع.', shortEn: 'Baby, feeding and cord care, with advice for the first weeks.', price: 300, unit: 'visit', minutes: 90 },
  { code: 'physio-home-session', category: 'physiotherapy', profession: 'physiotherapist', nameAr: 'جلسة علاج طبيعي منزلية', nameEn: 'Home physiotherapy session', shortAr: 'تقييم الحالة وجلسة علاج طبيعي كاملة في البيت مع تمارين للمتابعة.', shortEn: 'An assessment and a full physiotherapy session at home, with exercises to follow.', price: 350, unit: 'session', minutes: 60, image: 'landing/service-physiotherapy.webp', featured: true },
  { code: 'knee-rehab', category: 'physiotherapy', profession: 'physiotherapist', nameAr: 'تأهيل الركبة', nameEn: 'Knee rehabilitation', shortAr: 'تأهيل بعد إصابة أو عملية في الركبة لاستعادة الحركة والقوة.', shortEn: 'Rehabilitation after a knee injury or operation to restore movement and strength.', price: 400, unit: 'session', minutes: 60 },
  { code: 'back-neck-therapy', category: 'physiotherapy', profession: 'physiotherapist', nameAr: 'علاج آلام الظهر والرقبة', nameEn: 'Back and neck pain therapy', shortAr: 'علاج الانزلاق الغضروفي وآلام الظهر والرقبة بالتمارين والعلاج اليدوي.', shortEn: 'Disc, back and neck pain treated with exercise and manual therapy.', price: 350, unit: 'session', minutes: 60 },
  { code: 'stroke-rehab', category: 'physiotherapy', profession: 'physiotherapist', nameAr: 'تأهيل ما بعد الجلطة', nameEn: 'Stroke rehabilitation', shortAr: 'برنامج تأهيل تدريجي للحركة والتوازن بعد الجلطة.', shortEn: 'A gradual programme for movement and balance after a stroke.', price: 450, unit: 'session', minutes: 60 },
  { code: 'elderly-mobility', category: 'elderly-care', profession: 'physiotherapist', nameAr: 'تمارين الحركة والتوازن لكبار السن', nameEn: 'Mobility and balance for older people', shortAr: 'تمارين آمنة تقلل خطر الوقوع وتحافظ على الحركة.', shortEn: 'Safe exercises that lower the risk of falls and keep you moving.', price: 300, unit: 'session', minutes: 45 },
  // A draft: only the admin sees it
  { code: 'chest-physiotherapy', category: 'physiotherapy', profession: 'physiotherapist', nameAr: 'علاج طبيعي للصدر', nameEn: 'Chest physiotherapy', shortAr: 'تمارين تنفس وتسليك للصدر.', shortEn: 'Breathing exercises and chest clearance.', price: 350, unit: 'session', minutes: 45, status: 'draft' },
];

const PROFESSIONS = [
  { code: 'nurse', name: 'Nurse', nameAr: 'ممرض', nameEn: 'Nurse', requiredDocumentTypes: ['national_id', 'degree', 'license', 'syndicate_card', 'bls', 'experience'] },
  { code: 'physiotherapist', name: 'Physical Therapist', nameAr: 'أخصائي علاج طبيعي', nameEn: 'Physiotherapist', requiredDocumentTypes: ['national_id', 'degree', 'internship', 'license', 'syndicate_card', 'experience'] },
];

// state: approved (default) | submitted | under_review (not approved yet) | suspended (account off)
// open: false = turned off new requests
const PROVIDERS = [
  { name: 'سارة محمود', profession: 'nurse', years: 9, places: [['alexandria', 'سموحة'], ['alexandria', 'سيدي جابر']] },
  { name: 'هدى سعيد', profession: 'nurse', years: 6, places: [['cairo', 'مدينة نصر'], ['cairo', 'مصر الجديدة']] },
  { name: 'منة الله يحيى', profession: 'nurse', years: 4, places: [['giza', 'الدقي'], ['giza', 'المهندسين'], ['cairo', 'الزمالك']] },
  { name: 'مروة عبد الحميد', profession: 'nurse', years: 12, places: [['cairo', 'المعادي'], ['cairo', 'التجمع الخامس']] },
  { name: 'رحاب فوزي', profession: 'nurse', years: 15, places: [['alexandria', 'ميامي'], ['alexandria', 'محرم بك']] },
  { name: 'نورهان أشرف', profession: 'nurse', years: 3, places: [['giza', 'الهرم'], ['giza', '6 أكتوبر']] },
  { name: 'أسماء جلال', profession: 'nurse', years: 7, places: [['dakahlia', 'المنصورة'], ['dakahlia', 'طلخا']] },
  { name: 'هبة عز الدين', profession: 'nurse', years: 10, places: [['qalyubia', 'بنها'], ['qalyubia', 'شبرا الخيمة'], ['monufia', 'شبين الكوم']] },
  { name: 'دينا مجدي', profession: 'nurse', years: 5, places: [['gharbia', 'طنطا']], open: false },
  { name: 'شيماء النجار', profession: 'nurse', years: 8, places: [['sharqia', 'الزقازيق'], ['sharqia', 'العاشر من رمضان']] },
  { name: 'محمد ربيع', profession: 'nurse', years: 11, places: [['cairo', 'مدينة نصر'], ['cairo', 'التجمع الخامس']] },
  { name: 'أحمد سمير', profession: 'nurse', years: 6, places: [['giza', 'الشيخ زايد'], ['giza', '6 أكتوبر'], ['giza', 'المهندسين']] },
  { name: 'إسلام عبد الفتاح', profession: 'nurse', years: 2, places: [['monufia', 'شبين الكوم']], state: 'under_review' },
  { name: 'مينا جرجس', profession: 'nurse', years: 9, places: [['alexandria', 'العجمي'], ['alexandria', 'سموحة']] },
  { name: 'عمرو حلمي', profession: 'nurse', years: 5, places: [['gharbia', 'المحلة الكبرى'], ['gharbia', 'طنطا']], state: 'suspended' },
  { name: 'د. يوسف هاني', profession: 'physiotherapist', years: 12, places: [['alexandria', 'سموحة'], ['alexandria', 'ميامي']] },
  { name: 'د. مي عادل', profession: 'physiotherapist', years: 8, places: [['cairo', 'مصر الجديدة'], ['cairo', 'مدينة نصر']] },
  { name: 'د. محمود الشريف', profession: 'physiotherapist', years: 17, places: [['giza', 'الدقي'], ['giza', 'المهندسين'], ['cairo', 'الزمالك']] },
  { name: 'د. نور خالد', profession: 'physiotherapist', years: 5, places: [['cairo', 'المعادي'], ['cairo', 'التجمع الخامس']] },
  { name: 'د. ريم أسامة', profession: 'physiotherapist', years: 7, places: [['dakahlia', 'المنصورة']] },
  { name: 'د. عمر الفاروق', profession: 'physiotherapist', years: 10, places: [['qalyubia', 'بنها'], ['qalyubia', 'شبرا الخيمة'], ['monufia', 'شبين الكوم']] },
  { name: 'د. هاني بدوي', profession: 'physiotherapist', years: 20, places: [['giza', 'الهرم'], ['giza', 'الشيخ زايد']], open: false },
  { name: 'د. سلمى رفعت', profession: 'physiotherapist', years: 6, places: [['alexandria', 'سيدي جابر'], ['alexandria', 'العجمي']] },
  { name: 'د. باسم ناجي', profession: 'physiotherapist', years: 3, places: [['sharqia', 'الزقازيق']], state: 'submitted' },
  { name: 'د. إنجي ماهر', profession: 'physiotherapist', years: 4, places: [['monufia', 'شبين الكوم'], ['monufia', 'منوف']], state: 'submitted' },
  { name: 'د. طارق السعدني', profession: 'physiotherapist', years: 14, places: [['gharbia', 'طنطا'], ['sharqia', 'الزقازيق']] },
];

const BIOS = {
  nurse: [
    'ممرض/ة بخبرة في التمريض المنزلي ومتابعة الحالات المزمنة، وبحب أشرح لكل أسرة إزاي تهتم بمريضها بين الزيارات.',
    'خبرة في رعاية الجروح والحقن والمحاليل في البيت، وبلتزم بالتعقيم الكامل في كل زيارة.',
    'اشتغلت في الرعاية المركزة سنين، ودلوقتي بقدم رعاية تمريضية منزلية هادية ومنظمة.',
    'متخصص/ة في رعاية كبار السن ومرضى السكر والضغط ومتابعة الأدوية.',
  ],
  physiotherapist: [
    'أخصائي علاج طبيعي، شغلي مركز على تأهيل العظام والمفاصل بعد الإصابات والعمليات.',
    'خبرة في تأهيل ما بعد الجلطات والإصابات العصبية، وبعمل برنامج تمارين يناسب البيت.',
    'بعالج آلام الظهر والرقبة والانزلاق الغضروفي بالتمارين والعلاج اليدوي.',
    'بشتغل مع كبار السن على الحركة والتوازن وتقليل خطر الوقوع.',
  ],
};

const DEGREES = {
  nurse: [['بكالوريوس التمريض', 'جامعة الإسكندرية'], ['بكالوريوس التمريض', 'جامعة القاهرة'], ['دبلوم التمريض الفني', 'معهد التمريض بطنطا'], ['بكالوريوس التمريض', 'جامعة المنصورة']],
  physiotherapist: [['بكالوريوس العلاج الطبيعي', 'جامعة القاهرة'], ['بكالوريوس العلاج الطبيعي', 'جامعة بني سويف'], ['ماجستير العلاج الطبيعي للعظام', 'جامعة القاهرة'], ['بكالوريوس العلاج الطبيعي', 'جامعة كفر الشيخ']],
};

// Weekly hours (Cairo time). An empty list = available any time.
const SCHEDULES = [
  [['saturday', '09:00', '21:00'], ['sunday', '09:00', '21:00'], ['monday', '09:00', '21:00'], ['tuesday', '09:00', '21:00'], ['wednesday', '09:00', '21:00'], ['thursday', '09:00', '17:00']],
  [['sunday', '10:00', '22:00'], ['monday', '10:00', '22:00'], ['tuesday', '10:00', '22:00'], ['wednesday', '10:00', '22:00'], ['thursday', '10:00', '22:00']],
  [],
  [['saturday', '08:00', '20:00'], ['sunday', '08:00', '20:00'], ['monday', '08:00', '20:00'], ['wednesday', '08:00', '20:00'], ['thursday', '08:00', '20:00'], ['friday', '14:00', '22:00']],
];

// gender, birth year, place [governorate key, area], health template (see HEALTH), state: verified | none | suspended
const PATIENTS = [
  { name: 'سلمى حسن', gender: 'female', born: 1990, place: ['cairo', 'مدينة نصر'], health: 'mother' },
  { name: 'كريم فتحي', gender: 'male', born: 1985, place: ['giza', 'الدقي'], health: 'back' },
  { name: 'هدى محمود', gender: 'female', born: 1952, place: ['alexandria', 'سموحة'], health: 'diabetes' },
  { name: 'طارق علي', gender: 'male', born: 1979, place: ['cairo', 'المعادي'], health: 'knee' },
  { name: 'رانيا سامي', gender: 'female', born: 1995, place: ['giza', 'الهرم'], health: 'antibiotic' },
  { name: 'عمر نبيل', gender: 'male', born: 2001, place: ['dakahlia', 'المنصورة'], health: 'back' },
  { name: 'منى عبد الرحمن', gender: 'female', born: 1948, place: ['alexandria', 'ميامي'], health: 'bedridden' },
  { name: 'محمد عبد العزيز', gender: 'male', born: 1956, place: ['cairo', 'مصر الجديدة'], health: 'stroke' },
  { name: 'نادية فؤاد', gender: 'female', born: 1961, place: ['qalyubia', 'بنها'], health: 'diabetes' },
  { name: 'أحمد الشناوي', gender: 'male', born: 1970, place: ['gharbia', 'طنطا'], health: 'wound' },
  { name: 'إيمان شوقي', gender: 'female', born: 1993, place: ['giza', 'المهندسين'], health: 'mother' },
  { name: 'حسن الدسوقي', gender: 'male', born: 1944, place: ['alexandria', 'سيدي جابر'], health: 'stroke' },
  { name: 'دعاء مصطفى', gender: 'female', born: 1988, place: ['cairo', 'التجمع الخامس'], health: 'knee' },
  { name: 'مصطفى كمال', gender: 'male', born: 1966, place: ['sharqia', 'الزقازيق'], health: 'wound' },
  { name: 'ياسمين عادل', gender: 'female', born: 1998, place: ['cairo', 'الزمالك'], health: 'antibiotic' },
  { name: 'يوسف شريف', gender: 'male', born: 1983, place: ['giza', 'الشيخ زايد'], health: 'back' },
  { name: 'فاطمة الزهراء علي', gender: 'female', born: 1950, place: ['dakahlia', 'طلخا'], health: 'bedridden' },
  { name: 'إبراهيم عبد الله', gender: 'male', born: 1958, place: ['alexandria', 'العجمي'], health: 'diabetes' },
  { name: 'سعاد إبراهيم', gender: 'female', born: 1946, place: ['cairo', 'مدينة نصر'], health: 'elderly' },
  { name: 'سامح نصر', gender: 'male', born: 1975, place: ['qalyubia', 'شبرا الخيمة'], health: 'knee' },
  { name: 'مريم وليد', gender: 'female', born: 1996, place: ['alexandria', 'سموحة'], health: 'mother' },
  { name: 'خالد عثمان', gender: 'male', born: 1962, place: ['monufia', 'شبين الكوم'], health: 'elderly' },
  { name: 'نهى جمال', gender: 'female', born: 1987, place: ['cairo', 'مصر الجديدة'], health: 'back' },
  { name: 'عادل البنا', gender: 'male', born: 1949, place: ['giza', 'الدقي'], health: 'stroke' },
  { name: 'عفاف سليمان', gender: 'female', born: 1955, place: ['gharbia', 'المحلة الكبرى'], health: 'diabetes' },
  { name: 'وليد حمدي', gender: 'male', born: 1991, place: ['sharqia', 'العاشر من رمضان'], health: 'antibiotic' },
  { name: 'شيماء رضا', gender: 'female', born: 1984, place: ['alexandria', 'محرم بك'], health: 'wound' },
  { name: 'أشرف السيد', gender: 'male', born: 1968, place: ['cairo', 'المعادي'], health: 'elderly' },
  { name: 'آية خالد', gender: 'female', born: 2000, place: ['giza', '6 أكتوبر'], health: 'empty', state: 'none' },
  { name: 'شريف زكي', gender: 'male', born: 1980, place: ['dakahlia', 'المنصورة'], health: 'empty', state: 'none', partial: true },
  { name: 'ليلى منصور', gender: 'female', born: 1972, place: ['cairo', 'الزمالك'], health: 'knee', state: 'suspended' },
  { name: 'محمود رشدي', gender: 'male', born: 1959, place: ['alexandria', 'ميامي'], health: 'elderly' },
];

const RELATIONS = ['ابن', 'ابنة', 'زوجة', 'زوج', 'أخ', 'أخت', 'جار'];
const CONTACT_NAMES = ['أحمد', 'منى', 'محمد', 'سارة', 'علي', 'نهى', 'حسام', 'رحمة', 'مازن', 'دينا'];

// Private medical information. careNeeds use the codes of config/patientCare.js.
const HEALTH = {
  diabetes: { careNeeds: ['vital_signs', 'medication_management', 'chronic_followup'], chronicDiseases: ['سكر من النوع التاني', 'ضغط مرتفع'], medications: ['ميتفورمين 500 مجم مرتين في اليوم', 'أملوديبين 5 مجم مرة في اليوم'], none: { allergies: true, surgeries: true }, mobility: { level: 'independent' }, currentProblems: 'السكر بيعلى بالليل ومحتاجين متابعة منتظمة.' },
  knee: { careNeeds: ['post_surgery', 'physiotherapy', 'mobility_support'], surgeries: ['تغيير مفصل الركبة اليمين'], allergies: ['البنسلين'], medications: ['مسكن عند اللزوم', 'مضاد تجلط لمدة شهر'], none: { chronicDiseases: true }, mobility: { level: 'needs_help', notes: 'بيمشي بالمشاية جوه البيت.' }, currentProblems: 'ألم وتيبس في الركبة بعد العملية بأسبوعين.' },
  stroke: { careNeeds: ['neuro_rehab', 'physiotherapy', 'mobility_support'], conditions: ['جلطة دماغية من 4 شهور أثرت على الجنب الشمال'], chronicDiseases: ['ضغط مرتفع'], medications: ['أسبرين 75 مجم', 'أتورفاستاتين 20 مجم'], none: { allergies: true }, mobility: { level: 'wheelchair', notes: 'بيقف بمساعدة لمدة قصيرة.' }, specialCareNeeds: 'محتاج مساعدة في النقل من السرير للكرسي.' },
  wound: { careNeeds: ['wound_care', 'chronic_followup'], chronicDiseases: ['سكر من النوع التاني'], conditions: ['جرح قدم سكري في الرجل اليمين'], medications: ['أنسولين قبل الأكل', 'مضاد حيوي بالفم'], none: { allergies: true, surgeries: true }, mobility: { level: 'needs_help' }, currentProblems: 'الجرح محتاج غيار يومي تقريبًا.' },
  mother: { careNeeds: ['mother_baby'], conditions: ['ولادة قيصرية من أسبوعين'], medications: ['حديد وكالسيوم'], none: { allergies: true, chronicDiseases: true }, surgeries: ['ولادة قيصرية'], mobility: { level: 'independent' }, specialCareNeeds: 'محتاجة مساعدة في الرضاعة ورعاية السرة للمولود.' },
  back: { careNeeds: ['physiotherapy'], conditions: ['انزلاق غضروفي في الفقرات القطنية'], medications: ['مرخي عضلات عند اللزوم'], none: { allergies: true, chronicDiseases: true, surgeries: true }, mobility: { level: 'independent' }, currentProblems: 'ألم أسفل الظهر بيزيد مع القعدة الطويلة.' },
  bedridden: { careNeeds: ['elderly_care', 'catheter_tubes', 'wound_care'], chronicDiseases: ['زهايمر', 'ضغط مرتفع'], conditions: ['قرحة فراش بسيطة في الظهر'], medications: ['دونيبيزيل 10 مجم', 'أملوديبين 5 مجم'], none: { allergies: true }, mobility: { level: 'bedridden', notes: 'محتاجة تغيير وضع كل ساعتين.' }, specialCareNeeds: 'قسطرة بولية بتتغير كل شهر.' },
  antibiotic: { careNeeds: ['injections_iv'], conditions: ['التهاب رئوي بيتعالج في البيت'], allergies: ['أدوية السلفا'], medications: ['سيفترياكسون وريد لمدة 7 أيام'], none: { chronicDiseases: true, surgeries: true }, mobility: { level: 'independent' } },
  elderly: { careNeeds: ['elderly_care', 'vital_signs', 'medication_management'], chronicDiseases: ['ضغط مرتفع', 'خشونة في الركبتين'], medications: ['بيسوبرولول 5 مجم', 'كالسيوم وفيتامين د'], none: { allergies: true, surgeries: true }, mobility: { level: 'needs_help', notes: 'بيستخدم عكاز.' }, currentProblems: 'دوخة خفيفة الصبح.' },
};

// The services each kind of patient usually books, most likely first
const SERVICE_PICKS = {
  diabetes: ['vital-signs-check', 'home-nursing-visit', 'home-blood-sample', 'home-injections'],
  knee: ['knee-rehab', 'physio-home-session', 'post-surgery-nursing', 'wound-dressing'],
  stroke: ['stroke-rehab', 'physio-home-session', 'elderly-mobility', 'home-nursing-visit'],
  wound: ['wound-dressing', 'home-nursing-visit', 'home-blood-sample'],
  mother: ['newborn-care', 'home-nursing-visit', 'home-injections'],
  back: ['back-neck-therapy', 'physio-home-session'],
  bedridden: ['urinary-catheter-care', 'wound-dressing', 'elderly-care-hourly', 'home-nursing-visit'],
  antibiotic: ['iv-cannula-drip', 'home-injections', 'home-blood-sample'],
  elderly: ['elderly-care-hourly', 'vital-signs-check', 'elderly-mobility', 'home-nursing-visit'],
  empty: ['home-blood-sample', 'vital-signs-check', 'physio-home-session'],
};

// What a patient writes in a request, per service
const REQUEST_TEXT = {
  'home-nursing-visit': 'محتاجين زيارة تمريض لمتابعة الحالة والضغط والسكر وترتيب الأدوية.',
  'wound-dressing': 'محتاج غيار على جرح بشكل منتظم، الجرح بقاله أسبوعين.',
  'home-injections': 'محتاجة حد يدي حقن عضل حسب الروشتة لمدة أسبوع.',
  'iv-cannula-drip': 'الدكتور كتب مضاد حيوي وريد، محتاجين تركيب كانيولا ومتابعة المحلول.',
  'vital-signs-check': 'عايزين قياس ضغط وسكر وتسجيلهم قبل ميعاد الدكتور.',
  'urinary-catheter-care': 'محتاجين تغيير القسطرة البولية لوالدتي في البيت.',
  'post-surgery-nursing': 'خرجنا من المستشفى بعد عملية ومحتاجين متابعة الجرح والأدوية.',
  'home-blood-sample': 'محتاج سحب عينة دم لتحاليل صورة دم كاملة ووظائف كلى.',
  'elderly-care-hourly': 'محتاجين حد يقعد مع والدي كام ساعة يساعده في الأكل والأدوية.',
  'newborn-care': 'أول بيبي ومحتاجين حد يساعدنا في الرضاعة ورعاية السرة.',
  'physio-home-session': 'محتاج جلسة علاج طبيعي في البيت وتقييم الحالة.',
  'knee-rehab': 'عملت عملية في الركبة ومحتاج تأهيل في البيت.',
  'back-neck-therapy': 'عندي ألم في أسفل الظهر وانزلاق غضروفي ومحتاج جلسات.',
  'stroke-rehab': 'والدي عنده جلطة من كام شهر ومحتاج جلسات تأهيل في البيت.',
  'elderly-mobility': 'والدتي بتقع كتير ومحتاجين تمارين توازن.',
};

const REQUEST_NOTES = [
  'العمارة فيها أسانسير، الدور التالت.',
  'ياريت حد يكون عنده خبرة مع كبار السن.',
  'من فضلك كلمني قبل ما توصل بنص ساعة.',
  'في جراج قدام العمارة.',
  null,
  null,
];

const OFFER_MESSAGES = [
  'أقدر أجيلك في المعاد ده إن شاء الله، ومعايا كل الأدوات.',
  'عندي خبرة كبيرة في الحالة دي، وهكون عندك في المعاد.',
  'المعاد مناسب ليا، والسعر شامل المستلزمات الأساسية.',
  'أقدر أبدأ معاك من الزيارة دي ونحط خطة متابعة.',
  'موجود في منطقتك، وأقدر أوصل في الوقت بالظبط.',
];

const CHATS = [
  [['patient', 'السلام عليكم، العنوان واضح ولا محتاج وصف؟'], ['provider', 'وعليكم السلام، العنوان واضح الحمد لله. هكون عندك في المعاد.'], ['patient', 'تمام، في جراج قدام العمارة لو هتيجي بعربية.'], ['provider', 'شكرًا جدًا، لو في أي حاجة قبل الزيارة ابعت هنا.']],
  [['provider', 'مساء الخير، أنا في الطريق وهوصل خلال ربع ساعة.'], ['patient', 'تمام، مستنيينك.'], ['provider', 'وصلت تحت العمارة.'], ['patient', 'الدور الرابع شقة 12، الباب مفتوح.']],
  [['patient', 'هو محتاجين نجهز أي حاجة قبل الجلسة؟'], ['provider', 'ياريت فوطة نضيفة ومكان فاضي جنب السرير، والباقي عليا.'], ['patient', 'حاضر، وفي شوية تحاليل قديمة أوريهالك؟'], ['provider', 'أكيد، صوّرها وابعتها هنا أو جهزها وقت الزيارة.'], ['patient', 'تمام شكرًا.']],
  [['provider', 'الحمد لله الجلسة كانت كويسة. التمارين اللي شرحناها مرتين في اليوم.'], ['patient', 'إن شاء الله، شكرًا على مجهودك.'], ['provider', 'العفو، ولو حصل أي ألم غير طبيعي ابعتلي.']],
  [['patient', 'ممكن نأخر المعاد نص ساعة؟'], ['provider', 'مفيش مشكلة، هكون عندك على الساعة الجديدة.'], ['patient', 'متشكرين جدًا.']],
];

const REVIEWS = {
  5: ['شغل محترم جدًا والتزام بالمعاد، ربنا يباركلك.', 'من أحسن الناس اللي اتعاملت معاهم، ذوق ونضافة وخبرة.', 'شرح كل حاجة بالتفصيل وطمنا على الحالة. شكرًا جدًا.', 'جه في معاده بالظبط وإيده خفيفة.', 'خدمة ممتازة، أكيد هنكرر الحجز.', null],
  4: ['كويس جدًا، بس اتأخر ربع ساعة.', 'الخدمة كويسة والتعامل محترم.', 'شاطر وفاهم، كان ممكن يشرح التمارين أكتر شوية.', null],
  3: ['الخدمة عادية، مفيهاش حاجة مميزة.', 'اتأخر عن المعاد ومبلغناش.'],
  2: ['مكانش مستعد كويس وكان مستعجل.'],
  1: ['مجاش في المعاد وكلمنا متأخر جدًا.'],
};

const CANCEL_REASONS = {
  patient: ['المريض اتنقل المستشفى.', 'اتغير ميعاد الدكتور وهنحجز تاني.', 'حجزت بالغلط على يوم تاني.'],
  provider: ['ظرف طارئ، اعتذر جدًا.', 'مش هقدر أوصل المنطقة في المعاد ده.'],
};

const REPORTS = [
  { by: 'patient', category: 'missed_appointment', status: 'under_review', text: 'مقدم الخدمة مجاش في المعاد ومردش على التليفون، واضطرينا نحجز حد تاني.' },
  { by: 'patient', category: 'service_quality', status: 'resolved', outcome: 'warning_issued', text: 'الغيار مكانش معقم بالشكل الكافي والجرح احمر بعدها بيوم.' },
  { by: 'patient', category: 'unprofessional', status: 'submitted', text: 'كان بيتكلم في التليفون معظم وقت الجلسة ومركزش معانا.' },
  { by: 'provider', category: 'verbal_abuse', status: 'waiting_for_user', text: 'أحد أفراد الأسرة اتكلم معايا بأسلوب غير لائق وأنا بشتغل.' },
  { by: 'provider', category: 'booking_issue', status: 'rejected', text: 'العنوان المكتوب في الحجز مكانش صحيح وضيعت ساعة بدور.' },
  { by: 'provider', category: 'missed_appointment', status: 'closed', outcome: 'no_violation', text: 'وصلت في المعاد ومحدش فتح الباب ولا رد على التليفون.' },
  { by: 'patient', category: 'booking_issue', status: 'submitted', text: 'اتخصم مني فلوس الحجز مرتين في الدفع التجريبي.' },
  { by: 'provider', category: 'safety', status: 'under_review', text: 'في كلب كبير في الشقة ومكانش مربوط وطلبت يدخلوه أوضة.' },
];

module.exports = {
  PLACES,
  STREETS,
  LANDMARKS,
  CATEGORIES,
  MAIN_GOVERNORATES,
  SERVICES,
  PROFESSIONS,
  PROVIDERS,
  BIOS,
  DEGREES,
  SCHEDULES,
  PATIENTS,
  RELATIONS,
  CONTACT_NAMES,
  HEALTH,
  SERVICE_PICKS,
  REQUEST_TEXT,
  REQUEST_NOTES,
  OFFER_MESSAGES,
  CHATS,
  REVIEWS,
  CANCEL_REASONS,
  REPORTS,
};
