import BaseSchema from '@ioc:Adonis/Lucid/Schema'

export default class AddReservaPagoEstadoToWhatsappSeatLockTracks extends BaseSchema {
  protected tableName = 'whatsapp_seat_lock_tracks'

  public async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('reserva_estado', 20).notNullable().defaultTo('reservado')
      table.string('pago_estado', 20).notNullable().defaultTo('pendiente')

      table.index(['reserva_estado'])
      table.index(['pago_estado'])
      table.index(['document_number'])
      table.index(['flow_token'])
      table.index(['phone_number'])
    })

    this.defer(async (db) => {
      await db.rawQuery(`
        UPDATE whatsapp_seat_lock_tracks
        SET reserva_estado = 'reservado', pago_estado = 'pendiente'
      `)

      await db.rawQuery(`
        UPDATE whatsapp_seat_lock_tracks
        SET reserva_estado = 'cancelado', pago_estado = 'fallido'
        WHERE blocked = false
           OR LOWER(COALESCE(status, '')) IN (
             'cancelled',
             'canceled',
             'cancelado',
             'not_blocked',
             'invalid_payload',
             'error',
             'payment_failed',
             'pago_fallido'
           )
      `)

      await db.rawQuery(`
        UPDATE whatsapp_seat_lock_tracks
        SET reserva_estado = 'reservado', pago_estado = 'pagado'
        WHERE LOWER(COALESCE(status, '')) IN ('paid', 'pagado')
      `)

      await db.rawQuery(`
        UPDATE whatsapp_seat_lock_tracks
        SET reserva_estado = 'completado', pago_estado = 'pagado'
        WHERE LOWER(COALESCE(status, '')) IN ('completed', 'completado', 'finalized', 'finalizado')
      `)
    })
  }

  public async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex(['reserva_estado'])
      table.dropIndex(['pago_estado'])
      table.dropIndex(['document_number'])
      table.dropIndex(['flow_token'])
      table.dropIndex(['phone_number'])

      table.dropColumn('reserva_estado')
      table.dropColumn('pago_estado')
    })
  }
}
