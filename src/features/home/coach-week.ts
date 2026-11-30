/** Semaine du lundi au dimanche, désignée par son lundi (`AAAA-MM-JJ`) : « du 30 nov. au 6 déc. ». */
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export function weekRangeLabel(week: string): string {
  const [y, m, d] = week.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d));
  const end = new Date(start.getTime() + 6 * 86_400_000);
  const fmt = (date: Date) => `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
  return `du ${fmt(start)} au ${fmt(end)}`;
}
