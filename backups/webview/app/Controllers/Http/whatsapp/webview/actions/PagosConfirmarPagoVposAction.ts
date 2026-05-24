import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import PagosService from 'App/Services/whatsapp/webview/PagosService'

const ConfirmarPagoVposAction = async ({ request, response }: HttpContextContract) => {
  try {
    const body = request.body()
    const data = await PagosService.confirmarPagoVpos(body)
    return response.ok({ data })
  } catch (error: any) {
    return response.badRequest({ message: error?.message || 'No se pudo procesar el pago' })
  }
}

export default ConfirmarPagoVposAction
