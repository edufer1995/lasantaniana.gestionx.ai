import Logger from '@ioc:Adonis/Core/Logger'
import Database from '@ioc:Adonis/Lucid/Database'

type TrackEventInput = {
  source?: string
  flow_token?: string | null
  phone_number?: string | null
  event_type: string
  action?: string | null
  screen?: string | null
  next_screen?: string | null
  status?: string
  request_payload?: unknown
  response_payload?: unknown
  meta_payload?: unknown
  error_message?: string | null
}

export default class InteractionTracker {
  public static async trackEvent(input: TrackEventInput): Promise<number | null> {
    try {
      const now = new Date()
      const payload = {
        source: this.normalizeString(input.source) || 'whatsapp',
        flow_token: this.normalizeString(input.flow_token),
        phone_number: this.normalizeString(input.phone_number),
        event_type: this.normalizeString(input.event_type) || 'unknown',
        action: this.normalizeString(input.action),
        screen: this.normalizeString(input.screen),
        next_screen: this.normalizeString(input.next_screen),
        status: this.normalizeString(input.status) || 'received',
        request_payload: this.safeStringify(input.request_payload),
        response_payload: this.safeStringify(input.response_payload),
        meta_payload: this.safeStringify(input.meta_payload),
        error_message: this.normalizeString(input.error_message),
        created_at: now,
        updated_at: now,
      }

      const rows = await Database.table('whatsapp_flow_interactions').insert(payload).returning(['id'])
      return this.extractInsertedId(rows)
    } catch (error) {
      Logger.warn('InteractionTracker.trackEvent failed: %O', error)
      return null
    }
  }

  public static pickPhone(payload: Record<string, any> = {}): string | null {
    const fields = [
      payload.phone_number,
      payload.telefono,
      payload.phone,
      payload.wa_id,
      payload.telefono_uno,
      payload.telefono_dos,
      payload.telefono_tres,
      payload.telefono_cuatro,
      payload.telefono_cinco,
      payload.telefono_seis,
      payload.telefono_siete,
      payload.telefono_ocho,
      payload.telefono_nueve,
    ]

    for (const value of fields) {
      const normalized = this.normalizeString(value)
      if (normalized) {
        return normalized
      }
    }

    return null
  }

  private static safeStringify(value: unknown): string | null {
    if (typeof value === 'undefined' || value === null) return null
    if (typeof value === 'string') return value

    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }

  private static normalizeString(value: unknown): string | null {
    if (typeof value === 'string') {
      const normalized = value.trim()
      return normalized.length > 0 ? normalized : null
    }

    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value)
    }

    return null
  }

  private static extractInsertedId(rows: any): number | null {
    const first = Array.isArray(rows) ? rows[0] : rows

    if (typeof first === 'number') {
      return first
    }

    if (typeof first === 'string') {
      const parsed = Number(first)
      return Number.isNaN(parsed) ? null : parsed
    }

    if (first && typeof first === 'object' && typeof first.id !== 'undefined') {
      const parsed = Number(first.id)
      return Number.isNaN(parsed) ? null : parsed
    }

    return null
  }
}
