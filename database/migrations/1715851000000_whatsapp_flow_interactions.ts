import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class WhatsappFlowInteractions extends BaseSchema {
  protected tableName = 'whatsapp_flow_interactions'

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('source', 50).notNullable().defaultTo('whatsapp')
      table.string('flow_token', 120).nullable().index()
      table.string('phone_number', 40).nullable().index()

      table.string('event_type', 60).notNullable().index()
      table.string('action', 60).nullable().index()
      table.string('screen', 80).nullable().index()
      table.string('next_screen', 80).nullable()
      table.string('status', 40).notNullable().defaultTo('received').index()

      table.text('request_payload').nullable()
      table.text('response_payload').nullable()
      table.text('meta_payload').nullable()
      table.text('error_message').nullable()

      table.timestamp('created_at', { useTz: true }).notNullable().index()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}
