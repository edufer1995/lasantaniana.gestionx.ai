import { BUS_CONFIGS, OVERRIDES } from './constants'
import { BusConfig, PlantaConfig } from './types'

function buildPlanta(
  planta: 'baja' | 'alta',
  config: PlantaConfig,
  servicioId: number,
) {
  const asientos: any[] = []
  // Semilla determinista de ocupados por servicio
  const seed = servicioId * 7
  let num = 1

  for (let f = 1; f <= config.filas; f++) {
    for (let c = 1; c <= 4; c++) {
      // columnas 1-2 = izquierda, 3-4 = derecha (con hueco visual en JS para el pasillo)
      const ocupado = (num + seed) % 5 === 0  // ~20% ocupados
      asientos.push({
        numero: num,
        fila: f,
        columna: c,
        planta,
        estado: ocupado ? 'ocupado' : 'libre',
      })
      num++
    }
  }
  return asientos
}

export default class AsientosService {
  public static async getMap(servicio_id: number, tipo_asiento: string = '') {
    const config: BusConfig = OVERRIDES[servicio_id] ?? BUS_CONFIGS[tipo_asiento] ?? BUS_CONFIGS['Común']

    return {
      planta_baja: config.baja ? buildPlanta('baja', config.baja, servicio_id) : [],
      planta_alta: config.alta ? buildPlanta('alta', config.alta, servicio_id) : [],
      tv_filas_baja: config.baja?.tv_filas ?? [],
      tv_filas_alta: config.alta?.tv_filas ?? [],
    }
  }
}
