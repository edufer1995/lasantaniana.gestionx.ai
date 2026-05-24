/*
|--------------------------------------------------------------------------
| Http Exception Handler
|--------------------------------------------------------------------------
|
| AdonisJs will forward all exceptions occurred during an HTTP request to
| the following class. You can learn more about exception handling by
| reading docs.
|
| The exception handler extends a base `HttpExceptionHandler` which is not
| mandatory, however it can do lot of heavy lifting to handle the errors
| properly.
|
*/

import Logger from '@ioc:Adonis/Core/Logger'
import HttpExceptionHandler from '@ioc:Adonis/Core/HttpExceptionHandler'

const shouldSkip404Log = (method: string, url: string) => {
  if (method !== 'GET' && method !== 'HEAD') return false

  const cleanUrl = String(url || '').split('?')[0].toLowerCase()
  if (cleanUrl === '/favicon.ico' || cleanUrl === '/robots.txt') return true
  if (cleanUrl.startsWith('/.well-known/')) return true

  return false
}

export default class ExceptionHandler extends HttpExceptionHandler {
  protected statusPages = {
    '403': 'errors/unauthorized',
    '404': 'errors/not-found',
    '500..599': 'errors/server-error',
  }

  constructor() {
    super(Logger)
  }

  async handle(error, { request, response, view }) {
    const status = response.getStatus()
    const method = request.method()
    const url = request.url()

    if (!(status === 404 && shouldSkip404Log(method, url))) {
      Logger.error({ err: error }, `[ExceptionHandler] ${method} ${url} status: ${status}`)
    }

    if (status == 400) {
      return view.render('errors/400')
    } else if (status == 401) {
      return view.render('errors/401')
    } else if (status == 403) {
      return view.render('errors/403')
    } else if (status == 404) {
      return view.render('errors/404')
    } else if (status == 503) {
      return view.render('errors/503')
    } else if (status == 504) {
      return view.render('errors/504')
    } else {
      return view.render('errors/500')
    }
  }
}
