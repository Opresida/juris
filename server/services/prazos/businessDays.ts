/**
 * Cálculo de prazos em DIAS ÚTEIS conforme o calendário forense brasileiro:
 *  - fins de semana;
 *  - feriados nacionais fixos e móveis (base Páscoa / Computus);
 *  - recesso e suspensão de prazos de 20/12 a 20/01 (art. 220 CPC).
 *
 * Obs.: feriados estaduais/municipais e forenses locais variam por comarca —
 * evoluir para uma tabela de feriados por organização depois.
 */

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
function key(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
function easter(year: number): Date {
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
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const holidayCache = new Map<number, Set<string>>();

function holidaysFor(year: number): Set<string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;
  const set = new Set<string>();
  // Feriados nacionais fixos
  for (const f of ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"]) {
    set.add(`${year}-${f}`);
  }
  // Móveis (base Páscoa)
  const e = easter(year);
  set.add(key(addDays(e, -48))); // Segunda de Carnaval
  set.add(key(addDays(e, -47))); // Terça de Carnaval
  set.add(key(addDays(e, -2))); // Sexta-feira Santa
  set.add(key(addDays(e, 60))); // Corpus Christi
  holidayCache.set(year, set);
  return set;
}

/** Recesso/suspensão de prazos: 20/12 a 20/01 (art. 220 CPC). */
function inRecess(d: Date): boolean {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return (m === 12 && day >= 20) || (m === 1 && day <= 20);
}

export function isBusinessDay(d: Date): boolean {
  const wd = d.getDay();
  if (wd === 0 || wd === 6) return false;
  if (inRecess(d)) return false;
  return !holidaysFor(d.getFullYear()).has(key(d));
}

/** Data fatal = soma `days` dias úteis a partir do dia seguinte ao início
 *  (dies a quo não conta — art. 224 CPC). Retorna sempre um dia útil. */
export function addBusinessDays(start: Date, days: number): Date {
  let d = new Date(start);
  let counted = 0;
  while (counted < days) {
    d = addDays(d, 1);
    if (isBusinessDay(d)) counted++;
  }
  return d;
}

/** Dias úteis de `from` (exclusive) até `to` (inclusive). Negativo se `to` já passou. */
export function businessDaysBetween(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  if (a.getTime() === b.getTime()) return 0;
  const sign = b > a ? 1 : -1;
  let count = 0;
  let d = new Date(a);
  while (d.getTime() !== b.getTime()) {
    d = addDays(d, sign);
    if (isBusinessDay(d)) count += sign;
  }
  return count;
}

export function toISODate(d: Date): string {
  return key(d);
}
