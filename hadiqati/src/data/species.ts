import type { PlantSpecies, Source } from '../db/types';

/**
 * البيانات الأولية للأصناف الخمسة.
 * القيم الرقمية مأخوذة من برنامج الزراعة الذي وضعته صاحبة الحديقة (بيانات أولية لا ضمانات).
 * روابط الشركات مُدرجة كمصادر مرجعية؛ لم يكن الوصول إليها متاحًا من بيئة البناء
 * (27 نوفمبر 2026)، لذلك وُسمت بأنها «لم يُتحقق منها بعد» حتى تراجَع.
 */

export const SOWING_DATE = '2026-11-28';
const CREATED = Date.UTC(2026, 10, 27);

const programSource: Source = {
  title: 'برنامج الزراعة الشخصي (البيانات الأولية)',
  kind: 'home-estimate',
  note: 'قيم أولية للإنبات والحرارة والإزهار — قابلة للتعديل.',
};

const generalGeranium: Source = {
  title: 'إرشادات عامة لزراعة الجيرانيوم من البذور (Pelargonium × hortorum)',
  kind: 'general',
  note: 'إنبات دافئ معتدل، تغطية خفيفة أو بلا تغطية، ضوء قوي بعد الإنبات، تربة جيدة الصرف.',
};

const unverified = (title: string, url: string): Source => ({
  title,
  url,
  kind: 'unconfirmed',
  note: 'رابط رسمي للصنف لم تتم مراجعته بعد — تعذّر الوصول إليه أثناء البناء. راجعيه وحدّثي مستوى الثقة.',
});

