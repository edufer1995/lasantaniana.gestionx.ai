import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import PagosService from 'App/Services/whatsapp/webview/PagosService'

const WebhookBancardAction = async ({ request, response }: HttpContextContract) => {
  const body = request.body()
  await PagosService.procesarWebhook(body)
  return response.ok({ status: 'ok' })
}

export default WebhookBancardAction
