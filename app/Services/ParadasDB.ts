import Database from '@ioc:Adonis/Lucid/Database'
import { getPaises } from 'App/Services/whatsapp/flow/regionMapping'

type TipoDocumento = {
  codigo: string
  descripcion: string
}

export default class ParadasDB {
  private static tiposDocumentoCache: TipoDocumento[] | null = null
  private static paisesCache: { codigo: string; nombre: string }[] | null = null

  public static async getTiposDocumento(): Promise<TipoDocumento[]> {
    if (this.tiposDocumentoCache && this.tiposDocumentoCache.length > 0) {
      return this.tiposDocumentoCache
    }

    const tableCandidates = ['tipos_documento', 'tipo_documento', 'document_types']

    for (const tableName of tableCandidates) {
      try {
        const exists = await Database.rawQuery(
          `
          SELECT EXISTS (
            SELECT 1
            FROM information_schema.tables
            WHERE table_schema = 'public'
              AND table_name = ?
          ) AS exists
          `,
          [tableName]
        )

        const row = Array.isArray((exists as any)?.rows) ? (exists as any).rows[0] : null
        if (!row?.exists) {
          continue
        }

        const rows = await Database.from(tableName)
          .select('codigo', 'descripcion')
          .orderBy('descripcion', 'asc')

        const mapped = rows
          .map((item: any) => ({
            codigo: String(item.codigo || '').trim(),
            descripcion: String(item.descripcion || '').trim(),
          }))
          .filter((item: TipoDocumento) => item.codigo && item.descripcion)

        if (mapped.length > 0) {
          this.tiposDocumentoCache = mapped
          return mapped
        }
      } catch {
        // Try the next candidate table.
      }
    }

    const fallback = [
      { codigo: 'D', descripcion: 'Cedula de Identidad' },
      { codigo: 'P', descripcion: 'Pasaporte' },
      { codigo: 'E', descripcion: 'Documento Extranjero' },
    ]

    this.tiposDocumentoCache = fallback
    return fallback
  }

  public static async getPaises(): Promise<{ codigo: string; nombre: string }[]> {
    if (this.paisesCache && this.paisesCache.length > 0) {
      return this.paisesCache
    }

    const paises = await getPaises()
    const mapped = (paises || [])
      .map((p: any) => ({ codigo: String(p.codigo || ''), nombre: String(p.nombre || '') }))
      .filter((p) => p.codigo && p.nombre)

    this.paisesCache = mapped
    return mapped
  }
}
