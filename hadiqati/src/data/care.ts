import type { Confidence, PlantFamily } from '../db/types';
import type { StageDef } from './stages';

export type Phase = StageDef['phase'];

export interface CareProfile {
  temperature: string;
  light: string;
  moisture: string;
  watering: string;
  fertilizer: string;
  ventilation: string;
  soil: string;
  transplant?: string;
  normal: string[];
  danger: string[];
  confidence: Confidence;
}

type FamilyKB = Record<Phase, CareProfile>;

const geranium: FamilyKB = {
  germination: {
    temperature: 'حرارة الوسط بين 21 و24°C تقريبًا.',
    light: 'لا يحتاج ضوءًا مباشرًا للإنبات؛ تغطية خفيفة أو سطحية مقبولة. لا شمس ظهيرة على الصينية.',
    moisture: 'رطوبة معتدلة ثابتة. الفيرميكوليت يحتفظ بالماء، فجفاف سطحه لا يعني جفاف الوسط كله.',
    watering: 'رذاذ خفيف أو ري من الأسفل عندما يبدأ الوسط بالجفاف قرب البذرة فقط.',
    fertilizer: 'لا تسميد قبل الإنبات.',
    ventilation: 'إن كان هناك غطاء شفاف، ارفعيه قليلًا يوميًا لتجديد الهواء.',
    soil: 'Vermiculite في صينية الإنبات.',
    normal: ['لا شيء ظاهر خلال الأيام الأولى', 'ظهور البادرات على فترات متفاوتة'],
    danger: ['عفن أبيض على السطح', 'ماء راكد في قاع الصينية', 'رائحة كريهة'],
    confidence: 'general',
  },
  seedling: {
    temperature: 'هواء 18–24°C تقريبًا.',
    light: 'إضاءة قوية بعد ظهور البادرة لمنع الاستطالة؛ شمس صباحية تدريجية لاحقًا.',
    moisture: 'اسمحي بجفاف السطح قليلًا بين الريّات وفق حالة الوسط.',
    watering: 'ري عند «بدأ يجف»، مع تجنب بقاء الساق مبللة.',
    fertilizer: 'بعد الأوراق الحقيقية: تغذية مخففة عند الحاجة وفق ملصق السماد.',
    ventilation: 'تهوية جيدة تقلل أمراض البادرات.',
    soil: 'الفيرميكوليت حتى النقل.',
    normal: ['أوراق فلقية بسيطة ثم ورقة مستديرة مفصّصة زغبية'],
    danger: ['ساق رفيعة جدًا ومائلة (استطالة)', 'انهيار البادرة عند قاعدتها', 'اصفرار عام'],
    confidence: 'general',
  },
  transplant: {
    temperature: '18–24°C.',
    light: 'ضوء لطيف أيامًا بعد النقل ثم زيادة تدريجية.',
    moisture: 'تربة رطبة غير مشبعة؛ الجيرانيوم يكره الجذور المبتلة باستمرار.',
    watering: 'ري بعد النقل ثم الانتظار حتى يبدأ السطح بالجفاف.',
    fertilizer: 'إن كانت التربة الجديدة تحتوي سمادًا، يُؤجَّل التسميد الإضافي.',
    ventilation: 'هواء متجدد.',
    soil: 'تربة أصص جيدة الصرف: Peat Moss أو Coco Coir مع Perlite.',
    transplant: 'عند 2–4 أوراق حقيقية وجذور تمسك الوسط.',
    normal: ['توقف نمو ظاهري مؤقت', 'ذبول خفيف في اليوم الأول'],
    danger: ['ذبول مستمر مع تربة مبتلة (احتمال اختناق الجذور)', 'اسوداد الساق'],
    confidence: 'general',
  },
  growing: {
    temperature: '18–24°C؛ في العين احمي النبات من حرارة الظهيرة.',
    light: 'شمس صباحية جيدة؛ ظل خفيف في الظهيرة.',
    moisture: 'جفاف خفيف للسطح بين الريّات.',
    watering: 'ري عميق ثم انتظار، لا ري يومي ثابت.',
    fertilizer: 'تغذية متوازنة مخففة وفق الملصق عند النمو النشط.',
    ventilation: 'هواء متجدد.',
    soil: 'تربة جيدة الصرف.',
    normal: ['أوراق جديدة', 'عنقود براعم على ساق طويلة'],
    danger: ['أوراق صفراء سفلية كثيرة', 'بقع بنية على الأوراق'],
    confidence: 'general',
  },
  flowering: {
    temperature: '18–24°C.',
    light: 'شمس صباحية وضوء ساطع.',
    moisture: 'ثبات في الرطوبة دون إغراق.',
    watering: 'ري التربة لا الأزهار.',
    fertilizer: 'تغذية دورية مخففة وفق الملصق.',
    ventilation: 'هواء متجدد.',
    soil: 'تربة جيدة الصرف.',
    normal: ['أزهار متتالية'],
    danger: ['عفن رمادي على الأزهار الذابلة'],
    confidence: 'general',
  },
};

