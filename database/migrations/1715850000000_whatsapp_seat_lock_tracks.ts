import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class WhatsappSeatLockTracks extends BaseSchema {
  protected tableName = 'whatsapp_seat_lock_tracks'

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('source', 50).notNullable().defaultTo('jelou')
      table.string('flow_token', 120).nullable()
      table.string('phone_number', 40).nullable()
      table.string('document_number', 40).nullable()

      table.string('origen_pais', 10).nullable()
      table.string('origen_region', 80).nullable()
      table.string('origen_parada_id', 40).nullable()
      table.string('destino_pais', 10).nullable()
      table.string('destino_region', 80).nullable()
      table.string('destino_parada_id', 40).nullable()

      table.date('fecha_viaje').nullable()
      table.string('servicio_id', 40).nullable()
      table.string('nro_conexion', 40).nullable()

      table.text('asientos_json').nullable()
      table.text('request_payload').nullable()
      table.text('parsed_payload').nullable()
      table.text('response_payload').nullable()

      table.boolean('blocked').nullable()
      table.string('status', 40).notNullable().defaultTo('received')
      table.text('error_message').nullable()

      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}
