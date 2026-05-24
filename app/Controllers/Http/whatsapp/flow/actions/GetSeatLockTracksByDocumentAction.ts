import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'

export default class GetSeatLockTracksByDocumentAction {
  public static async execute({ request, response }: HttpContextContract) {
    const usuarioDocumento = this.normalizeQueryString(request.input('usuario_documento'))

    if (!usuarioDocumento) {
      return response.status(400).json({
        success: false,
        error: 'usuario_documento es requerido',
      })
    }

    const rows = await Database.from('whatsapp_seat_lock_tracks as track')
      .leftJoin('whatsapp_users as user', 'user.document_number', 'track.document_number')
      .where('track.document_number', usuarioDocumento)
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
        'track.updated_at',
        'user.first_name as user_first_name',
        'user.last_name as user_last_name',
        'user.full_name as user_full_name',
        'user.email as user_email',
        'user.birth_date as user_birth_date'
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
