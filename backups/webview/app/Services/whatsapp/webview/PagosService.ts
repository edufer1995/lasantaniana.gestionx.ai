import Env from '@ioc:Adonis/Core/Env'
import crypto from 'crypto'
import ReservaService from './ReservaService'
import { getPago, setPago } from './store'

export default class PagosService {
  public static async iniciar(reserva_id: string) {
    const process_id = crypto.randomBytes(16).toString('hex')
    const bancardUrl = Env.get('BANCARD_URL', 'https://comercios.bancard.com.py/vpos2/index.html')
    setPago(process_id, reserva_id)
    return { url_pago: `${bancardUrl}?process_id=${process_id}` }
  }

  public static async procesarWebhook(body: any) {
    const { process_id, status } = body
    if (!process_id || status !== 'success') return
    getPago(process_id)
    /* En producción: actualizar estado de la reserva en BD */
  }

  public static async confirmarPagoVpos(payload: any) {
    const {
      reserva_id,
      titular,
      nro_tarjeta,
      vencimiento,
      cvv,
      tarjeta_guardada,
    } = payload || {}

    if (!reserva_id) {
      throw new Error('reserva_id requerido')
    }

    const reserva = await ReservaService.getById(reserva_id)
    if (!reserva) {
      throw new Error('Reserva no encontrada')
    }

    const usaTarjetaGuardada = !!tarjeta_guardada && tarjeta_guardada !== 'new'
    if (!usaTarjetaGuardada) {
      if (!titular || !nro_tarjeta || !vencimiento || !cvv) {
        throw new Error('Datos de tarjeta incompletos')
      }
    } else if (!cvv) {
      throw new Error('CVV requerido para tarjeta guardada')
    }

    await ReservaService.marcarPagada(reserva_id)

    return {
      reserva_id,
      estado: 'pagado',
      auth_code: Math.floor(100000 + Math.random() * 900000).toString(),
      paid_at: new Date().toISOString(),
    }
  }
}
