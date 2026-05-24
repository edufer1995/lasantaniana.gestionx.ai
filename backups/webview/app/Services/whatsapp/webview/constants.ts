import { BusConfig, Ciudad, Servicio } from './types'

export const CIUDADES: Ciudad[] = [
  { id: 1, nombre: 'Asunción', terminal: 'Terminal de Ómnibus de Asunción' },
  { id: 2, nombre: 'Ciudad del Este', terminal: 'Terminal de Ciudad del Este' },
  { id: 3, nombre: 'Encarnación', terminal: 'Terminal de Encarnación' },
  { id: 4, nombre: 'Coronel Oviedo', terminal: 'Terminal de Coronel Oviedo' },
  { id: 5, nombre: 'Villarrica', terminal: 'Terminal de Villarrica' },
  { id: 6, nombre: 'Concepción', terminal: 'Terminal de Concepción' },
  { id: 7, nombre: 'Pedro Juan Caballero', terminal: 'Terminal de Pedro Juan Caballero' },
  { id: 8, nombre: 'Pilar', terminal: 'Terminal de Pilar' },
  { id: 9, nombre: 'San Juan Bautista', terminal: 'Terminal de San Juan Bautista' },
  { id: 10, nombre: 'Caaguazú', terminal: 'Terminal de Caaguazú' },
  { id: 11, nombre: 'Ayolas', terminal: 'Terminal de Ayolas' },
  { id: 12, nombre: 'Salto del Guairá', terminal: 'Terminal de Salto del Guairá' },
  { id: 13, nombre: 'Filadelfia', terminal: 'Terminal de Filadelfia' },
  { id: 14, nombre: 'Mariscal Estigarribia', terminal: 'Terminal de Mariscal Estigarribia' },
  { id: 15, nombre: 'Paraguarí', terminal: 'Terminal de Paraguarí' },
]

