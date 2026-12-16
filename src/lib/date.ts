// The restaurant's timezone decides what "today" is
// (daily stock checks, dashboard spending, "no future dates").
const TIME_ZONE = "Asia/Beirut";

// today's date in the restaurant, as "YYYY-MM-DD"
export function today(): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

// "YYYY-MM-DD" -> Date for a @db.Date column
export function toDbDate(date: string): Date {
    return new Date(`${date}T00:00:00.000Z`);
}

// Date from a @db.Date column -> "YYYY-MM-DD"
export function fromDbDate(date: Date): string {
    return date.toISOString().slice(0, 10);
}

// "YYYY-MM-DD" plus a number of days (can be negative) -> "YYYY-MM-DD"
export function addDays(date: string, days: number): string {
    const result = toDbDate(date);
    result.setUTCDate(result.getUTCDate() + days);
    return fromDbDate(result);
}
