# The Vegas Files

Invitación de viaje en React, TypeScript y Vite. La web se publica como sitio de proyecto en GitHub Pages. Cualquiera puede explorar los perfiles de invitada, novia y administradora. Los nombres, vuelos, notas e importes son ficticios. Los cambios se guardan en memoria en la pestaña y se descartan al recargar o cerrar.

## Probar la web

Con Node.js 22.18 o posterior, ejecuta desde la carpeta del proyecto:

```sh
npm ci
npm run dev
```

Abre la dirección local indicada y selecciona **Modo demo**. La portada, el itinerario, la cuenta regresiva, el checklist, las sorpresas, los vuelos, la gestión de pases y los anuncios comparten el diseño Vegas Sunset. Las ilustraciones y fuentes se sirven con la aplicación. [Recursos gráficos](docs/arte.md)

## Probar Mis cuentas

1. Elige **Administradora → Cuentas del grupo → Registrar cargo**. Asigna un cargo ficticio de 10,01 EUR a Luna y Alma a partes iguales. El reparto asignará 5,00 EUR a Luna y 5,01 EUR a Alma. También puedes registrar un cargo individual o introducir importes distintos.
2. En **Detalle individual → Luna Vega**, abre el cargo y selecciona **Registrar abono**. Si registras 2 EUR, quedarán 3 EUR pendientes para Luna. Puedes escoger la fecha, el método y **Liquidar** cuando recibas el resto.
3. En **Modo demo → Invitada → Mi perfil → Mis cuentas**, consulta el saldo y el historial de Luna. Cambia al pase de novia para ver el de Alma. Las correcciones conservan los movimientos anteriores e incluyen un motivo. La nota de organización aparece en el perfil de administradora, accesible a cualquier visitante.

La aplicación calcula los importes en céntimos enteros y mantiene USD, EUR y MXN separados. Registrar un abono es una anotación de muestra. GitHub Pages sirve archivos públicos. La autenticación real, los permisos privados y la contabilidad persistente compartida requerirían un servicio adicional.

## Comprobar y publicar

```sh
npm run lint
npm test
npm run test:pages
```

La última orden compila, revisa el contenido del artefacto y prueba el sitio con Chrome en un servidor estático local. Las pruebas cubren rutas directas y recargas, los tres perfiles, las imágenes y fuentes, la animación con movimiento reducido y el formulario de cuentas en móvil.

El repositorio es [Zzz-Valentina/the-vegas-files](https://github.com/Zzz-Valentina/the-vegas-files). En **Settings → Pages**, el origen es **GitHub Actions**. Un envío a `main` ejecuta `npm ci`, las comprobaciones y `npm run build`. El flujo publica únicamente `dist/` bajo `/the-vegas-files/`. Los enlaces directos tienen su propio HTML. Para revisar el resultado localmente, ejecuta `npm run build` seguido de `npm run preview`. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

