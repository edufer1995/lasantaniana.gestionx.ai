import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import AsientosService from 'App/Services/whatsapp/webview/AsientosService'

const IndexAction = async ({ request, response }: HttpContextContract) => {
  const servicio_id = Number(request.qs().servicio_id)
  const tipo_asiento = String(request.qs().tipo_asiento || '')
  const data = await AsientosService.getMap(servicio_id, tipo_asiento)
  return response.ok({ data })
}

export default IndexAction
