import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'

const SESSION_KEY = 'admin.auth.user'

type AdminUser = {
  email: string
  role: string
}

const MeAction = async ({ session, response }: HttpContextContract) => {
  const user = session.get(SESSION_KEY) as AdminUser | undefined
  return response.json({
    authenticated: Boolean(user),
    user: user || null,
  })
}

export default MeAction
