/* ==========================================================
  La Santaniana - WebView SPA
  Flujo de compra de pasajes de bus (6 pasos)
  ========================================================== */

;(function () {
  'use strict'

  var WEBVIEW_CALLBACK_URL = ''

  /* Estado global */
  var STATE = {
    execution_id: '',
    webview_callback_sent: false,
    ci_whatsapp: '',
    nombre: '',
    origen: { id: null, nombre: '', terminal: '' },
    destino: { id: null, nombre: '', terminal: '' },
    fecha_salida: '',
    fecha_regreso: null,
    pasajeros_cantidad: 1,
    servicio: {},
    asientos: [],
    pasajeros: [],
    email: '',
    reserva_id: '',
    total_pyg: 0,
    pago: {
      tarjeta_guardada: 'new',
      tipo: 'credito',
      cuotas: 1,
      titular: '',
      nro_tarjeta: '',
      vencimiento: '',
      cvv: '',
    },
  }

  var currentScreen = 1
  var TOTAL_SCREENS = 7

  /* Labels del boton por pantalla */
  var STEP_LABELS = {
    1: 'Buscar disponibilidad',
    2: 'Continuar',
    3: 'Confirmar asientos',
    4: 'Revisar resumen',
    5: 'Ir al pago',
    6: 'Confirmar pago',
    7: 'Abrir WhatsApp',
  }

  /* Cache de servicios cargados en step 2 (para filtros) */
  var _serviciosCache = []
  var _filterTipo = ''
  var _filterPrecio = ''

  /* Debounce timers */
  var _origenTimer = null
  var _destinoTimer = null

  /* Inicializacion */
  document.addEventListener('DOMContentLoaded', function () {
    _loadRuntimeConfig()
    _parseUrlParams()
    _setMinDates()
    _renderGreeting()
    _updateProgress()
    _updateFooterBtn()
    busCheckStep1Valid()
    _installButtonClickLock()
  })

  function _loadRuntimeConfig() {
    var meta = document.querySelector('meta[name="webview-callback-url"]')
    WEBVIEW_CALLBACK_URL = meta ? (meta.getAttribute('content') || '') : ''
  }

  function _parseUrlParams() {
    var params = new URLSearchParams(window.location.search)
    STATE.execution_id = params.get('executionId') || ''
    STATE.ci_whatsapp = params.get('ci') || ''
    STATE.nombre = params.get('nombre') || ''
  }

  function _setMinDates() {
    var today = new Date().toISOString().split('T')[0]
    var elSalida = document.getElementById('inputFechaSalida')
    var elRegreso = document.getElementById('inputFechaRegreso')
    if (elSalida) elSalida.min = today
    if (elRegreso) elRegreso.min = today
  }

  function _renderGreeting() {
    var el = document.getElementById('greetingText')
    if (!el) return
    if (STATE.nombre) {
      el.textContent = 'Hola ' + STATE.nombre + ', ¿a dónde querés viajar?'
    } else {
      el.textContent = '¿A dónde querés viajar?'
    }
  }

  /* Navegacion entre pantallas */
  window.busNext = function () {
    if (currentScreen === 1) _buscarDisponibilidad()
    else if (currentScreen === 2) _goToStep3()
    else if (currentScreen === 3) _goToStep4()
    else if (currentScreen === 4) _goToStep5()
    else if (currentScreen === 5) _goToStep6()
    else if (currentScreen === 6) _confirmarPagoVpos()
    else if (currentScreen === 7) busVolverWhatsApp()
  }

  window.busGoBack = function () {
    if (currentScreen > 1) _showScreen(currentScreen - 1)
  }

  function _showScreen(n) {
    var prev = document.getElementById('screen-' + currentScreen)
    if (prev) prev.classList.remove('active')

    currentScreen = n

    var next = document.getElementById('screen-' + currentScreen)
    if (next) next.classList.add('active')

    _updateProgress()
    _updateFooterBtn()

    /* Scroll al tope */
    var main = document.getElementById('busMain')
    if (main) main.scrollTop = 0
  }

  function _updateProgress() {
    /* Barra de porcentaje */
    var fill = document.getElementById('progressFill')
    if (fill) fill.style.width = (currentScreen / TOTAL_SCREENS * 100) + '%'

    /* Steps */
    var steps = document.querySelectorAll('.bus-step')
    steps.forEach(function (s) {
      var n = parseInt(s.getAttribute('data-step'))
      s.classList.remove('active', 'done')
      if (n === currentScreen) s.classList.add('active')
      else if (n < currentScreen) s.classList.add('done')
    })
  }

  function _updateFooterBtn(disabled) {
    var backBtn = document.getElementById('btnBack')
    var btn = document.getElementById('btnNext')
    var lbl = document.getElementById('btnNextLabel')
    if (!btn || !lbl) return

    if (backBtn) {
      if (currentScreen > 1) backBtn.classList.remove('bus-hidden')
      else backBtn.classList.add('bus-hidden')
    }

    lbl.textContent = STEP_LABELS[currentScreen] || 'Continuar'
    btn.disabled = !!disabled
  }

  /* Paso 1: Select-Search de ciudades */

  var _ciudadesCache = []

  function _loadCiudades(callback) {
    if (_ciudadesCache.length) { callback(_ciudadesCache); return }
    fetch('/whatsapp/webview/ciudades')
      .then(function (r) { return r.json() })
      .then(function (d) {
        _ciudadesCache = d.data || d || []
        callback(_ciudadesCache)
      })
      .catch(function () { callback([]) })
  }

  window.busSSOpen = function (tipo) {
    var ss = document.getElementById('ss' + _cap(tipo))
    if (ss.classList.contains('bus-select-search--disabled')) return

    /* Cerrar el otro si esta abierto */
    busSSCloseAll()

    ss.classList.add('bus-select-search--open')
    var panel = document.getElementById('ss' + _cap(tipo) + 'Panel')
    panel.classList.remove('bus-hidden')

    /* Mostrar overlay */
    var overlay = document.getElementById('ssOverlay')
    if (overlay) overlay.classList.remove('bus-hidden')

    /* Enfocar input de busqueda */
    var input = document.getElementById('ss' + _cap(tipo) + 'Input')
    if (input) { input.value = ''; setTimeout(function () { input.focus() }, 50) }

    /* Renderizar lista completa */
    _loadCiudades(function (ciudades) {
      _ssRenderList(tipo, ciudades)
    })
  }

  window.busSSCloseAll = function () {
    ['origen', 'destino'].forEach(function (t) {
      var ss = document.getElementById('ss' + _cap(t))
      var panel = document.getElementById('ss' + _cap(t) + 'Panel')
      if (ss) ss.classList.remove('bus-select-search--open')
      if (panel) panel.classList.add('bus-hidden')
    })
    var overlay = document.getElementById('ssOverlay')
    if (overlay) overlay.classList.add('bus-hidden')
  }

  window.busSSFilter = function (tipo, q) {
    _loadCiudades(function (ciudades) {
      var lower = q.toLowerCase()
      var filtered = q
        ? ciudades.filter(function (c) { return c.nombre.toLowerCase().includes(lower) })
        : ciudades
      _ssRenderList(tipo, filtered)
    })
  }

  function _ssRenderList(tipo, ciudades) {
    var listEl = document.getElementById('ss' + _cap(tipo) + 'List')
    if (!listEl) return

    /* Excluir origen si elegimos destino */
    if (tipo === 'destino' && STATE.origen.id) {
      ciudades = ciudades.filter(function (c) { return c.id !== STATE.origen.id })
    }

    if (!ciudades.length) {
      listEl.innerHTML = '<li class="bus-select-search__empty">Sin resultados</li>'
      return
    }

    var currentId = tipo === 'origen' ? STATE.origen.id : STATE.destino.id

    listEl.innerHTML = ciudades.map(function (c) {
      var sel = c.id === currentId ? ' selected' : ''
      return '<li class="' + sel + '" onclick="busSSSelect(\'' + tipo + '\',' + c.id + ')">' +
        '<div class="ss-name">' + _esc(c.nombre) + '</div>' +
        '<div class="ss-sub">' + _esc(c.terminal) + '</div>' +
      '</li>'
    }).join('')
  }

  window.busSSSelect = function (tipo, id) {
    _loadCiudades(function (ciudades) {
      var ciudad = ciudades.find(function (c) { return c.id === id })
      if (!ciudad) return

      if (tipo === 'origen') {
        STATE.origen = ciudad
        var valEl = document.getElementById('ssOrigenValue')
        if (valEl) valEl.textContent = ciudad.nombre
        var ss = document.getElementById('ssOrigen')
        if (ss) ss.classList.add('bus-select-search--selected')

        /* Habilitar destino */
        var ssDest = document.getElementById('ssDestino')
        if (ssDest) ssDest.classList.remove('bus-select-search--disabled')

        /* Limpiar destino si era el mismo */
        if (STATE.destino.id === ciudad.id) {
          STATE.destino = { id: null, nombre: '', terminal: '' }
          var dv = document.getElementById('ssDestinoValue')
          if (dv) dv.textContent = '¿A dónde vas?'
          var ssd = document.getElementById('ssDestino')
          if (ssd) ssd.classList.remove('bus-select-search--selected')
        }
      } else {
        STATE.destino = ciudad
        var valEl2 = document.getElementById('ssDestinoValue')
        if (valEl2) valEl2.textContent = ciudad.nombre
        var ss2 = document.getElementById('ssDestino')
        if (ss2) ss2.classList.add('bus-select-search--selected')
      }

      busSSCloseAll()
      busCheckStep1Valid()
    })
  }

  function _cap(s) { return s.charAt(0).toUpperCase() + s.slice(1) }

  window.busFechaChange = function () {
    var salida = document.getElementById('inputFechaSalida').value
    STATE.fecha_salida = salida
    /* Actualizar min de regreso */
    var regreso = document.getElementById('inputFechaRegreso')
    if (regreso && salida) regreso.min = salida
    busCheckStep1Valid()
  }

  window.busToggleIdaVuelta = function () {
    var checked = document.getElementById('toggleIdaVuelta').checked
    var field = document.getElementById('fieldFechaRegreso')
    if (field) {
      if (checked) field.classList.remove('bus-hidden')
      else {
        field.classList.add('bus-hidden')
        STATE.fecha_regreso = null
        var el = document.getElementById('inputFechaRegreso')
        if (el) el.value = ''
      }
    }
    busCheckStep1Valid()
  }

  window.busPasajerosChange = function (delta) {
    var n = STATE.pasajeros_cantidad + delta
    if (n < 1 || n > 10) return
    STATE.pasajeros_cantidad = n
    document.getElementById('counterPasajeros').textContent = n
    document.getElementById('btnPasajerosMinus').disabled = n <= 1
    document.getElementById('btnPasajerosPlus').disabled = n >= 10
    busCheckStep1Valid()
  }

  window.busCheckStep1Valid = function () {
    var ok =
      !!STATE.origen.id &&
      !!STATE.destino.id &&
      !!STATE.fecha_salida &&
      _isFutureDate(STATE.fecha_salida)

    /* Validar fecha regreso si aplica */
    var toggleChecked = document.getElementById('toggleIdaVuelta').checked
    if (toggleChecked) {
      var regreso = document.getElementById('inputFechaRegreso').value
      ok = ok && !!regreso && regreso > STATE.fecha_salida
      STATE.fecha_regreso = regreso || null
    }

    _updateFooterBtn(!ok)
  }

  function _isFutureDate(d) {
    if (!d) return false
    var today = new Date().toISOString().split('T')[0]
    return d >= today
  }

  /* -- Paso 2: Resultados ------------------------------------ */

  function _buscarDisponibilidad() {
    _showScreen(2)
    _setLoading('step2Loading', true)
    _setHidden('step2Cards', true)
    _setHidden('step2Empty', true)

    /* Mostrar ruta en header */
    _setText('step2Origen', STATE.origen.nombre)
    _setText('step2Destino', STATE.destino.nombre)

    var url = '/whatsapp/webview/disponibilidad?origen_id=' + STATE.origen.id +
      '&destino_id=' + STATE.destino.id +
      '&fecha_salida=' + STATE.fecha_salida +
      '&pasajeros=' + STATE.pasajeros_cantidad

    fetch(url)
      .then(function (r) { return r.json() })
      .then(function (data) {
        _setLoading('step2Loading', false)
        var servicios = data.data || data || []
        _serviciosCache = servicios
        _renderTipoChips(servicios)
        _renderServiceCards(servicios)
      })
      .catch(function () {
        _setLoading('step2Loading', false)
        _setHidden('step2Empty', false)
      })
  }

  function _renderTipoChips(servicios) {
    var tipos = []
    servicios.forEach(function (s) {
      if (s.tipo_asiento && tipos.indexOf(s.tipo_asiento) === -1) tipos.push(s.tipo_asiento)
    })
    var el = document.getElementById('filterTipos')
    if (!el) return
    var chips = '<button class="bus-chip' + (_filterTipo === '' ? ' active' : '') + '" data-tipo="" onclick="busFilterTipo(this,\'\')">Todos</button>'
    tipos.forEach(function (t) {
      chips += '<button class="bus-chip' + (_filterTipo === t ? ' active' : '') + '" data-tipo="' + _esc(t) + '" onclick="busFilterTipo(this,\'' + _esc(t) + '\')">' + _esc(t) + '</button>'
    })
    el.innerHTML = chips
  }

  function _renderServiceCards(servicios) {
    var filtered = servicios.filter(function (s) {
      return !_filterTipo || s.tipo_asiento === _filterTipo
    })

    if (_filterPrecio === 'asc') filtered.sort(function (a, b) { return a.precio_pyg - b.precio_pyg })
    if (_filterPrecio === 'desc') filtered.sort(function (a, b) { return b.precio_pyg - a.precio_pyg })

    var container = document.getElementById('step2Cards')
    if (!container) return

    if (!filtered.length) {
      _setHidden('step2Empty', false)
      container.innerHTML = ''
      return
    }

    _setHidden('step2Empty', true)
    container.innerHTML = filtered.map(function (s) {
      return _buildServiceCard(s)
    }).join('')
    _setHidden('step2Cards', false)
  }

  function _buildServiceCard(s) {
    var selected = STATE.servicio && STATE.servicio.id === s.id
    var amenityIcons = { wifi: 'wifi', usb: 'usb', aire: 'aire', servicio_abordo: 'snack' }
    var amenities = (s.amenities || []).map(function (a) {
      return '<span class="bus-amenity">' + (amenityIcons[a] || '') + ' ' + _esc(a) + '</span>'
    }).join('')
    var precioPYG = _formatPYG(s.precio_pyg)
    var precioUSD = s.precio_usd ? '~ USD ' + s.precio_usd.toFixed(2) : ''

    return '<div class="bus-card' + (selected ? ' selected' : '') + '" id="card-' + s.id + '" style="margin-bottom:12px">' +
      '<div class="bus-card__header">' +
        '<div><div class="bus-card__name">' + _esc(s.nombre) + '</div>' +
        '<div class="bus-card__type">' + _esc(s.tipo_asiento || '') + '</div></div>' +
        '<div class="bus-card__price"><div class="bus-card__price-pyg">' + precioPYG + '</div>' +
        '<div class="bus-card__price-usd">' + precioUSD + '</div></div>' +
      '</div>' +
      '<div class="bus-card__body">' +
        '<div class="bus-card__time">' +
          '<span class="bus-card__hour">' + _esc(s.hora_salida) + '</span>' +
          '<div class="bus-card__arrow"><div>-></div><div class="bus-card__duration">' + _esc(s.duracion || '') + '</div></div>' +
          '<span class="bus-card__hour">' + _esc(s.hora_llegada) + '</span>' +
        '</div>' +
        '<span class="bus-card__seats">' + (s.asientos_disponibles || 0) + ' asientos</span>' +
      '</div>' +
      '<div class="bus-card__footer">' +
        '<div class="bus-amenities">' + amenities + '</div>' +
        '<button class="bus-btn bus-btn--primary bus-btn--sm" onclick="busSelectServicio(' + s.id + ')">' +
          (selected ? 'Seleccionado' : 'Seleccionar') +
        '</button>' +
      '</div>' +
    '</div>'
  }

  window.busFilterTipo = function (btn, tipo) {
    _filterTipo = tipo
    document.querySelectorAll('#filterTipos .bus-chip').forEach(function (c) { c.classList.remove('active') })
    btn.classList.add('active')
    _renderServiceCards(_serviciosCache)
  }

  window.busFilterPrecio = function (val) {
    _filterPrecio = val
    _renderServiceCards(_serviciosCache)
  }

  window.busSelectServicio = function (id) {
    var s = _serviciosCache.find(function (x) { return x.id === id })
    if (!s) return
    STATE.servicio = s
    _renderServiceCards(_serviciosCache)
    _updateFooterBtn(false)
  }

  function _goToStep3() {
    if (!STATE.servicio || !STATE.servicio.id) return
    _showScreen(3)
    _loadAsientos()
  }

  /* -- Paso 3: Asientos -------------------------------------- */

  var _asientosCache = { planta_baja: [], planta_alta: [] }
  var _currentPlanta = 'baja'

  function _loadAsientos() {
    _setText('step3ServiceName', STATE.servicio.nombre || '')
    _setHidden('seatGridWrapper', true)
    _setLoading('step3Loading', true)
    STATE.asientos = []
    _updateSeatSummary()

    fetch('/whatsapp/webview/asientos?servicio_id=' + STATE.servicio.id + '&tipo_asiento=' + encodeURIComponent(STATE.servicio.tipo_asiento || ''))
      .then(function (r) { return r.json() })
      .then(function (data) {
        _setLoading('step3Loading', false)
        _asientosCache = data.data || data || {}
        _setHidden('seatGridWrapper', false)

        /* Mostrar/ocultar tabs segun que plantas tiene este bus */
        var tieneAlta = (_asientosCache.planta_alta || []).length > 0
        var tieneBaja = (_asientosCache.planta_baja || []).length > 0
        var tabAlta = document.getElementById('tabAlta')
        var tabBaja = document.getElementById('tabBaja')
        if (tabAlta) tabAlta.classList.toggle('bus-hidden', !tieneAlta)
        if (tabBaja) tabBaja.classList.toggle('bus-hidden', !tieneBaja)

        if (!tieneBaja && tieneAlta) busSeatTab('alta')
        else busSeatTab('baja')

        _renderSeatGrid('baja')
        _renderSeatGrid('alta')
        _updateSeatSummary()
      })
      .catch(function () {
        _setLoading('step3Loading', false)
      })

    _updateFooterBtn(true)
  }

  window.busSeatTab = function (planta) {
    _currentPlanta = planta
    var tabBaja = document.getElementById('tabBaja')
    var tabAlta = document.getElementById('tabAlta')
    if (tabBaja) tabBaja.classList.toggle('active', planta === 'baja')
    if (tabAlta) tabAlta.classList.toggle('active', planta === 'alta')
    var baja = document.getElementById('seatGridBaja')
    var alta = document.getElementById('seatGridAlta')
    if (baja) baja.classList.toggle('bus-hidden', planta !== 'baja')
    if (alta) alta.classList.toggle('bus-hidden', planta !== 'alta')
  }

  function _renderSeatGrid(planta) {
    var key    = planta === 'baja' ? 'planta_baja' : 'planta_alta'
    var tvKey  = planta === 'baja' ? 'tv_filas_baja' : 'tv_filas_alta'
    var asientos = _asientosCache[key] || []
    var tvFilas  = _asientosCache[tvKey] || []
    var gridId = planta === 'baja' ? 'seatGridBaja' : 'seatGridAlta'
    var el = document.getElementById(gridId)
    if (!el) return

    if (!asientos.length) {
      el.innerHTML = '<p style="color:var(--bus-text-muted);font-size:13px;text-align:center;padding:16px;grid-column:1/-1">Sin asientos disponibles</p>'
      return
    }

    var maxFila = Math.max.apply(null, asientos.map(function (a) { return a.fila }))
    el.style.gridTemplateColumns = '1fr 1fr 28px 1fr 1fr'

    function _cell(a) {
      if (!a) return '<div class="bus-seat bus-seat--pasillo"></div>'
      var seatKey = _seatKey(a.numero, planta)
      var isSelected = STATE.asientos.some(function (s) { return s.key === seatKey })
      var cls = isSelected ? 'bus-seat--seleccionado' : (a.estado === 'ocupado' ? 'bus-seat--ocupado' : 'bus-seat--libre')
      var clickAttr = a.estado === 'ocupado' ? '' : ' onclick="busSeatToggle(' + a.numero + ',\'' + planta + '\')"'
      return '<div class="bus-seat ' + cls + '" id="seat-' + planta + '-' + a.numero + '"' + clickAttr + '>' + String(a.numero).padStart(2, '0') + '</div>'
    }

    var html = ''
    for (var f = 1; f <= maxFila; f++) {
      var byCol = {}
      asientos.filter(function (a) { return a.fila === f }).forEach(function (a) { byCol[a.columna] = a })

      html += _cell(byCol[1])
      html += _cell(byCol[2])

      /* pasillo - TV si esta fila lo tiene */
      var hasTV = tvFilas.indexOf(f) >= 0
      html += '<div class="bus-seat--aisle' + (hasTV ? ' bus-seat--tv' : '') + '">' + (hasTV ? 'TV' : '') + '</div>'

      html += _cell(byCol[3])
      html += _cell(byCol[4])
    }
    el.innerHTML = html
  }

  window.busSeatToggle = function (numero, planta) {
    var key = planta === 'baja' ? 'planta_baja' : 'planta_alta'
    var asiento = (_asientosCache[key] || []).find(function (a) { return a.numero === numero })
    if (!asiento) return

    var seatKey = _seatKey(numero, planta)
    var idx = STATE.asientos.findIndex(function (a) { return a.key === seatKey })
    if (idx >= 0) {
      STATE.asientos.splice(idx, 1)
    } else {
      if (STATE.asientos.length >= STATE.pasajeros_cantidad) return
      STATE.asientos.push({
        numero: asiento.numero,
        fila: asiento.fila,
        columna: asiento.columna,
        planta: planta,
        key: seatKey,
      })
    }

    _renderSeatGrid('baja')
    _renderSeatGrid('alta')

    _updateSeatSummary()
  }

  function _updateSeatSummary() {
    var n = STATE.asientos.length
    var needed = STATE.pasajeros_cantidad
    var missing = Math.max(needed - n, 0)
    var total = n * (STATE.servicio.precio_pyg || 0)
    STATE.total_pyg = total

    _setText('seatSummaryLabel',
      n === 0
        ? 'Selecciona ' + needed + ' asiento' + (needed > 1 ? 's' : '')
        : n + ' de ' + needed + ' asiento' + (needed > 1 ? 's' : '') + ' seleccionado' + (n > 1 ? 's' : '')
    )
    _setText('seatSummaryHint',
      missing > 0
        ? 'Te faltan ' + missing + ' por elegir'
        : 'Listo. Ya elegiste todos tus asientos'
    )

    _setText('seatSelectedCounter', n + ' / ' + needed)
    _setText('seatSummaryTotal', _formatPYG(total))
    _renderSelectedSeatList()
    _updateFooterBtn(n < needed)
  }

  function _renderSelectedSeatList() {
    var el = document.getElementById('seatSelectedList')
    if (!el) return

    if (!STATE.asientos.length) {
      el.innerHTML = '<span class="bus-selected-panel__empty">Aun no seleccionaste asientos</span>'
      return
    }

    el.innerHTML = STATE.asientos
      .map(function (a) {
        return '<span class="bus-selected-chip">' + _seatLabel(a) + '</span>'
      })
      .join('')
  }

  function _goToStep4() {
    _showScreen(4)
    _buildPassengerForms()
    busCheckStep4Valid()
  }

  /* -- Paso 4: Pasajeros ------------------------------------- */

  function _buildPassengerForms() {
    var tabsEl = document.getElementById('passengerTabs')
    var formsEl = document.getElementById('passengerForms')
    if (!tabsEl || !formsEl) return

    tabsEl.innerHTML = ''
    formsEl.innerHTML = ''

    var template = document.getElementById('passengerFormTemplate')

    for (var i = 1; i <= STATE.pasajeros_cantidad; i++) {
      /* Tab */
      var tab = document.createElement('button')
      tab.className = 'bus-tab' + (i === 1 ? ' active' : '')
      tab.textContent = 'Pasajero ' + i
      tab.setAttribute('data-pax', i)
      tab.onclick = (function (n) {
        return function () { _switchPassengerTab(n) }
      })(i)
      tabsEl.appendChild(tab)

      /* Form */
      var clone = template.content.cloneNode(true)
      var form = clone.querySelector('.bus-passenger-form')
      form.id = 'passengerForm-' + i
      if (i === 1) form.classList.add('active')

      /* Prefill con datos previos si existen */
      if (STATE.pasajeros[i - 1]) {
        var prev = STATE.pasajeros[i - 1]
        form.querySelectorAll('[name]').forEach(function (f) {
          if (prev[f.name] !== undefined) f.value = prev[f.name]
        })
      }

      formsEl.appendChild(form)
    }

    _scrollActivePassengerTab()
  }

  function _switchPassengerTab(n) {
    document.querySelectorAll('#passengerTabs .bus-tab').forEach(function (t) {
      t.classList.toggle('active', parseInt(t.getAttribute('data-pax')) === n)
    })
    document.querySelectorAll('.bus-passenger-form').forEach(function (f) {
      f.classList.toggle('active', f.id === 'passengerForm-' + n)
    })

    _scrollActivePassengerTab()
  }

  function _scrollActivePassengerTab() {
    var tabs = document.getElementById('passengerTabs')
    if (!tabs) return

    var active = tabs.querySelector('.bus-tab.active')
    if (!active || typeof active.scrollIntoView !== 'function') return

    active.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }

  window.busCheckStep4Valid = function () {
    var ok = true

    for (var i = 1; i <= STATE.pasajeros_cantidad; i++) {
      var form = document.getElementById('passengerForm-' + i)
      if (!form) { ok = false; break }
      var required = ['nombres', 'apellidos', 'nacionalidad', 'tipo_doc', 'nro_doc', 'sexo', 'fecha_nacimiento', 'pais_residencia']
      required.forEach(function (name) {
        var f = form.querySelector('[name="' + name + '"]')
        if (!f || !f.value.trim()) ok = false
      })
    }

    var email = document.getElementById('inputEmail')
    if (!email || !_validEmail(email.value)) ok = false

    _updateFooterBtn(!ok)
  }

  function _collectPassengerData() {
    STATE.pasajeros = []
    STATE.email = document.getElementById('inputEmail').value.trim()
    for (var i = 1; i <= STATE.pasajeros_cantidad; i++) {
      var form = document.getElementById('passengerForm-' + i)
      if (!form) continue
      var pax = {}
      form.querySelectorAll('[name]').forEach(function (f) { pax[f.name] = f.value })
      STATE.pasajeros.push(pax)
    }
  }

  /* -- Paso 5: Resumen --------------------------------------- */

  function _goToStep5() {
    _collectPassengerData()
    _renderSummary()
    _showScreen(5)
    _updateFooterBtn(false)
  }

  function _goToStep6() {
    _ensureReserva()
      .then(function () {
        _showScreen(6)
        _setText('step6Total', _formatPYG(STATE.total_pyg))
        busVposSavedCardChange()
        busCheckStep6Valid()
      })
      .catch(function () {
        alert('No se pudo preparar la reserva para el pago. Intenta nuevamente.')
      })
  }

  function _renderSummary() {
    _setText('summaryRuta', STATE.origen.nombre + ' -> ' + STATE.destino.nombre)
    _setText('summaryFecha', _formatDate(STATE.fecha_salida))
    _setText('summaryServicio', STATE.servicio.nombre || '-')
    _setText('summaryHorario', (STATE.servicio.hora_salida || '-') + ' -> ' + (STATE.servicio.hora_llegada || '-'))
    _setText('summaryAsientos', STATE.asientos.map(function (a) { return _seatLabel(a) }).join(', '))

    var paxEl = document.getElementById('summaryPassengersList')
    if (paxEl) {
      paxEl.innerHTML = STATE.pasajeros.map(function (p, i) {
        return '<div class="bus-summary-row"><span class="bus-summary-row__label">Pasajero ' + (i + 1) + '</span>' +
          '<span class="bus-summary-row__value">' + _esc(p.nombres + ' ' + p.apellidos) + '</span></div>'
      }).join('')
    }

    var priceEl = document.getElementById('summaryPriceRows')
    if (priceEl) {
      priceEl.innerHTML = STATE.asientos.map(function (a, i) {
        return '<div class="bus-summary-row"><span class="bus-summary-row__label">Asiento ' + _seatLabel(a) + ' (Pasajero ' + (i + 1) + ')</span>' +
          '<span class="bus-summary-row__value">' + _formatPYG(STATE.servicio.precio_pyg || 0) + '</span></div>'
      }).join('')
    }

    _setText('summaryTotal', _formatPYG(STATE.total_pyg))
  }

  /* -- Paso 6: VPOS simulado --------------------------------- */

  function _ensureReserva() {
    if (STATE.reserva_id) return Promise.resolve(STATE.reserva_id)

    var payload = {
      ci_whatsapp: STATE.ci_whatsapp,
      nombre: STATE.nombre,
      origen_id: STATE.origen.id,
      destino_id: STATE.destino.id,
      fecha_salida: STATE.fecha_salida,
      fecha_regreso: STATE.fecha_regreso,
      servicio_id: STATE.servicio.id,
      asientos: STATE.asientos.map(function (a) { return { numero: a.numero, planta: a.planta } }),
      pasajeros: STATE.pasajeros,
      email: STATE.email,
      total_pyg: STATE.total_pyg,
    }

    return fetch('/whatsapp/webview/reserva', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(function (r) { return r.json() })
      .then(function (data) {
        STATE.reserva_id = (data.data || data).reserva_id
        return STATE.reserva_id
      })
  }

  window.busVposSavedCardChange = function () {
    var select = document.getElementById('inputSavedCard')
    var saved = select ? select.value : 'new'

    STATE.pago.tarjeta_guardada = saved

    var useNew = saved === 'new'
    var holder = document.getElementById('inputCardHolder')
    var number = document.getElementById('inputCardNumber')
    var expiry = document.getElementById('inputCardExpiry')
    var cvv = document.getElementById('inputCardCvv')

    if (holder) holder.disabled = !useNew
    if (number) number.disabled = !useNew
    if (expiry) expiry.disabled = !useNew

    if (!useNew) {
      if (saved === 'visa-1111') {
        if (holder) holder.value = 'Titular Visa'
        if (number) number.value = '**** **** **** 1111'
        if (expiry) expiry.value = '12/29'
      } else {
        if (holder) holder.value = 'Titular Mastercard'
        if (number) number.value = '**** **** **** 2222'
        if (expiry) expiry.value = '11/28'
      }
    } else {
      if (holder) holder.value = ''
      if (number) number.value = ''
      if (expiry) expiry.value = ''
    }

    if (cvv) cvv.value = ''
    busCheckStep6Valid()
  }

  window.busCardNumberInput = function (el) {
    var digits = (el.value || '').replace(/\D/g, '').slice(0, 16)
    var groups = digits.match(/.{1,4}/g) || []
    el.value = groups.join(' ')
    busCheckStep6Valid()
  }

  window.busCardExpiryInput = function (el) {
    var digits = (el.value || '').replace(/\D/g, '').slice(0, 4)
    if (digits.length > 2) el.value = digits.slice(0, 2) + '/' + digits.slice(2)
    else el.value = digits
    busCheckStep6Valid()
  }

  window.busCheckStep6Valid = function () {
    var saved = document.getElementById('inputSavedCard')
    var type = document.getElementById('inputCardType')
    var installments = document.getElementById('inputInstallments')
    var holder = document.getElementById('inputCardHolder')
    var number = document.getElementById('inputCardNumber')
    var expiry = document.getElementById('inputCardExpiry')
    var cvv = document.getElementById('inputCardCvv')

    var savedValue = saved ? saved.value : 'new'
    var isNew = savedValue === 'new'

    STATE.pago.tarjeta_guardada = savedValue
    STATE.pago.tipo = type ? type.value : 'credito'
    STATE.pago.cuotas = parseInt(installments ? installments.value : '1', 10)
    STATE.pago.titular = holder ? holder.value.trim() : ''
    STATE.pago.nro_tarjeta = number ? (number.value || '').replace(/\s/g, '') : ''
    STATE.pago.vencimiento = expiry ? expiry.value.trim() : ''
    STATE.pago.cvv = cvv ? cvv.value.trim() : ''

    var ok = !!STATE.pago.cvv && /^[0-9]{3,4}$/.test(STATE.pago.cvv)

    if (isNew) {
      ok = ok &&
        !!STATE.pago.titular &&
        /^[0-9]{16}$/.test(STATE.pago.nro_tarjeta) &&
        /^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(STATE.pago.vencimiento)
    }

    _updateFooterBtn(!ok)
  }

  function _confirmarPagoVpos() {
    var btn = document.getElementById('btnNext')
    if (btn) { btn.classList.add('bus-btn--loading'); btn.disabled = true }
    _setText('btnNextLabel', 'Procesando pago...')

    busCheckStep6Valid()

    fetch('/whatsapp/webview/confirmar-pago-vpos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reserva_id: STATE.reserva_id,
        tarjeta_guardada: STATE.pago.tarjeta_guardada,
        tipo: STATE.pago.tipo,
        cuotas: STATE.pago.cuotas,
        titular: STATE.pago.titular,
        nro_tarjeta: STATE.pago.nro_tarjeta,
        vencimiento: STATE.pago.vencimiento,
        cvv: STATE.pago.cvv,
      }),
    })
      .then(function (r) {
        if (!r.ok) throw new Error('No se pudo confirmar el pago')
        return r.json()
      })
      .then(function (data) {
        return _sendWebViewCallback(true, {
          reservaId: STATE.reserva_id,
          paymentId: (data.data || data).auth_code || STATE.reserva_id,
          status: 'completed',
          amount: STATE.total_pyg,
          route: {
            origen: STATE.origen.nombre,
            destino: STATE.destino.nombre,
          },
          seats: STATE.asientos.map(function (a) { return _seatLabel(a) }),
        })
      })
      .then(function () {
        _showConfirmation(STATE.reserva_id)
      })
      .catch(function () {
        _sendWebViewCallback(false, {
          reservaId: STATE.reserva_id,
          status: 'failed',
          amount: STATE.total_pyg,
        })
        if (btn) { btn.classList.remove('bus-btn--loading'); btn.disabled = false }
        _setText('btnNextLabel', STEP_LABELS[6])
        alert('No se pudo procesar el pago. Verifica los datos de la tarjeta.')
      })
  }

  /* Paso 7: Confirmacion */

  function _showConfirmation(reservaId) {
    STATE.reserva_id = reservaId
    _setText('confirmationNumber', reservaId)

    var el = document.getElementById('confirmationSummary')
    if (el) {
      el.innerHTML =
        '<strong>' + _esc(STATE.origen.nombre) + ' -> ' + _esc(STATE.destino.nombre) + '</strong><br>' +
        _esc(_formatDate(STATE.fecha_salida)) + '<br>' +
        _esc(STATE.servicio.nombre || '') + ' - ' + _esc(STATE.servicio.hora_salida || '') + '<br>' +
        'Asientos: ' + STATE.asientos.map(function (a) { return _seatLabel(a) }).join(', ')
    }

    _showScreen(7)
    _setText('btnNextLabel', 'Abrir WhatsApp')
    _updateFooterBtn(false)

    setTimeout(function () {
      busVolverWhatsApp()
    }, 1200)
  }

  window.busVolverWhatsApp = function () {
    var phone = (STATE.ci_whatsapp || '595994647143').replace(/\D/g, '')
    window.location.href = 'https://wa.me/' + phone
  }

  /* Si la pagina carga con ?reserva_id en la URL (redirect desde Bancard) */
  ;(function () {
    var params = new URLSearchParams(window.location.search)
    var rid = params.get('reserva_id')
    var estado = params.get('estado')
    if (rid && estado === 'pagado') {
      document.addEventListener('DOMContentLoaded', function () {
        _showConfirmation(rid)
      })
    }
  })()

  /* Utilidades */

  function _setText(id, txt) {
    var el = document.getElementById(id)
    if (el) el.textContent = txt || ''
  }

  function _setHidden(id, hidden) {
    var el = document.getElementById(id)
    if (!el) return
    if (hidden) el.classList.add('bus-hidden')
    else el.classList.remove('bus-hidden')
  }

  function _setLoading(id, show) {
    var el = document.getElementById(id)
    if (!el) return
    if (show) el.classList.remove('bus-hidden')
    else el.classList.add('bus-hidden')
  }

  function _formatPYG(n) {
    if (!n && n !== 0) return '-'
    return 'Gs. ' + Math.round(n).toLocaleString('es-PY')
  }

  function _formatDate(d) {
    if (!d) return '-'
    var parts = d.split('-')
    if (parts.length < 3) return d
    return parts[2] + '/' + parts[1] + '/' + parts[0]
  }

  function _esc(s) {
    if (!s) return ''
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  function _validEmail(e) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
  }

  function _sendWebViewCallback(success, data) {
    if (!WEBVIEW_CALLBACK_URL || !STATE.execution_id) return Promise.resolve()
    if (STATE.webview_callback_sent && success) return Promise.resolve()

    return fetch(WEBVIEW_CALLBACK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        executionId: STATE.execution_id,
        success: !!success,
        data: data || {},
      }),
    })
      .then(function (r) {
        if (!r.ok) throw new Error('Callback rechazado')
        if (success) STATE.webview_callback_sent = true
      })
      .catch(function (error) {
        console.error('Error enviando callback del WebView', error)
      })
  }

  function _installButtonClickLock() {
    document.addEventListener('click', function (event) {
      var btn = event.target.closest('.bus-btn, .bus-counter__btn')
      if (!btn || btn.disabled) return
      if (btn.classList.contains('bus-btn--busy') || btn.classList.contains('bus-counter__btn--busy')) return

      var busyClass = btn.classList.contains('bus-counter__btn') ? 'bus-counter__btn--busy' : 'bus-btn--busy'
      window.setTimeout(function () {
        btn.classList.add(busyClass)
        btn.disabled = true

        window.setTimeout(function () {
          if (!btn.classList.contains('bus-btn--loading')) {
            btn.disabled = false
          }
          btn.classList.remove(busyClass)
        }, 450)
      }, 0)
    })
  }

  function _seatKey(numero, planta) {
    return String(planta) + '-' + String(numero)
  }

  function _seatLabel(asiento) {
    if (!asiento) return ''
    var pref = asiento.planta === 'alta' ? 'PA' : 'PB'
    return pref + '-' + String(asiento.numero).padStart(2, '0')
  }

})()

