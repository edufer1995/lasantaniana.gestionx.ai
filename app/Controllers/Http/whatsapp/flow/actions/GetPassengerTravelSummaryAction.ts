import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'
import DeltaWS from 'App/Services/delta/DeltaWS'

export default class GetPassengerTravelSummaryAction {
  private static paradasLookupCache: Map<string, string> | null = null

  public static async execute({ request, response }: HttpContextContract) {
    const pasajeroDocumento = this.normalizeQueryString(request.input('pasajero_documento'))

    if (!pasajeroDocumento) {
      return response.status(400).json({
        success: false,
        error: 'pasajero_documento es requerido',
      })
    }

    const passenger = await Database.from('whatsapp_passengers')
      .where('document_number', pasajeroDocumento)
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
      .where('track.document_number', pasajeroDocumento)
      .whereNotNull('track.fecha_viaje')

    const tripSelect = [
      'track.id',
      'track.source',
      'track.flow_token',
      'track.phone_number',
      'track.document_number',
      'track.origen_parada_id',
      'track.destino_parada_id',
      'track.fecha_viaje',
      'track.fecha_viaje_fecha',
      'track.fecha_viaje_hora',
      'track.servicio_id',
      'track.monto_viaje',
      'track.nro_conexion',
      'track.blocked',
      'track.status',
      'track.reserva_estado',
      'track.pago_estado',
      'track.request_payload',
      'track.parsed_payload',
      'track.response_payload',
      'track.error_message',
      'track.created_at',
      'track.updated_at',
    ]

    const ultimoViaje = await baseTripQuery
      .clone()
      .whereRaw('COALESCE(track.fecha_viaje_fecha, DATE(track.fecha_viaje)) <= CURRENT_DATE')
      .select(tripSelect)
      .orderByRaw('COALESCE(track.fecha_viaje_fecha, DATE(track.fecha_viaje)) DESC')
      .orderBy('track.id', 'desc')
      .first()

    const proximoViaje = await baseTripQuery
      .clone()
      .whereRaw('COALESCE(track.fecha_viaje_fecha, DATE(track.fecha_viaje)) > CURRENT_DATE')
      .select(tripSelect)
      .orderByRaw('COALESCE(track.fecha_viaje_fecha, DATE(track.fecha_viaje)) ASC')
      .orderBy('track.id', 'desc')
      .first()

    const [ultimoViajeEnriquecido, proximoViajeEnriquecido] = await Promise.all([
      this.enrichTripWithStopNames(ultimoViaje),
      this.enrichTripWithStopNames(proximoViaje),
    ])

    const ultimoViajeConEstado = ultimoViajeEnriquecido
      ? {
          ...ultimoViajeEnriquecido,
          estado_viaje: this.resolveTravelStatus(ultimoViajeEnriquecido),
        }
      : null

    const proximoViajeConEstado = proximoViajeEnriquecido
      ? {
          ...proximoViajeEnriquecido,
          estado_viaje: this.resolveTravelStatus(proximoViajeEnriquecido),
        }
      : null

    return response.status(200).json({
      pasajero: passenger || null,
      ultimo_viaje: ultimoViajeConEstado,
      proximo_viaje: proximoViajeConEstado,
    })
  }

  private static async enrichTripWithStopNames(trip: Record<string, any> | null) {
    if (!trip) return null

    const {
      fecha_viaje_fecha,
      fecha_viaje_hora,
      request_payload,
      parsed_payload,
      response_payload,
      fecha,
      hora,
      ...baseTrip
    } = trip

    const [origenNombre, destinoNombre] = await Promise.all([
      this.resolveParadaName(baseTrip.origen_parada_id),
      this.resolveParadaName(baseTrip.destino_parada_id),
    ])

    const dateFormats = this.formatTripDate(baseTrip.fecha_viaje, fecha_viaje_fecha, fecha_viaje_hora)
    const montoViaje = this.resolveTripAmount({
      ...baseTrip,
      request_payload,
      parsed_payload,
      response_payload,
    })

    return {
      ...baseTrip,
      origen_nombre: origenNombre,
      destino_nombre: destinoNombre,
      fecha_viaje: dateFormats.fecha,
      hora_viaje: dateFormats.hora,
      monto_viaje: montoViaje,
      monto_viaje_texto: this.formatGuaraniAmount(montoViaje),
    }
  }