const vinca: FamilyKB = {
  germination: {
    temperature: 'دافئة: حرارة الوسط بين 24 و26°C. البرودة تبطئ الإنبات كثيرًا.',
    light: 'إرشاد عام: تغطية البذرة بطبقة رقيقة والإنبات في العتمة أفضل. لا شمس مباشرة.',
    moisture: 'رطوبة مناسبة دون إغراق — الفينكا حساسة للبلل الزائد.',
    watering: 'رطّبي فقط عند «بدأ يجف». تجنّبي الإغراق تمامًا.',
    fertilizer: 'لا تسميد قبل الإنبات.',
    ventilation: 'تهوية خفيفة يوميًا إن كان هناك غطاء.',
    soil: 'Vermiculite في صينية الإنبات.',
    normal: ['قد تحتاج دفئًا ثابتًا لتنبت بانتظام'],
    danger: ['برودة مع بلل', 'عفن على السطح'],
    confidence: 'general',
  },
  seedling: {
    temperature: 'هواء 21–24°C أو أدفأ قليلًا.',
    light: 'إضاءة قوية بعد الإنبات.',
    moisture: 'اسمحي بجفاف السطح بين الريّات؛ لا تتركي الجذور مبتلة.',
    watering: 'ري معتدل فقط عند «بدأ يجف» أو «جاف».',
    fertilizer: 'بعد الأوراق الحقيقية: تغذية خفيفة وفق الملصق.',
    ventilation: 'تهوية جيدة مهمة جدًا للفينكا.',
    soil: 'الفيرميكوليت حتى النقل.',
    normal: ['نمو بطيء في البداية'],
    danger: ['اسوداد الساق عند القاعدة', 'ذبول مفاجئ مع وسط رطب'],
    confidence: 'general',
  },
  transplant: {
    temperature: '21–24°C أو أدفأ.',
    light: 'ضوء لطيف ثم شمس تدريجية.',
    moisture: 'تربة تجف قليلًا بين الريّات.',
    watering: 'لا تفرطي؛ الفينكا تفضّل الجفاف الخفيف على البلل.',
    fertilizer: 'يُؤجَّل إن كانت التربة مسمّدة.',
    ventilation: 'هواء متجدد.',
    soil: 'تربة جيدة الصرف جدًا مع Perlite.',
    transplant: 'عند 2–4 أوراق حقيقية.',
    normal: ['تكيّف خلال أيام'],
    danger: ['ذبول مع تربة مبتلة'],
    confidence: 'general',
  },
  growing: {
    temperature: 'تحب الدفء؛ احذري البرودة الليلية مع البلل.',
    light: 'شمس مناسبة تدريجيًا للنبات المستقر.',
    moisture: 'جفاف خفيف بين الريّات.',
    watering: 'ري عميق متباعد بعد الفحص.',
    fertilizer: 'تغذية خفيفة وفق الملصق.',
    ventilation: 'هواء متجدد.',
    soil: 'جيدة الصرف.',
    normal: ['تفرّع وأوراق لامعة'],
    danger: ['اصفرار مع تربة مشبعة'],
    confidence: 'general',
  },
  flowering: {
    temperature: 'دافئة.',
    light: 'شمس جيدة.',
    moisture: 'جفاف خفيف بين الريّات.',
    watering: 'لا تُغرقي التربة.',
    fertilizer: 'خفيف وفق الملصق.',
    ventilation: 'هواء متجدد.',
    soil: 'جيدة الصرف.',
    normal: ['أزهار متتالية'],
    danger: ['ذبول مع بلل مستمر'],
    confidence: 'general',
  },
};

