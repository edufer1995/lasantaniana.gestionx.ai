import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Env from '@ioc:Adonis/Core/Env'

const ShowLoginAction = async ({ view }: HttpContextContract) => {
  return view.render('admin/auth/login', {
    appName: Env.get('APP_NAME', 'GestionX'),
  })
}

export default ShowLoginAction
