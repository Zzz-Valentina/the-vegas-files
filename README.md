# The Vegas Files

Plataforma del viaje a Las Vegas en React, TypeScript y Vite. La versión privada utiliza Firebase Authentication por correo y contraseña, Cloud Firestore y Firebase Hosting clásico en el proyecto `the-vegas-files`. La interfaz conserva la portada Vegas Sunset, los tres pases y la navegación móvil. [Abrir la web](https://the-vegas-files.web.app/) · [Dirección artística](docs/arte.md)

## Trabajar con datos de prueba

Instala las dependencias con `npm ci`. Para los emuladores se necesita Java 21 y para las pruebas de navegador, Google Chrome. Abre dos terminales en la carpeta del proyecto. Ejecuta `npm run emulators` en la primera y `npm run dev:local` en la segunda. Abre la dirección local de Vite. El proyecto de desarrollo se llama `demo-vegas-files`. La terminal de Authentication muestra los enlaces de verificación y recuperación para los buzones ficticios. La consola de los emuladores está en `http://127.0.0.1:4000/`.

Para recorrer las pantallas aprobadas con los nombres y vuelos de muestra, ejecuta `npm run dev:demo`. Ese modo guarda los cambios en memoria. El compilado de producción excluye la entrada de demo y sus datos. Los emuladores y la demostración visual funcionan por separado.

## Verificar el correo o recuperar la contraseña

Si el correo abre una página de Firebase con un error, copia la dirección completa del enlace y pégala en **Usar el enlace recibido**, disponible en la pantalla de verificación y en **Recupera tu acceso**. La página comprueba el código con Firebase Authentication. Después de verificar tu correo, vuelve a tu pase para que la organizadora pueda revisar la solicitud. [Usar el enlace recibido](https://the-vegas-files.web.app/auth/accion)

La URL de acción para todas las plantillas es `https://the-vegas-files.web.app/auth/accion`. Para conectarla, abre **Authentication → Plantillas → Verificación de dirección de correo → Editar → Personalizar URL de acción** en el proyecto `the-vegas-files`. Introduce la URL sin parámetros y guarda. Si Firebase devuelve `EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`, solicita a soporte que habilite esa URL y el asunto de verificación **You're on the list — Verifica tu invitación**. [Plantillas del proyecto](https://console.firebase.google.com/project/the-vegas-files/authentication/emails) · [Soporte de Firebase](https://firebase.google.com/support/troubleshooter/contact)

## Activar la primera administradora

1. En la web privada, registra tu nombre, correo y contraseña. Abre el mensaje de verificación y vuelve a **Ya verifiqué mi correo**. Espera a que aparezca **Cuenta pendiente**.
2. En la consola de Firebase del proyecto `the-vegas-files`, ve a **Authentication → Usuarios**. Comprueba el correo verificado y copia el UID de tu propia cuenta.
3. En **Firestore Database → Datos → accounts**, abre el documento de ese UID. Verifica que el campo `email` corresponde a tu buzón. Cambia en la misma operación `role` a `administradora` y `status` a `approved`. Conserva los demás campos.
4. La sesión abierta mostrará el panel de organización. Desde **Invitadas** podrás aprobar solicitudes, asignar los pases de invitada o novia, rechazar, desactivar y reactivar. La desactivación del pase corta las lecturas privadas de las sesiones abiertas. En los emuladores se sigue el mismo procedimiento con una identidad ficticia.

La aplicación solo permite que una persona verificada cree su propio pase pendiente. La asignación inicial del rol administrativo requiere acceso de confianza a la consola del proyecto.

## Gestionar el viaje desde el móvil

- **Vuelos.** Cada participante guarda o modifica su llegada y su salida en **Mi perfil → Mis vuelos**. La organizadora los gestiona en **Más → Vuelos** o desde el acceso rápido de **Resumen**.
- **Itinerario y revelaciones.** Organización crea y edita el original, conserva sus notas internas y elige qué publicar para invitadas o para la novia. Firestore guarda el original y las copias publicadas en documentos distintos. Al editar un original, revisa y guarda la publicación de cada audiencia.
- **Hotel y avisos.** En **Más → Información del viaje** se editan el alojamiento y los contactos. En **Más → Avisos** se publican anuncios por audiencia. Las participantes los consultan desde **Inicio → Información importante**.
- **Solo para la novia.** En **Más → Solo para la novia**, prepara la pista y la carta por separado. **Guardar borrador** conserva el texto en el archivo privado de organización. **Publicar para la novia** actualiza su pase y **Retirar publicación** permite seguir editando el texto.
- **Vista de usuaria.** En el panel elige **Invitada** o **Novia**. Puedes consultar el itinerario de la audiencia y seleccionar un pase aprobado para revisar sus datos individuales en modo de solo lectura. El botón **Volver a mi panel** cierra la vista previa.
- **Perfil y maleta.** Cada participante puede actualizar su nombre y su lista personal. Tras iniciar sesión en otro dispositivo, los datos se recuperan de Firestore.
- **Mis cuentas.** En **Resumen → Cuentas del grupo**, organización registra un cargo individual, a partes iguales o por importes distintos. En **Detalle individual** puede registrar abonos, liquidar y corregir movimientos indicando el motivo. Los totales de USD, EUR y MXN se calculan por separado en unidades enteras de mínima denominación. En **Mi perfil → Mis cuentas**, cada titular consulta sus conceptos e historial. Firestore reserva las notas de organización a la administradora.

## Comprobar la integración

```sh
npm run lint
npm test
npm run build
npm run test:rules
npm run test:browser
npm run test:demo
```

Ejecuta las dos suites de Firebase una después de otra. Utilizan el proyecto ficticio `demo-vegas-files-test` y puertos separados de la vista previa local. Las pruebas ejercitan cuentas sin acceso, los tres roles, cambios entre sesiones de navegador, escrituras concurrentes, pagos y revelaciones. Hosting Emulator sirve la compilación privada desde la raíz y resuelve las rutas profundas mediante `index.html`.

## Publicación en Firebase

El destino autorizado es el proyecto `the-vegas-files` en Spark. Se usan el proveedor **Correo electrónico/contraseña**, la base Firestore **(default)** en edición Standard en **Las Vegas (us-west4)** y Hosting clásico. En la configuración de la aplicación web del proyecto están los cuatro valores públicos para copiar en `.env.production.local`, siguiendo `.env.example`. Este archivo se excluye de Git. Las credenciales de administración permanecen fuera del sitio. [Planes de Firebase](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) · [Ubicaciones](https://firebase.google.com/docs/firestore/locations)

Con una sesión de Firebase CLI autorizada para ese proyecto y tras superar las pruebas, ejecuta:

```sh
npx firebase deploy --only firestore:rules --project the-vegas-files
npx firebase deploy --only auth --project the-vegas-files
npx firebase deploy --only hosting --project the-vegas-files
```

El paso previo de Hosting comprueba que la configuración web y el destino coinciden y vuelve a compilar. Tras cada publicación, comprueba la portada, el registro y las rutas protegidas en el dominio del proyecto. La plataforma privada empieza sin importar datos de muestra.

El repositorio de código es [Zzz-Valentina/the-vegas-files](https://github.com/Zzz-Valentina/the-vegas-files). La versión anterior de Pages tiene el respaldo `respaldo-pages-pre-firebase-2026-12-01`, que identifica el commit `200b59f`. La etiqueta conserva su historial aunque cambie la rama principal.

