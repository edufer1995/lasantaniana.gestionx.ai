import axios from 'axios'
import xml2js from 'xml2js'
import Logger from '@ioc:Adonis/Core/Logger'
import Env from '@ioc:Adonis/Core/Env'

const DELTA_WS_URL = 'http://servidordeltapy.dyndns.org/ExpresoParaguay/wsdelta.asmx'
const DELTA_AGENCIA = Env.get('DELTA_AGENCIA', 'VER')
const DELTA_USUARIO = Env.get('DELTA_USUARIO', '')
// IMPORTANTE: El password tiene caracteres especiales (#) que causan problemas en .env
// Se lee de variable de entorno (Env.get) con fallback a valor hardcodeado
// Para cambiar el password, usar variables de entorno del sistema o reemplazar aquí
const DELTA_PASSWORD = Env.get('DELTA_PASSWORD') || 'v$3*R#1@pp'

interface DeltaServiceOptions {
  idParadasOrigen: string | number
  idParadasDestino: string | number
  fecha: string
}

interface DeltaTaquillaOptions {
  idServicios: string | number
  idParadasOrigen: string | number
  idParadasDestino: string | number
}

/**
 * Helper para hacer calls SOAP al Web Service de Delta
 * Maneja encriptación de credenciales y parseo de respuestas XML
 */
export default class DeltaWS {
  private static parser = new xml2js.Parser({ explicitArray: false })

