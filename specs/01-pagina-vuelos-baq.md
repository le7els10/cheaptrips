# 01. Página de vuelos baratos desde Barranquilla

Estado: aprobado el 2027-01-01.

## Objetivo

Una página pública, sin cuentas, que muestra los vuelos internacionales más baratos desde Barranquilla (BAQ). El código es abierto para que otras personas puedan ejecutarlo y mejorarlo.

## Alcance

Reglas de la tabla:

- Origen: solo BAQ. Destinos: solo fuera de Colombia.
- Ida y vuelta, 1 adulto, clase económica, tarifa básica sin equipaje.
- Precio total con impuestos menor a 600 USD (600 queda fuera).
- Salida entre hoy (hora de Colombia) y 10 meses después. Estadía de 4 a 10 días.
- Cualquier número de escalas.
- La misma aerolínea en toda la ida y todo el regreso. Las combinaciones se descartan.
- Una sola oferta por ciudad, la más barata. BLB y PTY cuentan como Panamá; MIA y FLL, como Miami.
- Máximo 10 filas, de menor a mayor precio. En un empate va primero la ida más corta.

La página muestra:

- Número, destino, precio, aerolínea, fechas, escalas y horas de la ida y del regreso. Las horas incluyen las esperas.
- El precio abre la búsqueda en la web de la aerolínea, con la ruta y las fechas. Si no conocemos su dirección, abre Google Flights.
- Fecha y hora de la consulta.
- Avisos: precios orientativos, confirmar antes de comprar, equipaje aparte.
- "Regreso: sin confirmar" si no se pudo consultar, por un fallo o por falta de presupuesto.

Fuera de alcance: otros orígenes, filtros para el visitante, alertas, compra, cuentas de usuario y uso comercial.

## Funcionamiento

1. Alguien abre la página y el navegador pide `GET /api/vuelos`.
2. Si hay una tabla de menos de 12 horas, se devuelve esa, sin gastar consultas.
3. Si no la hay, el backend hace 1 consulta a SerpApi, aplica las reglas y ordena las ofertas.
4. Para cada oferta que cabe en la tabla busca el itinerario completo, filtrado por su aerolínea. Son 2 consultas por oferta nueva; el resultado se guarda 14 días.
5. Si una oferta no tiene regreso con la misma aerolínea, pasa a la siguiente de la ciudad o a otra ciudad.
6. Aplica de nuevo las reglas con el precio confirmado, guarda la tabla y la devuelve.

No hay tareas programadas: sin visitas no hay consultas.

Casos especiales:

- Visitas simultáneas con la caché vencida: un bloqueo permite que solo una consulte.
- Falla SerpApi: no se reintenta durante 30 minutos.
- Falla SerpApi o se agota el límite: se muestra la última tabla guardada, con su fecha y un aviso. Si no hay ninguna, un mensaje claro.
- Falta la clave: modo de ejemplo, con un letrero visible de "datos de ejemplo".

## Presupuesto de consultas

El plan gratis da 250 al mes. Se reinicia la cuenta por mes calendario.

| Uso | Al mes | Al día | Motivo |
|---|---:|---:|---|
| Tabla | 65 | 4 | Con caché de 12 horas, el máximo es de unas 62 |
| Itinerarios | 170 | 24 | Hasta 85 ofertas nuevas al mes |
| Reserva | 15 | | Pruebas y margen |

Los visitantes no eligen qué se consulta: no hay búsquedas libres.

## Protección contra abuso y DDoS

Ninguna medida garantiza que la página no caiga. El objetivo es que un ataque no gaste la clave, no genere cobros y no deje daños permanentes.

| Capa | Medida |
|---|---|
| Red | Railway mitiga los ataques de capa 4 e inferiores. Para los de capa 7 ofrece un modo de protección que se activa a mano |
| Página | HTML, CSS y JavaScript se cargan en memoria al arrancar y no tocan la base de datos |
| API | Límite por IP y minuto: 60 peticiones a la API y 300 en total. Al pasarlo, responde `429` con `Retry-After` |
| Entrada | Solo `GET` y rutas conocidas; lo demás se rechaza antes de tocar la base de datos o SerpApi |
| Clave | Caché, bloqueo y límites diarios y mensuales separados |
| Fallos | Si no se puede leer o actualizar el consumo, no se consulta a SerpApi |
| Emergencia | `CONSULTAS_ACTIVAS=false` detiene las consultas y deja visible la última tabla |
| Servidor | Máximo de 500 conexiones, tiempos límite y memoria acotada en el contador de visitantes |
| Costo | Un ataque puede gastar saldo de Railway. Se acota con el límite de uso de la cuenta, que afecta a todos sus proyectos |

