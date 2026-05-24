import { getReserva, markReservaPagada, nextReservaId, saveReserva } from './store'

export default class ReservaService {
  public static async crear(payload: any) {
    const reserva_id = nextReservaId()

    saveReserva(reserva_id, {
      ...payload,
      reserva_id,
      estado: 'pendiente_pago',
      created_at: new Date().toISOString(),
    })

    return { reserva_id, estado: 'pendiente_pago', total_pyg: payload.total_pyg }
  }

  public static async marcarPagada(reserva_id: string) {
    return markReservaPagada(reserva_id)
  }

  public static async getById(reserva_id: string) {
    return getReserva(reserva_id)
  }
}
