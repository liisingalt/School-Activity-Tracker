import {
  startOfWeek,
  endOfWeek,
  addWeeks,
  subWeeks,
  format,
  eachDayOfInterval,
  isWithinInterval,
  getDay,
  addDays,
  subDays,
  parseISO,
  isSameDay,
} from "date-fns";
import { et } from "date-fns/locale";

export const EST_DAYS = ["E", "T", "K", "N", "R", "L", "P"] as const;
export const EST_DAY_NAMES = [
  "Esmaspäev",
  "Teisipäev",
  "Kolmapäev",
  "Neljapäev",
  "Reede",
  "Laupäev",
  "Pühapäev",
] as const;

export function getWeekStart(date: Date): Date {
  const day = getDay(date);
  let daysBack: number;
  if (day === 1) daysBack = 0;
  else if (day === 2) daysBack = 1;
  else if (day === 3) daysBack = 2;
  else if (day === 4) daysBack = 3;
  else if (day === 5) daysBack = 4;
  else if (day === 6) daysBack = 5;
  else daysBack = 6;

  const start = subDays(date, daysBack);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function getWeekEnd(weekStart: Date): Date {
  const end = addDays(weekStart, 6);
  end.setHours(23, 59, 59, 999);
  return end;
}

export function getWeekDays(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function formatWeekLabel(weekStart: Date): string {
  const weekEnd = getWeekEnd(weekStart);
  const startDay = format(weekStart, "d.");
  const startMonth = format(weekStart, "MMMM", { locale: et });
  const endDay = format(weekEnd, "d.");
  const endMonth = format(weekEnd, "MMMM", { locale: et });
  const year = format(weekEnd, "yyyy");

  if (startMonth === endMonth) {
    return `${startDay}–${endDay} ${startMonth} ${year}`;
  }
  return `${startDay} ${startMonth} – ${endDay} ${endMonth} ${year}`;
}

export function formatDateForApi(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function getDayAbbr(date: Date): string {
  const day = getDay(date);
  const dayMap: Record<number, string> = {
    1: "E",
    2: "T",
    3: "K",
    4: "N",
    5: "R",
    6: "L",
    0: "P",
  };
  return dayMap[day] || "?";
}

export function getDayFullName(date: Date): string {
  const day = getDay(date);
  const nameMap: Record<number, string> = {
    1: "Esmaspäev",
    2: "Teisipäev",
    3: "Kolmapäev",
    4: "Neljapäev",
    5: "Reede",
    6: "Laupäev",
    0: "Pühapäev",
  };
  return nameMap[day] || "?";
}

export function isMonday(date: Date): boolean {
  return getDay(date) === 1;
}

export function isLotteryEligible(studentLogs: { date: string }[], weekStart: Date): boolean {
  const weekDays = getWeekDays(weekStart);
  const count = studentLogs.filter((log) => {
    const logDate = parseISO(log.date);
    return weekDays.some((d) => isSameDay(d, logDate));
  }).length;
  return count >= 3;
}

export function getMonthBounds(date: Date): { start: string; end: string } {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return {
    start: formatDateForApi(start),
    end: formatDateForApi(end),
  };
}

export function formatShortDate(date: Date): string {
  return format(date, "d.MM");
}

export const ESTONIAN_MONTHS = [
  "jaanuar", "veebruar", "märts", "aprill", "mai", "juuni",
  "juuli", "august", "september", "oktoober", "november", "detsember"
];

export function formatMonthLabel(date: Date): string {
  return format(date, "MMMM yyyy", { locale: et });
}
