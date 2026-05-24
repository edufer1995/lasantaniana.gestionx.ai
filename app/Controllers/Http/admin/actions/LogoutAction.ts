import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'

const SESSION_KEY = 'admin.auth.user'

const LogoutAction = async ({ session, response }: HttpContextContract) => {
  session.forget(SESSION_KEY)

  return response.json({
    success: true,
    message: 'Sesion cerrada.',
  })
}

export default LogoutAction
