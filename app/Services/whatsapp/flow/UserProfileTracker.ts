import Logger from '@ioc:Adonis/Core/Logger'
import Database from '@ioc:Adonis/Lucid/Database'

type UpsertOptions = {
  source?: string
  fallbackDocumentNumber?: string | null
  fallbackPhoneNumber?: string | null
}

export default class UserProfileTracker {
  public static async upsertFromPayload(payload: any, options: UpsertOptions = {}) {
    try {
      const source = this.normalizeString(options.source) || 'jelou'
      const documentNumber =
        this.pickString(
          payload?.nro_documento,
          payload?.documento,
          payload?.ci,
          payload?.cedula,
          payload?.document_number,
          payload?.usuario_documento,
          payload?.logs?.nro_documento,
          payload?.logs?.documento,
          payload?.logs?.ci,
          this.getPassengerValue(payload, 'nro_documento'),
          this.getPassengerValue(payload, 'documento')
        ) || this.normalizeString(options.fallbackDocumentNumber)

      if (!documentNumber) {
        return
      }

      const firstName = this.pickString(
        payload?.nombre,
        payload?.first_name,
        payload?.logs?.nombre,
        this.getPassengerValue(payload, 'nombre')
      )
      const lastName = this.pickString(
        payload?.apellido,
        payload?.last_name,
        payload?.logs?.apellido,
        this.getPassengerValue(payload, 'apellido')
      )

      const fullName =
        this.pickString(payload?.nombre_completo, payload?.full_name, payload?.logs?.nombre_completo) ||
        this.composeFullName(firstName, lastName)

      const phoneNumber =
        this.pickString(
          payload?.telefono,
          payload?.phone,
          payload?.phone_number,
          payload?.wa_id,
          payload?.logs?.telefono,
          payload?.logs?.phone,
          payload?.logs?.wa_id,
          this.getPassengerValue(payload, 'telefono')
        ) || this.normalizeString(options.fallbackPhoneNumber)

      const email = this.pickString(payload?.email, payload?.correo, payload?.mail, this.getPassengerValue(payload, 'email'))
      const birthDate = this.normalizeDate(this.pickString(payload?.fecha_nacimiento, this.getPassengerValue(payload, 'fecha_nacimiento')))
      const metaPayload = this.safeJsonStringify(payload)

      const existing = await Database.from('whatsapp_users').where('document_number', documentNumber).first()

      const now = new Date()

      if (!existing) {
        await Database.table('whatsapp_users').insert({
          source,
          document_number: documentNumber,
          phone_number: phoneNumber,
          first_name: firstName,
          last_name: lastName,
          full_name: fullName,
          email,
          birth_date: birthDate,
          meta_payload: metaPayload,
          created_at: now,
          updated_at: now,
        })
        return
      }

      const updates: Record<string, any> = {
        updated_at: now,
      }

      if (phoneNumber) updates.phone_number = phoneNumber
      if (firstName) updates.first_name = firstName
      if (lastName) updates.last_name = lastName
      if (fullName) updates.full_name = fullName
      if (email) updates.email = email
      if (birthDate) updates.birth_date = birthDate
      if (metaPayload) updates.meta_payload = metaPayload

      await Database.from('whatsapp_users').where('document_number', documentNumber).update(updates)
    } catch (error) {
      Logger.warn('No se pudo upsert usuario en whatsapp_users: %O', error)
    }
  }

  private static getPassengerValue(payload: any, key: string): string | null {
    const pasajeros = payload?.pasajeros
    if (!Array.isArray(pasajeros) || pasajeros.length === 0) {
      return null
    }

    const first = pasajeros[0]
    return this.normalizeString(first?.[key])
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

    const normalized = value.trim()
    if (!normalized) return null

    const parsed = new Date(normalized)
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
