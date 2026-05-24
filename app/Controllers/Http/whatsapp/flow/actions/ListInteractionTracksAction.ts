import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'

type InteractionFilters = {
  flowToken?: string
  phone?: string
  eventType?: string
  status?: string
  screen?: string
  from?: string
  to?: string
}

export default class ListInteractionTracksAction {
  public static async execute({ request, response }: HttpContextContract) {
    const page = Math.max(Number(request.input('page', 1)) || 1, 1)
    const limit = Math.min(Math.max(Number(request.input('limit', 30)) || 30, 1), 200)

    const filters: InteractionFilters = {
      flowToken: this.normalizeQueryString(request.input('flow_token')),
      phone: this.normalizeQueryString(request.input('phone')),
      eventType: this.normalizeQueryString(request.input('event_type')),
      status: this.normalizeQueryString(request.input('status')),
      screen: this.normalizeQueryString(request.input('screen')),
      from: this.normalizeQueryString(request.input('from')),
      to: this.normalizeQueryString(request.input('to')),
    }

    const countRow = await this.applyFilters(
      Database.from('whatsapp_flow_interactions').count('* as total'),
      filters
    ).first()

    const total = Number((countRow as any)?.total || 0)

    const rows = await this.applyFilters(
      Database.from('whatsapp_flow_interactions')
        .select(
          'id',
          'source',
          'flow_token',
          'phone_number',
          'event_type',
          'action',
          'screen',
          'next_screen',
          'status',
          'error_message',
          'created_at'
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

  private static applyFilters(query: any, filters: InteractionFilters) {
    if (filters.flowToken) {
      query.where('flow_token', filters.flowToken)
    }

    if (filters.phone) {
      query.whereRaw('LOWER(phone_number) LIKE ?', [`%${filters.phone.toLowerCase()}%`])
    }

    if (filters.eventType) {
      query.where('event_type', filters.eventType)
    }

    if (filters.status) {
      query.where('status', filters.status)
    }

    if (filters.screen) {
      query.where('screen', filters.screen)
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
}
