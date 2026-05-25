import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'

export default class GetSeatLockTracksByDocumentAction {
  public static async execute({ request, response }: HttpContextContract) {
    const pasajeroDocumento = this.normalizeQueryString(request.input('pasajero_documento'))

    if (!pasajeroDocumento) {
      return response.status(400).json({
        success: false,
        error: 'pasajero_documento es requerido',
      })
    }

    const rows = await Database.from('whatsapp_seat_lock_tracks as track')
      .leftJoin('whatsapp_passengers as passenger', 'passenger.document_number', 'track.document_number')
      .where('track.document_number', pasajeroDocumento)
      .select(
        'track.id',
        'track.source',
        'track.flow_token',
        'track.phone_number',
        'track.document_number',
        'track.origen_parada_id',
        'track.destino_parada_id',
        'track.fecha_viaje',
        'track.servicio_id',
        'track.nro_conexion',
        'track.blocked',
        'track.status',
        'track.reserva_estado',
        'track.pago_estado',
        'track.error_message',
        'track.created_at',
        'track.updated_at',
        'passenger.first_name as passenger_first_name',
        'passenger.last_name as passenger_last_name',
        'passenger.full_name as passenger_full_name',
        'passenger.email as passenger_email',
        'passenger.birth_date as passenger_birth_date'
      )
      .orderBy('track.id', 'desc')

    return response.status(200).json(rows)
  }

  private static normalizeQueryString(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined
    const normalized = value.trim()
    return normalized.length ? normalized : undefined
  }
}