export const SEED_SPECIES: PlantSpecies[] = [
  {
    id: 'geranium-white',
    arabicName: 'الجيرانيوم الأبيض',
    englishName: 'Geranium White',
    scientificName: 'Pelargonium × hortorum',
    family: 'geranium',
    art: 'geranium',
    petal: '#FBFAF7',
    petalDeep: '#E6E1D6',
    tint: '#F7F2E9',
    germTempC: { min: 21, max: 24 },
    germDays: { min: 5, max: 14 },
    growTempC: { min: 18, max: 24 },
    flowerDays: { min: 90, max: 105 },
    germNeedsLight: false,
    notes: [
      'اسم الصنف التجاري الدقيق غير مؤكد.',
      'الإزهار 90–105 أيام بحسب العبوة — تقدير لا موعد.',
    ],
    confidence: 'home-estimate',
    sources: [programSource, generalGeranium],
    createdAt: CREATED,
  },
  {
    id: 'geranium-quicksilver',
    arabicName: 'الجيرانيوم الوردي الفاتح',
    englishName: 'Geranium Maverick Quicksilver',
    scientificName: 'Pelargonium × hortorum',
    cultivar: 'Maverick Quicksilver',
    manufacturer: 'Syngenta Flowers',
    family: 'geranium',
    art: 'geranium',
    petal: '#F4D3DF',
    petalDeep: '#E2A9BE',
    tint: '#F8E7EE',
    germTempC: { min: 22, max: 24 },
    germDays: { min: 3, max: 10 },
    growTempC: { min: 18, max: 24 },
    flowerWindow: { from: '2027-02-01', to: '2027-03-31' },
    germNeedsLight: false,
    notes: [
      'حرارة إنبات تقارب 23°C.',
      'لا يحتاج الضوء المباشر لإنبات البذرة، ويحتاج إضاءة مناسبة بعد ظهور البادرة.',
      'أزمنة الإنتاج التجاري المثالية أقصر عادةً من التوقعات المنزلية.',
    ],
    confidence: 'home-estimate',
    sources: [
      programSource,
      unverified('Syngenta Flowers — Maverick Quicksilver', 'https://www.syngentaflowers.com/ams/product/flower/70020524'),
      generalGeranium,
    ],
    createdAt: CREATED,
  },
  {
    id: 'geranium-breakaway-red',
    arabicName: 'الجيرانيوم الأحمر',
    englishName: 'Geranium Breakaway Red',
    scientificName: 'Pelargonium × hortorum',
    cultivar: 'Breakaway Red',
    family: 'geranium',
    art: 'geranium',
    petal: '#D8343F',
    petalDeep: '#A51E2C',
    tint: '#F9E6E6',
    germTempC: { min: 21, max: 24 },
    germDays: { min: 5, max: 14 },
    growTempC: { min: 18, max: 24 },
    flowerWindow: { from: '2027-02-01', to: '2027-04-30' },
    germNeedsLight: false,
    notes: [
      'السلسلة التجارية غير موثقة بما يكفي؛ تُستخدم إرشادات الجيرانيوم العامة.',
      'تعليمات الصنف التفصيلية أقل يقينًا من غيرها.',
    ],
    confidence: 'unconfirmed',
    sources: [programSource, generalGeranium],
    createdAt: CREATED,
  },
  {
    id: 'vinca-tattoo-raspberry',
    arabicName: 'الفينكا',
    englishName: 'Vinca Tattoo Raspberry',
    scientificName: 'Catharanthus roseus',
    cultivar: 'Tattoo Raspberry',
    manufacturer: 'PanAmerican Seed',
    family: 'vinca',
    art: 'vinca',
    petal: '#C2447A',
    petalDeep: '#7A1E4A',
    tint: '#F5E4EE',
    germTempC: { min: 24, max: 26 },
    germDays: { min: 3, max: 10 },
    growTempC: { min: 21, max: 24 },
    flowerWindow: { from: '2027-02-01', to: '2027-03-31' },
    germNeedsLight: false,
    notes: [
      'حساسة للإفراط في الري، وتفضّل الدفء.',
      'إرشاد عام للفينكا: الإنبات أفضل مع تغطية البذرة بطبقة رقيقة وفي العتمة.',
      'الحذر من البرودة مع الرطوبة الزائدة.',
    ],
    confidence: 'home-estimate',
    sources: [
      programSource,
      unverified('PanAmerican Seed — Vinca Tattoo Raspberry', 'https://www.panamseed.com/Products/063707916004443/vinca-tattoo-raspberry/'),
      {
        title: 'إرشادات عامة لإنبات الفينكا (Catharanthus roseus)',
        kind: 'general',
        note: 'دفء 24–26°C، تغطية خفيفة، عدم الإغراق، الحذر من الذبول الفطري مع البلل والبرودة.',
      },
    ],
    createdAt: CREATED,
  },
  {
    id: 'impatiens-solarscape',
    arabicName: 'الإمباتينس',
    englishName: 'Impatiens Solarscape XL Red Glow',
    scientificName: 'Impatiens hybrida',
    cultivar: 'SolarScape XL Red Glow',
    manufacturer: 'PanAmerican Seed',
    family: 'impatiens',
    art: 'impatiens',
    petal: '#E5403A',
    petalDeep: '#B3221F',
    tint: '#FBE7E3',
    germTempC: { min: 22, max: 25 },
    germDays: { min: 4, max: 10 },
    growTempC: { min: 18, max: 24 },
    flowerWindow: { from: '2027-02-01', to: '2027-03-31' },
    germNeedsLight: true,
    notes: [
      'الضوء والرطوبة المرتفعة نسبيًا مهمّان للإنبات، دون تشبع أو مياه راكدة.',
      'لا تُدفن البذور عميقًا.',
      'النبات المستقر يتحمل الشمس أكثر من الإمباتينس التقليدي؛ في العين راقبي حرارة الظهيرة.',
    ],
    confidence: 'home-estimate',
    sources: [
      programSource,
      unverified('PanAmerican Seed — SolarScape XL Red Glow', 'https://www.panamseed.com/Products/119909504004514/interspecific-impatiens-solarscape-xl-red-glow/'),
      unverified('PanAmerican Seed — Culture Sheet', 'https://www.panamseed.com/utility/CultureSheetPDF.aspx?pagename=culture.aspx&txtphid=202706687&type=Ann'),
    ],
    createdAt: CREATED,
  },
];

export const CONFIDENCE_LABEL: Record<PlantSpecies['confidence'], string> = {
  verified: 'موثق للشركة والصنف',
  general: 'إرشاد عام للنوع',
  'home-estimate': 'تقدير منزلي',
  unconfirmed: 'لم يتأكد',
};
