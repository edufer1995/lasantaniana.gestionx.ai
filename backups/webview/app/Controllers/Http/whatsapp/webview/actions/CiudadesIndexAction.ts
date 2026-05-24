import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import CiudadesService from 'App/Services/whatsapp/webview/CiudadesService'

const IndexAction = async ({ request, response }: HttpContextContract) => {
  const q = request.qs().q ? String(request.qs().q).trim() : ''
  const data = await CiudadesService.search(q)
  return response.ok({ data })
}

export default IndexAction
