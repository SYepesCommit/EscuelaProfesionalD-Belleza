/**
 * Utilidad de festivos oficiales de Colombia (Ley 51 de 1983 - Ley Emiliani).
 * Calcula festivos fijos, festivos trasladables al lunes siguiente y festivos
 * dependientes de la fecha de Pascua para cualquier año.
 */

export interface ColombianHoliday {
  dateKey: string; // YYYY-MM-DD
  name: string;
}

function toDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Traslada una fecha al lunes siguiente si no cae en lunes (Ley Emiliani). */
function moveToNextMonday(year: number, monthIndex: number, day: number): Date {
  const date = new Date(year, monthIndex, day, 12, 0, 0);
  const dayOfWeek = date.getDay(); // 0=Dom, 1=Lun, ... 6=Sáb
  if (dayOfWeek === 1) return date;
  const daysUntilMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
  return addDays(date, daysUntilMonday);
}

/** Algoritmo gregoriano anónimo para calcular el Domingo de Pascua. */
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=Marzo, 4=Abril
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day, 12, 0, 0);
}

const holidayCache = new Map<number, Map<string, string>>();

export function getColombianHolidaysMap(year: number): Map<string, string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;

  const map = new Map<string, string>();
  const addHoliday = (date: Date, name: string) => {
    map.set(toDateKey(date), name);
  };

  // Festivos fijos
  addHoliday(new Date(year, 0, 1, 12, 0, 0), 'Año Nuevo');
  addHoliday(new Date(year, 4, 1, 12, 0, 0), 'Día del Trabajo');
  addHoliday(new Date(year, 6, 20, 12, 0, 0), 'Día de la Independencia');
  addHoliday(new Date(year, 7, 7, 12, 0, 0), 'Batalla de Boyacá');
  addHoliday(new Date(year, 11, 8, 12, 0, 0), 'Inmaculada Concepción');
  addHoliday(new Date(year, 11, 25, 12, 0, 0), 'Navidad');

  // Festivos trasladables (Ley Emiliani)
  addHoliday(moveToNextMonday(year, 0, 6), 'Reyes Magos');
  addHoliday(moveToNextMonday(year, 2, 19), 'Día de San José');
  addHoliday(moveToNextMonday(year, 5, 29), 'San Pedro y San Pablo');
  addHoliday(moveToNextMonday(year, 7, 15), 'Asunción de la Virgen');
  addHoliday(moveToNextMonday(year, 9, 12), 'Día de la Raza');
  addHoliday(moveToNextMonday(year, 10, 1), 'Todos los Santos');
  addHoliday(moveToNextMonday(year, 10, 11), 'Independencia de Cartagena');

  // Festivos basados en Pascua
  const easter = getEasterSunday(year);
  addHoliday(addDays(easter, -3), 'Jueves Santo');
  addHoliday(addDays(easter, -2), 'Viernes Santo');
  addHoliday(addDays(easter, 43), 'Ascensión del Señor');
  addHoliday(addDays(easter, 64), 'Corpus Christi');
  addHoliday(addDays(easter, 71), 'Sagrado Corazón de Jesús');

  holidayCache.set(year, map);
  return map;
}

/**
 * Devuelve el nombre del festivo colombiano si la fecha corresponde a uno,
 * o `null` si es un día hábil/normal.
 */
export function getColombianHolidayName(date: Date): string | null {
  const localNoon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
  const map = getColombianHolidaysMap(localNoon.getFullYear());
  return map.get(toDateKey(localNoon)) ?? null;
}

export function isColombianHoliday(date: Date): boolean {
  return getColombianHolidayName(date) !== null;
}
