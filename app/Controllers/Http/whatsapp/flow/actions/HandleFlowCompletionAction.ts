import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Logger from '@ioc:Adonis/Core/Logger'
import DeltaWS from 'App/Services/delta/DeltaWS'
import InteractionTracker from 'App/Services/whatsapp/flow/InteractionTracker'

export default class HandleFlowCompletionAction {
  public static async execute({ request, response }: HttpContextContract) {
    try {
      const payload = request.all()
      Logger.info('Flow completion recibido: %O', payload)
      const entry = payload.entry?.[0]
      const changes = entry?.changes?.[0]
      const messageData = changes?.value?.messages?.[0]
      const contactData = changes?.value?.contacts?.[0]
      if (!messageData) {
        return response.status(200).json({ success: true })
      }
      const phoneNumber = contactData?.wa_id || messageData.from
      const interactiveData = messageData.interactive
      const responseJson = interactiveData?.nfm_reply?.response_json || {}
      const flowToken = String(responseJson.flow_token || '').trim() || null
      Logger.info('Datos de flow completado desde %s: %O', phoneNumber, responseJson)
      const servicioId = responseJson.servicio_id
      const origenParadaId = responseJson.origen_parada_id
      const destinoParadaId = responseJson.destino_parada_id
      const nroConexion = responseJson.nro_conexion
        ? String(responseJson.nro_conexion)
        : String(await DeltaWS.generadorNroConexion())
      const asientosRaw =
        responseJson.asientos_elegidos ??
        responseJson.asientos_seleccionados ??
        responseJson.butacas_seleccionadas ??
        []
      let asientosElegidos: string[] = []
      if (Array.isArray(asientosRaw)) {
        asientosElegidos = asientosRaw.map((x) => String(x).trim()).filter(Boolean)
      } else if (typeof asientosRaw === 'string') {
        const raw = asientosRaw.trim()
        if (raw.startsWith('[')) {
          try {
            const parsed = JSON.parse(raw)
            if (Array.isArray(parsed)) {
              asientosElegidos = parsed.map((x) => String(x).trim()).filter(Boolean)
            }
          } catch {
            asientosElegidos = raw
              .replace(/[\[\]"]+/g, '')
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean)
          }
        } else {
          asientosElegidos = raw
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
        }
      }
      if (!servicioId || !origenParadaId || !destinoParadaId || !nroConexion || asientosElegidos.length === 0) {
        Logger.warn(
          'Flow completion incompleto. servicio_id=%s origen=%s destino=%s nro_conexion=%s asientos=%O',
          servicioId,
          origenParadaId,
          destinoParadaId,
          nroConexion,
          asientosElegidos
        )

        await InteractionTracker.trackEvent({
          source: 'whatsapp_flow',
          flow_token: flowToken,
          phone_number: phoneNumber,
          event_type: 'flow_completion',
          action: 'complete',
          screen: 'CONFIRMACION',
          status: 'invalid_payload',
          request_payload: responseJson,
          response_payload: { blocked: false },
          error_message: 'Payload incompleto para bloquear butacas',
        })

        return response.status(200).json({
          success: false,
          blocked: false,
          reason: 'Payload incompleto para bloquear butacas',
        })
      }
      const bloqueado = await DeltaWS.bloquearButacas(
        servicioId,
        origenParadaId,
        destinoParadaId,
        String(nroConexion),
        asientosElegidos
      )
      Logger.info(
        'Resultado bloquear butacas. phone=%s servicio=%s asientos=%O bloqueado=%s',
        phoneNumber,
        servicioId,
        asientosElegidos,
        bloqueado
      )

      await InteractionTracker.trackEvent({
        source: 'whatsapp_flow',
        flow_token: flowToken,
        phone_number: phoneNumber,
        event_type: 'flow_completion',
        action: 'complete',
        screen: 'CONFIRMACION',
        status: bloqueado ? 'ok' : 'not_blocked',
        request_payload: responseJson,
        response_payload: {
          blocked: bloqueado,
          servicio_id: servicioId,
          origen_parada_id: origenParadaId,
          destino_parada_id: destinoParadaId,
          nro_conexion: nroConexion,
          asientos_elegidos: asientosElegidos,
        },
      })

      return response.status(200).json({
        success: true,
        blocked: bloqueado,
      })
    } catch (error) {
      Logger.error('Error en handleFlowCompletion: %O', error)

      await InteractionTracker.trackEvent({
        source: 'whatsapp_flow',
        event_type: 'flow_completion',
        action: 'complete',
        screen: 'CONFIRMACION',
        status: 'error',
        error_message: error instanceof Error ? error.message : 'Error procesando flow completado',
      })

      return response.status(500).json({ error: 'Error procesando flow completado' })
    }
  }
}
