/** Пороги совпадают с VolunteerActivityRating на API */

export const volunteerRatingGuide = {
  title: 'Рейтинг активности волонтёра',
  intro:
    'Звёзды показывают опыт участника по завершённым мероприятиям (с отметкой «посетил»). Без посещений звёзд нет.',
  rules: [
    { stars: 0, label: 'Без звёзд', events: '0 мероприятий', hours: '—' },
    { stars: 1, label: '★', events: '1', hours: 'до 10 ч' },
    { stars: 2, label: '★★', events: '2–3', hours: '10–29 ч' },
    { stars: 3, label: '★★★', events: '4–6', hours: '30–59 ч' },
    { stars: 4, label: '★★★★', events: '7–10', hours: '60–99 ч' },
    { stars: 5, label: '★★★★★', events: '11 и более', hours: '100+ ч' },
  ],
  note: 'Итоговый уровень — максимум из оценки по числу мероприятий и по волонтёрским часам (после первого посещения).',
} as const;

export function calculateActivityStars(eventsAttended: number, totalHours: number): number {
  if (eventsAttended <= 0) return 0;
  const byEvents = eventsAttended === 1 ? 1 : eventsAttended <= 3 ? 2 : eventsAttended <= 6 ? 3 : eventsAttended <= 10 ? 4 : 5;
  const byHours = totalHours < 10 ? 1 : totalHours < 30 ? 2 : totalHours < 60 ? 3 : totalHours < 100 ? 4 : 5;
  return Math.max(byEvents, byHours);
}
