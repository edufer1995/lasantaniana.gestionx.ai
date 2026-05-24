import ShowLoginAction from './actions/ShowLoginAction'
import ShowMenuAction from './actions/ShowMenuAction'
import PingAction from './actions/PingAction'
import MeAction from './actions/MeAction'
import LoginAction from './actions/LoginAction'
import LogoutAction from './actions/LogoutAction'

export default class AdminController {
  public showLogin = ShowLoginAction
  public showMenu = ShowMenuAction
  public ping = PingAction
  public me = MeAction
  public login = LoginAction
  public logout = LogoutAction
}
