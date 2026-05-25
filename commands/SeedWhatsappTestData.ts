import { BaseCommand, flags } from '@adonisjs/core/build/standalone'
import Database from '@ioc:Adonis/Lucid/Database'

type StatePattern = {
  reserva_estado: 'reservado' | 'cancelado' | 'completado'
  pago_estado: 'pendiente' | 'pagado' | 'fallido' | 'reembolsado'
  status: string
  blocked: boolean
  daysOffset: number
}

const PATTERNS: StatePattern[] = [
  { reserva_estado: 'reservado', pago_estado: 'pendiente', status: 'blocked', blocked: true, daysOffset: 7 },
  { reserva_estado: 'reservado', pago_estado: 'pagado', status: 'paid', blocked: true, daysOffset: 5 },
  { reserva_estado: 'cancelado', pago_estado: 'fallido', status: 'error', blocked: false, daysOffset: 4 },
  { reserva_estado: 'cancelado', pago_estado: 'reembolsado', status: 'cancelado', blocked: false, daysOffset: -3 },
  { reserva_estado: 'completado', pago_estado: 'pagado', status: 'completado', blocked: true, daysOffset: -10 },
]

export default class SeedWhatsappTestData extends BaseCommand {
  public static commandName = 'seed:whatsapp:test'
  public static description = 'Limpia tablas de whatsapp flow y carga datos de prueba con estados mixtos'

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
      await trx.from('whatsapp_passengers').del()

      this.logger.info('Tablas limpiadas correctamente')

