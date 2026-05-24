import Route from '@ioc:Adonis/Core/Route'
import Env from '@ioc:Adonis/Core/Env'

export default () => {
  Route.get('/whatsapp/webview', async ({ view }) => {
    return view.render('whatsapp/webview/layout', {
      callbackUrl: Env.get('WEBVIEW_CALLBACK_URL', ''),
    })
  })
}