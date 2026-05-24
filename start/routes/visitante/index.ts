import Route from '@ioc:Adonis/Core/Route'

Route.group(() => {
  Route.get('/', 'visitante/VisitanteController.showDemo')
  Route.get('/demo', 'visitante/VisitanteController.showDemo')
}).prefix('/visitante')
