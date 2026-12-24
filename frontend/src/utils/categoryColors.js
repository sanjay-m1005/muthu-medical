// Consistent mild pastel color system for all 17 MUTHU MEDICAL categories.
// Applied consistently across Search cards, View cards, Search recommendations, Dashboard cards & Modal badges.

const CATEGORY_PALETTE = {
  TABLETS: { bg: '#eff6ff', border: '#bfdbfe', badgeBg: '#dbeafe', badgeText: '#1e3a8a' },        // Very light blue
  TABLET: { bg: '#eff6ff', border: '#bfdbfe', badgeBg: '#dbeafe', badgeText: '#1e3a8a' },
  SYRUPS: { bg: '#fff3e6', border: '#fed7aa', badgeBg: '#ffedd5', badgeText: '#9a3412' },         // Very light peach
  SYRUP: { bg: '#fff3e6', border: '#fed7aa', badgeBg: '#ffedd5', badgeText: '#9a3412' },
  TONIC: { bg: '#fffbeb', border: '#fde68a', badgeBg: '#fef3c7', badgeText: '#92400e' },          // Very light amber-gold
  TONICS: { bg: '#fffbeb', border: '#fde68a', badgeBg: '#fef3c7', badgeText: '#92400e' },
  CAPSULES: { bg: '#f5f3ff', border: '#ddd6fe', badgeBg: '#ede9fe', badgeText: '#5b21b6' },       // Very light lavender
  CAPSULE: { bg: '#f5f3ff', border: '#ddd6fe', badgeBg: '#ede9fe', badgeText: '#5b21b6' },
  DROPS: { bg: '#ecfeff', border: '#a5f3fc', badgeBg: '#cffafe', badgeText: '#155e75' },          // Very light aqua
  DROP: { bg: '#ecfeff', border: '#a5f3fc', badgeBg: '#cffafe', badgeText: '#155e75' },
  CREAMS: { bg: '#ecfdf5', border: '#a7f3d0', badgeBg: '#d1fae5', badgeText: '#065f46' },         // Very light mint
  CREAM: { bg: '#ecfdf5', border: '#a7f3d0', badgeBg: '#d1fae5', badgeText: '#065f46' },
  OINTMENTS: { bg: '#fefce8', border: '#fef08a', badgeBg: '#fef9c3', badgeText: '#854d0e' },      // Very light yellow
  OINTMENT: { bg: '#fefce8', border: '#fef08a', badgeBg: '#fef9c3', badgeText: '#854d0e' },
  POWDERS: { bg: '#fdf2f8', border: '#fbcfe8', badgeBg: '#fce7f3', badgeText: '#9d174d' },        // Very light pink
  POWDER: { bg: '#fdf2f8', border: '#fbcfe8', badgeBg: '#fce7f3', badgeText: '#9d174d' },
  SOAPS: { bg: '#f0fdf4', border: '#bbf7d0', badgeBg: '#dcfce7', badgeText: '#166534' },          // Very light green
  SOAP: { bg: '#f0fdf4', border: '#bbf7d0', badgeBg: '#dcfce7', badgeText: '#166534' },
  SHAMPOOS: { bg: '#ecfeff', border: '#99f6e4', badgeBg: '#ccfbf1', badgeText: '#0f766e' },       // Very light cyan
  SHAMPOO: { bg: '#ecfeff', border: '#99f6e4', badgeBg: '#ccfbf1', badgeText: '#0f766e' },
  INJECTIONS: { bg: '#f1f5f9', border: '#cbd5e1', badgeBg: '#e2e8f0', badgeText: '#334155' },     // Very light grey-blue
  INJECTION: { bg: '#f1f5f9', border: '#cbd5e1', badgeBg: '#e2e8f0', badgeText: '#334155' },
  'EYE CARE': { bg: '#f0f9ff', border: '#bae6fd', badgeBg: '#e0f2fe', badgeText: '#075985' },     // Very light sky blue
  'BABY CARE': { bg: '#fff1f2', border: '#fecdd3', badgeBg: '#ffe4e6', badgeText: '#9f1239' },    // Very light peach-pink
  'FIRST AID': { bg: '#fff5f5', border: '#fecaca', badgeBg: '#fee2e2', badgeText: '#991b1b' },    // Very light rose
  'MEDICAL DEVICES': { bg: '#f3f4f6', border: '#d1d5db', badgeBg: '#e5e7eb', badgeText: '#374151' }, // Very light grey
  'ORS & SACHETS': { bg: '#fefce8', border: '#fde68a', badgeBg: '#fef3c7', badgeText: '#92400e' },  // Very light lemon
  LOTION: { bg: '#faf5ff', border: '#e9d5ff', badgeBg: '#f3e8ff', badgeText: '#6b21a8' },         // Very light lilac
  'OTHER PRODUCTS': { bg: '#f8fafc', border: '#cbd5e1', badgeBg: '#e2e8f0', badgeText: '#334155' }, // Very light neutral grey
};

const DEFAULT_STYLE = CATEGORY_PALETTE['OTHER PRODUCTS'];

export function getCategoryStyle(categoryName) {
  const key = (categoryName || '').trim().toUpperCase();
  return CATEGORY_PALETTE[key] || DEFAULT_STYLE;
}

/**
 * Sorting priority inside side-by-side duplicate medicine recommendations:
 * SYRUP always LEFT (0), TABLET always RIGHT (1), other categories follow cleanly.
 */
export function getCategoryColumnRank(categoryName) {
  const key = (categoryName || '').trim().toUpperCase();
  if (key === 'SYRUPS' || key === 'SYRUP') return 0;
  if (key === 'TABLETS' || key === 'TABLET') return 1;
  return 2;
}
