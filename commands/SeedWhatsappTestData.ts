import { BaseCommand, flags } from '@adonisjs/core/build/standalone'
import Database from '@ioc:Adonis/Lucid/Database'

export default class SeedWhatsappTestData extends BaseCommand {
  public static commandName = 'seed:whatsapp:test'
  public static description = 'Limpia tablas de whatsapp flow y carga datos de prueba'

  public static settings = {
    loadApp: true,
    stayAlive: false,
  }

  @flags.number({
    description: 'Cantidad de registros base a generar',
    default: 10,
  })
  public count: number

  public async run() {
    const count = Math.max(Number(this.count) || 10, 10)

    await Database.transaction(async (trx) => {
      await trx.from('whatsapp_tracking_passengers').del()
      await trx.from('whatsapp_flow_interactions').del()
      await trx.from('whatsapp_seat_lock_tracks').del()
      await trx.from('whatsapp_users').del()

      this.logger.info('Tablas limpiadas correctamente')

      for (let i = 1; i <= count; i++) {
        const now = new Date()
        const doc = `9${String(i).padStart(6, '0')}`
        const phone = `59597210${String(i).padStart(4, '0')}`
        const firstName = `Usuario${i}`
        const lastName = `Prueba${i}`
        const fullName = `${firstName} ${lastName}`
        const email = `usuario${i}@test.local`
        const seat = String(10 + i)

        const userRows = await trx
          .table('whatsapp_users')
          .insert({
            source: 'jelou',
            document_number: doc,
            phone_number: phone,
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            email,
            birth_date: '1990-01-01',
            meta_payload: JSON.stringify({ generated: true, index: i }),
            created_at: now,
            updated_at: now,
          })
          .returning(['id'])

        const userId = this.extractInsertedId(userRows)

        const trackRows = await trx
          .table('whatsapp_seat_lock_tracks')
          .insert({
            source: 'jelou',
            flow_token: `flow_test_${i}`,
            phone_number: phone,
            document_number: doc,
            origen_pais: 'PY',
            origen_region: 'Central',
            origen_parada_id: '184',
            destino_pais: 'PY',
            destino_region: 'Capital',
            destino_parada_id: '485',
            fecha_viaje: '2026-06-01',
            servicio_id: `78${200 + i}`,
            nro_conexion: `34${1000 + i}`,
            asientos_json: JSON.stringify([seat]),
            request_payload: JSON.stringify({
              servicio_id: `78${200 + i}`,
              origen_parada_id: '184',
              destino_parada_id: '485',
              asientos_elegidos: seat,
              telefono: phone,
              nro_documento: doc,
            }),
            parsed_payload: JSON.stringify({
              servicio_id: `78${200 + i}`,
              origen_parada_id: '184',
              destino_parada_id: '485',
              asientos_elegidos: [seat],
              telefono: phone,
              nro_documento: doc,
            }),
            response_payload: JSON.stringify({ blocked: true }),
            blocked: true,
            status: 'blocked',
            error_message: null,
            created_at: now,
            updated_at: now,
          })
          .returning(['id'])

        const trackId = this.extractInsertedId(trackRows)

        if (!trackId) {
          continue
        }

        await trx.table('whatsapp_tracking_passengers').insert({
          track_id: trackId,
          user_id: userId,
          document_number: doc,
          phone_number: phone,
          seat_number: seat,
          first_name: firstName,
          last_name: lastName,
          full_name: fullName,
          email,
          birth_date: '1990-01-01',
          raw_payload: JSON.stringify({ generated: true, index: i }),
          created_at: now,
          updated_at: now,
        })

        await trx.table('whatsapp_flow_interactions').insert([
          {
            source: 'whatsapp_flow',
            flow_token: `flow_test_${i}`,
            phone_number: phone,
            event_type: 'seat_lock',
            action: 'lock_seats',
            screen: 'BUTACAS',
            next_screen: 'PASAJEROS',
            status: 'ok',
            request_payload: JSON.stringify({
              servicio_id: `78${200 + i}`,
              origen_parada_id: '184',
              destino_parada_id: '485',
              asientos_elegidos: [seat],
            }),
            response_payload: JSON.stringify({
              blocked: true,
              track_id: trackId,
            }),
            meta_payload: JSON.stringify({ generated: true, index: i }),
            error_message: null,
            created_at: now,
            updated_at: now,
          },
          {
            source: 'whatsapp_flow',
            flow_token: `flow_test_${i}`,
            phone_number: phone,
            event_type: 'passenger_data',
            action: 'submit_passengers',
            screen: 'PASAJEROS',
            next_screen: 'PAGO',
            status: 'ok',
            request_payload: JSON.stringify({
              nombre: firstName,
              apellido: lastName,
              nro_documento: doc,
              telefono: phone,
            }),
            response_payload: JSON.stringify({
              registered: true,
              track_id: trackId,
            }),
            meta_payload: JSON.stringify({ generated: true, index: i }),
            error_message: null,
            created_at: now,
            updated_at: now,
          },
        ])
      }
    })

    const usersCountRow = await Database.from('whatsapp_users').count('* as total').first()
    const tracksCountRow = await Database.from('whatsapp_seat_lock_tracks').count('* as total').first()
    const passengersCountRow = await Database.from('whatsapp_tracking_passengers').count('* as total').first()
    const interactionsCountRow = await Database.from('whatsapp_flow_interactions').count('* as total').first()

    const usersCount = Number((usersCountRow as any)?.total || 0)
    const tracksCount = Number((tracksCountRow as any)?.total || 0)
    const passengersCount = Number((passengersCountRow as any)?.total || 0)
    const interactionsCount = Number((interactionsCountRow as any)?.total || 0)

    this.logger.success(`Datos de prueba cargados. Registros base: ${count}`)
    this.logger.info(
      `Conteos => users: ${usersCount}, tracks: ${tracksCount}, tracking_passengers: ${passengersCount}, interactions: ${interactionsCount}`
    )
  }

  private extractInsertedId(rows: any): number | null {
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
