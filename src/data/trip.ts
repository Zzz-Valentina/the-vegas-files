export type Role = 'invitada' | 'novia' | 'administradora';
export const roleNames: Record<Role, string> = {
  invitada: 'Invitada',
  novia: 'Novia',
  administradora: 'Administradora',
};
export type Reveal = 'visible' | 'partial' | 'hidden';
export type EventField = 'time' | 'title' | 'place' | 'dress' | 'description';
export const fieldNames: Record<EventField, string> = {
  time: 'Hora',
  title: 'Nombre',
  place: 'Lugar',
  dress: 'Vestimenta',
  description: 'Descripción',
};
export interface TripEvent {
  id: string;
  date: string;
  time: string;
  title: string;
  place: string;
  dress: string;
  description: string;
  status: Reveal;
  fields: EventField[];
  forBride?: boolean;
}
export const days = ['2027-03-25', '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29'];
export const initialEvents: TripEvent[] = [
  {
    id: 'arrival',
    date: days[0],
    time: '16:30',
    title: 'Encuentro en el lobby',
    place: 'Hotel Cielo · Recepción',
    dress: 'Cómoda para viajar',
    description:
      'Dejamos las maletas, repartimos las llaves y nos encontramos las nueve por primera vez.',
    status: 'visible',
    fields: [],
  },
  {
    id: 'toast',
    date: days[0],
    time: '19:30',
    title: 'Brindis al atardecer',
    place: 'Terraza Solana',
    dress: 'Un detalle rosa',
    description:
      'La primera copa del viaje nos espera en la terraza, con vistas a las luces del Strip.',
    status: 'visible',
    fields: [],
    forBride: true,
  },
  {
    id: 'surprise',
    date: days[1],
    time: '20:00',
    title: 'La mesa de los secretos',
    place: 'Salón Órbita',
    dress: 'Algo que brille',
    description: 'Una cena privada con una carta escrita entre todas para la novia.',
    status: 'partial',
    fields: ['dress'],
    forBride: true,
  },
  {
    id: 'desert',
    date: days[2],
    time: '09:30',
    title: 'Postales del desierto',
    place: 'Hotel Cielo · Entrada norte',
    dress: 'Zapatillas y gafas de sol',
    description: 'Salimos juntas hacia las rocas rojas para pasear y hacer las fotos del viaje.',
    status: 'visible',
    fields: [],
  },
  {
    id: 'secret',
    date: days[2],
    time: '21:00',
    title: 'Sesión de vinilos en la suite',
    place: 'Suite de la organizadora',
    dress: 'Tu conjunto favorito',
    description: 'Cada amiga ha escogido una canción para contar una historia.',
    status: 'hidden',
    fields: [],
  },
  {
    id: 'brunch',
    date: days[3],
    time: '11:00',
    title: 'Brunch entre amigas',
    place: 'Café Lucero',
    dress: 'Casual',
    description:
      'Una mesa larga, café sin prisas y tiempo para intercambiar nuestras fotos favoritas.',
    status: 'visible',
    fields: [],
  },
  {
    id: 'return',
    date: days[4],
    time: '08:00',
    title: 'Último café y regreso',
    place: 'Hotel Cielo · Lobby',
    dress: 'Lista para volar',
    description: 'Desayunamos y reunimos el equipaje para los traslados al aeropuerto.',
    status: 'visible',
    fields: [],
  },
];
export type PassStatus = 'pending' | 'approved' | 'rejected' | 'disabled';
export type Audience = 'invitada' | 'novia';
export interface Person {
  id: string;
  name: string;
  role: Role;
  status: PassStatus;
  group: number;
}
export const initialPeople: Person[] = [
  { id: 'luna', name: 'Luna Vega', role: 'invitada', status: 'approved', group: 0 },
  { id: 'alma', name: 'Alma Sol', role: 'novia', status: 'approved', group: 1 },
  { id: 'iris', name: 'Iris Mar', role: 'administradora', status: 'approved', group: 0 },
  { id: 'nora', name: 'Nora Luz', role: 'invitada', status: 'approved', group: 1 },
  { id: 'mara', name: 'Mara Vela', role: 'invitada', status: 'approved', group: 2 },
  { id: 'vera', name: 'Vera Río', role: 'invitada', status: 'approved', group: 2 },
  { id: 'ines', name: 'Inés Cima', role: 'invitada', status: 'approved', group: 1 },
  { id: 'lia', name: 'Lía Coral', role: 'invitada', status: 'pending', group: 2 },
  { id: 'cleo', name: 'Cleo Alba', role: 'invitada', status: 'pending', group: 0 },
];
export type Leg = 'llegada' | 'salida';
export interface Flight {
  code: string;
  airline: string;
  date: string;
  time: string;
  from: string;
  to: string;
  terminal: string;
  transfer: string;
}
export const flights: Record<Leg, Flight[]> = {
  llegada: [
    {
      code: 'CS 217',
      airline: 'Cielo Sur',
      date: days[0],
      time: '12:45',
      from: 'LAX',
      to: 'LAS',
      terminal: '1',
      transfer: 'Puerta 6 · Furgoneta coral',
    },
    {
      code: 'AL 408',
      airline: 'Aire Lila',
      date: days[0],
      time: '14:10',
      from: 'SFO',
      to: 'LAS',
      terminal: '3',
      transfer: 'Puerta 4 · Furgoneta lila',
    },
    {
      code: 'DS 112',
      airline: 'Desert Sky',
      date: days[0],
      time: '15:20',
      from: 'PHX',
      to: 'LAS',
      terminal: '1',
      transfer: 'Puerta 6 · Furgoneta azul',
    },
  ],
  salida: [
    {
      code: 'CS 218',
      airline: 'Cielo Sur',
      date: days[4],
      time: '11:30',
      from: 'LAS',
      to: 'LAX',
      terminal: '1',
      transfer: 'Lobby · Salida a las 08:30',
    },
    {
      code: 'AL 409',
      airline: 'Aire Lila',
      date: days[4],
      time: '12:50',
      from: 'LAS',
      to: 'SFO',
      terminal: '3',
      transfer: 'Lobby · Salida a las 09:45',
    },
    {
      code: 'DS 113',
      airline: 'Desert Sky',
      date: days[4],
      time: '14:00',
      from: 'LAS',
      to: 'PHX',
      terminal: '1',
      transfer: 'Lobby · Salida a las 11:00',
    },
  ],
};
export const categories = [
  {
    name: 'Documentación',
    icon: 'file',
    items: ['Pasaporte vigente', 'Documentos de entrada revisados', 'Reserva del hotel a mano'],
  },
  {
    name: 'Ropa',
    icon: 'hanger',
    items: ['Conjunto para la primera noche', 'Una prenda de abrigo', 'Un detalle rosa'],
  },
  { name: 'Calzado', icon: 'bag', items: ['Zapatillas cómodas', 'Zapatos para salir'] },
  {
    name: 'Belleza y cuidado personal',
    icon: 'star',
    items: ['Protector solar', 'Neceser de viaje'],
  },
  { name: 'Electrónica', icon: 'bolt', items: ['Cargador del móvil', 'Adaptador de enchufe'] },
  {
    name: 'Salud y artículos personales',
    icon: 'heart',
    items: ['Medicación personal', 'Botella reutilizable'],
  },
  {
    name: 'Pendientes antes de viajar',
    icon: 'check',
    items: ['Hacer el check-in del vuelo', 'Descargar las reservas'],
  },
] as const;
export const seedChecks = ['0-0', '0-2', '1-1', '2-0'];
export interface Notice {
  audience?: Audience;
  id: string;
  title: string;
  body: string;
}
export const initialNotices: Notice[] = [
  {
    id: 'meet',
    title: 'Punto de encuentro',
    body: 'Al aterrizar, busca a tu grupo junto a la puerta indicada en tu ficha de vuelo.',
  },
  {
    id: 'keys',
    title: 'Llaves de la habitación',
    body: 'Iris tendrá los sobres de bienvenida en la recepción del Hotel Cielo a partir de las 16:00.',
  },
];
