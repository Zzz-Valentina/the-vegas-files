import type { Plugin } from 'vite';

// Each shared URL has its own static entry on Pages, including on a fresh request.
export const pagesRoutes = [
  '',
  'acceso',
  'registro',
  'recuperar',
  ...[
    '',
    'perfil',
    'cuentas',
    'vuelos',
    'itinerario',
    'preparativos',
    'sorpresas',
    'informacion',
    'invitadas',
    'anuncios',
  ].map((s) => ['viaje', s].filter(Boolean).join('/')),
  'cuenta-pendiente',
  ...['invitada', 'novia'].flatMap((role) =>
    [
      '',
      'perfil',
      'cuentas',
      'vuelos',
      'itinerario',
      'preparativos',
      'sorpresas',
      'informacion',
    ].map((section) => ['demo', role, section].filter(Boolean).join('/')),
  ),
  ...['', 'cuentas', 'invitadas', 'vuelos', 'itinerario', 'anuncios'].map((section) =>
    ['demo', 'administradora', section].filter(Boolean).join('/'),
  ),
];
export function pagesEntries(): Plugin {
  return {
    name: 'vegas-pages-entries',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          injectTo: 'head-prepend',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content:
              "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'self'",
          },
        },
      ];
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset') throw new Error('Falta la portada compilada.');
        for (const path of pagesRoutes.filter(Boolean))
          this.emitFile({ type: 'asset', fileName: path + '/index.html', source: index.source });
        this.emitFile({ type: 'asset', fileName: '404.html', source: index.source });
      },
    },
  };
}
