import Route from '@ioc:Adonis/Core/Route'

export default function registerApiJelou() {
  const bindJelouRoutes = () => {
    Route.get('/jelou/passengers/travel-summary', 'whatsapp/flow/FlowController.getPassengerTravelSummary')
    Route.post('/jelou/passengers/cancel-trip', 'whatsapp/flow/FlowController.cancelPassengerTrip')
  }

  Route.group(bindJelouRoutes).prefix('/whatsapp')
}
