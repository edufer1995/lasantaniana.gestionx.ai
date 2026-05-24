export const PAISES = [
  { codigo: 'PY', nombre: '🇵🇾 Paraguay' },
  { codigo: 'AR', nombre: '🇦🇷 Argentina' },
  { codigo: 'BR', nombre: '🇧🇷 Brasil' },
]

export const REGIONES = [
  { id: 'gran_asuncion', pais_codigo: 'PY', nombre: 'Asunción y Gran Asunción' },
  { id: 'alto_parana', pais_codigo: 'PY', nombre: 'Alto Paraná' },
  { id: 'itapua', pais_codigo: 'PY', nombre: 'Itapúa' },
  { id: 'caaguazu', pais_codigo: 'PY', nombre: 'Caaguazú' },
  { id: 'misiones', pais_codigo: 'PY', nombre: 'Misiones' },
  { id: 'cordillera', pais_codigo: 'PY', nombre: 'Cordillera' },
  { id: 'paraguari', pais_codigo: 'PY', nombre: 'Paraguarí' },
  { id: 'concepcion', pais_codigo: 'PY', nombre: 'Concepción' },
  { id: 'chaco', pais_codigo: 'PY', nombre: 'Chaco' },
  { id: 'buenos_aires_capital', pais_codigo: 'AR', nombre: 'Buenos Aires Capital' },
  { id: 'buenos_aires_provincia', pais_codigo: 'AR', nombre: 'Buenos Aires Provincia' },
  { id: 'sao_paulo', pais_codigo: 'BR', nombre: 'São Paulo' },
  { id: 'foz_iguazu', pais_codigo: 'BR', nombre: 'Foz de Iguazú' },
  { id: 'parana_br', pais_codigo: 'BR', nombre: 'Paraná (Brasil)' },
]

export const TIPOS_SERVICIO: Record<string, string> = {
  CA: 'Cama',
  SC: 'Semi Cama',
  CO: 'Comodo',
  CI: 'Clase Intermedia',
}
