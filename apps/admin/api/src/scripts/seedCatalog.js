// PROPOSED CONTENT. Khaled reviews names, checklists, durations and prices before running. A licensed professional should review the checklists before real use.
// Creates the five starter services of the catalog (Step 13) if their code does not exist. Real reference data:
// it never overwrites or deletes anything (edit a service from the API afterwards). Needs the two professions.
// Run it yourself (after seed:professions):  npm run seed:catalog

const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const Profession = require('../models/professionModel');
const ServiceCatalog = require('../models/serviceCatalogModel');

loadEnv();

// All five: practical exam required, active, no eligibility rule. Prices are EGP (priceReference, SCHEMA.md 4.11).
const SERVICES = [
  {
    code: 'knee-treatment',
    profession: 'physiotherapist',
    nameAr: 'علاج الركبة',
    nameEn: 'Knee treatment',
    descriptionAr: 'تقييم وعلاج آلام وإصابات الركبة بجلسات علاج طبيعي في بيت المريض.',
    descriptionEn: 'Assessment and treatment of knee pain and injuries with home physiotherapy sessions.',
    durationOptions: [45, 60],
    priceReference: { min: 300, max: 800 },
    practicalChecklist: [
      'غسل اليدين وتجهيز أدوات الجلسة بشكل نظيف.',
      'التعريف بالنفس وشرح الجلسة للمريض وأخذ موافقته وتاريخه المرضي.',
      'فحص الركبة: مدى الحركة والتورّم ونقاط الألم.',
      'تنفيذ التمارين أو العلاج المناسب للحالة بطريقة صحيحة وآمنة.',
      'متابعة استجابة المريض أثناء الجلسة وإيقافها عند ظهور ألم غير طبيعي.',
      'شرح التمارين المنزلية وتعليمات المتابعة.',
    ],
    requirements: ['خبرة لا تقل عن سنة في علاج المفاصل.', 'الحضور بالأدوات والمستلزمات اللازمة للجلسة.'],
  },
  {
    code: 'back-neck-pain',
    profession: 'physiotherapist',
    nameAr: 'آلام أسفل الظهر والرقبة',
    nameEn: 'Lower back and neck pain',
    descriptionAr: 'تقييم وعلاج آلام أسفل الظهر والرقبة بجلسات علاج طبيعي في بيت المريض.',
    descriptionEn: 'Assessment and treatment of lower back and neck pain with home physiotherapy sessions.',
    durationOptions: [45, 60],
    priceReference: { min: 300, max: 800 },
    practicalChecklist: [
      'غسل اليدين وتجهيز أدوات الجلسة.',
      'أخذ التاريخ المرضي والتأكد من عدم وجود علامات خطر تستدعي تحويل المريض لطبيب.',
      'تقييم وضعية الجسم ومدى حركة العمود الفقري ونقاط الألم.',
      'تنفيذ تمارين الإطالة والتقوية أو العلاج اليدوي المناسب بطريقة آمنة.',
      'شرح وضعيات الجلوس والحركة الصحيحة للمريض.',
      'توضيح خطة المتابعة وتمارين المنزل.',
    ],
    requirements: ['خبرة لا تقل عن سنة في علاج آلام العمود الفقري.'],
  },
  {
    code: 'post-fracture-surgery-rehab',
    profession: 'physiotherapist',
    nameAr: 'تأهيل بعد الكسور والعمليات',
    nameEn: 'Rehabilitation after fractures and surgery',
    descriptionAr: 'برنامج تأهيل تدريجي بعد الكسور والعمليات الجراحية حسب تعليمات الطبيب المعالج.',
    descriptionEn: "A gradual rehabilitation program after fractures and surgery, following the treating doctor's instructions.",
    durationOptions: [60, 90],
    priceReference: { min: 400, max: 1000 },
    practicalChecklist: [
      'مراجعة تقرير الطبيب والتعليمات والقيود الخاصة بالحالة قبل البدء.',
      'فحص مكان الكسر أو الجراحة والتأكد من سلامة الجرح وعدم وجود تورّم أو التهاب غير طبيعي.',
      'تنفيذ تمارين تدريجية مناسبة لمرحلة التعافي.',
      'تدريب المريض على استخدام الأدوات المساعدة (عكاز أو مشّاية) بأمان.',
      'تسجيل تقدّم الحالة بعد الجلسة.',
      'شرح التمارين المنزلية وعلامات الخطر التي تستدعي التواصل مع الطبيب.',
    ],
    requirements: ['خبرة في التأهيل بعد الجراحة.', 'الالتزام بتعليمات الطبيب المعالج.'],
  },
  {
    code: 'home-injections-sampling',
    profession: 'nurse',
    nameAr: 'حقن وسحب عينات منزلي',
    nameEn: 'Home injections and blood sampling',
    descriptionAr: 'إعطاء الحقن وسحب عينات الدم في بيت المريض بأدوات معقمة وبالتزام كامل بإجراءات مكافحة العدوى.',
    descriptionEn: "Giving injections and drawing blood samples at the patient's home with sterile equipment and full infection control.",
    durationOptions: [15, 30],
    priceReference: { min: 80, max: 250 },
    practicalChecklist: [
      'غسل اليدين وارتداء القفازات.',
      'التأكد من هوية المريض ومن الدواء والجرعة حسب الروشتة.',
      'تجهيز الأدوات المعقمة وفحص صلاحيتها.',
      'تنفيذ الحقن أو سحب العينة بالطريقة الصحيحة وفي المكان المناسب.',
      'التخلص الآمن من الإبر والمخلفات الطبية.',
      'تسجيل الإجراء وتوضيح تعليمات ما بعد الحقن أو السحب.',
    ],
    requirements: ['شهادة BLS سارية.', 'الالتزام بالروشتة الطبية وعدم إعطاء أي دواء بدونها.'],
  },
  {
    code: 'wound-care-dressing',
    profession: 'nurse',
    nameAr: 'رعاية الجروح وتغيير الضمادات',
    nameEn: 'Wound care and dressing changes',
    descriptionAr: 'تنظيف الجروح وتغيير الضمادات في بيت المريض بأدوات معقمة.',
    descriptionEn: "Cleaning wounds and changing dressings at the patient's home with sterile equipment.",
    durationOptions: [30, 45],
    priceReference: { min: 120, max: 400 },
    practicalChecklist: [
      'غسل اليدين وارتداء القفازات والمستلزمات الوقائية.',
      'تقييم الجرح: الحجم واللون والإفرازات وعلامات الالتهاب.',
      'تنظيف الجرح بالطريقة المعقمة الصحيحة.',
      'اختيار الضماد المناسب ووضعه بطريقة صحيحة.',
      'التخلص الآمن من المخلفات الطبية.',
      'شرح العناية بالجرح وعلامات الخطر للمريض.',
    ],
    requirements: ['خبرة في التعامل مع الجروح.', 'الالتزام بالتعقيم الكامل.'],
  },
];

runWithDatabase('Seed', async () => {
  // mongoose.trusted: sanitizeFilter is on for scripts too (config/database.js), and this $in is ours
  const professions = await Profession.find({ code: mongoose.trusted({ $in: ['physiotherapist', 'nurse'] }) }).lean();
  const byCode = Object.fromEntries(professions.map((p) => [p.code, p._id]));
  if (!byCode.physiotherapist || !byCode.nurse) {
    console.log('Run npm run seed:professions first');
    process.exitCode = 1;
    return;
  }
  await ServiceCatalog.init(); // the unique index on code, before we insert

  for (const { profession, ...item } of SERVICES) {
    if (await ServiceCatalog.exists({ code: item.code })) {
      console.log(`${item.code}: already exists`);
      continue;
    }
    await ServiceCatalog.create({ ...item, professionIds: [byCode[profession]], requiresPracticalExam: true, isActive: true });
    console.log(`${item.code}: created (${profession})`);
  }
});
