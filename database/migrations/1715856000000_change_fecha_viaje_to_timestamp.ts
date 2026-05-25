import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class ChangeFechaViajeToTimestamp extends BaseSchema {
  protected tableName = 'whatsapp_seat_lock_tracks'

  public async up() {
    this.defer(async (db) => {
      await db.rawQuery(`
        ALTER TABLE ${this.tableName}
        ALTER COLUMN fecha_viaje TYPE timestamptz
        USING CASE
          WHEN fecha_viaje IS NULL THEN NULL
          ELSE fecha_viaje::timestamp AT TIME ZONE 'UTC'
        END
      `)
    })
  }

  public async down() {
    this.defer(async (db) => {
      await db.rawQuery(`
        ALTER TABLE ${this.tableName}
        ALTER COLUMN fecha_viaje TYPE date
        USING CASE
          WHEN fecha_viaje IS NULL THEN NULL
          ELSE fecha_viaje::date
        END
      `)
    })
  }
}
