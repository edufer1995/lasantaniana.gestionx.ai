import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext'
import Logger from '@ioc:Adonis/Core/Logger'
import HandleFlowAction from './actions/HandleFlowAction'
import VerifyWebhookAction from './actions/VerifyWebhookAction'
import HandleFlowCompletionAction from './actions/HandleFlowCompletionAction'
import HandleSeatLockAction from './actions/HandleSeatLockAction'
import ListSeatLockTracksAction from './actions/ListSeatLockTracksAction'
import GetSeatLockTrackAction from './actions/GetSeatLockTrackAction'
import GetSeatLockTracksByDocumentAction from './actions/GetSeatLockTracksByDocumentAction'
import GetPassengerTravelSummaryAction from './actions/GetPassengerTravelSummaryAction'
import CancelPassengerTripAction from './actions/CancelPassengerTripAction'
import ListInteractionTracksAction from './actions/ListInteractionTracksAction'
import GetInteractionTrackAction from './actions/GetInteractionTrackAction'
import InteractionTracker from 'App/Services/whatsapp/flow/InteractionTracker'
import PassengerProfileTracker from 'App/Services/whatsapp/flow/PassengerProfileTracker'
import TrackingPassengersTracker from 'App/Services/whatsapp/flow/TrackingPassengersTracker'

/**
 * Almacenamiento en memoria de sesiones de flow
 * En producción, usar Redis o base de datos
 */
const flowSessions = new Map<string, any>()

// Limpiar sesiones expiradas cada 6 horas
setInterval(() => {
  const oneHourAgo = new Date(Date.now() - 3600000)
  for (const [token, session] of flowSessions.entries()) {
    if (session.initiatedAt < oneHourAgo) {
      flowSessions.delete(token)
      Logger.info('Sesión Flow expirada: %s', token)
    }
  }
}, 6 * 3600000)

export default class FlowController {
	/**
	* POST /whatsapp/flow
	 * Endpoint dinámico de WhatsApp Flow
	 * Maneja encriptación/desencriptación y lógica de screens
	 */
	public async handleFlow(ctx: HttpContextContract) {
		return HandleFlowAction.execute(ctx, flowSessions)
	}

	/**
	 * POST /whatsapp/flow/passengers
	 * Maneja el registro de datos de pasajeros
	 */
	public async handlePassengers({ request, response }: HttpContextContract) {
		const passengers = request.all()
		const flowToken = String(passengers.flow_token || '').trim() || null
		const phone = InteractionTracker.pickPhone(passengers)
		await PassengerProfileTracker.upsertFromPayload(passengers, {
			source: 'whatsapp_flow',
			fallbackPhoneNumber: phone,
		})
		await TrackingPassengersTracker.registerFromPayload(passengers)
		Logger.info('Datos de pasajeros recibidos: %O', passengers)
		await InteractionTracker.trackEvent({
			source: 'whatsapp_flow',
			flow_token: flowToken,
			phone_number: phone,
			event_type: 'passenger_data',
			action: 'submit_passengers',
			screen: 'PASAJEROS',
			status: 'ok',
			request_payload: passengers,
		})
		return response.ok({ success: true, message: 'Datos de pasajeros registrados correctamente.' })
	}

	/**
	 * Verifica el webhook de WhatsApp (GET request)
	 * WhatsApp enviará un token para validar la URL del webhook
	 */
	public async verifyWebhook(ctx: HttpContextContract) {
		return VerifyWebhookAction.execute(ctx)
	}

	/**
	 * Procesa mensajes completos de Flow desde Jelou/WhatsApp
	 * Se ejecuta cuando el pasajero termina el Flow
	 */
	public async handleFlowCompletion(ctx: HttpContextContract) {
		return HandleFlowCompletionAction.execute(ctx)
	}

	/**
	 * API externa para generar conexión y bloquear asientos
	 */
	public async lockSeats(ctx: HttpContextContract) {
		return HandleSeatLockAction.execute(ctx)
	}

	/**
	 * Lista tracking de lock-seats con filtros
	 */
	public async listSeatLockTracks(ctx: HttpContextContract) {
		return ListSeatLockTracksAction.execute(ctx)
	}

	/**
	 * Detalle de tracking por id
	 */
	public async getSeatLockTrack(ctx: HttpContextContract) {
		return GetSeatLockTrackAction.execute(ctx)
	}

	/**
	 * Consulta tracking por pasajero_documento (document_number)
	 */
	public async getSeatLockTracksByDocument(ctx: HttpContextContract) {
		return GetSeatLockTracksByDocumentAction.execute(ctx)
	}

	/**
	 * Consulta datos del pasajero y su ultimo/proximo viaje por documento
	 */
	public async getPassengerTravelSummary(ctx: HttpContextContract) {
		return GetPassengerTravelSummaryAction.execute(ctx)
	}

	/**
	 * Cancela un viaje de pasajero desde API Jelou
	 */
	public async cancelPassengerTrip(ctx: HttpContextContract) {
		return CancelPassengerTripAction.execute(ctx)
	}

	/**
	 * Lista interacciones completas de flow
	 */
	public async listInteractionTracks(ctx: HttpContextContract) {
		return ListInteractionTracksAction.execute(ctx)
	}

	/**
	 * Detalle de interaccion por id
	 */
	public async getInteractionTrack(ctx: HttpContextContract) {
		return GetInteractionTrackAction.execute(ctx)
	}


}