export const SERVICIOS: Servicio[] = [
  { id: 1, nombre: 'Ejecutivo Este', tipo_asiento: 'Cama ejecutivo', origen_id: 1, destino_id: 2, hora_salida: '06:00', hora_llegada: '11:30', duracion: '5h 30min', precio_pyg: 120000, precio_usd: 9.50, amenities: ['wifi', 'usb', 'aire', 'servicio_abordo'], activo: true },
  { id: 2, nombre: 'Semi-cama Este', tipo_asiento: 'Semi-cama', origen_id: 1, destino_id: 2, hora_salida: '10:00', hora_llegada: '15:30', duracion: '5h 30min', precio_pyg: 85000, precio_usd: 6.70, amenities: ['usb', 'aire'], activo: true },
  { id: 3, nombre: 'Económico Este', tipo_asiento: 'Común', origen_id: 1, destino_id: 2, hora_salida: '14:00', hora_llegada: '19:30', duracion: '5h 30min', precio_pyg: 60000, precio_usd: 4.75, amenities: ['aire'], activo: true },
  { id: 4, nombre: 'Ejecutivo Oeste', tipo_asiento: 'Cama ejecutivo', origen_id: 2, destino_id: 1, hora_salida: '07:00', hora_llegada: '12:30', duracion: '5h 30min', precio_pyg: 120000, precio_usd: 9.50, amenities: ['wifi', 'usb', 'aire', 'servicio_abordo'], activo: true },
  { id: 5, nombre: 'Semi-cama Oeste', tipo_asiento: 'Semi-cama', origen_id: 2, destino_id: 1, hora_salida: '11:00', hora_llegada: '16:30', duracion: '5h 30min', precio_pyg: 85000, precio_usd: 6.70, amenities: ['usb', 'aire'], activo: true },
  { id: 6, nombre: 'Económico Oeste', tipo_asiento: 'Común', origen_id: 2, destino_id: 1, hora_salida: '15:00', hora_llegada: '20:30', duracion: '5h 30min', precio_pyg: 60000, precio_usd: 4.75, amenities: ['aire'], activo: true },
  { id: 7, nombre: 'Ejecutivo Sur', tipo_asiento: 'Cama ejecutivo', origen_id: 1, destino_id: 3, hora_salida: '07:00', hora_llegada: '13:00', duracion: '6h 00min', precio_pyg: 135000, precio_usd: 10.70, amenities: ['wifi', 'usb', 'aire', 'servicio_abordo'], activo: true },
  { id: 8, nombre: 'Semi-cama Sur', tipo_asiento: 'Semi-cama', origen_id: 1, destino_id: 3, hora_salida: '14:00', hora_llegada: '20:00', duracion: '6h 00min', precio_pyg: 90000, precio_usd: 7.10, amenities: ['usb', 'aire'], activo: true },
  { id: 9, nombre: 'Ejecutivo Norte', tipo_asiento: 'Cama ejecutivo', origen_id: 3, destino_id: 1, hora_salida: '08:00', hora_llegada: '14:00', duracion: '6h 00min', precio_pyg: 135000, precio_usd: 10.70, amenities: ['wifi', 'usb', 'aire', 'servicio_abordo'], activo: true },
  { id: 10, nombre: 'Semi-cama Norte', tipo_asiento: 'Semi-cama', origen_id: 3, destino_id: 1, hora_salida: '15:00', hora_llegada: '21:00', duracion: '6h 00min', precio_pyg: 90000, precio_usd: 7.10, amenities: ['usb', 'aire'], activo: true },
  { id: 11, nombre: 'Ejecutivo Norte', tipo_asiento: 'Cama ejecutivo', origen_id: 1, destino_id: 6, hora_salida: '06:00', hora_llegada: '13:00', duracion: '7h 00min', precio_pyg: 145000, precio_usd: 11.50, amenities: ['wifi', 'usb', 'aire', 'servicio_abordo'], activo: true },
  { id: 12, nombre: 'Semi-cama Norte', tipo_asiento: 'Semi-cama', origen_id: 1, destino_id: 6, hora_salida: '20:00', hora_llegada: '03:00', duracion: '7h 00min', precio_pyg: 95000, precio_usd: 7.50, amenities: ['aire'], activo: true },
  { id: 13, nombre: 'Ejecutivo Sur', tipo_asiento: 'Cama ejecutivo', origen_id: 6, destino_id: 1, hora_salida: '07:00', hora_llegada: '14:00', duracion: '7h 00min', precio_pyg: 145000, precio_usd: 11.50, amenities: ['wifi', 'usb', 'aire', 'servicio_abordo'], activo: true },
  { id: 14, nombre: 'Semi-cama Sur', tipo_asiento: 'Semi-cama', origen_id: 6, destino_id: 1, hora_salida: '21:00', hora_llegada: '04:00', duracion: '7h 00min', precio_pyg: 95000, precio_usd: 7.50, amenities: ['aire'], activo: true },
  { id: 15, nombre: 'Ejecutivo Centro', tipo_asiento: 'Cama ejecutivo', origen_id: 1, destino_id: 4, hora_salida: '09:00', hora_llegada: '12:30', duracion: '3h 30min', precio_pyg: 85000, precio_usd: 6.70, amenities: ['wifi', 'usb', 'aire'], activo: true },
  { id: 16, nombre: 'Común Centro', tipo_asiento: 'Común', origen_id: 1, destino_id: 4, hora_salida: '13:00', hora_llegada: '16:30', duracion: '3h 30min', precio_pyg: 55000, precio_usd: 4.35, amenities: ['aire'], activo: true },
  { id: 17, nombre: 'Ejecutivo Asu', tipo_asiento: 'Cama ejecutivo', origen_id: 4, destino_id: 1, hora_salida: '06:00', hora_llegada: '09:30', duracion: '3h 30min', precio_pyg: 85000, precio_usd: 6.70, amenities: ['wifi', 'usb', 'aire'], activo: true },
  { id: 18, nombre: 'Común Asu', tipo_asiento: 'Común', origen_id: 4, destino_id: 1, hora_salida: '14:00', hora_llegada: '17:30', duracion: '3h 30min', precio_pyg: 55000, precio_usd: 4.35, amenities: ['aire'], activo: true },
  { id: 19, nombre: 'Express PJC', tipo_asiento: 'Semi-cama', origen_id: 1, destino_id: 7, hora_salida: '21:00', hora_llegada: '06:00', duracion: '9h 00min', precio_pyg: 175000, precio_usd: 13.90, amenities: ['usb', 'aire'], activo: true },
  { id: 20, nombre: 'Express Asu', tipo_asiento: 'Semi-cama', origen_id: 7, destino_id: 1, hora_salida: '20:00', hora_llegada: '05:00', duracion: '9h 00min', precio_pyg: 175000, precio_usd: 13.90, amenities: ['usb', 'aire'], activo: true },
  { id: 21, nombre: 'Ejecutivo Chaco', tipo_asiento: 'Cama ejecutivo', origen_id: 1, destino_id: 13, hora_salida: '20:00', hora_llegada: '08:00', duracion: '12h 00min', precio_pyg: 240000, precio_usd: 19.00, amenities: ['wifi', 'usb', 'aire', 'servicio_abordo'], activo: true },
  { id: 22, nombre: 'Ejecutivo Asu', tipo_asiento: 'Cama ejecutivo', origen_id: 13, destino_id: 1, hora_salida: '19:00', hora_llegada: '07:00', duracion: '12h 00min', precio_pyg: 240000, precio_usd: 19.00, amenities: ['wifi', 'usb', 'aire', 'servicio_abordo'], activo: true },
  { id: 23, nombre: 'Local Paraguarí', tipo_asiento: 'Común', origen_id: 1, destino_id: 15, hora_salida: '08:00', hora_llegada: '09:30', duracion: '1h 30min', precio_pyg: 35000, precio_usd: 2.80, amenities: [], activo: true },
  { id: 24, nombre: 'Local Paraguarí tarde', tipo_asiento: 'Común', origen_id: 1, destino_id: 15, hora_salida: '14:00', hora_llegada: '15:30', duracion: '1h 30min', precio_pyg: 35000, precio_usd: 2.80, amenities: [], activo: true },
  { id: 25, nombre: 'Local Asu mañana', tipo_asiento: 'Común', origen_id: 15, destino_id: 1, hora_salida: '06:00', hora_llegada: '07:30', duracion: '1h 30min', precio_pyg: 35000, precio_usd: 2.80, amenities: [], activo: true },
  { id: 26, nombre: 'Local Asu tarde', tipo_asiento: 'Común', origen_id: 15, destino_id: 1, hora_salida: '16:00', hora_llegada: '17:30', duracion: '1h 30min', precio_pyg: 35000, precio_usd: 2.80, amenities: [], activo: true },
  { id: 27, nombre: 'Regional Sur', tipo_asiento: 'Semi-cama', origen_id: 2, destino_id: 3, hora_salida: '09:00', hora_llegada: '13:00', duracion: '4h 00min', precio_pyg: 90000, precio_usd: 7.10, amenities: ['aire'], activo: true },
  { id: 28, nombre: 'Regional Norte', tipo_asiento: 'Semi-cama', origen_id: 3, destino_id: 2, hora_salida: '10:00', hora_llegada: '14:00', duracion: '4h 00min', precio_pyg: 90000, precio_usd: 7.10, amenities: ['aire'], activo: true },
]

