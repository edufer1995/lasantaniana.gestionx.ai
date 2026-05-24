import Logger from '@ioc:Adonis/Core/Logger'
import DeltaWS from 'App/Services/delta/DeltaWS'
import { PAISES, REGIONES } from './constants'

const PARADAS_MAP: Record<number, string> = {
  184: 'gran_asuncion', 544: 'gran_asuncion', 452: 'gran_asuncion', 500: 'gran_asuncion', 501: 'gran_asuncion',
  499: 'gran_asuncion', 453: 'gran_asuncion', 463: 'gran_asuncion', 451: 'gran_asuncion', 464: 'gran_asuncion',
  545: 'gran_asuncion',
  485: 'alto_parana', 479: 'alto_parana', 462: 'alto_parana', 481: 'alto_parana', 478: 'alto_parana',
  477: 'alto_parana', 480: 'alto_parana', 482: 'alto_parana', 460: 'alto_parana', 461: 'alto_parana',
  547: 'alto_parana', 546: 'alto_parana',
  430: 'itapua', 435: 'itapua', 436: 'itapua', 437: 'itapua', 438: 'itapua', 542: 'itapua', 541: 'itapua',
  471: 'caaguazu', 470: 'caaguazu', 473: 'caaguazu', 474: 'caaguazu', 472: 'caaguazu',
  439: 'misiones', 442: 'misiones', 440: 'misiones', 441: 'misiones', 484: 'misiones', 443: 'misiones', 535: 'misiones',
  466: 'cordillera', 467: 'cordillera', 469: 'cordillera', 465: 'cordillera',
  448: 'paraguari', 447: 'paraguari', 492: 'paraguari', 445: 'paraguari', 446: 'paraguari', 450: 'paraguari', 444: 'paraguari',
  504: 'concepcion', 505: 'concepcion', 495: 'concepcion', 503: 'concepcion', 494: 'concepcion',
  497: 'chaco', 498: 'chaco', 502: 'chaco',
  512: 'buenos_aires_capital', 506: 'buenos_aires_capital', 508: 'buenos_aires_capital', 509: 'buenos_aires_capital', 527: 'buenos_aires_capital',
  522: 'buenos_aires_provincia', 524: 'buenos_aires_provincia', 525: 'buenos_aires_provincia', 523: 'buenos_aires_provincia',
  526: 'buenos_aires_provincia', 519: 'buenos_aires_provincia', 521: 'buenos_aires_provincia', 520: 'buenos_aires_provincia',
  538: 'buenos_aires_provincia', 511: 'buenos_aires_provincia', 518: 'buenos_aires_provincia', 517: 'buenos_aires_provincia',
  507: 'buenos_aires_provincia', 510: 'buenos_aires_provincia',
  487: 'sao_paulo', 516: 'sao_paulo',
  483: 'foz_iguazu', 550: 'foz_iguazu', 553: 'foz_iguazu', 552: 'foz_iguazu', 549: 'foz_iguazu',
  489: 'parana_br', 490: 'parana_br', 488: 'parana_br', 491: 'parana_br',
}

export function mapParadaToRegion(parada: any): string {
  return PARADAS_MAP[parada.Id] || 'unknown'
}

export async function getRegionesByPais(paisCodigo: string): Promise<any[]> {
  return REGIONES.filter((r) => r.pais_codigo === paisCodigo)
}

export async function getPaises(): Promise<any[]> {
  return PAISES
}

export async function getParadasByRegion(regionId: string): Promise<any[]> {
  Logger.info('🔄 Obteniendo paradas para región: %s (consultando Delta...)', regionId)

  try {
    const todasLasParadas = await DeltaWS.obtenerParadasHomologadas()

    if (!todasLasParadas || todasLasParadas.length === 0) {
      Logger.warn('⚠️ Delta retornó 0 paradas')
      return []
    }

    Logger.info('✓ Delta retornó %d paradas totales', todasLasParadas.length)

    const paradasFiltradas = todasLasParadas
      .filter((p: any) => mapParadaToRegion(p) === regionId)
      .map((p: any) => ({
        id_delta: p.Id,
        descripcion: p.Descripcion,
      }))

    Logger.info('✓ Paradas filtradas para región "%s": %d', regionId, paradasFiltradas.length)

    if (paradasFiltradas.length === 0) {
      Logger.warn('⚠️ No se encontraron paradas para la región "%s"', regionId)
    }

    return paradasFiltradas
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Error desconocido'
    Logger.error('✗ Error obteniendo paradas: %s', errorMsg)
    return []
  }
}

export async function getParadasMapping(): Promise<any> {
  try {
    Logger.info('🔍 Obteniendo mapeo de paradas a regiones')
    const todasLasParadas = await DeltaWS.obtenerParadasHomologadas()

    if (!todasLasParadas || todasLasParadas.length === 0) {
      return { total: 0, mapeos: [] }
    }

    const mapeos = todasLasParadas.map((p: any) => ({
      id: p.Id,
      descripcion: p.Descripcion,
      region_mapeado: mapParadaToRegion(p),
    }))

    const porRegion: Record<string, any[]> = {}
    for (const mapeo of mapeos) {
      if (!porRegion[mapeo.region_mapeado]) {
        porRegion[mapeo.region_mapeado] = []
      }
      porRegion[mapeo.region_mapeado].push(mapeo)
    }

    return {
      total_paradas: todasLasParadas.length,
      total_regiones: Object.keys(porRegion).length,
      mapeos_por_region: porRegion,
      mapeos_completos: mapeos,
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Error desconocido'
    Logger.error('✗ Error en getParadasMapping: %s', errorMsg)
    return { error: errorMsg }
  }
}