Límites conocidos:

- El límite por IP se cuenta en memoria y se reinicia con cada despliegue. Por eso no protege el presupuesto: de eso se encargan los contadores de la base de datos.
- Varias personas pueden compartir una IP, sobre todo en redes móviles. Los topes son holgados para no bloquearlas.
- Un ataque desde muchas IP puede saturar el servidor, que es uno solo.
- La IP se usa solo para contar peticiones; la aplicación no la guarda ni la registra.

## Modelo de datos

Una base SQLite, en un volumen de Railway, con tres tablas:

- `cache`: `clave`, `contenido` (JSON), `vence_en`.
- `consumo`: `periodo` (mes o día), `tipo` (`tabla` o `itinerario`), `consultas`.
- `bloqueos`: `clave`, `vence_en`.

Cada oferta:

| Campo | Ejemplo |
|---|---|
| `id` | identificador estable: aerolínea, aeropuerto y fechas |
| `ciudad`, `pais`, `aeropuerto` | Panamá, Panamá, BLB |
| `precioUsd` | 167 |
| `enlace` | `{ url, sitio }`, web de la aerolínea |
| `aerolinea` | `{ codigo, nombre }`: P5, Wingo |
| `salida`, `regreso` | 2027-09-17, 2027-09-24 |
| `ida` | `{ escalas, minutos }` |
| `vuelta` | `{ escalas, minutos }` o `null` si está sin confirmar |

El itinerario se guarda aparte: si está disponible, el precio confirmado, la ida y la vuelta.

No se guardan datos de los visitantes.

## Tecnología

- Un servidor de Node sin dependencias de producción, que sirve la página y la API. SQLite, incluido en Node, guarda la caché, el consumo y los bloqueos.
- Railway para el alojamiento, con un contenedor, un volumen y una sola réplica.
- TypeScript, con HTML y CSS sin framework.
- Vitest para las pruebas unitarias, las únicas automáticas del proyecto, y GitHub Actions para la CI.

## Bases de código

El detalle y los ejemplos están en `CONTRIBUTING.md`. Lo que afecta al diseño:

- **SOLID:** las reglas de negocio no conocen ni a SerpApi ni a la base de datos. Dependen de interfaces pequeñas, en `src/dominio/puertos.ts`: fuente, almacén, bloqueo y consumo. Cambiar de proveedor exige un adaptador nuevo, sin tocar las reglas.
- **Código defensivo:** todo dato externo se valida al entrar. Una oferta inválida se descarta y se registra; no tumba la tabla.
- **BEM:** clases `bloque__elemento--modificador`.
- **Conventional Commits:** en los commits y en el título de los PR.

Carpetas:

```text
src/dominio/         reglas, tipos e interfaces; sin red ni base de datos
src/aplicacion/      casos de uso: obtener la tabla, confirmar itinerarios
src/infraestructura/ SerpApi, SQLite y datos de ejemplo
src/http/            rutas y respuestas
public/              HTML, CSS y JavaScript de la página
tests/               pruebas unitarias
```

La CI revisa tipos, lint, límites entre carpetas, nombres BEM, formato de los commits y pruebas unitarias.

## Pruebas

Cada desarrollo incluye sus pruebas unitarias en el mismo PR. No habrá pruebas automáticas de integración ni de extremo a extremo. Las unitarias usan dobles y SQLite en memoria, sin red ni SerpApi.

Lo que una prueba unitaria no puede demostrar se comprueba a mano antes de publicar: el volumen de Railway, el límite por IP y la página en el celular.

## Plan

1. **Prueba de la fuente.** Un script hace 1 consulta real al motor `google_flights_deals` y la compara con la tabla de referencia.
2. **Decisión.** Se sigue solo si la cobertura es aceptable. Si no, se para y se revisa la fuente.
3. **Reglas**, con sus pruebas unitarias y datos de ejemplo.
4. **Backend:** caché, bloqueo, límites de consumo, protección contra abuso e itinerarios.
5. **Página**, diseñada primero para el celular.
6. **Colaboración:** README, CONTRIBUTING, licencia MIT, `.env.example` y CI con las revisiones automáticas.
7. **Publicación**, con confirmaciones separadas para el repositorio, el despliegue y los colaboradores.

## Criterios verificables

Prueba de la fuente:

Resultado del 2027-01-01: aprobada.

- [x] Aparece Wingo en al menos un destino: 5 ofertas, entre ellas Panamá y Aruba.
- [x] Aparecen al menos 7 de las 10 ciudades de la referencia: 8. Faltan Orlando y Quito.
- [x] En las ciudades comunes, el precio mediano no supera al de referencia en más de 15 %: lo supera en 6,4 %.
- [x] Queda comprobado si `stops` y `flight_duration` son solo de la ida: sí.

