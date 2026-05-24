import Logger from '@ioc:Adonis/Core/Logger'
import ParadasDB from 'App/Services/ParadasDB'
import { decryptRequest, encryptResponse } from './cryptoPayload'
import { handleDataExchange } from './dataExchange'
import { getParadasMapping } from './regionMapping'
import { DecryptedPayload, FlowRequest, FlowResponse } from './types'

const PASSENGER_SCREEN = 'PASAJERO_UNO'
const PASSENGER_SUFFIXES = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve']

function isFlow2Init(data: Record<string, any>, screen: string, flowToken: string): boolean {
  const currentScreen = String(screen || '').toUpperCase()
  const token = String(flowToken || '').toLowerCase()
  const flowHint = String(data.flow_name || data.flow_type || data.flow || data.context || '').toLowerCase()

  if (typeof data.total_asientos !== 'undefined') {
    return true
  }

  if (typeof data.asientos_elegidos !== 'undefined') {
    return true
  }

  if (currentScreen.startsWith('PASAJERO_') || currentScreen === 'CONFIRMACION') {
    return true
  }

  return token.includes('flow2') || token.includes('pasajero') || flowHint.includes('flow2') || flowHint.includes('pasajero')
}

function normalizeAsientos(input: unknown): string[] {
  if (Array.isArray(input)) {
    return input.map((v) => String(v).trim()).filter(Boolean)
  }

  if (typeof input !== 'string') {
    return []
  }

  const raw = input.trim()
  if (!raw) {
    return []
  }

  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim()).filter(Boolean)
      }
    } catch {
      // fallback to CSV logic
    }
  }

  return raw
    .replace(/[\[\]"]+/g, '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)
}

export default class WhatsappFlowCore {
  public static decryptRequest(body: any): DecryptedPayload {
    return decryptRequest(body)
  }

  public static encryptResponse(data: FlowResponse, aesKey: any, iv: any): string {
    return encryptResponse(data, aesKey, iv)
  }

  public static async handleFlowRequest(
    decryptedBody: FlowRequest,
    flowSessions: Map<string, any>
  ): Promise<FlowResponse> {
    const { action, screen, data, flow_token } = decryptedBody

    try {
      if (action === 'ping') {
        return { data: { status: 'active' } }
      }

      if (action === 'INIT') {
        const flowData = data || {}
        Logger.info('INIT Flow payload: %O', flowData)

        if (isFlow2Init(flowData, screen, flow_token)) {
          Logger.info('INIT detectado como Flow 2. screen=%s flow_token=%s', screen, flow_token)
          const tiposDocumento = await ParadasDB.getTiposDocumento()
          const paises = await ParadasDB.getPaises()
          const asientos = normalizeAsientos(flowData.asientos_elegidos)
          const totalAsientosFromPayload = Number(flowData.total_asientos)
          const totalAsientosRaw = Number.isFinite(totalAsientosFromPayload)
            ? totalAsientosFromPayload
            : asientos.length || 1
          const totalAsientos = Math.max(1, Math.min(9, totalAsientosRaw))

          const initData: Record<string, any> = {
            total_asientos: totalAsientos,
            tipos_documento: tiposDocumento.map((t) => ({ id: t.codigo, title: t.descripcion })),
            paises: paises.map((p) => ({ id: p.codigo, title: p.nombre })),
          }

          for (let i = 0; i < PASSENGER_SUFFIXES.length; i++) {
            const idx = i + 1
            const suffix = PASSENGER_SUFFIXES[i]
            const asiento = asientos[i] || ''
            initData[`asiento_${idx}`] = asiento
            initData[`asiento_${suffix}`] = asiento
          }

          const firstSeat = String(initData.asiento_1 || initData.asiento_uno || '')
          initData.pasajero_actual_numero = 1
          initData.asiento_actual = firstSeat
          initData.mensaje_pasajero_actual = firstSeat
            ? `Ingresa los datos del pasajero para el asiento ${firstSeat}.`
            : 'Ingresa los datos del pasajero 1.'

          flowSessions.set(flow_token, {
            initiatedAt: new Date(),
            screen: PASSENGER_SCREEN,
            flowType: 'flow2',
            ...initData,
            asientos_elegidos: asientos,
          })

          Logger.info(
            'Flow INIT response: flow=flow2 next_screen=%s data_keys=%O total_asientos=%s asientos=%O',
            PASSENGER_SCREEN,
            Object.keys(initData),
            initData.total_asientos,
            asientos
          )

          return {
            screen: PASSENGER_SCREEN,
            data: initData,
          }
        }

        Logger.info('INIT detectado como Flow 1. screen=%s flow_token=%s', screen, flow_token)

        flowSessions.set(flow_token, {
          initiatedAt: new Date(),
          screen: 'ORIGEN_PAIS',
          flowType: 'flow1',
        })

        Logger.info('Flow INIT response: flow=flow1 next_screen=%s data_keys=%O', 'ORIGEN_PAIS', [])

        return {
          screen: 'ORIGEN_PAIS',
          data: {},
        }
      }

      if (action === 'data_exchange') {
        const session = flowSessions.get(flow_token) || {}
        const mergedData = {
          ...session,
          ...(data || {}),
        }

        Logger.info('Flow data_exchange params: screen=%s flow_token=%s data=%O', screen, flow_token, mergedData)

        const response = await handleDataExchange(screen, mergedData, flow_token)

        Logger.info(
          'Flow data_exchange response: from_screen=%s next_screen=%s response_keys=%O total_asientos=%s',
          screen,
          response.screen,
          Object.keys(response.data || {}),
          response.data?.total_asientos
        )

        flowSessions.set(flow_token, {
          ...session,
          ...(data || {}),
          lastScreen: screen,
          screen: response.screen,
        })

        return response
      }

      return { error: 'Acción no reconocida' }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error procesando solicitud'
      Logger.error('Error en handleFlowRequest: %O', error)
      return {
        screen,
        error: errorMessage,
      }
    }
  }

  public static async getParadasMapping(): Promise<any> {
    return getParadasMapping()
  }
}
