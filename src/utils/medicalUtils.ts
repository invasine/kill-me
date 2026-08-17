export type DrugForm = 
  | 'tablet' 
  | 'syrup' 
  | 'eye_drops' 
  | 'ear_drops' 
  | 'oral_drops' 
  | 'nasal_spray' 
  | 'inhaler' 
  | 'topical' 
  | 'supp' 
  | 'inj' 
  | 'sachet' 
  | 'cap' 
  | 'patch'
  | 'unknown';

export const getDrugForm = (drugName: string): DrugForm => {
  const nameUpper = drugName.toUpperCase();
  if (nameUpper.includes('SYRUP') || nameUpper.includes('SUSP') || nameUpper.includes('SYR')) return 'syrup';
  if (nameUpper.includes('EYE DROP') || nameUpper.includes('EYE/EAR DROPS')) return 'eye_drops';
  if (nameUpper.includes('EAR DROP')) return 'ear_drops';
  if (nameUpper.includes('ORAL DROP') || nameUpper.includes('DROP')) return 'oral_drops';
  if (nameUpper.includes('NASAL SPRAY') || nameUpper.includes('NOSE SPRAY') || nameUpper.includes('AQUA ')) return 'nasal_spray';
  if (nameUpper.includes('INHALER') || nameUpper.includes('EVOHALER') || nameUpper.includes('TURBUHALER') || nameUpper.includes('AER')) return 'inhaler';
  if (nameUpper.includes('CREAM') || nameUpper.includes('OINT') || nameUpper.includes('GEL') || nameUpper.includes('LOTION')) return 'topical';
  if (nameUpper.includes('SUPP') || nameUpper.includes('ENEMA')) return 'supp';
  if (nameUpper.includes('INJ') || nameUpper.includes('AMP') || nameUpper.includes('VIAL') || nameUpper.includes('SYRINGE') || nameUpper.includes('I.V') || nameUpper.includes('I.M')) return 'inj';
  if (nameUpper.includes('SACHET') || nameUpper.includes('PACKET')) return 'sachet';
  if (nameUpper.includes('CAP') || nameUpper.includes('CAPSULE')) return 'cap';
  if (nameUpper.includes('PATCH')) return 'patch';
  if (nameUpper.includes('TAB') || nameUpper.includes('TABLET')) return 'tablet';
  return 'tablet'; // default fallback
};

export const getDrugFormIcon = (form: DrugForm): string => {
  switch (form) {
    case 'syrup': return '🥄'; // Syrup/Suspension
    case 'tablet': return '💊'; // Tablet
    case 'cap': return '💊'; // Capsule
    case 'inj': return '💉'; // Injection
    case 'eye_drops': return '👁️'; // Eye Drops
    case 'ear_drops': return '👂'; // Ear Drops
    case 'oral_drops': return '💧'; // Oral Drops
    case 'nasal_spray': return '👃'; // Nasal Spray
    case 'inhaler': return '💨'; // Inhaler
    case 'topical': return '🧴'; // Cream/Ointment
    case 'supp': return '💊'; // Suppository
    case 'sachet': return '🥡'; // Sachet
    case 'patch': return '🩹'; // Patch
    default: return '💊';
  }
};

