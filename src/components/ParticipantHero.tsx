import { daysToTrip, vegasDate } from '../data/selectors';
import { days } from '../data/trip';
import StripArtwork from './StripArtwork';
import '../styles/participant.css';

export function ParticipantHero({ name, bride, now }: { name: string; bride: boolean; now: Date }) {
  const remaining = daysToTrip(now);
  return (
    <section className="participant-hero" aria-labelledby="participant-heading">
      <StripArtwork />
      <div className="hero-shade" />
      <div className="participant-copy">
        <p className="cover-tag"><span />{bride ? 'El pase de la novia' : 'Tu pase de invitada'}</p>
        <h1 id="participant-heading">
          {name ? <>{bride ? 'Vegas es tuya, ' : 'Hola, '}<em>{bride ? 'Ana' : name}</em></> : 'Así se verá tu pase'}
        </h1>
        <p className="hero-sub">{bride ? 'Tu familia, una ciudad y un viaje preparado para ti' : 'Tu aventura en Las Vegas comienza aquí'}</p>
        <div className="participant-countdown">
          <span>25–29 MAR 2027</span>
          <strong>{remaining ? remaining + (remaining === 1 ? ' día para Vegas' : ' días para Vegas') : vegasDate(now) <= days[4] ? '¡Ya en Vegas!' : 'Viaje finalizado'}</strong>
        </div>
      </div>
    </section>
  );
}
