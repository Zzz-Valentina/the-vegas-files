import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoPicker } from '../components/Chrome';
import { Icon, Spark } from '../components/Icon';
import { demoEnabled } from '../data/DemoProvider';

export function Access({ mode }: { mode: 'login' | 'register' | 'pending' }) {
  const register = mode === 'register';
  const pending = mode === 'pending';
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  if (!demoEnabled)
    return (
      <main className="not-found" id="contenido" tabIndex={-1}>
        <Icon name="ticket" size={32} />
        <h1>Tu pase, próximamente</h1>
        <p>El acceso privado estará disponible cuando la organizadora abra el registro.</p>
        <Link className="button dark" to="/">
          Volver a la portada
        </Link>
      </main>
    );
  return (
    <main className="access-page" id="contenido" tabIndex={-1}>
      <div className="access-layout">
        <aside className="access-print" aria-label="Postal ilustrada de Nevada">
          <img alt="" src="/art/desert.webp" />
          <div>
            <Spark />
            <p>Greetings from</p>
            <strong>NEVADA</strong>
          </div>
        </aside>
        <section className="access-form">
          <Link className="backlink" to="/">
            <Icon name="back" size={15} />
            Portada
          </Link>
          <p className="eyebrow">
            <Icon name={pending ? 'clock' : 'ticket'} size={17} /> Acceso de muestra
          </p>
          <h1>{pending ? 'Cuenta pendiente' : register ? 'Solicita tu pase' : 'Tu invitación'}</h1>
          <p>
            {pending
              ? 'En la experiencia definitiva, la organizadora revisará tu solicitud antes de darte acceso al viaje. Esta es una vista previa de la espera.'
              : register
                ? 'Prueba el formulario con datos inventados para ver el estado de aprobación.'
                : 'Explora el formulario de acceso o entra directamente con un perfil de demostración.'}
          </p>
          {!pending && (
            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                e.currentTarget.reset();
                if (register) navigate('/cuenta-pendiente');
                else
                  setMessage(
                    'Formulario revisado. Elige un perfil en «Entrar en modo demo» para continuar.',
                  );
              }}
            >
              {register && (
                <label>
                  Nombre ficticio
                  <input required name="alias" maxLength={70} pattern=".*\S.*" placeholder="Luna" />
                </label>
              )}
              <label>
                Correo de muestra
                <input required type="email" placeholder="luna@example.com" autoComplete="off" />
              </label>
              <label>
                Contraseña de muestra
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Al menos 6 caracteres"
                  autoComplete="new-password"
                  aria-describedby="form-note"
                />
              </label>
              <small id="form-note">
                Formulario local. Usa datos inventados. Las contraseñas se descartan al enviar.
              </small>
              <button className="button dark" type="submit">
                {register ? 'Ver solicitud pendiente' : 'Probar inicio de sesión'}
              </button>
            </form>
          )}
          {message && (
            <p className="feedback" role="status">
              {message}
            </p>
          )}
          {pending && (
            <p className="note">
              <Icon name="info" />
              Simulación. No se ha creado una cuenta ni enviado una solicitud.
            </p>
          )}
          <div className="access-links">
            <DemoPicker text="Entrar en modo demo" variant="soft" />
            <Link to={register || pending ? '/acceso' : '/registro'}>
              {register || pending ? 'Volver al acceso' : 'Solicitar registro'}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
