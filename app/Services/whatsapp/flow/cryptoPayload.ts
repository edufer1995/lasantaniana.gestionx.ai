import crypto from 'crypto'
import fs from 'fs'
import Logger from '@ioc:Adonis/Core/Logger'
import { DecryptedPayload, FlowResponse } from './types'

function resolvePrivateKey(): string {
  const privateKeyPath = process.env.WHATSAPP_FLOW_PRIVATE_KEY_PATH

  if (privateKeyPath && fs.existsSync(privateKeyPath)) {
    return fs.readFileSync(privateKeyPath, 'utf8').trim()
  }

  const raw = process.env.WHATSAPP_FLOW_PRIVATE_KEY

  if (!raw) {
    throw new Error('Falta clave privada. Configura WHATSAPP_FLOW_PRIVATE_KEY_PATH o WHATSAPP_FLOW_PRIVATE_KEY.')
  }

  let normalized = raw.trim()

  if ((normalized.startsWith('"') && normalized.endsWith('"')) || (normalized.startsWith("'") && normalized.endsWith("'"))) {
    normalized = normalized.slice(1, -1)
  }

  normalized = normalized.replace(/\\n/g, '\n')

  if (!normalized.includes('BEGIN PRIVATE KEY') && !normalized.includes('BEGIN RSA PRIVATE KEY')) {
    throw new Error('WHATSAPP_FLOW_PRIVATE_KEY no es un PEM valido. Usa la clave real o WHATSAPP_FLOW_PRIVATE_KEY_PATH.')
  }

  return normalized
}

export function decryptRequest(body: any): DecryptedPayload {
  const privateKeyPem = resolvePrivateKey()
  const { encrypted_aes_key, initial_vector, encrypted_flow_data } = body

  if (!encrypted_aes_key || !initial_vector || !encrypted_flow_data) {
    throw new Error('Payloado encriptado incompleto')
  }

  try {
    const aesKey = crypto.privateDecrypt(
      {
        key: privateKeyPem,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256',
      },
      Buffer.from(encrypted_aes_key, 'base64') as any
    ) as any

    const iv = Buffer.from(initial_vector, 'base64') as any
    const encryptedData = Buffer.from(encrypted_flow_data, 'base64')
    const encryptedBody = encryptedData.slice(0, -16)
    const authTag = encryptedData.slice(-16)

    const decipher = (crypto.createDecipheriv as any)('aes-128-gcm', aesKey, iv)
    decipher.setAuthTag(authTag)

    const decrypted = Buffer.concat([decipher.update(encryptedBody), decipher.final()])
    const decryptedBody = JSON.parse(decrypted.toString())

    Logger.info('Flow request desencriptado: action=%s, screen=%s', decryptedBody.action, decryptedBody.screen)
    return { decryptedBody, aesKey, iv }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desencriptando request'
    Logger.error('Error en decryptRequest: %O', error)
    throw new Error(`Fallo al desencriptar: ${errorMessage}`)
  }
}

export function encryptResponse(data: FlowResponse, aesKey: any, iv: any): string {
  try {
    const flippedIv = iv.map((b: number) => ~b & 0xff)
    const cipher = (crypto.createCipheriv as any)('aes-128-gcm', aesKey, flippedIv)
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), 'utf-8'), cipher.final()])
    const tag = cipher.getAuthTag()

    return Buffer.concat([encrypted, tag]).toString('base64')
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error encriptando respuesta'
    Logger.error('Error en encryptResponse: %O', error)
    throw new Error(`Fallo al encriptar: ${errorMessage}`)
  }
}
