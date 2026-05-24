import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Logger from '@ioc:Adonis/Core/Logger'

export default class VerifyWebhookAction {
  public static async execute({ request, response }: HttpContextContract) {
    try {
      const mode = request.input('hub.mode')
      const token = request.input('hub.verify_token')
      const challenge = request.input('hub.challenge')
      const WEBHOOK_VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'your_verify_token'
      if (mode === 'subscribe' && token === WEBHOOK_VERIFY_TOKEN) {
        Logger.info('WhatsApp webhook verificado correctamente')
        return response.status(200).send(challenge)
      }
      return response.status(403).json({ error: 'Token inválido' })
    } catch (error) {
      Logger.error('Error al verificar webhook: %O', error)
      return response.status(500).json({ error: 'Error al verificar webhook' })
    }
  }
}
