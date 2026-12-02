interface PackingCategory {
  id: string;
  name: string;
  icon: string;
  items: { id: string; label: string }[];
  upcoming?: string;
}

// These two legacy IDs still describe the same tasks on existing passes.
export const categories: PackingCategory[] = [
  {
    id: 'documentacion', name: 'Documentación', icon: 'file',
    items: [
      { id: '0-0', label: 'Pasaporte' },
      { id: 'visa', label: 'Visa' },
      { id: 'vuelos', label: 'Vuelos' },
    ],
  },
  { id: 'ropa', name: 'Ropa', icon: 'hanger', items: [], upcoming: 'Próximamente' },
  {
    id: 'calzado', name: 'Calzado', icon: 'bag',
    items: [{ id: '2-0', label: 'Calzado cómodo' }], upcoming: 'Más indicaciones próximamente',
  },
  {
    id: 'pendientes', name: 'Pendientes antes de viajar', icon: 'check',
    items: [], upcoming: 'Próximamente',
  },
];

const available = categories.flatMap((category) => category.items);
export const totalTasks = available.length;
export const preparedCount = (checked: string[]) =>
  available.filter((task) => checked.includes(task.id)).length;
