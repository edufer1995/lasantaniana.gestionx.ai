import Route from '@ioc:Adonis/Core/Route'

export default function registerApiFlow() {
  const bindFlowRoutes = () => {
    Route.post('/flow', 'whatsapp/flow/FlowController.handleFlow')
    Route.post('/webhook', 'whatsapp/flow/FlowController.handleFlowCompletion')
    Route.post('/flow/lock-seats', 'whatsapp/flow/FlowController.lockSeats')
    Route.post('/flow/passengers', 'whatsapp/flow/FlowController.handlePassengers')
    Route.get('/flow/lock-seats/tracks', 'whatsapp/flow/FlowController.listSeatLockTracks')
    Route.get('/flow/lock-seats/tracks/by-document', 'whatsapp/flow/FlowController.getSeatLockTracksByDocument')
    Route.get('/flow/users/travel-summary', 'whatsapp/flow/FlowController.getUserTravelSummary')
    Route.get('/flow/lock-seats/tracks/:id', 'whatsapp/flow/FlowController.getSeatLockTrack').where('id', /^[0-9]+$/)
    Route.get('/flow/interactions', 'whatsapp/flow/FlowController.listInteractionTracks')
    Route.get('/flow/interactions/:id', 'whatsapp/flow/FlowController.getInteractionTrack')
    Route.get('/webhook', 'whatsapp/flow/FlowController.verifyWebhook')
  }

  // Ruta conceptual acordada
  Route.group(bindFlowRoutes).prefix('/whatsapp')
}