export type GalleryCategory = 'all' | 'residential' | 'commercial' | 'bim' | 'supervision'

export type GalleryItem = {
  id: string
  category: Exclude<GalleryCategory, 'all'>
  image: string
  title: { ar: string; en: string }
  tag: { ar: string; en: string }
  desc: { ar: string; en: string }
  meta: { ar: string; en: string }
}

export const galleryCopy = {
  ar: {
    eyebrow: 'أعمالنا',
    title: 'معرض المشاريع',
    subtitle: 'مختارات من مشاريعنا في التصميم المعماري والنمذجة الرقمية والإشراف على التنفيذ.',
    cta: 'اطلب ملف أعمالنا الكامل',
    filters: {
      all: 'الكل',
      residential: 'سكني',
      commercial: 'تجاري وإداري',
      bim: 'نمذجة BIM',
      supervision: 'إشراف وتنفيذ',
    },
    close: 'إغلاق',
    prev: 'السابق',
    next: 'التالي',
    counter: 'صورة {i} من {n}',
    swipeHint: 'اسحب للتنقل',
  },
  en: {
    eyebrow: 'Our work',
    title: 'Project gallery',
    subtitle: 'Selected work across architectural design, digital modelling and construction supervision.',
    cta: 'Request our full portfolio',
    filters: {
      all: 'All',
      residential: 'Residential',
      commercial: 'Commercial',
      bim: 'BIM modelling',
      supervision: 'Supervision',
    },
    close: 'Close',
    prev: 'Previous',
    next: 'Next',
    counter: 'Image {i} of {n}',
    swipeHint: 'Swipe to browse',
  },
} as const

export const galleryItems: Omit<GalleryItem, 'image'>[] = [
  {
    id: 'bim-admin',
    category: 'bim',
    title: { ar: 'نمذجة BIM لمجمع إداري', en: 'BIM model for an admin complex' },
    tag: { ar: 'نمذجة رقمية', en: 'Digital modelling' },
    desc: {
      ar: 'نموذج موحّد للتخصصات المعمارية والإنشائية والميكانيكية مع كشف تعارضات آلي قبل التنفيذ.',
      en: 'A federated architectural, structural and MEP model with automated clash detection before construction.',
    },
    meta: { ar: '12,000 م² · القاهرة الجديدة', en: '12,000 m² · New Cairo' },
  },
  {
    id: 'compound',
    category: 'residential',
    title: { ar: 'كمبوند سكني متكامل', en: 'Integrated residential compound' },
    tag: { ar: 'تصميم وإشراف', en: 'Design & supervision' },
    desc: {
      ar: 'تصميم عمراني ووحدات سكنية متنوعة مع دراسة كثافة وتشميس ومسارات حركة.',
      en: 'Urban layout and varied housing typologies with density, solar and circulation studies.',
    },
    meta: { ar: '210 وحدة · مرحلتان', en: '210 units · two phases' },
  },
  {
    id: 'tower',
    category: 'commercial',
    title: { ar: 'واجهة برج تجاري', en: 'Commercial tower facade' },
    tag: { ar: 'تصميم معماري', en: 'Architectural design' },
    desc: {
      ar: 'معالجة واجهات بأداء حراري أفضل ونظام تكسية معياري يقلل الهدر في التنفيذ.',
      en: 'High-performance facade treatment with a modular cladding system that cuts site waste.',
    },
    meta: { ar: '16 طابقًا · واجهة مزدوجة', en: '16 floors · double-skin facade' },
  },
  {
    id: 'villa',
    category: 'residential',
    title: { ar: 'فيلا خاصة بطراز معاصر', en: 'Contemporary private villa' },
    tag: { ar: 'سكني فاخر', en: 'Luxury residential' },
    desc: {
      ar: 'كتل بسيطة ومواد طبيعية مع إضاءة معمارية مدروسة وحلول خصوصية للموقع.',
      en: 'Simple massing and natural materials with considered architectural lighting and site privacy.',
    },
    meta: { ar: '650 م² · تسليم كامل', en: '650 m² · turnkey delivery' },
  },
  {
    id: 'office',
    category: 'commercial',
    title: { ar: 'تشطيب مقر إداري', en: 'Corporate office fit-out' },
    tag: { ar: 'تصميم داخلي', en: 'Interior design' },
    desc: {
      ar: 'مساحات عمل مفتوحة مع جداول مواد دقيقة ونموذج ثلاثي الأبعاد معتمد قبل الشراء.',
      en: 'Open workspaces with precise material schedules and an approved 3D model before procurement.',
    },
    meta: { ar: '1,800 م² · 4 أشهر', en: '1,800 m² · 4 months' },
  },
  {
    id: 'site',
    category: 'supervision',
    title: { ar: 'إشراف على تنفيذ مشروع مختلط', en: 'Mixed-use construction supervision' },
    tag: { ar: 'إدارة تنفيذ', en: 'Delivery management' },
    desc: {
      ar: 'تقارير أسبوعية آلية لنسب الإنجاز والانحرافات الزمنية والتكلفة مقارنة بالنموذج.',
      en: 'Automated weekly reporting on progress, schedule drift and cost variance against the model.',
    },
    meta: { ar: '18 شهرًا · تسليم في الموعد', en: '18 months · delivered on time' },
  },
]

export const testimonialsCopy = {
  ar: {
    eyebrow: 'آراء العملاء',
    title: 'شركاء يثقون في هندستنا',
    subtitle: 'نتائج ملموسة يشهد بها ملّاك المشاريع والمقاولون الذين عملنا معهم.',
  },
  en: {
    eyebrow: 'Testimonials',
    title: 'Partners who trust our engineering',
    subtitle: 'Measurable outcomes, in the words of the owners and contractors we work with.',
  },
} as const

export const testimonials = [
  {
    id: 't1',
    quote: {
      ar: 'المراجعة الآلية للمخططات وفّرت علينا أسابيع من التعديلات في الموقع، والتنسيق بين التخصصات كان الأنظف في مشاريعنا.',
      en: 'Automated drawing review saved us weeks of site rework, and the discipline coordination was the cleanest we have had.',
    },
    name: { ar: 'م. أحمد شاكر', en: 'Eng. Ahmed Shaker' },
    role: { ar: 'مدير مشاريع — شركة تطوير عقاري', en: 'Projects Director — Real estate developer' },
    initials: 'AS',
  },
  {
    id: 't2',
    quote: {
      ar: 'التقديرات المبدئية للتكلفة كانت قريبة جدًا من الواقع، ما ساعدنا في اتخاذ قرار الاستثمار بثقة.',
      en: 'Early cost estimates came in remarkably close to reality, which let us commit to the investment with confidence.',
    },
    name: { ar: 'ندى الجندي', en: 'Nada El Gendy' },
    role: { ar: 'مالكة مشروع سكني', en: 'Residential project owner' },
    initials: 'NG',
  },
  {
    id: 't3',
    quote: {
      ar: 'التقارير الأسبوعية وضّحت الصورة لكل الأطراف، وقلّت الاجتماعات الطارئة بشكل واضح.',
      en: 'Weekly reporting gave every stakeholder the same picture, and emergency meetings dropped noticeably.',
    },
    name: { ar: 'م. كريم فؤاد', en: 'Eng. Karim Fouad' },
    role: { ar: 'مدير تنفيذ — مقاولات عامة', en: 'Construction Manager — General contracting' },
    initials: 'KF',
  },
] as const
