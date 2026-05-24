import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'

type TrackFilters = {
  phone?: string
  document?: string
  status?: string
  servicioId?: string
  blocked?: boolean
  from?: string
  to?: string
}

export default class ListSeatLockTracksAction {
  public static async execute({ request, response }: HttpContextContract) {
    const page = Math.max(Number(request.input('page', 1)) || 1, 1)
    const limit = Math.min(Math.max(Number(request.input('limit', 20)) || 20, 1), 200)

    const filters: TrackFilters = {
      phone: this.normalizeQueryString(request.input('phone')),
      document: this.normalizeQueryString(request.input('document')),
      status: this.normalizeQueryString(request.input('status')),
      servicioId: this.normalizeQueryString(request.input('servicio_id')),
      blocked: this.normalizeBoolean(request.input('blocked')),
      from: this.normalizeQueryString(request.input('from')),
      to: this.normalizeQueryString(request.input('to')),
    }

    const baseCountQuery = this.applyFilters(
      Database.from('whatsapp_seat_lock_tracks').count('* as total'),
      filters
    )

    const countRow = await baseCountQuery.first()
    const total = Number((countRow as any)?.total || 0)

    const rows = await this.applyFilters(
      Database.from('whatsapp_seat_lock_tracks')
        .select(
          'id',
          'source',
          'flow_token',
          'phone_number',
          'document_number',
          'origen_parada_id',
          'destino_parada_id',
          'fecha_viaje',
          'servicio_id',
          'nro_conexion',
          'blocked',
          'status',
          'error_message',
          'created_at',
          'updated_at'
        )
        .orderBy('id', 'desc')
        .offset((page - 1) * limit)
        .limit(limit),
      filters
    )

    return response.status(200).json({
      success: true,
      page,
      limit,
      total,
      data: rows,
    })
  }

  private static applyFilters(query: any, filters: TrackFilters) {
    if (filters.phone) {
      query.whereRaw('LOWER(phone_number) LIKE ?', [`%${filters.phone.toLowerCase()}%`])
    }

    if (filters.document) {
      query.whereRaw('LOWER(document_number) LIKE ?', [`%${filters.document.toLowerCase()}%`])
    }

    if (filters.status) {
      query.where('status', filters.status)
    }

    if (filters.servicioId) {
      query.where('servicio_id', filters.servicioId)
    }

    if (typeof filters.blocked === 'boolean') {
      query.where('blocked', filters.blocked)
    }

    if (filters.from) {
      query.whereRaw('DATE(created_at) >= DATE(?)', [filters.from])
    }

    if (filters.to) {
      query.whereRaw('DATE(created_at) <= DATE(?)', [filters.to])
    }

    return query
  }

  private static normalizeQueryString(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined
    const normalized = value.trim()
    return normalized.length ? normalized : undefined
  }

  private static normalizeBoolean(value: unknown): boolean | undefined {
    if (typeof value === 'boolean') return value
    if (typeof value !== 'string') return undefined

    const normalized = value.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1') return true
    if (normalized === 'false' || normalized === '0') return false
    return undefined
  }
}
