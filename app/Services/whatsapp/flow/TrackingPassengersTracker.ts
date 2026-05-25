import Logger from '@ioc:Adonis/Core/Logger'
import Database from '@ioc:Adonis/Lucid/Database'
import PassengerProfileTracker from './PassengerProfileTracker'

type PassengerRecord = {
  document_number: string | null
  phone_number: string | null
  seat_number: string | null
  first_name: string | null
  last_name: string | null
  full_name: string | null
  email: string | null
  birth_date: string | null
  raw_payload: string | null
}

const PASSENGER_SUFFIXES = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve']

export default class TrackingPassengersTracker {
  public static async registerFromPayload(payload: any) {
    try {
      const trackId = await this.resolveTrackId(payload)
      if (!trackId) {
        Logger.warn('No se encontro tracking para registrar pasajeros')
        return
      }

      const passengers = this.extractPassengers(payload)
      if (passengers.length === 0) {
        return
      }

      for (const passenger of passengers) {
        await PassengerProfileTracker.upsertFromPayload(passenger, {
          source: 'whatsapp_flow',
          fallbackDocumentNumber: passenger.document_number,
          fallbackPhoneNumber: passenger.phone_number,
        })

        const passengerId = await this.resolvePassengerId(passenger.document_number)

        const now = new Date()
        const existing = await Database.from('whatsapp_tracking_passengers')
          .where('track_id', trackId)
          .where('document_number', passenger.document_number)
          .where('seat_number', passenger.seat_number)
          .first()

        const persistData = {
          passenger_id: passengerId,
          phone_number: passenger.phone_number,
          first_name: passenger.first_name,
          last_name: passenger.last_name,
          full_name: passenger.full_name,
          email: passenger.email,
          birth_date: passenger.birth_date,
          raw_payload: passenger.raw_payload,
          updated_at: now,
        }

        if (existing) {
          await Database.from('whatsapp_tracking_passengers').where('id', existing.id).update(persistData)
        } else {
          await Database.table('whatsapp_tracking_passengers').insert({
            track_id: trackId,
            document_number: passenger.document_number,
            seat_number: passenger.seat_number,
            ...persistData,
            created_at: now,
          })
        }
      }
    } catch (error) {
      Logger.warn('No se pudo registrar pasajeros por tracking: %O', error)
    }
  }

  private static async resolveTrackId(payload: any): Promise<number | null> {
    const flowToken = this.normalizeString(payload?.flow_token)

    if (flowToken) {
      const byFlow = await Database.from('whatsapp_seat_lock_tracks')
        .where('flow_token', flowToken)
        .orderBy('id', 'desc')
        .first()

      if (byFlow?.id) {
        return Number(byFlow.id)
      }
    }

    const phone = this.pickString(
      payload?.telefono,
      payload?.phone,
      payload?.phone_number,
      payload?.wa_id,
      this.getPassengerValue(payload, 'telefono')
    )

    if (phone) {
      const byPhone = await Database.from('whatsapp_seat_lock_tracks')
        .whereRaw('LOWER(phone_number) LIKE ?', [`%${phone.toLowerCase()}%`])
        .orderBy('id', 'desc')
        .first()

      if (byPhone?.id) {
        return Number(byPhone.id)
      }
    }

    const document = this.pickString(
      payload?.nro_documento,
      payload?.documento,
      payload?.ci,
      this.getPassengerValue(payload, 'nro_documento'),
      this.getPassengerValue(payload, 'documento')
    )

    if (document) {
      const byDocument = await Database.from('whatsapp_seat_lock_tracks')
        .whereRaw('LOWER(document_number) LIKE ?', [`%${document.toLowerCase()}%`])
        .orderBy('id', 'desc')
        .first()

      if (byDocument?.id) {
        return Number(byDocument.id)
      }
    }

    return null
  }

  private static async resolvePassengerId(documentNumber: string | null): Promise<number | null> {
    if (!documentNumber) {
      return null
    }

    const passenger = await Database.from('whatsapp_passengers').where('document_number', documentNumber).first()
    if (!passenger?.id) {
      return null
    }

    return Number(passenger.id)
  }

  private static extractPassengers(payload: any): PassengerRecord[] {
    if (Array.isArray(payload?.pasajeros) && payload.pasajeros.length > 0) {
      const mapped = payload.pasajeros
        .map((p: any) => this.normalizePassenger(p))
        .filter((p: PassengerRecord) => !!(p.document_number || p.full_name || p.seat_number))

      if (mapped.length > 0) {
        return mapped
      }
    }

    const flat = PASSENGER_SUFFIXES.map((suffix, index) => {
      const raw = {
        nro_documento: this.getBySuffix(payload, 'nro_documento', suffix, index),
        telefono: this.getBySuffix(payload, 'telefono', suffix, index),
        asiento: this.getBySuffix(payload, 'asiento', suffix, index),
        nombre: this.getBySuffix(payload, 'nombre', suffix, index),
        apellido: this.getBySuffix(payload, 'apellido', suffix, index),
        email: this.getBySuffix(payload, 'email', suffix, index),
        fecha_nacimiento: this.getBySuffix(payload, 'fecha_nacimiento', suffix, index),
      }

      return this.normalizePassenger(raw)
    }).filter((p) => !!(p.document_number || p.full_name || p.seat_number))

    return flat
  }

  private static normalizePassenger(raw: any): PassengerRecord {
    const firstName = this.pickString(raw?.nombre, raw?.first_name)
    const lastName = this.pickString(raw?.apellido, raw?.last_name)
    const fullName = this.pickString(raw?.nombre_completo, raw?.full_name) || this.composeFullName(firstName, lastName)

    return {
      document_number: this.pickString(raw?.nro_documento, raw?.documento, raw?.ci, raw?.cedula, raw?.document_number),
      phone_number: this.pickString(raw?.telefono, raw?.phone, raw?.phone_number, raw?.wa_id),
      seat_number: this.pickString(raw?.asiento, raw?.seat_number),
      first_name: firstName,
      last_name: lastName,
      full_name: fullName,
      email: this.pickString(raw?.email, raw?.correo, raw?.mail),
      birth_date: this.normalizeDate(this.pickString(raw?.fecha_nacimiento, raw?.birth_date)),
      raw_payload: this.safeJsonStringify(raw),
    }
  }

  private static getBySuffix(data: Record<string, any>, base: string, suffix: string, index: number) {
    const numeric = String(index + 1)
    return data?.[`${base}_${suffix}`] ?? data?.[`${base}_${numeric}`]
  }

  private static getPassengerValue(payload: any, key: string): string | null {
    const pasajeros = payload?.pasajeros
    if (!Array.isArray(pasajeros) || pasajeros.length === 0) {
      return null
    }

    return this.normalizeString(pasajeros[0]?.[key])
  }

  private static composeFullName(firstName: string | null, lastName: string | null): string | null {
    const value = [firstName, lastName].filter(Boolean).join(' ').trim()
    return value.length ? value : null
  }

  private static safeJsonStringify(value: any): string | null {
    try {
      return JSON.stringify(value)
    } catch {
      return null
    }
  }

  private static normalizeDate(value: string | null): string | null {
    if (!value) return null

    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return null

    return parsed.toISOString().slice(0, 10)
  }

  private static normalizeString(value: unknown): string | null {
    if (typeof value !== 'string') return null
    const normalized = value.trim()
    return normalized.length ? normalized : null
  }

  private static pickString(...values: unknown[]): string | null {
    for (const value of values) {
      const normalized = this.normalizeString(value)
      if (normalized) {
        return normalized
      }
    }

    return null
  }
}
