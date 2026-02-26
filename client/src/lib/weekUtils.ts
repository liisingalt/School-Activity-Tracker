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

// Estonian week: Tuesday (day 2) → Monday (day 1)
// Arvestusnädal starts on Tuesday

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

// Get the start of the Estonian tracking week (Tuesday)
export function getWeekStart(date: Date): Date {
  const day = getDay(date); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  // We want the previous Tuesday (or current if Tuesday)
  // Tuesday = 2
  let daysBack: number;
  if (day === 2) daysBack = 0; // Tuesday
  else if (day === 3) daysBack = 1; // Wednesday
  else if (day === 4) daysBack = 2; // Thursday
  else if (day === 5) daysBack = 3; // Friday
  else if (day === 6) daysBack = 4; // Saturday
  else if (day === 0) daysBack = 5; // Sunday
  else daysBack = 6; // Monday (go back to last Tuesday)

  const start = subDays(date, daysBack);
  start.setHours(0, 0, 0, 0);
  return start;
}

// Get the end of the Estonian tracking week (Monday)
export function getWeekEnd(weekStart: Date): Date {
  const end = addDays(weekStart, 6);
  end.setHours(23, 59, 59, 999);
  return end;
}

// Get all 7 days of the week (Tue–Mon)
export function getWeekDays(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

// Format week label for display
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

// Format date for API (YYYY-MM-DD)
export function formatDateForApi(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

// Get Estonian day abbreviation for a date
export function getDayAbbr(date: Date): string {
  const day = getDay(date); // 0=Sun, 1=Mon, 2=Tue, ...
  // Map to our order: Tue=0, Wed=1, Thu=2, Fri=3, Sat=4, Sun=5, Mon=6
  const dayMap: Record<number, string> = {
    2: "T",
    3: "K",
    4: "N",
    5: "R",
    6: "L",
    0: "P",
    1: "E",
  };
  return dayMap[day] || "?";
}

// Get full Estonian day name for a date
export function getDayFullName(date: Date): string {
  const day = getDay(date);
  const nameMap: Record<number, string> = {
    2: "Teisipäev",
    3: "Kolmapäev",
    4: "Neljapäev",
    5: "Reede",
    6: "Laupäev",
    0: "Pühapäev",
    1: "Esmaspäev",
  };
  return nameMap[day] || "?";
}

// Check if a date is Tuesday (first day of tracking week)
export function isTuesday(date: Date): boolean {
  return getDay(date) === 2;
}

// Check if student has >= 3 points this week (lottery eligible)
export function isLotteryEligible(studentLogs: { date: string }[], weekStart: Date): boolean {
  const weekDays = getWeekDays(weekStart);
  const count = studentLogs.filter((log) => {
    const logDate = parseISO(log.date);
    return weekDays.some((d) => isSameDay(d, logDate));
  }).length;
  return count >= 3;
}

// Get month start/end
export function getMonthBounds(date: Date): { start: string; end: string } {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return {
    start: formatDateForApi(start),
    end: formatDateForApi(end),
  };
}

// Format short date (e.g., "23.02")
export function formatShortDate(date: Date): string {
  return format(date, "d.MM");
}

// Parse Estonian month name
export const ESTONIAN_MONTHS = [
  "jaanuar", "veebruar", "märts", "aprill", "mai", "juuni",
  "juuli", "august", "september", "oktoober", "november", "detsember"
];

export function formatMonthLabel(date: Date): string {
  return format(date, "MMMM yyyy", { locale: et });
}
