const clock = '(\\d{1,2}):(\\d{2})';
const shift = new RegExp(`^${clock}\\s*([+-])\\s*(\\d+(?:\\.\\d+)?)\\s*(minutes?|minutos?|min|hours?|horas?|h)$`, 'i');
const difference = new RegExp(`^${clock}\\s*-\\s*${clock}$`);
const valid = (hour, minute) => Number(hour) < 24 && Number(minute) < 60;

export function calculateClock(expression) {
  if (typeof expression !== 'string' || expression.length > 100) return null;
  const input = expression.trim();
  const delta = input.match(difference);
  if (delta) {
    const [, h1, m1, h2, m2] = delta;
    if (!valid(h1, m1) || !valid(h2, m2)) return null;
    return `${input} = ${(Number(h1) - Number(h2)) * 60 + Number(m1) - Number(m2)} minutos (mismo dia)`;
  }
  const parts = input.match(shift);
  if (!parts) return null;
  const [, hour, minute, sign, amount, unit] = parts;
  if (!valid(hour, minute)) return null;
  const duration = Number(amount) * (/^h/i.test(unit) ? 3600 : 60) * (sign === '-' ? -1 : 1);
  if (!Number.isFinite(duration) || Math.abs(duration) > 366 * 86400 || !Number.isInteger(duration)) return null;
  const origin = Date.UTC(2000, 0, 1);
  const result = new Date(origin + (Number(hour) * 3600 + Number(minute) * 60 + duration) * 1000);
  const day = Math.floor((result.getTime() - origin) / 86400000);
  const time = result.toISOString().slice(11, result.getUTCSeconds() ? 19 : 16);
  return `${input} = ${time}; desplazamiento de dia: ${day}`;
}
