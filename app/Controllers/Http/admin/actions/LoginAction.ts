import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Env from '@ioc:Adonis/Core/Env'

const SESSION_KEY = 'admin.auth.user'

type AdminUser = {
  email: string
  role: string
}

const LoginAction = async ({ request, session, response }: HttpContextContract) => {
  const email = String(request.input('email') || '').trim().toLowerCase()
  const password = String(request.input('password') || '')

  const expectedEmail = String(Env.get('ADMIN_LOGIN_EMAIL', 'admin@gestionx.ai')).trim().toLowerCase()
  const expectedPassword = String(Env.get('ADMIN_LOGIN_PASSWORD', 'admin123'))

  if (!email || !password) {
    return response.status(422).json({
      success: false,
      message: 'Debes completar email y contraseña.',
    })
  }

  if (email !== expectedEmail || password !== expectedPassword) {
    return response.status(401).json({
      success: false,
      message: 'Credenciales invalidas.',
    })
  }

  const user: AdminUser = {
    email: expectedEmail,
    role: 'admin',
  }

  session.put(SESSION_KEY, user)

  return response.json({
    success: true,
    message: 'Login correcto.',
    user,
  })
}

export default LoginAction
