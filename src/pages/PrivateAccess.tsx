import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { AccessFrame } from '../components/AccessFrame';
import { firebaseServices, localEmulators } from '../firebase/client';
import { endSession, refreshSession, useSession } from '../firebase/Session';
import { provision } from '../firebase/accounts';

function friendly(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? error.code : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Revisa la dirección de correo.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'Elige una contraseña más robusta.';
    case 'auth/user-disabled':
      return 'La cuenta está desactivada. Contacta con la organizadora.';
    case 'auth/too-many-requests':
      return 'Hay demasiados intentos. Espera un momento antes de repetir.';
    case 'auth/network-request-failed':
      return localEmulators
        ? 'Comprueba que los emuladores locales estén en ejecución.'
        : 'Comprueba tu conexión e inténtalo otra vez.';
    default:
      return 'No se ha podido completar la operación. Revisa los datos o recupera tu contraseña.';
  }
}
function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function run(action: () => Promise<string | void>) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      setMessage((await action()) || '');
    } catch (error) {
      setMessage(friendly(error));
    } finally {
      setBusy(false);
    }
  }
  return {
    busy,
    run,
    feedback: message ? (
      <p role="status" className="feedback">
        {message}
      </p>
    ) : null,
  };
}
export function SignOutButton() {
  const { run, busy, feedback } = useAction();
  return (
    <>
      <button className="demo-trigger outline" disabled={busy} onClick={() => void run(endSession)}>
        Cerrar sesión
      </button>
      {feedback}
    </>
  );
}
export function PrivateAccess({ mode }: { mode: 'register' | 'login' | 'reset' }) {
  const session = useSession();
  const { state } = useLocation();
  const { busy, run, feedback } = useAction();
  const register = mode === 'register',
    reset = mode === 'reset';
  if (session.phase === 'loading')
    return (
      <AccessFrame title="Abriendo tu pase" label="Acceso privado">
        <p role="status">Comprobando la sesión…</p>
      </AccessFrame>
    );
  if (session.user && !reset) {
    const from =
      typeof state?.from === 'string' && /^\/(?:viaje|vista)(?:\/|\?|$)/.test(state.from)
        ? state.from
        : '/viaje';
    return <Navigate replace to={from} />;
  }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const email = String(values.get('email')).trim();
    void run(async () => {
      const { auth } = firebaseServices();
      if (reset) {
        try {
          await sendPasswordResetEmail(auth, email);
        } catch (error) {
          if (
            !(
              error &&
              typeof error === 'object' &&
              'code' in error &&
              error.code === 'auth/user-not-found'
            )
          )
            throw error;
        }
        return 'Si la dirección corresponde a una cuenta, recibirás instrucciones para recuperar el acceso.';
      }
      const password = String(values.get('password'));
      if (register) {
        const name = String(values.get('name')).trim();
        if (!name) return 'Escribe tu nombre.';
        const { user } = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(user, { displayName: name });
        await sendEmailVerification(user);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    });
  };
  return (
    <AccessFrame
      title={register ? 'Solicita tu pase' : reset ? 'Recupera tu acceso' : 'Tu invitación'}
      label="Acceso privado"
    >
      <p>
        {register
          ? 'Crea tu cuenta y verifica tu correo. La organizadora revisará tu solicitud.'
          : reset
            ? 'Introduce el correo de tu pase para solicitar el enlace de recuperación.'
            : 'Entra con el correo y la contraseña de tu pase.'}
      </p>
      {session.phase === 'setup' ? (
        <p className="note">
          La organizadora está preparando la conexión privada. El acceso estará disponible cuando
          termine la configuración de Firebase.
        </p>
      ) : (
        <form onSubmit={submit}>
          {register && (
            <label>
              Nombre
              <input name="name" required maxLength={70} autoComplete="given-name" />
            </label>
          )}
          <label>
            Correo electrónico
            <input name="email" required type="email" autoComplete="email" />
          </label>
          {!reset && (
            <label>
              Contraseña
              <input
                name="password"
                required
                type="password"
                minLength={register ? 8 : undefined}
                autoComplete={register ? 'new-password' : 'current-password'}
              />
            </label>
          )}
          <button className="button dark" disabled={busy}>
            {busy
              ? 'Un momento…'
              : register
                ? 'Solicitar registro'
                : reset
                  ? 'Enviar enlace'
                  : 'Iniciar sesión'}
          </button>
        </form>
      )}
      {feedback}
      <div className="access-links">
        {reset && <Link to="/auth/accion">Usar el enlace recibido</Link>}
        {mode === 'login' ? (
          <>
            <Link to="/registro">Solicitar registro</Link>
            <Link to="/recuperar">Olvidé mi contraseña</Link>
          </>
        ) : (
          <Link to="/acceso">Volver al acceso</Link>
        )}
      </div>
    </AccessFrame>
  );
}
export function AccountGate() {
  const { phase, user, account } = useSession();
  const { pathname, search, hash } = useLocation();
  const { run, busy, feedback } = useAction();
  if (phase === 'anonymous' || phase === 'setup')
    return <Navigate to="/acceso" replace state={{ from: pathname + search + hash }} />;
  if (phase === 'ready' && account?.status === 'approved') return <Navigate to="/viaje" replace />;
  const titles = {
    pending: 'Cuenta pendiente',
    rejected: 'Solicitud rechazada',
    disabled: 'Pase desactivado',
    approved: 'Pase aprobado',
  };
  const messages = {
    pending:
      'Tu correo está verificado. La organizadora revisará tu pase y esta página se actualizará al recibir su decisión.',
    rejected:
      'La organizadora ha rechazado tu solicitud. Puedes contactar con ella para revisarla.',
    disabled:
      'La organizadora ha desactivado este pase. Contacta con ella si necesitas recuperar el acceso.',
    approved: '',
  };
  const title =
    phase === 'verify'
      ? 'Verifica tu correo'
      : phase === 'name'
        ? 'Completa tu solicitud'
        : phase === 'error'
          ? 'Conexión pendiente'
          : account
            ? titles[account.status]
            : 'Comprobando tu pase';
  return (
    <AccessFrame title={title} label="Estado de tu pase" icon="clock">
      {phase === 'verify' && user && (
        <>
          <p>
            Abre el mensaje de verificación enviado a {user.email} y confirma tu dirección. Después
            podrás consultar tu solicitud.
          </p>
          <p>Si el mensaje no llega, revisa el correo no deseado o pide otro enlace.</p>
          <p>
            Si al abrirlo aparece un error, puedes{' '}
            <Link to="/auth/accion">usar el enlace recibido</Link> aquí.
          </p>
          <div className="access-links">
            <button
              className="button dark"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await refreshSession(user);
                  if (!user.emailVerified) return 'El correo sigue pendiente de verificación.';
                })
              }
            >
              Ya verifiqué mi correo
            </button>
            <button
              className="button soft"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await sendEmailVerification(user);
                  return 'Enlace de verificación enviado.';
                })
              }
            >
              Reenviar enlace
            </button>
          </div>
        </>
      )}
      {phase === 'name' && user && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = String(new FormData(e.currentTarget).get('name'));
            void run(() => provision(user, name));
          }}
        >
          <label>
            Nombre
            <input required maxLength={70} name="name" />
          </label>
          <button className="button dark" disabled={busy}>
            Enviar solicitud
          </button>
        </form>
      )}
      {phase === 'ready' && account && <p>{messages[account.status]}</p>}
      {phase === 'loading' && <p role="status">Consultando la sesión y el estado de aprobación…</p>}
      {phase === 'error' && (
        <>
          <p>Comprueba la conexión. Si el problema continúa, consulta a la organizadora.</p>
          <button className="button soft" onClick={() => window.location.reload()}>
            Volver a intentar
          </button>
        </>
      )}
      {feedback}
      {user && (
        <div className="access-links">
          <button className="button soft" onClick={() => void run(endSession)} disabled={busy}>
            Cerrar sesión
          </button>
        </div>
      )}
    </AccessFrame>
  );
}
