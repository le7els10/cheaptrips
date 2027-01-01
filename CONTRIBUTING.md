# Cómo contribuir

Gracias por ayudar. Esta guía reúne las bases que sigue todo el código del proyecto.

## Flujo de trabajo

Nadie sube cambios directamente a `main`. Todo cambio entra por un pull request aprobado por `le7els10`.

1. Haz un fork del repositorio y crea una rama desde `main`: `feat/filtro-escalas`, `fix/orden-empates`.
2. Haz un cambio con un solo propósito y añade sus pruebas.
3. Abre un pull request que explique qué cambia, por qué y cómo lo probaste.
4. Espera a que pase la CI y a que `le7els10` lo apruebe. Si subes más cambios después, hará falta una aprobación nueva.

Si el cambio altera las reglas de la tabla o el gasto de consultas, abre antes un issue y actualiza el spec en `specs/`.

No necesitas una clave de SerpApi: el proyecto funciona con datos de ejemplo.

Antes de subir un cambio ejecuta `npm run revisar`, que hace lo mismo que la CI.

## Arquitectura

```text
src/dominio/         reglas, tipos e interfaces
src/aplicacion/      casos de uso
src/infraestructura/ SerpApi, SQLite y datos de ejemplo
src/http/            rutas y respuestas
public/              página
tests/               pruebas unitarias
```

Las dependencias apuntan hacia el dominio. `src/dominio` no importa nada de las otras carpetas y `src/aplicacion` solo importa del dominio. Las piezas concretas se conectan en el punto de entrada.

## SOLID

| Principio | En este proyecto |
|---|---|
| Responsabilidad única | Filtrar, agrupar por ciudad y ordenar son funciones distintas. Una ruta HTTP no aplica reglas de precios. |
| Abierto/cerrado | Un proveedor nuevo es un adaptador nuevo; las reglas no cambian. |
| Sustitución de Liskov | Toda `FuenteDeVuelos` pasa las mismas pruebas unitarias, también la de ejemplo. |
| Segregación de interfaces | Interfaces pequeñas: quien lee la tabla no recibe métodos para gastar consultas. |
| Inversión de dependencias | Los casos de uso reciben sus dependencias por parámetro; no crean clientes ni leen variables de entorno. |

```ts
// Bien: depende de una interfaz y se prueba sin red.
export async function obtenerTabla(fuente: FuenteDeVuelos, hoy: Date) {
  const ofertas = await fuente.buscarOfertas(hoy);
  return aplicarReglas(ofertas, hoy);
}
```

No crees una interfaz para algo con una sola implementación que nadie va a cambiar. Una función simple es mejor que una clase sin estado.

## Código defensivo

- **Valida en la frontera.** Las respuestas de SerpApi, los parámetros de la URL, las variables de entorno y lo leído de la caché entran como `unknown` y se validan. Dentro del dominio ya se confía en los tipos.
- **No inventes datos.** Si falta un dato, usa `null` y muéstralo como "sin dato". Nunca lo sustituyas por `0` o `false`.
- **Descarta lo inválido sin tumbar el resto.** Una oferta dañada se omite y se registra.
- **Pon límites a toda llamada externa:** tiempo máximo y control de consumo. No reintentes sin contar cada intento.
- **No silencies errores.** Nada de `catch` vacíos: maneja el error o déjalo subir con contexto.
- **Mensajes separados.** El visitante ve un texto claro; los detalles técnicos van al registro.
- **Nunca registres ni devuelvas la clave,** tampoco dentro de una URL.
- **Escapa todo texto externo.** En la página usa `textContent`, no `innerHTML`, y acepta solo enlaces `https`.

## CSS con BEM

Formato: `bloque__elemento--modificador`, en minúsculas y con guiones entre palabras.

```html
<article class="oferta oferta--sin-confirmar">
  <h2 class="oferta__destino">Panamá</h2>
  <a class="oferta__precio" href="https://example.com">167 USD</a>
</article>
```

- Un bloque se entiende por sí solo y no depende de dónde esté.
- No encadenes elementos: `oferta__precio`, no `oferta__datos__precio`.
- El modificador acompaña a la clase base, no la reemplaza.
- Da estilo con clases, no con `id` ni con selectores anidados. Las etiquetas solas se usan únicamente en los estilos base.
- Si JavaScript necesita encontrar un elemento, usa un atributo `data-`, no la clase.

## Commits

Usamos [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/): `tipo(ámbito): descripción`. El ámbito es opcional.

| Tipo | Uso |
|---|---|
| `feat` | Función nueva |
| `fix` | Corrección de un error |
| `docs` | Documentación |
| `test` | Pruebas |
| `refactor` | Cambio interno sin efecto visible |
| `perf` | Mejora de rendimiento |
| `style` | Formato del código, sin cambiar su lógica |
| `build`, `ci`, `chore` | Dependencias, automatización y mantenimiento |

```text
feat(tabla): agrupar Miami y Fort Lauderdale
fix(cache): evitar dos consultas simultáneas
feat(api)!: cambiar el formato de las fechas
```

- Descripción en español, en infinitivo, en minúscula y sin punto final.
- Un commit, un propósito.
- Un cambio incompatible lleva `!` y una nota `BREAKING CHANGE:` en el pie.
- El título del pull request sigue el mismo formato.

## Protección contra abuso

- Toda ruta nueva de la API pasa por el límite de peticiones.
- Valida método, ruta y parámetros antes de tocar la base de datos o SerpApi.
- Ninguna ruta acepta búsquedas libres: el visitante no decide qué se consulta.
- Registra el consumo antes de consultar a SerpApi. Si el contador falla, no consultes.
- No guardes ni registres la IP de los visitantes.
- Los archivos de la página se cargan al arrancar. La ruta de una petición nunca llega al disco.
- No añadas dependencias de producción sin hablarlo antes: hoy no hay ninguna.

## Pruebas unitarias

El proyecto usa solo pruebas unitarias; no añadas pruebas de integración ni de extremo a extremo.

- Cada desarrollo trae sus pruebas en el mismo pull request.
- Toda regla nueva lleva una prueba y todo error corregido, una que lo reproduzca.
- Prueba comportamientos, no detalles internos, y usa dobles en memoria para la fuente, el almacén y el consumo.
- Prueba los límites: 599 y 600 USD, 3, 4, 10 y 11 días.
- Las pruebas no usan la red ni gastan consultas reales.
- Los datos de prueba son inventados. No subas respuestas reales de SerpApi.

## Antes de pedir revisión

- [ ] Las pruebas y las revisiones automáticas pasan.
- [ ] No hay claves, rutas locales ni datos personales.
- [ ] La página se lee bien a 375 px y se puede usar con teclado.
- [ ] La documentación refleja el cambio.
