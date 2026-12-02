import assert from 'node:assert/strict';
import test from 'node:test';
import { categories, preparedCount, totalTasks } from '../src/data/packing.ts';

test('solo las cuatro tareas disponibles cuentan y sus identificadores conservan el significado', () => {
  const tasks = categories.flatMap((category) => category.items);
  assert.deepEqual(Object.fromEntries(tasks.map(({ label, id }) => [label, id])), {
    Pasaporte: '0-0', Visa: 'visa', Vuelos: 'vuelos', 'Calzado cómodo': '2-0',
  });
  assert.equal(totalTasks, 4);
  assert.equal(preparedCount(['0-0', '0-1', '0-2', '1-1', '2-0', '2-0']), 2);
  assert.equal(preparedCount(['0-0', 'visa', 'vuelos', '2-0', '6-1']), 4);
});
