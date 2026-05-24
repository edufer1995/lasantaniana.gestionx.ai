import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Database from '@ioc:Adonis/Lucid/Database'

export default class GetSeatLockTrackAction {
  public static async execute({ params, response }: HttpContextContract) {
    const id = Number(params.id)
    if (!id) {
      return response.status(400).json({
        success: false,
        error: 'id invalido',
      })
    }

    const row = await Database.from('whatsapp_seat_lock_tracks').where('id', id).first()

    if (!row) {
      return response.status(404).json({
        success: false,
        error: 'tracking no encontrado',
      })
    }

    return response.status(200).json({
      success: true,
      data: row,
    })
  }
}
