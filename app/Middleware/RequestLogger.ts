import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Logger from '@ioc:Adonis/Core/Logger'

export default class RequestLogger {
  public async handle(ctx: HttpContextContract, next: () => Promise<void>) {
    const { request, response } = ctx
    const startedAt = Date.now()

    Logger.info(`[Request] ${request.method()} ${request.url()} ip: ${request.ip()}`)

    try {
      await next()
      const ms = Date.now() - startedAt
      Logger.info(`[Response] ${request.method()} ${request.url()} status: ${response.getStatus()} ms: ${ms}`)
    } catch (err: any) {
      const ms = Date.now() - startedAt
      Logger.error({ err }, `[Request] ${request.method()} ${request.url()} status: ${response.getStatus()} ms: ${ms}`)
      throw err
    }
  }
}