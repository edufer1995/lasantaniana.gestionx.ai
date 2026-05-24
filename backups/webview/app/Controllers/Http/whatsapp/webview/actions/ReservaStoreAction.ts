import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import ReservaService from 'App/Services/whatsapp/webview/ReservaService'

const StoreAction = async ({ request, response }: HttpContextContract) => {
  const body = request.body()
  const data = await ReservaService.crear(body)
  return response.created({ data })
}

export default StoreAction
