export const APP_TIMEZONE = "America/Bogota";

const BOGOTA_PARTS_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getFechaPartsColombia(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  const parts = BOGOTA_PARTS_FORMATTER.formatToParts(date);
  let year = 0;
  let month = 0;
  let day = 0;
  for (const p of parts) {
    if (p.type === "year") year = parseInt(p.value, 10);
    else if (p.type === "month") month = parseInt(p.value, 10);
    else if (p.type === "day") day = parseInt(p.value, 10);
  }
  return { year, month, day };
}

/**
 * Rango [inicioMes, finMes) en UTC correspondiente al mes calendario en Colombia (UTC-5 fijo, sin DST).
 */
export function getRangoMesColombia(anio: number, mes: number) {
  const inicioMes = new Date(Date.UTC(anio, mes - 1, 1, 5, 0, 0, 0));
  const finMes = new Date(Date.UTC(anio, mes, 1, 5, 0, 0, 0));
  return { inicioMes, finMes };
}

export function getRangoMesActualColombia(ahora: Date = new Date()) {
  const { year: anio, month: mes } = getFechaPartsColombia(ahora);
  const { inicioMes, finMes } = getRangoMesColombia(anio, mes);
  return { inicioMes, finMes, anio, mes };
}

export function getInicioDiaColombia(date: Date = new Date()): Date {
  const { year, month, day } = getFechaPartsColombia(date);
  return new Date(Date.UTC(year, month - 1, day, 5, 0, 0, 0));
}

export function getFinDiaColombia(date: Date = new Date()): Date {
  const { year, month, day } = getFechaPartsColombia(date);
  return new Date(Date.UTC(year, month - 1, day + 1, 5, 0, 0, 0) - 1);
}

export function diffDiasCalendarioColombia(
  fechaObjetivo: Date,
  fechaBase: Date = new Date()
): number {
  const obj = getFechaPartsColombia(fechaObjetivo);
  const base = getFechaPartsColombia(fechaBase);
  const utcObj = Date.UTC(obj.year, obj.month - 1, obj.day);
  const utcBase = Date.UTC(base.year, base.month - 1, base.day);
  return Math.round((utcObj - utcBase) / 86_400_000);
}

export function parseFechaInputColombia(
  raw: FormDataEntryValue | null
): Date | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T12:00:00-05:00`)
    : new Date(trimmed);
  return isNaN(date.getTime()) ? null : date;
}

export function formatFechaIsoColombia(d: Date | null | undefined): string {
  if (!d) return "";
  const { year, month, day } = getFechaPartsColombia(d);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function bucketKeyColombia(d: Date): string {
  const { year, month } = getFechaPartsColombia(d);
  return `${year}-${month}`;
}
