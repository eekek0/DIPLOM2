/** ЗФ — заочный факультет */
export const FACULTIES = ['ФАИС', 'ЭФ', 'ГЭФ', 'МТФ', 'МСФ', 'ЗФ'] as const;

export const facultyFilterOptions = [
  { value: '', label: 'Все факультеты' },
  ...FACULTIES.map((faculty) => ({ value: faculty, label: faculty })),
];
