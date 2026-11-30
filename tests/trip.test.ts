import test from 'node:test';
import assert from 'node:assert/strict';
import { daysToTrip, vegasDate, eventView, nextPublic } from '../src/data/selectors.ts';
import { initialEvents, initialPeople, flights } from '../src/data/trip.ts';

test('la cuenta regresiva usa días de calendario de Las Vegas, incluso al cambiar la hora', () => {
  assert.equal(vegasDate(new Date('2027-03-25T06:59:59Z')), '2027-03-24');
  assert.equal(daysToTrip(new Date('2027-03-25T06:59:59Z')), 1);
  assert.equal(daysToTrip(new Date('2027-03-25T07:00:00Z')), 0);
  assert.equal(daysToTrip(new Date('2027-03-13T23:00:00Z')), 12);
  assert.equal(daysToTrip(new Date('2027-04-04T20:00:00Z')), 0);
});
test('un pase parcial solo recibe los campos revelados y la novia solo recibe actividades publicadas', () => {
  const partial = initialEvents.find((e) => e.status === 'partial')!;
  assert.deepEqual(eventView(partial, 'invitada'), {
    id: partial.id,
    date: partial.date,
    status: 'partial',
    dress: partial.dress,
  });
  assert.equal(eventView(partial, 'novia'), null);
  const hidden = initialEvents.find((e) => e.status === 'hidden')!;
  assert.deepEqual(eventView(hidden, 'invitada'), {
    id: hidden.id,
    date: hidden.date,
    status: 'hidden',
  });
  assert.equal(eventView(hidden, 'novia'), null);
  assert.equal(eventView({ ...partial, status: 'visible' }, 'novia')?.title, partial.title);
});
test('la próxima actividad es la siguiente publicada por fecha y hora local', () => {
  assert.equal(nextPublic(initialEvents, new Date('2027-03-25T23:31:00Z'))?.id, 'toast');
  assert.equal(nextPublic(initialEvents, new Date('2027-03-26T04:00:00Z'))?.id, 'desert');
  assert.equal(nextPublic(initialEvents, new Date('2027-03-30T12:00:00Z')), undefined);
});
test('cada una de las nueve participantes tiene un vuelo de llegada y otro de salida', () => {
  assert.equal(new Set(initialPeople.map((p) => p.id)).size, 9);
  initialPeople.forEach((p) => {
    assert.equal(flights.llegada[p.group].to, 'LAS');
    assert.equal(flights.salida[p.group].from, 'LAS');
  });
});
