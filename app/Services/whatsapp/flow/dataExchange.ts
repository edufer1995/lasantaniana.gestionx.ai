import Logger from '@ioc:Adonis/Core/Logger'
import Database from '@ioc:Adonis/Lucid/Database'
import DeltaWS from 'App/Services/delta/DeltaWS'
import ParadasDB from 'App/Services/ParadasDB'
import { FlowResponse } from './types'
import { formatServicioTitle, getUbicacionButacaConEmojis } from './formatters'
import { getPaises, getParadasByRegion, getRegionesByPais } from './regionMapping'

const PASSENGER_SCREENS = [
  'PASAJERO_UNO',
  'PASAJERO_DOS',
  'PASAJERO_TRES',
  'PASAJERO_CUATRO',
  'PASAJERO_CINCO',
  'PASAJERO_SEIS',
  'PASAJERO_SIETE',
  'PASAJERO_OCHO',
  'PASAJERO_NUEVE',
]

const PASSENGER_NAMES = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve']

function getBySuffix(data: Record<string, any>, base: string, suffix: string, index: number) {
  const numeric = String(index + 1)
  return data[`${base}_${suffix}`] ?? data[`${base}_${numeric}`]
}

function extraerPasajero(data: Record<string, any>, suffix: string, index: number) {
  return {
    tipo_documento: getBySuffix(data, 'tipo_documento', suffix, index),
    nro_documento: getBySuffix(data, 'nro_documento', suffix, index),
    apellido: getBySuffix(data, 'apellido', suffix, index),
    nombre: getBySuffix(data, 'nombre', suffix, index),
    ocupacion: getBySuffix(data, 'ocupacion', suffix, index),
    fecha_nacimiento: getBySuffix(data, 'fecha_nacimiento', suffix, index),
    sexo: getBySuffix(data, 'sexo', suffix, index),
    nacionalidad: getBySuffix(data, 'nacionalidad', suffix, index),
    pais_residencia: getBySuffix(data, 'pais_residencia', suffix, index),
    telefono: getBySuffix(data, 'telefono', suffix, index),
    asiento: getBySuffix(data, 'asiento', suffix, index),
  }
}

function armarResumen(pasajeros: any[]): string {
  return pasajeros
    .map((p, i) => `Pasajero ${i + 1}: ${String(p.apellido || '')} ${String(p.nombre || '')} - Asiento ${String(p.asiento || '')}`)
    .join('\n')
}

function buildPassengerPrompt(passengerNumber: number, asiento: string): string {
  if (asiento) {
    return `Ingresa los datos del pasajero para el asiento ${asiento}.`
  }

  return `Ingresa los datos del pasajero ${passengerNumber}.`
}

