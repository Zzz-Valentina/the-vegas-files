import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { roleNames } from '../data/trip';
import { watchRoster, type Account } from '../firebase/accounts';
import { PrivateGuest } from '../firebase/PrivateGuest';
import { useSession } from '../firebase/Session';
import type { Audience } from '../firebase/travel';
import { GuestSection } from './GuestSection';
import { AccountGate } from './PrivateAccess';
import '../styles/preview.css';

export function UserPreview() {
  const { audiencia, uid, section } = useParams();
  const { phase, account } = useSession();
  if (phase !== 'ready' || account?.status !== 'approved') return <AccountGate />;
  if (account.role !== 'administradora') return <Navigate replace to="/viaje" />;
  if (audiencia !== 'invitada' && audiencia !== 'novia')
    return <Navigate replace to="/vista/invitada" />;
  if (section === 'mesa') {
    const home = '/vista/' + audiencia + (uid ? '/pase/' + encodeURIComponent(uid) : '');
    return <Navigate replace to={home} />;
  }
  return <AudiencePreview key={audiencia} audience={audiencia} />;
}

function AudiencePreview({ audience }: { audience: Audience }) {
  const { uid, section } = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [roster, setRoster] = useState<Account[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(
    () =>
      watchRoster(
        (people, confirmed) => setRoster(confirmed ? people : null),
        () => setFailed(true),
        audience,
      ),
    [audience],
  );
  // Only a server-confirmed, approved member of this audience may supply a personal UID.
  const participant = roster?.find(
    (person) => person.id === uid && person.role === audience && person.status === 'approved',
  );
  const base =
    '/vista/' + audience + (participant ? '/pase/' + encodeURIComponent(participant.id) : '');
  const suffix = section ? '/' + section : '';
  return (
    <main id="contenido" tabIndex={-1} className="trip-main">
      <div className="trip-crumb">
        <Link to="/" state={{ previewFrom: pathname }}>
          Portada
        </Link>
        <Icon name="next" size={12} />
        <span>Vista de usuaria</span>
      </div>
      <section className="preview-workspace" aria-label="Vista de usuaria">
        <div className="preview-banner-top">
          <strong>
            <Icon name="ticket" size={19} /> Vista previa de{' '}
            {participant?.name ?? roleNames[audience]} · Solo lectura
          </strong>
          <Link className="preview-return" to="/viaje">
            <Icon name="back" size={16} /> Volver a mi panel
          </Link>
        </div>
        <div className="preview-settings">
          <div className="preview-controls">
            <nav className="segmented" aria-label="Perfil de vista previa">
              {(['invitada', 'novia'] as const).map((role) => (
                <Link
                  key={role}
                  aria-current={audience === role ? 'page' : undefined}
                  to={role === audience ? base + suffix : '/vista/' + role + suffix}
                >
                  {roleNames[role]}
                </Link>
              ))}
            </nav>
            <label>
              Participante
              <select
                value={participant?.id ?? ''}
                disabled={!roster?.length}
                onChange={(event) => {
                  const next = event.target.value;
                  navigate(
                    '/vista/' +
                      audience +
                      (next ? '/pase/' + encodeURIComponent(next) : '') +
                      suffix,
                  );
                }}
              >
                <option value="">Solo el perfil</option>
                {roster?.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!participant && (
            <p role="status">
              {failed
                ? 'No se pudo consultar la lista de participantes.'
                : !roster
                  ? 'Consultando participantes aprobadas…'
                  : uid
                    ? 'Esta participante no está disponible en este perfil.'
                    : roster.length
                      ? 'Selecciona una participante para consultar sus vuelos, maleta y cuentas.'
                      : 'Aún no hay participantes aprobadas con este perfil. Los datos personales se muestran vacíos.'}
            </p>
          )}
        </div>
        <PrivateGuest key={base} preview={{ audience, base }} account={participant}>
          <GuestSection section={section} account={participant} />
        </PrivateGuest>
      </section>
    </main>
  );
}
