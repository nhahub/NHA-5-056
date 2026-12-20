// The Arabic title and body of every notification the Admin API sends, by type and variant.
// Variables are written as {name}; services/notificationService.js fills them (a missing one becomes an empty string).
// The texts never contain staff names or staff-only notes (SCHEMA.md section 8).

module.exports = {
  report_updated: { default: { title: 'تحديث الشكوى', body: 'يوجد تحديث في الشكوى الخاصة بك. افتح تفاصيل الشكوى.', titleEn: 'Report updated', bodyEn: 'Your report has an update. Open the report details.' } },
  review_moderated: { default: { title: 'تحديث التقييم', body: 'تمت مراجعة حالة التقييم.', titleEn: 'Review updated', bodyEn: 'The review visibility has been updated.' } },
  application_decision: {
    approved: {
      title: 'تم قبول طلبك', titleEn:'Registration approved', bodyEn:'Your registration has been approved. Browse available services.',
      body: 'مبروك! تم توثيقك كمقدّم خدمة. تقدر دلوقتي تتصفح الخدمات المتاحة وتقدّم على اللي بتقدّمه.',
    },
    rejected: {
      title: 'تم رفض طلبك', titleEn:'Registration rejected', bodyEn:'Your registration was rejected. Review the application details.',
      body: 'تم رفض طلب انضمامك. السبب: {reason}. تقدر تقدّم من جديد في أي وقت.',
    },
  },
  document_rejected: {
    default: {
      title: 'تم رفض أحد مستنداتك',
      body: 'تم رفض مستند «{documentLabel}». السبب: {reason}. ارفع نسخة جديدة.',
      titleEn: 'Document Rejected',
      bodyEn: 'Your document "{documentLabelEn}" was rejected. Reason: {reason}. Please upload a replacement.',
    },
    service_document: {
      title: 'مستند مرفوض في طلب الخدمة',
      body: 'تم رفض مستند «{documentLabel}» في طلب خدمة «{serviceName}» (#{applicationIdShort}). السبب: {reason}. ارفع نسخة بديلة داخل نفس الطلب.',
      titleEn: 'Document Rejected — Replacement Required',
      bodyEn: 'Your document "{documentLabelEn}" for "{serviceNameEn}" (Application #{applicationIdShort}) was rejected. Reason: {reason}. Please upload a replacement in the same application.',
    },
  },
  assessment_scheduled: {
    interview: { title: 'تم تحديد موعد المقابلة', body: 'موعد المقابلة: {when}. {where}',titleEn:'Interview scheduled',bodyEn:'Interview: {whenEn}. Open your registration for details.' },
    exam: {
      title: 'تم تحديد موعد التقييم العملي',
      body: 'موعد التقييم العملي{forService}: {when}. {where}',
      titleEn: 'Practical Assessment Scheduled',
      bodyEn: 'Your practical assessment{forServiceEn} is scheduled for {whenEn}. {whereEn}',
    },
    exam_rescheduled: {
      title: 'تم تغيير موعد التقييم العملي',
      body: 'تم تحديث موعد التقييم العملي{forService} إلى: {when}. {where}',
      titleEn: 'Practical Assessment Rescheduled',
      bodyEn: 'Your practical assessment{forServiceEn} has been rescheduled to {whenEn}. {whereEn}',
    },
    exam_updated: {
      title: 'تم تحديث تفاصيل التقييم العملي',
      body: 'تم تحديث تفاصيل التقييم العملي{forService} ({when}). {where}',
      titleEn: 'Practical Assessment Updated',
      bodyEn: 'Details for your practical assessment{forServiceEn} ({whenEn}) have been updated. {whereEn}',
    },
    exam_cancelled: {
      title: 'تم إلغاء موعد التقييم العملي',
      body: 'تم إلغاء موعد التقييم العملي{forService}. هنبلغك بموعد جديد.',
      titleEn: 'Practical Assessment Cancelled',
      bodyEn: 'Your practical assessment{forServiceEn} has been cancelled. Our team will contact you with next steps.',
    },
  },
  assessment_result: {
    interview_passed: { title: 'تم اجتياز المقابلة', body: 'مبروك! نجحت في المقابلة.',titleEn:'Interview passed',bodyEn:'You passed your interview.' },
    interview_failed: {
      title: 'لم يتم اجتياز المقابلة',titleEn:'Interview not passed',bodyEn:'Your interview result is available. Review your registration.',
      body: 'للأسف لم تنجح في المقابلة، وتم رفض الطلب. تقدر تقدّم من جديد في أي وقت.',
    },
    interview_absent: {
      title: 'لم تحضر المقابلة',titleEn:'Interview missed',bodyEn:'Review your registration for next steps.',
      body: 'تم تسجيل غيابك عن المقابلة. تواصل معنا أو استنى موعد جديد.',
    },
    exam_passed: {
      title: 'تم اجتياز التقييم العملي وتفعيل الخدمة',
      body: 'مبروك! تم اعتماد التقييم العملي{forService} وتفعيل الخدمة مباشرة في حسابك.',
      titleEn: 'Practical Assessment Approved',
      bodyEn: 'Congratulations! You passed the practical assessment{forServiceEn} and your service access is now active.',
    },
    exam_failed: {
      title: 'لم يتم اجتياز التقييم العملي',
      body: 'للأسف لم يتم اجتياز التقييم العملي{forService}. {reasonLine}',
      titleEn: 'Practical Assessment Not Passed',
      bodyEn: 'Your practical assessment{forServiceEn} was recorded as Failed. {reasonLineEn}',
    },
    exam_absent: {
      title: 'لم تحضر التقييم العملي',
      body: 'تم تسجيل عدم حضورك التقييم العملي{forService}. سيتم تحديد موعد جديد إذا أُتيح.',
      titleEn: 'Missed Practical Assessment',
      bodyEn: 'You were marked as no-show for the practical assessment{forServiceEn}. A new appointment can be scheduled.',
    },
  },
  service_approved: {
    default: {
      title: 'تم اعتمادك لخدمة',
      body: 'تم اعتمادك وتفعيل خدمة «{serviceName}». هتوصلك طلبات المرضى المناسبة ليها دلوقتي.',
      titleEn: 'Service Approved & Active',
      bodyEn: 'You are now approved to offer "{serviceNameEn}". Matching patient requests can now reach you.',
    },
  },
  service_rejected: {
    default: {
      title: 'تم رفض طلب خدمة',
      body: 'تم رفض طلبك لخدمة «{serviceName}». السبب: {reason}. تقدر تقدّم تاني بعد ٣٠ يوم.',
      titleEn: 'Service Application Rejected',
      bodyEn: 'Your application for "{serviceNameEn}" was rejected. Reason: {reason}. You may reapply after 30 days.',
    },
  },
  service_revoked: {
    default: {
      title: 'تم سحب خدمة',
      body: 'تم سحب اعتمادك لخدمة «{serviceName}». السبب: {reason}.',
      titleEn: 'Service Access Revoked',
      bodyEn: 'Your access to "{serviceNameEn}" has been revoked. Reason: {reason}.',
    },
  },
  service_application_update: {
    under_review: {
      title: 'طلب الخدمة قيد المراجعة',
      body: 'فريقنا بدأ يراجع طلبك لخدمة «{serviceName}».',
      titleEn: 'Service Application Under Review',
      bodyEn: 'Our team has started reviewing your application for "{serviceNameEn}".',
    },
    requirements_met: {
      title: 'تم قبول مستندات الخدمة',
      body: 'مستندات خدمة «{serviceName}» مقبولة بالكامل. الخطوة الجاية: {nextStep}.',
      titleEn: 'Documents Approved',
      bodyEn: 'All mandatory documents for "{serviceNameEn}" are approved. Next step: {nextStepEn}.',
    },
    documents_approved: {
      title: 'تم قبول المستندات الإلزامية للخدمة',
      body: 'تم قبول مستندات خدمة «{serviceName}» (طلب #{applicationIdShort}). بانتظار تحديد موعد التقييم العملي.',
      titleEn: 'Mandatory Documents Approved',
      bodyEn: 'All mandatory documents for "{serviceNameEn}" (Application #{applicationIdShort}) were approved. Practical assessment scheduling is unlocked.',
    },
    ready_for_approval: {
      title: 'طلبك مستني الموافقة النهائية',
      body: 'طلبك لخدمة «{serviceName}» مستني الموافقة النهائية.',
      titleEn: 'Application Ready for Approval',
      bodyEn: 'Your application for "{serviceNameEn}" is awaiting final approval.',
    },
    retake: {
      title: 'تم السماح بإعادة التقييم',
      body: 'تقدر تعيد التقييم العملي لخدمة «{serviceName}». تابع التفاصيل من طلباتك.',
      titleEn: 'Assessment Re-attempt Authorized',
      bodyEn: 'You have been granted another practical assessment attempt for "{serviceNameEn}". Check your application details.',
    },
  },
  info_requested: {
    default: {
      title: 'مطلوب بيانات أو مستندات إضافية',
      body: 'طلبك لخدمة «{serviceName}» محتاج: {message}',
      titleEn: 'Additional Information Requested',
      bodyEn: 'Your application for "{serviceNameEn}" requires updates: {message}',
    },
  },
  online_exam_assigned: {
    default: {
      title: 'عندك امتحان أونلاين',
      body: 'تم تحديد امتحان أونلاين{forService}: «{examTitle}». مدته {duration} دقيقة. ادخل من صفحة تقييماتي.',
      titleEn: 'Online Exam Assigned',
      bodyEn: 'An online exam "{examTitleEn}" has been assigned{forServiceEn} ({duration} min). Open My Assessments & Exams.',
    },
  },
  reschedule_reviewed: {
    approved: {
      title: 'تم قبول طلب تغيير الموعد',
      body: 'تم قبول طلب تغيير الموعد. الموعد الجديد: {when}.',
      titleEn: 'Reschedule Request Approved',
      bodyEn: 'Your reschedule request has been approved. New time: {whenEn}.',
    },
    declined: {
      title: 'تم رفض طلب تغيير الموعد',
      body: 'الموعد زي ما هو: {when}. {note}',
      titleEn: 'Reschedule Request Declined',
      bodyEn: 'The appointment remains at {whenEn}. {note}',
    },
  },
  patient_verification_reviewed: {
    verified: {
      title: 'تم توثيق هويتك', body: 'تم قبول بطاقتك. تقدر دلوقتي تحجز وتبعت طلبات.',
      titleEn: 'Identity verified', bodyEn: 'Your ID was accepted. You can now book and send requests.',
    },
    rejected: {
      title: 'تم رفض توثيق الهوية', body: 'السبب: {reason}. ارفع صور جديدة وحاول تاني.',
      titleEn: 'Identity not verified', bodyEn: 'Reason: {reason}. Upload new photos and try again.',
    },
  },
  top_up_recorded: {
    default: { title: 'تم تسجيل شحن رصيدك', body: 'تم إضافة {amountEgp} جنيه لرصيدك.' },
  },
  top_up_rejected: {
    default: { title: 'تم رفض طلب الشحن', body: 'السبب: {reason}.' },
  },
  balance_adjusted: {
    credit: { title: 'تم تعديل رصيدك', body: 'تم إضافة {amountEgp} جنيه إلى رصيدك. السبب: {reason}.' },
    debit: { title: 'تم تعديل رصيدك', body: 'تم خصم {amountEgp} جنيه من رصيدك. السبب: {reason}.' },
  },
};
