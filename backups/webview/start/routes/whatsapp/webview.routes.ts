import Route from '@ioc:Adonis/Core/Route'

export default function registerApiWebviewPurchase() {
  Route.group(() => {
    Route.get('/ciudades', 'whatsapp/webview/WebviewController.ciudadesIndex')
    Route.get('/disponibilidad', 'whatsapp/webview/WebviewController.disponibilidadIndex')
    Route.get('/asientos', 'whatsapp/webview/WebviewController.asientosIndex')

    Route.post('/reserva', 'whatsapp/webview/WebviewController.reservaStore')
    Route.get('/reserva/:reserva_id', 'whatsapp/webview/WebviewController.reservaShow')

    Route.post('/iniciar-pago', 'whatsapp/webview/WebviewController.pagosIniciar')
    Route.post('/confirmar-pago-vpos', 'whatsapp/webview/WebviewController.pagosConfirmarVpos')
    Route.post('/webhook/bancard', 'whatsapp/webview/WebviewController.pagosWebhookBancard')
  }).prefix('/whatsapp/webview')
}