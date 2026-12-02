import { art } from '../data/assets';
import { demoEnabled } from '../data/environment';
import { plannedParticipants } from '../data/trip';
import { Link } from 'react-router-dom';
import { DemoPicker, Footer } from '../components/Chrome';
import { Icon, Spark } from '../components/Icon';

const files = [
  {
    title: 'El itinerario',
    kicker: 'Agenda del viaje',
    img: 'desert',
    alt: 'Carretera de Nevada entre mesas de arenisca al atardecer',
    icon: 'compass',
    path: '/itinerario',
  },
  {
    title: 'Los preparativos',
    kicker: 'Antes de despegar',
    img: 'flight',
    alt: 'Una maleta azul ante un ventanal del aeropuerto',
    icon: 'bag',
    path: '/preparativos',
  },
  {
    title: 'Las sorpresas',
    kicker: 'Revelaciones',
    img: 'lounge',
    alt: 'Una copa rosa en una barra iluminada al anochecer',
    icon: 'star',
    path: '/sorpresas',
  },
];
export function Landing({ base, cta, admin }: { base?: string; cta?: string; admin?: boolean } = {}) {
  function filePath(path: string) {
    if (admin && path === '/preparativos') return '/vista/invitada/preparativos';
    if (admin && path === '/sorpresas') return '/viaje/solo-novia';
    return (base ?? (demoEnabled ? '/demo/invitada' : '/viaje')) + path;
  }
  return (
    <>
      <main id="contenido" tabIndex={-1} className="landing">
        <section className="hero" aria-labelledby="cover-title">
          <picture className="hero-art">
            <source media="(max-width: 640px)" srcSet={art('strip-mobile.webp')} />
            <img
              src={art('strip-sunset.webp')}
              alt="Ilustración del Strip de Las Vegas al atardecer con palmeras y un gran letrero de carretera"
              fetchPriority="high"
            />
          </picture>
          <div className="hero-shade" />
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="cover-tag">
                <span /> Invitación al viaje
              </div>
              <h1 id="cover-title" aria-label="The Vegas Files">
                <span>THE VEGAS</span>
                <em>FILES</em>
              </h1>
              <p className="hero-sub" lang="en">
                A Vegas Bachelorette Experience.
              </p>
              <p className="hero-message">Lo que pasa en Vegas empieza aquí.</p>
              <div className="hero-actions">
                <Link className="button primary" to={base ?? '/acceso'}>
                  <Icon name="ticket" />
                  {cta ?? 'Abrir mi invitación'}
                </Link>
                <DemoPicker text="Explorar demo" variant="plain" />
              </div>
            </div>
            <div className="photo-caption">
              <span className="photo-index" />
              <span>LAS VEGAS STRIP, NV</span>
            </div>
          </div>
        </section>
        <div className="ticket-band" id="viaje">
          <div className="trip-ticket">
            <div className="ticket-head">
              <span className="ticket-symbol">
                <Icon name="ticket" size={27} />
              </span>
              <span className="ticket-label">Pase de viaje</span>
            </div>
            <div className="ticket-cell">
              <span className="ticket-label">Destino</span>
              <strong>Las Vegas, NV</strong>
            </div>
            <div className="ticket-cell">
              <span className="ticket-label">Fechas</span>
              <strong lang="en">March 25–29, 2027</strong>
            </div>
            <div className="ticket-cell group-cell">
              <span className="ticket-label">Pasajeras</span>
              <strong>{plannedParticipants} participantes</strong>
            </div>
            <div className="ticket-stub" aria-hidden="true">
              <div className="barcode" />
              <span>LAS · 0327</span>
            </div>
          </div>
        </div>
        <section className="archive" id="archivos" aria-labelledby="archive-title">
          <div className="archive-heading">
            <div>
              <p className="eyebrow">
                <span className="tiny-rule" /> El viaje
              </p>
              <h2 id="archive-title">
                Dentro del archivo<span>.</span>
              </h2>
            </div>
            <Spark size={39} />
          </div>
          <div className="postcard-grid">
            {files.map((f) => (
              <Link
                key={f.img}
                to={filePath(f.path)}
                className="postcard"
              >
                <div className="postcard-img">
                  <img
                    src={art(f.img + '.webp')}
                    loading="lazy"
                    alt={f.alt}
                    width="724"
                    height="724"
                  />
                </div>
                <div className="postcard-info">
                  <span className="eyebrow">{f.kicker}</span>
                  <h3>{f.title}</h3>
                  <span className="post-icon">
                    <Icon name={f.icon} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <Footer home={base} />
    </>
  );
}