Página:

- [ ] Hay pruebas de cada regla: 599 entra y 600 no, Colombia fuera, estadías de 3 y 11 días fuera, ciudades agrupadas, orden y máximo de 10.
- [ ] Dos visitas seguidas gastan 1 consulta; varias simultáneas, también 1.
- [ ] Al llegar al límite mensual no se hacen más consultas y la página sigue respondiendo.
- [ ] La clave no aparece en el repositorio, en las respuestas ni en el navegador.
- [ ] La tabla se lee sin desplazamiento horizontal en una pantalla de 375 px.
- [ ] Alguien sin clave puede clonar, instalar, ejecutar y probar el proyecto siguiendo el README.

Bases de código:

- [ ] La CI falla si `src/dominio` importa algo de otra capa, si una clase CSS no sigue BEM o si un commit no sigue Conventional Commits.
- [ ] Las mismas pruebas unitarias pasan con la fuente de ejemplo y con el adaptador de SerpApi, sin llamadas reales.
- [ ] Hay pruebas con respuestas dañadas: campos ausentes, tipos incorrectos, lista vacía, error de red y tiempo agotado.

Protección contra abuso:

- [ ] Pasado el límite por IP, la API responde `429` sin tocar la base de datos ni SerpApi.
- [ ] Agotar el presupuesto de itinerarios no impide actualizar la tabla.
- [ ] Si falla el contador de consumo, no sale ninguna consulta a SerpApi.
- [ ] Con `CONSULTAS_ACTIVAS=false` no sale ninguna consulta y se ve la última tabla.
- [ ] Un método o una ruta no válidos se rechazan sin gastar consultas.

## Tabla de referencia (2027-01-01)

Ida y vuelta, en USD:

| Destino | Precio | Aerolínea |
|---|---:|---|
| Panamá (BLB) | 167 | Wingo |
| Aruba | 192 | Wingo |
| Orlando | 335 | Copa |
| Caracas | 338 con autotraslado, 480 sin él | sin dato |
| Lima | 353 | JetSMART |
| Miami | 363 | Avianca |
| Quito | 392 | Copa |
| Punta Cana | 399 | JetSMART |
| Santiago | 450 | JetSMART |
| Nueva York (JFK) | 456 | Avianca |

## Decisiones

| Decisión | Motivo |
|---|---|
| Consultar al entrar, con caché de 12 horas | Una consulta por visita agotaría el plan gratis |
| Regreso precargado | Decisión del usuario. Se paga con caché de la tabla de 12 horas e itinerarios guardados 14 días |
| Misma aerolínea de ida y regreso | Decisión del usuario. Se comprueba vuelo por vuelo con el número de vuelo |
| Enlaces a la aerolínea | Decisión del usuario. No están documentados y pueden cambiar; están en `src/infraestructura/enlaces.ts` |
| SQLite para todo el almacenamiento | Permite contar y bloquear sin duplicados y no necesita otro servicio |
| Datos de ejemplo inventados | Permiten colaborar sin clave y evitan publicar respuestas de SerpApi |
| SOLID con pocas interfaces | Solo se abstrae lo que puede cambiar: fuente, almacenamiento, bloqueo y consumo |
| Revisiones automáticas | Las normas se cumplen sin depender de que alguien las recuerde |
| Solo pruebas unitarias | Decisión del usuario: rápidas y fáciles de mantener. Lo que no cubren se revisa a mano |
| Railway en lugar de Cloudflare | Decisión del usuario. Cambió el servidor y la base de datos; las reglas y la página quedaron igual |
| Licencia MIT | Simple y conocida para colaborar |

## Riesgos abiertos

- **Lista incompleta:** la consulta devolvió 23 ofertas, 12 de ellas nacionales, y solo 10 ciudades válidas. Acortar el rango de fechas no trajo más destinos y no hay paginación.
- **Enlaces:** el 2027-01-01 se comprobó que Wingo y JetSMART muestran los vuelos y que Avianca abre la búsqueda correcta. El de Copa usa el formato que genera su propio buscador. LATAM dio un error de búsqueda: falta probarlo a mano.
- **Horarios guardados:** si una aerolínea cambia un horario, la tabla puede tardar hasta 14 días en mostrarlo.
- **Condiciones de uso:** las de SerpApi no mencionan mostrar resultados en público, pero prohíben explotar el servicio sin permiso escrito. Conviene preguntarles antes de desplegar.
