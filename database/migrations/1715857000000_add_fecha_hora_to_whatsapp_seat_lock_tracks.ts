import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class AddFechaHoraToWhatsappSeatLockTracks extends BaseSchema {
  protected tableName = 'whatsapp_seat_lock_tracks'

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.date('fecha_viaje_fecha').nullable()
      table.time('fecha_viaje_hora').nullable()
      table.index(['fecha_viaje_fecha'], 'wslt_fecha_viaje_fecha_idx')
    })

    this.defer(async (db) => {
      await db.rawQuery(`
        UPDATE ${this.tableName}
        SET
          fecha_viaje_fecha = (fecha_viaje AT TIME ZONE 'America/Asuncion')::date,
          fecha_viaje_hora = (fecha_viaje AT TIME ZONE 'America/Asuncion')::time
        WHERE fecha_viaje IS NOT NULL
      `)
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex(['fecha_viaje_fecha'], 'wslt_fecha_viaje_fecha_idx')
      table.dropColumn('fecha_viaje_fecha')
      table.dropColumn('fecha_viaje_hora')
    })
  }
}