  private static resolveTripAmount(trip: Record<string, any>): number | null {
    const directCandidates = [
      trip.monto,
      trip.monto_viaje,
      trip.tarifa,
      trip.precio,
      trip.importe,
      trip.amount,
    ]

    for (const candidate of directCandidates) {
      const parsed = this.parseAmount(candidate)
      if (parsed !== null) return parsed
    }

    const payloads = [
      this.safeParseJson(trip.response_payload),
      this.safeParseJson(trip.parsed_payload),
      this.safeParseJson(trip.request_payload),
    ]

    for (const payload of payloads) {
      if (!payload || typeof payload !== 'object') continue

      const nestedCandidates = [
        (payload as any).monto,
        (payload as any).monto_viaje,
        (payload as any).tarifa,
        (payload as any).precio,
        (payload as any).importe,
        (payload as any).amount,
        (payload as any).Tarifa,
      ]

      for (const candidate of nestedCandidates) {
        const parsed = this.parseAmount(candidate)
        if (parsed !== null) return parsed
      }
    }

    return null
  }

  private static safeParseJson(value: unknown): Record<string, unknown> | null {
    if (typeof value !== 'string' || !value.trim()) return null

    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' ? parsed : null
    } catch {
      return null
    }
  }

  private static parseAmount(value: unknown): number | null {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null
    }

    if (typeof value !== 'string') return null

    const normalized = value.replace(/[^0-9,.-]/g, '').trim()
    if (!normalized) return null

    const withDotDecimal = normalized.includes(',') && !normalized.includes('.')
      ? normalized.replace(',', '.')
      : normalized.replace(/,/g, '')

    const parsed = Number(withDotDecimal)
    return Number.isFinite(parsed) ? parsed : null
  }

  private static formatGuaraniAmount(value: number | null): string | null {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return null
    }

    const rounded = Math.round(value)
    return `₲ ${rounded.toLocaleString('es-PY')}`
  }

  private static formatTripDate(
    tripDateTime: unknown,
    tripDate?: unknown,
    tripTime?: unknown
  ): { iso: string | null; fecha: string | null; hora: string | null; fechaHora: string | null } {
    const fechaFromDateTime = this.extractDateFromDateTime(tripDateTime)
    const horaFromDateTime = this.extractTimeFromDateTime(tripDateTime)

    const fechaFromColumn = this.normalizeDateString(tripDate)
    const horaFromColumn = this.normalizeTimeString(tripTime)

    const resolvedFecha = fechaFromColumn || fechaFromDateTime
    const resolvedHora = horaFromColumn || horaFromDateTime

    if (resolvedFecha || resolvedHora) {
      const fecha = this.toDisplayDate(resolvedFecha)
      const hora = this.toDisplayTime(resolvedHora)
      return {
        iso: this.buildIsoFromDateTime(resolvedFecha, resolvedHora),
        fecha,
        hora,
        fechaHora: fecha && hora ? `${fecha} ${hora}` : null,
      }
    }

    if (tripDateTime === null || tripDateTime === undefined) {
      return { iso: null, fecha: null, hora: null, fechaHora: null }
    }

    const raw = String(tripDateTime).trim()
    if (!raw) {
      return { iso: null, fecha: null, hora: null, fechaHora: null }
    }

    const parsed = new Date(raw)
    if (Number.isNaN(parsed.getTime())) {
      return { iso: null, fecha: null, hora: null, fechaHora: null }
    }

    const iso = parsed.toISOString()

    const dateFormatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Asuncion',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })

    const timeFormatter = new Intl.DateTimeFormat('es-PY', {
      timeZone: 'America/Asuncion',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })

    const fechaIso = dateFormatter.format(parsed)
    const horaIso = timeFormatter.format(parsed)
    const fecha = this.toDisplayDate(fechaIso)
    const hora = this.toDisplayTime(horaIso)

    return { iso, fecha, hora, fechaHora: fecha && hora ? `${fecha} ${hora}` : null }
  }

  private static normalizeDateString(value: unknown): string | null {
    if (value === null || value === undefined) return null

    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) return null
      return value.toISOString().slice(0, 10)
    }

    const raw = String(value).trim()
    if (!raw) return null

    const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw)
    return match ? match[1] : null
  }

  private static normalizeTimeString(value: unknown): string | null {
    if (value === null || value === undefined) return null

    const raw = String(value).trim()
    if (!raw) return null

    const match = /^(\d{2}:\d{2})(?::\d{2})?/.exec(raw)
    if (!match) return null

    return `${match[1]}:00`
  }

  private static toDisplayDate(value: string | null): string | null {
    if (!value) return null
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    if (!match) return null
    const [, year, month, day] = match
    return `${day}/${month}/${year}`
  }

  private static toDisplayTime(value: string | null): string | null {
    if (!value) return null
    const match = /^(\d{2}):(\d{2})/.exec(value)
    if (!match) return null
    const [, hour, minute] = match
    return `${hour}:${minute}`
  }

  private static buildIsoFromDateTime(date: string | null, time: string | null): string | null {
    if (!date) return null

    const safeTime = time || '00:00:00'
    const parsed = new Date(`${date}T${safeTime}Z`)
    if (Number.isNaN(parsed.getTime())) {
      return null
    }

    return parsed.toISOString()
  }

  private static extractDateFromDateTime(value: unknown): string | null {
    if (value === null || value === undefined) return null

    const parsed = value instanceof Date ? value : new Date(String(value).trim())
    if (Number.isNaN(parsed.getTime())) return null

    const dateFormatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Asuncion',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })

    return dateFormatter.format(parsed)
  }

  private static extractTimeFromDateTime(value: unknown): string | null {
    if (value === null || value === undefined) return null

    const parsed = value instanceof Date ? value : new Date(String(value).trim())
    if (Number.isNaN(parsed.getTime())) return null

    const timeFormatter = new Intl.DateTimeFormat('es-PY', {
      timeZone: 'America/Asuncion',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })

    return timeFormatter.format(parsed)
  }

  private static async resolveParadaName(paradaId: unknown): Promise<string | null> {
    if (paradaId === null || paradaId === undefined) return null

    const normalizedId = String(paradaId).trim()
    if (!normalizedId) return null

    const lookup = await this.getParadasLookup()
    return lookup.get(normalizedId) || null
  }

  private static async getParadasLookup(): Promise<Map<string, string>> {
    if (this.paradasLookupCache) {
      return this.paradasLookupCache
    }

    try {
      const paradas = await DeltaWS.obtenerParadasHomologadas()
      const lookup = new Map<string, string>()

      for (const parada of paradas || []) {
        const id = String(parada?.Id ?? parada?.id ?? parada?.id_delta ?? '').trim()
        const descripcion = String(parada?.Descripcion ?? parada?.descripcion ?? '').trim()

        if (id && descripcion) {
          lookup.set(id, descripcion)
        }
      }

      this.paradasLookupCache = lookup
      return lookup
    } catch {
      this.paradasLookupCache = new Map<string, string>()
      return this.paradasLookupCache
    }
  }

  private static resolveTravelStatus(trip: Record<string, any>): string {
    const reservaEstado = this.normalizeQueryString(String(trip.reserva_estado || ''))?.toLowerCase() || ''
    const pagoEstado = this.normalizeQueryString(String(trip.pago_estado || ''))?.toLowerCase() || ''

    if (reservaEstado) {
      if (reservaEstado === 'completado' && pagoEstado === 'pagado') {
        return 'Completado (pagado)'
      }

      if (reservaEstado === 'cancelado') {
        return pagoEstado === 'reembolsado'
          ? 'Cancelado (reembolsado)'
          : 'Cancelado (pago no procesado)'
      }

      if (reservaEstado === 'reservado') {
        if (pagoEstado === 'pagado') return 'Reservado (pagado)'
        if (pagoEstado === 'fallido') return 'Cancelado (pago fallido)'
        if (pagoEstado === 'reembolsado') return 'Cancelado (reembolsado)'
        return 'Reservado (pago pendiente)'
      }
    }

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
