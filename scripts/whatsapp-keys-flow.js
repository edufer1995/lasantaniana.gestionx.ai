const path = require('path')
const fs = require('fs')
const axios = require('axios')
const { generateKeyPairSync } = require('crypto')

function loadDotEnv(projectRoot = process.cwd()) {
  const envPath = path.join(projectRoot, '.env')

  if (!fs.existsSync(envPath)) {
    return
  }

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) {
      continue
    }

    const idx = trimmed.indexOf('=')
    if (idx === -1) {
      continue
    }

    const key = trimmed.slice(0, idx).trim()
    let value = trimmed.slice(idx + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    if (process.env[key] === undefined) {
      process.env[key] = value
    }
  }
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true })
}

function generateKeys({ outDir, prefix }) {
  const resolvedOutDir = path.resolve(outDir)

  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  })

  ensureDir(resolvedOutDir)

  const privatePath = path.join(resolvedOutDir, `${prefix}-private.pem`)
  const publicPath = path.join(resolvedOutDir, `${prefix}-public.pem`)

  fs.writeFileSync(privatePath, privateKey)
  fs.writeFileSync(publicPath, publicKey)

  console.log('Claves generadas correctamente')
  console.log(`Private key: ${privatePath}`)
  console.log(`Public key:  ${publicPath}`)

  return { privatePath, publicPath }
}

async function uploadPublicKey({ phoneNumberId, token, keyPath, apiVersion }) {
  const resolvedKeyPath = path.resolve(keyPath)

  if (!phoneNumberId) {
    throw new Error('Falta PHONE_NUMBER_ID. Usa .env o --phoneNumberId.')
  }

  if (!token) {
    throw new Error('Falta META_TOKEN. Usa .env o --token.')
  }

  if (!fs.existsSync(resolvedKeyPath)) {
    throw new Error(`No existe el archivo de clave publica: ${resolvedKeyPath}`)
  }

  const publicKey = fs.readFileSync(resolvedKeyPath, 'utf8').trim()
  if (!publicKey.includes('BEGIN PUBLIC KEY')) {
    throw new Error('El archivo no parece una clave publica PEM valida.')
  }

  const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/whatsapp_business_encryption`
  const body = new URLSearchParams({
    business_public_key: publicKey,
  })

  const response = await axios.post(url, body.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    timeout: 15000,
  })

  console.log('Clave publica enviada correctamente a Meta.')
  console.log(JSON.stringify(response.data, null, 2))
}

function parseArgs(argv) {
  const out = {
    outDir: null,
    prefix: null,
    skipUpload: false,
    phoneNumberId: null,
    token: null,
    apiVersion: null,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]

    if (token === '--outDir' && argv[i + 1]) {
      out.outDir = path.resolve(argv[i + 1])
      i += 1
      continue
    }

    if (token === '--prefix' && argv[i + 1]) {
      out.prefix = argv[i + 1]
      i += 1
      continue
    }

    if (token === '--skipUpload') {
      out.skipUpload = true
    }

    if ((token === '--phoneNumberId' || token === '--wabaId') && argv[i + 1]) {
      out.phoneNumberId = argv[i + 1]
      i += 1
      continue
    }

    if (token === '--token' && argv[i + 1]) {
      out.token = argv[i + 1]
      i += 1
      continue
    }

    if (token === '--apiVersion' && argv[i + 1]) {
      out.apiVersion = argv[i + 1]
      i += 1
      continue
    }
  }

  return out
}

async function main() {
  try {
    loadDotEnv()

    const cli = parseArgs(process.argv.slice(2))
    const keysDir = cli.outDir || path.resolve(process.env.WHATSAPP_KEYS_DIR || path.join(process.cwd(), '.keys'))
    const keysPrefix = cli.prefix || process.env.WHATSAPP_KEYS_PREFIX || 'whatsapp-flow'

    console.log('Paso 1/2: generando claves RSA...')
    const generated = generateKeys({ outDir: keysDir, prefix: keysPrefix })

    if (cli.skipUpload) {
      console.log('\nPaso 2/2 omitido por --skipUpload.')
      return
    }

    console.log('\nPaso 2/2: enviando clave pública a Meta...')
    const phoneNumberId =
      cli.phoneNumberId ||
      process.env.PHONE_NUMBER_ID ||
      process.env.WHATSAPP_PHONE_NUMBER_ID ||
      process.env.WABA_ID ||
      process.env.WHATSAPP_WABA_ID ||
      ''
    const token = cli.token || process.env.META_TOKEN || process.env.WHATSAPP_META_TOKEN || ''
    const apiVersion = cli.apiVersion || process.env.META_API_VERSION || 'v25.0'

    await uploadPublicKey({
      phoneNumberId,
      token,
      keyPath: generated.publicPath,
      apiVersion,
    })

    console.log('\nFlow completado: claves generadas y clave pública subida a Meta.')
  } catch (error) {
    console.error('\nFlow falló:')
    console.error(error.message)
    process.exit(1)
  }
}

main()