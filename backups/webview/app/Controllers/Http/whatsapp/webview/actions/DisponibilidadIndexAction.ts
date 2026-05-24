import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import DisponibilidadService from 'App/Services/whatsapp/webview/DisponibilidadService'

const IndexAction = async ({ request, response }: HttpContextContract) => {
  const { origen_id, destino_id, fecha_salida, pasajeros } = request.qs()
  const data = await DisponibilidadService.buscar({
    origen_id: Number(origen_id),
    destino_id: Number(destino_id),
    fecha_salida: String(fecha_salida || ''),
    pasajeros: Number(pasajeros || 1),
  })
  return response.ok({ data })
}

export default IndexAction
