import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class RenameWhatsappUsersToPassengers extends BaseSchema {
  public async up() {
    this.schema.alterTable('whatsapp_tracking_passengers', (table) => {
      table.dropForeign(['user_id'])
    })

    this.schema.renameTable('whatsapp_users', 'whatsapp_passengers')

    this.schema.alterTable('whatsapp_tracking_passengers', (table) => {
      table.renameColumn('user_id', 'passenger_id')
    })

    this.schema.alterTable('whatsapp_tracking_passengers', (table) => {
      table
        .foreign('passenger_id')
        .references('id')
        .inTable('whatsapp_passengers')
        .onDelete('SET NULL')

      table.index(['passenger_id'])
    })
  }

  public async down() {
    this.schema.alterTable('whatsapp_tracking_passengers', (table) => {
      table.dropForeign(['passenger_id'])
      table.dropIndex(['passenger_id'])
    })

    this.schema.alterTable('whatsapp_tracking_passengers', (table) => {
      table.renameColumn('passenger_id', 'user_id')
    })

    this.schema.renameTable('whatsapp_passengers', 'whatsapp_users')

    this.schema.alterTable('whatsapp_tracking_passengers', (table) => {
      table
        .foreign('user_id')
        .references('id')
        .inTable('whatsapp_users')
        .onDelete('SET NULL')
    })
  }
}
