# cheaptrips

Página que muestra los 10 vuelos internacionales más baratos que encuentra desde Barranquilla (BAQ), ida y vuelta por menos de 600 USD. Los precios se consultan cuando alguien entra y se comparten durante 12 horas. Cada viaje usa la misma aerolínea de ida y de regreso, y el precio enlaza a su web.

Es un proyecto entre amigos, sin fines comerciales.

## Ejecutar en tu computador

Necesitas [Node.js](https://nodejs.org/) 24.15 o posterior y Git.

```sh
git clone https://github.com/le7els10/cheaptrips.git
cd cheaptrips
npm install
npm run dev
```

Abre <http://localhost:8787>. No necesitas ninguna cuenta: sin clave, la página usa datos de ejemplo y lo indica con un aviso.

### Con precios reales

1. Crea una cuenta gratis en [SerpApi](https://serpapi.com/) y copia tu clave.
2. Copia `.env.example` como `.env` y pega la clave después de `SERPAPI_API_KEY=`.
3. Reinicia `npm run dev`.

Git ignora `.env`. No compartas la clave ni la pegues en un issue.

## Variables

| Variable | Dónde | Uso |
|---|---|---|
| `SERPAPI_API_KEY` | `.env` en local, secreto en Cloudflare | Clave de SerpApi. Si falta, se usan datos de ejemplo |
| `CONSULTAS_ACTIVAS` | `wrangler.jsonc` | `"true"` permite consultar. Cualquier otro valor detiene el gasto y deja la última tabla |

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Abre la página en local |
| `npm test` | Ejecuta las pruebas unitarias |
| `npm run revisar` | Formato, lint, tipos y pruebas, igual que la CI |
| `npm run formato:corregir` | Corrige el formato |
| `npm run probar-fuente` | Gasta **una** consulta real y compara la cobertura con precios de referencia |
| `npm run desplegar` | Actualiza la base de datos y publica en Cloudflare |

## Límites

- **Consultas:** el plan gratis de SerpApi da 250 al mes. La página usa como máximo 65 para la tabla y 170 para los itinerarios, con topes diarios de 4 y 24.
- **Primera carga:** cuando la tabla vence, la siguiente visita espera mientras se actualiza; con 10 ofertas nuevas tardó 17 segundos y gastó 21 consultas. Cada itinerario se guarda 14 días.
- **Enlaces:** las direcciones de las aerolíneas no están documentadas y pueden cambiar. Están en `src/infraestructura/enlaces.ts`.
- **Cobertura:** la fuente no incluye todos los destinos. En la prueba del 1 de enero de 2027 aparecieron 8 de 10 ciudades de referencia; faltaron Orlando y Quito.
- **Precios:** son orientativos, de tarifa básica y sin equipaje. Confírmalos antes de comprar.

## Publicar en Cloudflare

Solo lo necesita quien administra la página. Basta el plan gratis.

1. Inicia sesión: `npx wrangler login`.
2. Crea la base de datos: `npx wrangler d1 create cheaptrips`. Añade el `database_id` que muestra a `d1_databases` en `wrangler.jsonc`.
3. Publica: `npm run desplegar`. Hasta el paso siguiente se verán datos de ejemplo.
4. Guarda la clave: `npx wrangler secret put SERPAPI_API_KEY`. El comando la pide sin mostrarla.

## Contribuir

Todo cambio entra por un pull request aprobado por `le7els10`. Lee [CONTRIBUTING.md](CONTRIBUTING.md). El diseño y las decisiones están en [specs/01-pagina-vuelos-baq.md](specs/01-pagina-vuelos-baq.md).

## Licencia

[MIT](LICENSE)