const impatiens: FamilyKB = {
  germination: {
    temperature: 'حرارة الوسط بين 22 و25°C.',
    light: 'الضوء مهم للإنبات الأمثل: لا تدفني البذور، اتركيها على السطح أو بتغطية رقيقة جدًا، تحت ضوء غير مباشر.',
    moisture: 'رطوبة مرتفعة نسبيًا وثابتة، دون تشبّع أو مياه راكدة.',
    watering: 'رذاذ خفيف عند «بدأ يجف» للحفاظ على رطوبة السطح حول البذرة.',
    fertilizer: 'لا تسميد قبل الإنبات.',
    ventilation: 'غطاء شفاف يرفع الرطوبة مع فتحه قليلًا يوميًا.',
    soil: 'Vermiculite في صينية الإنبات.',
    normal: ['إنبات متفاوت خلال أيام'],
    danger: ['جفاف سطح البذرة', 'ماء راكد', 'عفن'],
    confidence: 'general',
  },
  seedling: {
    temperature: 'هواء 18–24°C.',
    light: 'إضاءة ساطعة غير حارقة.',
    moisture: 'رطوبة متوازنة؛ لا تتركيها تجف تمامًا.',
    watering: 'ري خفيف عند «بدأ يجف».',
    fertilizer: 'بعد الأوراق الحقيقية: تغذية مخففة وفق الملصق.',
    ventilation: 'تهوية متدرجة بعد الإنبات.',
    soil: 'الفيرميكوليت حتى النقل.',
    normal: ['سيقان غضّة شبه شفافة'],
    danger: ['استطالة', 'انهيار عند القاعدة'],
    confidence: 'general',
  },
  transplant: {
    temperature: '18–24°C.',
    light: 'ضوء لطيف ثم تدريجي.',
    moisture: 'تربة رطبة باعتدال.',
    watering: 'لا تتركيها تجف تمامًا ولا تُغرقيها.',
    fertilizer: 'يُؤجَّل إن كانت التربة مسمّدة.',
    ventilation: 'هواء متجدد.',
    soil: 'تربة أصص جيدة الصرف تحتفظ ببعض الرطوبة.',
    transplant: 'عند 2–4 أوراق حقيقية.',
    normal: ['ذبول مؤقت في الحر'],
    danger: ['ذبول لا يتحسن مساءً'],
    confidence: 'general',
  },
  growing: {
    temperature: '18–24°C؛ راقبي أثر حرارة الظهيرة في العين.',
    light: 'SolarScape يتحمل الشمس أكثر من الإمباتينس التقليدي بعد الاستقرار، مع تكيّف تدريجي.',
    moisture: 'رطوبة متوازنة.',
    watering: 'ري منتظم بعد الفحص، خاصة في الأيام الحارة.',
    fertilizer: 'متوازن مخفف وفق الملصق.',
    ventilation: 'هواء متجدد.',
    soil: 'جيدة الصرف.',
    normal: ['نمو كثيف'],
    danger: ['ذبول الظهيرة المستمر', 'بقع على الأوراق'],
    confidence: 'general',
  },
  flowering: {
    temperature: '18–24°C.',
    light: 'ضوء جيد مع حماية من أشد ساعات الظهيرة حتى يتكيف.',
    moisture: 'رطوبة متوازنة.',
    watering: 'منتظم بعد الفحص.',
    fertilizer: 'مخفف وفق الملصق.',
    ventilation: 'هواء متجدد.',
    soil: 'جيدة الصرف.',
    normal: ['أزهار كثيرة'],
    danger: ['سقوط البراعم مع الجفاف'],
    confidence: 'general',
  },
};

const KB: Record<PlantFamily, FamilyKB> = { geranium, vinca, impatiens, other: geranium };

export function careProfile(family: PlantFamily, phase: Phase): CareProfile {
  const p = KB[family][phase];
  return family === 'other' ? { ...p, confidence: 'unconfirmed' } : p;
}

export const MEDIUM_NOTE =
  'الفيرميكوليت يحتفظ بالماء ولا ينبغي اعتبار جفاف السطح دليلًا قاطعًا على جفاف الوسط كله. المسي الوسط بعمق بسيط قرب البذرة أو ارفعي الصينية لتقدير وزنها.';

export const TRUE_VS_COTYLEDON =
  'الأوراق الفلقية هما أول ورقتين، بسيطتان ملساوان ومتقابلتان. الورقة الحقيقية تظهر بينهما لاحقًا وتحمل شكل أوراق النبات الحقيقي بعروقه وحوافه.';
