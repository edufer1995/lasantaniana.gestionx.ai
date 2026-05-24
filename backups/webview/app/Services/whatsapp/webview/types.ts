export interface Ciudad {
  id: number
  nombre: string
  terminal: string
}

export interface Servicio {
  id: number
  nombre: string
  tipo_asiento: string
  origen_id: number
  destino_id: number
  hora_salida: string
  hora_llegada: string
  duracion: string
  precio_pyg: number
  precio_usd: number
  amenities: string[]
  activo: boolean
}

export interface BusquedaParams {
  origen_id: number
  destino_id: number
  fecha_salida: string
  pasajeros: number
}

export interface PlantaConfig {
  filas: number
  tv_filas: number[]
}

export interface BusConfig {
  baja: PlantaConfig | null
  alta: PlantaConfig | null
}
