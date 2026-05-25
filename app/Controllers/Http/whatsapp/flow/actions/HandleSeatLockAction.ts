import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Logger from '@ioc:Adonis/Core/Logger'
import Database from '@ioc:Adonis/Lucid/Database'
import DeltaWS from 'App/Services/delta/DeltaWS'
import InteractionTracker from 'App/Services/whatsapp/flow/InteractionTracker'
import PassengerProfileTracker from 'App/Services/whatsapp/flow/PassengerProfileTracker'

type SeatLockInput = {
  flow_token?: string
  servicio_id?: string | number
  origen_parada_id?: string | number
  destino_parada_id?: string | number
  origen_pais?: string
  origen_region?: string
  destino_pais?: string
  destino_region?: string
  fecha_viaje?: string
  nro_conexion?: string | number
  asientos_elegidos?: unknown
  asientos_seleccionados?: unknown
  butacas_seleccionadas?: unknown
}

export default class HandleSeatLockAction {
  public static async execute({ request, response }: HttpContextContract) {
    let trackingId: number | null = null

    try {
      const payload = request.all()
      const compraRaw = payload?.logs?.['compraPasaje raw']

      let input: SeatLockInput = payload
      if (typeof compraRaw === 'string' && compraRaw.trim().length > 0) {
        try {
          input = JSON.parse(compraRaw)
        } catch (error) {
          Logger.warn('No se pudo parsear logs["compraPasaje raw"]: %O', error)
        }
      }

      const servicioId = input.servicio_id
      const origenParadaId = input.origen_parada_id
      const destinoParadaId = input.destino_parada_id
      const flowToken = input.flow_token || payload?.flow_token || null
      const phoneNumber = this.pickString(
        (input as any)?.phone_number,
        (input as any)?.telefono,
        (input as any)?.phone,
        (input as any)?.wa_id,
        payload?.phone_number,
        payload?.telefono,
        payload?.phone,
        payload?.wa_id,
        payload?.logs?.telefono,
        payload?.logs?.phone,
        payload?.logs?.wa_id
      )
      const documentNumber = this.pickString(
        (input as any)?.nro_documento,
        (input as any)?.documento,
        (input as any)?.ci,
        (input as any)?.cedula,
        payload?.nro_documento,
        payload?.documento,
        payload?.ci,
        payload?.cedula,
        payload?.logs?.nro_documento,
        payload?.logs?.documento,
        payload?.logs?.ci
      )

      await PassengerProfileTracker.upsertFromPayload(payload, {
        source: 'jelou',
        fallbackDocumentNumber: documentNumber,
        fallbackPhoneNumber: phoneNumber,
      })

      const asientosRaw =
        input.asientos_elegidos ??
        input.asientos_seleccionados ??
        input.butacas_seleccionadas ??
        []

      const asientosElegidos = this.normalizeSeats(asientosRaw)
      const montoViaje = this.resolveTripAmount(input, payload)

      await InteractionTracker.trackEvent({
        source: 'whatsapp_flow',
        flow_token: flowToken,
        phone_number: phoneNumber,
        event_type: 'seat_lock',
        action: 'lock_seats',
        screen: 'BUTACAS',
        status: 'received',
        request_payload: {
          servicio_id: servicioId,
          origen_parada_id: origenParadaId,
          destino_parada_id: destinoParadaId,
          fecha_viaje: input.fecha_viaje,
          asientos_elegidos: asientosElegidos,
          payload,
        },
      })

      trackingId = await this.createTrackingRecord({
        source: 'jelou',
        flow_token: flowToken,
        phone_number: phoneNumber,
        document_number: documentNumber,
        reserva_estado: 'reservado',
        pago_estado: 'pendiente',
        origen_pais: input.origen_pais,
        origen_region: input.origen_region,
        origen_parada_id: origenParadaId,
        destino_pais: input.destino_pais,
        destino_region: input.destino_region,
        destino_parada_id: destinoParadaId,
        fecha_viaje: input.fecha_viaje,
        monto_viaje: montoViaje,
        servicio_id: servicioId,
        asientos_json: JSON.stringify(asientosElegidos),
        request_payload: JSON.stringify(payload),
        parsed_payload: JSON.stringify(input),
        status: 'received',
      })

      if (!servicioId || !origenParadaId || !destinoParadaId || asientosElegidos.length === 0) {
        await this.updateTrackingRecord(trackingId, {
          blocked: false,
          status: 'invalid_payload',
          reserva_estado: 'cancelado',
          pago_estado: 'fallido',
          error_message: 'Payload incompleto para bloquear butacas',
        })

        await InteractionTracker.trackEvent({
          source: 'whatsapp_flow',
          flow_token: flowToken,
          phone_number: phoneNumber,
          event_type: 'seat_lock',
          action: 'lock_seats',
          screen: 'BUTACAS',
          status: 'invalid_payload',
          request_payload: input,
          error_message: 'Payload incompleto para bloquear butacas',
        })

        return response.status(400).json({
          success: false,
          blocked: false,
          reason: 'Payload incompleto para bloquear butacas',
          required: [
            'servicio_id',
            'origen_parada_id',
            'destino_parada_id',
            'asientos_elegidos (array o csv)',
          ],
        })
      }

      const nroConexionInput = this.normalizeConexion(input.nro_conexion)
      const nroConexion = nroConexionInput || String(await DeltaWS.generadorNroConexion())

      Logger.info('Lock seats tracking_id=%s, nro_conexion=%s', trackingId, nroConexion)

      await this.updateTrackingRecord(trackingId, {
        nro_conexion: nroConexion,
        status: 'connection_generated',
      })

      const blocked = await DeltaWS.bloquearButacas(
        servicioId,
        origenParadaId,
        destinoParadaId,
        nroConexion,
        asientosElegidos
      )

      await this.updateTrackingRecord(trackingId, {
        blocked,
        status: blocked ? 'blocked' : 'not_blocked',
        reserva_estado: blocked ? 'reservado' : 'cancelado',
        pago_estado: blocked ? 'pendiente' : 'fallido',
        response_payload: JSON.stringify({ blocked }),
      })

      await InteractionTracker.trackEvent({
        source: 'whatsapp_flow',
        flow_token: flowToken,
        phone_number: phoneNumber,
        event_type: 'seat_lock',
        action: 'lock_seats',
        screen: 'BUTACAS',
        status: blocked ? 'ok' : 'not_blocked',
        request_payload: input,
        response_payload: {
          blocked,
          tracking_id: trackingId,
          nro_conexion: nroConexion,
          asientos_elegidos: asientosElegidos,
        },
      })

      return response.status(200).json({
        success: true,
        blocked,
        tracking_id: trackingId,
        nro_conexion: nroConexion,
        servicio_id: String(servicioId),
        origen_parada_id: String(origenParadaId),
        destino_parada_id: String(destinoParadaId),
        asientos_elegidos: asientosElegidos,
        requires_passenger_data: blocked,
        requires_payment: blocked,
      })
    } catch (error) {
      Logger.error('Error en HandleSeatLockAction: %O', error)

      const errorMessage = error instanceof Error ? error.message : 'Error desconocido'

      await this.updateTrackingRecord(trackingId, {
        status: 'error',
        blocked: false,
        reserva_estado: 'cancelado',
        pago_estado: 'fallido',
        error_message: errorMessage,
      })

      await InteractionTracker.trackEvent({
        source: 'whatsapp_flow',
        event_type: 'seat_lock',
        action: 'lock_seats',
        screen: 'BUTACAS',
        status: 'error',
        error_message: errorMessage,
      })

      return response.status(500).json({
        success: false,
        blocked: false,
        error: 'Error procesando bloqueo de asientos',
      })
    }
  }

