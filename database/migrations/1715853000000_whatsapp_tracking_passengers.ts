import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class WhatsappTrackingPassengers extends BaseSchema {
  protected tableName = 'whatsapp_tracking_passengers'

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table
        .integer('track_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('whatsapp_seat_lock_tracks')
        .onDelete('CASCADE')
        .index()

      table
        .integer('user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('whatsapp_users')
        .onDelete('SET NULL')
        .index()

      table.string('document_number', 40).nullable().index()
      table.string('phone_number', 40).nullable()
      table.string('seat_number', 20).nullable().index()

      table.string('first_name', 120).nullable()
      table.string('last_name', 120).nullable()
      table.string('full_name', 200).nullable()
      table.string('email', 180).nullable()
      table.date('birth_date').nullable()

      table.text('raw_payload').nullable()

      table.timestamp('created_at', { useTz: true }).notNullable().index()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.unique(['track_id', 'document_number', 'seat_number'])
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}
