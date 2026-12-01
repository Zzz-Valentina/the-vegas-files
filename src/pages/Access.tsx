import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DemoPicker } from '../components/Chrome';
import { AccessFrame } from '../components/AccessFrame';

type Mode = 'login' | 'register' | 'pending' | 'reset';
const titles: Record<Mode, string> = {
  login: 'Tu invitación',
  register: 'Solicita tu pase',
  pending: 'Cuenta pendiente',
  reset: 'Recupera tu acceso',
};
const descriptions: Record<Mode, string> = {
  login: 'Explora el formulario de muestra o elige uno de los tres pases públicos de la demo.',
  register: 'Prueba el registro con los datos ficticios del formulario.',
  pending: 'Así se presenta un pase pendiente en la demostración.',
  reset:
    'Esta pantalla muestra cómo sería la recuperación de una cuenta. La demo pública funciona sin contraseña.',
};
export function Access({ mode }: { mode: Mode }) {
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  return (
    <AccessFrame
      title={titles[mode]}
      label="Acceso de muestra"
      icon={mode === 'pending' ? 'clock' : 'ticket'}
    >
      <p>{descriptions[mode]}</p>
      {mode !== 'pending' && (
        <form
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === 'register') navigate('/cuenta-pendiente');
            else
              setMessage(
                mode === 'reset'
                  ? 'Demostración completada. No se envió ningún correo.'
                  : 'Elige un perfil en «Entrar en modo demo» para continuar.',
              );
          }}
        >
          {mode === 'register' && (
            <label>
              Nombre ficticio
              <input readOnly value="Luna Vega" />
            </label>
          )}
          <label>
            Correo de muestra
            <input readOnly type="email" value="luna@example.test" />
          </label>
          {mode !== 'reset' && (
            <label>
              Contraseña de muestra
              <input readOnly type="password" value="muestra-ficticia" autoComplete="off" />
            </label>
          )}
          <small>Los campos contienen ejemplos. El formulario funciona solo en esta pestaña.</small>
          <button className="button dark" type="submit">
            {mode === 'register'
              ? 'Ver solicitud pendiente'
              : mode === 'reset'
                ? 'Probar recuperación'
                : 'Probar inicio de sesión'}
          </button>
        </form>
      )}
      {message && (
        <p className="feedback" role="status">
          {message}
        </p>
      )}
      <div className="access-links">
        <DemoPicker text="Entrar en modo demo" variant="soft" />
        <Link to={mode === 'login' ? '/registro' : '/acceso'}>
          {mode === 'login' ? 'Solicitar registro' : 'Volver al acceso'}
        </Link>
        {mode === 'login' && <Link to="/recuperar">Olvidé mi contraseña</Link>}
      </div>
    </AccessFrame>
  );
}
