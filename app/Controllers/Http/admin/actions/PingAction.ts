import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'

const PingAction = async ({ response }: HttpContextContract) => {
  return response.json({ success: true, area: 'admin', status: 'ok' })
}

export default PingAction
