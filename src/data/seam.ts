/**
 * Exhibit 01 — the copy for both sides of the seam.
 *
 * Rain Breeze Trading & Services, word for word from the English and Arabic home
 * pages of their website. Do not reword either side: they are the client's own
 * published text. The two are matched in length so the layouts step at identical
 * y, which is the claim the exhibit makes.
 */

export interface SeamCopy {
  nav: string[];
  /** The other two languages, as the site's own switcher names them. */
  langs: [string, string];
  cta: string;
  more: string;
  kick: string;
  head: string;
  sub: string;
  cards: { t: string; b: string }[];
}

export const seamEn: SeamCopy = {
  nav: ['Services', 'Our Work', 'How We Work', 'News'],
  langs: ['العربية', 'Soomaali'],
  cta: 'Contact Us',
  more: 'Our Services',
  kick: 'SALALAH · OMAN',
  head: 'Your Trusted Logistics & Shipping Partner',
  sub: 'Launch forwarding, container handling, customs documentation and re-export — coordinated from the Port of Salalah for cargo moving across Oman and the Horn of Africa.',
  cards: [
    { t: 'Launch Forwarding', b: 'Salalah to the Horn of Africa by launch vessel.' },
    { t: 'Container & Cargo Handling', b: 'Vessel, quay and yard — loaded and unloaded with care.' },
    { t: 'Re-export Services', b: 'Cargo landed in Salalah, forwarded to a third country.' },
  ],
};

export const seamAr: SeamCopy = {
  nav: ['الخدمات', 'أعمالنا', 'كيف نعمل', 'الأخبار'],
  langs: ['English', 'Soomaali'],
  cta: 'تواصل معنا',
  more: 'خدماتنا',
  kick: 'صلالة · عُمان',
  head: 'شريكك الموثوق في الخدمات اللوجستية والشحن',
  sub: 'الشحن باللنشات، ومناولة الحاويات، والوثائق الجمركية، وإعادة التصدير — ننسّقها من ميناء صلالة لبضائعك المتنقلة بين عُمان والقرن الأفريقي.',
  cards: [
    { t: 'الشحن باللنشات', b: 'من صلالة إلى القرن الأفريقي على متن اللنشات.' },
    { t: 'مناولة الحاويات والبضائع', b: 'من السفينة إلى الرصيف والساحة — تحميل وتفريغ بعناية.' },
    { t: 'خدمات إعادة التصدير', b: 'بضائع تصل إلى صلالة وتُعاد شحنها إلى دولة ثالثة.' },
  ],
};
