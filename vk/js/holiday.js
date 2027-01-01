/** Новогоднее оформление. Включается по местной дате с 20 декабря по 14 января. */

export const HOLIDAY_GIFT = 500;

export function holidayActive(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return (month === 12 && day >= 20) || (month === 1 && day <= 14);
}

export function holidaySeason(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const year = date.getFullYear();
  return date.getMonth() === 0 ? year - 1 : year;
}

export const HOLIDAY_CAT_LINES = [
  "Снег вам к лицу. Жаль, порядок в гараже от этого не появляется.",
  "Я надел шарф. Вам, боюсь, и гирлянда не поможет удержать мастера.",
];
