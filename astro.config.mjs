// @ts-check
import { defineConfig } from 'astro/config';

// SITE y BASE se pueden cambiar con variables de entorno al desplegar
// (p. ej. en GitHub Pages: SITE=https://usuario.github.io BASE=/mis-carreras).
export default defineConfig({
  site: process.env.SITE ?? 'http://localhost:4321',
  base: process.env.BASE ?? '/',
  trailingSlash: 'always',
  image: { responsiveStyles: false },
});
