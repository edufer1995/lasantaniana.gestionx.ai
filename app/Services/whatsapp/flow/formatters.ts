import { TIPOS_SERVICIO } from './constants'

export function formatServicioTitle(servicio: any): string {
  const embarque = String(servicio?.Embarque || '')
  const hora = embarque.includes(' ') ? embarque.split(' ')[1] : embarque
  const precio = `₲${Number(servicio?.Tarifa || 0).toLocaleString('es-PY')}`
  const tipo = String(servicio?.Calidad || '').toUpperCase()
  const descripcionTipo = TIPOS_SERVICIO[tipo] || 'Tipo no definido'

  return `${hora}hs. - ${precio} - ${descripcionTipo}`
}

export function getUbicacionButacaConEmojis(piso: string, asiento: string, columna: string): string {
  const col = String(columna || '').trim()
  const asientoNum = String(asiento || '').trim()
  const pisoNum = String(piso || '').trim()

  let ubicacion = ''

  if (col === '1' || col === '5') {
    ubicacion = 'Ventana 🪟'
  } else if (col === '2' || col === '4') {
    ubicacion = 'Pasillo 🚶'
  } else {
    ubicacion = 'Centro'
  }

  const pisoEmoji = pisoNum === '1' ? 'Piso 1 🟦' : pisoNum === '2' ? 'Piso 2 🟥' : `Piso ${pisoNum}`

  return `${pisoEmoji} - Asiento ${asientoNum} - ${ubicacion}`
}
