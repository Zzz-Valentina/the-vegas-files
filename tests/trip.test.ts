import test from 'node:test';
import assert from 'node:assert/strict';
import { daysToTrip, vegasDate, eventView, nextPublic, ticketLink, type EventView } from '../src/data/selectors.ts';
import { initialEvents, initialPeople, flights, plannedParticipants } from '../src/data/trip.ts';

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
  const arrival = initialEvents.find(e => e.kind === 'arrival')!;
  assert.equal(arrival.time, '');
  assert.equal(nextPublic(initialEvents, new Date('2027-03-25T06:59:59Z')), arrival);
  assert.equal(nextPublic(initialEvents, new Date('2027-03-25T23:31:00Z'))?.id, 'toast');
  assert.equal(nextPublic(initialEvents, new Date('2027-03-26T04:00:00Z')), arrival);
  assert.equal(nextPublic(initialEvents, new Date('2027-03-26T07:00:00Z'))?.id, 'desert');
  assert.equal(nextPublic(initialEvents, new Date('2027-03-30T12:00:00Z')), undefined);
});
test('el tiempo transcurrido nunca abre actividades ocultas ni parciales', () => {
  const schedule: EventView[] = [
    { id: 'secret', date: '2027-03-26', time: '10:00', status: 'hidden' },
    { id: 'clue', date: '2027-03-26', time: '11:00', status: 'partial' },
    { id: 'show', date: '2027-03-26', time: '19:30', timeZone: 'America/Los_Angeles', status: 'visible' },
  ];
  assert.equal(nextPublic(schedule, new Date('2027-03-24T11:00:00Z')), undefined);
  assert.equal(nextPublic(schedule, new Date('2027-03-27T02:29:59Z'))?.id, 'show');
  assert.equal(nextPublic(schedule, new Date('2027-03-27T02:31:00Z')), undefined);
  assert.equal(ticketLink('https://example.test/boletos'), 'https://example.test/boletos');
  assert.equal(ticketLink('javascript:void(0)'), undefined);
});
test('cada participante prevista tiene un vuelo de muestra de llegada y otro de salida', () => {
  assert.equal(new Set(initialPeople.map((p) => p.id)).size, plannedParticipants);
  initialPeople.forEach((p) => {
    assert.equal(flights.llegada[p.group].to, 'LAS');
    assert.equal(flights.salida[p.group].from, 'LAS');
  });
});
