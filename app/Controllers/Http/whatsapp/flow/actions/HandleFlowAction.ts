import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Logger from '@ioc:Adonis/Core/Logger'
import WhatsappFlowService from 'App/Services/whatsapp/flow'
import InteractionTracker from 'App/Services/whatsapp/flow/InteractionTracker'

export default class HandleFlowAction {
  public static async execute({ request, response }: HttpContextContract, flowSessions: Map<string, any>) {
    let body: Record<string, any> = {}
    let flowToken: string | null = null

    try {
      body = request.all()
      const { decryptedBody, aesKey, iv } = WhatsappFlowService.decryptRequest(body)
      flowToken = String(decryptedBody.flow_token || '').trim() || null
      Logger.info(
        'Flow inbound params: action=%s screen=%s flow_token=%s payload=%O',
        decryptedBody.action,
        decryptedBody.screen,
        decryptedBody.flow_token,
        decryptedBody.data || {}
      )
      const flowResponse = await WhatsappFlowService.handleFlowRequest(decryptedBody, flowSessions)
      const encryptedResponse = WhatsappFlowService.encryptResponse(flowResponse, aesKey, iv)

      await InteractionTracker.trackEvent({
        source: 'whatsapp_flow',
        flow_token: flowToken,
        phone_number: InteractionTracker.pickPhone(decryptedBody.data || {}),
        event_type: 'flow_interaction',
        action: decryptedBody.action,
        screen: decryptedBody.screen,
        next_screen: flowResponse.screen,
        status: flowResponse.error ? 'error' : 'ok',
        request_payload: decryptedBody.data || {},
        response_payload: flowResponse,
      })

      const responseFormat = (process.env.WHATSAPP_FLOW_RESPONSE_FORMAT || 'text').toLowerCase()
      if (responseFormat === 'json') {
        return response.json({ encrypted_flow_data: encryptedResponse })
      }
      return response.type('text/plain').send(encryptedResponse)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error procesando solicitud de Flow'
      Logger.error('Error en handleFlow: %O', error)

      await InteractionTracker.trackEvent({
        source: 'whatsapp_flow',
        flow_token: flowToken,
        event_type: 'flow_interaction',
        status: 'error',
        request_payload: body,
        error_message: errorMessage,
      })

      return response.status(400).json({ error: errorMessage })
    }
  }
}
