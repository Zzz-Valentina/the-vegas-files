import test from 'node:test';
import assert from 'node:assert/strict';
import { agendaFor, initialCalendarDay, monthWeeks } from '../src/data/calendar.ts';

test('marzo de 2027 ocupa cinco semanas de lunes a domingo y la selección sigue Las Vegas', () => {
  const weeks = monthWeeks('2027-03-25');
  assert.equal(weeks.length, 5);
  assert.equal(weeks[0][0], '2027-03-01');
  assert.deepEqual(weeks.at(-1), [
    '2027-03-29',
    '2027-03-30',
    '2027-03-31',
    null,
    null,
    null,
    null,
  ]);
  assert.equal(initialCalendarDay(new Date('2027-03-01T10:00:00Z')), '2027-03-25');
  assert.equal(initialCalendarDay(new Date('2027-03-27T06:59:59Z')), '2027-03-26');
  assert.equal(initialCalendarDay(new Date('2027-03-27T07:00:00Z')), '2027-03-27');
});
test('la agenda selecciona su fecha, ordena las horas y conserva los planes sin hora', () => {
  const date = '2027-03-26';
  const entries = agendaFor(
    [
      { date, id: 'later', time: '19:30', status: 'visible' },
      { date, id: 'untimed', status: 'visible' },
      { date, id: 'earlier', time: '11:00', status: 'visible' },
      { date, id: 'secret', time: '12:00', status: 'hidden' },
      { date: '2027-03-27', id: 'tomorrow', status: 'visible' },
    ],
    date,
  );
  assert.deepEqual(
    entries.map((row) => row.id),
    ['earlier', 'later', 'untimed'],
  );
});
