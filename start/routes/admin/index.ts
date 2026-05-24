import Route from '@ioc:Adonis/Core/Route'

Route.group(() => {
	Route.get('/login', 'admin/AdminController.showLogin')
	Route.get('/menu', 'admin/AdminController.showMenu')
	Route.get('/ping', 'admin/AdminController.ping')
	Route.get('/me', 'admin/AdminController.me')
	Route.post('/login', 'admin/AdminController.login')
	Route.post('/logout', 'admin/AdminController.logout')
}).prefix('/admin')
