import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'
import InteractionTracker from 'App/Services/whatsapp/flow/InteractionTracker'

export default class CancelPassengerTripAction {
  public static async execute({ request, response }: HttpContextContract) {
    const trackId = this.normalizeNumber(request.input('track_id'))
    const passengerDocument = this.normalizeString(request.input('pasajero_documento'))
    const nroConexion = this.normalizeString(request.input('nro_conexion'))
    const reason = this.normalizeString(request.input('motivo_cancelacion')) || 'Cancelacion solicitada desde API Jelou'

    if (!trackId && !passengerDocument && !nroConexion) {
      return response.status(400).json({
        success: false,
        error: 'Debe enviar track_id o una combinacion de pasajero_documento/nro_conexion',
      })
    }

    let query = Database.from('whatsapp_seat_lock_tracks as track')

    if (trackId) {
      query = query.where('track.id', trackId)
    } else {
      if (passengerDocument) {
        query = query.where('track.document_number', passengerDocument)
      }

      if (nroConexion) {
        query = query.where('track.nro_conexion', nroConexion)
      }
    }

    const track = await query.orderBy('track.id', 'desc').first()

    if (!track) {
      return response.status(404).json({
        success: false,
        error: 'Viaje no encontrado para cancelar',
      })
    }

    const alreadyCanceled = String(track.reserva_estado || '').toLowerCase() === 'cancelado'

    if (!alreadyCanceled) {
      await Database.from('whatsapp_seat_lock_tracks')
        .where('id', track.id)
        .update({
          blocked: false,
          status: 'cancelado',
          reserva_estado: 'cancelado',
          pago_estado: 'fallido',
          error_message: reason,
          updated_at: new Date(),
        })
    }

    const updatedTrack = await Database.from('whatsapp_seat_lock_tracks')
      .where('id', track.id)
      .first()

    await InteractionTracker.trackEvent({
      source: 'jelou',
      flow_token: this.normalizeString(updatedTrack?.flow_token),
      phone_number: this.normalizeString(updatedTrack?.phone_number),
      event_type: 'trip_cancellation',
      action: 'cancel_trip',
      screen: 'Jelou API',
      status: alreadyCanceled ? 'already_canceled' : 'ok',
      request_payload: {
        track_id: trackId,
        pasajero_documento: passengerDocument,
        nro_conexion: nroConexion,
        motivo_cancelacion: reason,
      },
      response_payload: {
        track_id: updatedTrack?.id,
        reserva_estado: updatedTrack?.reserva_estado,
        pago_estado: updatedTrack?.pago_estado,
      },
      error_message: null,
    })

    return response.status(200).json({
      success: true,
      already_canceled: alreadyCanceled,
      message: alreadyCanceled ? 'El viaje ya estaba cancelado' : 'Viaje cancelado correctamente',
      data: updatedTrack,
    })
  }

  private static normalizeString(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined
    const normalized = value.trim()
    return normalized.length ? normalized : undefined
  }

  private static normalizeNumber(value: unknown): number | undefined {
    const parsed = Number(value)
    if (!Number.isFinite(parsed) || parsed <= 0) return undefined
    return Math.trunc(parsed)
  }
}
