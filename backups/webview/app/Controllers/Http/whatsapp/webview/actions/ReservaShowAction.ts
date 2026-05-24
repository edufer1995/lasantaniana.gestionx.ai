import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import ReservaService from 'App/Services/whatsapp/webview/ReservaService'

const ShowAction = async ({ params, response }: HttpContextContract) => {
  const data = await ReservaService.getById(params.reserva_id)
  if (!data) return response.notFound({ message: 'Reserva no encontrada' })
  return response.ok({ data })
}

export default ShowAction