export const getSuggestedDoses = (form: DrugForm): { label: string, value: string }[] => {
  switch (form) {
    case 'syrup':
      return [
        { label: '2.5 سم كل 12 س', value: '2.5 سم كل 12 ساعة' },
        { label: '3 سم كل 8 س', value: '3 سم كل 8 ساعات' },
        { label: '5 سم كل 12 س', value: '5 سم كل 12 ساعة' },
        { label: '5 سم كل 8 س', value: '5 سم كل 8 ساعات' },
        { label: '7.5 سم كل 12 س', value: '7.5 سم كل 12 ساعة' },
        { label: '10 سم كل 12 س', value: '10 سم كل 12 ساعة' },
      ];
    case 'tablet':
      return [
        { label: 'قرص كل 24 س', value: 'قرص كل 24 ساعة' },
        { label: 'قرص كل 12 س', value: 'قرص كل 12 ساعة' },
        { label: 'قرص كل 8 س', value: 'قرص كل 8 ساعات' },
        { label: 'نصف قرص كل 12 س', value: 'نصف قرص كل 12 ساعة' },
        { label: 'قرصين كل 12 س', value: 'قرصين كل 12 ساعة' },
      ];
    case 'cap':
      return [
        { label: 'كبسولة كل 24 س', value: 'كبسولة كل 24 ساعة' },
        { label: 'كبسولة كل 12 س', value: 'كبسولة كل 12 ساعة' },
        { label: 'كبسولة كل 8 س', value: 'كبسولة كل 8 ساعات' },
      ];
    case 'oral_drops':
      return [
        { label: '5 نقط كل 12 س', value: '5 نقط بالفم كل 12 ساعة' },
        { label: '10 نقط كل 12 س', value: '10 نقط بالفم كل 12 ساعة' },
        { label: '15 نقطة كل 8 س', value: '15 نقطة بالفم كل 8 ساعات' },
      ];
    case 'eye_drops':
      return [
        { label: 'نقطة بالعين كل 12 س', value: 'نقطة بالعين كل 12 ساعة' },
        { label: 'نقطة بالعين كل 8 س', value: 'نقطة بالعين كل 8 ساعات' },
        { label: 'نقطة بالعين كل 6 س', value: 'نقطة بالعين كل 6 ساعات' },
        { label: 'نقطة بالعين كل 4 س', value: 'نقطة بالعين كل 4 ساعات' },
      ];
    case 'ear_drops':
      return [
        { label: 'نقطتين بالأذن كل 12 س', value: 'نقطتين بالأذن كل 12 ساعة' },
        { label: 'نقطتين بالأذن كل 8 س', value: 'نقطتين بالأذن كل 8 ساعات' },
      ];
    case 'nasal_spray':
      return [
        { label: 'بخة بكل فتحة / 12 س', value: 'بخة بكل فتحة أنف كل 12 ساعة' },
        { label: 'بختين بكل فتحة / 12 س', value: 'بختين بكل فتحة أنف كل 12 ساعة' },
      ];
    case 'inhaler':
      return [
        { label: 'بخة كل 12 س', value: 'بخة عن طريق الفم كل 12 ساعة' },
        { label: 'بختين كل 12 س', value: 'بختين عن طريق الفم كل 12 ساعة' },
        { label: 'بختين عند اللزوم', value: 'بختين عن طريق الفم عند اللزوم' },
      ];
    case 'topical':
      return [
        { label: 'دهان مرتين يومياً', value: 'دهان مرتين يومياً' },
        { label: 'دهان 3 مرات يومياً', value: 'دهان 3 مرات يومياً' },
        { label: 'دهان مساءاً', value: 'دهان مساءاً' },
      ];
    case 'supp':
      return [
        { label: 'لبوسة كل 12 س', value: 'لبوسة كل 12 ساعة' },
        { label: 'لبوسة كل 8 س', value: 'لبوسة كل 8 ساعات' },
        { label: 'لبوسة عند اللزوم', value: 'لبوسة عند اللزوم' },
      ];
    case 'inj':
      return [
        { label: 'حقنة عضل / 24 س', value: 'حقنة عضل كل 24 ساعة' },
        { label: 'حقنة عضل / 12 س', value: 'حقنة عضل كل 12 ساعة' },
        { label: 'حقنة وريد / 12 س', value: 'حقنة وريد كل 12 ساعة' },
      ];
    case 'sachet':
      return [
        { label: 'كيس على نصف كوب ماء / 12 س', value: 'كيس على نصف كوب ماء كل 12 ساعة' },
        { label: 'كيس على نصف كوب ماء / 8 س', value: 'كيس على نصف كوب ماء كل 8 ساعات' },
      ];
    case 'patch':
      return [
        { label: 'لصقة يومياً', value: 'لصقة يومياً' },
        { label: 'لصقة كل 3 أيام', value: 'لصقة كل 3 أيام' },
      ];
    default:
      return [
        { label: 'مرة يومياً', value: 'مرة يومياً' },
        { label: 'مرتين يومياً', value: 'مرتين يومياً' },
        { label: '3 مرات يومياً', value: '3 مرات يومياً' },
      ];
  }
};