  /**
   * Para debugging: obtiene la respuesta XML raw de Delta
   */
  static async obtenerParadasRaw(): Promise<string> {
    try {
      Logger.info('🔄 Obteniendo respuesta RAW de Delta...')
      
      const soapBody = this.buildSoapRequest('ObtenerParadasHomologadas', {}, true)

      const response = await axios.post(DELTA_WS_URL, soapBody, {
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: 'Delta/ObtenerParadasHomologadas',
        },
        timeout: 10000,
      })

      Logger.info('✓ Respuesta RAW recibida, largo: %d caracteres', response.data.length)
      return response.data
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Error en obtenerParadasRaw'
      Logger.error('✗ Error en obtenerParadasRaw: %s', errorMessage)
      throw new Error(`Error obteniendo respuesta RAW: ${errorMessage}`)
    }
  }

  /**
   * ObtenerParadasHomologadas - Obtiene todas las paradas disponibles (sin parámetros)
   * SIN cacheo - siempre consulta a Delta
   */
  static async obtenerParadasHomologadas(): Promise<any[]> {
    try {
      Logger.info('🔄 Llamando a Delta WS: ObtenerParadasHomologadas...')
      
      const soapBody = this.buildSoapRequest('ObtenerParadasHomologadas', {}, true)

      const response = await axios.post(DELTA_WS_URL, soapBody, {
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: 'Delta/ObtenerParadasHomologadas',
        },
        timeout: 10000,
      })

      const result = await this.parseSoapResponse(response.data)
      // El XML tiene estructura: diffgr:diffgram > NewDataSet > Paradas_CB[]
      const paradas = this.extractDataFromResponse(result, 'Paradas_CB')

      Logger.info('✓ ObtenerParadasHomologadas: %d paradas obtenidas', (paradas || []).length)
      
      if (paradas && paradas.length > 0) {
        Logger.info('Estructura de primera parada: %O', paradas[0])
      }
      
      return paradas || []
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Error en ObtenerParadasHomologadas'
      Logger.error('✗ Error en ObtenerParadasHomologadas: %s', errorMessage)
      throw new Error(`No se pudieron obtener las paradas: ${errorMessage}`)
    }
  }

  /**
   * ObtenerServicios - Obtiene servicios disponibles para una ruta y fecha
   */
  static async obtenerServicios(options: DeltaServiceOptions) {
    try {
      Logger.info('🔄 Llamando a Delta WS: ObtenerServicios...')
      
      // Usar buildSoapRequest igual que obtenerParadasHomologadas
      const soapBody = this.buildSoapRequest('ObtenerServicios', {
        IdParadas_Origen: options.idParadasOrigen,
        IdParadas_Destino: options.idParadasDestino,
        Fecha: options.fecha,
      })

      Logger.info('📤 SOAP request enviado con origen=%d destino=%d fecha=%s', 
        options.idParadasOrigen, options.idParadasDestino, options.fecha)

      const response = await axios.post(DELTA_WS_URL, soapBody, {
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          'SOAPAction': 'Delta/ObtenerServicios',
        },
        timeout: 10000,
      })

      Logger.info('✓ Response status: %d, length: %d', response.status, response.data.length)

      const result = await this.parseSoapResponse(response.data)
      const servicios = this.extractDataFromResponse(result, 'ServiciosxDiaId')

      Logger.info('✓ ObtenerServicios: %d servicios obtenidos', (servicios || []).length)

      return servicios || []
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Error en ObtenerServicios'
      Logger.error('✗ Error en ObtenerServicios: %s', errorMessage)
      throw new Error(`No se pudieron obtener los servicios: ${errorMessage}`)
    }
  }

  /**
   * GeneradorNroConexion - Genera un número de conexión único
   */
  static async generadorNroConexion(): Promise<number> {
    try {
      const soapBody = this.buildSoapRequest('GeneradorNroConexion', {})

      const response = await axios.post(DELTA_WS_URL, soapBody, {
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: 'Delta/GeneradorNroConexion',
        },
        timeout: 10000,
      })

      const result = await this.parseSoapResponse(response.data)
      const nroConexionRaw = this.extractSoapScalarResult(result, 'GeneradorNroConexionResult')
      const nroConexion = Number.parseInt(String(nroConexionRaw ?? ''), 10)

      if (!Number.isFinite(nroConexion) || nroConexion <= 0) {
        throw new Error('Delta devolvio un numero de conexion invalido')
      }

      Logger.info('GeneradorNroConexion generado: %d', nroConexion)
      return nroConexion
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Error en GeneradorNroConexion'
      Logger.error('Error en GeneradorNroConexion: %s', errorMessage)
      throw new Error(`No se pudo generar número de conexión: ${errorMessage}`)
    }
  }

  /**
   * ObtenerTaquilla - Obtiene disponibilidad de butacas (asientos)
   */
  static async obtenerTaquilla(options: DeltaTaquillaOptions) {
    try {
      const soapBody = this.buildSoapRequest('ObtenerTaquilla', {
        IdServicios: options.idServicios,
        IdParadas_Origen: options.idParadasOrigen,
        IdParadas_Destino: options.idParadasDestino,
      })

      const response = await axios.post(DELTA_WS_URL, soapBody, {
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: 'Delta/ObtenerTaquilla',
        },
        timeout: 10000,
      })

      const result = await this.parseSoapResponse(response.data)
      const butacasRaw =
        this.extractDataFromResponse(result, 'PlanoxIdServicioSyB2') ||
        this.extractDataFromResponse(result, 'Butaca')

      const butacas = (Array.isArray(butacasRaw) ? butacasRaw : [butacasRaw])
        .filter((b) => b)
        .map((b: any) => ({
          ...b,
          Piso: String(b.Piso ?? '').trim(),
          Columna: String(b.Columna ?? '').trim(),
          Fila: String(b.Fila ?? '').trim(),
          Estado: String(b.Estado ?? '').trim().toUpperCase(),
          Texto: String(b.Texto ?? '').trim(),
        }))

      Logger.info('ObtenerTaquilla response count: %d', butacas.length)
      return butacas
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Error en ObtenerTaquilla'
      Logger.error('Error en ObtenerTaquilla: %s', errorMessage)
      throw new Error(`No se pudo obtener la taquilla: ${errorMessage}`)
    }
  }

  /**
   * BloquearButacas - Bloquea butacas para una reserva
   */
  static async bloquearButacas(
    idServicios: string | number,
    idParadasOrigen: string | number,
    idParadasDestino: string | number,
    nroConexion: string,
    butacas: (string | number)[]
  ): Promise<boolean> {
    try {
      // Convertir números de butacas a formato 3 chars con ceros a la izquierda
      const butacasFormato = butacas
        .map(b => String(b).padStart(3, '0'))
        .join('')

      Logger.info(
        'BloquearButacas request: idServicios=%s, origen=%s, destino=%s, nroConexion=%s, butacas=%s',
        idServicios,
        idParadasOrigen,
        idParadasDestino,
        nroConexion,
        butacasFormato
      )

      const soapBody = this.buildSoapRequest('BloquearButacas', {
        IdServicios: idServicios,
        IdParadas_Origen: idParadasOrigen,
        IdParadas_Destino: idParadasDestino,
        NroConexion: nroConexion,
        Butacas: butacasFormato,
      })

      const response = await axios.post(DELTA_WS_URL, soapBody, {
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: 'Delta/BloquearButacas',
        },
        timeout: 10000,
      })

      const result = await this.parseSoapResponse(response.data)
      const resultCodeRaw = this.extractSoapScalarResult(result, 'BloquearButacasResult')
      const resultCode = String(resultCodeRaw ?? '').trim()
      const blocked = resultCode === '0'

      if (blocked) {
        Logger.info('BloquearButacas OK (codigo=0)')
      } else {
        Logger.warn('BloquearButacas rechazado por Delta: codigo=%s', resultCode || '(vacio)')
      }

      return blocked
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Error en BloquearButacas'
      Logger.error('Error en BloquearButacas: %s', errorMessage)
      throw new Error(`No se pudieron bloquear las butacas: ${errorMessage}`)
    }
  }

  /**
   * Construye el envelope SOAP para un request
   */
  private static buildSoapRequest(
    metodoBuscado: string,
    parametros: Record<string, any>,
    isRaw = false
  ): string {
    const parametrosXml = Object.entries(parametros)
      .map(([key, value]) => {
        if (isRaw && key === 'butacas') {
          return value // Ya tiene el XML formateado
        }
        return `<tns:${key}>${this.escapeXml(String(value))}</tns:${key}>`
      })
      .join('')

    return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns="Delta">
  <soap:Body>
    <tns:${metodoBuscado}>
      ${parametrosXml}
      <tns:Agencia>${this.escapeXml(DELTA_AGENCIA)}</tns:Agencia>
      <tns:Usuario>${this.escapeXml(DELTA_USUARIO)}</tns:Usuario>
      <tns:Password>${this.escapeXml(DELTA_PASSWORD)}</tns:Password>
    </tns:${metodoBuscado}>
  </soap:Body>
</soap:Envelope>`
  }

  /**
   * Parsea la respuesta SOAP XML
   */
  private static async parseSoapResponse(xmlData: string): Promise<any> {
    return new Promise((resolve, reject) => {
      this.parser.parseString(xmlData, (err: Error | null, result: any) => {
        if (err) {
          reject(err)
        } else {
          resolve(result)
        }
      })
    })
  }

  /**
   * Extrae un resultado escalar directamente del nodo *Response del Body SOAP.
   */
  private static extractSoapScalarResult(result: any, key: string): string | null {
    const envelope = result?.['soap:Envelope'] || result?.['SOAP-ENV:Envelope']
    const body = envelope?.['soap:Body'] || envelope?.['SOAP-ENV:Body']
    const bodyNode = Array.isArray(body) ? body[0] : body

    if (!bodyNode || typeof bodyNode !== 'object') {
      return null
    }

    const responseKey = Object.keys(bodyNode).find((k) => k !== '$' && k.endsWith('Response'))
    if (!responseKey) {
      return null
    }

    const response = bodyNode[responseKey]
    const responseNode = Array.isArray(response) ? response[0] : response
    const value = responseNode?.[key]

    if (typeof value === 'string' || typeof value === 'number') {
      return String(value)
    }

    return null
  }

  /**
   * Extrae datos de la respuesta SOAP
   */
  private static extractDataFromResponse(result: any, tableName: string): any {
    try {
      const pickFirst = (node: any) => (Array.isArray(node) ? node[0] : node)

      const envelope = result['soap:Envelope'] || result['SOAP-ENV:Envelope']
      if (!envelope) {
        Logger.error('No se encontró soap:Envelope')
        return null
      }

      const body = pickFirst(envelope['soap:Body'] || envelope['SOAP-ENV:Body'])
      if (!body) {
        Logger.error('No se encontró soap:Body')
        return null
      }

      // body es un objeto con las respuestas SOAP
      // Buscar la primera response (ej: ObtenerParadasHomologadasResponse)
      const responseKey = Object.keys(body).find((k) => k !== '$')
      if (!responseKey) {
        Logger.error('No hay response en body')
        return null
      }

      const responseContent = pickFirst(body[responseKey])
      if (!responseContent) {
        Logger.error('Response vacía: %s', responseKey)
        return null
      }
      
      // Buscar el resultado (ej: ObtenerParadasHomologadasResult)
      const resultKey = Object.keys(responseContent).find((k) => k !== '$')
      if (!resultKey) {
        Logger.error('No hay resultado en response')
        return null
      }

      const resultContent = pickFirst(responseContent[resultKey])
      if (!resultContent) {
        Logger.error('Resultado vacío: %s', resultKey)
        return null
      }

      // Buscar el DataSet en diffgram
      if (resultContent['diffgr:diffgram']) {
        const diffgram = pickFirst(resultContent['diffgr:diffgram'])
        if (!diffgram) {
          Logger.error('diffgr:diffgram vacío')
          return null
        }

        const newDataSet = pickFirst(diffgram['NewDataSet'])
        if (!newDataSet) {
          Logger.error('NewDataSet vacío')
          return null
        }

        const data = newDataSet[tableName]
        
        if (!data) {
          Logger.warn('No se encontró tabla "%s" en NewDataSet. Tablas disponibles: %O', tableName, Object.keys(newDataSet))
          return null
        }

        // Si es un array, devolverlo; si es un objeto, envolverlo en array
        return Array.isArray(data) ? data : [data]
      }

      // Fallback: buscar directamente en resultContent
      const fallbackData = resultContent[tableName]
      return fallbackData ? (Array.isArray(fallbackData) ? fallbackData : [fallbackData]) : null
    } catch (error) {
      Logger.error('Error extracting data from response: %O', error)
      return null
    }
  }

  /**
   * Escapa caracteres especiales XML
   */
  private static escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
  }
}