  private static normalizeSeats(value: unknown): string[] {
    if (Array.isArray(value)) {
      return value.map((v) => String(v).trim()).filter(Boolean)
    }

    if (typeof value !== 'string') {
      return []
    }

    const raw = value.trim()
    if (!raw) {
      return []
    }

    if (raw.startsWith('[')) {
      try {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          return parsed.map((v) => String(v).trim()).filter(Boolean)
        }
      } catch {
        // fallback csv cleanup
      }
    }

    return raw
      .replace(/[\[\]"]+/g, '')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean)
  }

  private static pickString(...values: unknown[]): string | null {
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) {
        return value.trim()
      }
    }
    return null
  }

  private static async createTrackingRecord(payload: Record<string, any>): Promise<number | null> {
    try {
      const now = new Date()
      const data = {
        ...this.normalizeTrackingPayload(payload),
        created_at: now,
        updated_at: now,
      }

      // Always use .returning() for PostgreSQL
      const rows = await Database.table('whatsapp_seat_lock_tracks').insert(data).returning(['id'])

      const id = this.extractInsertedId(rows)
      if (!id) {
        Logger.warn('No se pudo obtener tracking id luego del insert')
      }
      return id
    } catch (error) {
      Logger.error('createTrackingRecord error: %O', error)
      return null
    }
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

  private static async updateTrackingRecord(id: number | null, payload: Record<string, any>) {
    if (!id) return

    try {
      await Database.from('whatsapp_seat_lock_tracks')
        .where('id', id)
        .update({ ...payload, updated_at: new Date() })
    } catch (error) {
      Logger.error('No se pudo actualizar tracking id=%s: %O', id, error)
    }
  }

  private static normalizeConexion(value: unknown): string | null {
    if (value === null || typeof value === 'undefined') return null
    const normalized = String(value).trim()
    if (!normalized || normalized === '0') return null
    return normalized
  }

  private static normalizeTrackingPayload(payload: Record<string, any>): Record<string, any> {
    const normalized = { ...payload }

    const nullableStringFields = [
      'flow_token',
      'phone_number',
      'document_number',
      'origen_pais',
      'origen_region',
      'origen_parada_id',
      'destino_pais',
      'destino_region',
      'destino_parada_id',
      'servicio_id',
      'nro_conexion',
      'fecha_viaje_fecha',
      'fecha_viaje_hora',
      'asientos_json',
      'request_payload',
      'parsed_payload',
      'response_payload',
      'error_message',
    ]

    for (const field of nullableStringFields) {
      if (typeof normalized[field] === 'string') {
        const v = normalized[field].trim()
        normalized[field] = v.length ? v : null
      }
    }

    normalized.fecha_viaje = this.normalizeTravelDateTime(normalized.fecha_viaje)

    const travelParts = this.extractTravelDateAndTime(normalized.fecha_viaje)
    normalized.fecha_viaje_fecha = travelParts.fecha
    normalized.fecha_viaje_hora = travelParts.hora

    return normalized
  }

  private static resolveTripAmount(input: Record<string, any>, payload: Record<string, any>): number | null {
    const candidates = [
      input?.monto_viaje,
      input?.monto,
      input?.tarifa,
      input?.precio,
      input?.importe,
      payload?.monto_viaje,
      payload?.monto,
      payload?.tarifa,
      payload?.precio,
      payload?.importe,
      payload?.logs?.monto_viaje,
      payload?.logs?.monto,
      payload?.logs?.tarifa,
      payload?.logs?.precio,
      payload?.logs?.importe,
    ]

    for (const candidate of candidates) {
      const parsed = this.parseAmount(candidate)
      if (parsed !== null) {
        return parsed
      }
    }

    return null
  }

  private static parseAmount(value: unknown): number | null {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null
    }

    if (typeof value !== 'string') {
      return null
    }

    const normalized = value.replace(/[^0-9,.-]/g, '').trim()
    if (!normalized) {
      return null
    }

    const withDotDecimal = normalized.includes(',') && !normalized.includes('.')
      ? normalized.replace(',', '.')
      : normalized.replace(/,/g, '')

    const parsed = Number(withDotDecimal)
    return Number.isFinite(parsed) ? parsed : null
  }

  private static normalizeTravelDateTime(value: unknown): string | null {
    if (value === null || value === undefined) return null

    const raw = String(value).trim()
    if (!raw) return null

    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
    if (dateOnlyMatch) {
      const [, year, month, day] = dateOnlyMatch
      return `${year}-${month}-${day}T00:00:00.000Z`
    }

    const parsed = new Date(raw)
    if (Number.isNaN(parsed.getTime())) {
      return null
    }

    return parsed.toISOString()
  }

  private static extractTravelDateAndTime(value: unknown): { fecha: string | null; hora: string | null } {
    if (typeof value !== 'string' || !value.trim()) {
      return { fecha: null, hora: null }
    }

    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) {
      return { fecha: null, hora: null }
    }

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

    return {
      fecha: dateFormatter.format(parsed),
      hora: timeFormatter.format(parsed),
    }
  }
}
