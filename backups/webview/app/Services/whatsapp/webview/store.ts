const reservas: Record<string, any> = {}
const pagos: Record<string, string> = {}

let contadorReserva = 1

export function nextReservaId(): string {
  const year = new Date().getFullYear()
  return `LST-${year}-${String(contadorReserva++).padStart(5, '0')}`
}

export function saveReserva(reserva_id: string, data: any) {
  reservas[reserva_id] = data
}

export function getReserva(reserva_id: string) {
  return reservas[reserva_id] || null
}

export function markReservaPagada(reserva_id: string) {
  const reserva = reservas[reserva_id]
  if (!reserva) return null

  reserva.estado = 'pagado'
  reserva.paid_at = new Date().toISOString()
  return reserva
}

export function setPago(process_id: string, reserva_id: string) {
  pagos[process_id] = reserva_id
}

export function getPago(process_id: string) {
  return pagos[process_id]
}