export const parseDoseShortcode = (shortcode: string, drugName: string = ''): { dose: string; duration: string } | null => {
  const unit = getDrugForm(drugName);

  const getDoseText = (amount: string, unit: DrugForm) => {
    const num = parseFloat(amount);
    if (isNaN(num)) return amount;
    
    switch (unit) {
      case 'syrup':
        return `${amount} سم`;
      case 'eye_drops':
        if (num === 1) return 'نقطة بالعين';
        if (num === 2) return 'نقطتين بالعين';
        return `${num} نقط بالعين`;
      case 'ear_drops':
        if (num === 1) return 'نقطة بالأذن';
        if (num === 2) return 'نقطتين بالأذن';
        return `${num} نقط بالأذن`;
      case 'oral_drops':
        if (num === 1) return 'نقطة بالفم';
        if (num === 2) return 'نقطتين بالفم';
        return `${num} نقط بالفم`;
      case 'nasal_spray':
        if (num === 1) return 'بخة بكل فتحة أنف';
        if (num === 2) return 'بختين بكل فتحة أنف';
        return `${num} بخات بكل فتحة أنف`;
      case 'inhaler':
        if (num === 1) return 'بخة عن طريق الفم';
        if (num === 2) return 'بختين عن طريق الفم';
        return `${num} بخات عن طريق الفم`;
      case 'topical':
        return 'دهان';
      case 'supp':
        if (num === 1) return 'لبوسة';
        if (num === 2) return 'لبوستين';
        return `${num} لبوسات`;
      case 'inj':
        if (num === 1) return 'حقنة';
        if (num === 2) return 'حقنتين';
        return `${num} حقن`;
      case 'sachet':
        if (num === 1) return 'كيس';
        if (num === 2) return 'كيسين';
        return `${num} أكياس`;
      case 'cap':
        if (num === 1) return 'كبسولة';
        if (num === 2) return 'كبسولتين';
        return `${num} كبسولات`;
      case 'patch':
        if (num === 1) return 'لصقة';
        if (num === 2) return 'لصقتين';
        return `${num} لصقات`;
      case 'tablet':
      default:
        if (num === 0.5) return 'نصف قرص';
        if (num === 1) return 'قرص';
        if (num === 2) return 'قرصين';
        return `${num} أقراص`;
    }
  };

  const parseFreq = (timesPerDay: number) => {
    if (timesPerDay === 1) return "كل 24 ساعة";
    if (timesPerDay === 2) return "كل 12 ساعة";
    if (timesPerDay === 3) return "كل 8 ساعات";
    if (timesPerDay === 4) return "كل 6 ساعات";
    return `كل ${timesPerDay} ساعات`;
  };

  const parseDuration = (daysStr: string) => {
    const days = parseInt(daysStr, 10);
    if (isNaN(days)) return `لمدة ${daysStr}`;
    if (days === 0) return 'بانتظام';
    if (days === 1) return 'لمدة يوم';
    if (days === 2) return 'لمدة يومين';
    if (days >= 3 && days <= 10) return `لمدة ${days} أيام`;
    return `لمدة ${days} يوم`;
  };

  // 1. Check for basic "123" pattern
  if (/^\d{3}$/.test(shortcode)) {
    const amount = shortcode[0];
    const timesPerDay = parseInt(shortcode[1], 10);
    const days = shortcode[2];
    
    let doseText = getDoseText(amount, unit);
    if (unit === 'topical') doseText = 'دهان';
    
    const freqText = parseFreq(timesPerDay);
    const durationText = parseDuration(days);
    
    return {
      dose: `${doseText} ${freqText}`,
      duration: durationText
    };
  }
  
  // 2. Allow for parts with spaces e.g. "1 12 3" (amount, hours, days) or "2.5 12 5"
  const parts = shortcode.split(/[\s-]/);
  if (parts.length === 3) {
    const amount = parts[0];
    const hours = parseInt(parts[1], 10);
    const days = parts[2];
    
    let doseText = getDoseText(amount, unit);
    if (unit === 'topical') doseText = 'دهان';
    
    const durationText = parseDuration(days);
    
    return {
      dose: `${doseText} كل ${hours} ساعة`,
      duration: durationText
    };
  }

  return null;
};
