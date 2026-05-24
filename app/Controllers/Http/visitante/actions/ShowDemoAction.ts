import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'

const ShowDemoAction = async ({ view }: HttpContextContract) => {
  return view.render('visitante/demo')
}

export default ShowDemoAction
