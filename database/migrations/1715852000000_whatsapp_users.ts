import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class WhatsappUsers extends BaseSchema {
  protected tableName = 'whatsapp_users'

  public async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')

      table.string('source', 50).notNullable().defaultTo('jelou').index()
      table.string('document_number', 40).notNullable().unique().index()
      table.string('phone_number', 40).nullable().index()

      table.string('first_name', 120).nullable()
      table.string('last_name', 120).nullable()
      table.string('full_name', 200).nullable()
      table.string('email', 180).nullable()
      table.date('birth_date').nullable()

      table.text('meta_payload').nullable()

      table.timestamp('created_at', { useTz: true }).notNullable().index()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  public async down() {
    this.schema.dropTable(this.tableName)
  }
}
