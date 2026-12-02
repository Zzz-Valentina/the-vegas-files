import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { applyActionCode, checkActionCode, confirmPasswordReset } from 'firebase/auth';
import { AccessFrame } from '../components/AccessFrame';
import { firebaseServices, services } from '../firebase/client';
import { endSession, refreshSession } from '../firebase/Session';

type Screen =
  | { kind: 'checking' | 'invalid' | 'expired' | 'unavailable' }
  | { kind: 'ready' | 'success'; email: string };

function failure(error: unknown): Screen {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  if (code === 'auth/expired-action-code') return { kind: 'expired' };
  if (
    ['auth/invalid-action-code', 'auth/user-not-found', 'auth/user-disabled'].includes(String(code))
  )
    return { kind: 'invalid' };
  return { kind: 'unavailable' };
}

export function EmailActionPage({ search }: { search: string }) {
  const [action, setAction] = useState(search);
  const [message, setMessage] = useState('');
  if (action) return <EmailAction search={action} />;

  function openLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = String(new FormData(event.currentTarget).get('link') ?? '').trim();
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      setMessage('Copia el enlace completo desde el correo que recibiste.');
      return;
    }
    const project = services?.auth.app.options;
    const origins = [
      'https://' + project?.authDomain,
      'https://' + project?.projectId + '.web.app',
    ];
    const mode = url.searchParams.get('mode');
    const code = url.searchParams.get('oobCode');
    if (
      !project ||
      !origins.includes(url.origin) ||
      url.username ||
      url.password ||
      !['/__/auth/action', '/auth/accion', '/auth/accion/'].includes(url.pathname) ||
      (mode !== 'verifyEmail' && mode !== 'resetPassword') ||
      !code?.trim()
    ) {
      setMessage(
        'Usa el enlace de verificación o de recuperación que recibiste de The Vegas Files.',
      );
      return;
    }
    // Keep the pasted code in memory and use only this app's configured Auth instance.
    setAction(new URLSearchParams({ mode, oobCode: code }).toString());
  }
  return (
    <AccessFrame title="Usa el enlace de tu correo" label="Tu invitación">
      <p>
        En el mensaje de The Vegas Files, copia la dirección del enlace de verificación o
        recuperación y pégala aquí.
      </p>
      <form onSubmit={openLink}>
        <label>
          Enlace del correo
          <input
            name="link"
            type="url"
            required
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
          />
        </label>
        <button className="button dark">Comprobar enlace</button>
      </form>
      {message && (
        <p role="status" className="feedback">
          {message}
        </p>
      )}
    </AccessFrame>
  );
}

