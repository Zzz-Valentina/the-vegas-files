# The Vegas Files

Una invitación navegable para nueve amigas en Las Vegas, del 25 al 29 de marzo de 2027. Fase 1 en React, TypeScript y Vite. La interfaz está en español y la invitación conserva el subtítulo y la fecha en inglés.

## Abrir en la computadora

Necesitas Node.js 22.18 o posterior y npm. Desde PowerShell, abre la carpeta de este proyecto y ejecuta estos comandos. La instalación ya está hecha en el equipo de esta entrega.

```powershell
cd "C:\Users\Valentina\Documents\ChatGPT\Others Extras\the-vegas-files"
npm ci
npm run dev
```

Abre la dirección **Local** que imprime Vite. Por defecto utiliza `http://127.0.0.1:5173/` y elige otro puerto si está ocupado. Para detenerlo, pulsa Ctrl+C en esa terminal.

## Revisar desde el celular

Conecta el teléfono y la computadora a la misma Wi-Fi privada. En la carpeta del proyecto ejecuta:

```powershell
npm run dev -- --host 0.0.0.0
```

Abre en el teléfono la dirección **Network** que aparece en la terminal, incluido el puerto. Si Windows pide acceso para Node.js, elige la red privada. La vista depende de que la computadora siga encendida y el servidor en ejecución. Algunas redes de invitados aíslan sus dispositivos e impiden esta conexión.

## Recorrido de revisión

1. Desde la portada, **Abrir mi invitación** lleva al acceso. Prueba el registro con datos inventados para ver la cuenta pendiente. Los formularios se procesan en el navegador y descartan sus valores.
2. En **Modo demo → Invitada**, revisa el vuelo de ida y vuelta de Luna. Abre Preparativos, despliega una categoría y marca una tarea. Vuelve a Inicio para ver el nuevo progreso.
3. En **Administradora → Itinerario**, localiza *La mesa de los secretos*. En estado Parcial, activa Lugar. Cambia a Invitada y filtra por el 26 de marzo para comprobar la pista. La novia solo recibe actividades publicadas en su vista.
4. Publica el mismo evento. En el pase de **Novia**, aparecerá tanto en el itinerario como en las revelaciones para Alma. Su página también incluye la carta y la pista de bienvenida.
5. En **Administradora → Invitadas**, filtra por Pendientes y aprueba un pase. En **Avisos**, añade un mensaje y consúltalo desde **Información importante** en otro perfil.

El cambio de perfil conserva la sesión de demostración en la misma pestaña. Cada participante tiene su propio progreso de maleta. Una recarga restaura los ejemplos iniciales. Las pestañas y los dispositivos tienen sesiones independientes.

### Pantallas y rutas

| Pantalla | Ruta |
| --- | --- |
| Invitación | `/` |
| Acceso, registro y espera | `/acceso`, `/registro`, `/cuenta-pendiente` |
| Pases de invitada y novia | `/demo/invitada`, `/demo/novia` |
| Secciones de cada pase | `/itinerario`, `/preparativos`, `/vuelos`, `/sorpresas`, `/informacion` y `/perfil`, añadidos a la ruta del pase |
| Resumen de organización | `/demo/administradora` |
| Gestión | `/invitadas`, `/vuelos`, `/itinerario` y `/anuncios`, añadidos a la ruta de administración |

## Comprobaciones y compilación

```powershell
npm run lint
npm test
npm run build
npm run preview
```

`build` comprueba TypeScript y compila el modo de demostración en `dist/`. `preview` sirve ese resultado localmente. Las pruebas cubren la cuenta regresiva en la zona horaria de Las Vegas, los límites del día, la próxima actividad publicada, los campos revelados y la asignación de vuelos.

Para revisar la variante con el selector y las rutas de demostración desactivados, ejecuta `npm run build:release` y después `npm run preview`. El formulario se sustituye por un aviso de apertura futura. Para volver a revisar la demo compilada, ejecuta `npm run build`. El indicador de compilación está en `.env.demo`.

La revisión de esta entrega pasó las cuatro pruebas de dominio, ESLint y la compilación. En Chrome se comprobaron 19 rutas a ocho anchos entre 320 y 1440 px, los recorridos interactivos en perfiles emulados de iPhone 13, Pixel 5 e iPad, y la variante de lanzamiento con la demo desactivada. La revisión móvil se hizo mediante emulación en el navegador.

## Archivos principales

| Archivo | Responsabilidad |
| --- | --- |
| `src/App.tsx` | Rutas y selección de pantallas |
| `src/pages/Landing.tsx`, `Access.tsx` | Invitación y estados de acceso |
| `src/pages/Guest.tsx`, `Admin.tsx` | Experiencias de invitada, novia y organizadora |
| `src/components/` | Navegación, selector de perfil, iconos, tarjetas y controles comunes |
| `src/data/trip.ts` | Participantes ficticias, vuelos, agenda, categorías y avisos |
| `src/data/DemoProvider.tsx` | Estado en memoria y operaciones de demostración |
| `src/data/selectors.ts` | Calendario local, cálculo de próxima actividad y vistas por revelación |
| `src/styles/` | Diseño base, composición de portada y pantallas interiores |
| `public/art/` | Ilustraciones originales, optimizadas en WebP, con recorte móvil del Strip |
| `tests/trip.test.ts` | Pruebas con el ejecutor integrado de Node.js |

## Dirección artística

La portada combina una ilustración panorámica original con titulares en Barlow Condensed, acentos rosa y un pase de papel con código de barras ornamental. La composición vertical reserva la parte superior para el letrero. Las pantallas prácticas usan fondo claro, texto en DM Sans, controles táctiles y navegación inferior en móvil y tablet. Las animaciones responden a la preferencia del dispositivo para reducir movimiento.

Las fuentes se incluyen localmente y sus licencias acompañan la compilación en `public/licenses/`. Las postales se generaron con ImageGen. Los prompts completos y la correspondencia con los archivos están en [Arte original](docs/arte.md).

## Siguiente fase con Firebase

`firebase.json` prepara `dist/` como raíz estática y la reescritura de las rutas a `index.html`. El repositorio carece de un proyecto Firebase asociado. La Fase 1 funciona íntegramente en el navegador.

La siguiente fase requiere conectar Firebase Authentication, sustituir el proveedor de datos por un servicio de Firestore e implementar el flujo de aprobación, roles y permisos. Los vuelos privados y los campos secretos deberán estar en documentos con acceso restringido. Las vistas publicadas deberán contener exclusivamente los campos autorizados para cada audiencia. Los permisos se comprobarán mediante reglas y pruebas en el emulador.

La demo distribuye sus datos ficticios en el código del cliente. El selector sirve para revisar pantallas y la ocultación de campos representa la experiencia visual. Ambos deberán reemplazarse por controles verificados en el backend antes de incorporar información real.