async function handlePassengerFlowDataExchange(
  screen: string,
  data: Record<string, any>,
  flowToken?: string
): Promise<FlowResponse | null> {
  const currentIndex = PASSENGER_SCREENS.indexOf(screen)
  if (currentIndex < 0) {
    return null
  }

  const parseAsientosList = (raw: unknown): string[] => {
    if (Array.isArray(raw)) {
      return raw.map((x) => String(x).trim()).filter(Boolean)
    }

    if (typeof raw === 'string') {
      const value = raw.trim()
      if (!value) {
        return []
      }

      if (value.startsWith('[')) {
        try {
          const parsed = JSON.parse(value)
          if (Array.isArray(parsed)) {
            return parsed.map((x) => String(x).trim()).filter(Boolean)
          }
        } catch {
          // fallback a csv
        }
      }

      return value
        .replace(/[\[\]"]+/g, '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
    }

    return []
  }

  const parseAsientosCount = (raw: unknown): number => parseAsientosList(raw).length

  const totalAsientosFromPayload = Number(data.total_asientos)
  const asientosFromSeleccion = parseAsientosList(
    data.asientos_elegidos ?? data.asientos_seleccionados ?? data.butacas_seleccionadas
  )
  const totalAsientosFromSeleccion = asientosFromSeleccion.length
  const asientosFromCampos = PASSENGER_NAMES.map((suffix, idx) => {
    const raw = getBySuffix(data, 'asiento', suffix, idx)
    return raw === null || typeof raw === 'undefined' ? '' : String(raw).trim()
  }).filter(Boolean)
  const totalAsientosFromCampos = asientosFromCampos.length

  let totalAsientosFromDb = 0
  let asientosFromDb: string[] = []
  if (
    !Number.isFinite(totalAsientosFromPayload) &&
    totalAsientosFromSeleccion === 0 &&
    totalAsientosFromCampos === 0
  ) {
    try {
      const suffix = PASSENGER_NAMES[currentIndex]
      const phoneFromPassenger = String(getBySuffix(data, 'telefono', suffix, currentIndex) || '').trim()
      const documentFromPassenger = String(getBySuffix(data, 'nro_documento', suffix, currentIndex) || '').trim()

      const baseQuery = () =>
        Database.from('whatsapp_seat_lock_tracks')
          .where('blocked', true)
          .where('status', 'blocked')
          .orderBy('id', 'desc')

      let row: any = null
      let strategy = 'none'

      if (flowToken && flowToken.trim().length > 0) {
        row = await baseQuery().where('flow_token', flowToken).first()
        if (row) {
          strategy = 'flow_token'
        }
      }

      if (!row) {
        const query = baseQuery()
        let hasContext = false

        if (data.servicio_id) {
          query.where('servicio_id', String(data.servicio_id))
          hasContext = true
        }
        if (data.origen_parada_id) {
          query.where('origen_parada_id', String(data.origen_parada_id))
          hasContext = true
        }
        if (data.destino_parada_id) {
          query.where('destino_parada_id', String(data.destino_parada_id))
          hasContext = true
        }
        if (data.fecha_viaje) {
          query.where('fecha_viaje', String(data.fecha_viaje))
          hasContext = true
        }

        if (hasContext) {
          row = await query.first()
          if (row) {
            strategy = 'trip_context'
          }
        }
      }

      if (!row && phoneFromPassenger) {
        row = await baseQuery()
          .whereRaw('LOWER(phone_number) LIKE ?', [`%${phoneFromPassenger.toLowerCase()}%`])
          .first()
        if (row) {
          strategy = 'passenger_phone'
        }
      }

      if (!row && documentFromPassenger) {
        row = await baseQuery()
          .whereRaw('LOWER(document_number) LIKE ?', [`%${documentFromPassenger.toLowerCase()}%`])
          .first()
        if (row) {
          strategy = 'passenger_document'
        }
      }

      if (!row) {
        const recentCutoff = new Date(Date.now() - 30 * 60 * 1000)
        row = await baseQuery().where('created_at', '>=', recentCutoff).first()
        if (row) {
          strategy = 'recent_lock_fallback'
          Logger.warn(
            'Flow 2 usando fallback de lock reciente por falta de identificadores. screen=%s flow_token=%s track_id=%s',
            screen,
            flowToken || '-',
            row.id
          )
        }
      }

      if (row?.asientos_json) {
        asientosFromDb = parseAsientosList(row.asientos_json)
        totalAsientosFromDb = asientosFromDb.length
      }

      if (totalAsientosFromDb > 0) {
        Logger.info(
          'Flow 2 total_asientos recuperado desde tracking DB. strategy=%s screen=%s flow_token=%s total=%s track_id=%s',
          strategy,
          screen,
          flowToken || '-',
          totalAsientosFromDb,
          row?.id || '-'
        )
      }
    } catch (error) {
      Logger.warn('No se pudo recuperar total_asientos desde tracking DB: %O', error)
    }
  }

  const totalAsientosBase = totalAsientosFromSeleccion > 0
    ? totalAsientosFromSeleccion
    : totalAsientosFromCampos > 0
    ? totalAsientosFromCampos
    : Number.isFinite(totalAsientosFromPayload)
    ? totalAsientosFromPayload
    : totalAsientosFromDb > 0
    ? totalAsientosFromDb
    : 1
  const totalAsientos = Math.max(1, Math.min(9, totalAsientosBase))
  const asientosResolved =
    asientosFromSeleccion.length > 0
      ? asientosFromSeleccion
      : asientosFromCampos.length > 0
      ? asientosFromCampos
      : asientosFromDb

  if (
    !Number.isFinite(totalAsientosFromPayload) &&
    totalAsientosFromSeleccion === 0 &&
    totalAsientosFromCampos === 0 &&
    totalAsientosFromDb === 0 &&
    currentIndex === 0
  ) {
    Logger.warn(
      'Flow 2 sin total_asientos ni asientos seleccionados en payload. screen=%s data_keys=%O. Se usa fallback total_asientos=1',
      screen,
      Object.keys(data || {})
    )
  }
  const isLastNeededPassenger = currentIndex + 1 >= totalAsientos || currentIndex === PASSENGER_SCREENS.length - 1

  if (isLastNeededPassenger) {
    const pasajeros = PASSENGER_NAMES.slice(0, totalAsientos).map((suffix, idx) => extraerPasajero(data, suffix, idx))
    pasajeros.forEach((pasajero, idx) => {
      if (!pasajero.asiento) {
        pasajero.asiento = asientosResolved[idx] || ''
      }
    })

    return {
      screen: 'CONFIRMACION',
      data: {
        total_asientos: totalAsientos,
        resumen: armarResumen(pasajeros),
      },
    }
  }

  const tiposDocumento = await ParadasDB.getTiposDocumento()
  const paises = await ParadasDB.getPaises()

  const nextData: Record<string, any> = {
    ...data,
    total_asientos: totalAsientos,
    tipos_documento: tiposDocumento.map((t) => ({ id: t.codigo, title: t.descripcion })),
    paises: paises.map((p) => ({ id: p.codigo, title: p.nombre })),
  }

  if (asientosResolved.length > 0) {
    nextData.asientos_elegidos = asientosResolved
    PASSENGER_NAMES.slice(0, totalAsientos).forEach((suffix, idx) => {
      const asiento = asientosResolved[idx] || ''
      nextData[`asiento_${idx + 1}`] = nextData[`asiento_${idx + 1}`] || asiento
      nextData[`asiento_${suffix}`] = nextData[`asiento_${suffix}`] || asiento
    })
  }

  const nextPassengerIndex = currentIndex + 1
  const nextPassengerNumber = nextPassengerIndex + 1
  const nextPassengerSuffix = PASSENGER_NAMES[nextPassengerIndex]
  const nextSeat = String(
    nextData[`asiento_${nextPassengerNumber}`] || nextData[`asiento_${nextPassengerSuffix}`] || ''
  )

  nextData.pasajero_actual_numero = nextPassengerNumber
  nextData.asiento_actual = nextSeat
  nextData.mensaje_pasajero_actual = buildPassengerPrompt(nextPassengerNumber, nextSeat)

  return {
    screen: PASSENGER_SCREENS[currentIndex + 1],
    data: nextData,
  }
}

export async function handleDataExchange(
  screen: string,
  data: Record<string, any>,
  flowToken?: string
): Promise<FlowResponse> {
  try {
    const passengerFlowResponse = await handlePassengerFlowDataExchange(screen, data, flowToken)
    if (passengerFlowResponse) {
      return passengerFlowResponse
    }

    if (screen === 'ORIGEN_PAIS') {
      const regiones = await getRegionesByPais(data.origen_pais)
      if (!regiones || regiones.length === 0) {
        return {
          screen: 'ORIGEN_PAIS',
          data: {
            error_message: `No hay regiones disponibles para ${data.origen_pais || 'el país seleccionado'}`,
          },
        }
      }

      return {
        screen: 'ORIGEN_REGION',
        data: {
          origen_pais: data.origen_pais,
          regiones: regiones.map((r) => ({ id: String(r.id), title: r.nombre })),
        },
      }
    }

    if (screen === 'ORIGEN_REGION') {
      const paradas = await getParadasByRegion(data.origen_region)
      if (!paradas || paradas.length === 0) {
        const regiones = await getRegionesByPais(data.origen_pais)
        return {
          screen: 'ORIGEN_REGION',
          data: {
            origen_pais: data.origen_pais,
            regiones: regiones.map((r) => ({ id: String(r.id), title: r.nombre })),
            error_message: `No encontramos paradas para la región seleccionada (${data.origen_region}). Probá otra región.`,
          },
        }
      }

      return {
        screen: 'ORIGEN_PARADA',
        data: {
          origen_pais: data.origen_pais,
          origen_region: data.origen_region,
          paradas: paradas.map((p) => ({ id: String(p.id_delta), title: p.descripcion })),
        },
      }
    }

    if (screen === 'ORIGEN_PARADA') {
      const paises = await getPaises()
      return {
        screen: 'DESTINO_PAIS',
        data: {
          origen_pais: data.origen_pais,
          origen_region: data.origen_region,
          origen_parada_id: data.origen_parada_id,
          paises: paises.map((p) => ({ id: p.codigo, title: p.nombre })),
        },
      }
    }

    if (screen === 'DESTINO_PAIS') {
      const regiones = await getRegionesByPais(data.destino_pais)
      if (!regiones || regiones.length === 0) {
        const paises = await getPaises()
        return {
          screen: 'DESTINO_PAIS',
          data: {
            origen_pais: data.origen_pais,
            origen_region: data.origen_region,
            origen_parada_id: data.origen_parada_id,
            paises: paises.map((p) => ({ id: p.codigo, title: p.nombre })),
            error_message: `No hay regiones disponibles para ${data.destino_pais || 'el país seleccionado'}`,
          },
        }
      }

      return {
        screen: 'DESTINO_REGION',
        data: {
          origen_pais: data.origen_pais,
          origen_region: data.origen_region,
          origen_parada_id: data.origen_parada_id,
          destino_pais: data.destino_pais,
          regiones: regiones.map((r) => ({ id: String(r.id), title: r.nombre })),
        },
      }
    }

    if (screen === 'DESTINO_REGION') {
      const paradas = await getParadasByRegion(data.destino_region)
      if (!paradas || paradas.length === 0) {
        const regiones = await getRegionesByPais(data.destino_pais)
        return {
          screen: 'DESTINO_REGION',
          data: {
            origen_pais: data.origen_pais,
            origen_region: data.origen_region,
            origen_parada_id: data.origen_parada_id,
            destino_pais: data.destino_pais,
            regiones: regiones.map((r) => ({ id: String(r.id), title: r.nombre })),
            error_message: `No encontramos paradas para la región de destino (${data.destino_region}). Probá otra región.`,
          },
        }
      }

      return {
        screen: 'DESTINO_PARADA',
        data: {
          origen_pais: data.origen_pais,
          origen_region: data.origen_region,
          origen_parada_id: data.origen_parada_id,
          destino_pais: data.destino_pais,
          destino_region: data.destino_region,
          paradas: paradas.map((p) => ({ id: String(p.id_delta), title: p.descripcion })),
        },
      }
    }

    if (screen === 'DESTINO_PARADA') {
      const fechaHoy = new Date().toISOString().split('T')[0]
      return {
        screen: 'FECHA',
        data: {
          origen_pais: data.origen_pais,
          origen_region: data.origen_region,
          origen_parada_id: data.origen_parada_id,
          destino_pais: data.destino_pais,
          destino_region: data.destino_region,
          destino_parada_id: data.destino_parada_id,
          fecha_hoy: fechaHoy,
        },
      }
    }

    if (screen === 'FECHA') {
      const servicios = await DeltaWS.obtenerServicios({
        idParadasOrigen: data.origen_parada_id,
        idParadasDestino: data.destino_parada_id,
        fecha: data.fecha_viaje,
      })

      if (!servicios || servicios.length === 0) {
        const fechaHoy = new Date().toISOString().split('T')[0]
        return {
          screen: 'FECHA',
          data: {
            origen_pais: data.origen_pais,
            origen_region: data.origen_region,
            origen_parada_id: data.origen_parada_id,
            destino_pais: data.destino_pais,
            destino_region: data.destino_region,
            destino_parada_id: data.destino_parada_id,
            fecha_hoy: fechaHoy,
            error_message: 'No hay servicios disponibles para esa fecha. Elegí otra fecha.',
          },
        }
      }

      return {
        screen: 'SERVICIOS',
        data: {
          origen_pais: data.origen_pais,
          origen_region: data.origen_region,
          origen_parada_id: data.origen_parada_id,
          destino_pais: data.destino_pais,
          destino_region: data.destino_region,
          destino_parada_id: data.destino_parada_id,
          fecha_viaje: data.fecha_viaje,
          servicios: servicios.map((s: any) => ({ id: String(s.Id), title: formatServicioTitle(s) })),
        },
      }
    }

    if (screen === 'SERVICIOS') {
      const taquilla = await DeltaWS.obtenerTaquilla({
        idServicios: data.servicio_id,
        idParadasOrigen: data.origen_parada_id,
        idParadasDestino: data.destino_parada_id,
      })

      const taquillaLibres = (Array.isArray(taquilla) ? taquilla : [taquilla]).filter(
        (b) => b && b.Estado === 'L' && String(b.Texto || '').trim() !== ''
      )

      const piso1 = taquillaLibres
        .filter((b) => b.Piso === '1')
        .map((b) => ({
          id: String(b.Texto),
          title: getUbicacionButacaConEmojis(b.Piso, b.Texto, b.Columna),
        }))

      const piso2 = taquillaLibres
        .filter((b) => b.Piso === '2')
        .map((b) => ({
          id: String(b.Texto),
          title: getUbicacionButacaConEmojis(b.Piso, b.Texto, b.Columna),
        }))

      const asientos = [...piso1, ...piso2]

      if (piso1.length === 0 && piso2.length === 0) {
        const servicios = await DeltaWS.obtenerServicios({
          idParadasOrigen: data.origen_parada_id,
          idParadasDestino: data.destino_parada_id,
          fecha: data.fecha_viaje,
        })

        return {
          screen: 'SERVICIOS',
          data: {
            origen_pais: data.origen_pais,
            origen_region: data.origen_region,
            origen_parada_id: data.origen_parada_id,
            destino_pais: data.destino_pais,
            destino_region: data.destino_region,
            destino_parada_id: data.destino_parada_id,
            fecha_viaje: data.fecha_viaje,
            servicios: (servicios || []).map((s: any) => ({ id: String(s.Id), title: formatServicioTitle(s) })),
            error_message: 'Este servicio no tiene butacas disponibles en este momento. Elegí otro horario.',
          },
        }
      }

      return {
        screen: 'BUTACAS',
        data: {
          origen_pais: data.origen_pais,
          origen_region: data.origen_region,
          origen_parada_id: data.origen_parada_id,
          destino_pais: data.destino_pais,
          destino_region: data.destino_region,
          destino_parada_id: data.destino_parada_id,
          fecha_viaje: data.fecha_viaje,
          servicio_id: data.servicio_id,
          butacas_piso1: piso1,
          butacas_piso2: piso2,
          asientos_piso1: piso1,
          asientos_piso2: piso2,
          asientos,
        },
      }
    }

    if (screen === 'BUTACAS' || screen === 'ASIENTOS') {
      const seleccion = data.butacas_seleccionadas || data.asientos_seleccionados || []
      return {
        screen: 'RESUMEN',
        data: {
          ...data,
          butacas_seleccionadas: seleccion,
          asientos_seleccionados: seleccion,
        },
      }
    }

    return { screen, error: 'Screen no reconocido' }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error procesando datos'
    Logger.error('Error en handleDataExchange para screen %s: %O', screen, error)
    return { screen, error: errorMessage }
  }
}
