import { SERVICIOS } from './constants'
import { BusquedaParams } from './types'

export default class DisponibilidadService {
  public static async buscar({ origen_id, destino_id }: BusquedaParams) {
    return SERVICIOS
      .filter((s) => s.activo && s.origen_id === origen_id && s.destino_id === destino_id)
      .map((s) => ({ ...s, asientos_disponibles: 20 }))
  }
}
