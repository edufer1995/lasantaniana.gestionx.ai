import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Env from '@ioc:Adonis/Core/Env'

const ShowMenuAction = async ({ view }: HttpContextContract) => {
  return view.render('admin/menu/index', {
    appName: Env.get('APP_NAME', 'GestionX'),
  })
}

export default ShowMenuAction
