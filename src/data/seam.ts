/**
 * Exhibit 01 — the copy for both sides of the seam.
 *
 * "Athar Clinics" / "عيادات أثر" is a fictional client. The two texts are NOT
 * translations of each other in the mechanical sense — the Arabic is written to
 * sit at the same rhythm and length as the English so the two layouts step at
 * identical y, which is the entire claim of the exhibit. Do not "improve" one
 * side without the other.
 */

export interface SeamCopy {
  brand: string;
  nav: [string, string, string];
  cta: string;
  kick: string;
  head: string;
  sub: string;
  cards: { t: string; b: string }[];
}

export const seamEn: SeamCopy = {
  brand: 'Athar Clinics',
  nav: ['Product', 'Pricing', 'Support'],
  cta: 'Start free',
  kick: 'Practice software · Gulf',
  head: 'Run the whole clinic from one screen.',
  sub: 'Scheduling, patient records and billing for small practices — one system, in the language your front desk actually speaks.',
  cards: [
    { t: 'Scheduling', b: 'Rooms, staff and equipment on a single calendar that cannot double-book.' },
    { t: 'Records', b: 'Patient history where the doctor is already looking, not three tabs away.' },
    { t: 'Billing', b: 'Invoices, insurance claims and receipts closed the same day.' },
  ],
};

export const seamAr: SeamCopy = {
  brand: 'عيادات أثر',
  nav: ['المنتج', 'الأسعار', 'الدعم'],
  cta: 'ابدأ مجاناً',
  kick: 'برنامج العيادات · الخليج',
  head: 'أدر العيادة بالكامل من شاشة واحدة.',
  sub: 'المواعيد وملفات المرضى والفواتير لعيادة صغيرة — نظام واحد، وباللغة التي يتحدثها موظف الاستقبال فعلاً.',
  cards: [
    { t: 'المواعيد', b: 'الغرف والكوادر والأجهزة في تقويم واحد لا يقبل الحجز المزدوج.' },
    { t: 'الملفات', b: 'تاريخ المريض أمام الطبيب مباشرة، لا في ثلاث نوافذ.' },
    { t: 'الفواتير', b: 'الفواتير ومطالبات التأمين والإيصالات تُقفل في اليوم نفسه.' },
  ],
};
