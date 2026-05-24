import AsientosIndexAction from './actions/AsientosIndexAction'
import CiudadesIndexAction from './actions/CiudadesIndexAction'
import DisponibilidadIndexAction from './actions/DisponibilidadIndexAction'
import PagosIniciarPagoAction from './actions/PagosIniciarPagoAction'
import PagosWebhookBancardAction from './actions/PagosWebhookBancardAction'
import PagosConfirmarPagoVposAction from './actions/PagosConfirmarPagoVposAction'
import ReservaStoreAction from './actions/ReservaStoreAction'
import ReservaShowAction from './actions/ReservaShowAction'

export default class WebviewController {
  // Asientos
  public asientosIndex = AsientosIndexAction
  // Ciudades
  public ciudadesIndex = CiudadesIndexAction
  // Disponibilidad
  public disponibilidadIndex = DisponibilidadIndexAction
  // Pagos
  public pagosIniciar = PagosIniciarPagoAction
  public pagosWebhookBancard = PagosWebhookBancardAction
  public pagosConfirmarVpos = PagosConfirmarPagoVposAction
  // Reserva
  public reservaStore = ReservaStoreAction
  public reservaShow = ReservaShowAction
}
