export interface Configuracion {
  readonly puerto: number;
  readonly host: string;
  readonly rutaDeBase: string;
  readonly claveSerpApi: string | null;
  readonly consultasActivas: boolean;
}

export function leerConfiguracion(entorno: Record<string, string | undefined>): Configuracion {
  const puerto = Number(entorno.PORT ?? 8787);
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65_535) {
    throw new Error('PORT debe ser un número entre 1 y 65535.');
  }
  return {
    puerto,
    host: entorno.HOST?.trim() || 'localhost',
    rutaDeBase: entorno.BASE_DE_DATOS?.trim() || 'datos/cheaptrips.db',
    claveSerpApi: entorno.SERPAPI_API_KEY?.trim() || null,
    // Un valor mal escrito detiene las consultas: es el lado seguro.
    consultasActivas: (entorno.CONSULTAS_ACTIVAS ?? 'true').trim() === 'true',
  };
}
