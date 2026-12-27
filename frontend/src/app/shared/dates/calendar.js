export function calendarGrid(year, month) {
  const blanks = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return [
    ...Array(blanks).fill(null),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ];
}
