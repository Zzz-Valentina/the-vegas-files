const formatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function vegasInput(ms: number) {
  return formatter.format(ms).replace(' ', 'T');
}

// Match the entered wall clock in Las Vegas regardless of the device's time zone.
export function parseVegasInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return NaN;
  for (const offset of ['-07:00', '-08:00']) {
    const ms = Date.parse(value + offset);
    if (Number.isFinite(ms) && vegasInput(ms) === value) return ms;
  }
  return NaN;
}

export const deadlineLabel = (ms: number) => new Intl.DateTimeFormat('es-ES', {
  timeZone: 'America/Los_Angeles', dateStyle: 'medium', timeStyle: 'short',
}).format(ms) + ' · Las Vegas';
