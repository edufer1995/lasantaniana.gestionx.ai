import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import PagosService from 'App/Services/whatsapp/webview/PagosService'

const IniciarPagoAction = async ({ request, response }: HttpContextContract) => {
  const { reserva_id } = request.body()
  const data = await PagosService.iniciar(reserva_id)
  return response.ok({ data })
}

export default IniciarPagoAction
