import type { ApplicationContract } from '@ioc:Adonis/Core/Application'

export default class AppProvider {
  constructor(protected app: ApplicationContract) {}

  public register() {
    // Register your own bindings
  }

  public async boot() {
    // IoC container is ready
    try {
      const { default: Event } = await import('@ioc:Adonis/Core/Event')

      Event.on('db:query', (query: any) => {
        if (query?.error) {
          console.error('[DB Query Error]', query?.sql || '', query?.bindings || [], query.error)
          return
        }

        console.log('[DB Query]', query?.sql || '', query?.bindings || [])
      })
    } catch {
      console.warn('[AppProvider]', 'Event provider no disponible; se omite logging de db:query')
    }
  }

  public async ready() {
    // App is ready
  }

  public async shutdown() {
    // Cleanup, since app is going down
  }
}