function EmailAction({ search }: { search: string }) {
  const params = new URLSearchParams(search);
  const mode = params.get('mode');
  const code = params.get('oobCode');
  const reset = mode === 'resetPassword';
  const nativeMode = [
    'recoverEmail',
    'verifyAndChangeEmail',
    'revertSecondFactorAddition',
  ].includes(mode ?? '');
  const [screen, setScreen] = useState<Screen>({ kind: 'checking' });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    let active = true;
    async function inspect() {
      if (!code || (mode !== 'verifyEmail' && !reset)) {
        setScreen({ kind: 'invalid' });
        return;
      }
      try {
        const { auth } = firebaseServices();
        const info = await checkActionCode(auth, code);
        await auth.authStateReady();
        if (!active) return;
        if (info.operation !== (reset ? 'PASSWORD_RESET' : 'VERIFY_EMAIL') || !info.data.email) {
          setScreen({ kind: 'invalid' });
          return;
        }
        setScreen({ kind: 'ready', email: info.data.email });
      } catch (error) {
        if (active) setScreen(failure(error));
      }
    }
    void inspect();
    return () => {
      active = false;
    };
  }, [code, mode, reset, attempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !code || screen.kind !== 'ready') return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    if (reset && password !== form.get('repeatPassword')) {
      setNote('Las contraseñas deben coincidir.');
      return;
    }
    setBusy(true);
    setNote('');
    try {
      const { auth } = firebaseServices();
      if (reset) {
        await confirmPasswordReset(auth, code, password);
      } else {
        await applyActionCode(auth, code);
        const user = auth.currentUser;
        if (user && user.email === screen.email) {
          try {
            await refreshSession(user);
          } catch {
            setNote('Si tu pase aún pide verificación, pulsa «Ya verifiqué mi correo».');
          }
        }
      }
      setScreen({ kind: 'success', email: screen.email });
    } catch (error) {
      if (
        reset &&
        error &&
        typeof error === 'object' &&
        'code' in error &&
        ['auth/weak-password', 'auth/password-does-not-meet-requirements'].includes(
          String(error.code),
        )
      ) {
        setNote('Elige una contraseña más robusta e inténtalo otra vez.');
      } else {
        setScreen(failure(error));
      }
    } finally {
      setBusy(false);
    }
  }

  // Firebase shares one callback across templates. Keep its original handler for other account actions.
  if (nativeMode && code && mode && services) {
    const { auth } = services;
    const target = new URL('/__/auth/action', 'https://' + auth.config.authDomain);
    target.search = new URLSearchParams({
      mode,
      oobCode: code,
      apiKey: auth.config.apiKey,
      lang: 'es',
    }).toString();
    return (
      <AccessFrame title="Gestiona tu cuenta" label="Acceso privado">
        <a className="button dark" href={target.href} referrerPolicy="no-referrer">
          Continuar con Firebase
        </a>
      </AccessFrame>
    );
  }

  if (screen.kind === 'success') {
    const user = firebaseServices().auth.currentUser;
    const differentUser = user && user.email !== screen.email;
    return (
      <AccessFrame
        title={reset ? 'Contraseña actualizada' : 'Correo verificado'}
        label="Tu invitación"
      >
        <p>
          {reset
            ? 'Ya puedes entrar con tu nueva contraseña.'
            : 'Tu correo está confirmado. Abre tu pase para consultar el estado de tu solicitud. La organizadora revisará las solicitudes pendientes.'}
        </p>
        {differentUser ? (
          <>
            <p>
              En esta pestaña hay otra sesión abierta. Cambia de cuenta para entrar con{' '}
              {screen.email}.
            </p>
            <button
              className="button dark"
              onClick={() =>
                void endSession().catch(() =>
                  setNote('No se pudo cerrar la sesión. Inténtalo otra vez.'),
                )
              }
            >
              Cambiar de cuenta
            </button>
          </>
        ) : (
          <Link className="button dark" replace to={user && !reset ? '/viaje' : '/acceso'}>
            {user && !reset ? 'Ver mi pase' : 'Ir al acceso'}
          </Link>
        )}
        {!reset && !user && (
          <p>
            Si tienes el registro abierto en otra pestaña, vuelve allí y pulsa «Ya verifiqué mi
            correo».
          </p>
        )}
        {note && <p role="status">{note}</p>}
      </AccessFrame>
    );
  }
  if (screen.kind !== 'ready') {
    const retry = screen.kind === 'unavailable';
    const checking = screen.kind === 'checking';
    const title = checking
      ? 'Comprobando tu enlace'
      : retry
        ? 'No se pudo comprobar el enlace'
        : screen.kind === 'expired'
          ? 'El enlace ha caducado'
          : 'Enlace no válido';
    return (
      <AccessFrame title={title} label="Acceso privado">
        <p role="status">
          {checking
            ? 'Un momento, estamos consultando tu enlace.'
            : retry
              ? 'Comprueba tu conexión y vuelve a intentarlo.'
              : reset
                ? 'El enlace puede haber caducado o haberse utilizado. Solicita otro para cambiar tu contraseña.'
                : 'El enlace puede estar incompleto, caducado o ya utilizado. Entra en tu pase para comprobar su estado o pedir otro enlace.'}
        </p>
        {retry && (
          <button
            className="button soft"
            onClick={() => {
              setScreen({ kind: 'checking' });
              setAttempt(attempt + 1);
            }}
          >
            Volver a intentar
          </button>
        )}
        {!checking && (
          <Link className="button dark" replace to={reset ? '/recuperar' : '/acceso'}>
            {reset ? 'Solicitar otro enlace' : 'Ir al acceso'}
          </Link>
        )}
      </AccessFrame>
    );
  }
  return (
    <AccessFrame
      title={reset ? 'Elige una nueva contraseña' : 'Confirma tu correo'}
      label="Tu invitación"
    >
      <p>
        {reset ? 'Vas a cambiar la contraseña de' : 'Confirma que este es el correo de tu pase'}{' '}
        <strong className="action-email">{screen.email}</strong>.
      </p>
      <form onSubmit={submit}>
        {reset && (
          <>
            <label>
              Nueva contraseña{' '}
              <input
                name="password"
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
              />
            </label>
            <label>
              Repite la contraseña{' '}
              <input
                name="repeatPassword"
                type="password"
                minLength={8}
                required
                autoComplete="new-password"
              />
            </label>
            <p>Usa al menos ocho caracteres.</p>
          </>
        )}
        <button className="button dark" disabled={busy}>
          {busy ? 'Un momento…' : reset ? 'Guardar contraseña' : 'Confirmar mi correo'}
        </button>
      </form>
      {note && (
        <p role="status" className="feedback">
          {note}
        </p>
      )}
    </AccessFrame>
  );
}
