import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class AddMontoViajeToWhatsappSeatLockTracks extends BaseSchema {
  protected tableName = 'whatsapp_seat_lock_tracks'

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.decimal('monto_viaje', 14, 2).nullable()
      table.index(['monto_viaje'], 'wslt_monto_viaje_idx')
    })

    this.defer(async (db) => {
      await db.rawQuery(`
        UPDATE ${this.tableName}
        SET monto_viaje = COALESCE(
          NULLIF((parsed_payload::jsonb ->> 'monto_viaje'), '')::numeric,
          NULLIF((parsed_payload::jsonb ->> 'monto'), '')::numeric,
          NULLIF((parsed_payload::jsonb ->> 'tarifa'), '')::numeric,
          NULLIF((parsed_payload::jsonb ->> 'precio'), '')::numeric,
          NULLIF((parsed_payload::jsonb ->> 'importe'), '')::numeric,
          NULLIF((request_payload::jsonb ->> 'monto_viaje'), '')::numeric,
          NULLIF((request_payload::jsonb ->> 'monto'), '')::numeric,
          NULLIF((request_payload::jsonb ->> 'tarifa'), '')::numeric,
          NULLIF((request_payload::jsonb ->> 'precio'), '')::numeric,
          NULLIF((request_payload::jsonb ->> 'importe'), '')::numeric,
          monto_viaje
        )
        WHERE monto_viaje IS NULL
      `)
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex(['monto_viaje'], 'wslt_monto_viaje_idx')
      table.dropColumn('monto_viaje')
    })
  }
}
