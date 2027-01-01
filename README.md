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

| Variable | Valor inicial | Uso |
|---|---|---|
| `SERPAPI_API_KEY` | vacío | Clave de SerpApi. Si falta, se usan datos de ejemplo |
| `CONSULTAS_ACTIVAS` | `true` | Cualquier otro valor detiene el gasto y deja la última tabla |
| `BASE_DE_DATOS` | `datos/cheaptrips.db` | Archivo SQLite con la caché y el consumo |
| `HOST`, `PORT` | `localhost`, `8787` | Dirección del servidor |

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Abre la página en local |
| `npm test` | Ejecuta las pruebas unitarias |
| `npm run revisar` | Formato, lint, tipos y pruebas, igual que la CI |
| `npm run formato:corregir` | Corrige el formato |
| `npm run probar-fuente` | Gasta **una** consulta real y compara la cobertura con precios de referencia |
| `npm start` | Inicia el servidor como en producción |

## Límites

- **Consultas:** el plan gratis de SerpApi da 250 al mes. La página usa como máximo 65 para la tabla y 170 para los itinerarios, con topes diarios de 4 y 24.
- **Primera carga:** cuando la tabla vence, la siguiente visita espera mientras se actualiza; con 10 ofertas nuevas tardó 17 segundos y gastó 21 consultas. Cada itinerario se guarda 14 días.
- **Enlaces:** las direcciones de las aerolíneas no están documentadas y pueden cambiar. Están en `src/infraestructura/enlaces.ts`.
- **Cobertura:** la fuente no incluye todos los destinos. En la prueba del 1 de enero de 2027 aparecieron 8 de 10 ciudades de referencia; faltaron Orlando y Quito.
- **Precios:** son orientativos, de tarifa básica y sin equipaje. Confírmalos antes de comprar.

## Publicar en Railway

Solo lo necesita quien administra la página. El `Dockerfile` ya trae la configuración.

1. Crea un proyecto en [Railway](https://railway.com/) con un servicio a partir de este repositorio.
2. Añade al servicio un volumen montado en `/datos`. Sin él, cada despliegue borra la caché y la cuenta de consultas.
3. Genera un dominio público en la configuración de red del servicio.
4. Guarda `SERPAPI_API_KEY` en las variables del servicio. Hasta entonces se ven datos de ejemplo.

Usa una sola réplica: el límite de peticiones se cuenta en memoria y el volumen no admite más. El uso se descuenta del saldo de tu plan.

## Contribuir

Todo cambio entra por un pull request aprobado por `le7els10`. Lee [CONTRIBUTING.md](CONTRIBUTING.md). El diseño y las decisiones están en [specs/01-pagina-vuelos-baq.md](specs/01-pagina-vuelos-baq.md).

## Licencia

[MIT](LICENSE)
