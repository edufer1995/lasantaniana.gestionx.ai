import { CIUDADES } from './constants'

export default class CiudadesService {
  public static async search(q: string) {
    if (!q) return CIUDADES.slice(0, 10)
    const lower = q.toLowerCase()
    return CIUDADES.filter((c) => c.nombre.toLowerCase().includes(lower)).slice(0, 10)
  }
}