      for (let i = 1; i <= count; i++) {
        const now = new Date()
        const pattern = PATTERNS[(i - 1) % PATTERNS.length]
        const doc = `9${String(i).padStart(6, '0')}`
        const phone = `59597210${String(i).padStart(4, '0')}`
        const firstName = `Pasajero${i}`
        const lastName = `Prueba${i}`
        const fullName = `${firstName} ${lastName}`
        const email = `pasajero${i}@test.local`
        const seat = String(10 + i)
        const montoViaje = 95000 + i * 2500

        const travelDateIso = this.buildTravelDateIso(pattern.daysOffset, 17, 0)
        const travelDateParts = this.splitIsoDateTime(travelDateIso)

        const passengerRows = await trx
          .table('whatsapp_passengers')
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

        const passengerId = this.extractInsertedId(passengerRows)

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
            fecha_viaje: travelDateIso,
            fecha_viaje_fecha: travelDateParts.fecha,
            fecha_viaje_hora: travelDateParts.hora,
            servicio_id: `78${200 + i}`,
            monto_viaje: montoViaje,
            nro_conexion: `34${1000 + i}`,
            asientos_json: JSON.stringify([seat]),
            request_payload: JSON.stringify({
              servicio_id: `78${200 + i}`,
              origen_parada_id: '184',
              destino_parada_id: '485',
              asientos_elegidos: seat,
              tarifa: montoViaje,
              telefono: phone,
              nro_documento: doc,
            }),
            parsed_payload: JSON.stringify({
              servicio_id: `78${200 + i}`,
              origen_parada_id: '184',
              destino_parada_id: '485',
              asientos_elegidos: [seat],
              tarifa: montoViaje,
              telefono: phone,
              nro_documento: doc,
            }),
            response_payload: JSON.stringify({ blocked: pattern.blocked }),
            blocked: pattern.blocked,
            status: pattern.status,
            reserva_estado: pattern.reserva_estado,
            pago_estado: pattern.pago_estado,
            error_message: pattern.blocked ? null : 'Caso de prueba no bloqueado',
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
          passenger_id: passengerId,
          document_number: doc,
          phone_number: phone,
          seat_number: seat,
          first_name: firstName,
          last_name: lastName,
          full_name: fullName,
          email,
          birth_date: '1990-01-01',
          raw_payload: JSON.stringify({ generated: true, index: i, pattern }),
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
            status: pattern.blocked ? 'ok' : 'error',
            request_payload: JSON.stringify({
              servicio_id: `78${200 + i}`,
              origen_parada_id: '184',
              destino_parada_id: '485',
              asientos_elegidos: [seat],
            }),
            response_payload: JSON.stringify({
              blocked: pattern.blocked,
              track_id: trackId,
              reserva_estado: pattern.reserva_estado,
              pago_estado: pattern.pago_estado,
            }),
            meta_payload: JSON.stringify({ generated: true, index: i, pattern }),
            error_message: pattern.blocked ? null : 'Caso de prueba controlado',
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

        // Caso fijo para pruebas del resumen: mismo pasajero con ultimo y proximo viaje.
        if (i === 1) {
          const pastTravelDateIso = this.buildTravelDateIso(-4, 12, 30)
          const pastTravelDateParts = this.splitIsoDateTime(pastTravelDateIso)
          const montoViajePast = 123000

          const secondSeat = String(30 + i)
          const secondFlowToken = `flow_test_${i}_past`

          const secondTrackRows = await trx
            .table('whatsapp_seat_lock_tracks')
            .insert({
              source: 'jelou',
              flow_token: secondFlowToken,
              phone_number: phone,
              document_number: doc,
              origen_pais: 'PY',
              origen_region: 'Central',
              origen_parada_id: '184',
              destino_pais: 'PY',
              destino_region: 'Capital',
              destino_parada_id: '485',
              fecha_viaje: pastTravelDateIso,
              fecha_viaje_fecha: pastTravelDateParts.fecha,
              fecha_viaje_hora: pastTravelDateParts.hora,
              servicio_id: `79${300 + i}`,
              monto_viaje: montoViajePast,
              nro_conexion: `35${2000 + i}`,
              asientos_json: JSON.stringify([secondSeat]),
              request_payload: JSON.stringify({
                servicio_id: `79${300 + i}`,
                origen_parada_id: '184',
                destino_parada_id: '485',
                asientos_elegidos: secondSeat,
                tarifa: montoViajePast,
                telefono: phone,
                nro_documento: doc,
              }),
              parsed_payload: JSON.stringify({
                servicio_id: `79${300 + i}`,
                origen_parada_id: '184',
                destino_parada_id: '485',
                asientos_elegidos: [secondSeat],
                tarifa: montoViajePast,
                telefono: phone,
                nro_documento: doc,
              }),
              response_payload: JSON.stringify({ blocked: true }),
              blocked: true,
              status: 'completado',
              reserva_estado: 'completado',
              pago_estado: 'pagado',
              error_message: null,
              created_at: now,
              updated_at: now,
            })
            .returning(['id'])

          const secondTrackId = this.extractInsertedId(secondTrackRows)

          if (secondTrackId) {
            await trx.table('whatsapp_tracking_passengers').insert({
              track_id: secondTrackId,
              passenger_id: passengerId,
              document_number: doc,
              phone_number: phone,
              seat_number: secondSeat,
              first_name: firstName,
              last_name: lastName,
              full_name: fullName,
              email,
              birth_date: '1990-01-01',
              raw_payload: JSON.stringify({ generated: true, index: i, extra: 'past_trip' }),
              created_at: now,
              updated_at: now,
            })

            await trx.table('whatsapp_flow_interactions').insert([
              {
                source: 'whatsapp_flow',
                flow_token: secondFlowToken,
                phone_number: phone,
                event_type: 'seat_lock',
                action: 'lock_seats',
                screen: 'BUTACAS',
                next_screen: 'PASAJEROS',
                status: 'ok',
                request_payload: JSON.stringify({
                  servicio_id: `79${300 + i}`,
                  origen_parada_id: '184',
                  destino_parada_id: '485',
                  asientos_elegidos: [secondSeat],
                }),
                response_payload: JSON.stringify({
                  blocked: true,
                  track_id: secondTrackId,
                  reserva_estado: 'completado',
                  pago_estado: 'pagado',
                }),
                meta_payload: JSON.stringify({ generated: true, index: i, extra: 'past_trip' }),
                error_message: null,
                created_at: now,
                updated_at: now,
              },
              {
                source: 'whatsapp_flow',
                flow_token: secondFlowToken,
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
                  track_id: secondTrackId,
                }),
                meta_payload: JSON.stringify({ generated: true, index: i, extra: 'past_trip' }),
                error_message: null,
                created_at: now,
                updated_at: now,
              },
            ])
          }
        }
      }
    })

    const passengersCountRow = await Database.from('whatsapp_passengers').count('* as total').first()
    const tracksCountRow = await Database.from('whatsapp_seat_lock_tracks').count('* as total').first()
    const trackPassengersCountRow = await Database.from('whatsapp_tracking_passengers').count('* as total').first()
    const interactionsCountRow = await Database.from('whatsapp_flow_interactions').count('* as total').first()

    const passengersCount = Number((passengersCountRow as any)?.total || 0)
    const tracksCount = Number((tracksCountRow as any)?.total || 0)
    const trackPassengersCount = Number((trackPassengersCountRow as any)?.total || 0)
    const interactionsCount = Number((interactionsCountRow as any)?.total || 0)

    this.logger.success(`Datos de prueba cargados. Registros base: ${count}`)
    this.logger.info(
      `Conteos => passengers: ${passengersCount}, tracks: ${tracksCount}, tracking_passengers: ${trackPassengersCount}, interactions: ${interactionsCount}`
    )
    this.logger.info('Documento recomendado para prueba de resumen completo: 9000001')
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

  private buildTravelDateIso(daysOffset: number, hour: number, minute: number): string {
    const value = new Date()
    value.setUTCDate(value.getUTCDate() + daysOffset)
    value.setUTCHours(hour, minute, 0, 0)
    return value.toISOString()
  }

  private splitIsoDateTime(iso: string): { fecha: string; hora: string } {
    const parsed = new Date(iso)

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
