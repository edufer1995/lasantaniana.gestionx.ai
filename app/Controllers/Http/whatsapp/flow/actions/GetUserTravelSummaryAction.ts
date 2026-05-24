import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'

export default class GetUserTravelSummaryAction {
  public static async execute({ request, response }: HttpContextContract) {
    const usuarioDocumento = this.normalizeQueryString(request.input('usuario_documento'))

    if (!usuarioDocumento) {
      return response.status(400).json({
        success: false,
        error: 'usuario_documento es requerido',
      })
    }

    const user = await Database.from('whatsapp_users')
      .where('document_number', usuarioDocumento)
      .select(
        'id',
        'source',
        'document_number',
        'phone_number',
        'first_name',
        'last_name',
        'full_name',
        'email',
        'birth_date',
        'created_at',
        'updated_at'
      )
      .first()

    const baseTripQuery = Database.from('whatsapp_seat_lock_tracks as track')
      .where('track.document_number', usuarioDocumento)
      .whereNotNull('track.fecha_viaje')

    const ultimoViaje = await baseTripQuery
      .clone()
      .whereRaw('DATE(track.fecha_viaje) <= CURRENT_DATE')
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
        'track.error_message',
        'track.created_at',
        'track.updated_at'
      )
      .orderBy('track.fecha_viaje', 'desc')
      .orderBy('track.id', 'desc')
      .first()

    const proximoViaje = await baseTripQuery
      .clone()
      .whereRaw('DATE(track.fecha_viaje) > CURRENT_DATE')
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
        'track.error_message',
        'track.created_at',
        'track.updated_at'
      )
      .orderBy('track.fecha_viaje', 'asc')
      .orderBy('track.id', 'desc')
      .first()

    const ultimoViajeConEstado = ultimoViaje
      ? {
          ...ultimoViaje,
          estado_viaje: this.resolveTravelStatus(ultimoViaje),
        }
      : null

    const proximoViajeConEstado = proximoViaje
      ? {
          ...proximoViaje,
          estado_viaje: this.resolveTravelStatus(proximoViaje),
        }
      : null

    return response.status(200).json({
      usuario: user || null,
      ultimo_viaje: ultimoViajeConEstado,
      proximo_viaje: proximoViajeConEstado,
    })
  }

  private static resolveTravelStatus(trip: Record<string, any>): string {
    const rawStatus = this.normalizeQueryString(String(trip.status || ''))?.toLowerCase() || ''
    const blocked = trip.blocked === true

    const finalizedStatuses = ['paid', 'pagado', 'finalized', 'finalizado', 'completed', 'completado']
    if (finalizedStatuses.includes(rawStatus)) {
      return 'Finalizado (pagado)'
    }

    const canceledStatuses = [
      'cancelled',
      'canceled',
      'cancelado',
      'not_blocked',
      'invalid_payload',
      'error',
      'payment_failed',
      'pago_fallido',
    ]

    if (!blocked || canceledStatuses.includes(rawStatus)) {
      return 'Cancelado (pago no procesado)'
    }

    return 'Reservado (pago pendiente)'
  }

  private static normalizeQueryString(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined
    const normalized = value.trim()
    return normalized.length ? normalized : undefined
  }
}