export const BUS_CONFIGS: Record<string, BusConfig> = {
  'Cama ejecutivo': {
    alta: { filas: 12, tv_filas: [4, 9] },
    baja: { filas: 5, tv_filas: [3] },
  },
  'Semi-cama': {
    alta: { filas: 11, tv_filas: [4, 8] },
    baja: { filas: 4, tv_filas: [] },
  },
  Común: {
    alta: null,
    baja: { filas: 12, tv_filas: [4, 8, 11] },
  },
}

export const OVERRIDES: Record<number, BusConfig> = {
  19: { alta: { filas: 12, tv_filas: [4, 9] }, baja: null },
  20: { alta: { filas: 12, tv_filas: [4, 9] }, baja: null },
  21: { alta: { filas: 12, tv_filas: [4, 9] }, baja: { filas: 2, tv_filas: [] } },
  22: { alta: { filas: 12, tv_filas: [4, 9] }, baja: { filas: 2, tv_filas: [] } },
  23: { alta: null, baja: { filas: 10, tv_filas: [4, 7] } },
  24: { alta: null, baja: { filas: 10, tv_filas: [4, 7] } },
  25: { alta: null, baja: { filas: 10, tv_filas: [4, 7] } },
  26: { alta: null, baja: { filas: 10, tv_filas: [4, 7] } },
}
