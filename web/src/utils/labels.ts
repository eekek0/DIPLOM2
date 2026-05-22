export const eventStatusLabels: Record<string, string> = {
  Draft: 'Черновик',
  Published: 'Опубликовано',
  InProgress: 'В процессе',
  Closed: 'Завершено',
  Cancelled: 'Отменено',
  '1': 'Черновик',
  '2': 'Опубликовано',
  '3': 'В процессе',
  '4': 'Завершено',
  '5': 'Отменено',
};

export function formatEventStatus(status: string | number): string {
  return eventStatusLabels[String(status)] ?? String(status);
}

export const eventScopeLabels: Record<string, string> = {
  University: 'Вузовское',
  InterUniversity: 'Межвузовское',
  City: 'Городское',
  International: 'Международное',
  Republican: 'Республиканское',
  '1': 'Вузовское',
  '2': 'Межвузовское',
  '3': 'Городское',
  '4': 'Международное',
  '5': 'Республиканское',
};

export const eventScopeOptions = [
  { value: 'University', label: 'Вузовское' },
  { value: 'InterUniversity', label: 'Межвузовское' },
  { value: 'City', label: 'Городское' },
  { value: 'International', label: 'Международное' },
  { value: 'Republican', label: 'Республиканское' },
];

export function formatEventScope(scope: string | number | undefined | null): string {
  if (scope === undefined || scope === null || scope === '') return '';
  return eventScopeLabels[String(scope)] ?? String(scope);
}

/** Краткие подписи направлений для интерфейса */
export const eventDirectionLabels: Record<string, string> = {
  OrphanagePatronage: 'Патронат детских домов',
  ElderlyPatronage: 'Патронат пожилых',
  SocialPsychLegalSupport: 'Соц. и юрид. поддержка',
  EnvironmentalProtection: 'Экология',
  IntellectualDevelopment: 'Интеллект. развитие',
  SportsTourism: 'Спорт и туризм',
  InformationSupport: 'Информобеспечение',
  CreativeDevelopment: 'Творчество',
  LeisureActivities: 'Досуг',
  RestorationAssistance: 'Реставрация',
  MilitaryGravesCare: 'Уход за захоронениями',
  HeritageConservation: 'Культурное наследие',
  '1': 'Патронат детских домов',
  '2': 'Патронат пожилых',
  '3': 'Соц. и юрид. поддержка',
  '4': 'Экология',
  '5': 'Интеллект. развитие',
  '6': 'Спорт и туризм',
  '7': 'Информобеспечение',
  '8': 'Творчество',
  '9': 'Досуг',
  '10': 'Реставрация',
  '11': 'Уход за захоронениями',
  '12': 'Культурное наследие',
};

/** Полные формулировки — подсказка при выборе направления */
export const eventDirectionTitles: Record<string, string> = {
  OrphanagePatronage: 'Социальное патронирование детских домов',
  ElderlyPatronage: 'Социальное патронирование пожилых людей',
  SocialPsychLegalSupport: 'Социально-психологическая и юридическая поддержка',
  EnvironmentalProtection: 'Экологическая защита',
  IntellectualDevelopment: 'Интеллектуальное развитие',
  SportsTourism: 'Спортивная и туристическая подготовка',
  InformationSupport: 'Информационное обеспечение',
  CreativeDevelopment: 'Творческое развитие',
  LeisureActivities: 'Досуговая деятельность',
  RestorationAssistance: 'Помощь в реставрационных работах',
  MilitaryGravesCare: 'Восстановление и уход за воинскими захоронениями',
  HeritageConservation: 'Историко-культурное и природное наследие',
};

export const eventDirectionOptions = [
  { value: 'OrphanagePatronage', label: eventDirectionLabels.OrphanagePatronage },
  { value: 'ElderlyPatronage', label: eventDirectionLabels.ElderlyPatronage },
  { value: 'SocialPsychLegalSupport', label: eventDirectionLabels.SocialPsychLegalSupport },
  { value: 'EnvironmentalProtection', label: eventDirectionLabels.EnvironmentalProtection },
  { value: 'IntellectualDevelopment', label: eventDirectionLabels.IntellectualDevelopment },
  { value: 'SportsTourism', label: eventDirectionLabels.SportsTourism },
  { value: 'InformationSupport', label: eventDirectionLabels.InformationSupport },
  { value: 'CreativeDevelopment', label: eventDirectionLabels.CreativeDevelopment },
  { value: 'LeisureActivities', label: eventDirectionLabels.LeisureActivities },
  { value: 'RestorationAssistance', label: eventDirectionLabels.RestorationAssistance },
  { value: 'MilitaryGravesCare', label: eventDirectionLabels.MilitaryGravesCare },
  { value: 'HeritageConservation', label: eventDirectionLabels.HeritageConservation },
] as const;

export function formatEventDirection(direction: string | number | undefined | null): string {
  if (direction === undefined || direction === null || direction === '') return '';
  return eventDirectionLabels[String(direction)] ?? String(direction);
}

export function eventDirectionTitle(direction: string | number | undefined | null): string {
  if (direction === undefined || direction === null || direction === '') return '';
  const key = String(direction);
  return eventDirectionTitles[key] ?? formatEventDirection(direction);
}

export function parseRewards(rewards?: string | null): string[] {
  if (!rewards) return [];
  try {
    const parsed = JSON.parse(rewards);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

const legacyRewardCodes: Record<string, string> = {
  thanks_letter: 'letter',
  gift_pack: 'merch',
  bonus_points: 'bonus',
  rating_points: 'points',
};

export function normalizeRewardCode(code: string): string {
  return legacyRewardCodes[code] ?? code;
}

export function normalizeRewardCodes(codes: string[]): string[] {
  return [...new Set(codes.map(normalizeRewardCode))];
}

export const rewardOptions = [
  { value: 'letter', label: 'Письма' },
  { value: 'certificate', label: 'Сертификаты' },
  { value: 'diploma', label: 'Дипломы' },
  { value: 'merch', label: 'Мерч' },
  { value: 'points', label: 'Баллы' },
  { value: 'bonus', label: 'Бонусы' },
];

export const donationStatusLabels: Record<string, string> = {
  Draft: 'Черновик',
  Active: 'Активная',
  Closed: 'Закрыта',
  '1': 'Черновик',
  '2': 'Активная',
  '3': 'Закрыта',
};

export function formatDonationStatus(status: string | number): string {
  return donationStatusLabels[String(status)] ?? String(status);
}

export function formatRewardLabel(reward: string): string {
  const code = normalizeRewardCode(reward);
  const map: Record<string, string> = {
    letter: 'Письма',
    certificate: 'Сертификаты',
    diploma: 'Дипломы',
    merch: 'Мерч',
    points: 'Баллы',
    bonus: 'Бонусы',
  };
  return map[code] ?? reward;
}
