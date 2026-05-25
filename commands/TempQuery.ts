import { BaseCommand } from '@adonisjs/core/build/standalone'

export default class TempQuery extends BaseCommand {
  public static commandName = 'temp:query'
  public static description = 'Run a temporary database query'

  public async run() {
    const { default: Database } = await import('@ioc:Adonis/Lucid/Database')
    const doc = '9000001'
    const rows = await Database.from('whatsapp_seat_lock_tracks')
      .where('document_number', doc)
      .orderBy('fecha_viaje', 'asc')
      .select('id', 'fecha_viaje', 'created_at')

    this.logger.info(JSON.stringify(rows, null, 2))
  }
}
