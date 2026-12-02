import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Title } from '../components/TripUI';

const sections = [
  ['mesa', 'La mesa familiar', 'Predicciones, fichas y resultados', 'star'],
  ['mi-pase', 'Mi perfil', 'Mi pase y mi número de la suerte', 'user'],
  ['vuelos', 'Vuelos', 'Llegadas y salidas del grupo', 'plane'],
  ['anuncios', 'Avisos', 'Mensajes para las participantes', 'bell'],
  ['informacion', 'Información del viaje', 'Alojamiento y contactos', 'pin'],
  ['solo-novia', 'Solo para la novia', 'Pistas y cartas', 'heart'],
];

export function AdminMore() {
  return (
    <>
      <Title kicker="Panel de organización" title="Más" />
      <nav className="utility-grid more-sections" aria-label="Más opciones del panel">
        {sections.map(([path, label, description, icon]) => (
          <Link key={path} to={'/viaje/' + path} className="utility">
            <Icon name={icon} />
            <span>
              <strong>{label}</strong>
              <small>{description}</small>
            </span>
            <Icon name="next" size={16} />
          </Link>
        ))}
      </nav>
    </>
  );
}
