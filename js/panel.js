/**
 * Admin Dashboard Panel Logic - Ezequiel Service
 */

const auth = firebase.auth();
const db = firebase.firestore();

// ============================================================================
// MODAL / TOAST VISUAL PERSONALIZADO Y PROTECCIÓN DE DOBLE CLIC
// ============================================================================
function mostrarAlertaCustom(mensaje, tipo = null, titulo = null) {
  return new Promise((resolve) => {
    let overlay = document.getElementById('customAlertOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'customAlertOverlay';
      overlay.className = 'custom-alert-overlay';
      overlay.innerHTML = `
        <div class="custom-alert-card" id="customAlertCard">
          <div class="custom-alert-icon-container" id="customAlertIconContainer">
            <div class="custom-alert-icon" id="customAlertIcon"></div>
          </div>
          <h3 class="custom-alert-title" id="customAlertTitle">Notificación</h3>
          <div class="custom-alert-message" id="customAlertMessage"></div>
          <button type="button" class="custom-alert-btn" id="customAlertBtn">Aceptar</button>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    const card = document.getElementById('customAlertCard');
    const iconEl = document.getElementById('customAlertIcon');
    const titleEl = document.getElementById('customAlertTitle');
    const msgEl = document.getElementById('customAlertMessage');
    const btnEl = document.getElementById('customAlertBtn');

    const strMsg = String(mensaje || '');

    if (!tipo) {
      if (strMsg.startsWith('✅') || strMsg.toLowerCase().includes('éxito') || strMsg.toLowerCase().includes('correcto') || strMsg.toLowerCase().includes('guardad') || strMsg.toLowerCase().includes('restaurad')) {
        tipo = 'exito';
      } else if (strMsg.startsWith('⚠️') || strMsg.toLowerCase().includes('atención') || strMsg.toLowerCase().includes('por favor') || strMsg.toLowerCase().includes('denegado') || strMsg.toLowerCase().includes('requerid')) {
        tipo = 'advertencia';
      } else if (strMsg.startsWith('❌') || strMsg.toLowerCase().includes('error') || strMsg.toLowerCase().includes('falló') || strMsg.toLowerCase().includes('incorrecto') || strMsg.toLowerCase().includes('suspendid')) {
        tipo = 'error';
      } else {
        tipo = 'info';
      }
    }

    card.className = `custom-alert-card alert-${tipo}`;

    let defaultTitle = 'Notificación';
    let iconSymbol = 'ℹ️';

    if (tipo === 'exito') {
      defaultTitle = '¡Operación Exitosa!';
      iconSymbol = '✅';
    } else if (tipo === 'advertencia') {
      defaultTitle = 'Atención';
      iconSymbol = '⚠️';
    } else if (tipo === 'error') {
      defaultTitle = 'Error';
      iconSymbol = '❌';
    } else if (tipo === 'info') {
      defaultTitle = 'Información';
      iconSymbol = 'ℹ️';
    }

    titleEl.textContent = titulo || defaultTitle;

    let cleanMessage = strMsg;
    if (cleanMessage.startsWith('✅') || cleanMessage.startsWith('⚠️') || cleanMessage.startsWith('❌') || cleanMessage.startsWith('ℹ️')) {
      cleanMessage = cleanMessage.substring(2).trim();
    } else if (cleanMessage.startsWith('📧')) {
      iconSymbol = '📧';
      cleanMessage = cleanMessage.substring(1).trim();
    }

    iconEl.textContent = iconSymbol;
    msgEl.textContent = cleanMessage;

    overlay.style.display = 'flex';

    function cerrar() {
      overlay.style.display = 'none';
      btnEl.removeEventListener('click', onAccept);
      document.removeEventListener('keydown', onKeyDown);
      resolve(true);
    }

    function onAccept() {
      cerrar();
    }

    function onKeyDown(e) {
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        cerrar();
      }
    }

    btnEl.addEventListener('click', onAccept);
    document.addEventListener('keydown', onKeyDown);
    setTimeout(() => { if (btnEl) btnEl.focus(); }, 50);
  });
}

window.mostrarAlertaCustom = mostrarAlertaCustom;
window.alert = function(msg) {
  return mostrarAlertaCustom(msg);
};

async function ejecutarConCarga(boton, asyncFn, textoCargando = "Guardando...") {
  let btnEl = null;
  if (typeof boton === 'string') {
    btnEl = document.getElementById(boton);
  } else if (boton && boton.nodeType === 1) {
    btnEl = boton;
  } else if (boton && boton.target) {
    btnEl = boton.target;
    if (btnEl.tagName !== 'BUTTON' && btnEl.tagName !== 'INPUT') {
      btnEl = btnEl.closest('button') || btnEl.querySelector('button[type="submit"]') || btnEl;
    }
  }

  if (btnEl && (btnEl.disabled || btnEl.dataset.cargando === "true")) {
    return;
  }

  let originalText = '';
  let originalDisabled = false;
  let originalPointerEvents = '';

  if (btnEl) {
    btnEl.dataset.cargando = "true";
    originalText = btnEl.innerHTML;
    originalDisabled = btnEl.disabled;
    originalPointerEvents = btnEl.style.pointerEvents;
    btnEl.disabled = true;
    btnEl.style.pointerEvents = 'none';
    const escText = (window.meEsc || window.escapeHTML || (x => x))(textoCargando);
    btnEl.innerHTML = `<span style="display:inline-block; width:14px; height:14px; border:2px solid currentColor; border-right-color:transparent; border-radius:50%; animation: spinAlert 0.75s linear infinite; vertical-align:middle; margin-right:6px;"></span> ${escText}`;
  }

  try {
    return await asyncFn();
  } finally {
    if (btnEl) {
      delete btnEl.dataset.cargando;
      btnEl.disabled = originalDisabled;
      btnEl.style.pointerEvents = originalPointerEvents;
      btnEl.innerHTML = originalText;
    }
  }
}
window.ejecutarConCarga = ejecutarConCarga;

/**
 * Obtiene la fecha en formato YYYY-MM-DD usando la zona horaria local de Argentina
 * (America/Argentina/Buenos_Aires) para evitar desfasajes por UTC después de las 21:00 hs.
 */
function obtenerFechaHoyLocal(fecha = new Date()) {
  try {
    const d = (fecha instanceof Date && !isNaN(fecha.getTime())) ? fecha : new Date(fecha);
    const parts = new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(d);
    let year = '', month = '', day = '';
    for (const p of parts) {
      if (p.type === 'year') year = p.value;
      if (p.type === 'month') month = p.value;
      if (p.type === 'day') day = p.value;
    }
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch (e) {}
  const d = (fecha instanceof Date && !isNaN(fecha.getTime())) ? fecha : new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
window.obtenerFechaHoyLocal = obtenerFechaHoyLocal;

// ============================================================================
// DEFINICIÓN DE CATEGORÍAS Y CHECKLIST GRANULAR DE PERMISOS (9 CATEGORÍAS)
// ============================================================================
// ============================================================================
// DEFINICIÓN DE CATEGORÍAS Y CHECKLIST GRANULAR DE PERMISOS (9 CATEGORÍAS)
// ============================================================================
const CATEGORIAS_PERMISOS = [
  {
    id: "cat_ordenes",
    titulo: "Órdenes de Taller y Campo",
    icono: "📋",
    permisos: [
      { key: "ordenes_ver", label: "Ver listado y detalles de órdenes" },
      { key: "ordenes_crear", label: "Crear nuevas órdenes de ingreso" },
      { key: "ordenes_editar", label: "Editar órdenes de ingreso existentes" },
      { key: "ordenes_eliminar", label: "Enviar órdenes a la papelera / eliminar" },
      { key: "ordenes_cambiar_estado", label: "Cambiar estados de órdenes" },
      { key: "ordenes_vista_calle", label: "Acceso a Vista Calle / Ruta de técnicos" }
    ]
  },
  {
    id: "cat_presupuestos",
    titulo: "Presupuestos y Precios",
    icono: "💰",
    permisos: [
      { key: "presupuestos_ver", label: "Ver presupuestos y diagnósticos" },
      { key: "presupuestos_crear", label: "Diagnosticar y cargar presupuestos" },
      { key: "presupuestos_ver_columna_montos", label: "Ver columna de montos/presupuestos en tablas" },
      { key: "presupuestos_descuento_exceder", label: "Superar tope de descuento permitido" }
    ]
  },
  {
    id: "cat_clientes",
    titulo: "Clientes y Contacto",
    icono: "👤",
    permisos: [
      { key: "clientes_ver", label: "Ver datos de clientes" },
      { key: "clientes_ver_telefonos", label: "Ver números de teléfono completos" },
      { key: "clientes_historial", label: "Consultar historial completo de reparaciones" }
    ]
  },
  {
    id: "cat_documentos",
    titulo: "Documentación y Remitos",
    icono: "📄",
    permisos: [
      { key: "docs_imprimir_remito", label: "Generar e imprimir remitos de ingreso/entrega" },
      { key: "docs_firmar", label: "Capturar firmas digitales de conformidad" },
      { key: "docs_peritajes_seguros", label: "Confeccionar e imprimir informes para aseguradoras" }
    ]
  },
  {
    id: "cat_facturacion",
    titulo: "Facturación Electrónica ARCA",
    icono: "🧾",
    permisos: [
      { key: "arca_ver_tab", label: "Acceder a sección Facturación ARCA" },
      { key: "arca_emitir_factura", label: "Emitir Factura C en ARCA" },
      { key: "arca_emitir_nota_credito", label: "Emitir Nota de Crédito C en ARCA" },
      { key: "arca_configurar", label: "Configurar credenciales ARCA" }
    ]
  },
  {
    id: "cat_caja",
    titulo: "Cobranzas y Caja",
    icono: "💵",
    permisos: [
      { key: "caja_ver_tab", label: "Acceder al módulo Control de Caja" },
      { key: "caja_registrar_cobro", label: "Registrar cobro en caja diaria" },
      { key: "caja_ver_totales", label: "Ver totales recaudados y desglose por medios de pago" },
      { key: "caja_aseguradoras", label: "Gestionar facturación y cobranzas de aseguradoras" }
    ]
  },
  {
    id: "cat_stock",
    titulo: "Repuestos y Stock",
    icono: "📦",
    permisos: [
      { key: "stock_ver_tab", label: "Acceder a Inventario / Stock" },
      { key: "stock_agregar", label: "Agregar o modificar repuestos" },
      { key: "stock_eliminar", label: "Eliminar repuestos del inventario" }
    ]
  },
  {
    id: "cat_reportes",
    titulo: "Reportes y Exportaciones",
    icono: "📊",
    permisos: [
      { key: "reportes_exportar_excel", label: "Exportar listados de órdenes a Excel" },
      { key: "reportes_metricas_mapa", label: "Acceder a Métricas del Negocio & Mapa" },
      { key: "reportes_ver_kpis", label: "Ver indicadores clave (KPIs de caja y rendimiento)" }
    ]
  },
  {
    id: "cat_admin",
    titulo: "Administración y Auditoría",
    icono: "⚙️",
    permisos: [
      { key: "admin_ver_usuarios", label: "Acceder a sección Usuarios & Bitácora" },
      { key: "admin_gestion_usuarios", label: "Crear, editar, suspender y asignar permisos de usuarios" },
      { key: "admin_auditoria", label: "Ver Log de Auditoría" },
      { key: "admin_configuracion", label: "Acceder a Configuración del Taller y Remitos" },
      { key: "admin_papelera", label: "Restaurar u orquestar órdenes desde la papelera" }
    ]
  }
];

const actionCodeSettings = {
  url: 'https://ezequielservice.com/reset.html',
  handleCodeInApp: true
};

const PLANTILLAS_RAPIDAS = {
  "Administrador Total": {
    rol: "Administrador",
    restricciones: { topeDescuento: 100, topeFacturacion: 999999999, ocultarTelefonos: false },
    permisos: "ALL"
  },
  "Técnico de Taller": {
    rol: "Técnico de Taller",
    restricciones: { topeDescuento: 10, topeFacturacion: 200000, ocultarTelefonos: false },
    permisos: [
      "ordenes_ver", "ordenes_crear", "ordenes_editar", "ordenes_cambiar_estado",
      "presupuestos_ver", "presupuestos_crear", "presupuestos_ver_columna_montos",
      "clientes_ver", "clientes_ver_telefonos", "clientes_historial",
      "docs_imprimir_remito", "docs_firmar", "docs_peritajes_seguros",
      "stock_ver_tab", "stock_agregar"
    ]
  },
  "Técnico de Calle": {
    rol: "Técnico de Calle",
    restricciones: { topeDescuento: 5, topeFacturacion: 100000, ocultarTelefonos: false },
    permisos: [
      "ordenes_ver", "ordenes_crear", "ordenes_editar", "ordenes_cambiar_estado", "ordenes_vista_calle",
      "presupuestos_ver", "presupuestos_crear",
      "clientes_ver", "clientes_ver_telefonos", "clientes_historial",
      "docs_imprimir_remito", "docs_firmar"
    ]
  },
  "Recepción / Administrativo": {
    rol: "Recepción / Administrativo",
    restricciones: { topeDescuento: 15, topeFacturacion: 500000, ocultarTelefonos: false },
    permisos: [
      "ordenes_ver", "ordenes_crear", "ordenes_editar", "ordenes_cambiar_estado",
      "presupuestos_ver", "presupuestos_ver_columna_montos",
      "clientes_ver", "clientes_ver_telefonos", "clientes_historial",
      "docs_imprimir_remito", "docs_firmar",
      "arca_ver_tab", "arca_emitir_factura",
      "caja_ver_tab", "caja_registrar_cobro", "caja_ver_totales",
      "stock_ver_tab",
      "reportes_exportar_excel"
    ]
  },
  "Contador Solo Lectura": {
    rol: "Contador Solo Lectura",
    restricciones: { topeDescuento: 0, topeFacturacion: 0, ocultarTelefonos: true },
    permisos: [
      "ordenes_ver", "presupuestos_ver", "presupuestos_ver_columna_montos",
      "arca_ver_tab", "caja_ver_tab", "caja_ver_totales", "caja_aseguradoras",
      "reportes_exportar_excel", "reportes_metricas_mapa", "reportes_ver_kpis"
    ]
  }
};


let desuscribirOrdenes = null;
let desuscribirMetricasWeb = null;
let desuscribirLogs = null;
let desuscribirAuditoria = null;
let desuscribirUsuarios = null;
let desuscribirStock = null;
let arcaListenerUnsubscribe = null;

function cancelarSuscripcionesFirestore() {
  if (desuscribirOrdenes) { desuscribirOrdenes(); desuscribirOrdenes = null; }
  if (desuscribirMetricasWeb) { desuscribirMetricasWeb(); desuscribirMetricasWeb = null; }
  if (desuscribirLogs) { desuscribirLogs(); desuscribirLogs = null; }
  if (desuscribirAuditoria) { desuscribirAuditoria(); desuscribirAuditoria = null; }
  if (desuscribirUsuarios) { desuscribirUsuarios(); desuscribirUsuarios = null; }
  if (desuscribirStock) { desuscribirStock(); desuscribirStock = null; }
  if (arcaListenerUnsubscribe) { arcaListenerUnsubscribe(); arcaListenerUnsubscribe = null; }
}
window.cancelarSuscripcionesFirestore = cancelarSuscripcionesFirestore;

let todasesOrdenes = [];
let todosUsuarios = [];
let todosRepuestos = [];
let arrayFotosEvidencia = [];

let configTaller = {
  nombre: "EZEQUIEL SERVICE",
  subtitulo: "SERVICIO TÉCNICO ESPECIALIZADO",
  direccion: "Calle 155 N.º 1820 (e/ 69 y 70), Los Hornos, La Plata",
  telefono: "+54 9 221 695-6480",
  horario: "Lunes a Viernes de 9:00 a 17:00 hs",
  web: "ezequielservice.com",
  clausulaIngreso: "El cliente entrega el equipo para diagnóstico. Una vez comunicado el presupuesto, dispone de un plazo máximo e improrrogable de 90 DÍAS CORRIDOS para aprobar o retirar.",
  clausulaSalida: "GARANTÍA ESCRITA OFICIAL DE 90 DÍAS sobre la mano de obra y componentes reemplazados."
};

let usuarioActualDoc = { email: "", nombre: "", rol: "Técnico de Taller", activo: true, permisos: {} };
let currentOrdenId = null;
let ordenEnResolucionId = null;
let ordenEnEntrega = null;
let ordenAdminCorregir = null;
let firmaActualDataUrl = "";
let firmaSalidaActualDataUrl = "";
let tipoFirmaActiva = "INGRESO";

let columnaOrdenActual = 'fecha';
let ordenAscendente = false;
let ordenesFiltradasActuales = [];
let paginaActual = 1;

const escaparHTML = window.escapeHTML || escapeHTML;

function tienePermiso(clave) {
  if (!usuarioActualDoc) return false;
  if (usuarioActualDoc.email === 'info@ezequielservice.com') return true;

  if (usuarioActualDoc.permisos && usuarioActualDoc.permisos[clave] !== undefined) {
    return !!usuarioActualDoc.permisos[clave];
  }

  const rol = (usuarioActualDoc.rol || '').toLowerCase();
  if (rol === 'admin' || rol === 'administrador' || rol === 'administrador total') return true;

  return false;
}
window.tienePermiso = tienePermiso;

function aplicarPermisosUI() {
  const mapMenuPermisos = {
    'menuItemIngresos': 'ordenes_ver',
    'menuItemDiagnostico': 'presupuestos_crear',
    'menuItemAseguradoras': 'docs_peritajes_seguros',
    'menuItemEstadisticas': 'caja_ver_tab',
    'menuItemMetricasWeb': 'reportes_metricas_mapa',
    'menuItemStock': 'stock_ver_tab',
    'menuItemFacturacionArca': 'arca_ver_tab',
    'menuItemConfiguracion': 'admin_configuracion',
    'menuItemUsuarios': 'admin_ver_usuarios'
  };

  for (const [id, permKey] of Object.entries(mapMenuPermisos)) {
    const el = document.getElementById(id);
    if (el) {
      el.style.display = tienePermiso(permKey) ? 'flex' : 'none';
    }
  }

  const btnExcel = document.getElementById('btnExportarExcel');
  if (btnExcel) {
    btnExcel.style.display = tienePermiso('reportes_exportar_excel') ? 'inline-flex' : 'none';
  }

  const thPresupuesto = document.getElementById('thPresupuestoCol');
  if (thPresupuesto) {
    thPresupuesto.style.display = tienePermiso('presupuestos_ver_columna_montos') ? '' : 'none';
  }

  const btnArcaFactura = document.getElementById('btnArcaEmitirFactura');
  if (btnArcaFactura) {
    btnArcaFactura.style.display = tienePermiso('arca_emitir_factura') ? 'inline-flex' : 'none';
  }
  const btnArcaNotaCredito = document.getElementById('btnArcaEmitirNotaCredito');
  if (btnArcaNotaCredito) {
    btnArcaNotaCredito.style.display = tienePermiso('arca_emitir_nota_credito') ? 'inline-flex' : 'none';
  }

  const btnSubtabAuditoria = document.getElementById('btnSubtabUsuariosAuditoria');
  if (btnSubtabAuditoria) {
    const tieneAuditoria = tienePermiso('admin_auditoria');
    btnSubtabAuditoria.style.display = tieneAuditoria ? 'inline-block' : 'none';
    if (tieneAuditoria && typeof escucharAuditoria === 'function') {
      escucharAuditoria();
    }
  }

  if (typeof renderTabla === 'function' && todasesOrdenes && todasesOrdenes.length > 0) {
    renderTabla(ordenesFiltradasActuales.length > 0 ? ordenesFiltradasActuales : todasesOrdenes);
  }
}
window.aplicarPermisosUI = aplicarPermisosUI;

function cerrarModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.style.display = 'none';
}

function toggleMenuMobile() {
  const menu = document.getElementById('mobileMenu') || document.querySelector('sidebar .menu');
  if (menu) {
    menu.classList.toggle('open');
  }
}

function toggleMobileMenu() {
  toggleMenuMobile();
}

function cambiarTab(tabId, el) {
  const mapTabPermiso = {
    'tabUsuarios': 'admin_ver_usuarios',
    'tabConfiguracion': 'admin_configuracion',
    'tabFacturacionArca': 'arca_ver_tab',
    'tabEstadisticas': 'caja_ver_tab',
    'tabStock': 'stock_ver_tab',
    'tabMetricasWeb': 'reportes_metricas_mapa',
    'tabAseguradoras': 'docs_peritajes_seguros',
    'tabDiagnostico': 'presupuestos_crear',
    'tabIngresos': 'ordenes_ver'
  };

  const permRequerido = mapTabPermiso[tabId];
  if (permRequerido && !tienePermiso(permRequerido)) {
    return alert("⚠️ Acceso denegado: No tienes permisos suficientes para ingresar a esta sección.");
  }

  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));

  const target = document.getElementById(tabId);
  if (target) target.classList.add('active');
  if (el) el.classList.add('active');

  if (tabId === 'tabConfiguracion') {
    cargarConfiguracionTaller();
    cargarDatosFiscalesArca();
    renderPapeleraOrdenes();
  } else if (tabId === 'tabFacturacionArca') {
    cargarFacturacionArca();
  }

  const menu = document.getElementById('mobileMenu') || document.querySelector('sidebar .menu');
  if (menu) {
    menu.classList.remove('open');
  }
}

// Tema Día / Oscuro Management
function obtenerTemaActual() {
  const temaGuardado = localStorage.getItem('ezequiel_panel_theme');
  if (temaGuardado) {
    return temaGuardado;
  }
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function aplicarTemaGuardado() {
  const temaActual = obtenerTemaActual();
  document.documentElement.setAttribute('data-theme', temaActual);
  actualizarBotonTema(temaActual);
  actualizarLogos(temaActual);
}
function toggleLoginPasswordVisibility() {
  const passInput = document.getElementById('loginPassword');
  const eyeIcon = document.getElementById('eyeIcon');
  if (!passInput) return;
  if (passInput.type === 'password') {
    passInput.type = 'text';
    if (eyeIcon) eyeIcon.textContent = '🙈';
  } else {
    passInput.type = 'password';
    if (eyeIcon) eyeIcon.textContent = '👁️';
  }
}
window.toggleLoginPasswordVisibility = toggleLoginPasswordVisibility;

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('ezequiel_panel_theme', newTheme);
  actualizarBotonTema(newTheme);
  actualizarLogos(newTheme);
}

function actualizarBotonTema(tema) {
  const themeBtn = document.getElementById('btnThemeToggle');
  const themeIcon = document.getElementById('themeToggleIcon');
  const themeText = document.getElementById('themeToggleText');

  const esDark = tema === 'dark';
  if (themeIcon) themeIcon.textContent = esDark ? '☀️' : '🌙';
  if (themeText) themeText.textContent = esDark ? 'Modo Día' : 'Modo Oscuro';
  if (themeBtn) {
    themeBtn.setAttribute('title', esDark ? 'Cambiar a Modo Día' : 'Cambiar a Modo Oscuro');
  }

  const loginThemeIcon = document.getElementById('loginThemeToggleIcon');
  const loginThemeBtn = document.getElementById('btnLoginThemeToggle');
  if (loginThemeIcon) loginThemeIcon.textContent = esDark ? '☀️' : '🌙';
  if (loginThemeBtn) loginThemeBtn.setAttribute('title', esDark ? 'Cambiar a Modo Día' : 'Cambiar a Modo Oscuro');
}

function actualizarLogos(tema) {
  const esDark = tema === 'dark';
  const logoSrc = esDark ? 'logo.png' : 'favicon.png';

  const loginLogo = document.getElementById('loginLogo') || document.querySelector('#loginScreen .login-card img');
  if (loginLogo) {
    loginLogo.src = logoSrc;
  }

  const sidebarLogo = document.getElementById('sidebarLogo') || document.querySelector('.sidebar-brand img');
  if (sidebarLogo) {
    sidebarLogo.src = logoSrc;
  }
}

// Escuchar cambios del tema del sistema si no se ha guardado una preferencia en localStorage
if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!localStorage.getItem('ezequiel_panel_theme')) {
      const newTheme = e.matches ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', newTheme);
      actualizarBotonTema(newTheme);
      actualizarLogos(newTheme);
    }
  });
}

window.toggleTheme = toggleTheme;
window.aplicarTemaGuardado = aplicarTemaGuardado;
window.actualizarBotonTema = actualizarBotonTema;
window.actualizarLogos = actualizarLogos;
window.obtenerTemaActual = obtenerTemaActual;

// Aplicar el tema guardado de inmediato al parsear JS
aplicarTemaGuardado();

// DOMContentLoaded Initializations
window.addEventListener('DOMContentLoaded', () => {
  aplicarTemaGuardado();
  establecerRangoCaja('HOY');
  if (typeof onConceptoArcaChange === 'function') {
    onConceptoArcaChange();
  }
  sincronizarOpcionesEvaluacion();
});

// Auth state listener
auth.onAuthStateChanged(async (user) => {
  if (user) {
    try {
      const uid = user.uid;
      const emailDoc = user.email.toLowerCase().trim();

      let uDoc = await db.collection("usuarios").doc(uid).get();
      if (!uDoc.exists) {
        uDoc = await db.collection("usuarios").doc(emailDoc).get();
      }

      if (uDoc.exists) {
        usuarioActualDoc = { id: uDoc.id, ...uDoc.data() };
      } else {
        if (emailDoc === 'info@ezequielservice.com') {
          const todosPermisosTrue = {};
          CATEGORIAS_PERMISOS.forEach(cat => {
            cat.permisos.forEach(p => {
              todosPermisosTrue[p.key] = true;
            });
          });
          usuarioActualDoc = {
            id: uid,
            uid: uid,
            email: "info@ezequielservice.com",
            nombre: "Administrador Principal",
            rol: "Administrador",
            activo: true,
            permisos: todosPermisosTrue,
            restricciones: { topeDescuento: 100, topeFacturacion: 999999999, ocultarTelefonos: false },
            fechaCreacion: new Date().toISOString(),
            ultimoAcceso: new Date().toISOString()
          };
          await db.collection("usuarios").doc(uid).set(usuarioActualDoc);
        } else {
          usuarioActualDoc = {
            id: uid,
            uid: uid,
            email: user.email,
            nombre: (emailDoc.split('@')[0]).toUpperCase(),
            rol: "Técnico de Taller",
            activo: true,
            permisos: {},
            restricciones: { topeDescuento: 10, topeFacturacion: 200000, ocultarTelefonos: false },
            fechaCreacion: new Date().toISOString(),
            ultimoAcceso: new Date().toISOString()
          };
          await db.collection("usuarios").doc(uid).set(usuarioActualDoc).catch(() => {});
        }
      }

      // Suspension check: if activo === false
      if (usuarioActualDoc.activo === false || usuarioActualDoc.activo === "false") {
        cancelarSuscripcionesFirestore();
        await auth.signOut();
        alert("Tu cuenta se encuentra suspendida.");
        const loginScreen = document.getElementById('loginScreen');
        const panelContainer = document.getElementById('panelContainer');
        if (panelContainer) panelContainer.style.display = 'none';
        if (loginScreen) loginScreen.style.display = 'flex';
        return;
      }

      // Update ultimoAcceso timestamp
      const docRefId = usuarioActualDoc.id || uid;
      db.collection("usuarios").doc(docRefId).update({
        ultimoAcceso: new Date().toISOString()
      }).catch(() => {});

      actualizarInterfazPerfil();
      const loginScreen = document.getElementById('loginScreen');
      const panelContainer = document.getElementById('panelContainer');
      if (loginScreen) loginScreen.style.display = 'none';
      if (panelContainer) panelContainer.style.display = 'flex';

      aplicarPermisosUI();

      cargarConfiguracionTaller();
      escucharOrdenes();
      escucharStock();
      escucharUsuarios();
      if (tienePermiso('admin_ver_usuarios')) escucharLogs();
      escucharMetricasWeb();
    } catch (e) {
      console.error("Error sincronizando perfil:", e);
    }
  } else {
    cancelarSuscripcionesFirestore();
    const loginScreen = document.getElementById('loginScreen');
    const panelContainer = document.getElementById('panelContainer');
    if (panelContainer) panelContainer.style.display = 'none';
    if (loginScreen) loginScreen.style.display = 'flex';
  }
});

async function iniciarSesion(e) {
  if (e) e.preventDefault();
  const emailInput = document.getElementById('loginEmail');
  const passInput = document.getElementById('loginPassword');
  const btn = document.getElementById('btnLogin');

  if (!emailInput || !passInput) return;

  const email = emailInput.value.trim().toLowerCase();
  const pass = passInput.value;

  return ejecutarConCarga(btn || e, async () => {
    try {
      await auth.signInWithEmailAndPassword(email, pass);
      await registrarLog("LOGIN", `Acceso de ${email}`);
    } catch (err) {
      mostrarAlertaCustom("❌ Error: Correo o contraseña incorrectos.");
    }
  }, "Verificando...");
}

async function recuperarClave() {
  const emailInput = document.getElementById('loginEmail');
  let email = emailInput ? emailInput.value.trim().toLowerCase() : '';

  email = prompt("Ingresa tu correo electrónico para restablecer la contraseña:", email);
  if (email === null) return;
  email = email.trim().toLowerCase();

  if (!email || !email.includes('@')) {
    alert("⚠️ Por favor ingresa un correo electrónico válido.");
    return;
  }

  try {
    await auth.sendPasswordResetEmail(email, actionCodeSettings);
    alert(`📧 Se ha enviado un correo a ${email} para restablecer la contraseña. Revisa tu bandeja de entrada o SPAM.`);
  } catch (err) {
    console.error("Error en recuperarClave:", err);
    alert("❌ Error al enviar correo de recuperación: " + (err.message || err));
  }
}

async function cerrarSesion() {
  if (usuarioActualDoc.email) await registrarLog("LOGOUT", `Salida de ${usuarioActualDoc.email}`);
  await auth.signOut();
  usuarioActualDoc = { email: "", nombre: "", rol: "Tecnico" };
}


async function registrarLog(accion, detalle) {
  try {
    await db.collection("logs").add({
      fechaHora: new Date().toLocaleString('es-AR'),
      timestamp: firebase.firestore.FieldValue.serverTimestamp(),
      timestampOrden: Date.now(),
      createdAtMs: Date.now(),
      usuario: usuarioActualDoc.email || 'Sistema',
      accion: accion,
      detalle: detalle
    });
  } catch (e) { console.error("Error log:", e); }
}

async function cargarConfiguracionTaller() {
  if (!firebase.auth().currentUser) return;
  try {
    const snap = await db.collection("configuracion").doc("taller").get();
    if (snap.exists) {
      configTaller = { ...configTaller, ...snap.data() };
    }
    const cfgNombre = document.getElementById('cfgNombre');
    const cfgSubtitulo = document.getElementById('cfgSubtitulo');
    const cfgDireccion = document.getElementById('cfgDireccion');
    const cfgTelefono = document.getElementById('cfgTelefono');
    const cfgHorario = document.getElementById('cfgHorario');
    const cfgWeb = document.getElementById('cfgWeb');
    const cfgClausulaIngreso = document.getElementById('cfgClausulaIngreso');
    const cfgClausulaSalida = document.getElementById('cfgClausulaSalida');

    if (cfgNombre) cfgNombre.value = configTaller.nombre || "EZEQUIEL SERVICE";
    if (cfgSubtitulo) cfgSubtitulo.value = configTaller.subtitulo || "SERVICIO TÉCNICO ESPECIALIZADO";
    if (cfgDireccion) cfgDireccion.value = configTaller.direccion || "";
    if (cfgTelefono) cfgTelefono.value = configTaller.telefono || "";
    if (cfgHorario) cfgHorario.value = configTaller.horario || "";
    if (cfgWeb) cfgWeb.value = configTaller.web || "ezequielservice.com";
    if (cfgClausulaIngreso) cfgClausulaIngreso.value = configTaller.clausulaIngreso || "";
    if (cfgClausulaSalida) cfgClausulaSalida.value = configTaller.clausulaSalida || "";

    document.querySelectorAll('.lblRemitoTallerNombre').forEach(el => el.innerText = configTaller.nombre);
    document.querySelectorAll('.lblRemitoTallerContacto').forEach(el => el.innerText = `${configTaller.direccion} | ${configTaller.telefono}`);
    const cIngPrint = document.getElementById('lblClausulaIngresoPrint');
    if (cIngPrint) cIngPrint.innerHTML = `<strong>⚠️ CONDICIONES DE INGRESO:</strong><br>${escapeHTML(configTaller.clausulaIngreso)}`;
    
    await cargarTarifasSeguros();
    await cargarFirmaOficial();
    await cargarPublicacionesInstagram();
  } catch (err) {
    console.error("Error cargando configuración:", err);
  }
}

let tarifasSeguros = {
  compañias: [
    { id: 'federacion_patronal', nombre: 'Federación Patronal', razonSocial: 'FEDERACION PATRONAL SEGUROS S.A.', cuit: '30500049770', condicionIva: 'Responsable Inscripto', domicilioFiscal: 'Av. 51 N° 770, La Plata', condicionVenta: 'Otros medios de pago electrónico', rechazado: 57000, indemnizacion: 28500 },
    { id: 'la_caja', nombre: 'La Caja', razonSocial: 'LA CAJA GENERAL DE SEGUROS S.A.', cuit: '30500014098', condicionIva: 'Responsable Inscripto', domicilioFiscal: 'Fitz Roy 957, CABA', condicionVenta: 'Otros medios de pago electrónico', rechazado: 20000, indemnizacion: 30000 },
    { id: 'sancor_seguros', nombre: 'Sancor Seguros', razonSocial: 'SANCOR COOPERATIVA DE SEGUROS LIMITADA', cuit: '30500049460', condicionIva: 'Responsable Inscripto', domicilioFiscal: 'Av. Independencia 333, Sunchales', condicionVenta: 'Otros medios de pago electrónico', rechazado: 25000, indemnizacion: 30000 }
  ]
};

async function cargarTarifasSeguros() {
  try {
    const snap = await db.collection("configuracion").doc("aseguradoras").get();
    if (snap.exists && snap.data() && Array.isArray(snap.data().compañias) && snap.data().compañias.length > 0) {
      tarifasSeguros = snap.data();
    } else {
      tarifasSeguros = {
        compañias: [
          { id: 'federacion_patronal', nombre: 'Federación Patronal', razonSocial: 'FEDERACION PATRONAL SEGUROS S.A.', cuit: '30500049770', condicionIva: 'Responsable Inscripto', domicilioFiscal: 'Av. 51 N° 770, La Plata', condicionVenta: 'Otros medios de pago electrónico', rechazado: 57000, indemnizacion: 28500 },
          { id: 'la_caja', nombre: 'La Caja', razonSocial: 'LA CAJA GENERAL DE SEGUROS S.A.', cuit: '30500014098', condicionIva: 'Responsable Inscripto', domicilioFiscal: 'Fitz Roy 957, CABA', condicionVenta: 'Otros medios de pago electrónico', rechazado: 20000, indemnizacion: 30000 },
          { id: 'sancor_seguros', nombre: 'Sancor Seguros', razonSocial: 'SANCOR COOPERATIVA DE SEGUROS LIMITADA', cuit: '30500049460', condicionIva: 'Responsable Inscripto', domicilioFiscal: 'Av. Independencia 333, Sunchales', condicionVenta: 'Otros medios de pago electrónico', rechazado: 25000, indemnizacion: 30000 }
        ]
      };
      await db.collection("configuracion").doc("aseguradoras").set(tarifasSeguros);
    }
    renderTablaTarifas();
    actualizarDesplegableAseguradoras();
  } catch (err) {
    console.error("Error cargando tarifas de aseguradoras:", err);
  }
}

async function consultarCuitWorker(rawCuit) {
  const cleanCuit = String(rawCuit || '').replace(/\D/g, '');
  if (cleanCuit.length !== 11) {
    throw new Error("El CUIT debe contener exactamente 11 dígitos numéricos.");
  }
  const workerBase = (typeof arcaConfigCache !== 'undefined' && arcaConfigCache && arcaConfigCache.workerUrl && arcaConfigCache.workerUrl.trim()) 
    ? arcaConfigCache.workerUrl.trim() 
    : "https://arca-worker.ezequielservice.workers.dev";
  const cleanWorkerUrl = workerBase.replace(/\/+$/, "");
  const apiUrl = `${cleanWorkerUrl}/api/consultar-cuit?cuit=${cleanCuit}`;

  const userObj = (typeof auth !== 'undefined' && auth && auth.currentUser) ? auth.currentUser : (typeof firebase !== 'undefined' && firebase.auth ? firebase.auth().currentUser : null);
  const headers = {};
  if (userObj) {
    const token = await userObj.getIdToken();
    if (token) headers['Authorization'] = "Bearer " + token;
  }

  const resp = await fetch(apiUrl, { headers }).catch(err => {
    throw new Error(err ? (err.message || String(err)) : "Error de conexión al consultar el Worker");
  });

  if (!resp) throw new Error("No se pudo obtener respuesta del servicio CUIT");

  let apiData = null;
  try {
    apiData = await resp.json();
  } catch (e) {
    throw new Error(`Error al interpretar respuesta JSON (${resp.status})`);
  }

  if (resp.ok && apiData && apiData.ok !== false) {
    if (apiData.razonSocial || apiData.nombre) {
      return {
        razonSocial: String(apiData.razonSocial || apiData.nombre || "").toUpperCase(),
        condicionIva: parseCondicionIvaFromApi(apiData.condicionIva),
        domicilioFiscal: apiData.domicilio || apiData.domicilioFiscal || apiData.direccion || ""
      };
    } else {
      throw new Error("El padrón respondió sin Razón Social.");
    }
  } else {
    throw new Error((apiData && (apiData.error || apiData.mensaje || apiData.message)) || `HTTP ${resp.status}`);
  }
}

async function consultarCuitNuevaAseguradora() {
  const cuitInput = document.getElementById('nuevaAsegCuit');
  const rawCuit = (cuitInput ? cuitInput.value : '').replace(/\D/g, '');
  if (!rawCuit || rawCuit.length !== 11) {
    return alert("⚠️ Ingresa un N° de CUIT válido de 11 dígitos para consultar.");
  }
  try {
    const res = await consultarCuitWorker(rawCuit);
    if (res) {
      if (document.getElementById('nuevaAsegRazonSocial')) document.getElementById('nuevaAsegRazonSocial').value = res.razonSocial;
      if (document.getElementById('nuevaAsegCondicionIva')) {
        let condMapped = parseCondicionIvaFromApi(res.condicionIva);
        if (condMapped === "Monotributo") condMapped = "Responsable Monotributo";
        document.getElementById('nuevaAsegCondicionIva').value = condMapped;
      }
      if (document.getElementById('nuevaAsegDomicilioFiscal')) document.getElementById('nuevaAsegDomicilioFiscal').value = res.domicilioFiscal;
      const nomEl = document.getElementById('nuevaAsegNombre');
      if (nomEl && !nomEl.value.trim()) {
        nomEl.value = res.razonSocial;
      }
      alert(`✅ CUIT verificado en padrón: ${res.razonSocial}`);
    }
  } catch (err) {
    alert("❌ Error consultando CUIT: " + err.message);
  }
}

async function consultarCuitAseguradoraTabla(index) {
  const comp = tarifasSeguros.compañias[index];
  if (!comp) return;
  const rawCuit = (comp.cuit || '').replace(/\D/g, '');
  if (!rawCuit || rawCuit.length !== 11) {
    return alert("⚠️ Ingrese un CUIT válido de 11 dígitos en la fila de la compañía antes de consultar.");
  }
  try {
    const res = await consultarCuitWorker(rawCuit);
    if (res) {
      comp.razonSocial = res.razonSocial;
      comp.condicionIva = res.condicionIva || "Responsable Inscripto";
      comp.domicilioFiscal = res.domicilioFiscal;
      if (!comp.nombre) comp.nombre = res.razonSocial;
      renderTablaTarifas();
      alert(`✅ CUIT consultado exitosamente: ${res.razonSocial}`);
    }
  } catch (err) {
    alert("❌ Error consultando CUIT: " + err.message);
  }
}

function renderTablaTarifas() {
  const tbody = document.getElementById('tarifasSegurosTableBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  (tarifasSeguros.compañias || []).forEach((comp, idx) => {
    tbody.innerHTML += `
      <tr>
        <td style="vertical-align: top;">
          <input type="text" value="${escaparHTML(comp.nombre || '')}" placeholder="Nombre / Alias" onchange="actualizarCompaniaTarifa(${idx}, 'nombre', this.value)" style="width: 100%; font-weight: 700; padding: 0.35rem; border-radius: 6px; border: 1px solid #cbd5e1;">
        </td>
        <td style="vertical-align: top;">
          <div style="display: flex; flex-direction: column; gap: 4px;">
            <div style="display: flex; gap: 4px;">
              <input type="text" value="${escaparHTML(comp.cuit || '')}" placeholder="CUIT (11 dígitos)" onchange="actualizarCompaniaTarifa(${idx}, 'cuit', this.value)" maxlength="11" style="flex: 1; font-family: monospace; font-weight: 700; padding: 0.25rem 0.4rem; font-size: 0.8rem; border-radius: 4px; border: 1px solid #cbd5e1;">
              <button type="button" class="btn-secondary" onclick="consultarCuitAseguradoraTabla(${idx})" title="Consultar CUIT en Worker ARCA" style="padding: 0 0.4rem; font-size: 0.75rem;">🔍</button>
            </div>
            <input type="text" value="${escaparHTML(comp.razonSocial || '')}" placeholder="Razón Social Exacta" onchange="actualizarCompaniaTarifa(${idx}, 'razonSocial', this.value)" style="width: 100%; font-size: 0.8rem; padding: 0.25rem 0.4rem; border-radius: 4px; border: 1px solid #cbd5e1;">
            <div style="display: flex; gap: 4px;">
              <select onchange="actualizarCompaniaTarifa(${idx}, 'condicionIva', this.value)" style="flex: 1; font-size: 0.78rem; padding: 0.25rem; border-radius: 4px; border: 1px solid #cbd5e1;">
                <option value="Responsable Inscripto" ${(comp.condicionIva === 'Responsable Inscripto' || !comp.condicionIva) ? 'selected' : ''}>Responsable Inscripto</option>
                <option value="Exento" ${comp.condicionIva === 'Exento' ? 'selected' : ''}>Exento</option>
                <option value="Responsable Monotributo" ${comp.condicionIva === 'Responsable Monotributo' ? 'selected' : ''}>Responsable Monotributo</option>
                <option value="Consumidor Final" ${comp.condicionIva === 'Consumidor Final' ? 'selected' : ''}>Consumidor Final</option>
              </select>
              <select onchange="actualizarCompaniaTarifa(${idx}, 'condicionVenta', this.value)" style="flex: 1; font-size: 0.78rem; padding: 0.25rem; border-radius: 4px; border: 1px solid #cbd5e1;">
                <option value="Otros medios de pago electrónico" ${(comp.condicionVenta === 'Otros medios de pago electrónico' || !comp.condicionVenta) ? 'selected' : ''}>Otros medios pago elec.</option>
                <option value="Cuenta Corriente" ${comp.condicionVenta === 'Cuenta Corriente' ? 'selected' : ''}>Cuenta Corriente</option>
                <option value="Transferencia Bancaria" ${comp.condicionVenta === 'Transferencia Bancaria' ? 'selected' : ''}>Transferencia Bancaria</option>
                <option value="Contado" ${comp.condicionVenta === 'Contado' ? 'selected' : ''}>Contado</option>
                <option value="Cheque" ${comp.condicionVenta === 'Cheque' ? 'selected' : ''}>Cheque</option>
              </select>
            </div>
            <input type="text" value="${escaparHTML(comp.domicilioFiscal || '')}" placeholder="Domicilio Fiscal" onchange="actualizarCompaniaTarifa(${idx}, 'domicilioFiscal', this.value)" style="width: 100%; font-size: 0.78rem; padding: 0.25rem 0.4rem; border-radius: 4px; border: 1px solid #cbd5e1;">
          </div>
        </td>
        <td style="vertical-align: top;">
          <input type="number" value="${comp.rechazado || 0}" onchange="actualizarCompaniaTarifa(${idx}, 'rechazado', this.value)" min="0" step="500" style="width: 100%; font-weight: 600; padding: 0.35rem; border-radius: 6px; border: 1px solid #cbd5e1; color: #dc2626;">
        </td>
        <td style="vertical-align: top;">
          <input type="number" value="${comp.indemnizacion || 0}" onchange="actualizarCompaniaTarifa(${idx}, 'indemnizacion', this.value)" min="0" step="500" style="width: 100%; font-weight: 600; padding: 0.35rem; border-radius: 6px; border: 1px solid #cbd5e1; color: #ea580c;">
        </td>
        <td style="text-align: center; white-space: nowrap; vertical-align: top;">
          <button type="button" class="btn-secondary" onclick="editarCompaniaTarifa(${idx})" style="padding: 0.3rem 0.6rem; font-size: 0.8rem; background: #0284c7; margin-right: 4px;" title="Guardar cambios de esta compañía">✏️ Editar</button>
          <button type="button" class="btn-cancel" onclick="eliminarCompaniaTarifa(${idx})" style="padding: 0.3rem 0.6rem; font-size: 0.8rem;" title="Eliminar compañía">🗑️ Eliminar</button>
        </td>
      </tr>
    `;
  });
}

function actualizarCompaniaTarifa(index, campo, val) {
  if (!tarifasSeguros.compañias[index]) return;
  if (campo === 'nombre') {
    tarifasSeguros.compañias[index].nombre = val.trim();
  } else if (campo === 'cuit') {
    tarifasSeguros.compañias[index].cuit = val.replace(/\D/g, '');
  } else if (campo === 'razonSocial') {
    tarifasSeguros.compañias[index].razonSocial = val.trim();
  } else if (campo === 'condicionIva') {
    tarifasSeguros.compañias[index].condicionIva = val;
  } else if (campo === 'domicilioFiscal') {
    tarifasSeguros.compañias[index].domicilioFiscal = val.trim();
  } else if (campo === 'condicionVenta') {
    tarifasSeguros.compañias[index].condicionVenta = val;
  } else if (campo === 'rechazado') {
    tarifasSeguros.compañias[index].rechazado = parseFloat(val) || 0;
  } else if (campo === 'indemnizacion') {
    tarifasSeguros.compañias[index].indemnizacion = parseFloat(val) || 0;
  }
}

async function editarCompaniaTarifa(index) {
  if (usuarioActualDoc && usuarioActualDoc.rol !== 'Admin') {
    return alert("Solo administradores pueden editar las tarifas.");
  }
  const comp = tarifasSeguros.compañias[index];
  if (!comp || !comp.nombre) return alert("Ingrese un nombre válido para la compañía.");
  try {
    await db.collection("configuracion").doc("aseguradoras").set(tarifasSeguros);
    await registrarLog("ASEGURADORA_EDITADA", `Compañía ${comp.nombre} actualizada en Firestore`);
    alert(`✅ Compañía "${comp.nombre}" actualizada correctamente.`);
    actualizarDesplegableAseguradoras();
  } catch (err) {
    alert("Error editando compañía: " + err.message);
  }
}

async function agregarCompaniaTarifa() {
  const inputNom = document.getElementById('nuevaAsegNombre');
  const inputCuit = document.getElementById('nuevaAsegCuit');
  const inputRazon = document.getElementById('nuevaAsegRazonSocial');
  const inputCondIva = document.getElementById('nuevaAsegCondicionIva');
  const inputDom = document.getElementById('nuevaAsegDomicilioFiscal');
  const inputCondVenta = document.getElementById('nuevaAsegCondicionVenta');
  const inputRech = document.getElementById('nuevaAsegRechazado');
  const inputInd = document.getElementById('nuevaAsegIndemnizacion');

  const nom = inputNom ? inputNom.value.trim() : '';
  const cuit = inputCuit ? inputCuit.value.replace(/\D/g, '') : '';
  const razonSocial = inputRazon ? inputRazon.value.trim() : nom;
  const condicionIva = inputCondIva ? inputCondIva.value : 'Responsable Inscripto';
  const domicilioFiscal = inputDom ? inputDom.value.trim() : '';
  const condicionVenta = inputCondVenta ? inputCondVenta.value : 'Otros medios de pago electrónico';
  const rech = inputRech ? parseFloat(inputRech.value) || 0 : 0;
  const ind = inputInd ? parseFloat(inputInd.value) || 0 : 0;

  if (!nom) return alert("Ingrese el Nombre / Alias de la compañía de seguros.");

  const idComp = nom.toLowerCase().replace(/[^a-z0-9]/g, '_');
  tarifasSeguros.compañias.push({
    id: idComp,
    nombre: nom,
    razonSocial: razonSocial || nom,
    cuit: cuit,
    condicionIva: condicionIva,
    domicilioFiscal: domicilioFiscal,
    condicionVenta: condicionVenta,
    rechazado: rech,
    indemnizacion: ind
  });

  if (inputNom) inputNom.value = '';
  if (inputCuit) inputCuit.value = '';
  if (inputRazon) inputRazon.value = '';
  if (inputDom) inputDom.value = '';
  if (inputRech) inputRech.value = '';
  if (inputInd) inputInd.value = '';

  renderTablaTarifas();

  try {
    await db.collection("configuracion").doc("aseguradoras").set(tarifasSeguros);
    await registrarLog("ASEGURADORA_AGREGADA", `Compañía ${nom} agregada al catálogo`);
    alert(`✅ Nueva compañía "${nom}" agregada correctamente.`);
    actualizarDesplegableAseguradoras();
  } catch (err) {
    alert("Error agregando compañía: " + err.message);
  }
}

async function eliminarCompaniaTarifa(index) {
  const nom = tarifasSeguros.compañias[index]?.nombre;
  if (!confirm(`¿Confirma eliminar la compañía "${nom}" del tarifario?`)) return;

  tarifasSeguros.compañias.splice(index, 1);
  renderTablaTarifas();

  try {
    await db.collection("configuracion").doc("aseguradoras").set(tarifasSeguros);
    await registrarLog("ASEGURADORA_ELIMINADA", `Compañía ${nom} eliminada del catálogo`);
    alert(`✅ Compañía "${nom}" eliminada correctamente.`);
    actualizarDesplegableAseguradoras();
  } catch (err) {
    alert("Error eliminando compañía: " + err.message);
  }
}

async function guardarTarifasSeguros(e) {
  if (e) e.preventDefault();
  if (usuarioActualDoc && usuarioActualDoc.rol !== 'Admin') return mostrarAlertaCustom("Solo administradores pueden editar las tarifas.");

  const btn = document.getElementById('btnSaveTarifas') || e;
  return ejecutarConCarga(btn, async () => {
    try {
      await db.collection("configuracion").doc("aseguradoras").set(tarifasSeguros);
      await registrarLog("TARIFAS_SEGUROS_ACTUALIZADAS", "Catálogo de aseguradoras actualizado");
      mostrarAlertaCustom("✅ Catálogo de aseguradoras actualizado correctamente.");
      actualizarDesplegableAseguradoras();
    } catch (err) {
      mostrarAlertaCustom("Error guardando tarifario: " + err.message);
    }
  }, "Guardando Tarifas...");
}

function limpiarTextoComparacion(str) {
  if (!str) return '';
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/_/g, " ")
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizarAseguradora(texto) {
  if (texto === undefined || texto === null) return null;
  const raw = String(texto).trim();
  if (!raw || raw === '-' || raw.toUpperCase() === 'PARTICULAR' || raw.toUpperCase() === 'VACÍA' || raw.toUpperCase() === 'VACIA') {
    return null;
  }

  const searchTarget = limpiarTextoComparacion(raw);
  if (!searchTarget) return null;

  const compList = (tarifasSeguros && Array.isArray(tarifasSeguros.compañias)) ? tarifasSeguros.compañias : [];
  if (compList.length === 0) return null;

  for (const c of compList) {
    const cleanId = limpiarTextoComparacion(c.id);
    const cleanNombre = limpiarTextoComparacion(c.nombre);
    const cleanRazon = limpiarTextoComparacion(c.razonSocial);

    if (searchTarget === cleanId || searchTarget === cleanNombre || searchTarget === cleanRazon) {
      return c;
    }
  }

  for (const c of compList) {
    const cleanId = limpiarTextoComparacion(c.id);
    const cleanNombre = limpiarTextoComparacion(c.nombre);
    const cleanRazon = limpiarTextoComparacion(c.razonSocial);

    if (cleanNombre && (searchTarget.includes(cleanNombre) || cleanNombre.includes(searchTarget))) {
      return c;
    }
    if (cleanId && (searchTarget.includes(cleanId) || cleanId.includes(searchTarget))) {
      return c;
    }
    if (cleanRazon && (searchTarget.includes(cleanRazon) || cleanRazon.includes(searchTarget))) {
      return c;
    }
  }

  return null;
}

function obtenerNombreLegibleAseguradora(texto) {
  if (!texto || texto === '-' || String(texto).trim().toUpperCase() === 'PARTICULAR') return '';
  const comp = normalizarAseguradora(texto);
  if (comp && comp.nombre) {
    return comp.nombre.toUpperCase();
  }
  return String(texto).replace(/_/g, ' ').toUpperCase().trim();
}

function seleccionarOpcionAseguradora(selectId, textoRecibido) {
  const selectEl = typeof selectId === 'string' ? document.getElementById(selectId) : selectId;
  if (!selectEl) return;

  if (!textoRecibido || textoRecibido === '-' || String(textoRecibido).toUpperCase() === 'PARTICULAR') {
    selectEl.value = "";
    return;
  }

  const compMatch = normalizarAseguradora(textoRecibido);
  if (compMatch) {
    const targetValue = compMatch.id || compMatch.nombre;
    if (Array.from(selectEl.options).some(o => o.value === targetValue)) {
      selectEl.value = targetValue;
      return;
    }
    const targetName = compMatch.nombre;
    if (Array.from(selectEl.options).some(o => o.value === targetName)) {
      selectEl.value = targetName;
      return;
    }
  }

  const cleanInput = limpiarTextoComparacion(textoRecibido);
  const foundOpt = Array.from(selectEl.options).find(o => {
    const valClean = limpiarTextoComparacion(o.value);
    const textClean = limpiarTextoComparacion(o.textContent);
    return (valClean && valClean === cleanInput) || (textClean && textClean.includes(cleanInput));
  });

  if (foundOpt) {
    selectEl.value = foundOpt.value;
  } else {
    if (Array.from(selectEl.options).some(o => o.value === 'Otra Compañía')) {
      selectEl.value = 'Otra Compañía';
    } else {
      selectEl.value = "";
    }
  }
}

function obtenerUbicacionEfectiva(orden) {
  if (!orden) return 'Traído por Cliente - En Taller';
  const rawMod = (typeof orden === 'string' ? orden : (orden.modalidadUbicacion || '')).trim();
  if (rawMod) return rawMod;

  const estUpper = String((typeof orden === 'object' && orden) ? (orden.estado || '') : '').toUpperCase();
  if (estUpper === 'PEND. CONTACTO (48HS)' || estUpper === 'PEND. CONTACTO' || estUpper.includes('PEND. CONTACTO')) {
    return 'En Domicilio - Pendiente de Retiro/Visita';
  }
  return 'Traído por Cliente - En Taller';
}

function verificarYActualizarUbicacionSiCorresponde(ordenData, nuevoEstado) {
  const estUpper = String(nuevoEstado || (ordenData ? ordenData.estado : '') || '').toUpperCase();
  if (estUpper === 'ENTREGADO' || estUpper === 'ENTREGADA') {
    return 'ENTREGADO AL CLIENTE';
  }
  const esEntregaOEntregado = (estUpper === 'PEND. ENTREGA' || estUpper === 'ENTREGADO' || estUpper.includes('ENTREGAD'));
  const modUbic = obtenerUbicacionEfectiva(ordenData);

  if (esEntregaOEntregado && (modUbic === 'En Domicilio - Pendiente de Retiro/Visita' || (modUbic.startsWith('En Domicilio') && modUbic !== 'Reparado en Domicilio'))) {
    return 'Reparado en Domicilio';
  }
  return modUbic;
}

function actualizarDesplegableAseguradoras() {
  const selectorIds = ['numCompaniaSeguro', 'asegCompania', 'diagCompania', 'arcaSelectAseguradora'];
  const compList = tarifasSeguros.compañias || [];

  selectorIds.forEach(id => {
    const selectComp = document.getElementById(id);
    if (!selectComp) return;

    const currentVal = selectComp.value;
    selectComp.innerHTML = '';

    const optNeutral = document.createElement('option');
    optNeutral.value = "";
    optNeutral.textContent = "-- Seleccionar Compañía --";
    selectComp.appendChild(optNeutral);

    compList.forEach(comp => {
      const opt = document.createElement('option');
      opt.value = comp.id || comp.nombre;
      opt.textContent = comp.cuit ? `${comp.nombre} (CUIT: ${comp.cuit})` : comp.nombre;
      selectComp.appendChild(opt);
    });

    const optOtra = document.createElement('option');
    optOtra.value = 'Otra Compañía';
    optOtra.textContent = 'Otra Compañía';
    selectComp.appendChild(optOtra);

    if (currentVal) {
      seleccionarOpcionAseguradora(selectComp, currentVal);
    } else {
      selectComp.value = "";
    }
  });
}

function obtenerTarifaAseguradora(nombreComp, tipoRes) {
  if (!nombreComp || nombreComp === '-- Seleccionar Compañía --') return 0;
  const resClean = (tipoRes || '').toUpperCase().trim();

  const comp = normalizarAseguradora(nombreComp);
  const esIndem = resClean.includes('INDEMNIZ');

  if (comp) {
    return esIndem ? (parseFloat(comp.indemnizacion) || 0) : (parseFloat(comp.rechazado) || 0);
  }

  return 0;
}

async function guardarConfiguracionTaller(e) {
  if (e) e.preventDefault();
  if (usuarioActualDoc.rol !== 'Admin') return mostrarAlertaCustom("Solo administradores pueden editar la configuración.");

  const btn = document.getElementById('btnSaveConfig') || e;
  return ejecutarConCarga(btn, async () => {
    configTaller = {
      nombre: document.getElementById('cfgNombre').value.toUpperCase(),
      subtitulo: document.getElementById('cfgSubtitulo').value.toUpperCase(),
      direccion: document.getElementById('cfgDireccion').value,
      telefono: document.getElementById('cfgTelefono').value,
      horario: document.getElementById('cfgHorario').value,
      web: document.getElementById('cfgWeb').value,
      clausulaIngreso: document.getElementById('cfgClausulaIngreso').value,
      clausulaSalida: document.getElementById('cfgClausulaSalida').value
    };

    try {
      await db.collection("configuracion").doc("taller").set(configTaller);
      await registrarLog("CONFIG_ACTUALIZADA", "Datos comerciales y remitos actualizados");
      mostrarAlertaCustom("✅ Configuración del taller actualizada correctamente.");
      cargarConfiguracionTaller();
    } catch (err) {
      mostrarAlertaCustom("Error guardando configuración: " + err.message);
    }
  }, "Guardando Configuración...");
}

function comprimirFoto(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX = 900;
        let w = img.width, h = img.height;
        if (w > h && w > MAX) { h *= MAX / w; w = MAX; }
        else if (h > MAX) { w *= MAX / h; h = MAX; }
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function procesarFotosSeleccionadas(e) {
  const files = Array.from(e.target.files);
  for (const file of files) {
    if (arrayFotosEvidencia.length >= 4) { alert("Máximo 4 fotos de evidencia por orden."); break; }
    const base64 = await comprimirFoto(file);
    arrayFotosEvidencia.push(base64);
  }
  renderPreviewFotos();
  e.target.value = '';
}

let lightboxFotos = [];
let lightboxIndex = 0;
let lightboxZoomLevel = 1;
let lightboxIsDragging = false;
let lightboxStartX = 0, lightboxStartY = 0;
let lightboxTranslateX = 0, lightboxTranslateY = 0;

function abrirLightbox(fotosArray, indexInicial = 0) {
  if (!fotosArray || !fotosArray.length) return;
  lightboxFotos = Array.from(fotosArray);
  lightboxIndex = (indexInicial >= 0 && indexInicial < lightboxFotos.length) ? indexInicial : 0;
  
  const modal = document.getElementById('lightboxModal');
  if (!modal) return;

  actualizarLightboxContenido();
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function cerrarLightbox() {
  const modal = document.getElementById('lightboxModal');
  if (modal) modal.style.display = 'none';
  document.body.style.overflow = '';
}

function actualizarLightboxContenido() {
  const img = document.getElementById('lightboxImg');
  const counter = document.getElementById('lightboxCounter');
  const prevBtn = document.getElementById('lightboxPrevBtn');
  const nextBtn = document.getElementById('lightboxNextBtn');

  lightboxZoomLevel = 1;
  lightboxTranslateX = 0;
  lightboxTranslateY = 0;

  if (img) {
    img.src = lightboxFotos[lightboxIndex];
    aplicarTransformLightbox();
  }

  if (counter) {
    counter.innerText = `Foto ${lightboxIndex + 1} de ${lightboxFotos.length}`;
  }

  if (prevBtn) prevBtn.style.display = lightboxFotos.length > 1 ? 'flex' : 'none';
  if (nextBtn) nextBtn.style.display = lightboxFotos.length > 1 ? 'flex' : 'none';
}

function lightboxNavegar(dir) {
  if (!lightboxFotos.length) return;
  lightboxIndex = (lightboxIndex + dir + lightboxFotos.length) % lightboxFotos.length;
  actualizarLightboxContenido();
}

function lightboxZoomIn() {
  lightboxZoomLevel = Math.min(lightboxZoomLevel + 0.5, 4);
  aplicarTransformLightbox();
}

function lightboxZoomOut() {
  lightboxZoomLevel = Math.max(lightboxZoomLevel - 0.5, 0.5);
  if (lightboxZoomLevel <= 1) {
    lightboxTranslateX = 0;
    lightboxTranslateY = 0;
  }
  aplicarTransformLightbox();
}

function lightboxResetZoom() {
  lightboxZoomLevel = 1;
  lightboxTranslateX = 0;
  lightboxTranslateY = 0;
  aplicarTransformLightbox();
}

function aplicarTransformLightbox() {
  const img = document.getElementById('lightboxImg');
  const zoomText = document.getElementById('lightboxZoomVal');
  if (img) {
    img.style.transform = `translate(${lightboxTranslateX}px, ${lightboxTranslateY}px) scale(${lightboxZoomLevel})`;
  }
  if (zoomText) {
    zoomText.innerText = `${Math.round(lightboxZoomLevel * 100)}%`;
  }
}

function descargarFotoLightbox() {
  if (!lightboxFotos.length) return;
  const currentSrc = lightboxFotos[lightboxIndex];
  const a = document.createElement('a');
  a.href = currentSrc;
  a.download = `evidencia_orden_foto_${lightboxIndex + 1}.jpg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function renderPreviewFotos() {
  const cont = document.getElementById('galeriaFotosPreview');
  if (!cont) return;
  cont.innerHTML = '';
  arrayFotosEvidencia.forEach((src, idx) => {
    const card = document.createElement('div');
    card.className = 'photo-thumb-card';
    card.innerHTML = `
      <img src="${src}" onclick="abrirLightbox(arrayFotosEvidencia, ${idx})" title="Clic para ver en pantalla completa">
      <div class="photo-zoom-badge" onclick="abrirLightbox(arrayFotosEvidencia, ${idx})">🔍 Ampliar</div>
      <button type="button" class="btn-del-photo" onclick="eliminarFotoEvidencia(${idx})" title="Eliminar foto">✕</button>
    `;
    cont.appendChild(card);
  });
}

function eliminarFotoEvidencia(idx) {
  arrayFotosEvidencia.splice(idx, 1);
  renderPreviewFotos();
}

function escucharOrdenes() {
  if (!firebase.auth().currentUser) return;
  if (desuscribirOrdenes) desuscribirOrdenes();
  desuscribirOrdenes = db.collection("ordenes").onSnapshot((snapshot) => {
    todasesOrdenes = [];
    snapshot.forEach((docSnap) => {
      todasesOrdenes.push({ id: docSnap.id, ...docSnap.data() });
    });
    aplicarOrdenamientoYRender();
    poblardesplegables(todasesOrdenes);
    actualizarCajaYMetricas();
    if (typeof cargarOrdenesRuta === 'function') cargarOrdenesRuta();
    renderPapeleraOrdenes();
    autoVerificarYSincronizarSeguimientoFaltantes();
  }, (error) => {
    console.error("Error en la suscripción de Firestore 'ordenes':", error);
  });
}

function normalizarClaveSeguimiento(val) {
  let k = String(val || '').trim().toLowerCase().replace(/\s+/g, '');
  if (/^\d{1,6}$/.test(k)) k = k.padStart(6, '0');
  return k;
}

let _autoSyncSeguimientoEnCurso = false;
async function autoVerificarYSincronizarSeguimientoFaltantes() {
  if (_autoSyncSeguimientoEnCurso || !todasesOrdenes || !todasesOrdenes.length) return;
  _autoSyncSeguimientoEnCurso = true;
  try {
    const ordenesAChequear = todasesOrdenes.filter(o => o && (o.id || o.docId) && !o.eliminado);
    for (const orden of ordenesAChequear) {
      const orderId = orden.id || orden.docId;
      try {
        const docSnap = await db.collection("seguimiento").doc(orderId).get();
        if (!docSnap.exists) {
          console.log(`[Seguimiento AutoSync] Creando documento espejo faltante seguimiento/${orderId}`);
          await publicarSeguimiento(orden);
        }
      } catch (errDoc) {
        console.warn(`[Seguimiento AutoSync] Error verificando/sincronizando ID ${orderId}:`, errDoc);
      }
    }
  } catch (err) {
    console.warn("[Seguimiento AutoSync] Error general en sincronización en segundo plano:", err);
  } finally {
    _autoSyncSeguimientoEnCurso = false;
  }
}

async function publicarSeguimiento(orden) {
  try {
    if (!orden) return false;
    const orderId = orden.id || orden.docId;
    if (!orderId) {
      console.warn("publicarSeguimiento: Orden sin ID de documento Firestore");
      return false;
    }

    const dni = String(orden.clienteDni || orden.dni || '').replace(/\D/g, '');
    const numRep = String(orden.numeroReparacion || orden.numeroOrden || '');
    const polizaVal = String(orden.numPoliza || orden.siniestro || orden.numSiniestro || orden.poliza || orden.numeroSiniestro || '').trim();

    const claves = [numRep];
    if (polizaVal && polizaVal !== '-' && polizaVal.toUpperCase() !== 'S/D') claves.push(polizaVal);

    // Documento espejo con el EXACTO ID de documento de Firestore (orderId) en la colección pública "seguimiento"
    const ids = [orderId];
    if (dni) {
      for (const c of claves) { if (c) ids.push(await idSeguimiento(c, dni)); }
    }
    const uniqueIds = Array.from(new Set(ids));

    const isSeg = typeof esOrdenSeguro === 'function' ? esOrdenSeguro(orden) : Boolean(orden.esSeguro);
    const nomSeguro = String(orden.numCompaniaSeguro || orden.aseguradora || orden.companiaSeguro || '').trim();
    const hasSegNom = nomSeguro && nomSeguro !== '-' && nomSeguro.toUpperCase() !== 'PARTICULAR' && nomSeguro.toUpperCase() !== 'VACÍA' && nomSeguro.toUpperCase() !== 'VACIA';

    const domCompleto = typeof obtenerDireccionCompleta === 'function' ? obtenerDireccionCompleta(orden) : (orden.direccion || orden.clienteDireccion || '-');

    const diagDet = orden.diagnosticoTecnico || orden.diagDetalle || orden.detalleTecnico || orden.detalleReparacion || orden.informeDetalle || orden.fallaDeclarada || '';

    const datos = {
      ...orden,
      id: orderId,
      numeroReparacion: numRep,
      numeroOrden: String(orden.numeroOrden || numRep),
      fecha: orden.fecha || '',
      fechaInforme: orden.fechaInforme || '',
      fechaSalida: orden.fechaSalida || orden.fechaEntrega || '',
      fechaEntrega: orden.fechaEntrega || orden.fechaSalida || '',
      fechaEntregaISO: orden.fechaEntregaISO || '',
      horaEntrega: orden.horaEntrega || '',
      clienteNombre: orden.clienteNombre || '',
      clienteDni: orden.clienteDni || orden.dni || '',
      dni: orden.clienteDni || orden.dni || '',
      clienteTelefono: orden.clienteTelefono || orden.clienteTel || orden.telefono || '',
      telefono: orden.clienteTelefono || orden.clienteTel || orden.telefono || '',
      emailCliente: orden.emailCliente || orden.email || orden.clienteEmail || '',
      email: orden.emailCliente || orden.email || orden.clienteEmail || '',
      clienteEmail: orden.emailCliente || orden.email || orden.clienteEmail || '',
      pisoDepto: orden.pisoDepto || orden.clientePisoDepto || '',
      clientePisoDepto: orden.pisoDepto || orden.clientePisoDepto || '',
      clienteDomCalle: orden.clienteDomCalle || '',
      clienteDomEntre: orden.clienteDomEntre || '',
      clienteDomLoc: orden.clienteDomLoc || '',
      clienteDireccion: orden.clienteDireccion || orden.clienteDir || orden.clienteDom || orden.direccion || '',
      direccion: orden.direccion || orden.clienteDireccion || (domCompleto !== '-' ? domCompleto : '') || '',
      equipoClase: orden.equipoClase || orden.equipo || '',
      equipo: orden.equipoClase || orden.equipo || '',
      equipoMarca: orden.equipoMarca || orden.marca || '',
      equipoModelo: orden.equipoModelo || orden.modelo || '',
      marcaModelo: `${orden.equipoMarca || orden.marca || ''} ${orden.equipoModelo || orden.modelo || ''}`.trim() || orden.marcaModelo || '',
      equipoSerie: orden.equipoSerie || orden.serie || '',
      serie: orden.equipoSerie || orden.serie || '',
      equipoAccesorios: orden.equipoAccesorios || orden.accesorios || '',
      accesorios: orden.equipoAccesorios || orden.accesorios || '',
      estado: orden.estado || 'Pend. Cotización',
      fallaDeclarada: orden.fallaDeclarada || '',
      diagnosticoTecnico: diagDet,
      diagDetalle: diagDet,
      detalleTecnico: diagDet,
      detalleReparacion: diagDet,
      informeDetalle: diagDet,
      presupuesto: isSeg ? 0 : (Number(orden.presupuesto || orden.cobroMonto || orden.total) || 0),
      presupuestoInforme: Number(orden.presupuestoInforme) || 0,
      cobroMonto: Number(orden.cobroMonto || orden.presupuesto || orden.total) || 0,
      total: isSeg ? 0 : (Number(orden.cobroMonto || orden.presupuesto || orden.total) || 0),
      esSeguro: isSeg,
      numCompaniaSeguro: hasSegNom ? nomSeguro : '',
      aseguradora: hasSegNom ? nomSeguro : '',
      numPoliza: (polizaVal && polizaVal !== '-' && polizaVal.toUpperCase() !== 'S/D') ? polizaVal : '',
      numeroSiniestro: (polizaVal && polizaVal !== '-' && polizaVal.toUpperCase() !== 'S/D') ? polizaVal : '',
      siniestro: (polizaVal && polizaVal !== '-' && polizaVal.toUpperCase() !== 'S/D') ? polizaVal : '',
      causaDelDano: orden.causaDelDano || orden.causaDano || '',
      dictamenReparabilidad: orden.dictamenReparabilidad || orden.dictamen || '',
      firmaData: orden.firmaData || '',
      firmaSalidaData: orden.firmaSalidaData || '',
      entregado: orden.entregado || false,
      cobrado: orden.cobrado || false,
      quienRetira: orden.quienRetira || '',
      tallerNombre: orden.tallerNombre || 'EZEQUIEL SERVICE'
    };

    const previos = orden.seguimientoIds || [];
    const batch = db.batch();
    uniqueIds.forEach(id => batch.set(db.collection('seguimiento').doc(id), datos));
    previos.filter(id => !uniqueIds.includes(id)).forEach(id => batch.delete(db.collection('seguimiento').doc(id)));
    
    if (JSON.stringify(previos) !== JSON.stringify(uniqueIds)) {
      if (orden.id) {
        batch.update(db.collection('ordenes').doc(orden.id), { seguimientoIds: uniqueIds });
      }
    }
    await batch.commit();
    return true;
  } catch (e) {
    console.error('Error publicando seguimiento:', e);
    return false;
  }
}

async function sincronizarTodoSeguimiento() {
  if (usuarioActualDoc.rol !== 'Admin') return alert('Solo administradores.');
  if (!confirm('¿Publicar el seguimiento de todas las órdenes existentes?')) return;
  let ok = 0;
  for (const o of todasesOrdenes) { if (await publicarSeguimiento(o)) ok++; }
  alert(`Listo: ${ok} de ${todasesOrdenes.length} órdenes sincronizadas.`);
}

function obtenerZonaLocalidad(orden) {
  if (!orden) return 'LA PLATA CENTRO';
  let raw = (orden.clienteDomLoc || '').trim().toUpperCase();
  const dom = ((orden.clienteDomCalle || '') + ' ' + (orden.clienteDom || '')).toUpperCase();

  if (!raw || raw === '-' || raw === 'LA PLATA / LOS HORNOS') {
    if (dom.includes('HORNOS')) raw = 'LOS HORNOS';
    else if (dom.includes('CITY BELL')) raw = 'CITY BELL';
    else if (dom.includes('GONNET')) raw = 'MANUEL B. GONNET';
    else if (dom.includes('BERISSO')) raw = 'BERISSO';
    else if (dom.includes('ENSENADA')) raw = 'ENSENADA';
    else if (dom.includes('TOLOSA')) raw = 'TOLOSA';
    else if (dom.includes('ELVIRA')) raw = 'VILLA ELVIRA';
    else if (dom.includes('SAN LORENZO')) raw = 'VILLA SAN LORENZO';
    else if (dom.includes('RINGUELET')) raw = 'RINGUELET';
    else if (dom.includes('GORINA')) raw = 'JOAQUÍN GORINA';
    else if (dom.includes('HERNANDEZ')) raw = 'JOSÉ HERNÁNDEZ';
    else if (raw === 'LA PLATA / LOS HORNOS') raw = 'LOS HORNOS';
    else raw = 'LA PLATA CENTRO';
  } else {
    if (raw.includes('HORNOS')) raw = 'LOS HORNOS';
    else if (raw.includes('CITY BELL')) raw = 'CITY BELL';
    else if (raw.includes('GONNET')) raw = 'MANUEL B. GONNET';
    else if (raw.includes('BERISSO')) raw = 'BERISSO';
    else if (raw.includes('ENSENADA')) raw = 'ENSENADA';
    else if (raw.includes('TOLOSA')) raw = 'TOLOSA';
    else if (raw.includes('ELVIRA')) raw = 'VILLA ELVIRA';
    else if (raw.includes('SAN LORENZO')) raw = 'VILLA SAN LORENZO';
    else if (raw.includes('RINGUELET')) raw = 'RINGUELET';
    else if (raw.includes('GORINA')) raw = 'JOAQUÍN GORINA';
    else if (raw.includes('HERNANDEZ')) raw = 'JOSÉ HERNÁNDEZ';
    else if (raw.includes('CENTRO') || raw === 'LA PLATA') raw = 'LA PLATA CENTRO';
  }
  return raw;
}

function actualizarMetricasNegocio() {
  const activas = todasesOrdenes.filter(o => o.eliminado !== true);
  const totalOrdenes = activas.length;

  // 1. Total Órdenes del Mes
  const now = new Date();
  const mesActual = now.getMonth() + 1;
  const anioActual = now.getFullYear();

  let ordenesMes = 0;
  activas.forEach(o => {
    let m = null, y = null;
    if (o.fechaISO) {
      const p = o.fechaISO.split('-');
      if (p.length >= 2) {
        y = parseInt(p[0], 10);
        m = parseInt(p[1], 10);
      }
    } else if (o.fecha) {
      const p = o.fecha.split('/');
      if (p.length === 3) {
        m = parseInt(p[1], 10);
        y = parseInt(p[2], 10);
      }
    }
    if (m === mesActual && y === anioActual) {
      ordenesMes++;
    }
  });

  const elOrdMes = document.getElementById('metricOrdenesMes');
  if (elOrdMes) elOrdMes.innerText = ordenesMes;

  // 2. % Aseguradoras vs. Particulares
  let pctSegStr = '0% / 0%';
  if (totalOrdenes > 0) {
    const cantSeguros = activas.filter(o => esOrdenSeguro(o)).length;
    const pctSeg = Math.round((cantSeguros / totalOrdenes) * 100);
    const pctPart = 100 - pctSeg;
    pctSegStr = `${pctSeg}% Seg. / ${pctPart}% Part.`;
  }
  const elAsegPart = document.getElementById('metricAsegVsPart');
  if (elAsegPart) elAsegPart.innerText = pctSegStr;

  // 3. Ticket Promedio ($)
  let sumaMontos = 0;
  let cantConPrecio = 0;
  activas.forEach(o => {
    const val = parseFloat(o.presupuesto || o.totalCobrado || o.montoTotal || 0);
    if (val > 0) {
      sumaMontos += val;
      cantConPrecio++;
    }
  });
  const ticketPromedio = cantConPrecio > 0 ? Math.round(sumaMontos / cantConPrecio) : 0;
  const elTicket = document.getElementById('metricTicketPromedio');
  if (elTicket) elTicket.innerText = "$ " + formatearNumero(ticketPromedio);

  // 4. Ranking de Zonas y Localidades
  const zonasCount = {};
  activas.forEach(o => {
    const z = obtenerZonaLocalidad(o);
    zonasCount[z] = (zonasCount[z] || 0) + 1;
  });

  const sortedZonas = Object.entries(zonasCount).sort((a, b) => b[1] - a[1]);
  const container = document.getElementById('rankingZonasContainer');
  if (container) {
    if (sortedZonas.length === 0) {
      container.innerHTML = '<div style="text-align: center; color: #64748b; padding: 1.5rem;">Sin órdenes registradas.</div>';
    } else {
      const totalTrabajos = totalOrdenes || 1;
      const maxTrabajos = sortedZonas[0][1] || 1;
      const colors = ['#0284c7', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

      let html = '';
      sortedZonas.forEach(([zona, count], idx) => {
        const pctTotal = Math.round((count / totalTrabajos) * 100);
        const pctBar = Math.round((count / maxTrabajos) * 100);
        const color = colors[idx % colors.length];

        html += `
          <div class="ranking-zona-item">
            <div class="ranking-zona-header">
              <span class="ranking-zona-nombre">📍 ${escaparHTML(zona)}</span>
              <span class="ranking-zona-count"><strong>${count} trabajos</strong> (${pctTotal}%)</span>
            </div>
            <div class="ranking-bar-bg">
              <div class="ranking-bar-fill" style="width: ${pctBar}%; background: ${color};"></div>
            </div>
          </div>
        `;
      });
      container.innerHTML = html;
    }
  }
}

let gMetricasWebList = [];
let gFiltroMetricasWebActual = 'TODAS';
let gMapaCobertura = null;
let gMapaCoberturaMarkers = [];
let gMapaCoberturaInfoWindow = null;

function escucharMetricasWeb() {
  if (!firebase.auth().currentUser) return;
  if (desuscribirMetricasWeb) desuscribirMetricasWeb();
  desuscribirMetricasWeb = db.collection("metricas_web").orderBy("timestamp", "desc").limit(80).onSnapshot((snap) => {
    let clicksWA = 0, clicksMapa = 0, clicksResenas = 0, totalVisitas = 0;
    gMetricasWebList = [];

    snap.forEach(docSnap => {
      const m = { id: docSnap.id, ...docSnap.data() };
      gMetricasWebList.push(m);

      if (m.tipo === 'CLICK_WHATSAPP') clicksWA++;
      else if (m.tipo === 'CLICK_MAPA') clicksMapa++;
      else if (m.tipo === 'CLICK_RESEÑAS') clicksResenas++;
      else if (m.tipo === 'VISITA') totalVisitas++;
    });

    const totalInteracciones = totalVisitas > 0 ? totalVisitas : (clicksWA + clicksMapa + clicksResenas);
    const tasaWA = totalInteracciones > 0 ? Math.min(100, Math.round((clicksWA / totalInteracciones) * 100)) + '%' : (clicksWA > 0 ? '100%' : '0%');

    const elTasaWA = document.getElementById('metricTasaWA');
    if (elTasaWA) elTasaWA.innerText = tasaWA;

    renderizarTablaMetricasWeb();
    actualizarMarcadoresMapaCobertura();
  }, (error) => {
    console.error("Error en la suscripción de Firestore 'metricas_web':", error);
  });
}

function filtrarTablaMetricas(filtro, btnElement) {
  gFiltroMetricasWebActual = filtro || 'TODAS';
  if (btnElement) {
    const parent = btnElement.parentElement;
    if (parent) {
      parent.querySelectorAll('.btn-filter-metric').forEach(b => b.classList.remove('active'));
      btnElement.classList.add('active');
    }
  }
  renderizarTablaMetricasWeb();
}

function renderizarTablaMetricasWeb() {
  const tbody = document.getElementById('tablaMetricasWebBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  let listado = [...gMetricasWebList];
  if (gFiltroMetricasWebActual === 'VISITAS') {
    listado = listado.filter(m => m.tipo === 'VISITA');
  } else if (gFiltroMetricasWebActual === 'WHATSAPP') {
    listado = listado.filter(m => m.tipo === 'CLICK_WHATSAPP');
  } else if (gFiltroMetricasWebActual === 'GPS') {
    listado = listado.filter(m => m.exacto === true || m.origenUbicacion === 'GPS');
  }

  if (listado.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #64748b; padding: 1.2rem;">No hay registros para este filtro.</td></tr>`;
    return;
  }

  listado.forEach(m => {
    const tipoS = escapeHTML(m.tipo || '-');
    const detS = escapeHTML(m.detalle || '');
    const ciudadS = escapeHTML(m.ciudad || 'La Plata');
    const regS = escapeHTML(m.region || 'BA');
    const dispS = escapeHTML(m.dispositivo || 'Web');
    const fecS = escapeHTML(m.fecha || '-');
    const horS = escapeHTML(m.hora || '');

    let badgeHtml = `<span class="status-badge" style="background:var(--primary); color:white;">${tipoS}</span>`;
    if (m.tipo === 'CLICK_WHATSAPP') badgeHtml = `<span class="status-badge" style="background:#22c55e; color:white;">💬 WhatsApp</span>`;
    else if (m.tipo === 'CLICK_MAPA') badgeHtml = `<span class="status-badge" style="background:#0284c7; color:white;">🗺️ Mapa</span>`;
    else if (m.tipo === 'CLICK_RESEÑAS') badgeHtml = `<span class="status-badge" style="background:#f59e0b; color:white;">⭐ Reseñas</span>`;
    else if (m.tipo === 'VERIFICACION_COBERTURA') badgeHtml = `<span class="status-badge" style="background:#8b5cf6; color:white;">📍 Cobertura</span>`;
    else if (m.tipo === 'VISITA') badgeHtml = `<span class="status-badge" style="background:#64748b; color:white;">👁️ Visita Web</span>`;

    const esGps = m.exacto === true || m.origenUbicacion === 'GPS';
    const origenBadgeHtml = esGps 
      ? `<span class="status-badge" style="background:#22c55e; color:white; font-weight:700;" title="Coordenadas GPS reales">📍 GPS exacto</span>` 
      : `<span class="status-badge" style="background:#94a3b8; color:white; font-weight:700;" title="Ubicación aproximada por IP">🌐 IP aprox.</span>`;

    tbody.innerHTML += `
      <tr>
        <td><small style="color: #64748b; font-weight: 600;">${fecS} ${horS}</small></td>
        <td>${badgeHtml} <span style="font-size: 0.82rem; color: #334155;">${detS}</span></td>
        <td>📍 ${ciudadS}, ${regS}</td>
        <td>${origenBadgeHtml}</td>
        <td>${dispS}</td>
      </tr>
    `;
  });
}

function crearMarkerSvgCobertura(color, label = '') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="36" viewBox="0 0 32 38">
    <path d="M16 0C7.163 0 0 7.163 0 16c0 12 16 22 16 22s16-10 16-22C32 7.163 24.837 0 16 0z" fill="${color}" stroke="#ffffff" stroke-width="1.8"/>
    <circle cx="16" cy="14" r="6" fill="#ffffff"/>
    <text x="16" y="17" font-size="9" font-weight="800" fill="${color}" text-anchor="middle">${label}</text>
  </svg>`;
  return {
    url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
    scaledSize: new google.maps.Size(30, 36),
    anchor: new google.maps.Point(15, 36)
  };
}

function inicializarMapaCoberturaMetricas() {
  const mapEl = document.getElementById('mapaCoberturaMetricas');
  if (!mapEl) return;

  if (!window.google || !window.google.maps) {
    setTimeout(inicializarMapaCoberturaMetricas, 500);
    return;
  }

  const laPlataPos = { lat: -34.9205, lng: -57.9536 };

  if (!gMapaCobertura) {
    gMapaCobertura = new google.maps.Map(mapEl, {
      center: laPlataPos,
      zoom: 12,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true
    });
    gMapaCoberturaInfoWindow = new google.maps.InfoWindow();
  } else {
    setTimeout(() => {
      if (window.google && window.google.maps && gMapaCobertura) {
        google.maps.event.trigger(gMapaCobertura, 'resize');
        gMapaCobertura.setCenter(laPlataPos);
      }
    }, 150);
  }

  actualizarMarcadoresMapaCobertura();
}

function actualizarMarcadoresMapaCobertura() {
  if (!gMapaCobertura || !window.google || !window.google.maps) return;

  gMapaCoberturaMarkers.forEach(m => m.setMap(null));
  gMapaCoberturaMarkers = [];

  const bounds = new google.maps.LatLngBounds();
  let totalPoints = 0;

  // 1. ÓRDENES REALES DE FIRESTORE (Azul / Verde)
  if (Array.isArray(todasesOrdenes)) {
    todasesOrdenes.forEach(orden => {
      if (orden.eliminado) return;

      const lat = Number(orden.lat || (orden.coordenadas && orden.coordenadas.lat));
      const lng = Number(orden.lng || (orden.coordenadas && orden.coordenadas.lng));

      if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) return;

      const esDomicilio = (orden.modalidadUbicacion || '').toLowerCase().includes('domicilio') ||
                          (orden.tipoServicio || '').toLowerCase().includes('domicilio');

      const color = esDomicilio ? '#22c55e' : '#0284c7';
      const icono = crearMarkerSvgCobertura(color, esDomicilio ? '🏠' : '🛠️');

      const pos = { lat, lng };
      const marker = new google.maps.Marker({
        position: pos,
        map: gMapaCobertura,
        title: `Servicio #${orden.numeroReparacion || orden.id}`,
        icon: icono
      });

      const numOrd = escapeHTML(String(orden.numeroReparacion || orden.id || ''));
      const cliNom = escapeHTML(String(orden.clienteNombre || orden.nombreCliente || 'Cliente'));
      const locStr = escapeHTML(String(orden.clienteLocalidad || orden.localidad || orden.domicilio || '-'));
      const eqStr = escapeHTML(String((orden.equipoClase || orden.tipoEquipo || '') + ' ' + (orden.marcaModelo || '')));
      const estStr = escapeHTML(String(orden.estado || '-'));

      const infoHtml = `
        <div style="font-family: system-ui, -apple-system, sans-serif; padding: 6px 8px; max-width: 240px; font-size: 0.82rem; line-height: 1.45; color: #1e293b;">
          <div style="font-weight: 800; color: ${color}; margin-bottom: 4px; font-size: 0.88rem; display: flex; align-items: center; gap: 4px;">
            🛠️ Servicio Técnico #${numOrd}
          </div>
          <div><b>Cliente:</b> ${cliNom}</div>
          <div><b>Localidad:</b> ${locStr}</div>
          <div><b>Equipo:</b> ${eqStr}</div>
          <div><b>Estado:</b> <span style="font-weight:700; color:#334155;">${estStr}</span></div>
          <div style="margin-top: 6px;">
            <span style="background: ${color}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.72rem; font-weight: 700;">
              ${esDomicilio ? 'Service Domicilio' : 'Service Taller'}
            </span>
          </div>
        </div>
      `;

      marker.addListener('click', () => {
        if (gMapaCoberturaInfoWindow) gMapaCoberturaInfoWindow.close();
        gMapaCoberturaInfoWindow.setContent(infoHtml);
        gMapaCoberturaInfoWindow.open(gMapaCobertura, marker);
      });

      gMapaCoberturaMarkers.push(marker);
      bounds.extend(pos);
      totalPoints++;
    });
  }

  // 2. CONSULTAS WEB (Naranja / Violeta)
  if (Array.isArray(gMetricasWebList)) {
    gMetricasWebList.forEach(m => {
      const lat = Number(m.lat);
      const lng = Number(m.lon || m.lng);

      if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) return;

      const esGps = m.exacto === true || m.origenUbicacion === 'GPS';

      const color = esGps ? '#8b5cf6' : '#f97316';
      const icono = crearMarkerSvgCobertura(color, esGps ? '📍' : '🌐');

      const pos = { lat, lng };
      const marker = new google.maps.Marker({
        position: pos,
        map: gMapaCobertura,
        title: `Consulta Web (${esGps ? 'GPS Exacto' : 'IP Aprox.'})`,
        icon: icono
      });

      const tipStr = escapeHTML(String(m.tipo || 'CONSULTA'));
      const detStr = escapeHTML(String(m.detalle || ''));
      const fecStr = escapeHTML(String(m.fecha || ''));
      const horStr = escapeHTML(String(m.hora || ''));
      const ciuStr = escapeHTML(String(m.ciudad || 'La Plata'));
      const regStr = escapeHTML(String(m.region || 'BA'));
      const dispStr = escapeHTML(String(m.dispositivo || 'Web'));

      const infoHtml = `
        <div style="font-family: system-ui, -apple-system, sans-serif; padding: 6px 8px; max-width: 240px; font-size: 0.82rem; line-height: 1.45; color: #1e293b;">
          <div style="font-weight: 800; color: ${color}; margin-bottom: 4px; font-size: 0.88rem; display: flex; align-items: center; gap: 4px;">
            ${esGps ? '📍 Consulta Web (GPS Exacto)' : '🌐 Consulta Web (IP Aprox.)'}
          </div>
          <div><b>Acción:</b> <span style="font-weight:700;">${tipStr}</span></div>
          ${detStr ? `<div><b>Detalle:</b> ${detStr}</div>` : ''}
          <div><b>Fecha/Hora:</b> ${fecStr} ${horStr}</div>
          <div><b>Localidad:</b> ${ciuStr}, ${regStr}</div>
          <div><b>Dispositivo:</b> ${dispStr}</div>
          <div style="margin-top: 6px;">
            <span style="background: ${color}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.72rem; font-weight: 700;">
              ${esGps ? '📍 Ubicación GPS Exacta' : '🌐 Ubicación IP Aproximada'}
            </span>
          </div>
        </div>
      `;

      marker.addListener('click', () => {
        if (gMapaCoberturaInfoWindow) gMapaCoberturaInfoWindow.close();
        gMapaCoberturaInfoWindow.setContent(infoHtml);
        gMapaCoberturaInfoWindow.open(gMapaCobertura, marker);
      });

      gMapaCoberturaMarkers.push(marker);
      bounds.extend(pos);
      totalPoints++;
    });
  }

  bounds.extend({ lat: -34.9205, lng: -57.9536 });

  if (totalPoints > 0) {
    gMapaCobertura.fitBounds(bounds);
  }
}

// ============================================================================
// MÓDULO INTERACTIVO: PLANIFICADOR DE RUTAS / HOJA DE CALLE (SPOKE/CIRCUIT)
// ============================================================================
const GOOGLE_MAPS_API_KEY = "AIzaSyB1EpkSArN1d_cMSNOCVFuNVMK6J-uiI7Q";
const TALLER_UBICACION = { lat: -34.9205, lng: -57.9536 }; // La Plata, Buenos Aires

let gMapRuta = null;
let gGeocoder = null;
let gRouteMarkers = [];
let gCurrentInfoWindow = null;
let gOrdenesRutaData = [];
let gCurrentPolyline = null;
let gCurrentEncodedPolyline = null;
let gAjustandoOrdenId = null;
let gAjustandoMarker = null;
let gTrafficLayer = null;
let gCoordsCache = {};

function esOrdenExcluidaDeRuta(o) {
  if (!o) return true;
  if (o.cerrada === true || o.enRezago === true || o.pagada === true || o.entregada === true) return true;

  const est = (o.estado || '')
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();

  const excluidos = [
    "ENTREGAD", "CANCELAD", "RECHAZAD", "CERRAD", "PAGAD",
    "MANDAD", "REZAGO", "REPUESTO", "NO APROBAD", "BAJA",
    "INDEMNIZ", "DESTRUCC", "IRREPARABLE"
  ];

  return excluidos.some(kw => est.includes(kw));
}

function guardarConfigRutaGlobal() {
  const origen = document.getElementById('rutaSalidaOrigenInput')?.value || 'Calle 155 N° 1820, La Plata';
  const salida = document.getElementById('rutaHoraSalidaTaller')?.value ?? '';
  const destino = document.getElementById('rutaLlegadaDestinoInput')?.value || 'Calle 155 N° 1820, La Plata';
  const horaLimite = document.getElementById('rutaHoraLimiteLlegada')?.value ?? '';
  const baseMin = document.getElementById('rutaTiempoBaseMin')?.value || '15';

  localStorage.setItem('rutaSalidaOrigen', origen);
  localStorage.setItem('rutaHoraSalidaTaller', salida);
  localStorage.setItem('rutaLlegadaDestino', destino);
  localStorage.setItem('rutaHoraLimiteLlegada', horaLimite);
  localStorage.setItem('rutaTiempoBaseMin', baseMin);
}

function cargarConfigRutaGlobal() {
  const origenInput = document.getElementById('rutaSalidaOrigenInput');
  const salidaInput = document.getElementById('rutaHoraSalidaTaller');
  const destinoInput = document.getElementById('rutaLlegadaDestinoInput');
  const limiteInput = document.getElementById('rutaHoraLimiteLlegada');
  const baseMinInput = document.getElementById('rutaTiempoBaseMin');

  if (origenInput) origenInput.value = localStorage.getItem('rutaSalidaOrigen') || 'Calle 155 N° 1820, La Plata';
  if (salidaInput) {
    const valSaved = localStorage.getItem('rutaHoraSalidaTaller');
    salidaInput.value = valSaved !== null ? valSaved : '';
  }
  if (destinoInput) destinoInput.value = localStorage.getItem('rutaLlegadaDestino') || 'Calle 155 N° 1820, La Plata';
  if (limiteInput) {
    const savedLim = localStorage.getItem('rutaHoraLimiteLlegada');
    limiteInput.value = (savedLim !== null && savedLim !== '19:00' && savedLim !== '23:00') ? savedLim : '';
  }
  if (baseMinInput) baseMinInput.value = localStorage.getItem('rutaTiempoBaseMin') || '15';
}

function toggleConfigRutaMovil() {
  const container = document.getElementById('rutaConfigContainer');
  const icon = document.getElementById('iconToggleConfigRuta');
  if (!container) return;
  const isClosed = window.getComputedStyle(container).display === 'none' || container.style.display === 'none';
  if (isClosed) {
    container.style.display = 'block';
    container.classList.add('open');
    if (icon) icon.innerText = '▴';
  } else {
    container.style.display = 'none';
    container.classList.remove('open');
    if (icon) icon.innerText = '▾';
  }
}

function establecerHoraSalidaAhora() {
  const input = document.getElementById('rutaHoraSalidaTaller');
  if (!input) return;
  if (!input.value) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    input.value = `${hh}:${mm}`;
  } else {
    input.value = '';
  }
  guardarConfigRutaGlobal();
  renderizarModuloRuta();
}

async function guardarPrioridadOrdenRuta(id, prioridad) {
  const orden = (todasesOrdenes || []).find(o => o.id === id);
  const ordenRuta = gOrdenesRutaData.find(o => o.id === id);

  if (orden) orden.prioridadRuta = prioridad;
  if (ordenRuta) ordenRuta.prioridadRuta = prioridad;

  if (ordenRuta?.esExtra) {
    const fechaInput = document.getElementById('rutaFechaInput');
    const fechaSel = fechaInput ? fechaInput.value : '';
    const extras = obtenerParadasExtrasStorage(fechaSel);
    const extraItem = extras.find(x => x.id === id);
    if (extraItem) {
      extraItem.prioridadRuta = prioridad;
      guardarParadasExtrasStorage(fechaSel, extras);
    }
  } else {
    try {
      await db.collection('ordenes').doc(id).update({ prioridadRuta: prioridad });
    } catch (e) {
      console.warn("Error al guardar prioridadRuta en Firestore:", e);
    }
  }

  renderizarModuloRuta();
}

function copiarSalidaALlegada() {
  const origenInput = document.getElementById('rutaSalidaOrigenInput');
  const destinoInput = document.getElementById('rutaLlegadaDestinoInput');
  if (origenInput && destinoInput) {
    destinoInput.value = origenInput.value;
    guardarConfigRutaGlobal();
    renderizarModuloRuta();
  }
}

async function resolverCoordenadasDireccion(direccion) {
  if (!direccion || !direccion.trim()) return TALLER_UBICACION;
  const key = direccion.trim().toLowerCase();
  if (key.includes('155') && key.includes('1820')) return TALLER_UBICACION;
  if (gCoordsCache[key]) return gCoordsCache[key];

  const cachedLocal = localStorage.getItem('coords_cache_' + key);
  if (cachedLocal) {
    try {
      const parsed = JSON.parse(cachedLocal);
      if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        gCoordsCache[key] = parsed;
        return parsed;
      }
    } catch(e) {}
  }

  if (!gGeocoder && window.google && window.google.maps) {
    gGeocoder = new google.maps.Geocoder();
  }

  if (gGeocoder) {
    try {
      const results = await new Promise((resolve) => {
        gGeocoder.geocode({ address: direccion }, (res, status) => {
          if (status === 'OK' && res && res[0]) resolve(res[0]);
          else resolve(null);
        });
      });
      if (results) {
        const pos = {
          lat: results.geometry.location.lat(),
          lng: results.geometry.location.lng()
        };
        gCoordsCache[key] = pos;
        try {
          localStorage.setItem('coords_cache_' + key, JSON.stringify(pos));
        } catch(e) {}
        return pos;
      }
    } catch (e) {
      console.warn("Geocode error para:", direccion, e);
    }
  }
  return TALLER_UBICACION;
}

let gAutocompleteDebounceTimers = {};
let gModalOrdenCoords = null;
let gModalOrdenUbicacionConfirmada = false;
let gModalOrdenMiniMap = null;
let gModalOrdenMarker = null;

function conectarAutocompleteAInput(id, onSelect) {
  const el = document.getElementById(id);
  if (!el || el._acCustomInitialized) return;
  el._acCustomInitialized = true;
  el.setAttribute('autocomplete', 'off');

  let dropdown = document.getElementById(`ac-dropdown-${id}`);
  if (!dropdown) {
    dropdown = document.createElement('div');
    dropdown.id = `ac-dropdown-${id}`;
    dropdown.className = 'custom-autocomplete-dropdown';
    dropdown.style.cssText = `
      position: absolute;
      top: 100%;
      left: 0;
      min-width: 260px;
      width: 100%;
      z-index: 10000;
      background: var(--card-bg, #ffffff);
      color: var(--text-main, #0f172a);
      border: 1.5px solid var(--border, #cbd5e1);
      border-radius: 8px;
      box-shadow: 0 8px 20px rgba(0,0,0,0.15);
      max-height: 220px;
      overflow-y: auto;
      display: none;
      box-sizing: border-box;
      margin-top: 4px;
    `;
    if (el.parentElement) {
      if (window.getComputedStyle(el.parentElement).position === 'static') {
        el.parentElement.style.position = 'relative';
      }
      el.parentElement.appendChild(dropdown);
    }
  }

  el.addEventListener('input', (evt) => {
    const val = evt.target.value.trim();
    if (gAutocompleteDebounceTimers[id]) clearTimeout(gAutocompleteDebounceTimers[id]);
    if (val.length < 3) {
      dropdown.style.display = 'none';
      dropdown.innerHTML = '';
      return;
    }
    gAutocompleteDebounceTimers[id] = setTimeout(() => {
      buscarSugerenciasPlaces(val, dropdown, el, onSelect);
    }, 300);
  });

  el.addEventListener('focus', () => {
    const val = el.value.trim();
    if (val.length >= 3 && dropdown.children.length > 0) {
      dropdown.style.display = 'block';
    }
  });

  document.addEventListener('click', (e) => {
    if (!el.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.style.display = 'none';
    }
  });
}

function initAutocompleteCamposRuta() {
  const configs = [
    {
      id: 'rutaSalidaOrigenInput',
      onSelect: () => {
        guardarConfigRutaGlobal();
        renderizarModuloRuta();
      }
    },
    {
      id: 'rutaLlegadaDestinoInput',
      onSelect: () => {
        guardarConfigRutaGlobal();
        renderizarModuloRuta();
      }
    },
    {
      id: 'extraDireccionInput',
      onSelect: (details, el) => {
        if (details && details.location) {
          el.dataset.lat = details.location.latitude;
          el.dataset.lng = details.location.longitude;
        }
      }
    }
  ];

  configs.forEach(({ id, onSelect }) => {
    conectarAutocompleteAInput(id, onSelect);
  });
}

function extraereInformacionAddressComponents(components) {
  let route = '';
  let streetNumber = '';
  let sublocality = '';
  let locality = '';
  let adminArea2 = '';

  if (Array.isArray(components)) {
    components.forEach(c => {
      const types = c.types || [];
      if (types.includes('route')) {
        route = c.longText || c.shortText || '';
      }
      if (types.includes('street_number')) {
        streetNumber = c.longText || c.shortText || '';
      }
      if (types.includes('sublocality_level_1') || types.includes('sublocality')) {
        sublocality = c.longText || c.shortText || '';
      }
      if (types.includes('locality')) {
        locality = c.longText || c.shortText || '';
      }
      if (types.includes('administrative_area_level_2')) {
        adminArea2 = c.longText || c.shortText || '';
      }
    });
  }

  let calleYAltura = '';
  if (route && streetNumber) {
    calleYAltura = `${route} N° ${streetNumber}`;
  } else if (route) {
    calleYAltura = route;
  }

  let localidad = sublocality || locality || adminArea2 || 'La Plata';

  return { calleYAltura, localidad, route, streetNumber };
}

function initAutocompleteModalOrden() {
  const el = document.getElementById('clienteDomCalle');
  if (!el) return;

  if (!el._modalInputEventListenerAdded) {
    el._modalInputEventListenerAdded = true;
    el.addEventListener('input', () => {
      gModalOrdenUbicacionConfirmada = false;
      actualizarIndicadorUbicacionModalOrden();
    });
  }

  conectarAutocompleteAInput('clienteDomCalle', (details, inputEl) => {
    if (details) {
      const info = extraereInformacionAddressComponents(details.addressComponents);
      if (info.calleYAltura) {
        inputEl.value = info.calleYAltura.toUpperCase();
      } else if (details.formattedAddress) {
        inputEl.value = details.formattedAddress.split(',')[0].trim().toUpperCase();
      }

      if (info.localidad) {
        const locEl = document.getElementById('clienteDomLoc');
        if (locEl) locEl.value = info.localidad.toUpperCase();
      }

      if (details.location) {
        gModalOrdenCoords = { lat: details.location.latitude, lng: details.location.longitude };
        gModalOrdenUbicacionConfirmada = true;
        actualizarIndicadorUbicacionModalOrden();
        desplegarMiniMapaModalOrden();
      }
    }
  });
}

function actualizarIndicadorUbicacionModalOrden() {
  const box = document.getElementById('modalOrdenUbicacionStatusBox');
  const txt = document.getElementById('modalOrdenUbicacionText');
  const btnBuscar = document.getElementById('btnModalOrdenBuscarMapa');
  const btnPin = document.getElementById('btnModalOrdenVerAjustarPin');
  if (!box || !txt) return;

  if (gModalOrdenUbicacionConfirmada && gModalOrdenCoords) {
    box.style.background = '#f0fdf4';
    box.style.borderColor = '#22c55e';
    txt.style.color = '#15803d';
    txt.innerText = '✅ Ubicación exacta confirmada en el mapa';
    if (btnBuscar) btnBuscar.style.display = 'none';
    if (btnPin) {
      btnPin.style.display = 'inline-flex';
      btnPin.innerText = '📍 Ver / Ajustar pin';
    }
  } else {
    box.style.background = '#fffbeb';
    box.style.borderColor = '#f59e0b';
    txt.style.color = '#b45309';
    txt.innerText = '⚠️ Dirección sin confirmar en el mapa';
    if (btnBuscar) btnBuscar.style.display = 'inline-flex';
    if (btnPin) {
      btnPin.style.display = 'inline-flex';
      btnPin.innerText = '📍 Ver / Ajustar pin';
    }
  }
}

async function buscarDireccionEnMapaModalOrden() {
  const calle = (document.getElementById('clienteDomCalle')?.value || '').trim();
  const loc = (document.getElementById('clienteDomLoc')?.value || 'La Plata').trim();

  if (!calle) {
    if (typeof mostrarAlertaCustom === 'function') {
      mostrarAlertaCustom("Por favor ingrese Calle y Altura antes de buscar en el mapa.");
    } else {
      alert("Por favor ingrese Calle y Altura antes de buscar en el mapa.");
    }
    return;
  }

  const query = `${calle}, ${loc}, Buenos Aires, Argentina`;

  if (!gGeocoder && window.google && window.google.maps) {
    gGeocoder = new google.maps.Geocoder();
  }

  if (gGeocoder) {
    gGeocoder.geocode({ address: query }, (results, status) => {
      if (status === 'OK' && results && results[0]) {
        const locRes = results[0].geometry.location;
        gModalOrdenCoords = { lat: locRes.lat(), lng: locRes.lng() };
        gModalOrdenUbicacionConfirmada = true;
        actualizarIndicadorUbicacionModalOrden();
        desplegarMiniMapaModalOrden();
      } else {
        if (typeof mostrarAlertaCustom === 'function') {
          mostrarAlertaCustom("⚠️ No se pudo ubicar la dirección en el mapa. Intente ser más específico o ajuste el pin manualmente.");
        } else {
          alert("⚠️ No se pudo ubicar la dirección en el mapa. Intente ser más específico o ajuste el pin manualmente.");
        }
      }
    });
  } else {
    if (typeof mostrarAlertaCustom === 'function') {
      mostrarAlertaCustom("⚠️ El servicio de mapas de Google no está disponible aún. Por favor reintente.");
    } else {
      alert("⚠️ El servicio de mapas de Google no está disponible aún.");
    }
  }
}

function toggleMiniMapaModalOrden() {
  const container = document.getElementById('modalOrdenMiniMapaContainer');
  if (!container) return;

  if (container.style.display === 'block') {
    container.style.display = 'none';
  } else {
    desplegarMiniMapaModalOrden();
  }
}

function desplegarMiniMapaModalOrden() {
  const container = document.getElementById('modalOrdenMiniMapaContainer');
  const mapEl = document.getElementById('modalOrdenMiniMap');
  if (!container || !mapEl) return;

  container.style.display = 'block';

  const pos = gModalOrdenCoords || TALLER_UBICACION;

  if (!gModalOrdenMiniMap && window.google && window.google.maps) {
    gModalOrdenMiniMap = new google.maps.Map(mapEl, {
      center: pos,
      zoom: 15,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false
    });

    gModalOrdenMarker = new google.maps.Marker({
      position: pos,
      map: gModalOrdenMiniMap,
      draggable: true,
      title: 'Arrastrá el pin para ajustar la ubicación exacta'
    });

    gModalOrdenMarker.addListener('dragend', (evt) => {
      const lat = evt.latLng.lat();
      const lng = evt.latLng.lng();
      gModalOrdenCoords = { lat, lng };
      gModalOrdenUbicacionConfirmada = true;
      actualizarIndicadorUbicacionModalOrden();
    });
  } else if (gModalOrdenMiniMap && window.google && window.google.maps) {
    gModalOrdenMiniMap.setCenter(pos);
    if (gModalOrdenMarker) {
      gModalOrdenMarker.setPosition(pos);
    }
    setTimeout(() => {
      if (window.google && window.google.maps) {
        google.maps.event.trigger(gModalOrdenMiniMap, 'resize');
        gModalOrdenMiniMap.setCenter(pos);
      }
    }, 100);
  }
}

async function buscarSugerenciasPlaces(query, dropdownEl, inputEl, onSelectCallback) {
  try {
    const resp = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": GOOGLE_MAPS_API_KEY
      },
      body: JSON.stringify({
        input: query,
        includedRegionCodes: ["ar"],
        locationBias: {
          circle: {
            center: {
              latitude: -34.9205,
              longitude: -57.9536
            },
            radius: 30000.0
          }
        }
      })
    });

    if (!resp.ok) {
      const errTxt = await resp.text();
      console.error("Error en Places Autocomplete API:", resp.status, resp.statusText, errTxt);
      dropdownEl.style.display = 'none';
      return;
    }

    const data = await resp.json();
    const suggestions = data.suggestions || [];
    if (suggestions.length === 0) {
      dropdownEl.style.display = 'none';
      dropdownEl.innerHTML = '';
      return;
    }

    dropdownEl.innerHTML = '';
    suggestions.forEach(item => {
      const pred = item.placePrediction;
      if (!pred) return;
      const placeId = pred.placeId || (pred.place ? pred.place.replace('places/', '') : '');
      const textMain = pred.structuredFormat?.mainText?.text || pred.text?.text || '';
      const textSecondary = pred.structuredFormat?.secondaryText?.text || '';
      const fullText = pred.text?.text || `${textMain} ${textSecondary}`.trim();

      const optionDiv = document.createElement('div');
      optionDiv.style.cssText = `
        padding: 8px 12px;
        cursor: pointer;
        border-bottom: 1px solid var(--border, #f1f5f9);
        font-size: 0.85rem;
        line-height: 1.35;
      `;
      optionDiv.innerHTML = `<strong>${textMain}</strong> <small style="color:#64748b; font-size: 0.78rem;">${textSecondary}</small>`;

      optionDiv.addEventListener('mouseenter', () => {
        optionDiv.style.background = 'var(--input-bg, #f8fafc)';
      });
      optionDiv.addEventListener('mouseleave', () => {
        optionDiv.style.background = 'transparent';
      });

      optionDiv.addEventListener('click', async () => {
        dropdownEl.style.display = 'none';
        inputEl.value = fullText;
        if (placeId) {
          const details = await obtenerDetallesPlace(placeId);
          if (details) {
            const formatted = details.formattedAddress || fullText;
            inputEl.value = formatted;
            if (details.location) {
              const pos = { lat: details.location.latitude, lng: details.location.longitude };
              const key = formatted.trim().toLowerCase();
              gCoordsCache[key] = pos;
              try {
                localStorage.setItem('coords_cache_' + key, JSON.stringify(pos));
              } catch(e) {}
              if (onSelectCallback) onSelectCallback(details, inputEl);
            }
          } else {
            if (onSelectCallback) onSelectCallback(null, inputEl);
          }
        } else {
          if (onSelectCallback) onSelectCallback(null, inputEl);
        }
      });

      dropdownEl.appendChild(optionDiv);
    });

    dropdownEl.style.display = 'block';

  } catch (err) {
    console.error("Error en llamada fetch a Places Autocomplete:", err);
    dropdownEl.style.display = 'none';
  }
}

async function obtenerDetallesPlace(placeId) {
  if (!placeId) return null;
  const cleanId = placeId.replace('places/', '');
  try {
    const resp = await fetch(`https://places.googleapis.com/v1/places/${cleanId}`, {
      method: "GET",
      headers: {
        "X-Goog-Api-Key": GOOGLE_MAPS_API_KEY,
        "X-Goog-FieldMask": "location,formattedAddress"
      }
    });
    if (!resp.ok) {
      const errTxt = await resp.text();
      console.error("Error obteniendo detalles de Place:", resp.status, resp.statusText, errTxt);
      return null;
    }
    return await resp.json();
  } catch (e) {
    console.error("Error fetch details place:", e);
    return null;
  }
}

function mostrarAvisoErrorMapa(mensaje) {
  const el = document.getElementById('rutaMapErrorNotice');
  const txt = document.getElementById('rutaMapErrorNoticeText');
  if (el && txt) {
    txt.innerText = mensaje;
    el.style.display = 'block';
  }
}

function ocultarAvisoErrorMapa() {
  const el = document.getElementById('rutaMapErrorNotice');
  if (el) {
    el.style.display = 'none';
  }
}

function actualizarResumenRuta(totalMeters, totalDurationSecs, countActivas, countOmitidas) {
  const elDist = document.getElementById('resumenDistanciaTotal');
  const elTiempo = document.getElementById('resumenTiempoTotal');
  const elSt = document.getElementById('resumenParadasSt');

  if (elDist) {
    const km = (totalMeters / 1000).toFixed(1);
    elDist.innerText = `${km} km`;
  }

  if (elTiempo) {
    const totalMins = Math.max(0, Math.round(totalDurationSecs / 60));
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    if (h > 0) {
      elTiempo.innerText = `${h}h ${m}min`;
    } else {
      elTiempo.innerText = `${m} min`;
    }
  }

  if (elSt) {
    elSt.innerText = `${countActivas} activas / ${countOmitidas} omitidas`;
  }
}

function cambiarSubtabMetricas(subtabName) {
  const btnRuta = document.getElementById('btnSubtabMetricasRuta');
  const btnStats = document.getElementById('btnSubtabMetricasStats');
  const subRuta = document.getElementById('subtabMetricasRuta');
  const subStats = document.getElementById('subtabMetricasStats');

  if (!subRuta || !subStats) return;

  if (subtabName === 'ruta') {
    if (btnRuta) btnRuta.classList.add('active');
    if (btnStats) btnStats.classList.remove('active');
    subRuta.style.display = 'block';
    subRuta.classList.add('active');
    subStats.style.display = 'none';
    subStats.classList.remove('active');

    setTimeout(() => {
      if (gMapRuta && window.google && window.google.maps) {
        google.maps.event.trigger(gMapRuta, 'resize');
        gMapRuta.setCenter(TALLER_UBICACION);
      }
    }, 150);
  } else {
    if (btnStats) btnStats.classList.add('active');
    if (btnRuta) btnRuta.classList.remove('active');
    subStats.style.display = 'block';
    subStats.classList.add('active');
    subRuta.style.display = 'none';
    subRuta.classList.remove('active');
  }
}

function inicializarMapaMetricas() {
  actualizarMetricasNegocio();
  inicializarModuloRutas();
  inicializarMapaCoberturaMetricas();
}

function inicializarModuloRutas() {
  cargarConfigRutaGlobal();
  const fechaInput = document.getElementById('rutaFechaInput');
  if (fechaInput && !fechaInput.value) {
    const hoy = new Date();
    const YYYY = hoy.getFullYear();
    const MM = String(hoy.getMonth() + 1).padStart(2, '0');
    const DD = String(hoy.getDate()).padStart(2, '0');
    fechaInput.value = `${YYYY}-${MM}-${DD}`;
  }

  if (window.google && window.google.maps) {
    initGoogleMapsModuloRutas();
  } else {
    setTimeout(() => {
      if (window.google && window.google.maps) {
        initGoogleMapsModuloRutas();
      }
    }, 800);
  }
}

function initGoogleMapsModuloRutas() {
  const mapEl = document.getElementById('rutaGoogleMap');
  if (!mapEl) return;

  if (!gMapRuta) {
    gMapRuta = new google.maps.Map(mapEl, {
      center: TALLER_UBICACION,
      zoom: 12,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true
    });

    gGeocoder = new google.maps.Geocoder();
  }

  initAutocompleteCamposRuta();
  cargarOrdenesRuta();
}

function toggleTraficoLayer() {
  const btn = document.getElementById('btnToggleTrafico');
  if (!gMapRuta || !window.google || !window.google.maps) return;

  if (gTrafficLayer && gTrafficLayer.getMap()) {
    gTrafficLayer.setMap(null);
    if (btn) {
      btn.style.background = '#ffffff';
      btn.style.color = '#1e293b';
      btn.style.borderColor = '#cbd5e1';
      btn.innerText = '🚦 Tráfico en vivo';
    }
  } else {
    if (!gTrafficLayer) {
      gTrafficLayer = new google.maps.TrafficLayer();
    }
    gTrafficLayer.setMap(gMapRuta);
    if (btn) {
      btn.style.background = '#22c55e';
      btn.style.color = '#ffffff';
      btn.style.borderColor = '#16a34a';
      btn.innerText = '🚦 Tráfico ACTIVADO';
    }
  }
}

function obtenerParadasExtrasStorage(fechaSel) {
  if (!fechaSel) return [];
  try {
    const raw = localStorage.getItem(`rutas_extras_${fechaSel}`);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function guardarParadasExtrasStorage(fechaSel, extras) {
  if (!fechaSel) return;
  localStorage.setItem(`rutas_extras_${fechaSel}`, JSON.stringify(extras || []));
}

function obtenerOmitidasStorage(fechaSel) {
  if (!fechaSel) return [];
  try {
    const raw = localStorage.getItem(`rutas_omitidas_${fechaSel}`);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function guardarOmitidasStorage(fechaSel, idsOmitidas) {
  if (!fechaSel) return;
  localStorage.setItem(`rutas_omitidas_${fechaSel}`, JSON.stringify(idsOmitidas || []));
}

function toggleExcluirParadaRuta(id) {
  const fechaInput = document.getElementById('rutaFechaInput');
  const fechaSel = fechaInput ? fechaInput.value : '';
  let omitidas = obtenerOmitidasStorage(fechaSel);

  if (omitidas.includes(id)) {
    omitidas = omitidas.filter(x => x !== id);
  } else {
    omitidas.push(id);
  }
  guardarOmitidasStorage(fechaSel, omitidas);

  const item = gOrdenesRutaData.find(o => o.id === id);
  if (item) {
    item.omitidaRuta = omitidas.includes(id);
  }
  renderizarModuloRuta();
}

function abrirModalParadaExtra() {
  const modal = document.getElementById('modalParadaExtra');
  if (modal) modal.style.display = 'flex';
  initAutocompleteCamposRuta();
}

function cerrarModalParadaExtra() {
  const modal = document.getElementById('modalParadaExtra');
  if (modal) modal.style.display = 'none';
}

async function guardarParadaExtra(e) {
  if (e) e.preventDefault();
  const fechaInput = document.getElementById('rutaFechaInput');
  const fechaSel = fechaInput ? fechaInput.value : '';

  const etiqueta = document.getElementById('extraEtiquetaInput')?.value || '';
  const direccion = document.getElementById('extraDireccionInput')?.value || '';
  const horaDesde = document.getElementById('extraHoraDesdeInput')?.value || '';
  const horaHasta = document.getElementById('extraHoraHastaInput')?.value || '';
  const duracionMin = document.getElementById('extraDuracionMinInput')?.value || '15';
  const notas = document.getElementById('extraNotasInput')?.value || '';

  if (!etiqueta.trim() || !direccion.trim()) {
    alert("Por favor completá etiqueta y dirección.");
    return;
  }

  const btnGuardar = document.getElementById('btnGuardarExtra');
  if (btnGuardar) {
    btnGuardar.disabled = true;
    btnGuardar.innerText = '💾 Geocodificando...';
  }

  const coords = await resolverCoordenadasDireccion(direccion);

  const extraObj = {
    id: 'extra_' + Date.now(),
    esExtra: true,
    clienteNombre: etiqueta.trim(),
    clienteDomCalle: direccion.trim(),
    clienteDomLoc: '',
    equipoClase: 'PARADA EXTRA',
    tipoVisita: 'EXTRA',
    horaDesde: horaDesde,
    horaHasta: horaHasta,
    duracionMin: Number(duracionMin) || 15,
    notas: notas.trim(),
    lat: coords ? coords.lat : TALLER_UBICACION.lat,
    lng: coords ? coords.lng : TALLER_UBICACION.lng,
    coordenadas: coords || { ...TALLER_UBICACION },
    fechaRuta: fechaSel,
    ordenRuta: gOrdenesRutaData.length + 1
  };

  const extras = obtenerParadasExtrasStorage(fechaSel);
  extras.push(extraObj);
  guardarParadasExtrasStorage(fechaSel, extras);

  if (btnGuardar) {
    btnGuardar.disabled = false;
    btnGuardar.innerText = '💾 Guardar Parada Extra';
  }

  const etiqInp = document.getElementById('extraEtiquetaInput');
  const dirInp = document.getElementById('extraDireccionInput');
  const notInp = document.getElementById('extraNotasInput');
  if (etiqInp) etiqInp.value = '';
  if (dirInp) dirInp.value = '';
  if (notInp) notInp.value = '';

  cerrarModalParadaExtra();
  await cargarOrdenesRuta();
}

function eliminarParadaExtra(extraId) {
  if (!confirm("¿Eliminar esta parada extra de la ruta?")) return;
  const fechaInput = document.getElementById('rutaFechaInput');
  const fechaSel = fechaInput ? fechaInput.value : '';

  let extras = obtenerParadasExtrasStorage(fechaSel);
  extras = extras.filter(x => x.id !== extraId);
  guardarParadasExtrasStorage(fechaSel, extras);

  let omitidas = obtenerOmitidasStorage(fechaSel);
  omitidas = omitidas.filter(x => x !== extraId);
  guardarOmitidasStorage(fechaSel, omitidas);

  cargarOrdenesRuta();
}

async function cargarOrdenesRuta() {
  const fechaInput = document.getElementById('rutaFechaInput');
  const fechaSel = fechaInput ? fechaInput.value : '';

  if (!todasesOrdenes || !Array.isArray(todasesOrdenes)) return;

  const activas = todasesOrdenes.filter(o => !o.eliminado && !esOrdenExcluidaDeRuta(o));

  let asignadas = activas.filter(o => {
    if (o.fechaRuta && o.fechaRuta === fechaSel) return true;
    if (!o.fechaRuta) {
      const modUbic = (o.modalidadUbicacion || obtenerUbicacionEfectiva(o) || '').toUpperCase();
      const estUpper = (o.estado || '').toUpperCase();
      const esDomicilio = modUbic.includes('DOMICILIO') || estUpper.includes('DOMICILIO') || estUpper === 'EN DOMICILIO (SIN RETIRAR)';
      const esPendEntrega = estUpper === 'PEND. ENTREGA' || estUpper === 'PEND. CONTACTO';
      if (esDomicilio || esPendEntrega) return true;
    }
    return false;
  });

  const extrasList = obtenerParadasExtrasStorage(fechaSel);
  let combinadas = [...asignadas, ...extrasList];

  const idsOmitidas = obtenerOmitidasStorage(fechaSel);
  combinadas.forEach(o => {
    o.omitidaRuta = idsOmitidas.includes(o.id);
  });

  combinadas.sort((a, b) => {
    const ordA = typeof a.ordenRuta === 'number' ? a.ordenRuta : 999;
    const ordB = typeof b.ordenRuta === 'number' ? b.ordenRuta : 999;
    return ordA - ordB;
  });

  gOrdenesRutaData = combinadas;

  poblarSelectAgregarOrdenRuta(activas, asignadas);

  await geocodificarOrdenesFaltantes(gOrdenesRutaData);

  renderizarModuloRuta();
}

function poblarSelectAgregarOrdenRuta(activas, asignadas) {
  const selectEl = document.getElementById('rutaAgregarOrdenSelect');
  if (!selectEl) return;

  const idsAsignadas = new Set(asignadas.map(a => a.id));
  const noAsignadas = activas.filter(o => !idsAsignadas.has(o.id) && !esOrdenExcluidaDeRuta(o));

  selectEl.innerHTML = '<option value="">-- Seleccionar orden --</option>';
  noAsignadas.forEach(o => {
    const num = o.numeroReparacion || o.numeroOrden || o.id;
    const cli = (o.clienteNombre || 'Cliente').toUpperCase();
    const eq = (o.equipoClase || o.equipo || 'Equipo').toUpperCase();
    const option = document.createElement('option');
    option.value = o.id;
    option.textContent = `#${num} - ${cli} (${eq})`;
    selectEl.appendChild(option);
  });
}

async function geocodificarOrdenesFaltantes(ordenesList) {
  if (!gGeocoder) return;

  for (const o of ordenesList) {
    if ((o.lat && o.lng) || (o.coordenadas && o.coordenadas.lat && o.coordenadas.lng)) {
      if (!o.lat && o.coordenadas) {
        o.lat = o.coordenadas.lat;
        o.lng = o.coordenadas.lng;
      }
      continue;
    }

    const calle = (o.clienteDomCalle || '').trim();
    const loc = (o.clienteDomLoc || 'La Plata').trim();

    if (!calle || calle.toUpperCase().includes('A COORDINAR')) {
      o._sinUbicacion = true;
      continue;
    }

    const addressQuery = `${calle}, ${loc}, Buenos Aires, Argentina`;

    try {
      const results = await new Promise((resolve) => {
        gGeocoder.geocode({ address: addressQuery }, (res, status) => {
          if (status === 'OK' && res && res[0]) resolve(res[0]);
          else resolve(null);
        });
      });

      if (results) {
        const lat = results.geometry.location.lat();
        const lng = results.geometry.location.lng();
        o.lat = lat;
        o.lng = lng;
        o.coordenadas = { lat, lng };
        o._sinUbicacion = false;

        db.collection('ordenes').doc(o.id).update({
          lat: lat,
          lng: lng,
          coordenadas: { lat: lat, lng: lng }
        }).catch(e => console.warn("Error guardando coords en Firestore:", e));
      } else {
        o._sinUbicacion = true;
      }
    } catch (err) {
      o._sinUbicacion = true;
    }
  }
}

function renderizarModuloRuta() {
  const filtroSelect = document.getElementById('rutaFiltroTipo');
  const tipoFiltro = filtroSelect ? filtroSelect.value : 'TODAS';

  let listado = [...gOrdenesRutaData];
  if (tipoFiltro !== 'TODAS') {
    listado = listado.filter(o => determinarTipoVisita(o) === tipoFiltro);
  }

  const activas = listado.filter(o => !o.omitidaRuta);
  const omitidas = listado.filter(o => o.omitidaRuta === true);

  const validActiveStops = activas.filter(o => o.lat && o.lng);
  calcularETAsRuta(validActiveStops);

  const listadoFinal = [...activas, ...omitidas];

  const countBadge = document.getElementById('paradasCount');
  if (countBadge) countBadge.innerText = activas.length;

  renderizarListaStopsHTML(listadoFinal);
  renderizarMapaYMarcadores(activas);

  let totalDistMeters = 0;
  let totalDurationSecs = 0;
  if (validActiveStops.length > 0) {
    let prevLat = TALLER_UBICACION.lat;
    let prevLng = TALLER_UBICACION.lng;
    validActiveStops.forEach(s => {
      const dKm = haversineDistKm(prevLat, prevLng, Number(s.lat), Number(s.lng));
      totalDistMeters += dKm * 1000;
      totalDurationSecs += Math.max(3, Math.round((dKm / 25) * 60)) * 60;
      prevLat = Number(s.lat);
      prevLng = Number(s.lng);
    });
  }
  actualizarResumenRuta(totalDistMeters, totalDurationSecs, activas.length, omitidas.length);
}

function determinarTipoVisita(orden) {
  if (orden.esExtra || orden.tipoVisita === 'EXTRA') return 'EXTRA';
  if (orden.tipoVisita) return orden.tipoVisita;
  const estUpper = (orden.estado || '').toUpperCase();
  const modUpper = (orden.modalidadUbicacion || '').toUpperCase();

  if (estUpper === 'PEND. ENTREGA' || modUpper.includes('ENTREGA')) return 'Entrega';
  if (estUpper.includes('VISITA') || modUpper.includes('TÉCNICA')) return 'Visita Técnica';
  return 'Retiro';
}

function toggleStopCardDetail(ordenId, event) {
  if (event) event.stopPropagation();
  const detailEl = document.getElementById(`stopDetail_${ordenId}`);
  const chevronEl = document.getElementById(`chevron_${ordenId}`);
  if (!detailEl) return;
  const isHidden = window.getComputedStyle(detailEl).display === 'none' || detailEl.style.display === 'none';
  if (isHidden) {
    detailEl.style.display = 'block';
    if (chevronEl) chevronEl.innerText = '▴';
  } else {
    detailEl.style.display = 'none';
    if (chevronEl) chevronEl.innerText = '▾';
  }
}

function generarSubCardControles(orden, tipo) {
  const horaDesde = (orden.horaDesde !== undefined && orden.horaDesde !== null) ? orden.horaDesde : (orden.franjaHoraria ? parseFranjaHoraDesde(orden.franjaHoraria) : '');
  const horaHasta = (orden.horaHasta !== undefined && orden.horaHasta !== null) ? orden.horaHasta : (orden.franjaHoraria ? parseFranjaHoraHasta(orden.franjaHoraria) : '');
  const duracionMin = orden.duracionMin || Number(document.getElementById('rutaTiempoBaseMin')?.value) || 15;
  const esExtra = !!orden.esExtra;
  const prio = orden.prioridadRuta || 'auto';
  const esOmitida = orden.omitidaRuta === true;

  const selectTipo = esExtra ? '<span class="badge-extra-tag" style="font-size:0.75rem; font-weight:700; color:#8b5cf6; padding: 2px 6px; background:#f3e8ff; border-radius:4px;">📌 Extra</span>' : `
    <select onchange="guardarTipoVisitaOrdenRuta('${orden.id}', this.value)" style="padding: 0.25rem 0.4rem; font-size: 0.78rem; border: 1.5px solid var(--border); border-radius: 6px; background: var(--input-bg); color: var(--input-text);">
      <option value="Retiro" ${tipo === 'Retiro' ? 'selected' : ''}>📦 Retiro</option>
      <option value="Entrega" ${tipo === 'Entrega' ? 'selected' : ''}>🤝 Entrega</option>
      <option value="Visita Técnica" ${tipo === 'Visita Técnica' ? 'selected' : ''}>🛠️ Visita Técnica</option>
    </select>`;

  const selectPrioridad = `
    <select onchange="guardarPrioridadOrdenRuta('${orden.id}', this.value)" title="Prioridad de posición en la ruta" style="padding: 0.25rem 0.4rem; font-size: 0.78rem; border: 1.5px solid var(--border); border-radius: 6px; background: var(--input-bg); color: var(--input-text);">
      <option value="auto" ${prio === 'auto' ? 'selected' : ''}>🔄 Auto</option>
      <option value="first" ${prio === 'first' ? 'selected' : ''}>⬆️ Primero</option>
      <option value="last" ${prio === 'last' ? 'selected' : ''}>⬇️ Último</option>
    </select>`;

  const btnOmitirToggle = esOmitida
    ? `<button type="button" class="btn-sm" style="background:#16a34a; color:#fff; border:none; padding:4px 8px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;" onclick="toggleExcluirParadaRuta('${orden.id}')" title="Incluir de nuevo en la ruta">✅ Incluir</button>`
    : `<button type="button" class="btn-sm" style="background:#dc2626; color:#fff; border:none; padding:4px 8px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;" onclick="toggleExcluirParadaRuta('${orden.id}')" title="Omitir de la ruta de hoy">🚫 Omitir</button>`;

  const deleteBtnAction = esExtra
    ? `<button type="button" class="btn-icon-sm btn-del-sm" onclick="eliminarParadaExtra('${orden.id}'); event.stopPropagation();" title="Eliminar parada extra">🗑️</button>`
    : `<button type="button" class="btn-icon-sm btn-del-sm" onclick="quitarOrdenRuta('${orden.id}'); event.stopPropagation();" title="Quitar de la ruta">🗑️</button>`;

  return `
    <div class="ruta-stop-controls" style="display: flex; flex-direction: column; gap: 8px; margin-top: 6px;">
      <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
        <label style="font-size: 0.73rem; font-weight: 700; color: var(--text-muted); display: inline-flex; align-items: center; gap: 4px;">Desde: <input type="time" value="${meEsc(horaDesde)}" onchange="guardarHorariosOrdenRuta('${orden.id}', this.value, null, null)" style="padding: 2px 4px; font-size: 0.76rem; border: 1.5px solid var(--border); border-radius: 6px; background: var(--input-bg); color: var(--input-text);"></label>
        <label style="font-size: 0.73rem; font-weight: 700; color: var(--text-muted); display: inline-flex; align-items: center; gap: 4px;">Hasta: <input type="time" value="${meEsc(horaHasta)}" onchange="guardarHorariosOrdenRuta('${orden.id}', null, this.value, null)" style="padding: 2px 4px; font-size: 0.76rem; border: 1.5px solid var(--border); border-radius: 6px; background: var(--input-bg); color: var(--input-text);"></label>
        <label style="font-size: 0.73rem; font-weight: 700; color: var(--text-muted); display: inline-flex; align-items: center; gap: 4px;">Estadía: <input type="number" value="${duracionMin}" min="1" max="180" onchange="guardarHorariosOrdenRuta('${orden.id}', null, null, this.value)" style="width: 44px; padding: 2px 4px; font-size: 0.76rem; border: 1.5px solid var(--border); border-radius: 6px; background: var(--input-bg); color: var(--input-text);">m</label>
      </div>
      <div style="display: flex; gap: 6px; align-items: center; justify-content: space-between; flex-wrap: wrap;">
        <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
          ${selectTipo}
          ${selectPrioridad}
          <div style="display: flex; gap: 3px;">
            <button type="button" class="ruta-btn-reorder" onclick="moverOrdenRuta('${orden.id}', -1)" title="Subir orden" style="padding: 2px 6px; font-size: 0.75rem;">▲</button>
            <button type="button" class="ruta-btn-reorder" onclick="moverOrdenRuta('${orden.id}', 1)" title="Bajar orden" style="padding: 2px 6px; font-size: 0.75rem;">▼</button>
          </div>
        </div>
        <div style="display: flex; gap: 6px; align-items: center;">
          ${btnOmitirToggle}
          <button type="button" class="btn-sm" style="background:#eab308; color:#fff; border:none; padding:4px 8px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;" onclick="ajustarUbicacionEnMapa('${orden.id}')" title="Ajustar ubicación manual">📍 Ajustar</button>
          ${deleteBtnAction}
        </div>
      </div>
    </div>
  `;
}

function renderizarListaStopsHTML(listado) {
  const container = document.getElementById('rutaListaStops');
  if (!container) return;
  if (listado.length === 0) {
    container.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 2.5rem 1rem;">📍 No hay paradas en la ruta para el filtro seleccionado.</div>`;
    return;
  }
  let numActiveIndex = 0;
  let html = '';
  listado.forEach((orden) => {
    const esOmitida = orden.omitidaRuta === true;
    let numStopStr = '--';
    if (!esOmitida) {
      numActiveIndex++;
      numStopStr = `#${numActiveIndex}`;
    }

    const tipo = determinarTipoVisita(orden);
    let classTipo = 'tipo-retiro';
    let tipoShort = 'RETIRO';
    if (tipo === 'Entrega') { classTipo = 'tipo-entrega'; tipoShort = 'ENTREGA'; }
    if (tipo === 'Visita Técnica') { classTipo = 'tipo-visita'; tipoShort = 'VISITA'; }
    if (tipo === 'EXTRA') { classTipo = 'tipo-extra'; tipoShort = 'EXTRA'; }

    const cliente = meEsc(orden.clienteNombre || orden.cliente || 'Cliente');
    const numRep = orden.esExtra ? 'EXTRA' : meEsc(orden.numeroReparacion || orden.numeroOrden || orden.id);
    const equipo = orden.esExtra ? (orden.notas ? `📝 ${meEsc(orden.notas)}` : 'Parada Extra') : meEsc(((orden.equipoClase || '') + ' ' + (orden.equipoMarca || '') + ' ' + (orden.equipoModelo || '')).trim() || 'Equipo');
    const calle = meEsc(orden.clienteDomCalle || '');
    const loc = meEsc(orden.clienteDomLoc || 'La Plata');
    const dirTexto = calle ? (loc ? `${calle}, ${loc}` : calle) : 'A COORDINAR';

    const esSinUbic = orden._sinUbicacion || (!orden.lat && !calle) || calle.toUpperCase().includes('A COORDINAR');
    const badgeSinUbic = esSinUbic ? '<span class="badge-sin-ubicacion">Sin ub.</span>' : '';

    let legText = '';
    if (!esOmitida && orden._legMins !== undefined) {
      legText = `🚗 ${orden._legMins}m`;
    }

    let etaText = '';
    if (!esOmitida && orden._etaLlegada) {
      etaText = `🕒 ${orden._etaLlegada}`;
    }

    let warningSugerenciaHtml = '';
    if (!esOmitida && orden._sugerenciaOmitir) {
      warningSugerenciaHtml = `
        <div style="background: #fef3c7; color: #92400e; border: 1px solid #fde68a; padding: 5px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; margin-bottom: 6px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 4px;">
          <span>⚠️ Conviene omitir</span>
          <button type="button" onclick="toggleExcluirParadaRuta('${orden.id}')" style="background: #d97706; color: white; border: none; padding: 2px 6px; border-radius: 4px; font-size: 0.72rem; font-weight: 700; cursor: pointer;">Omitir</button>
        </div>
      `;
    }

    const cardClass = `ruta-stop-card ${classTipo} ${esOmitida ? 'omitida' : ''}`;
    const badgeOmitida = esOmitida ? '<span style="background:#64748b; color:#fff; font-size:0.7rem; padding:1px 5px; border-radius:4px; font-weight:bold;">OMITIDA</span>' : '';

    let badgePrioridad = '';
    if (orden.prioridadRuta === 'first') {
      badgePrioridad = `<span style="background:#0284c7; color:#fff; font-size:0.7rem; padding:1px 5px; border-radius:4px; font-weight:bold;" title="Fijado al inicio">⬆️ Primero</span>`;
    } else if (orden.prioridadRuta === 'last') {
      badgePrioridad = `<span style="background:#7c3aed; color:#fff; font-size:0.7rem; padding:1px 5px; border-radius:4px; font-weight:bold;" title="Fijado al final">⬇️ Último</span>`;
    }

    const controlesHtml = generarSubCardControles(orden, tipo);

    html += `
      <div class="${cardClass}" id="stopCard_${orden.id}">
        <!-- FILA PRINCIPAL COMPACTA (SIEMPRE VISIBLE) -->
        <div class="ruta-stop-row-main" onclick="toggleStopCardDetail('${orden.id}', event)">
          <div class="ruta-stop-row-left">
            <span class="ruta-stop-badge-num ${classTipo}">${numStopStr} ${tipoShort}</span>
            <div class="ruta-stop-row-info">
              <div class="ruta-stop-row-title">
                <span class="ruta-stop-cliente-name">${cliente}</span>
                ${badgeSinUbic}
                ${badgeOmitida}
                ${badgePrioridad}
              </div>
              <div class="ruta-stop-row-sub">
                <span class="ruta-stop-dir-text" title="${dirTexto}">📍 ${dirTexto}</span>
                ${etaText ? `<span class="ruta-stop-eta-badge">${etaText}</span>` : ''}
                ${legText ? `<span class="ruta-stop-leg-badge">${legText}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="ruta-stop-row-actions" onclick="event.stopPropagation()">
            ${!orden.esExtra ? `<button type="button" class="btn-icon-sm btn-wa" onclick="enviarWhatsAppRuta('${orden.id}'); event.stopPropagation();" title="WhatsApp">📲</button>` : ''}
            ${!orden.esExtra ? `<button type="button" class="btn-icon-sm btn-open" onclick="abrirOrdenDesdeRuta('${orden.id}'); event.stopPropagation();" title="Abrir Orden">👁️</button>` : ''}
            <button type="button" class="btn-icon-sm" onclick="toggleStopCardDetail('${orden.id}', event)" title="Ver detalle">
              <span id="chevron_${orden.id}">▾</span>
            </button>
          </div>
        </div>

        <!-- DETALLE DESPLEGABLE (AL TOCAR LA FILA) -->
        <div class="ruta-stop-detail" id="stopDetail_${orden.id}" style="display: none;">
          ${warningSugerenciaHtml}
          <div style="font-size: 0.78rem; color: var(--text-muted); margin-bottom: 6px; font-weight: 600;">
            ${orden.esExtra ? (orden.notas ? '📝 ' + meEsc(orden.notas) : '📌 Parada Extra') : '📱 ' + equipo + ' · Ord #' + numRep}
            ${orden.clienteTelefono ? ` · 📞 <a href="tel:${orden.clienteTelefono}" style="color:#0284c7; font-weight:700;">${meEsc(orden.clienteTelefono)}</a>` : ''}
          </div>
          ${controlesHtml}
        </div>
      </div>
    `;
  });
  container.innerHTML = html;
}

function crearMarkerSvgStart() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="48" viewBox="0 0 38 48">
    <path d="M19 0C8.5 0 0 8.5 0 19c0 14.25 19 29 19 29s19-14.75 19-29C38 8.5 29.5 0 19 0z" fill="#16a34a" stroke="#ffffff" stroke-width="2"/>
    <circle cx="19" cy="19" r="13" fill="#ffffff"/>
    <text x="19" y="24" font-size="15" font-weight="900" fill="#16a34a" text-anchor="middle">S</text>
  </svg>`;
  return {
    url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
    scaledSize: new google.maps.Size(38, 48),
    anchor: new google.maps.Point(19, 48)
  };
}

function crearMarkerSvgEnd() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="48" viewBox="0 0 38 48">
    <path d="M19 0C8.5 0 0 8.5 0 19c0 14.25 19 29 19 29s19-14.75 19-29C38 8.5 29.5 0 19 0z" fill="#dc2626" stroke="#ffffff" stroke-width="2"/>
    <circle cx="19" cy="19" r="13" fill="#ffffff"/>
    <text x="19" y="24" font-size="15" font-weight="900" fill="#dc2626" text-anchor="middle">L</text>
  </svg>`;
  return {
    url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
    scaledSize: new google.maps.Size(38, 48),
    anchor: new google.maps.Point(19, 48)
  };
}

function crearMarkerSvgStartEnd() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="50" viewBox="0 0 40 50">
    <path d="M20 0C9 0 0 9 0 20c0 15 20 30 20 30s20-15 20-30C40 9 31 0 20 0z" fill="#15803d" stroke="#ffffff" stroke-width="2"/>
    <circle cx="20" cy="20" r="14" fill="#ffffff"/>
    <text x="20" y="25" font-size="13" font-weight="900" fill="#15803d" text-anchor="middle">S/L</text>
  </svg>`;
  return {
    url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
    scaledSize: new google.maps.Size(40, 50),
    anchor: new google.maps.Point(20, 50)
  };
}

function crearMarkerSvgIcon(numero, colorHex) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="46" viewBox="0 0 36 46">
    <path d="M18 0C8.06 0 0 8.06 0 18c0 13.5 18 28 18 28s18-14.5 18-28C36 8.06 27.94 0 18 0z" fill="${colorHex}" stroke="#ffffff" stroke-width="2"/>
    <circle cx="18" cy="18" r="12" fill="#ffffff"/>
    <text x="18" y="22" font-size="13" font-weight="bold" fill="${colorHex}" text-anchor="middle">${numero}</text>
  </svg>`;
  return {
    url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
    scaledSize: new google.maps.Size(36, 46),
    anchor: new google.maps.Point(18, 46)
  };
}

async function renderizarMapaYMarcadores(listado) {
  if (!gMapRuta || !window.google || !window.google.maps) return;

  gRouteMarkers.forEach(m => m.setMap(null));
  gRouteMarkers = [];

  const origenStr = document.getElementById('rutaSalidaOrigenInput')?.value || 'Calle 155 N° 1820, La Plata';
  const destStr = document.getElementById('rutaLlegadaDestinoInput')?.value || 'Calle 155 N° 1820, La Plata';

  const originPos = await resolverCoordenadasDireccion(origenStr);
  const destPos = await resolverCoordenadasDireccion(destStr);

  const bounds = new google.maps.LatLngBounds();
  bounds.extend(originPos);
  bounds.extend(destPos);

  const sonMismaUbicacion = (origenStr.trim().toLowerCase() === destStr.trim().toLowerCase()) ||
    (Math.abs(originPos.lat - destPos.lat) < 0.0001 && Math.abs(originPos.lng - destPos.lng) < 0.0001);

  if (sonMismaUbicacion) {
    const singleMarker = new google.maps.Marker({
      position: originPos,
      map: gMapRuta,
      title: `Inicio / Fin: ${origenStr}`,
      icon: crearMarkerSvgStartEnd()
    });
    const infoWindowSingle = new google.maps.InfoWindow({
      content: `<div style="padding:6px; font-weight:700; color:#0f172a;">🟢🏁 Inicio / Fin de Ruta: ${meEsc(origenStr)}</div>`
    });
    singleMarker.addListener('click', () => {
      if (gCurrentInfoWindow) gCurrentInfoWindow.close();
      infoWindowSingle.open(gMapRuta, singleMarker);
      gCurrentInfoWindow = infoWindowSingle;
    });
    gRouteMarkers.push(singleMarker);
  } else {
    const startMarker = new google.maps.Marker({
      position: originPos,
      map: gMapRuta,
      title: `Salida: ${origenStr}`,
      icon: crearMarkerSvgStart()
    });
    const infoWindowStart = new google.maps.InfoWindow({
      content: `<div style="padding:6px; font-weight:700; color:#15803d;">🟢 Inicio de Ruta: ${meEsc(origenStr)}</div>`
    });
    startMarker.addListener('click', () => {
      if (gCurrentInfoWindow) gCurrentInfoWindow.close();
      infoWindowStart.open(gMapRuta, startMarker);
      gCurrentInfoWindow = infoWindowStart;
    });
    gRouteMarkers.push(startMarker);

    const destMarker = new google.maps.Marker({
      position: destPos,
      map: gMapRuta,
      title: `Destino: ${destStr}`,
      icon: crearMarkerSvgEnd()
    });
    const infoWindowEnd = new google.maps.InfoWindow({
      content: `<div style="padding:6px; font-weight:700; color:#b91c1c;">🏁 Llegada / Destino final: ${meEsc(destStr)}</div>`
    });
    destMarker.addListener('click', () => {
      if (gCurrentInfoWindow) gCurrentInfoWindow.close();
      infoWindowEnd.open(gMapRuta, destMarker);
      gCurrentInfoWindow = infoWindowEnd;
    });
    gRouteMarkers.push(destMarker);
  }

  const validStops = listado.filter(o => !o.omitidaRuta && o.lat && o.lng);

  validStops.forEach((orden, idx) => {
    const pos = { lat: Number(orden.lat), lng: Number(orden.lng) };
    bounds.extend(pos);

    const tipo = determinarTipoVisita(orden);
    let color = '#0284c7';
    if (tipo === 'Entrega') color = '#16a34a';
    if (tipo === 'Visita Técnica') color = '#f97316';
    if (tipo === 'EXTRA') color = '#8b5cf6';

    const marker = new google.maps.Marker({
      position: pos,
      map: gMapRuta,
      title: `#${idx + 1} - ${orden.clienteNombre || 'Cliente'}`,
      icon: crearMarkerSvgIcon(idx + 1, color)
    });

    marker.addListener('click', () => {
      mostrarInfoWindowRuta(orden, idx + 1, marker);
    });

    gRouteMarkers.push(marker);
  });

  gMapRuta.fitBounds(bounds);
  if (validStops.length === 0) {
    gMapRuta.setCenter(originPos);
    gMapRuta.setZoom(13);
  } else {
    trazarRecorridoCalles(validStops);
  }
}

function mostrarInfoWindowRuta(orden, numero, marker) {
  if (gCurrentInfoWindow) gCurrentInfoWindow.close();

  const cliente = meEsc(orden.clienteNombre || 'Cliente');
  const equipo = meEsc(((orden.equipoClase || '') + ' ' + (orden.equipoMarca || '')).trim() || 'Equipo');
  const calle = meEsc(orden.clienteDomCalle || '');
  const loc = meEsc(orden.clienteDomLoc || 'La Plata');
  const dirStr = calle ? `${calle}, ${loc}` : 'A COORDINAR';
  const franja = orden.franjaHoraria || 'Sin especificar';
  const tel = orden.clienteTelefono || '';

  const html = `
    <div style="padding: 6px; max-width: 270px; color: #1e293b; font-family: sans-serif;">
      <h4 style="margin: 0 0 4px 0; font-size: 0.95rem; color: #0f172a;">#${numero} - ${cliente}</h4>
      <p style="margin: 0 0 4px 0; font-size: 0.82rem; color: #475569;"><strong>📱 Equipo:</strong> ${equipo}</p>
      <p style="margin: 0 0 4px 0; font-size: 0.82rem; color: #475569;"><strong>📍 Dirección:</strong> ${dirStr}</p>
      <p style="margin: 0 0 8px 0; font-size: 0.82rem; color: #475569;"><strong>⏰ Franja:</strong> ${franja}</p>
      <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px;">
        <button onclick="enviarWhatsAppRuta('${orden.id}')" style="background: #25D366; color: white; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.78rem; font-weight: bold; cursor: pointer;">📲 WA</button>
        ${tel ? `<a href="tel:${tel}" style="background: #0284c7; color: white; text-decoration: none; padding: 4px 8px; border-radius: 4px; font-size: 0.78rem; font-weight: bold;">📞 Llamar</a>` : ''}
        <button onclick="abrirOrdenDesdeRuta('${orden.id}')" style="background: #64748b; color: white; border: none; padding: 4px 8px; border-radius: 4px; font-size: 0.78rem; font-weight: bold; cursor: pointer;">Abrir Orden</button>
      </div>
    </div>
  `;

  gCurrentInfoWindow = new google.maps.InfoWindow({ content: html });
  gCurrentInfoWindow.open(gMapRuta, marker);
}

async function guardarHorariosOrdenRuta(id, horaDesde, horaHasta, duracionMin) {
  const orden = (todasesOrdenes || []).find(o => o.id === id);
  const ordenRuta = gOrdenesRutaData.find(o => o.id === id);

  const updates = {};
  if (horaDesde !== null && horaDesde !== undefined) {
    if (orden) orden.horaDesde = horaDesde;
    if (ordenRuta) ordenRuta.horaDesde = horaDesde;
    updates.horaDesde = horaDesde;
  }
  if (horaHasta !== null && horaHasta !== undefined) {
    if (orden) orden.horaHasta = horaHasta;
    if (ordenRuta) ordenRuta.horaHasta = horaHasta;
    updates.horaHasta = horaHasta;
  }
  if (duracionMin !== null && duracionMin !== undefined) {
    const num = Number(duracionMin) || 15;
    if (orden) orden.duracionMin = num;
    if (ordenRuta) ordenRuta.duracionMin = num;
    updates.duracionMin = num;
  }

  try {
    await db.collection('ordenes').doc(id).update(updates);
  } catch (e) {
    console.warn("Error guardando horarios:", e);
  }

  renderizarModuloRuta();
}

function ajustarUbicacionEnMapa(ordenId) {
  const orden = gOrdenesRutaData.find(o => o.id === ordenId);
  if (!orden || !gMapRuta) return;

  if (gAjustandoMarker) {
    gAjustandoMarker.setDraggable(false);
    gAjustandoMarker.setAnimation(null);
  }

  const validStops = gOrdenesRutaData.filter(o => o.lat && o.lng);
  let idx = validStops.findIndex(o => o.id === ordenId);
  let marker = null;

  if (idx !== -1 && gRouteMarkers[idx + 1]) {
    marker = gRouteMarkers[idx + 1];
  }

  if (!marker) {
    const pos = { lat: Number(orden.lat) || TALLER_UBICACION.lat, lng: Number(orden.lng) || TALLER_UBICACION.lng };
    marker = new google.maps.Marker({
      position: pos,
      map: gMapRuta,
      title: orden.clienteNombre || 'Cliente',
      icon: crearMarkerSvgIcon('📍', '#eab308')
    });
    gRouteMarkers.push(marker);
  }

  gAjustandoOrdenId = ordenId;
  gAjustandoMarker = marker;

  marker.setDraggable(true);
  gMapRuta.setCenter(marker.getPosition());
  gMapRuta.setZoom(16);

  marker.setAnimation(google.maps.Animation.BOUNCE);
  setTimeout(() => {
    if (gAjustandoMarker === marker) {
      marker.setAnimation(null);
    }
  }, 1600);

  const overlay = document.getElementById('rutaAjustarOverlay');
  if (overlay) overlay.style.display = 'flex';
}

async function guardarUbicacionManual() {
  if (!gAjustandoOrdenId || !gAjustandoMarker) return;

  const pos = gAjustandoMarker.getPosition();
  const lat = pos.lat();
  const lng = pos.lng();
  const id = gAjustandoOrdenId;

  const orden = (todasesOrdenes || []).find(o => o.id === id);
  const ordenRuta = gOrdenesRutaData.find(o => o.id === id);

  if (orden) {
    orden.lat = lat;
    orden.lng = lng;
    orden.coordenadas = { lat, lng };
    orden.ubicacionManual = true;
    orden._sinUbicacion = false;
  }
  if (ordenRuta) {
    ordenRuta.lat = lat;
    ordenRuta.lng = lng;
    ordenRuta.coordenadas = { lat, lng };
    ordenRuta.ubicacionManual = true;
    ordenRuta._sinUbicacion = false;
  }

  try {
    await db.collection('ordenes').doc(id).update({
      lat: lat,
      lng: lng,
      coordenadas: { lat: lat, lng: lng },
      ubicacionManual: true
    });
    alert("💾 Ubicación exacta guardada en Firestore.");
  } catch (err) {
    console.error("Error guardando ubicación manual:", err);
    alert("Error al guardar la ubicación.");
  }

  gAjustandoMarker.setDraggable(false);
  gAjustandoMarker = null;
  gAjustandoOrdenId = null;

  const overlay = document.getElementById('rutaAjustarOverlay');
  if (overlay) overlay.style.display = 'none';

  renderizarModuloRuta();
}

function cancelarAjusteUbicacion() {
  if (gAjustandoMarker) {
    gAjustandoMarker.setDraggable(false);
    gAjustandoMarker.setAnimation(null);
  }
  gAjustandoMarker = null;
  gAjustandoOrdenId = null;

  const overlay = document.getElementById('rutaAjustarOverlay');
  if (overlay) overlay.style.display = 'none';

  renderizarModuloRuta();
}

function haversineDistKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function hhmmToMinutes(hhmmStr) {
  if (!hhmmStr || typeof hhmmStr !== 'string' || !hhmmStr.includes(':')) return 9 * 60;
  const [h, m] = hhmmStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToHHMM(mins) {
  const total = Math.max(0, Math.floor(mins));
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseFranjaHoraDesde(franja) {
  if (!franja || typeof franja !== 'string') return "";
  const parts = franja.split('-');
  if (parts.length >= 1 && parts[0].includes(':')) return parts[0].trim();
  return "";
}

function parseFranjaHoraHasta(franja) {
  if (!franja || typeof franja !== 'string') return "";
  const parts = franja.split('-');
  if (parts.length >= 2 && parts[1].includes(':')) return parts[1].trim();
  return "";
}
function optimizarRutaFallback(validStops, horaSalidaStr, duracionBaseGlobal) {
  let unvisited = [...validStops];
  let currLat = TALLER_UBICACION.lat;
  let currLng = TALLER_UBICACION.lng;
  let hSalidaStr = horaSalidaStr;
  if (!hSalidaStr) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    hSalidaStr = `${hh}:${mm}`;
  }
  let currentMin = hhmmToMinutes(hSalidaStr);
  const result = [];

  while (unvisited.length > 0) {
    let bestIdx = 0;
    let bestScore = Infinity;

    for (let i = 0; i < unvisited.length; i++) {
      const cand = unvisited[i];
      const distKm = haversineDistKm(currLat, currLng, Number(cand.lat), Number(cand.lng));
      const travelMins = Math.max(3, Math.round((distKm / 25) * 60));
      const arrivalMin = currentMin + travelMins;

      const candDesdeStr = cand.horaDesde || parseFranjaHoraDesde(cand.franjaHoraria);
      const candHastaStr = cand.horaHasta || parseFranjaHoraHasta(cand.franjaHoraria);

      let latePenalty = 0;
      if (candHastaStr && candHastaStr.includes(':')) {
        const candHastaMin = hhmmToMinutes(candHastaStr);
        if (arrivalMin > candHastaMin) {
          latePenalty = (arrivalMin - candHastaMin) * 50;
        }
      }

      let earlyWait = 0;
      if (candDesdeStr && candDesdeStr.includes(':')) {
        const candDesdeMin = hhmmToMinutes(candDesdeStr);
        if (arrivalMin < candDesdeMin) {
          earlyWait = (candDesdeMin - arrivalMin) * 0.5;
        }
      }

      const score = distKm * 10 + travelMins + latePenalty + earlyWait;

      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const chosen = unvisited.splice(bestIdx, 1)[0];
    const distKm = haversineDistKm(currLat, currLng, Number(chosen.lat), Number(chosen.lng));
    const travelMins = Math.max(3, Math.round((distKm / 25) * 60));
    const arrivalMin = currentMin + travelMins;

    const candDesdeStr = chosen.horaDesde || parseFranjaHoraDesde(chosen.franjaHoraria);
    let startMin = arrivalMin;
    if (candDesdeStr && candDesdeStr.includes(':')) {
      startMin = Math.max(arrivalMin, hhmmToMinutes(candDesdeStr));
    }
    const durMin = Number(chosen.duracionMin) || duracionBaseGlobal || 15;

    currentMin = startMin + durMin;
    currLat = Number(chosen.lat);
    currLng = Number(chosen.lng);

    result.push(chosen);
  }

  return result;
}

async function calcularETAsRuta(orderedValidStops, legsData = null) {
  const horaSalidaVal = document.getElementById('rutaHoraSalidaTaller')?.value || '';
  let horaSalidaStr = horaSalidaVal;
  let esSalidaAhora = false;
  const now = new Date();
  if (!horaSalidaStr) {
    esSalidaAhora = true;
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    horaSalidaStr = `${hh}:${mm}`;
  }

  const elSalidaTomada = document.getElementById('resumenSalidaTomada');
  if (elSalidaTomada) {
    if (esSalidaAhora) {
      elSalidaTomada.innerText = `🕒 Salida tomada: ahora (${horaSalidaStr})`;
    } else {
      elSalidaTomada.innerText = `🕒 Salida tomada: ${horaSalidaStr}`;
    }
  }

  const horaLimiteStr = document.getElementById('rutaHoraLimiteLlegada')?.value || '';
  const duracionBaseGlobal = Number(document.getElementById('rutaTiempoBaseMin')?.value) || 15;

  const horaLimiteMin = horaLimiteStr.trim() ? hhmmToMinutes(horaLimiteStr) : null;
  let currentMin = hhmmToMinutes(horaSalidaStr);

  const destStr = document.getElementById('rutaLlegadaDestinoInput')?.value || 'Calle 155 N° 1820, La Plata';
  const destPos = await resolverCoordenadasDireccion(destStr);

  let currLat = TALLER_UBICACION.lat;
  let currLng = TALLER_UBICACION.lng;
  if (orderedValidStops.length > 0) {
    const origenStr = document.getElementById('rutaSalidaOrigenInput')?.value || 'Calle 155 N° 1820, La Plata';
    const originPos = await resolverCoordenadasDireccion(origenStr);
    currLat = originPos.lat;
    currLng = originPos.lng;
  }

  orderedValidStops.forEach(o => { o._sugerenciaOmitir = false; });

  orderedValidStops.forEach((orden, idx) => {
    let travelMins = 0;
    let distKmNum = 0;

    if (legsData && legsData[idx]) {
      const leg = legsData[idx];
      if (typeof leg.duration === 'string') {
        const secs = parseFloat(leg.duration.replace('s', '')) || 0;
        travelMins = Math.max(2, Math.round(secs / 60));
      } else if (typeof leg.duration === 'number') {
        travelMins = Math.max(2, Math.round(leg.duration / 60));
      }
      if (typeof leg.distanceMeters === 'number') {
        distKmNum = leg.distanceMeters / 1000;
      }
    }

    if (distKmNum === 0) {
      distKmNum = haversineDistKm(currLat, currLng, Number(orden.lat), Number(orden.lng));
    }

    if (travelMins === 0) {
      travelMins = Math.max(3, Math.round((distKmNum / 25) * 60));
    }

    orden._legMins = travelMins;
    orden._legKm = distKmNum.toFixed(1);
    orden._legEsSalida = (idx === 0);

    const arrivalMin = currentMin + travelMins;
    const horaDesde = (orden.horaDesde !== undefined && orden.horaDesde !== null) ? orden.horaDesde : (orden.franjaHoraria ? parseFranjaHoraDesde(orden.franjaHoraria) : '');
    const horaHasta = (orden.horaHasta !== undefined && orden.horaHasta !== null) ? orden.horaHasta : (orden.franjaHoraria ? parseFranjaHoraHasta(orden.franjaHoraria) : '');

    const tieneDesde = Boolean(horaDesde && horaDesde.includes(':'));
    const tieneHasta = Boolean(horaHasta && horaHasta.includes(':'));
    const duracionMin = Number(orden.duracionMin) || duracionBaseGlobal;
    const departureMin = arrivalMin + duracionMin;

    let enRango = true;

    if (tieneHasta) {
      const horaHastaMin = hhmmToMinutes(horaHasta);
      if (arrivalMin > horaHastaMin || (horaLimiteMin !== null && arrivalMin > horaLimiteMin)) {
        orden._sugerenciaOmitir = true;
      }
      if (arrivalMin > horaHastaMin) {
        enRango = false;
      }
    } else if (horaLimiteMin !== null && arrivalMin > horaLimiteMin) {
      orden._sugerenciaOmitir = true;
    }

    if (tieneDesde) {
      const horaDesdeMin = hhmmToMinutes(horaDesde);
      if (arrivalMin < horaDesdeMin) {
        enRango = false;
      }
    }

    orden._etaLlegada = minutesToHHMM(arrivalMin);
    orden._etaSalida = minutesToHHMM(departureMin);
    orden._etaEnRango = enRango;
    orden._tieneHorarioEspecifico = (tieneDesde || tieneHasta);

    currentMin = departureMin;
    currLat = Number(orden.lat);
    currLng = Number(orden.lng);
  });

  if (orderedValidStops.length > 0) {
    const lastStop = orderedValidStops[orderedValidStops.length - 1];
    const distFinal = haversineDistKm(Number(lastStop.lat), Number(lastStop.lng), destPos.lat, destPos.lng);
    const travelFinal = Math.max(3, Math.round((distFinal / 25) * 60));
    const finalArrivalMin = currentMin + travelFinal;
    if (horaLimiteMin !== null && finalArrivalMin > horaLimiteMin) {
      lastStop._sugerenciaOmitir = true;
    }
  }
}

function decodificarPolyline(encodedPolyline) {
  if (!encodedPolyline || !window.google || !window.google.maps) return [];
  if (google.maps.geometry && google.maps.geometry.encoding && typeof google.maps.geometry.encoding.decodePath === 'function') {
    try {
      return google.maps.geometry.encoding.decodePath(encodedPolyline);
    } catch (e) {
      console.warn("Error decodePath geometry.encoding:", e);
    }
  }
  if (google.maps.geometry && google.maps.geometry.polyline && typeof google.maps.geometry.polyline.decodePath === 'function') {
    try {
      return google.maps.geometry.polyline.decodePath(encodedPolyline);
    } catch (e) {
      console.warn("Error decodePath geometry.polyline:", e);
    }
  }
  return [];
}

async function dibujarPolilineRuta(orderedValidStops, encodedPolyline = null) {
  if (!gMapRuta || !window.google || !window.google.maps) return;

  if (gCurrentPolyline) {
    gCurrentPolyline.setMap(null);
    gCurrentPolyline = null;
  }

  if (!encodedPolyline) {
    return;
  }

  let pathCoords = decodificarPolyline(encodedPolyline);

  if (!pathCoords || pathCoords.length === 0) {
    console.error("No se pudieron decodificar coordenadas de la polilínea de Routes API.");
    return;
  }

  gCurrentPolyline = new google.maps.Polyline({
    path: pathCoords,
    geodesic: true,
    strokeColor: '#0284c7',
    strokeOpacity: 0.85,
    strokeWeight: 5,
    map: gMapRuta
  });
}

function trazarRecorridoCalles(validStops) {
  if (gCurrentEncodedPolyline) {
    dibujarPolilineRuta(validStops, gCurrentEncodedPolyline);
  }
}

async function optimizarRutaGoogle() {
  const activeStops = gOrdenesRutaData.filter(o => !o.omitidaRuta);

  if (activeStops.length === 0) {
    alert("Se necesitan paradas activas con ubicación válida para optimizar la ruta.");
    return;
  }

  const btnOpt = document.getElementById('btnOptimizarRuta');
  if (btnOpt) {
    btnOpt.innerText = '⚡ Calculando...';
    btnOpt.disabled = true;
  }

  const horaSalidaVal = document.getElementById('rutaHoraSalidaTaller')?.value || '';
  let horaSalidaStr = horaSalidaVal;
  const nowObj = new Date();
  if (!horaSalidaStr) {
    const hh = String(nowObj.getHours()).padStart(2, '0');
    const mm = String(nowObj.getMinutes()).padStart(2, '0');
    horaSalidaStr = `${hh}:${mm}`;
  }

  const duracionBaseGlobal = Number(document.getElementById('rutaTiempoBaseMin')?.value) || 15;
  const origenStr = document.getElementById('rutaSalidaOrigenInput')?.value || 'Calle 155 N° 1820, La Plata';
  const destStr = document.getElementById('rutaLlegadaDestinoInput')?.value || 'Calle 155 N° 1820, La Plata';
  const fechaSel = document.getElementById('rutaFechaInput')?.value || '';

  const originPos = await resolverCoordenadasDireccion(origenStr);
  const destPos = await resolverCoordenadasDireccion(destStr);

  for (const s of activeStops) {
    if (!s.lat || !s.lng) {
      const calle = (s.clienteDomCalle || '').trim();
      const loc = (s.clienteDomLoc || 'La Plata').trim();
      const pos = await resolverCoordenadasDireccion(calle ? `${calle}, ${loc}` : '');
      s.lat = pos.lat;
      s.lng = pos.lng;
    }
  }

  const validStops = activeStops.filter(s => s.lat && s.lng);

  if (validStops.length === 0) {
    alert("No se encontraron coordenadas válidas para las paradas activas.");
    if (btnOpt) { btnOpt.innerText = '⚡ Optimizar Ruta'; btnOpt.disabled = false; }
    return;
  }

  const fijasPrimero = validStops.filter(s => s.prioridadRuta === 'first');
  const fijasUltimo = validStops.filter(s => s.prioridadRuta === 'last');
  const automaticas = validStops.filter(s => s.prioridadRuta !== 'first' && s.prioridadRuta !== 'last');

  let departureIso = null;
  if (horaSalidaVal) {
    if (fechaSel) {
      const depDate = new Date(`${fechaSel}T${horaSalidaVal}:00`);
      if (!isNaN(depDate.getTime()) && depDate.getTime() > Date.now()) {
        departureIso = depDate.toISOString();
      }
    }
  } else {
    departureIso = nowObj.toISOString();
  }

  let automaticasOptimizadas = [];

  if (automaticas.length >= 2) {
    try {
      const subOriginPos = fijasPrimero.length > 0
        ? { lat: Number(fijasPrimero[fijasPrimero.length - 1].lat), lng: Number(fijasPrimero[fijasPrimero.length - 1].lng) }
        : originPos;

      const subDestPos = fijasUltimo.length > 0
        ? { lat: Number(fijasUltimo[0].lat), lng: Number(fijasUltimo[0].lng) }
        : destPos;

      const intermediatesAuto = automaticas.map(s => ({
        location: {
          latLng: {
            latitude: Number(s.lat),
            longitude: Number(s.lng)
          }
        }
      }));

      const bodyDataAuto = {
        origin: { location: { latLng: { latitude: Number(subOriginPos.lat), longitude: Number(subOriginPos.lng) } } },
        destination: { location: { latLng: { latitude: Number(subDestPos.lat), longitude: Number(subDestPos.lng) } } },
        intermediates: intermediatesAuto,
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        optimizeWaypointOrder: true
      };

      if (departureIso) bodyDataAuto.departureTime = departureIso;

      const respAuto = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": GOOGLE_MAPS_API_KEY,
          "X-Goog-FieldMask": "routes.optimizedIntermediateWaypointIndex"
        },
        body: JSON.stringify(bodyDataAuto)
      });

      if (respAuto.ok) {
        const dataAuto = await respAuto.json();
        if (dataAuto.routes && dataAuto.routes[0]) {
          const waypointOrder = dataAuto.routes[0].optimizedIntermediateWaypointIndex || automaticas.map((_, i) => i);
          automaticasOptimizadas = waypointOrder.map(idx => automaticas[idx]);
        } else {
          automaticasOptimizadas = optimizarRutaFallback(automaticas, horaSalidaStr, duracionBaseGlobal);
        }
      } else {
        automaticasOptimizadas = optimizarRutaFallback(automaticas, horaSalidaStr, duracionBaseGlobal);
      }
    } catch (err) {
      console.warn("Error optimizando automaticas:", err);
      automaticasOptimizadas = optimizarRutaFallback(automaticas, horaSalidaStr, duracionBaseGlobal);
    }
  } else {
    automaticasOptimizadas = [...automaticas];
  }

  let orderedValid = [...fijasPrimero, ...automaticasOptimizadas, ...fijasUltimo];

  let legsData = null;
  let polylineString = null;
  let usadoRoutesApi = false;

  if (orderedValid.length > 0) {
    try {
      const intermediatesFull = orderedValid.map(s => ({
        location: {
          latLng: {
            latitude: Number(s.lat),
            longitude: Number(s.lng)
          }
        }
      }));

      const bodyDataFull = {
        origin: { location: { latLng: { latitude: Number(originPos.lat), longitude: Number(originPos.lng) } } },
        destination: { location: { latLng: { latitude: Number(destPos.lat), longitude: Number(destPos.lng) } } },
        intermediates: intermediatesFull,
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        optimizeWaypointOrder: false
      };

      if (departureIso) bodyDataFull.departureTime = departureIso;

      const respFull = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": GOOGLE_MAPS_API_KEY,
          "X-Goog-FieldMask": "routes.legs.duration,routes.legs.distanceMeters,routes.polyline.encodedPolyline"
        },
        body: JSON.stringify(bodyDataFull)
      });

      if (respFull.ok) {
        ocultarAvisoErrorMapa();
        const dataFull = await respFull.json();
        if (dataFull.routes && dataFull.routes[0]) {
          legsData = dataFull.routes[0].legs;
          polylineString = dataFull.routes[0].polyline?.encodedPolyline;
          gCurrentEncodedPolyline = polylineString || null;
          usadoRoutesApi = true;
        } else {
          gCurrentEncodedPolyline = null;
        }
      } else {
        gCurrentEncodedPolyline = null;
        const errText = await respFull.text();
        console.error("Error en Google Routes API computeRoutes (Full):", respFull.status, respFull.statusText, errText);
        mostrarAvisoErrorMapa(`Error en Google Routes API: HTTP ${respFull.status}`);
      }
    } catch (err) {
      gCurrentEncodedPolyline = null;
      console.error("Error en llamada fetch a Routes API computeRoutes (Full):", err);
      mostrarAvisoErrorMapa(`Error de red/CORS en Routes API: ${err.message || err}`);
    }
  }

  if (!usadoRoutesApi || orderedValid.length !== validStops.length) {
    const autoOpt = optimizarRutaFallback(automaticas, horaSalidaStr, duracionBaseGlobal);
    orderedValid = [...fijasPrimero, ...autoOpt, ...fijasUltimo];
  }

  const restStops = gOrdenesRutaData.filter(o => o.omitidaRuta || !o.lat || !o.lng);
  const nuevaLista = [...orderedValid, ...restStops];

  const promesas = nuevaLista.map((ord, idx) => {
    ord.ordenRuta = idx + 1;
    if (!ord.esExtra) {
      return db.collection('ordenes').doc(ord.id).update({ ordenRuta: idx + 1 }).catch(() => {});
    } else {
      return Promise.resolve();
    }
  });

  await Promise.all(promesas);

  if (fechaSel) {
    const extras = nuevaLista.filter(o => o.esExtra);
    guardarParadasExtrasStorage(fechaSel, extras);
  }

  gOrdenesRutaData = nuevaLista;

  await calcularETAsRuta(orderedValid, legsData);

  renderizarModuloRuta();
  await dibujarPolilineRuta(orderedValid, polylineString);

  if (legsData && Array.isArray(legsData)) {
    const totMeters = legsData.reduce((acc, l) => acc + (l.distanceMeters || 0), 0);
    const totSecs = legsData.reduce((acc, l) => {
      let s = 0;
      if (typeof l.duration === 'string') s = parseFloat(l.duration.replace('s', '')) || 0;
      else if (typeof l.duration === 'number') s = l.duration;
      return acc + s;
    }, 0);
    actualizarResumenRuta(totMeters, totSecs, orderedValid.length, restStops.length);
  }

  if (btnOpt) {
    btnOpt.innerText = '⚡ Optimizar Ruta';
    btnOpt.disabled = false;
  }

  if (usadoRoutesApi) {
    alert("⚡ ¡Ruta optimizada exitosamente con trazado real por calles!");
  } else {
    alert("⚡ Ruta reordenada.");
  }
}

function renderModuloRutaConDirections(directionsResult) {
  renderizarModuloRuta();
}

async function abrirRutaEnGoogleMaps() {
  const activeStops = gOrdenesRutaData.filter(o => !o.omitidaRuta && o.lat && o.lng);

  if (activeStops.length === 0) {
    alert("No hay paradas activas con ubicación válida para abrir en Google Maps.");
    return;
  }

  const originText = document.getElementById('rutaSalidaOrigenInput')?.value || 'Calle 155 N° 1820, La Plata';
  const destText = document.getElementById('rutaLlegadaDestinoInput')?.value || 'Calle 155 N° 1820, La Plata';

  const origin = encodeURIComponent(originText);
  const destination = encodeURIComponent(destText);

  const waypointsArr = activeStops.map(s => `${s.lat},${s.lng}`);
  const waypointsParam = '&waypoints=' + encodeURIComponent(waypointsArr.join('|'));

  const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${waypointsParam}&travelmode=driving`;
  window.open(mapsUrl, '_blank');
}

async function agregarOrdenARutaSeleccionada() {
  const selectEl = document.getElementById('rutaAgregarOrdenSelect');
  const fechaInput = document.getElementById('rutaFechaInput');

  if (!selectEl || !selectEl.value || !fechaInput) return;

  const orderId = selectEl.value;
  const fechaSel = fechaInput.value;

  const orden = todasesOrdenes.find(o => o.id === orderId);
  if (!orden) return;

  const nuevoOrdenIndex = gOrdenesRutaData.length + 1;

  orden.fechaRuta = fechaSel;
  orden.ordenRuta = nuevoOrdenIndex;

  try {
    await db.collection('ordenes').doc(orderId).update({
      fechaRuta: fechaSel,
      ordenRuta: nuevoOrdenIndex
    });
    await cargarOrdenesRuta();
  } catch (err) {
    alert("Error al agregar orden a la ruta.");
  }
}

// ============================================================================
// FUNCIONALIDAD GPS Y SEGUIMIENTO EN VIVO
// ============================================================================
let gGpsWatchId = null;
let gGpsMarker = null;
let gGpsAccuracyCircle = null;
let gSeguimientoGPSActivo = false;
let gGpsCoords = null;

function usarMiUbicacionComoOrigen() {
  if (!navigator.geolocation) {
    alert("Tu navegador no soporta geolocalización.");
    return;
  }
  const btn = document.querySelector("button[onclick='usarMiUbicacionComoOrigen()']");
  if (btn) btn.innerText = "⏳ Obteniendo...";

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      gGpsCoords = { lat, lng };

      let addressStr = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
      if (gGeocoder) {
        try {
          const res = await new Promise(resolve => {
            gGeocoder.geocode({ location: { lat, lng } }, (results, status) => {
              if (status === 'OK' && results && results[0]) resolve(results[0].formatted_address);
              else resolve(null);
            });
          });
          if (res) addressStr = res;
        } catch (e) {}
      }

      const input = document.getElementById('rutaSalidaOrigenInput');
      if (input) input.value = addressStr;

      const key = addressStr.trim().toLowerCase();
      gCoordsCache[key] = { lat, lng };

      guardarConfigRutaGlobal();
      renderizarModuloRuta();

      if (btn) btn.innerText = "📍 Usar mi ubicación";
    },
    (err) => {
      console.warn("Error geolocalización:", err);
      alert("No se pudo obtener tu ubicación actual. Verificá los permisos de GPS.");
      if (btn) btn.innerText = "📍 Usar mi ubicación";
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
  );
}

function toggleSeguimientoGPS() {
  const btn = document.getElementById('btnMiUbicacionGps');

  if (gSeguimientoGPSActivo) {
    if (gGpsCoords && gMapRuta) {
      gMapRuta.panTo(gGpsCoords);
      gMapRuta.setZoom(16);
    }
    return;
  }

  if (!navigator.geolocation) {
    alert("Geolocalización no disponible en tu navegador.");
    return;
  }

  if (btn) {
    btn.style.background = '#0284c7';
    btn.style.color = '#ffffff';
    btn.innerText = '🎯 Siguiendo GPS';
  }

  gSeguimientoGPSActivo = true;

  gGpsWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const accuracy = pos.coords.accuracy || 20;
      gGpsCoords = { lat, lng };

      if (!gMapRuta || !window.google || !window.google.maps) return;

      if (!gGpsMarker) {
        const svgDot = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" fill="#3b82f6" fill-opacity="0.25"/>
          <circle cx="12" cy="12" r="6" fill="#1d4ed8" stroke="#ffffff" stroke-width="2"/>
        </svg>`;

        gGpsMarker = new google.maps.Marker({
          position: { lat, lng },
          map: gMapRuta,
          title: "Mi Ubicación Actual",
          zIndex: 999999,
          icon: {
            url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svgDot),
            scaledSize: new google.maps.Size(24, 24),
            anchor: new google.maps.Point(12, 12)
          }
        });

        gGpsAccuracyCircle = new google.maps.Circle({
          map: gMapRuta,
          center: { lat, lng },
          radius: accuracy,
          fillColor: '#3b82f6',
          fillOpacity: 0.15,
          strokeColor: '#2563eb',
          strokeOpacity: 0.4,
          strokeWeight: 1
        });

        gMapRuta.panTo({ lat, lng });
        gMapRuta.setZoom(16);
      } else {
        gGpsMarker.setPosition({ lat, lng });
        if (gGpsAccuracyCircle) {
          gGpsAccuracyCircle.setCenter({ lat, lng });
          gGpsAccuracyCircle.setRadius(accuracy);
        }
      }
    },
    (err) => {
      console.warn("Error en GPS watchPosition:", err);
    },
    { enableHighAccuracy: true, maximumAge: 5000 }
  );
}
// ============================================================================
// MODO "▶ INICIAR RECORRIDO" (MODO NAVEGACIÓN VIVO CELULAR SPOKE / CIRCUIT)
// ============================================================================
let gModoRecorridoActivo = false;
let gParadaActualIndex = 0;
let gEstadiaTimerId = null;
let gEstadiaSegundos = 0;
let gHoraLlegadaReal = null;

function iniciarModoRecorrido() {
  const activeStops = gOrdenesRutaData.filter(o => !o.omitidaRuta && o.lat && o.lng);

  if (activeStops.length === 0) {
    alert("No hay paradas activas con ubicación válida para iniciar el recorrido.");
    return;
  }

  gModoRecorridoActivo = true;
  gParadaActualIndex = 0;
  gHoraLlegadaReal = null;
  gEstadiaSegundos = 0;
  if (gEstadiaTimerId) clearInterval(gEstadiaTimerId);

  const barra = document.getElementById('barraModoRecorrido');
  if (barra) barra.style.display = 'block';

  renderizarTarjetaModoRecorrido();
}

function finalizarModoRecorrido() {
  gModoRecorridoActivo = false;
  if (gEstadiaTimerId) clearInterval(gEstadiaTimerId);
  gEstadiaTimerId = null;

  const barra = document.getElementById('barraModoRecorrido');
  if (barra) barra.style.display = 'none';

  renderizarModuloRuta();
}

function renderizarTarjetaModoRecorrido() {
  const activeStops = gOrdenesRutaData.filter(o => !o.omitidaRuta && o.lat && o.lng);

  if (gParadaActualIndex >= activeStops.length) {
    document.getElementById('recorridoBadgeNum').innerText = `FIN DEL RECORRIDO`;
    document.getElementById('recorridoBadgeTipo').innerText = `🎉 COMPLETADO`;
    document.getElementById('recorridoClienteNombre').innerText = `¡Felicitaciones! Has completado todas las paradas.`;
    document.getElementById('recorridoEquipoInfo').innerText = ``;
    document.getElementById('recorridoDireccion').innerText = ``;
    document.getElementById('recorridoTiempoEstimado').innerText = ``;
    const timerEl = document.getElementById('recorridoEstadiaTimer');
    if (timerEl) timerEl.style.display = 'none';

    const actionsGrid = document.querySelector('.recorrido-actions-grid');
    if (actionsGrid) actionsGrid.style.display = 'none';
    return;
  }

  const actionsGrid = document.querySelector('.recorrido-actions-grid');
  if (actionsGrid) actionsGrid.style.display = 'grid';

  const orden = activeStops[gParadaActualIndex];
  const total = activeStops.length;
  const tipo = determinarTipoVisita(orden);
  const cliente = orden.clienteNombre || 'Cliente';
  const equipo = orden.esExtra ? (orden.notas ? `📝 ${orden.notas}` : 'Parada Extra') : ((orden.equipoClase || '') + ' ' + (orden.equipoMarca || '')).trim() || 'Equipo';
  const calle = orden.clienteDomCalle || '';
  const loc = orden.clienteDomLoc || 'La Plata';
  const dirStr = calle ? `${calle}, ${loc}` : 'A COORDINAR';

  document.getElementById('recorridoBadgeNum').innerText = `PARADA ${gParadaActualIndex + 1} DE ${total} (#${orden.ordenRuta || (gParadaActualIndex + 1)})`;
  document.getElementById('recorridoBadgeTipo').innerText = tipo.toUpperCase();
  document.getElementById('recorridoClienteNombre').innerText = `👤 ${cliente}`;
  document.getElementById('recorridoEquipoInfo').innerText = `📱 ${equipo}`;
  document.getElementById('recorridoDireccion').innerText = `📍 ${dirStr}`;
  document.getElementById('recorridoTiempoEstimado').innerText = `🕒 Llegada est: ${orden._etaLlegada || '--:--'} · 🚗 A ${orden._legMins || 0} min (${orden._legKm || 0} km) ${orden._legEsSalida ? 'del punto de salida' : 'del punto anterior'}`;

  const btnLlegue = document.getElementById('btnRecorridoLlegue');
  const timerEl = document.getElementById('recorridoEstadiaTimer');

  if (orden._horaLlegadaReal) {
    if (btnLlegue) {
      btnLlegue.style.background = '#22c55e';
      btnLlegue.innerHTML = `<span style="font-size: 1.1rem;">✅</span> En cliente`;
    }
    if (timerEl) timerEl.style.display = 'inline-block';
  } else {
    if (btnLlegue) {
      btnLlegue.style.background = '#eab308';
      btnLlegue.innerHTML = `<span style="font-size: 1.1rem;">✅</span> Llegué`;
    }
    if (timerEl) timerEl.style.display = 'none';
  }

  if (gMapRuta && orden.lat && orden.lng) {
    gMapRuta.panTo({ lat: Number(orden.lat), lng: Number(orden.lng) });
    gMapRuta.setZoom(16);
  }
}
function navegarParadaActual() {
  const activeStops = gOrdenesRutaData.filter(o => !o.omitidaRuta && o.lat && o.lng);
  if (gParadaActualIndex >= activeStops.length) return;

  const orden = activeStops[gParadaActualIndex];
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${orden.lat},${orden.lng}&travelmode=driving`;
  window.open(mapsUrl, '_blank');
}

function enviarWAEnCamino() {
  const activeStops = gOrdenesRutaData.filter(o => !o.omitidaRuta && o.lat && o.lng);
  if (gParadaActualIndex >= activeStops.length) return;

  const orden = activeStops[gParadaActualIndex];
  const cliente = (orden.clienteNombre || 'Cliente').trim();
  const equipo = ((orden.equipoClase || '') + ' ' + (orden.equipoMarca || '')).trim() || 'equipo';
  const calle = orden.clienteDomCalle || '';
  const loc = orden.clienteDomLoc || 'La Plata';
  const dirStr = calle ? `${calle}, ${loc}` : '';

  const rawPhone = (orden.clienteTelefono || '').replace(/\D/g, '');
  if (!rawPhone) {
    alert("Esta parada no tiene número de teléfono registrado.");
    return;
  }

  let formattedPhone = rawPhone;
  if (formattedPhone.length === 10 && formattedPhone.startsWith('221')) {
    formattedPhone = '549' + formattedPhone;
  } else if (!formattedPhone.startsWith('549') && formattedPhone.length >= 10) {
    formattedPhone = '549' + formattedPhone;
  }

  const msg = `Hola ${cliente}, soy el técnico de Ezequiel Service. Estoy en camino a tu domicilio${dirStr ? ' (' + dirStr + ')' : ''} por la atención del ${equipo}. \u{1F44B}\u{1F69B}`;
  const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}

function marcarLlegadaParadaActual() {
  const activeStops = gOrdenesRutaData.filter(o => !o.omitidaRuta && o.lat && o.lng);
  if (gParadaActualIndex >= activeStops.length) return;

  const orden = activeStops[gParadaActualIndex];
  const ahora = new Date();
  const hh = String(ahora.getHours()).padStart(2, '0');
  const mm = String(ahora.getMinutes()).padStart(2, '0');

  orden._horaLlegadaReal = `${hh}:${mm}`;
  gHoraLlegadaReal = `${hh}:${mm}`;

  gEstadiaSegundos = 0;
  if (gEstadiaTimerId) clearInterval(gEstadiaTimerId);

  const timerEl = document.getElementById('recorridoEstadiaTimer');
  if (timerEl) {
    timerEl.style.display = 'inline-block';
    timerEl.innerText = `⏱️ Tiempo en cliente: 00:00 (Llegó a las ${gHoraLlegadaReal})`;
  }

  gEstadiaTimerId = setInterval(() => {
    gEstadiaSegundos++;
    const min = String(Math.floor(gEstadiaSegundos / 60)).padStart(2, '0');
    const seg = String(gEstadiaSegundos % 60).padStart(2, '0');
    if (timerEl) {
      timerEl.innerText = `⏱️ Tiempo en cliente: ${min}:${seg} (Llegó a las ${gHoraLlegadaReal})`;
    }
  }, 1000);

  recalcularETAsDesdeTiempoReal();
  renderizarTarjetaModoRecorrido();
}

function avanzarSiguienteParada() {
  const activeStops = gOrdenesRutaData.filter(o => !o.omitidaRuta && o.lat && o.lng);
  if (gParadaActualIndex >= activeStops.length) return;

  const orden = activeStops[gParadaActualIndex];
  orden._completada = true;

  if (gEstadiaTimerId) clearInterval(gEstadiaTimerId);
  gEstadiaTimerId = null;

  gParadaActualIndex++;

  recalcularETAsDesdeTiempoReal();
  renderizarTarjetaModoRecorrido();
}

function recalcularETAsDesdeTiempoReal() {
  const activeStops = gOrdenesRutaData.filter(o => !o.omitidaRuta && o.lat && o.lng);
  if (gParadaActualIndex >= activeStops.length) return;

  const ahora = new Date();
  let currentMin = ahora.getHours() * 60 + ahora.getMinutes();
  const duracionBaseGlobal = Number(document.getElementById('rutaTiempoBaseMin')?.value) || 15;

  const currentStop = activeStops[gParadaActualIndex];
  if (currentStop && currentStop._horaLlegadaReal && gEstadiaSegundos > 0) {
    const durEstadia = Number(currentStop.duracionMin) || duracionBaseGlobal;
    const yaEstuvoMins = Math.floor(gEstadiaSegundos / 60);
    const restMins = Math.max(0, durEstadia - yaEstuvoMins);
    currentMin += restMins;
  }

  for (let i = gParadaActualIndex + 1; i < activeStops.length; i++) {
    const s = activeStops[i];
    const travelMins = Number(s._legMins) || 10;
    const arrivalMin = currentMin + travelMins;
    const durMin = Number(s.duracionMin) || duracionBaseGlobal;
    const departureMin = arrivalMin + durMin;

    s._etaLlegada = minutesToHHMM(arrivalMin);
    s._etaSalida = minutesToHHMM(departureMin);

    currentMin = departureMin;
  }

  renderizarListaStopsHTML([...gOrdenesRutaData]);
}

async function guardarFranjaOrdenRuta(id, nuevaFranja) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (orden) orden.franjaHoraria = nuevaFranja;

  try {
    await db.collection('ordenes').doc(id).update({
      franjaHoraria: nuevaFranja
    });
  } catch (e) {
    console.warn("Error guardando franja horaria:", e);
  }
}

async function guardarTipoVisitaOrdenRuta(id, nuevoTipo) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (orden) orden.tipoVisita = nuevoTipo;

  try {
    await db.collection('ordenes').doc(id).update({
      tipoVisita: nuevoTipo
    });
    renderizarModuloRuta();
  } catch (e) {
    console.warn("Error guardando tipo visita:", e);
  }
}

async function moverOrdenRuta(id, delta) {
  const idx = gOrdenesRutaData.findIndex(o => o.id === id);
  if (idx === -1) return;

  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= gOrdenesRutaData.length) return;

  const temp = gOrdenesRutaData[idx];
  gOrdenesRutaData[idx] = gOrdenesRutaData[targetIdx];
  gOrdenesRutaData[targetIdx] = temp;

  const promesas = gOrdenesRutaData.map((ord, i) => {
    ord.ordenRuta = i + 1;
    return db.collection('ordenes').doc(ord.id).update({ ordenRuta: i + 1 }).catch(() => {});
  });

  await Promise.all(promesas);
  renderizarModuloRuta();
}

async function quitarOrdenRuta(id) {
  if (!confirm("¿Quitar esta orden de la ruta del día?")) return;

  const orden = todasesOrdenes.find(o => o.id === id);
  if (orden) {
    delete orden.fechaRuta;
    delete orden.ordenRuta;
  }

  try {
    await db.collection('ordenes').doc(id).update({
      fechaRuta: firebase.firestore.FieldValue.delete(),
      ordenRuta: firebase.firestore.FieldValue.delete()
    });
    await cargarOrdenesRuta();
  } catch (e) {
    console.warn("Error quitando de ruta:", e);
  }
}

function enviarWhatsAppRuta(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;

  const cliente = (orden.clienteNombre || 'Cliente').trim();
  const equipo = ((orden.equipoClase || '') + ' ' + (orden.equipoMarca || '')).trim() || 'equipo';
  const franja = orden.franjaHoraria || 'próximamente';

  const rawPhone = (orden.clienteTelefono || '').replace(/\D/g, '');
  if (!rawPhone) {
    alert("La orden no tiene número de teléfono registrado.");
    return;
  }

  let formattedPhone = rawPhone;
  if (formattedPhone.length === 10 && formattedPhone.startsWith('221')) {
    formattedPhone = '549' + formattedPhone;
  } else if (!formattedPhone.startsWith('549') && formattedPhone.length >= 10) {
    formattedPhone = '549' + formattedPhone;
  }

  const msg = `\u{00A1}Hola ${cliente}! \u{1F44B} Te escribimos de Ezequiel Service para coordinar la visita a tu domicilio por el servicio técnico de tu ${equipo}. Estimamos pasar en la franja horaria de ${franja}. Por favor confirmanos si podrás recibirnos. \u{00A1}Gracias! \u{1F69B}\u{1F4C5}`;

  const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}

function abrirOrdenDesdeRuta(id) {
  if (typeof abrirOrdenDesdeAuditoria === 'function') {
    abrirOrdenDesdeAuditoria(id);
  } else if (typeof abrirModalIngreso === 'function') {
    abrirModalIngreso(id);
  }
}

function parsearFechaHoraAMs(dateStr, timeStr = '') {
  if (!dateStr) return 0;

  if (typeof dateStr === 'number' && dateStr > 0) return dateStr;
  if (dateStr instanceof Date) return dateStr.getTime();
  if (typeof dateStr.toDate === 'function') return dateStr.toDate().getTime();
  if (typeof dateStr.seconds === 'number') return dateStr.seconds * 1000;

  const str = String(dateStr).trim();
  if (!str) return 0;

  if (str.includes('T')) {
    const parsedIso = Date.parse(str);
    if (!isNaN(parsedIso) && parsedIso > 0) return parsedIso;
  }

  const parts = str.split(/[\s,]+/);
  const datePart = parts[0] || '';
  const embeddedTime = parts.slice(1).join(' ').trim();
  const actualTimeStr = timeStr || embeddedTime;

  let y = 0, m = -1, d = 0;

  if (datePart.includes('/')) {
    const p = datePart.split('/');
    if (p.length === 3) {
      d = parseInt(p[0], 10);
      m = parseInt(p[1], 10) - 1;
      let yRaw = parseInt(p[2], 10);
      y = yRaw < 100 ? (2000 + yRaw) : yRaw;
    }
  } else if (datePart.includes('-')) {
    const p = datePart.split('-');
    if (p.length === 3) {
      const p0 = parseInt(p[0], 10);
      const p2 = parseInt(p[2], 10);
      if (p0 > 31) {
        y = p0;
        m = parseInt(p[1], 10) - 1;
        d = p2;
      } else {
        d = p0;
        m = parseInt(p[1], 10) - 1;
        y = p2 < 100 ? (2000 + p2) : p2;
      }
    }
  }

  if (y > 0 && m >= 0 && m < 12 && d > 0 && d <= 31) {
    let hh = 0, mm = 0, ss = 0;
    if (actualTimeStr) {
      const timeMatch = actualTimeStr.match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
      if (timeMatch) {
        hh = parseInt(timeMatch[1], 10) || 0;
        mm = parseInt(timeMatch[2], 10) || 0;
        ss = parseInt(timeMatch[3], 10) || 0;
      }
    }
    const dt = new Date(y, m, d, hh, mm, ss);
    const t = dt.getTime();
    if (!isNaN(t) && t > 0) return t;
  }

  const fallbackTs = Date.parse(str);
  if (!isNaN(fallbackTs) && fallbackTs > 0) return fallbackTs;

  return 0;
}

function obtenerFechaCreacionMs(orden) {
  if (!orden) return 0;

  const dateStr = orden.fechaDerivacionISO || orden.fechaISO || orden.fecha || orden.fechaEmision || orden.fechaEntrega;
  const timeStr = orden.hora || orden.horaCreacion || orden.horaEntrega || orden.horaEmision || '';

  if (dateStr) {
    const msFromDateStr = parsearFechaHoraAMs(dateStr, timeStr);
    if (msFromDateStr > 0) return msFromDateStr;
  }

  if (typeof orden.timestampOrden === 'number' && orden.timestampOrden > 0) return orden.timestampOrden;
  if (typeof orden.createdAtMs === 'number' && orden.createdAtMs > 0) return orden.createdAtMs;
  if (typeof orden.cobroTimestamp === 'number' && orden.cobroTimestamp > 0) return orden.cobroTimestamp;
  if (typeof orden.fechaMs === 'number' && orden.fechaMs > 0) return orden.fechaMs;

  const tsField = orden.timestamp || orden.createdAt;
  if (tsField) {
    if (typeof tsField.toDate === 'function') return tsField.toDate().getTime();
    if (typeof tsField.seconds === 'number') return tsField.seconds * 1000;
    if (typeof tsField === 'number' && tsField > 0) return tsField;
    if (tsField instanceof Date) return tsField.getTime();
    const parsedTs = new Date(tsField).getTime();
    if (!isNaN(parsedTs) && parsedTs > 0) return parsedTs;
  }

  return 0;
}

function obtenerNumeroCorrelativo(item) {
  if (!item) return 0;
  const val = item.nroCmp || item.numeroReparacion || item.numOrden || item.facturaNumero || item.id || 0;
  if (typeof val === 'number') return val;
  const num = parseInt(val.toString().replace(/\D/g, ''), 10);
  return isNaN(num) ? 0 : num;
}

function compararCronologicamente(a, b, ascendente = false) {
  const tA = obtenerFechaCreacionMs(a);
  const tB = obtenerFechaCreacionMs(b);

  if (tA !== tB) {
    return ascendente ? (tA - tB) : (tB - tA);
  }

  const nA = obtenerNumeroCorrelativo(a);
  const nB = obtenerNumeroCorrelativo(b);
  return ascendente ? (nA - nB) : (nB - nA);
}

function obtenerNumeroReparacionNum(orden) {
  return obtenerNumeroCorrelativo(orden);
}

function ordenarArrayOrdenes(array) {
  if (!Array.isArray(array)) return array;
  array.sort((a, b) => {
    if (columnaOrdenActual === 'fecha') {
      return compararCronologicamente(a, b, ordenAscendente);
    } else if (columnaOrdenActual === 'numeroReparacion') {
      const nA = obtenerNumeroCorrelativo(a);
      const nB = obtenerNumeroCorrelativo(b);
      if (nA !== nB) {
        return ordenAscendente ? (nA - nB) : (nB - nA);
      }
      return compararCronologicamente(a, b, false);
    } else {
      let vA = (a[columnaOrdenActual] || '').toString().toLowerCase();
      let vB = (b[columnaOrdenActual] || '').toString().toLowerCase();
      if (vA < vB) return ordenAscendente ? -1 : 1;
      if (vA > vB) return ordenAscendente ? 1 : -1;
      return compararCronologicamente(a, b, false);
    }
  });
  return array;
}

function parseFechaTimestamp(fStr) {
  return parsearFechaHoraAMs(fStr);
}

function ordenarPorColumna(col) {
  if (columnaOrdenActual === col) {
    ordenAscendente = !ordenAscendente;
  } else {
    columnaOrdenActual = col;
    ordenAscendente = (col === 'clienteNombre' || col === 'estado');
  }
  actualizarIndicadoresSort();
  aplicarOrdenamientoYRender();
}

function actualizarIndicadoresSort() {
  const cols = ['numeroReparacion', 'fecha', 'clienteNombre', 'estado'];
  cols.forEach(c => {
    const el = document.getElementById(`sort_${c}`);
    if (el) el.innerText = (c === columnaOrdenActual) ? (ordenAscendente ? '▲' : '▼') : '';
  });
}

function aplicarOrdenamientoYRender() {
  filtrarOrdenes();
}

function calcularDiasTranscurridos(fechaStr) {
  if (!fechaStr) return 0;
  const ms = parsearFechaHoraAMs(fechaStr);
  if (!ms) return 0;
  return Math.floor((new Date().getTime() - ms) / (1000 * 60 * 60 * 24));
}

function esEstadoCierre(estado) {
  if (!estado) return false;
  const e = estado.toString().toLowerCase();
  return e.includes('entrega') || 
         e.includes('entregad') || 
         e.includes('rechazad') || 
         e.includes('devolver') || 
         e.includes('indemniza');
}

function actualizarConteosDashboard() {
  const activas = todasesOrdenes.filter(item => item.eliminado !== true);

  let cPendContacto = 0, cRev = 0, cDem = 0, cPendAprob = 0, cAprob = 0, cRep = 0, cList = 0, cEnt = 0;

  activas.forEach((data) => {
    const dias = calcularDiasTranscurridos(data.fecha);
    const estadoMostrar = data.estado || 'Pend. Cotización';
    const modUbic = obtenerUbicacionEfectiva(data);
    const esEnTaller = (modUbic === 'Retirado en Domicilio - En Taller' || modUbic === 'Traído por Cliente - En Taller' || modUbic.includes('En Taller'));

    if ((estadoMostrar === 'Pend. Contacto (48hs)' || estadoMostrar === 'Pend. Contacto') && !esEnTaller) cPendContacto++;
    else if (estadoMostrar === 'Pend. Cotización' && dias > 7) cDem++;
    else if (estadoMostrar === 'Pend. Cotización' || ((estadoMostrar === 'Pend. Contacto (48hs)' || estadoMostrar === 'Pend. Contacto') && esEnTaller)) cRev++;
    else if (estadoMostrar === 'Pend. Aprobación') cPendAprob++;
    else if (estadoMostrar === 'Aprobada') cAprob++;
    else if (estadoMostrar === 'Reparación en Curso') cRep++;
    else if (estadoMostrar === 'Pend. Entrega') cList++;
    else if (estadoMostrar === 'Entregado') cEnt++;
  });

  const setC = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setC('countPendContacto', cPendContacto);
  setC('countRevision', cRev);
  setC('countDemorada', cDem);
  setC('countPendAprob', cPendAprob);
  setC('countAprobadas', cAprob);
  setC('countReparacion', cRep);
  setC('countListos', cList);
  setC('countEntregados', cEnt);
}

function obtenerBotonWhatsAppContextual(data) {
  if (!data) return '';
  const safeId = meEsc(data.id);
  const modUbic = obtenerUbicacionEfectiva(data);
  const esEnDomicilio = (modUbic === 'En Domicilio - Pendiente de Retiro/Visita' || modUbic.startsWith('En Domicilio'));
  const dias = calcularDiasTranscurridos(data.fecha);
  const estadoMostrar = data.estado || 'Pend. Cotización';
  const esEstadoInicial = (estadoMostrar === 'Pend. Contacto (48hs)' || estadoMostrar === 'Pend. Contacto' || estadoMostrar === 'Pend. Cotización' || estadoMostrar === 'Cotización Demorada' || (estadoMostrar === 'Pend. Cotización' && dias > 7));
  const isSeg = esOrdenSeguro(data);
  const isParticular = !isSeg;

  // a) Si ubicación es "En Domicilio" y el estado es inicial ("Pend. Contacto", "Pend. Cotización", "Cot. Demorada")
  if (esEnDomicilio && esEstadoInicial) {
    return `<button class="btn-secondary" style="background: #25D366; color: white;" onclick="abrirWhatsAppContextual('${safeId}')" title="Coordinar visita técnica por WhatsApp">📲 Coordinar Visita</button>`;
  }

  // b) Si es PARTICULAR y el estado es "Pend. Aprobación"
  if (isParticular && estadoMostrar === 'Pend. Aprobación') {
    return `<button class="btn-secondary" style="background: #25D366; color: white;" onclick="abrirWhatsAppContextual('${safeId}')" title="Enviar presupuesto por WhatsApp">💬 Enviar Presupuesto</button>`;
  }

  // c) Si el estado es "Pend. Entrega" o "Devolver" ("Rechazada / Sin Reparación")
  if (estadoMostrar === 'Pend. Entrega' || estadoMostrar === 'Rechazada / Sin Reparación') {
    return `<button class="btn-secondary" style="background: #25D366; color: white;" onclick="abrirWhatsAppContextual('${safeId}')" title="Coordinar entrega o retiro por WhatsApp">🚚 Coordinar Entrega</button>`;
  }

  return '';
}

function renderTabla(lista) {
  const tbody = document.getElementById('ordersTableBody');
  const diagBody = document.getElementById('diagTableBody');
  if (tbody) tbody.innerHTML = '';
  if (diagBody) diagBody.innerHTML = '';

  actualizarConteosDashboard();
  const esAdmin = (usuarioActualDoc.rol || '').toUpperCase() === 'ADMIN' || usuarioActualDoc.rol === 'Admin';

  if (!tbody) return;

  const listaActivas = (lista || []).filter(item => item.eliminado !== true);

  if (listaActivas.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align: center;">No hay órdenes registradas.</td></tr>';
    return;
  }

  listaActivas.forEach((data) => {
    const dias = calcularDiasTranscurridos(data.fecha);
    let estadoMostrar = data.estado || 'Pend. Cotización';

    const safeId = meEsc(data.id);
    const safeNum = meEsc(data.numeroReparacion);
    const safeFecha = meEsc(data.fecha);
    const safeClienteNombre = meEsc((data.clienteNombre || 'SIN NOMBRE').toUpperCase());
    const safeClienteDni = meEsc(data.clienteDni || '-');
    const safeClienteTel = meEsc(data.clienteTel || '-');
    const safePol = meEsc(data.numPoliza || '-');
    const rawAseg = data.numCompaniaSeguro || data.aseguradora || '';
    const safeAseguradora = meEsc(obtenerNombreLegibleAseguradora(rawAseg));
    const safeAparato = meEsc(((data.equipoClase || '') + ' ' + (data.equipoMarca || '') + ' ' + (data.equipoModelo || '')).toUpperCase());

    const modUbic = obtenerUbicacionEfectiva(data);
    const estUpper = (estadoMostrar || '').toUpperCase();
    const isEntregado = (estUpper === 'ENTREGADO' || estUpper === 'ENTREGADA' || estUpper.startsWith('ENTREGAD'));
    const isPendEntrega = (estUpper === 'PEND. ENTREGA');
    const esEnTaller = (modUbic === 'Retirado en Domicilio - En Taller' || modUbic === 'Traído por Cliente - En Taller' || modUbic.includes('En Taller') || modUbic.includes('Retirado'));
    const estEfectivo = ((estadoMostrar === 'Pend. Contacto (48hs)' || estadoMostrar === 'Pend. Contacto') && esEnTaller) ? 'Pend. Cotización' : estadoMostrar;

    let badgeUbicacionHtml = '';
    if (isEntregado) {
      badgeUbicacionHtml = '';
    } else if (isPendEntrega && (modUbic === 'Reparado en Domicilio' || modUbic === 'En Domicilio - Pendiente de Retiro/Visita' || (modUbic.startsWith('En Domicilio') && modUbic !== 'Retirado en Domicilio - En Taller'))) {
      badgeUbicacionHtml = `<div style="margin-top:4px;"><span class="badge-ub-dom-rep" style="background:#16a34a; color:#ffffff; font-size:0.70rem; padding:2px 6px; border-radius:4px; font-weight:800; display:inline-block; letter-spacing:0.3px;">🏡 REPARADO EN DOMICILIO</span></div>`;
    } else if (modUbic === 'En Domicilio - Pendiente de Retiro/Visita' || (modUbic.startsWith('En Domicilio') && modUbic !== 'Retirado en Domicilio - En Taller' && modUbic !== 'Reparado en Domicilio')) {
      badgeUbicacionHtml = `<div style="margin-top:4px;"><span class="badge-ub-dom" style="background:#ea580c; color:#ffffff; font-size:0.70rem; padding:2px 6px; border-radius:4px; font-weight:800; display:inline-block; letter-spacing:0.3px;">🏠 EN DOMICILIO (SIN RETIRAR)</span></div>`;
    } else if (modUbic === 'Retirado en Domicilio - En Taller') {
      badgeUbicacionHtml = `<div style="margin-top:4px;"><span class="badge-ub-taller" style="background:#0284c7; color:#ffffff; font-size:0.70rem; padding:2px 6px; border-radius:4px; font-weight:800; display:inline-block; letter-spacing:0.3px;">🚐 EN TALLER (RETIRADO)</span></div>`;
    } else {
      badgeUbicacionHtml = `<div style="margin-top:4px;"><span class="badge-ub-taller" style="background:#16a34a; color:#ffffff; font-size:0.70rem; padding:2px 6px; border-radius:4px; font-weight:800; display:inline-block; letter-spacing:0.3px;">🏢 EN TALLER</span></div>`;
    }

    const badgeHtml = obtenerBadgeEstado(estadoMostrar, dias, data);
    const tienePendFactura = data.pendienteFacturaArca === true && !data.facturaArcaId && (!data.facturaNumero || data.facturaNumero === 'Pendiente' || data.facturaNumero === '-');
    const badgePendFacturaHtml = tienePendFactura ? `<span class="status-badge" style="background: #fef08a; color: #854d0e; border: 1px solid #fde047; font-weight: 800; padding: 2px 6px; border-radius: 4px; cursor: pointer; display: inline-block; margin-left: 4px;" onclick="event.stopPropagation(); facturarOrdenEnArca('${safeId}')" title="Haz clic para cargar / vincular la factura ARCA">⚠ PEND. FACTURA</span>` : '';

    let btnSiguientePaso = '';
    if (esEstadoGarantia(estEfectivo)) {
      btnSiguientePaso = `<button class="btn-step-action" style="background: #9333ea; color: #ffffff;" onclick="abrirModalEvaluarGarantia('${safeId}')">🛡️ Evaluar Garantía</button>`;
    } else if (estEfectivo === 'Pend. Contacto (48hs)' || estEfectivo === 'Pend. Contacto') {
      btnSiguientePaso = `<button class="btn-step-action" style="background: #eab308; color: #000;" onclick="irACotizar('${safeId}')">🛠️ Cotizar</button>`;
    } else if (estEfectivo === 'Pend. Cotización' || (estEfectivo === 'Pend. Cotización' && dias > 7)) {
      btnSiguientePaso = `<button class="btn-step-action" style="background: #0284c7;" onclick="irACotizar('${safeId}')">🛠️ Cotizar</button>`;
    } else if (estEfectivo === 'Pend. Aprobación') {
      btnSiguientePaso = `<button class="btn-step-action" style="background: #f59e0b;" onclick="abrirModalResolucion('${safeId}')">📞 Resp. Cliente</button>`;
    } else if (estEfectivo === 'Aprobada') {
      btnSiguientePaso = `<button class="btn-step-action" style="background: #0284c7;" onclick="confirmarIniciarReparacion('${safeId}')">⚡ Reparar</button>`;
    } else if (estEfectivo === 'Reparación en Curso') {
      btnSiguientePaso = `<button class="btn-step-action" style="background: #16a34a;" onclick="confirmarMarcarReparado('${safeId}')">✅ Finalizado</button>`;
    } else if (estEfectivo === 'Pend. Entrega') {
      btnSiguientePaso = `<button class="btn-step-action" style="background: #15803d;" onclick="abrirModalEntregaCobro('${safeId}')">🤝 Entregar y Cobrar</button>`;
    } else if (estEfectivo === 'Entregado') {
      if (tienePendFactura) {
        btnSiguientePaso = `<button class="btn-step-action" style="background: #eab308; color: #000;" onclick="facturarOrdenEnArca('${safeId}')" title="Cargar / Vincular Factura ARCA">🧾 Facturar ARCA</button>`;
      } else {
        btnSiguientePaso = `<span style="color: #64748b; font-weight: 700; font-size: 0.75rem;">✔️ Entregado</span>`;
      }
    } else if (estEfectivo === 'Rechazada / Sin Reparación') {
      btnSiguientePaso = `<button class="btn-step-action" style="background: #64748b;" onclick="abrirModalEntregaCobro('${safeId}')">🤝 Devolver</button>`;
    }

    const btnAdminCorregir = esAdmin ? `<button class="btn-danger" style="padding: 2px 5px; font-size: 0.7rem;" onclick="abrirAdminCorregirEstado('${safeId}')" title="Corregir estado admin">⚙️</button>` : '';

    const domCompleto = obtenerDireccionCompleta(data);

    const tr = document.createElement('tr');
    tr.className = 'order-card-row';
    tr.innerHTML = `
      <td class="cell-card-header">
        <div class="card-header-left">
          <strong>N° ${safeNum}</strong>
        </div>
        <div class="card-header-right">
          <span class="card-fecha-val">${safeFecha}</span>
          ${badgeHtml}
          ${badgePendFacturaHtml}
          ${btnAdminCorregir}
        </div>
      </td>
      <td class="cell-numero"><strong>N° ${safeNum}</strong></td>
      <td class="cell-fecha">${safeFecha}</td>
      <td class="cell-cliente">
        <div class="cliente-nombre-row">
          <strong class="link-cliente" onclick="verHistorialClienteModal('${safeClienteDni}', '${safeClienteNombre}')" title="Ver historial del cliente">${safeClienteNombre}</strong>
        </div>
        <div class="cliente-meta-row">
          <span>DNI: ${safeClienteDni}</span> • <span>POL: ${safePol}</span>${safeAseguradora && safeAseguradora !== '-' ? ` • <span style="color:var(--primary); font-weight:700;">🏢 ${safeAseguradora}</span>` : ''}
        </div>
        ${domCompleto && domCompleto !== '-' ? `
          <div class="cliente-direccion-desktop">
            <span style="font-size:0.75rem; color:#475569;">📍 ${meEsc(domCompleto)}</span>
          </div>
        ` : ''}
      </td>
      <td class="cell-aparato">
        <div class="aparato-line">
          <span class="aparato-text">${safeAparato}</span>
          ${badgeUbicacionHtml}
        </div>
      </td>
      <td class="cell-estado">
        <div>${badgeHtml}${badgePendFacturaHtml}</div>
        <div style="margin-top: 2px;">${btnAdminCorregir}</div>
      </td>
      <td class="cell-presupuesto">${data.presupuesto && parseInt(data.presupuesto) > 0 ? '<strong>$ ' + formatearNumero(data.presupuesto) + '</strong>' : '<em>Pendiente</em>'}</td>
      <td class="cell-acciones">
        <div class="action-buttons-wrapper">
          ${btnSiguientePaso}
          <button type="button" class="btn-opciones-dropdown" onclick="abrirMenuOpciones(event, '${safeId}')" title="Ver opciones para ${safeClienteNombre}">
            ⋮ Opciones
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function meEsc(val) {
  return (window.escapeHTML || escapeHTML)(val || '');
}

function obtenerDireccionCompleta(orden) {
  if (!orden) return '-';
  const calle = (orden.clienteDomCalle || '').trim();
  const pisoDepto = (orden.pisoDepto || orden.clientePisoDepto || '').trim();
  const entre = (orden.clienteDomEntre || '').trim();
  const loc = (orden.clienteDomLoc || '').trim();

  if (calle) {
    let res = calle;
    if (pisoDepto) {
      res += ` - ${pisoDepto}`;
    }
    if (entre) {
      res += ` (${entre})`;
    }
    if (loc) {
      res += `, ${loc}`;
    }
    return res;
  }

  if (orden.clienteDom && orden.clienteDom !== '-') {
    let res = orden.clienteDom;
    if (pisoDepto && !res.toLowerCase().includes(pisoDepto.toLowerCase())) {
      res += ` - ${pisoDepto}`;
    }
    return res;
  }
  return '-';
}

function obtenerDireccionMaps(orden) {
  if (!orden) return '';
  const calle = (orden.clienteDomCalle || '').trim();
  const loc = (orden.clienteDomLoc || 'La Plata / Los Hornos').trim();

  if (calle) {
    return `${calle}, ${loc}`;
  }

  if (orden.clienteDom && orden.clienteDom !== '-') {
    return orden.clienteDom;
  }
  return '';
}

function obtenerBadgeEstado(estado, dias, data) {
  if (esEstadoGarantia(estado)) {
    return `<span class="status-badge status-badge-garantia">🛡️ GARANTÍA</span>`;
  }
  const modUbic = obtenerUbicacionEfectiva(data);
  const esEnTaller = (modUbic === 'Retirado en Domicilio - En Taller' || modUbic === 'Traído por Cliente - En Taller' || modUbic.includes('En Taller') || modUbic.includes('Retirado'));
  const estEfectivo = ((estado === 'Pend. Contacto (48hs)' || estado === 'Pend. Contacto') && esEnTaller) ? 'Pend. Cotización' : estado;

  if (estEfectivo === 'Pend. Contacto (48hs)' || estEfectivo === 'Pend. Contacto') {
    const derivIso = data?.fechaDerivacionISO || data?.fechaISO;
    let diffMs = 0;
    if (derivIso) {
      diffMs = Date.now() - new Date(derivIso).getTime();
    } else {
      diffMs = (dias || 0) * 24 * 60 * 60 * 1000;
    }
    const horas = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const excedido = horas >= 48;
    const badgeBg = excedido ? '#ef4444' : '#eab308';
    const textColor = excedido ? '#ffffff' : '#000000';
    const icon = excedido ? '⚠️' : '⏱️';
    const textTiempo = horas > 0 ? `${horas}h ${mins}m` : `${mins}m`;
    return `<span class="status-badge" style="background:${badgeBg}; color:${textColor}; font-weight:700;">${icon} Pend. Contacto (${textTiempo} / 48h)</span>`;
  }
  if (estEfectivo === 'Pend. Cotización' && dias > 7) return `<span class="status-badge status-badge-demorada">⚠️ DEMORADA (>7D)</span>`;
  switch (estEfectivo) {
    case 'Pend. Cotización': return `<span class="status-badge status-badge-pend-cotizacion">⏱️ PEND. COTIZAR</span>`;
    case 'Pend. Aprobación': return `<span class="status-badge status-badge-pend-aprobacion">📩 PEND. APROBACIÓN</span>`;
    case 'Aprobada': return `<span class="status-badge status-badge-aprobada">🟢 APROBADA</span>`;
    case 'Reparación en Curso': return `<span class="status-badge status-badge-en-proceso">🛠️ EN REPARACIÓN</span>`;
    case 'Pend. Entrega': return `<span class="status-badge status-badge-pend-entrega">📦 PEND. ENTREGA</span>`;
    case 'Entregado': return `<span class="status-badge status-badge-entregada">🤝 ENTREGADA</span>`;
    case 'Rechazada / Sin Reparación': {
      const destText = data?.destinoRechazo ? ` (${data.destinoRechazo})` : '';
      return `<span class="status-badge status-badge-rechazada">🔴 RECHAZADA${meEsc(destText)}</span>`;
    }
    case 'Ingreso por Garantía': return `<span class="status-badge status-badge-garantia">🛡️ GARANTÍA</span>`;
    default: return `<span class="status-badge status-badge-pend-cotizacion">${escaparHTML((estEfectivo || '').toUpperCase())}</span>`;
  }
}

function toggleBoxSeguro() {
  const chk = document.getElementById('chkEsSeguro');
  const box = document.getElementById('insuranceBox');
  if (chk && box) {
    box.style.display = chk.checked ? 'block' : 'none';
  }
}

function poblardesplegables(lista) {
  const diagData = document.getElementById('diagDatalist');
  const asegData = document.getElementById('asegDatalist');
  const arcaSel = document.getElementById('arcaSelectOrden');
  if (diagData) diagData.innerHTML = '';
  if (asegData) asegData.innerHTML = '';

  const prevArcaVal = arcaSel ? arcaSel.value : '';
  if (arcaSel) arcaSel.innerHTML = '<option value="">-- Seleccionar Orden de Taller para precargar --</option>';

  (lista || []).filter(o => o.eliminado !== true).forEach(o => {
    const optText = `N° ${escaparHTML(o.numeroReparacion)} - ${escaparHTML((o.clienteNombre || '').toUpperCase())} (${escaparHTML((o.equipoClase || '').toUpperCase())})`;
    if (diagData && !esOrdenExcluidaDeActivas(o)) {
      const opt = document.createElement('option');
      opt.value = optText;
      diagData.appendChild(opt);
    }
    if (o.esSeguro || (o.numPoliza && o.numPoliza !== '-')) {
      if (asegData) {
        const opt = document.createElement('option');
        opt.value = `N° ${escaparHTML(o.numeroReparacion)} - ${escaparHTML((o.clienteNombre || '').toUpperCase())} (${escaparHTML((o.numCompaniaSeguro || 'Seguro').toUpperCase())})`;
        asegData.appendChild(opt);
      }
    }
    if (arcaSel) {
      const optArca = document.createElement('option');
      optArca.value = o.id;
      const monto = parseFloat(o.presupuesto || o.montoTotal || o.monto || 0);
      const montoStr = monto > 0 ? ` ($${monto.toLocaleString('es-AR')})` : '';
      optArca.textContent = `#${o.numeroReparacion || '000'} - ${o.clienteNombre || 'Sin Nombre'} - ${o.equipo || o.equipoClase || 'Equipo'}${montoStr}`;
      arcaSel.appendChild(optArca);
    }
  });

  if (arcaSel && prevArcaVal) arcaSel.value = prevArcaVal;
}

function irACotizar(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  cambiarTab('tabDiagnostico', document.querySelectorAll('.menu-item')[1]);
  const input = document.getElementById('diagSearchInput');
  if (input) {
    input.value = `N° ${orden.numeroReparacion} - ${(orden.clienteNombre || '').toUpperCase()} (${(orden.equipoClase || '').toUpperCase()})`;
  }
  cargarDatosEnDiagnostico();
}

function cargarDatosEnDiagnostico() {
  const input = document.getElementById('diagSearchInput');
  const diagGaleria = document.getElementById('diagGaleriaFotos');
  if (!input) return;
  const val = input.value;
  const orden = todasesOrdenes.find(o => val.includes(o.numeroReparacion));
  if (orden) {
    const elDet = document.getElementById('diagDetalle');
    const elRep = document.getElementById('diagRepuestos');
    const elMo = document.getElementById('diagManoObra');
    const elTot = document.getElementById('diagTotal');

    const elCob = document.getElementById('diagEvaluacionCobertura');
    const elRepState = document.getElementById('diagEvaluacionReparabilidad');
    const elValRep = document.getElementById('diagValorReposicion');

    if (elDet) elDet.value = (orden.diagnosticoTecnico || orden.diagDetalle || orden.detalleTecnico || orden.informeDetalle || '').toUpperCase();
    if (elRep) elRep.value = formatearNumero(orden.diagRepuestos) || '0';
    if (elMo) elMo.value = formatearNumero(orden.diagManoObra) || '0';
    if (elTot) elTot.value = "$ " + formatearNumero(orden.presupuesto || '0');

    if (elCob) elCob.value = orden.evaluacionCobertura || 'Cubierto por póliza';
    if (elRepState) elRepState.value = orden.evaluacionReparabilidad || 'Reparable';
    if (elValRep) elValRep.value = orden.valorReposicion ? "$ " + formatearNumero(orden.valorReposicion) : '';

    const elDiagComp = document.getElementById('diagCompania');
    if (elDiagComp) seleccionarOpcionAseguradora('diagCompania', orden.numCompaniaSeguro || orden.aseguradora || '');

    sincronizarOpcionesEvaluacion();
    onEvaluacionSiniestroChange();

    if (diagGaleria) {
      diagGaleria.innerHTML = '';
      if (orden.fotosEvidencia && orden.fotosEvidencia.length > 0) {
        orden.fotosEvidencia.forEach((src, idx) => {
          const card = document.createElement('div');
          card.className = 'photo-thumb-card';
          card.onclick = () => abrirLightbox(orden.fotosEvidencia, idx);
          card.title = 'Clic para ver en pantalla completa';
          card.innerHTML = `
            <img src="${src}" alt="Evidencia ${idx + 1}">
            <div class="photo-zoom-badge">🔍 Ampliar</div>
          `;
          diagGaleria.appendChild(card);
        });
      } else {
        diagGaleria.innerHTML = `<span style="font-size: 0.82rem; color: #64748b; font-style: italic;">Sin fotos de evidencia cargadas en esta orden.</span>`;
      }
    }
  } else {
    if (diagGaleria) {
      diagGaleria.innerHTML = `<span style="font-size: 0.82rem; color: #94a3b8; font-style: italic;">Seleccione una orden para ver las fotos de evidencia...</span>`;
    }
  }
}

function esOpcionBajaTecnica(valorRep, valorCob) {
  const r = (valorRep || '').toUpperCase();
  const c = (valorCob || '').toUpperCase();
  return r.includes('INDEMNIZACI') || r.includes('INDEMNIZAC') || r.includes('INDEMNIZ') || r.includes('BAJA') || r.includes('DESTRUCC') ||
         c.includes('INDEMNIZACI') || c.includes('INDEMNIZAC') || c.includes('INDEMNIZ') || c.includes('BAJA') || c.includes('DESTRUCC');
}

function actualizarTextoBotonGuardarDiagnostico() {
  const btn = document.getElementById('btnGuardarDiagnostico');
  const container = document.getElementById('diagEstadoDestinoContainer');
  const cobVal = document.getElementById('diagEvaluacionCobertura')?.value || '';
  const repVal = document.getElementById('diagEvaluacionReparabilidad')?.value || '';

  const esBaja = esOpcionBajaTecnica(repVal, cobVal);

  const esRechazo = !esBaja && ((cobVal.includes('No cubierto') || cobVal.includes('Sin cobertura')) ||
                    (repVal.includes('Rechazo técnico') || repVal.includes('Equipo operativo')));

  if (esBaja) {
    if (container) container.style.display = 'none';
    if (btn) {
      btn.textContent = '💥 Guardar Baja y Cerrar Caso';
      btn.style.background = '#dc2626';
      btn.style.color = '#ffffff';
      btn.style.borderColor = '#b91c1c';
    }
  } else if (esRechazo) {
    if (container) container.style.display = 'block';
    const dest = document.getElementById('diagEstadoDestino')?.value || 'Pend. Entrega';
    if (btn) {
      btn.style.background = '';
      btn.style.color = '';
      btn.style.borderColor = '';
      btn.style.flex = '1';
      btn.style.justifyContent = 'center';
      btn.style.fontSize = '0.85rem';
      if (dest === 'Entregado') {
        btn.textContent = '💾 Guardar Dictamen y Pasar a "ENTREGADA / CERRADA"';
      } else {
        btn.textContent = '💾 Guardar Dictamen y Pasar a "PEND. ENTREGA"';
      }
    }
  } else {
    if (container) container.style.display = 'none';
    if (btn) {
      btn.style.background = '';
      btn.style.color = '';
      btn.style.borderColor = '';
      btn.style.flex = '1';
      btn.style.justifyContent = 'center';
      btn.style.fontSize = '0.85rem';
      btn.textContent = '💾 Guardar Presupuesto y Pasar a "Pend. Aprobación"';
    }
  }
}

function sincronizarOpcionesEvaluacion() {
  const elCob = document.getElementById('diagEvaluacionCobertura');
  const elRep = document.getElementById('diagEvaluacionReparabilidad');
  if (!elCob || !elRep) return;

  const cobVal = elCob.value || '';
  const isCubierto = cobVal.includes('Cubierto por póliza');

  const options = Array.from(elRep.options);

  options.forEach(opt => {
    const v = opt.value;
    const esBaja = v.includes('Indemnización') || v.includes('Baja');
    const esRechazo = v.includes('Rechazo') || v.includes('Equipo operativo') || v.includes('Sin falla');

    if (isCubierto) {
      if (esRechazo) {
        opt.hidden = true;
        opt.disabled = true;
        opt.style.display = 'none';
      } else {
        opt.hidden = false;
        opt.disabled = false;
        opt.style.display = '';
      }
    } else {
      if (esBaja) {
        opt.hidden = true;
        opt.disabled = true;
        opt.style.display = 'none';
      } else {
        opt.hidden = false;
        opt.disabled = false;
        opt.style.display = '';
      }
    }
  });

  const repVal = elRep.value || '';
  const isCurrentRechazo = repVal.includes('Rechazo') || repVal.includes('Equipo operativo') || repVal.includes('Sin falla');
  const isCurrentBaja = repVal.includes('Indemnización') || repVal.includes('Baja');

  if (isCubierto && isCurrentRechazo) {
    const optReparable = options.find(o => o.value.includes('Reparable'));
    if (optReparable) {
      elRep.value = optReparable.value;
    } else {
      elRep.value = 'Reparable';
    }
  } else if (!isCubierto && isCurrentBaja) {
    const optRechazo = options.find(o => o.value.includes('Rechazo') || o.value.includes('Equipo operativo') || o.value.includes('Sin falla'));
    if (optRechazo) {
      elRep.value = optRechazo.value;
    } else {
      elRep.value = '🚫 Rechazo técnico / Equipo operativo (Sin falla)';
    }
  }
}

function onEvaluacionSiniestroChange() {
  sincronizarOpcionesEvaluacion();

  const input = document.getElementById('diagSearchInput');
  if (!input) return;
  const val = input.value;
  const orden = todasesOrdenes.find(o => val.includes(o.numeroReparacion));
  if (!orden) return;

  const cobVal = document.getElementById('diagEvaluacionCobertura')?.value || '';
  const repVal = document.getElementById('diagEvaluacionReparabilidad')?.value || '';
  const compVal = document.getElementById('diagCompania')?.value || orden.numCompaniaSeguro || '';

  const esBaja = esOpcionBajaTecnica(repVal, cobVal);

  const esRechazo = !esBaja && ((cobVal.includes('No cubierto') || cobVal.includes('Sin cobertura')) ||
                    (repVal.includes('Rechazo técnico') || repVal.includes('Equipo operativo')));

  if (esBaja) {
    const totEl = document.getElementById('diagTotal');
    if (esOrdenSeguro(orden) || compVal) {
      const tarifa = obtenerTarifaAseguradora(compVal, 'INDEMNIZACION');
      const montoHonorario = tarifa > 0 ? tarifa : 28500;
      if (totEl) totEl.value = "$ " + formatearNumero(montoHonorario) + " (Honorario Aseguradora)";
    } else if (totEl && (!totEl.value || totEl.value === '$ 0' || totEl.value === '0')) {
      totEl.value = "$ 28.500 (Honorario Aseguradora)";
    }
  } else if (esRechazo) {
    const elValRep = document.getElementById('diagValorReposicion');
    const elRep = document.getElementById('diagRepuestos');
    if (elValRep) elValRep.value = "$ 0";
    if (elRep) elRep.value = "0";

    if (esOrdenSeguro(orden) || compVal) {
      const tarifa = obtenerTarifaAseguradora(compVal, 'RECHAZADA');
      const elMo = document.getElementById('diagManoObra');
      if (tarifa > 0 && elMo && (!elMo.value || elMo.value === '0' || elMo.value === '$ 0')) {
        elMo.value = formatearNumero(tarifa);
      }
    }
    calcularTotalPresupuesto();
  } else if (esOrdenSeguro(orden) || compVal) {
    const rep = parseFloat((document.getElementById('diagRepuestos')?.value || '0').replace(/\D/g, '')) || 0;
    const mo = parseFloat((document.getElementById('diagManoObra')?.value || '0').replace(/\D/g, '')) || 0;
    if (rep > 0 || mo > 0) {
      calcularTotalPresupuesto();
    }
  }

  actualizarTextoBotonGuardarDiagnostico();
}

function calcularTotalPresupuesto() {
  const repEl = document.getElementById('diagRepuestos');
  const moEl = document.getElementById('diagManoObra');
  const totEl = document.getElementById('diagTotal');
  if (!repEl || !moEl || !totEl) return;
  const rep = parseFloat(repEl.value.replace(/\D/g, '')) || 0;
  const mo = parseFloat(moEl.value.replace(/\D/g, '')) || 0;
  totEl.value = "$ " + (rep + mo).toLocaleString('es-AR');
}

async function guardarDiagnosticoTecnico(e) {
  if (e) e.preventDefault();
  const input = document.getElementById('diagSearchInput');
  if (!input) return;
  const val = input.value;
  const orden = todasesOrdenes.find(o => val.includes(o.numeroReparacion));
  if (!orden) return mostrarAlertaCustom("Seleccione una orden válida");

  const btn = document.getElementById('btnGuardarDiagnostico') || e;
  return ejecutarConCarga(btn, async () => {
    const repVal = parseFloat((document.getElementById('diagRepuestos')?.value || '0').replace(/\D/g, '')) || 0;
    const moVal = parseFloat((document.getElementById('diagManoObra')?.value || '0').replace(/\D/g, '')) || 0;
    const totalManualVal = parseFloat((document.getElementById('diagTotal')?.value || '0').replace(/\D/g, '')) || 0;
    let totalVal = (repVal + moVal);
    if (totalVal === 0 && totalManualVal > 0) {
      totalVal = totalManualVal;
    }
    const diagDetalle = document.getElementById('diagDetalle')?.value.toUpperCase() || '';

    const elCob = document.getElementById('diagEvaluacionCobertura');
    const elRep = document.getElementById('diagEvaluacionReparabilidad');
    const elValRep = document.getElementById('diagValorReposicion');
    const elDiagComp = document.getElementById('diagCompania');

    const cobVal = elCob ? elCob.value : 'Cubierto por póliza';
    const repStateVal = elRep ? elRep.value : 'Reparable';
    const valReposicionNum = elValRep ? parseFloat(elValRep.value.replace(/\D/g, '')) || 0 : 0;
    const compSeleccionada = (elDiagComp && elDiagComp.value) ? elDiagComp.value : (orden.numCompaniaSeguro || '');

    const esBaja = esOpcionBajaTecnica(repStateVal, cobVal);

    const esRechazo = !esBaja && ((cobVal.includes('No cubierto') || cobVal.includes('Sin cobertura')) ||
                      (repStateVal.includes('Rechazo técnico') || repStateVal.includes('Equipo operativo')));

    let honorarioCalculado = 0;
    let tipoHonorario = '';
    if (esBaja) {
      honorarioCalculado = obtenerTarifaAseguradora(compSeleccionada, 'INDEMNIZACION');
      if (honorarioCalculado <= 0 && totalManualVal > 0) {
        honorarioCalculado = totalManualVal;
      }
      if (honorarioCalculado <= 0) {
        honorarioCalculado = 28500;
      }
      if (totalVal === 0) {
        totalVal = honorarioCalculado;
      }
      tipoHonorario = 'Indemnización / Destrucción';
    } else if (esRechazo) {
      if (esOrdenSeguro(orden) || compSeleccionada) {
        honorarioCalculado = obtenerTarifaAseguradora(compSeleccionada, 'RECHAZADA');
        tipoHonorario = 'Rechazado / Sin Cobertura';
      }
    }

    if (honorarioCalculado > 0 && totalVal === 0) {
      totalVal = honorarioCalculado;
    }

    let nuevoEstado = 'Pend. Aprobación';
    let nuevaUbicacion = '';

    if (esBaja) {
      nuevoEstado = 'INDEMNIZACIÓN / DESTRUCCIÓN';
      nuevaUbicacion = 'REZAGO / TALLER';
    } else if (esRechazo) {
      const elEstadoDestino = document.getElementById('diagEstadoDestino');
      nuevoEstado = elEstadoDestino ? elEstadoDestino.value : 'Pend. Entrega';
      nuevaUbicacion = verificarYActualizarUbicacionSiCorresponde(orden, nuevoEstado);
    } else {
      nuevaUbicacion = verificarYActualizarUbicacionSiCorresponde(orden, nuevoEstado);
    }

    const updateData = {
      diagDetalle: diagDetalle,
      diagnosticoTecnico: diagDetalle,
      detalleTecnico: diagDetalle,
      informeDetalle: diagDetalle,
      diagRepuestos: repVal,
      diagManoObra: moVal,
      presupuesto: totalVal,
      evaluacionCobertura: cobVal,
      evaluacionReparabilidad: repStateVal,
      valorReposicion: valReposicionNum,
      estado: nuevoEstado,
      modalidadUbicacion: nuevaUbicacion,
      ubicacion: nuevaUbicacion
    };

    if (esBaja) {
      updateData.enRezago = true;
      updateData.cerrada = true;
      updateData.fechaFinalizado = new Date().toLocaleDateString('es-AR');
    }

    if (nuevoEstado === 'Entregado') {
      updateData.fechaEntrega = new Date().toLocaleDateString('es-AR');
      updateData.fechaEntregaISO = obtenerFechaHoyLocal();
      updateData.cobroMonto = totalVal;
    }

    if (honorarioCalculado > 0 || esRechazo || esBaja) {
      if (honorarioCalculado > 0) updateData.honorarioAseguradora = honorarioCalculado;
      updateData.tipoHonorarioSeguro = tipoHonorario || (esBaja ? 'Indemnización / Destrucción' : 'Rechazado / Sin Cobertura');
      if (!updateData.cobroMonto && totalVal > 0) updateData.cobroMonto = totalVal;
      if (!orden.estadoSeguro) updateData.estadoSeguro = 'Pendiente de Facturar';
    }

    if (compSeleccionada) {
      updateData.numCompaniaSeguro = compSeleccionada;
    }

    // Auto envío a inventario como rezago si es baja
    if (esBaja) {
      const numRep = String(orden.numeroReparacion || orden.numeroOrden || '').trim();
      let yaExisteEnInventario = (todosRepuestos || []).some(r => 
        String(r.ordenOrigen || '').trim() === numRep || r.ordenId === orden.id
      ) || orden.enviadoAInventario === true || orden.rezagoGuardado === true;

      if (!yaExisteEnInventario && numRep) {
        try {
          const qSnap = await db.collection("stock").where("ordenOrigen", "==", numRep).get();
          if (!qSnap.empty) {
            yaExisteEnInventario = true;
          }
        } catch (errCheck) {
          console.warn("Error al verificar duplicado en stock:", errCheck);
        }
      }

      if (!yaExisteEnInventario) {
        const equipoStr = (orden.equipoClase || orden.equipo || 'EQUIPO').toUpperCase().trim();
        const marcaStr = (orden.equipoMarca || orden.marca || '').toUpperCase().trim();
        const modeloStr = (orden.equipoModelo || orden.modelo || '').toUpperCase().trim();
        const nombreComponente = `${equipoStr} ${marcaStr} ${modeloStr}`.replace(/\s+/g, ' ').trim();

        const stockItem = {
          nombre: nombreComponente,
          cantidad: 1,
          costo: 0,
          categoria: "Equipo en Rezago / Desarme",
          ordenOrigen: numRep,
          ordenId: orden.id,
          ubicacion: "REZAGO / TALLER",
          notas: `Baja técnica de seguro. ${diagDetalle}`.trim(),
          fechaCreacionISO: obtenerFechaHoyLocal(),
          timestamp: Date.now()
        };

        await db.collection("stock").add(stockItem);
        await registrarLog("ALTA_STOCK_AUTOMATICO", `Baja técnica N° ${numRep} ingresada a rezago: ${nombreComponente}`);
        
        updateData.enviadoAInventario = true;
        updateData.rezagoGuardado = true;
        orden.enviadoAInventario = true;
        orden.rezagoGuardado = true;
      }
    }

    await db.collection("ordenes").doc(orden.id).update(updateData);

    orden.diagDetalle = diagDetalle;
    orden.diagnosticoTecnico = diagDetalle;
    orden.detalleTecnico = diagDetalle;
    orden.informeDetalle = diagDetalle;
    orden.presupuesto = totalVal;
    orden.evaluacionCobertura = cobVal;
    orden.evaluacionReparabilidad = repStateVal;
    orden.valorReposicion = valReposicionNum;
    orden.estado = nuevoEstado;
    orden.modalidadUbicacion = nuevaUbicacion;
    orden.ubicacion = nuevaUbicacion;
    if (esBaja) {
      orden.enRezago = true;
      orden.cerrada = true;
    }
    if (compSeleccionada) orden.numCompaniaSeguro = compSeleccionada;

    const snap = await db.collection("ordenes").doc(orden.id).get();
    if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });

    if (esBaja) {
      await registrarLog("BAJA_TECNICA_GUARDADA", `Orden N° ${orden.numeroReparacion} dada de baja técnica -> Estado: ${nuevoEstado}`);
      await registrarAuditoria("BAJA_TECNICA", `Baja técnica / indemnización guardada para orden N° ${orden.numeroReparacion}`, orden.id);
      mostrarAlertaCustom(`💥 Orden N° ${orden.numeroReparacion} dada de baja y enviada a Rezago. Caso cerrado.`);
    } else {
      await registrarLog("DIAGNOSTICO_GUARDADO", `Orden N° ${orden.numeroReparacion} evaluada (${cobVal} / ${repStateVal}) -> Estado: ${nuevoEstado} - Presupuesto: $${totalVal}`);
      await registrarAuditoria("MODIFICAR_PRESUPUESTO", `Informe técnico / presupuesto guardado en $${totalVal} para orden N° ${orden.numeroReparacion} (Estado: ${nuevoEstado})`, orden.id);
      mostrarAlertaCustom(`✅ ¡Diagnóstico y Evaluación de Siniestro guardados correctamente! Orden pasada a "${nuevoEstado}".`);
    }
    cambiarTab('tabIngresos', document.querySelectorAll('.menu-item')[0]);
  }, "Guardando Diagnóstico...");
}

function abrirWhatsAppContextual(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  const tel = orden.clienteTel || '';
  const cleanTel = tel.replace(/\D/g, '');
  if (!cleanTel) {
    alert("\u{26A0}\u{FE0F} La orden no tiene un número de teléfono / WhatsApp registrado.");
    return;
  }
  const waNum = cleanTel.startsWith('54') ? cleanTel : ('549' + cleanTel.replace(/^0+/, ''));

  const modUbic = orden.modalidadUbicacion || 'Traído por Cliente - En Taller';
  const esEnDomicilio = (modUbic === 'En Domicilio - Pendiente de Retiro/Visita' || modUbic.startsWith('En Domicilio'));
  const fueRetiradoEnDomicilio = (modUbic === 'Retirado en Domicilio - En Taller' || modUbic.startsWith('En Domicilio') || modUbic.includes('Retirado'));
  const estadoMostrar = orden.estado || 'Pend. Cotización';
  const estUpper = estadoMostrar.toUpperCase();

  const esPendContactoCotiz = (estUpper.includes('PEND. CONTACTO') || estUpper.includes('PEND. COTIZ') || estUpper.includes('COTIZACIÓN DEMORADA') || estUpper.includes('COTIZACION DEMORADA'));
  const esPendAprob = estUpper.includes('PEND. APROBA');
  const isRechazada = estUpper.includes('RECHAZ') || estUpper.includes('DEVUEL') || estUpper.includes('SIN REPAR');

  const isSeg = esOrdenSeguro(orden);
  const cliente = (orden.clienteNombre || orden.cliente || '-').toUpperCase();
  const domicilio = obtenerDireccionCompleta(orden);
  const equipo = `${orden.equipoClase || ''} ${orden.equipoMarca || ''} ${orden.equipoModelo || ''}`.trim().toUpperCase() || 'EQUIPO';

  let msg = '';

  if (esPendContactoCotiz || esEnDomicilio) {
    if (isSeg) {
      const rawAseg = (orden.numCompaniaSeguro || orden.aseguradora || 'la Aseguradora').trim();
      const numSiniestro = (orden.numPoliza && orden.numPoliza !== '-' && orden.numPoliza.trim() !== '') 
        ? orden.numPoliza 
        : (orden.siniestro || orden.numeroReparacion || '-');
      msg = `\u{00A1}Hola! \u{1F44B} Te contactamos de EZEQUIEL SERVICE por la garantía/cobertura de ${rawAseg}.\nPara poder coordinar la visita técnica / retiro del equipo, ¿podrías confirmarnos exactamente tu entre calles, la localidad y enviarnos tu ubicación por WhatsApp? \u{1F4CD}\n\u{1F4CC} Datos de la derivación:\n• Nro. Siniestro/Orden: ${numSiniestro}\n• Titular: ${cliente}\n• Domicilio: ${domicilio}\n• Equipo: ${equipo}\n\u{00A1}Aguardamos tu respuesta para agendar la visita/retiro! \u{1F4C5}\u{1F6E0}\u{FE0F}`;
    } else {
      msg = `\u{00A1}Hola ${cliente}! \u{1F44B} Te contactamos de EZEQUIEL SERVICE respecto a tu solicitud de servicio técnico para tu equipo ${equipo} (Orden N° ${orden.numeroReparacion || '-'}).\nPara poder coordinar la visita técnica / retiro o recepción del equipo, ¿podrías confirmarnos tu entre calles, localidad y disponibilidad horaria? \u{1F4CD}\n\u{00A1}Aguardamos tu respuesta para agendar la visita/retiro! \u{1F4C5}\u{1F6E0}\u{FE0F}`;
    }
  }
  // 2) Pend. Aprobación -> Presupuesto (Particular) o Gestión por Plataforma (Seguro)
  else if (esPendAprob) {
    if (isSeg) {
      msg = `\u{00A1}Hola ${cliente}! \u{1F44B} Te contactamos de EZEQUIEL SERVICE por tu Orden N° ${orden.numeroReparacion || '-'} (${equipo}).\nTu orden ha sido evaluada técnicamente y se encuentra en proceso de gestión a través de la plataforma de la aseguradora. Te mantendremos informado/a de novedades. \u{1F4CB}\u{1F6E0}\u{FE0F}`;
    } else {
      const diag = (orden.diagnosticoTecnico || orden.diagDetalle || orden.detalleTecnico || orden.informeDetalle || orden.fallaDeclarada || 'Diagnóstico técnico realizado').toUpperCase();
      const monto = (orden.presupuesto && parseInt(orden.presupuesto) > 0) ? (formatearNumero(orden.presupuesto)) : '0';
      msg = `\u{00A1}Hola ${cliente}! \u{1F44B} Te contactamos de EZEQUIEL SERVICE para enviarte el presupuesto técnico de tu equipo.\n\n\u{1F4CC} Detalle de la Orden N° ${orden.numeroReparacion || '-'}:\n• Equipo: ${equipo}\n• Diagnóstico Técnico: ${diag}\n\u{1F4B0} Monto Final Presupuestado: $${monto}\n\u{1F4C5} Validez del Presupuesto: 15 días corridos.\n\nQuedamos a la espera de tu confirmación para proceder con la reparación o coordinar la devolución. \u{00A1}Muchas gracias! \u{1F4AC}\u{1F6E0}\u{FE0F}`;
    }
  }
  // 3) Aprobada, En Reparación, Pend. Entrega o Devolución -> Coordinar Entrega
  else if (estUpper.includes('APROBAD') || estUpper.includes('EN REPARAC') || estUpper.includes('REPARAD') || estUpper.includes('PEND. ENTREGA') || isRechazada) {
    if (isRechazada) {
      msg = `\u{00A1}Hola ${cliente}! \u{1F44B} Te contactamos de EZEQUIEL SERVICE para avisarte sobre tu equipo ${equipo} (Orden N° ${orden.numeroReparacion || '-'}).\nEl presupuesto no fue aprobado / equipo sin reparación. Podés coordinar la devolución / retiro por nuestro taller o entrega a domicilio. \u{00A1}Muchas gracias! \u{1F69B}`;
    } else if (fueRetiradoEnDomicilio || esEnDomicilio) {
      msg = `\u{00A1}Hola ${cliente}! \u{1F44B} Te contactamos de EZEQUIEL SERVICE para coordinar la entrega a domicilio de tu equipo ${equipo}.\n\n\u{1F4CC} Orden N° ${orden.numeroReparacion || '-'}\n• Domicilio registrado: ${domicilio}\n\n¿Podrías confirmarnos si te encontrás en el domicilio para programar el envío con la logística? \u{1F69B}\u{1F4E6}`;
    } else {
      msg = `\u{00A1}Hola ${cliente}! \u{1F44B} Te contactamos de EZEQUIEL SERVICE para avisarte que tu equipo ${equipo} (Orden N° ${orden.numeroReparacion || '-'}) ya se encuentra listo.\n\nPodés pasar a retirarlo por nuestro taller ubicado en Calle 155 N° 1820 e/ 69 y 70 de Lunes a Viernes de 9 a 17hs. \u{1F3E2}\n\n\u{00A1}Te esperamos! \u{1F69B}\u{1F6E0}\u{FE0F}`;
    }
  }
  // Fallback genérico
  else {
    msg = `\u{00A1}Hola ${cliente}! \u{1F44B} Te contactamos de EZEQUIEL SERVICE por tu Orden N° ${orden.numeroReparacion || '-'} (${equipo}). \u{1F6E0}\u{FE0F}`;
  }

  window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`, '_blank');
}

function coordinarVisitaWhatsApp(id) {
  abrirWhatsAppContextual(id);
}

async function subirFotosDiagnostico(e) {
  const input = document.getElementById('diagSearchInput');
  if (!input) return;
  const val = input.value;
  const orden = todasesOrdenes.find(o => val.includes(o.numeroReparacion));
  if (!orden) return alert("Seleccione primero una orden válida para adjuntar fotos.");

  const files = Array.from(e.target.files);
  if (!files.length) return;

  let fotosExistentes = Array.from(orden.fotosEvidencia || []);
  for (const file of files) {
    if (fotosExistentes.length >= 6) { alert("Máximo 6 fotos de evidencia por orden."); break; }
    const base64 = await comprimirFoto(file);
    fotosExistentes.push(base64);
  }

  try {
    await db.collection("ordenes").doc(orden.id).update({ fotosEvidencia: fotosExistentes });
    orden.fotosEvidencia = fotosExistentes;
    cargarDatosEnDiagnostico();
    alert("✅ Fotos guardadas correctamente en la orden.");
  } catch (err) {
    console.error("Error subiendo fotos:", err);
    alert("❌ Error al guardar las fotos.");
  }
  e.target.value = '';
}

async function copiarInformeClaims() {
  const input = document.getElementById('diagSearchInput');
  if (!input) return alert("Seleccione una orden para copiar el informe.");
  const val = input.value;
  const orden = todasesOrdenes.find(o => val.includes(o.numeroReparacion));
  if (!orden) return alert("Seleccione una orden válida.");

  const isSeg = esOrdenSeguro(orden);
  const rawAseg = (orden.numCompaniaSeguro || orden.aseguradora || '').trim();
  const aseguradora = (!isSeg || !rawAseg || rawAseg === '-') ? 'PARTICULAR' : rawAseg.toUpperCase();
  const siniestro = (orden.numPoliza && orden.numPoliza !== '-' && orden.numPoliza.trim() !== '') 
    ? orden.numPoliza.toUpperCase() 
    : (orden.siniestro || orden.numeroReparacion || '-').toUpperCase();
  const titular = (orden.clienteNombre || orden.cliente || '-').toUpperCase();
  const dni = orden.clienteDni || '-';
  const equipo = `${orden.equipoClase || ''} ${orden.equipoMarca || ''} ${orden.equipoModelo || ''}`.trim().toUpperCase();
  const serie = (orden.equipoSerie || '-').toUpperCase();

  const cobVal = document.getElementById('diagEvaluacionCobertura')?.value || orden.evaluacionCobertura || 'Cubierto por póliza';
  const repVal = document.getElementById('diagEvaluacionReparabilidad')?.value || orden.evaluacionReparabilidad || 'Reparable';
  const valRepInput = document.getElementById('diagValorReposicion')?.value || (orden.valorReposicion ? "$ " + formatearNumero(orden.valorReposicion) : '$ 0');
  const detalle = (document.getElementById('diagDetalle')?.value || orden.diagDetalle || '-').toUpperCase();
  const repuestos = document.getElementById('diagRepuestos')?.value || (orden.diagRepuestos ? "$ " + formatearNumero(orden.diagRepuestos) : '$ 0');
  const manoObra = document.getElementById('diagManoObra')?.value || (orden.diagManoObra ? "$ " + formatearNumero(orden.diagManoObra) : '$ 0');
  const total = document.getElementById('diagTotal')?.value || (orden.presupuesto ? "$ " + formatearNumero(orden.presupuesto) : '$ 0');

  const esRechazo = (cobVal.includes('No cubierto') || cobVal.includes('Sin cobertura')) ||
                    (repVal.includes('Rechazo técnico') || repVal.includes('Equipo operativo'));

  let textoInforme = '';

  if (esRechazo) {
    textoInforme = 
`📋 INFORME TÉCNICO DE EVALUACIÓN - CLAIMS HOGAR
--------------------------------------------------
📌 DATOS DE LA ORDEN Y SINIESTRO:
• N° Orden de Servicio: ${orden.numeroReparacion}
• Compañía / Aseguradora: ${aseguradora}
• N° Siniestro / Póliza: ${siniestro}
• Titular: ${titular} (DNI: ${dni})
• Equipo: ${equipo}
• N° Serie: ${serie}

🛠️ EVALUACIÓN TÉCNICA Y SINIESTRO:
• Cobertura: ${cobVal}
• Dictamen: ${repVal}
• Estado del Equipo: VERIFICADO - OPERATIVO / SIN DAÑOS CUBIERTOS
• Dictamen Final: RECHAZO TÉCNICO DEL SINIESTRO

📝 DICTAMEN TÉCNICO FORMAL:
Se procedió a la revisión y comprobación técnica del equipo. Se constata que el mismo se encuentra funcionando correctamente y/o sin daños amparados por la póliza de seguro. En consecuencia, corresponde el rechazo técnico del siniestro.

🔍 Detalle del Diagnóstico: ${detalle}

💰 PRESUPUESTO Y COSTOS EVALUADOS:
• Valor Reposición a Nuevo: $ 0
• Costo Repuestos: $ 0
• Honorario / Mano de Obra (Visita/Revisión): ${manoObra}
• TOTAL FINAL / A COBRAR: ${total}
--------------------------------------------------
EZEQUIEL SERVICE - Servicio Técnico Especializado`;
  } else {
    textoInforme = 
`📋 INFORME TÉCNICO DE EVALUACIÓN - CLAIMS HOGAR
--------------------------------------------------
📌 DATOS DE LA ORDEN Y SINIESTRO:
• N° Orden de Servicio: ${orden.numeroReparacion}
• Compañía / Aseguradora: ${aseguradora}
• N° Siniestro / Póliza: ${siniestro}
• Titular: ${titular} (DNI: ${dni})
• Equipo: ${equipo}
• N° Serie: ${serie}

🛠️ EVALUACIÓN TÉCNICA Y SINIESTRO:
• Cobertura: ${cobVal}
• Dictamen: ${repVal}
• Valor Reposición a Nuevo: ${valRepInput}
• Detalle del Diagnóstico: ${detalle}

💰 PRESUPUESTO Y COSTOS ESTIMADOS:
• Costo Repuestos: ${repuestos}
• Mano de Obra: ${manoObra}
• TOTAL PRESUPUESTADO: ${total}
--------------------------------------------------
EZEQUIEL SERVICE - Servicio Técnico Especializado`;
  }

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(textoInforme);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = textoInforme;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    alert("📋 ¡Informe técnico para Claims copiado exitosamente al portapapeles!");
  } catch (err) {
    console.error("Error al copiar informe:", err);
    alert("❌ No se pudo copiar al portapapeles automáticamente.");
  }
}

let ordenInformeActualId = null;

function actualizarEtiquetaPresupuestoAseguradora() {
  const elDictamen = document.getElementById('asegDictamen');
  const elCausa = document.getElementById('asegCausa');
  const elLabel = document.getElementById('lblAsegPresupuesto');
  if (!elLabel) return;

  const dictamenVal = (elDictamen?.value || '').toUpperCase();
  const causaVal = (elCausa?.value || '').toUpperCase();

  const esRechazo = dictamenVal.includes('RECHAZO TÉCNICO') || dictamenVal.includes('RECHAZO TECNICO') || causaVal.includes('SIN DAÑO CONSTATADO');

  if (esRechazo) {
    elLabel.innerText = "HONORARIOS DE VISITA Y DIAGNÓSTICO ($)";
  } else {
    elLabel.innerText = "PRESUPUESTO VIGENTE DE REPARACIÓN ($)";
  }
}

function cargarDatosAseguradora() {
  const input = document.getElementById('asegSearchInput');
  if (!input) return;
  const val = input.value;
  const orden = todasesOrdenes.find(o => val.includes(o.numeroReparacion));
  if (orden) {
    const elComp = document.getElementById('asegCompania');
    const elDet = document.getElementById('asegDetalle');
    const elCausa = document.getElementById('asegCausa');
    const elDictamen = document.getElementById('asegDictamen');
    const elPresupuesto = document.getElementById('asegPresupuesto');

    if (elComp) seleccionarOpcionAseguradora('asegCompania', orden.numCompaniaSeguro || orden.aseguradora || '');

    // Carga automáticamente el diagnosticoTecnico guardado (solo usa fallaDeclarada si diagnosticoTecnico está vacío)
    const diagTec = (orden.diagnosticoTecnico || orden.diagDetalle || orden.detalleTecnico || orden.informeDetalle || '').trim();
    const textoDetalle = diagTec !== '' ? diagTec : (orden.fallaDeclarada || '').trim();
    if (elDet) elDet.value = textoDetalle.toUpperCase();

    if (elCausa) {
      const causaGuardada = orden.causaDelDano || orden.causaDano || '';
      if (causaGuardada) {
        elCausa.value = causaGuardada;
        if (!elCausa.value) {
          const lower = causaGuardada.toLowerCase();
          if (lower.includes('sobretensi')) elCausa.value = "Sobretensión eléctrica / Golpe de tensión";
          else if (lower.includes('descarga') || lower.includes('rayo')) elCausa.value = "Descarga atmosférica / Rayo";
          else if (lower.includes('caída') || lower.includes('caida') || lower.includes('impacto')) elCausa.value = "Caída, golpe o impacto accidental";
          else if (lower.includes('sin daño') || lower.includes('sin fallo') || lower.includes('funcionando correctamente')) elCausa.value = "Sin daño constatado / Equipo funcionando correctamente";
          else if (lower.includes('desgaste natural') || lower.includes('no atribuible')) elCausa.value = "Desgaste natural / Daño no atribuible a siniestro";
          else if (lower.includes('desgaste')) elCausa.value = "Desgaste natural / Deterioro por uso normal";
          else if (lower.includes('falla') || lower.includes('vicio')) elCausa.value = "Falla de material / Vicio propio de fábrica";
        }
      }
    }

    if (elDictamen && (orden.dictamenReparabilidad || orden.dictamen)) {
      const dictSaved = orden.dictamenReparabilidad || orden.dictamen;
      elDictamen.value = dictSaved;
      if (!elDictamen.value && dictSaved.toUpperCase().includes('RECHAZO')) {
        elDictamen.value = "RECHAZO TÉCNICO";
      }
    }

    // Muestra también el presupuesto vigente de la orden
    const presVigente = Number(orden.presupuestoInforme !== undefined && orden.presupuestoInforme !== null && orden.presupuestoInforme !== '' ? orden.presupuestoInforme : (orden.presupuesto || orden.cobroMonto || 0));
    if (elPresupuesto) {
      elPresupuesto.value = "$ " + formatearNumero(presVigente);
    }

    actualizarEtiquetaPresupuestoAseguradora();
  }
}

async function generarInformeAseguradora(e) {
  if (e) e.preventDefault();
  const input = document.getElementById('asegSearchInput');
  if (!input) return;
  const val = input.value;
  const orden = todasesOrdenes.find(o => val.includes(o.numeroReparacion));
  if (!orden) return mostrarAlertaCustom("Seleccione una orden válida");

  const btn = document.getElementById('btnGenerarInforme') || e;
  return ejecutarConCarga(btn, async () => {
    const rawCompVal = document.getElementById('asegCompania')?.value || orden.numCompaniaSeguro || orden.aseguradora || '-';
    const aseguradora = (obtenerNombreLegibleAseguradora(rawCompVal) || rawCompVal).toUpperCase();
    const causaDelDano = (document.getElementById('asegCausa')?.value || '-').toUpperCase();
    const dictamenReparabilidad = (document.getElementById('asegDictamen')?.value || '-').toUpperCase();
    const detalleTecnico = (document.getElementById('asegDetalle')?.value || '-').toUpperCase();

    const presInput = document.getElementById('asegPresupuesto')?.value;
    let presupuesto = 0;
    if (presInput && presInput.trim() !== '') {
      presupuesto = parseFloat(presInput.replace(/\D/g, '')) || 0;
    } else {
      presupuesto = Number(orden.presupuesto || 0);
    }

    ordenInformeActualId = orden.id;

    // Guardar datos del informe técnico en la orden de Firestore
    try {
      const updateData = {
        numCompaniaSeguro: aseguradora,
        aseguradora: aseguradora,
        causaDelDano: causaDelDano,
        causaDano: causaDelDano,
        dictamenReparabilidad: dictamenReparabilidad,
        dictamen: dictamenReparabilidad,
        detalleTecnico: detalleTecnico,
        informeDetalle: detalleTecnico,
        diagnosticoTecnico: detalleTecnico,
        presupuesto: presupuesto,
        presupuestoInforme: presupuesto
      };

      await db.collection("ordenes").doc(orden.id).update(updateData);

      orden.numCompaniaSeguro = aseguradora;
      orden.aseguradora = aseguradora;
      orden.causaDelDano = causaDelDano;
      orden.causaDano = causaDelDano;
      orden.dictamenReparabilidad = dictamenReparabilidad;
      orden.dictamen = dictamenReparabilidad;
      orden.detalleTecnico = detalleTecnico;
      orden.informeDetalle = detalleTecnico;
      orden.diagnosticoTecnico = detalleTecnico;
      orden.presupuesto = presupuesto;
      orden.presupuestoInforme = presupuesto;

      const snap = await db.collection("ordenes").doc(orden.id).get();
      if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
    } catch (err) {
      console.error("Error al guardar datos del informe técnico en Firestore:", err);
    }

    const esRechazoTecnico = dictamenReparabilidad.includes('RECHAZO TÉCNICO') || dictamenReparabilidad.includes('RECHAZO TECNICO') || causaDelDano.includes('SIN DAÑO CONSTATADO');

    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    setT('infFecha', new Date().toLocaleDateString('es-AR'));
    setT('infAseguradora', aseguradora);
    setT('infSiniestro', orden.numPoliza || 'PARTICULAR');
    setT('infTitular', `${(orden.clienteNombre || '').toUpperCase()} (DNI: ${orden.clienteDni || '-'})`);
    setT('infEquipo', (orden.equipoClase || '').toUpperCase());
    setT('infMarcaModelo', `${orden.equipoMarca || ''} ${orden.equipoModelo || ''}`.toUpperCase());
    setT('infSerie', (orden.equipoSerie || '-').toUpperCase());
    setT('infCausa', causaDelDano);
    setT('infDictamen', esRechazoTecnico ? "RECHAZO TÉCNICO — EQUIPO OPERATIVO / SIN DAÑO INDEMNIZABLE" : dictamenReparabilidad);
    setT('infDetalle', detalleTecnico);
    setT('infMontoLabel', esRechazoTecnico ? "Honorarios por Visita y Diagnóstico Técnico:" : "PRESUPUESTO TOTAL REPARACIÓN:");
    setT('infMonto', "$ " + formatearNumero(presupuesto));

    const elLegal = document.getElementById('infLegalClausula');
    if (elLegal) {
      if (esRechazoTecnico) {
        elLegal.innerHTML = '<strong>📌 CONSTANCIA DE VERIFICACIÓN TÉCNICA EN DOMICILIO / TALLER:</strong><br>Se deja constancia de que el equipo fue inspeccionado técnicamente por Ezequiel Service, constatándose su correcto funcionamiento operativo sin anomalías ni daños derivados del siniestro declarado. El presente documento certifica la verificación técnica realizada.';
      } else {
        elLegal.innerHTML = '<strong>📌 NOTA AL PIE Y VALIDEZ DE COTIZACIÓN (LEY 24.240):</strong><br>El presente informe refleja el dictamen técnico constatado en taller, quedando la cobertura sujeta a los términos de la póliza del asegurado. La validez de la cotización es de 15 días corridos desde su emisión.';
      }
    }

    const modal = document.getElementById('informeModal');
    if (modal) modal.style.display = 'flex';
  }, "Generando Informe...");
}

async function imprimirInformePDF(id) {
  const targetId = id || ordenInformeActualId;
  if (!targetId) {
    alert("No hay una orden seleccionada para imprimir el informe.");
    return;
  }
  const orden = todasesOrdenes.find(o => o.id === targetId);
  if (orden) {
    await publicarSeguimiento(orden);
  }
  const url = `comprobante.html?id=${targetId}&tipo=INFORME&autoprint=1`;
  window.open(url, '_blank');
}

function buscarClientePorDniDirecto(dni) {
  const inputSearch = document.getElementById('searchInput');
  if (inputSearch) {
    inputSearch.value = dni;
    filtrarOrdenes();
  }
}

function abrirModalPresupuesto(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  ordenEnResolucionId = id;

  const infoEl = document.getElementById('cotizarOrdenInfo');
  if (infoEl) {
    infoEl.innerText = `Orden N° ${orden.numeroReparacion} - ${orden.clienteNombre} (${orden.equipoClase} ${orden.equipoMarca})`;
  }

  const elDet = document.getElementById('diagDetalle');
  const elRep = document.getElementById('diagRepuestos');
  const elMo = document.getElementById('diagManoObra');

  if (elDet) elDet.value = orden.diagDetalle || '';
  if (elRep) elRep.value = orden.diagRepuestos ? formatearNumero(orden.diagRepuestos) : '';
  if (elMo) elMo.value = orden.diagManoObra ? formatearNumero(orden.diagManoObra) : '';

  const modal = document.getElementById('presupuestoModal');
  if (modal) modal.style.display = 'flex';
}

async function guardarCotizacion() {
  if (!ordenEnResolucionId) return;
  const orden = todasesOrdenes.find(o => o.id === ordenEnResolucionId);
  if (!orden) return;

  const repVal = parseFloat(document.getElementById('diagRepuestos').value.replace(/\D/g, '')) || 0;
  const moVal = parseFloat(document.getElementById('diagManoObra').value.replace(/\D/g, '')) || 0;
  const totalVal = (repVal + moVal);
  const diagDetalle = document.getElementById('diagDetalle').value.toUpperCase();

  await db.collection("ordenes").doc(orden.id).update({
    diagDetalle: diagDetalle,
    diagnosticoTecnico: diagDetalle,
    detalleTecnico: diagDetalle,
    informeDetalle: diagDetalle,
    diagRepuestos: repVal,
    diagManoObra: moVal,
    presupuesto: totalVal,
    estado: 'Pend. Aprobación'
  });

  orden.diagDetalle = diagDetalle;
  orden.diagnosticoTecnico = diagDetalle;
  orden.detalleTecnico = diagDetalle;
  orden.informeDetalle = diagDetalle;
  orden.presupuesto = totalVal;

  const snap = await db.collection("ordenes").doc(orden.id).get();
  if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });

  await registrarLog("DIAGNOSTICO_GUARDADO", `Orden N° ${orden.numeroReparacion} cotizada en $${totalVal}`);
  await registrarAuditoria("MODIFICAR_PRESUPUESTO", `Cotización guardada en $${totalVal} para orden N° ${orden.numeroReparacion}`, orden.id);
  cerrarModal('presupuestoModal');
  alert("¡Cotización guardada y orden enviada a 'Pend. Aprobación'!");
}

function toggleDestinoRechazo() {
  const selectResp = document.getElementById('resulSelectRespuesta');
  const boxDest = document.getElementById('boxDestinoRechazo');
  if (selectResp && boxDest) {
    if (selectResp.value.includes('RECHAZAD') || selectResp.value === 'INDEMNIZACION') {
      boxDest.style.display = 'block';
    } else {
      boxDest.style.display = 'none';
    }
  }
}

function abrirModalResolucion(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  ordenEnResolucionId = id;

  const infoEl = document.getElementById('resulOrdenTexto') || document.getElementById('resolucionOrdenInfo');
  if (infoEl) {
    infoEl.innerHTML = `Orden N° <strong>${escaparHTML(orden.numeroReparacion)}</strong> | Cliente: <strong>${escaparHTML((orden.clienteNombre || '').toUpperCase())}</strong> | Presupuesto: <strong>$${formatearNumero(orden.presupuesto)}</strong>`;
  }

  const selectResp = document.getElementById('resulSelectRespuesta');
  if (selectResp) selectResp.value = orden.resolucionCliente || 'APROBADA';

  const selectDest = document.getElementById('resulDestinoEquipo');
  if (selectDest) selectDest.value = orden.destinoRechazo || 'Se devuelve al asegurado';

  toggleDestinoRechazo();

  const modal = document.getElementById('resolucionModal');
  if (modal) modal.style.display = 'flex';
}

async function confirmarResolucionPresupuesto() {
  if (!ordenEnResolucionId) return;
  const orden = todasesOrdenes.find(o => o.id === ordenEnResolucionId);
  if (!orden) return;

  const respEl = document.getElementById('resulSelectRespuesta');
  const resp = respEl ? respEl.value : 'APROBADA';
  const obsEl = document.getElementById('resulObservacion');
  const obs = obsEl ? obsEl.value : '';

  let nuevoEstado = 'Aprobada';
  if (resp === 'RECHAZADA') {
    nuevoEstado = 'Rechazada / Sin Reparación';
  } else if (resp === 'INDEMNIZACION') {
    nuevoEstado = 'Indemnización / Destrucción';
  }

  const updateData = {
    estado: nuevoEstado,
    resolucionCliente: resp,
    resolucionObs: obs
  };

  if (resp === 'RECHAZADA' || resp === 'INDEMNIZACION') {
    const destEl = document.getElementById('resulDestinoEquipo');
    updateData.destinoRechazo = destEl ? destEl.value : (resp === 'INDEMNIZACION' ? 'Queda en taller (Baja/Rescate)' : 'Se devuelve al asegurado');
  }

  const isSeg = esOrdenSeguro(orden);
  if (isSeg && (resp === 'RECHAZADA' || resp === 'INDEMNIZACION')) {
    const compNombre = orden.numCompaniaSeguro || orden.aseguradora || '';
    const montoHonorario = obtenerTarifaAseguradora(compNombre, resp);

    updateData.cobroMonto = montoHonorario;
    updateData.presupuesto = montoHonorario;
    updateData.honorarioAseguradora = montoHonorario;
    updateData.tipoHonorarioSeguro = (resp === 'RECHAZADA') ? 'Rechazado / Sin Cobertura' : 'Indemnización / Destrucción';
    updateData.estadoSeguro = orden.estadoSeguro || 'Pendiente de Facturar';
    updateData.facturaNumero = orden.facturaNumero || 'Pendiente';
    updateData.fechaEntregaISO = orden.fechaEntregaISO || obtenerFechaHoyLocal();
  }

  await db.collection("ordenes").doc(ordenEnResolucionId).update(updateData);

  const ordDoc = await db.collection("ordenes").doc(ordenEnResolucionId).get();
  if (ordDoc.exists) await publicarSeguimiento({ id: ordDoc.id, ...ordDoc.data() });

  const extraMsg = updateData.destinoRechazo ? ` (${updateData.destinoRechazo})` : '';
  const honorarioMsg = (isSeg && updateData.honorarioAseguradora) ? ` | Honorario aseguradora: $${formatearNumero(updateData.honorarioAseguradora)}` : '';
  await registrarLog("RESOLUCION_CLIENTE", `Orden ${ordenEnResolucionId} marcada como ${nuevoEstado}${extraMsg}${honorarioMsg}. Nota: ${obs}`);
  await registrarAuditoria("MODIFICAR_PRESUPUESTO", `Resolución de presupuesto para orden N° ${orden.numeroReparacion}: ${nuevoEstado}${extraMsg}`, orden.id);
  cerrarModal('resolucionModal');
  alert(`Orden actualizada a: ${nuevoEstado}${extraMsg}${honorarioMsg}`);
}

async function resolverPresupuesto(aprobado) {
  if (!ordenEnResolucionId) return;
  const orden = todasesOrdenes.find(o => o.id === ordenEnResolucionId);
  if (!orden) return;

  const nuevoEstado = aprobado ? 'Aprobada' : 'Rechazada / Sin Reparación';

  await db.collection("ordenes").doc(orden.id).update({ estado: nuevoEstado });
  const snap = await db.collection("ordenes").doc(orden.id).get();
  if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });

  await registrarLog("RESOLUCION_PRESUPUESTO", `Orden N° ${orden.numeroReparacion} ${aprobado ? 'APROBADA' : 'RECHAZADA'}`);
  cerrarModal('resolucionModal');
}

async function confirmarIniciarReparacion(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  if (confirm(`¿Confirma iniciar la reparación del equipo ${orden.equipoClase} (Orden N° ${orden.numeroReparacion})?`)) {
    await db.collection("ordenes").doc(id).update({
      estado: 'Reparación en Curso',
      fechaInicioReparacion: new Date().toLocaleDateString('es-AR')
    });
    const snap = await db.collection("ordenes").doc(id).get();
    if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
    await registrarLog("INICIO_REPARACION", `Orden N° ${orden.numeroReparacion} en curso`);
  }
}

async function marcarEnProceso(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  await db.collection("ordenes").doc(orden.id).update({ estado: 'Reparación en Curso' });
  const snap = await db.collection("ordenes").doc(orden.id).get();
  if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
  await registrarLog("ESTADO_CAMBIADO", `Orden N° ${orden.numeroReparacion} pasó a Reparación en Curso`);
}

async function confirmarMarcarReparado(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  if (confirm(`¿El equipo ${orden.equipoClase} (Orden N° ${orden.numeroReparacion}) se encuentra probado y finalizado?`)) {
    const nuevaUbicacion = verificarYActualizarUbicacionSiCorresponde(orden, 'Pend. Entrega');
    await db.collection("ordenes").doc(id).update({
      estado: 'Pend. Entrega',
      modalidadUbicacion: nuevaUbicacion,
      fechaFinalizado: new Date().toLocaleDateString('es-AR')
    });
    orden.estado = 'Pend. Entrega';
    orden.modalidadUbicacion = nuevaUbicacion;
    const snap = await db.collection("ordenes").doc(id).get();
    if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
    await registrarLog("REPARADO", `Orden N° ${orden.numeroReparacion} reparada`);
  }
}

async function marcarPendienteEntrega(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  const nuevaUbicacion = verificarYActualizarUbicacionSiCorresponde(orden, 'Pend. Entrega');
  await db.collection("ordenes").doc(orden.id).update({ estado: 'Pend. Entrega', modalidadUbicacion: nuevaUbicacion });
  orden.estado = 'Pend. Entrega';
  orden.modalidadUbicacion = nuevaUbicacion;
  const snap = await db.collection("ordenes").doc(orden.id).get();
  if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
  await registrarLog("ESTADO_CAMBIADO", `Orden N° ${orden.numeroReparacion} pasó a Pendiente de Entrega`);
}

function esOrdenSeguro(orden) {
  if (!orden) return false;
  if (orden.esSeguro === true) return true;
  if (orden.cubiertoPorAseguradora === true) return true;

  const nomSeguro = String(orden.numCompaniaSeguro || orden.aseguradora || orden.companiaSeguro || '').trim().toUpperCase();
  if (nomSeguro && nomSeguro !== '-' && nomSeguro !== 'PARTICULAR' && nomSeguro !== 'VACÍA' && nomSeguro !== 'VACIA') return true;

  const poliza = String(orden.numPoliza || orden.siniestro || orden.numSiniestro || orden.poliza || '').trim().toUpperCase();
  if (poliza && poliza !== '-' && poliza !== 'S/D') return true;

  const numRep = String(orden.numeroReparacion || '').trim().toUpperCase();
  if (numRep.startsWith('AUTO-') || numRep.includes('AUTO-')) return true;

  return false;
}

function sumarDiasISO(fechaIsoStr, dias = 10) {
  if (!fechaIsoStr) return "";
  const d = new Date(fechaIsoStr + 'T00:00:00');
  if (isNaN(d.getTime())) return "";
  d.setDate(d.getDate() + dias);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function calcularVencimientoFactura() {
  const fEnvioEl = document.getElementById('entregaFechaEnvio');
  const fVencEl = document.getElementById('entregaFechaVencimiento');
  if (!fEnvioEl || !fVencEl) return;
  const val = fEnvioEl.value;
  if (!val) {
    fVencEl.value = '';
    return;
  }
  fVencEl.value = sumarDiasISO(val, 10);
}

async function buscarFacturaArcaParaOrden(orden, numeroFacturaStr) {
  const ordId = orden ? orden.id : null;
  const numBuscado = (numeroFacturaStr || (orden ? orden.facturaNumero : '') || '').trim();

  if (typeof todasFacturasArca !== "undefined" && Array.isArray(todasFacturasArca)) {
    if (orden && orden.facturaArcaId) {
      const f = todasFacturasArca.find(item => item.id === orden.facturaArcaId);
      if (f) return f;
    }
    if (ordId) {
      const f = todasFacturasArca.find(item => item.ordenId === ordId);
      if (f) return f;
    }
    if (numBuscado && numBuscado !== 'Pendiente' && numBuscado !== '-') {
      const numClean = numBuscado.replace(/\D/g, '');
      const f = todasFacturasArca.find(item => {
        const fullFormatted = item.comprobanteNumeroFormateado || `${String(item.ptoVta || 2).padStart(5, '0')}-${String(item.nroCmp || 0).padStart(8, '0')}`;
        if (fullFormatted.toUpperCase() === numBuscado.toUpperCase()) return true;
        if (item.nroCmpStr && item.nroCmpStr === numBuscado) return true;
        if (numClean && item.nroCmp && parseInt(item.nroCmp, 10) === parseInt(numClean, 10)) return true;
        return false;
      });
      if (f) return f;
    }
  }

  try {
    if (typeof db !== 'undefined' && db.collection) {
      if (orden && orden.facturaArcaId) {
        const snap = await db.collection("facturas_arca").doc(orden.facturaArcaId).get();
        if (snap.exists) return { id: snap.id, ...snap.data() };
      }
      if (ordId) {
        const qSnap = await db.collection("facturas_arca").where("ordenId", "==", ordId).limit(1).get();
        if (!qSnap.empty) {
          const doc = qSnap.docs[0];
          return { id: doc.id, ...doc.data() };
        }
      }
      if (numBuscado && numBuscado !== 'Pendiente' && numBuscado !== '-') {
        const qSnap2 = await db.collection("facturas_arca").where("comprobanteNumeroFormateado", "==", numBuscado.toUpperCase()).limit(1).get();
        if (!qSnap2.empty) {
          const doc = qSnap2.docs[0];
          return { id: doc.id, ...doc.data() };
        }
        const numCleanInt = parseInt(numBuscado.replace(/\D/g, ''), 10);
        if (!isNaN(numCleanInt) && numCleanInt > 0) {
          const qSnap3 = await db.collection("facturas_arca").where("nroCmp", "==", numCleanInt).limit(1).get();
          if (!qSnap3.empty) {
            const doc = qSnap3.docs[0];
            return { id: doc.id, ...doc.data() };
          }
        }
      }
    }
  } catch (err) {
    console.warn("Error al buscar factura ARCA en Firestore:", err);
  }

  return null;
}

async function autocompletarEntregaFacturaArca(orden, numManual) {
  const fFact = document.getElementById('entregaFacturaNumero');
  const fEnvio = document.getElementById('entregaFechaEnvio');
  const fVenc = document.getElementById('entregaFechaVencimiento');

  if (!fFact || !fEnvio || !fVenc) return;

  const numBuscado = numManual !== undefined ? numManual : (fFact.value || (orden ? orden.facturaNumero : ''));
  const facturaArca = await buscarFacturaArcaParaOrden(orden, numBuscado);

  let numFact = numManual !== undefined ? numManual : (fFact.value || '');
  let fechaEmisionReal = '';

  if (facturaArca) {
    const formatted = facturaArca.comprobanteNumeroFormateado || `${String(facturaArca.ptoVta || 2).padStart(5, '0')}-${String(facturaArca.nroCmp || 0).padStart(8, '0')}`;
    numFact = formatted;
    fechaEmisionReal = facturaArca.fechaEmision || (facturaArca.fechaEmisionISO ? facturaArca.fechaEmisionISO.substring(0, 10) : '');
  } else if (orden) {
    if (!numFact || numFact === 'Pendiente' || numFact === '-') {
      numFact = (orden.facturaNumero && orden.facturaNumero !== 'Pendiente' && orden.facturaNumero !== '-') ? orden.facturaNumero : numFact;
    }
    fechaEmisionReal = orden.facturaFechaEmision || orden.fechaEnvioFactura || '';
  }

  fFact.value = numFact;

  if (fechaEmisionReal) {
    fEnvio.value = fechaEmisionReal;
  } else if (!fEnvio.value) {
    fEnvio.value = obtenerFechaHoyLocal();
  }

  calcularVencimientoFactura();
}

function actualizarEstadoCheckboxFacturaEntrega() {
  const fFact = document.getElementById('entregaFacturaNumero');
  const chkArca = document.getElementById('chkEntregarSinFacturaArca');
  const bloque = document.getElementById('bloqueChkEntregarSinFacturaArca');
  const label = document.getElementById('labelChkEntregarSinFacturaArca');
  const desc = document.getElementById('descChkEntregarSinFacturaArca');
  const aviso = document.getElementById('avisoFacturaRegistradaEntrega');

  if (!chkArca || !fFact) return;

  const facturaNumero = fFact.value.trim();
  const tieneFactura = facturaNumero !== '' && facturaNumero.toUpperCase() !== 'PENDIENTE' && facturaNumero !== '-';

  if (tieneFactura) {
    chkArca.checked = false;
    chkArca.disabled = true;
    if (bloque) {
      bloque.style.background = '#f0fdf4';
      bloque.style.borderColor = '#bbf7d0';
    }
    if (label) label.style.opacity = '0.5';
    if (label) label.style.cursor = 'not-allowed';
    if (desc) desc.style.display = 'none';
    if (aviso) aviso.style.display = 'flex';
  } else {
    chkArca.disabled = false;
    if (bloque) {
      bloque.style.background = '#fffbe6';
      bloque.style.borderColor = '#ffe58f';
    }
    if (label) label.style.opacity = '1';
    if (label) label.style.cursor = 'pointer';
    if (desc) desc.style.display = 'block';
    if (aviso) aviso.style.display = 'none';
  }
}

function alCambiarFacturaNumeroEntrega() {
  const fFact = document.getElementById('entregaFacturaNumero');
  if (!fFact) return;
  const val = fFact.value.trim();
  autocompletarEntregaFacturaArca(ordenEnEntrega, val);
  actualizarEstadoCheckboxFacturaEntrega();
}

function formatearFechaVisual(str) {
  if (!str) return '-';
  if (str.includes('-')) {
    const p = str.split('-');
    if (p.length === 3) return `${p[2]}/${p[1]}/${p[0]}`;
  }
  return str;
}

function abrirModalEntregaCobro(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  ordenEnEntrega = orden;

  const infoEl = document.getElementById('entregaOrdenTexto') || document.getElementById('entregaOrdenInfo');
  if (infoEl) {
    infoEl.innerHTML = `Orden N° <strong>${escaparHTML(orden.numeroReparacion)}</strong> | Titular: <strong>${escaparHTML((orden.clienteNombre || '').toUpperCase())}</strong>`;
  }

  const mInput = document.getElementById('entregaMontoInput') || document.getElementById('entregaMontoCobrado');
  const qInput = document.getElementById('entregaRetiraNombre') || document.getElementById('entregaQuienRetira');
  if (mInput) mInput.value = formatearNumero(orden.presupuesto || 0);
  if (qInput) qInput.value = (orden.clienteNombre || '').toUpperCase();

  const esGarantia0 = orden.esGarantiaCubierta || orden.etiquetaGarantia === 'CUBIERTO POR GARANTÍA' || (orden.presupuesto === 0 && orden.etiquetaGarantia);
  if (esGarantia0) {
    const selMetodo = document.getElementById('entregaMetodoPago');
    if (selMetodo) selMetodo.value = 'Sin Cargo';
  }

  const isSeg = esOrdenSeguro(orden);
  const seguroBadge = document.getElementById('entregaSeguroBadge');
  const boxSeguro = document.getElementById('entregaBoxSeguro');
  const boxParticular = document.getElementById('entregaBoxParticular');

  if (isSeg) {
    if (seguroBadge) {
      seguroBadge.style.display = 'block';
      seguroBadge.innerHTML = `📋 <strong>Trabajo de Compañía de Seguros (${escaparHTML((orden.numCompaniaSeguro || 'Seguro').toUpperCase())})</strong><br><small style="color: #854d0e;">⚠️ Al marcarla como entregada NO sumará a la caja diaria del empleado. Pasará a <strong>Facturación y Cobros Aseguradoras</strong>.</small>`;
    }
    if (boxSeguro) boxSeguro.style.display = 'block';
    if (boxParticular) boxParticular.style.display = 'none';

    autocompletarEntregaFacturaArca(orden);
  } else {
    if (seguroBadge) seguroBadge.style.display = 'none';
    if (boxSeguro) boxSeguro.style.display = 'none';
    if (boxParticular) boxParticular.style.display = 'block';
  }

  const chkArca = document.getElementById('chkEntregarSinFacturaArca');
  if (chkArca) chkArca.checked = Boolean(orden.pendienteFacturaArca);

  actualizarEstadoCheckboxFacturaEntrega();

  const modal = document.getElementById('entregaCobroModal');
  if (modal) modal.style.display = 'flex';
}


function abrirAdminCorregirEstado(id) {
  if (usuarioActualDoc.rol !== 'Admin') return alert("Acción restringida.");
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  ordenAdminCorregir = orden;
  document.getElementById('adminEstadoOrdenInfo').innerText = `Orden N° ${orden.numeroReparacion} - Estado Actual: ${orden.estado}`;
  document.getElementById('adminEstadoSelect').value = orden.estado || 'Pend. Cotización';
  document.getElementById('adminEstadoMotivo').value = '';
  document.getElementById('adminEstadoModal').style.display = 'flex';
}

async function confirmarCambioAdminEstado() {
  if (usuarioActualDoc.rol !== 'Admin') return alert("Permiso denegado.");
  if (!ordenAdminCorregir) return;
  const nuevoEst = document.getElementById('adminEstadoSelect').value;
  const motivo = document.getElementById('adminEstadoMotivo').value.trim();

  if (!motivo) return alert("Debe ingresar un motivo justificado para auditar.");

  const nuevaUbicacion = verificarYActualizarUbicacionSiCorresponde(ordenAdminCorregir, nuevoEst);

  await db.collection("ordenes").doc(ordenAdminCorregir.id).update({
    estado: nuevoEst,
    modalidadUbicacion: nuevaUbicacion
  });
  ordenAdminCorregir.estado = nuevoEst;
  ordenAdminCorregir.modalidadUbicacion = nuevaUbicacion;

  const snap = await db.collection("ordenes").doc(ordenAdminCorregir.id).get();
  if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });

  await registrarLog("CORRECCION_ADMIN_ESTADO", `Orden N° ${ordenAdminCorregir.numeroReparacion} cambiada a ${nuevoEst}. Motivo: ${motivo}`);
  cerrarModal('adminEstadoModal');
  alert("Estado corregido correctamente.");
}

function establecerRangoCaja(tipo) {
  const hoy = new Date();
  const hoyStr = obtenerFechaHoyLocal(hoy);

  const fDesde = document.getElementById('cajaFechaDesde');
  const fHasta = document.getElementById('cajaFechaHasta');

  if (tipo === 'HOY') {
    if (fDesde) fDesde.value = hoyStr;
    if (fHasta) fHasta.value = hoyStr;
  } else if (tipo === 'MES') {
    const primeroMes = obtenerFechaHoyLocal(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
    if (fDesde) fDesde.value = primeroMes;
    if (fHasta) fHasta.value = hoyStr;
  } else if (tipo === 'TODOS') {
    if (fDesde) fDesde.value = '';
    if (fHasta) fHasta.value = '';
  }
  actualizarCajaYMetricas();
}

function actualizarCajaYMetricas() {
  const fDesde = document.getElementById('cajaFechaDesde');
  const fHasta = document.getElementById('cajaFechaHasta');
  const desde = fDesde ? fDesde.value : '';
  const hasta = fHasta ? fHasta.value : '';

  // 1) CAJA DIARIA PARTICULARES (Excluye seguros)
  let cobrosParticulares = todasesOrdenes.filter(o => o.eliminado !== true && o.estado === 'Entregado' && !esOrdenSeguro(o) && (o.fechaEntregaISO || o.fechaEntrega));

  if (desde && hasta) {
    cobrosParticulares = cobrosParticulares.filter(o => {
      let fISO = o.fechaEntregaISO;
      if (!fISO && o.fechaEntrega) {
        const p = o.fechaEntrega.split('/');
        if (p.length === 3) fISO = `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
      }
      return fISO >= desde && fISO <= hasta;
    });
  }

  let totCobrado = 0;
  let ef = 0, mp = 0, deb = 0, cred = 0, trans = 0;
  const tbodyCaja = document.getElementById('cajaTablaBody');
  if (tbodyCaja) tbodyCaja.innerHTML = '';

  cobrosParticulares.sort((a, b) => compararCronologicamente(a, b, false));

  cobrosParticulares.forEach(c => {
    const monto = parseFloat(c.cobroMonto || c.presupuesto || 0);
    const metodo = c.cobroMetodo || 'Efectivo';
    totCobrado += monto;

    if (metodo === 'Efectivo') ef += monto;
    else if (metodo === 'Mercado Pago') mp += monto;
    else if (metodo === 'Débito') deb += monto;
    else if (metodo === 'Crédito') cred += monto;
    else if (metodo === 'Transferencia') trans += monto;

    const fechaCajaShort = c.fechaEntrega ? c.fechaEntrega : (c.fechaEntregaISO ? formatearFechaVisual(c.fechaEntregaISO) : '-');

    if (tbodyCaja) {
      tbodyCaja.innerHTML += `
        <tr>
          <td><small>${escaparHTML(fechaCajaShort)}</small></td>
          <td><strong>N° ${escaparHTML(c.numeroReparacion)}</strong></td>
          <td>${escaparHTML((c.clienteNombre || '').toUpperCase())}</td>
          <td><span class="status-badge" style="background: #0284c7;">${escaparHTML(metodo)}</span></td>
          <td><strong>$ ${formatearNumero(monto)}</strong></td>
          <td><small>${escaparHTML(c.cobroUsuario || '-')}</small></td>
        </tr>
      `;
    }
  });

  if (tbodyCaja && cobrosParticulares.length === 0) {
    tbodyCaja.innerHTML = '<tr><td colspan="6" style="text-align: center;">No hay cobros de particulares registrados en el rango de fechas seleccionado.</td></tr>';
  }

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setT('kpiCajaTotal', "$ " + formatearNumero(totCobrado));
  setT('kpiCajaEntregados', cobrosParticulares.length);
  setT('kpiCajaIngresos', todasesOrdenes.filter(o => o.eliminado !== true && !esOrdenSeguro(o)).length);

  setT('montoEfectivo', "$ " + formatearNumero(ef));
  setT('montoMP', "$ " + formatearNumero(mp));
  setT('montoDebito', "$ " + formatearNumero(deb));
  setT('montoCredito', "$ " + formatearNumero(cred));
  setT('montoTransf', "$ " + formatearNumero(trans));

  // 2) CUENTAS A COBRAR ASEGURADORAS
  renderSeccionAseguradoras(desde, hasta);
}

function renderSeccionAseguradoras(desde, hasta) {
  const tbodyAseg = document.getElementById('aseguradorasTablaBody');
  if (!tbodyAseg) return;
  tbodyAseg.innerHTML = '';

  const filterSeguroEstado = document.getElementById('filterSeguroEstadoSelect')?.value || 'TODOS';

  let ordenesSeguro = todasesOrdenes.filter(o => o.eliminado !== true && (esOrdenSeguro(o) || o.estadoSeguro || o.facturaNumero || (o.honorarioAseguradora && o.honorarioAseguradora > 0)));

  if (desde && hasta) {
    ordenesSeguro = ordenesSeguro.filter(o => {
      let fISO = o.fechaEnvioFactura || o.fechaEntregaISO;
      if (!fISO && o.fechaEntrega) {
        const p = o.fechaEntrega.split('/');
        if (p.length === 3) fISO = `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
      }
      if (!fISO) return true;
      return fISO >= desde && fISO <= hasta;
    });
  }

  let totPendienteFacturar = 0;
  let countPendienteFacturar = 0;

  let totFacturado = 0;
  let countFacturado = 0;

  let totAcreditado = 0;
  let countAcreditado = 0;

  const hoyISO = obtenerFechaHoyLocal();

  const getEstadoSeguroNormalizado = (o) => {
    if (o.estadoSeguro === 'Pago Acreditado' || o.pagoAcreditado === true) {
      return 'Acreditado';
    }
    if (o.facturaNumero && o.facturaNumero !== 'Pendiente' && o.facturaNumero !== '-' && o.facturaNumero.trim() !== '') {
      return 'Facturado';
    }
    return 'Pendiente de Facturar';
  };

  ordenesSeguro.forEach(o => {
    const estadoNorm = getEstadoSeguroNormalizado(o);
    const monto = parseFloat(o.montoAcreditado || o.honorarioAseguradora || o.cobroMonto || o.presupuesto || 0);

    if (estadoNorm === 'Pendiente de Facturar') {
      totPendienteFacturar += monto;
      countPendienteFacturar++;
    } else if (estadoNorm === 'Facturado') {
      totFacturado += monto;
      countFacturado++;
    } else if (estadoNorm === 'Acreditado') {
      totAcreditado += monto;
      countAcreditado++;
    }
  });

  let ordenesMostrar = [...ordenesSeguro];
  if (filterSeguroEstado !== 'TODOS') {
    ordenesMostrar = ordenesSeguro.filter(o => getEstadoSeguroNormalizado(o) === filterSeguroEstado);
  }

  ordenesMostrar.sort((a, b) => compararCronologicamente(a, b, false));

  ordenesMostrar.forEach(o => {
    const safeId = meEsc(o.id);
    const estadoNorm = getEstadoSeguroNormalizado(o);
    const monto = parseFloat(o.montoAcreditado || o.honorarioAseguradora || o.cobroMonto || o.presupuesto || 0);

    const fEnvioDisplay = o.fechaEnvioFactura ? formatearFechaVisual(o.fechaEnvioFactura) : (o.facturaFechaEmision ? formatearFechaVisual(o.facturaFechaEmision) : (o.fechaEntrega || '-'));
    
    let fVencISO = o.facturaVencimiento || o.fechaVencimientoFactura;
    if (!fVencISO && (o.fechaEnvioFactura || o.facturaFechaEmision)) {
      const fBase = o.fechaEnvioFactura || o.facturaFechaEmision;
      fVencISO = sumarDiasISO(fBase, 10);
    }
    const fVencDisplay = fVencISO ? formatearFechaVisual(fVencISO) : '-';

    let badgeVencimiento = `<small>${fVencDisplay}</small>`;
    if (estadoNorm === 'Facturado') {
      if (fVencISO && fVencISO < hoyISO) {
        badgeVencimiento = `<span class="status-badge" style="background: #ef4444; color: white;" title="Factura superó los 10 días de vencimiento">🚨 ALERTA >10 DÍAS (${fVencDisplay})</span>`;
      } else if (fVencISO) {
        badgeVencimiento = `<span class="status-badge" style="background: #0284c7; color: white;">🗓️ ${fVencDisplay}</span>`;
      } else {
        badgeVencimiento = `<small style="color: #64748b;">Sin fecha venc.</small>`;
      }
    } else if (estadoNorm === 'Acreditado') {
      badgeVencimiento = `<small style="color: #16a34a; font-weight:700;">Acreditado el ${o.fechaPagoAcreditado || fVencDisplay}</small>`;
    } else {
      badgeVencimiento = `<small style="color: #94a3b8; font-style: italic;">Sin facturar</small>`;
    }

    let badgeEstado = '';
    if (estadoNorm === 'Pendiente de Facturar') {
      badgeEstado = `<span class="status-badge" style="background: #f59e0b; color: white;">⏳ Pendiente de Facturar</span>`;
    } else if (estadoNorm === 'Facturado') {
      badgeEstado = `<span class="status-badge" style="background: #0284c7; color: white;">🧾 Facturado (${escaparHTML(o.facturaNumero)})</span>`;
    } else {
      badgeEstado = `<span class="status-badge" style="background: #16a34a; color: white;">✅ Acreditado</span>`;
    }

    let accionBtn = '';
    if (estadoNorm === 'Pendiente de Facturar') {
      accionBtn = `<button class="btn-primary" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="abrirModalFacturarSeguro('${safeId}')">📝 Emitir Factura</button>`;
    } else if (estadoNorm === 'Facturado') {
      accionBtn = `<button class="btn-success" style="padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="abrirModalRegistrarPagoSeguro('${safeId}')">💳 Registrar Pago Acreditado</button>`;
    } else {
      accionBtn = `<span style="color: #16a34a; font-weight: 700; font-size: 0.8rem;">✔️ Acreditado</span>`;
    }

    tbodyAseg.innerHTML += `
      <tr>
        <td><small>${fEnvioDisplay}</small></td>
        <td><strong>N° ${escaparHTML(o.numeroReparacion)}</strong><br><small>${escaparHTML((o.clienteNombre || '').toUpperCase())}</small></td>
        <td><strong>${escaparHTML((o.numCompaniaSeguro || 'Seguro').toUpperCase())}</strong><br><small>Pól: ${escaparHTML(o.numPoliza || '-')}</small></td>
        <td><strong>${escaparHTML(o.facturaNumero || 'S/N')}</strong></td>
        <td>${badgeVencimiento}</td>
        <td><strong>$ ${formatearNumero(monto)}</strong></td>
        <td>${badgeEstado}</td>
        <td>${accionBtn}</td>
      </tr>
    `;
  });

  if (ordenesMostrar.length === 0) {
    tbodyAseg.innerHTML = '<tr><td colspan="8" style="text-align: center;">Sin facturas de aseguradoras registradas en este período.</td></tr>';
  }

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setT('kpiAsegPendienteFacturar', "$ " + formatearNumero(totPendienteFacturar));
  setT('kpiAsegCountPendienteFacturar', countPendienteFacturar);

  setT('kpiAsegFacturado', "$ " + formatearNumero(totFacturado));
  setT('kpiAsegCountFacturado', countFacturado);

  setT('kpiAsegTotalAcreditado', "$ " + formatearNumero(totAcreditado));
  setT('kpiAsegCountAcreditado', countAcreditado);

  actualizarMetricasNegocio();
}

let ordenPagoSeguro = null;

function abrirModalRegistrarPagoSeguro(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  ordenPagoSeguro = orden;

  const infoEl = document.getElementById('pagoSeguroInfo');
  if (infoEl) {
    infoEl.innerHTML = `Orden N° <strong>${escaparHTML(orden.numeroReparacion)}</strong> | Aseguradora: <strong>${escaparHTML(obtenerNombreLegibleAseguradora(orden.numCompaniaSeguro || 'Seguro'))}</strong> | Factura: <strong>${escaparHTML(orden.facturaNumero || 'S/N')}</strong>`;
  }

  const fFecha = document.getElementById('pagoSeguroFecha');
  const fMonto = document.getElementById('pagoSeguroMonto');
  const fRef = document.getElementById('pagoSeguroRef');

  if (fFecha) fFecha.value = obtenerFechaHoyLocal();
  if (fMonto) fMonto.value = formatearNumero(orden.cobroMonto || orden.presupuesto || 0);
  if (fRef) fRef.value = '';

  const modal = document.getElementById('modalRegistrarPagoSeguro');
  if (modal) modal.style.display = 'flex';
}

async function confirmarPagoAcreditadoSeguro() {
  if (!ordenPagoSeguro) return;
  const btn = document.getElementById('btnConfirmarPagoSeguro');

  const fFecha = document.getElementById('pagoSeguroFecha');
  const fMonto = document.getElementById('pagoSeguroMonto');
  const fMetodo = document.getElementById('pagoSeguroMetodo');
  const fRef = document.getElementById('pagoSeguroRef');

  const fechaAcredISO = fFecha ? fFecha.value : obtenerFechaHoyLocal();
  const fechaAcredStr = formatearFechaVisual(fechaAcredISO);
  const elemLimpio = fMonto ? fMonto.value.replace(/\D/g, '') : '0';
  const montoAcreditado = parseFloat(elemLimpio) || 0;
  const metodo = fMetodo ? fMetodo.value : 'Transferencia Bancaria';
  const ref = fRef ? fRef.value.trim().toUpperCase() : '';

  if (montoAcreditado <= 0) return mostrarAlertaCustom("Por favor ingrese un monto acreditado válido.");

  return ejecutarConCarga(btn, async () => {
    await db.collection("ordenes").doc(ordenPagoSeguro.id).update({
      estadoSeguro: 'Pago Acreditado',
      pagoAcreditado: true,
      fechaPagoAcreditado: fechaAcredStr,
      fechaPagoAcreditadoISO: fechaAcredISO,
      timestampOrden: Date.now(),
      createdAtMs: Date.now(),
      montoAcreditado: montoAcreditado,
      metodoPagoAcreditado: metodo,
      referenciaPagoAcreditado: ref,
      cobroUsuarioAcreditado: usuarioActualDoc.nombre || usuarioActualDoc.email
    });

    const snap = await db.collection("ordenes").doc(ordenPagoSeguro.id).get();
    if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });

    await registrarLog("PAGO_SEGURO_ACREDITADO", `Pago Acreditado de Aseguradora (${ordenPagoSeguro.numCompaniaSeguro}) - Orden N° ${ordenPagoSeguro.numeroReparacion} (Factura N° ${ordenPagoSeguro.facturaNumero || 'S/N'}) por $${montoAcreditado} vía ${metodo}`);

    cerrarModal('modalRegistrarPagoSeguro');
    mostrarAlertaCustom("✅ Pago acreditado de la aseguradora registrado correctamente.");
    actualizarCajaYMetricas();
  }, "Acreditando Pago...");
}

let ordenFacturarSeguro = null;

function abrirModalFacturarSeguro(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  ordenFacturarSeguro = orden;

  const infoEl = document.getElementById('facturaSeguroInfo');
  if (infoEl) {
    infoEl.innerHTML = `Orden N° <strong>${escaparHTML(orden.numeroReparacion)}</strong> | Aseguradora: <strong>${escaparHTML(obtenerNombreLegibleAseguradora(orden.numCompaniaSeguro || 'Seguro'))}</strong> | Monto: <strong>$${formatearNumero(orden.honorarioAseguradora || orden.cobroMonto || orden.presupuesto || 0)}</strong>`;
  }

  const fNum = document.getElementById('facturaSeguroNumero');
  const fEnv = document.getElementById('facturaSeguroFechaEnvio');

  if (fNum) fNum.value = (orden.facturaNumero && orden.facturaNumero !== 'Pendiente') ? orden.facturaNumero : '';
  const hoyStr = obtenerFechaHoyLocal();
  if (fEnv) fEnv.value = orden.fechaEnvioFactura || hoyStr;

  calcularVencimientoFacturaModal();

  const modal = document.getElementById('modalFacturarSeguro');
  if (modal) modal.style.display = 'flex';
}

function calcularVencimientoFacturaModal() {
  const fEnv = document.getElementById('facturaSeguroFechaEnvio');
  const fVenc = document.getElementById('facturaSeguroFechaVencimiento');
  if (!fEnv || !fVenc) return;

  const envVal = fEnv.value;
  if (!envVal) return;

  const d = new Date(envVal + 'T00:00:00');
  d.setDate(d.getDate() + 10);
  fVenc.value = obtenerFechaHoyLocal(d);
}

async function confirmarFacturaSeguroModal() {
  if (!ordenFacturarSeguro) return;
  const btn = document.getElementById('btnConfirmarFacturaSeguro');
  const fNum = document.getElementById('facturaSeguroNumero');
  const fEnv = document.getElementById('facturaSeguroFechaEnvio');
  const fVenc = document.getElementById('facturaSeguroFechaVencimiento');

  const factNum = fNum ? fNum.value.trim().toUpperCase() : '';
  if (!factNum) return mostrarAlertaCustom("Por favor ingrese el número de factura.");

  const fEnvISO = fEnv ? fEnv.value : obtenerFechaHoyLocal();
  const fVencISO = fVenc ? fVenc.value : '';

  return ejecutarConCarga(btn, async () => {
    await db.collection("ordenes").doc(ordenFacturarSeguro.id).update({
      estadoSeguro: 'Facturado',
      facturaNumero: factNum,
      fechaEnvioFactura: fEnvISO,
      fechaVencimientoFactura: fVencISO,
      timestampOrden: Date.now(),
      createdAtMs: Date.now()
    });

    const snap = await db.collection("ordenes").doc(ordenFacturarSeguro.id).get();
    if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });

    await registrarLog("FACTURA_SEGURO_REGISTRADA", `Factura N° ${factNum} emitida para Aseguradora (${ordenFacturarSeguro.numCompaniaSeguro}) - Orden N° ${ordenFacturarSeguro.numeroReparacion}`);

    cerrarModal('modalFacturarSeguro');
    mostrarAlertaCustom("✅ Factura registrada correctamente en el sistema.");
    actualizarCajaYMetricas();
  }, "Registrando Factura...");
}

function actualizarInterfazPerfil() {
  const uNombre = (usuarioActualDoc.nombre || usuarioActualDoc.email || 'USUARIO').toUpperCase();
  const uRol = (usuarioActualDoc.rol || 'Tecnico').toUpperCase();
  const fotoPerfil = usuarioActualDoc.fotoPerfil || '';

  const elName = document.getElementById('sidebarUserName');
  const elRole = document.getElementById('sidebarUserRole');
  const elAv = document.getElementById('sidebarAvatar');

  if (elName) elName.innerText = uNombre;
  if (elRole) elRole.innerText = uRol;

  if (elAv) {
    if (fotoPerfil) {
      elAv.innerHTML = `<img src="${fotoPerfil}" alt="Avatar" style="width: 100%; height: 100%; object-fit: cover;">`;
    } else {
      elAv.innerText = uNombre.charAt(0);
      elAv.innerHTML = uNombre.charAt(0);
    }
  }

  const menuUserItem = document.getElementById('menuItemUsuarios');
  const menuConfigItem = document.getElementById('menuItemConfiguracion');
  if (usuarioActualDoc.rol === 'Tecnico') {
    if (menuUserItem) menuUserItem.style.display = 'none';
    if (menuConfigItem) menuConfigItem.style.display = 'none';
  } else {
    if (menuUserItem) menuUserItem.style.display = 'flex';
    if (menuConfigItem) menuConfigItem.style.display = 'flex';
  }
}

function abrirModalEditarPerfil() {
  const elEmail = document.getElementById('perfilEmail');
  const elRol = document.getElementById('perfilRol');
  const elNombre = document.getElementById('perfilNombre');
  const elClave = document.getElementById('perfilNuevaClave');
  const fotoPerfil = usuarioActualDoc.fotoPerfil || '';

  if (elEmail) elEmail.value = usuarioActualDoc.email || '';
  if (elRol) elRol.value = (usuarioActualDoc.rol || 'Tecnico').toUpperCase();
  if (elNombre) elNombre.value = usuarioActualDoc.nombre || '';
  if (elClave) elClave.value = '';

  const avatarImg = document.getElementById('modalAvatarImg');
  const avatarText = document.getElementById('modalAvatarText');
  const uNombre = (usuarioActualDoc.nombre || usuarioActualDoc.email || 'U').toUpperCase();

  if (avatarImg && avatarText) {
    if (fotoPerfil) {
      avatarImg.src = fotoPerfil;
      avatarImg.style.display = 'block';
      avatarText.style.display = 'none';
    } else {
      avatarImg.src = '';
      avatarImg.style.display = 'none';
      avatarText.innerText = uNombre.charAt(0);
      avatarText.style.display = 'block';
    }
  }

  const modal = document.getElementById('perfilUsuarioModal');
  if (modal) modal.style.display = 'flex';
}

function procesarFotoPerfilSeleccionada(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.getElementById('canvasFotoPerfilResize');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');

      let width = img.width;
      let height = img.height;
      const maxDim = 200;

      if (width > height) {
        if (width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        }
      } else {
        if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.75);

      const avatarImg = document.getElementById('modalAvatarImg');
      const avatarText = document.getElementById('modalAvatarText');
      if (avatarImg && avatarText) {
        avatarImg.src = dataUrl;
        avatarImg.style.display = 'block';
        avatarText.style.display = 'none';
      }

      usuarioActualDoc.fotoPerfil = dataUrl;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function guardarPerfilUsuario(e) {
  if (e) e.preventDefault();

  const elNombre = document.getElementById('perfilNombre');
  const elClave = document.getElementById('perfilNuevaClave');
  const btn = document.getElementById('btnGuardarPerfil') || e;

  const nuevoNombre = elNombre ? elNombre.value.trim().toUpperCase() : '';
  const nuevaClave = elClave ? elClave.value : '';
  const nuevaFoto = usuarioActualDoc.fotoPerfil || '';

  if (!nuevoNombre) {
    return mostrarAlertaCustom("⚠️ Por favor ingresa un nombre visible.");
  }

  return ejecutarConCarga(btn, async () => {
    try {
      const user = auth.currentUser;
      const emailDoc = (usuarioActualDoc.email || (user ? user.email : '')).toLowerCase().trim();

      let cambiosRealizados = [];

      if (nuevoNombre !== (usuarioActualDoc.nombre || '').toUpperCase() || nuevaFoto !== (usuarioActualDoc.fotoPerfil || '')) {
        usuarioActualDoc.nombre = nuevoNombre;
        usuarioActualDoc.fotoPerfil = nuevaFoto;
        if (emailDoc) {
          await db.collection("usuarios").doc(emailDoc).set({
            nombre: nuevoNombre,
            fotoPerfil: nuevaFoto,
            email: usuarioActualDoc.email || (user ? user.email : ''),
            rol: usuarioActualDoc.rol || 'Tecnico'
          }, { merge: true });
        }
        cambiosRealizados.push("perfil de usuario");
      }

      if (nuevaClave) {
        if (nuevaClave.length < 6) {
          throw new Error("La nueva contraseña debe tener al menos 6 caracteres.");
        }
        if (user) {
          await user.updatePassword(nuevaClave);
          cambiosRealizados.push("contraseña");
        } else {
          throw new Error("No hay una sesión activa de Firebase Auth.");
        }
      }

      actualizarInterfazPerfil();
      cerrarModal('perfilUsuarioModal');
      mostrarAlertaCustom(`✅ Perfil actualizado correctamente${cambiosRealizados.length ? (' (' + cambiosRealizados.join(', ') + ')') : ''}.`);
      if (usuarioActualDoc.email) {
        await registrarLog("PERFIL_ACTUALIZADO", `Usuario ${usuarioActualDoc.email} actualizó: ${cambiosRealizados.join(', ') || 'datos'}`);
      }
    } catch (err) {
      console.error(err);
      mostrarAlertaCustom("❌ Error al actualizar perfil: " + err.message);
    }
  }, "Guardando Cambios...");
}

function escucharLogs() {
  if (!firebase.auth().currentUser) return;
  if (desuscribirLogs) desuscribirLogs();
  desuscribirLogs = db.collection("logs").orderBy("timestamp", "desc").limit(40).onSnapshot((snap) => {
    const tbody = document.getElementById('auditLogTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    snap.forEach(docSnap => {
      const l = docSnap.data();
      tbody.innerHTML += `
        <tr>
          <td><small>${escapeHTML(l.fechaHora || '-')}</small></td>
          <td><strong>${escapeHTML(l.usuario || 'Sistema')}</strong></td>
          <td><span class="status-badge status-badge-pend-cotizacion">${escapeHTML(l.accion || '-')}</span></td>
          <td><small>${escapeHTML(l.detalle || '-')}</small></td>
        </tr>
      `;
    });
  }, (error) => {
    console.error("Error en la suscripción de Firestore 'logs':", error);
  });
}

async function registrarAuditoria(accion, detalle = "", entidadId = null) {
  try {
    const currentUser = firebase.auth().currentUser;
    const usuarioEmail = (usuarioActualDoc && usuarioActualDoc.email) ? usuarioActualDoc.email : (currentUser && currentUser.email ? currentUser.email : "Desconocido");
    const usuarioNombre = (usuarioActualDoc && usuarioActualDoc.nombre) ? usuarioActualDoc.nombre : (usuarioEmail !== "Desconocido" ? usuarioEmail : "Desconocido");

    await db.collection("auditoria").add({
      fecha: firebase.firestore.FieldValue.serverTimestamp(),
      timestampOrden: Date.now(),
      createdAtMs: Date.now(),
      usuarioEmail: usuarioEmail,
      usuarioNombre: usuarioNombre,
      accion: accion,
      detalle: detalle || "",
      entidadId: entidadId ? String(entidadId) : null
    });
  } catch (e) {
    console.error("Error al registrar auditoría:", e);
  }
}
window.registrarAuditoria = registrarAuditoria;

desuscribirAuditoria = null;

function escucharAuditoria() {
  if (!firebase.auth().currentUser) return;
  if (!tienePermiso('admin_auditoria')) return;
  if (desuscribirAuditoria) desuscribirAuditoria();

  desuscribirAuditoria = db.collection("auditoria").limit(100).onSnapshot((snap) => {
    const tbody = document.getElementById('auditoriaLogTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (snap.empty) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No hay registros de auditoría.</td></tr>';
      return;
    }
    const registros = [];
    snap.forEach(docSnap => {
      registros.push({ id: docSnap.id, ...docSnap.data() });
    });
    registros.sort((a, b) => compararCronologicamente(a, b, false));

    registros.forEach(a => {
      let fechaFmt = '-';
      if (a.fecha) {
        let dObj = null;
        if (typeof a.fecha.toDate === 'function') dObj = a.fecha.toDate();
        else if (a.fecha.seconds) dObj = new Date(a.fecha.seconds * 1000);
        else if (typeof a.fecha === 'number') dObj = new Date(a.fecha);
        else if (typeof a.fecha === 'string') dObj = new Date(a.fecha);

        if (dObj && !isNaN(dObj.getTime())) {
          fechaFmt = dObj.toLocaleDateString('es-AR');
        } else {
          fechaFmt = String(a.fecha).split(' ')[0] || String(a.fecha);
        }
      }
      tbody.innerHTML += `
        <tr>
          <td><small>${escapeHTML(fechaFmt)}</small></td>
          <td><strong>${escapeHTML(a.usuarioNombre || 'Desconocido')}</strong></td>
          <td><small>${escapeHTML(a.usuarioEmail || '-')}</small></td>
          <td><span class="status-badge status-badge-pend-cotizacion">${escapeHTML(a.accion || '-')}</span></td>
          <td><small>${escapeHTML(a.detalle || '-')}</small></td>
          <td><small style="font-family: monospace;">${escapeHTML(a.entidadId || '-')}</small></td>
        </tr>
      `;
    });
  }, (err) => {
    console.warn("Error al consultar auditoría:", err);
  });
}
window.escucharAuditoria = escucharAuditoria;

function cambiarSubtabUsuarios(tabName) {
  const tabLista = document.getElementById("subtabUsuariosLista");
  const tabAuditoria = document.getElementById("subtabUsuariosAuditoria");
  const btnLista = document.getElementById("btnSubtabUsuariosLista");
  const btnAuditoria = document.getElementById("btnSubtabUsuariosAuditoria");

  if (tabName === 'auditoria') {
    if (!tienePermiso('admin_auditoria')) {
      alert("⚠️ Acceso denegado: Se requiere el permiso 'admin_auditoria' para ver el Log de Auditoría.");
      return;
    }
    if (tabLista) { tabLista.style.display = 'none'; tabLista.classList.remove('active'); }
    if (tabAuditoria) { tabAuditoria.style.display = 'block'; tabAuditoria.classList.add('active'); }
    if (btnLista) btnLista.classList.remove('active');
    if (btnAuditoria) btnAuditoria.classList.add('active');
    escucharAuditoria();
  } else {
    if (tabLista) { tabLista.style.display = 'block'; tabLista.classList.add('active'); }
    if (tabAuditoria) { tabAuditoria.style.display = 'none'; tabAuditoria.classList.remove('active'); }
    if (btnLista) btnLista.classList.add('active');
    if (btnAuditoria) btnAuditoria.classList.remove('active');
  }
}
window.cambiarSubtabUsuarios = cambiarSubtabUsuarios;

function formatearFechaHoraUser(isoString) {
  if (!isoString || isoString === 'Nunca') return 'Nunca';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
  } catch (e) {
    return isoString;
  }
}

function escucharUsuarios() {
  if (!firebase.auth().currentUser) return;
  if (desuscribirUsuarios) desuscribirUsuarios();
  desuscribirUsuarios = db.collection("usuarios").onSnapshot((snap) => {
    todosUsuarios = [];
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    snap.forEach(docSnap => {
      const u = { id: docSnap.id, ...docSnap.data() };
      if (!todosUsuarios.some(item => item.email && item.email.toLowerCase() === (u.email || '').toLowerCase())) {
        todosUsuarios.push(u);
      }
    });

    if (todosUsuarios.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">No hay usuarios registrados.</td></tr>';
      return;
    }

    todosUsuarios.forEach(u => {
      const meEscFn = window.meEsc || escapeHTML;
      const safeId = meEscFn(u.id || u.uid || u.email);
      const safeEmail = meEscFn(u.email || '');
      const safeNombre = meEscFn((u.nombre || u.email || 'SIN NOMBRE').toUpperCase());
      const safeRol = meEscFn((u.rol || 'Técnico de Taller').toUpperCase());
      const esActivo = u.activo !== false;
      const ultimoAccesoFmt = u.ultimoAcceso ? meEscFn(formatearFechaHoraUser(u.ultimoAcceso)) : 'Nunca';

      tbody.innerHTML += `
        <tr>
          <td><strong>${safeNombre}</strong></td>
          <td><small>${safeEmail}</small></td>
          <td><span class="status-badge status-badge-pend-cotizacion">${safeRol}</span></td>
          <td><span class="status-badge ${esActivo ? 'status-badge-aprobada' : 'status-badge-rechazada'}">${esActivo ? '🟢 Activo' : '🔴 Suspendido'}</span></td>
          <td><small>${ultimoAccesoFmt}</small></td>
          <td style="text-align: center;">
            <div class="action-buttons" style="justify-content: center;">
              <button class="btn-primary" style="padding: 0.35rem 0.65rem; font-size: 0.78rem;" onclick="abrirModalEditarUsuario('${safeId}')">✏️ Permisos</button>
              <button class="btn-warning" style="padding: 0.35rem 0.5rem; font-size: 0.78rem;" onclick="enviarClaveUsuario('${safeEmail}')" title="Enviar enlace de restablecimiento de clave">🔑</button>
              <button class="btn-danger" style="padding: 0.35rem 0.5rem; font-size: 0.78rem;" onclick="eliminarUsuario('${safeId}')" title="Eliminar usuario">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    });
  }, (error) => {
    console.error("Error en la suscripción de Firestore 'usuarios':", error);
  });
}

function escucharStock() {
  if (!firebase.auth().currentUser) return;
  if (desuscribirStock) desuscribirStock();
  desuscribirStock = db.collection("stock").onSnapshot((snapshot) => {
    todosRepuestos = [];
    const tbody = document.getElementById('stockTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    snapshot.forEach((docSnap) => {
      const rep = { id: docSnap.id, ...docSnap.data() };
      todosRepuestos.push(rep);
      const safeStockId = escapeHTML(rep.id);
      const safeNombre = escapeHTML((rep.nombre || '').toUpperCase());
      const catStr = rep.categoria || 'Repuesto Nuevo';
      const safeCat = escapeHTML(catStr);
      const safeOrigen = escapeHTML(rep.ordenOrigen || '');
      const safeUbic = escapeHTML(rep.ubicacion || '');
      const safeNotas = escapeHTML(rep.notas || '');

      let catBadge = '';
      if (catStr.includes('Rezago')) {
        catBadge = `<span class="badge" style="background:#fef3c7; color:#92400e; font-size:0.7rem; padding:2px 6px; border-radius:4px; font-weight:700; display:inline-block;">♻️ REZAGO</span>`;
      } else if (catStr.includes('Usado')) {
        catBadge = `<span class="badge" style="background:#e0f2fe; color:#0369a1; font-size:0.7rem; padding:2px 6px; border-radius:4px; font-weight:700; display:inline-block;">🧩 USADO</span>`;
      } else {
        catBadge = `<span class="badge" style="background:#dcfce7; color:#15803d; font-size:0.7rem; padding:2px 6px; border-radius:4px; font-weight:700; display:inline-block;">✨ NUEVO</span>`;
      }

      tbody.innerHTML += `
        <tr>
          <td>
            <strong>${safeNombre}</strong>
            <div style="margin-top:2px;">${catBadge}</div>
          </td>
          <td>
            <div style="font-size:0.8rem; font-weight:600; color:#334155;">${safeCat}</div>
            ${safeOrigen ? `<div style="font-size:0.75rem; color:#64748b;">📦 Origen: ${safeOrigen}</div>` : ''}
          </td>
          <td>
            ${safeUbic ? `<div style="font-size:0.78rem; font-weight:600; color:#475569;">📍 ${safeUbic}</div>` : ''}
            ${safeNotas ? `<div style="font-size:0.75rem; color:#64748b; font-style:italic;">💬 ${safeNotas}</div>` : (safeUbic ? '' : '<span style="color:#94a3b8; font-size:0.75rem;">-</span>')}
          </td>
          <td><strong style="color: ${rep.cantidad < 2 ? '#ef4444' : '#16a34a'};">${escapeHTML(rep.cantidad)} UN.</strong></td>
          <td>$ ${formatearNumero(rep.costo) || '0'}</td>
          <td>
            <div style="display:flex; gap:4px;">
              <button class="btn-secondary" style="padding:3px 6px; font-size:0.75rem;" onclick="editarStockPrompt('${safeStockId}')" title="Editar notas y cantidad">✏️</button>
              <button class="btn-danger" style="padding:3px 6px; font-size:0.75rem;" onclick="eliminarStock('${safeStockId}')" title="Eliminar">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    });
  }, (error) => {
    console.error("Error en la suscripción de Firestore 'stock':", error);
  });
}

function onChangeModalidadUbicacion() {
  actualizarEstadoCamposModalidad();
}

function actualizarEstadoCamposModalidad() {
  const sel = document.getElementById('modalidadUbicacion');
  const contenedor = document.getElementById('contenedorCamposFormulario');
  const aviso = document.getElementById('avisoSeleccionarModalidad');
  if (!sel || !contenedor) return;

  const val = (sel.value || '').trim();
  if (!val) {
    contenedor.style.opacity = '0.45';
    contenedor.style.pointerEvents = 'none';
    if (aviso) aviso.style.display = 'flex';
  } else {
    contenedor.style.opacity = '1';
    contenedor.style.pointerEvents = 'auto';
    if (aviso) aviso.style.display = 'none';
  }
}

function abrirModalFormulario() {
  document.getElementById('editDocId').value = '';
  document.getElementById('ingresoForm').reset();
  if (document.getElementById('clienteDomLoc')) {
    document.getElementById('clienteDomLoc').value = 'La Plata / Los Hornos';
  }
  const formModalEl = document.getElementById('formModal');
  const initialEst = (formModalEl && formModalEl.dataset.estadoInicial) ? formModalEl.dataset.estadoInicial : '';
  const defaultUbic = (initialEst === 'Pend. Contacto (48hs)' || initialEst === 'Pend. Contacto')
    ? 'En Domicilio - Pendiente de Retiro/Visita'
    : '';
  if (document.getElementById('modalidadUbicacion')) {
    document.getElementById('modalidadUbicacion').value = defaultUbic;
  }
  actualizarEstadoCamposModalidad();
  arrayFotosEvidencia = [];
  renderPreviewFotos();

  gModalOrdenCoords = null;
  gModalOrdenUbicacionConfirmada = false;
  const miniContainer = document.getElementById('modalOrdenMiniMapaContainer');
  if (miniContainer) miniContainer.style.display = 'none';
  actualizarIndicadorUbicacionModalOrden();
  initAutocompleteModalOrden();

  const btnDel = document.getElementById('btnDeleteModal');
  if (btnDel) btnDel.style.display = 'none';
  document.getElementById('formTitle').innerText = '📥 Registrar Orden de Ingreso';
  document.getElementById('btnSubmit').innerText = '📝 Guardar Orden';
  document.getElementById('formModal').style.display = 'flex';
}

function cargarParaEditar(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;

  document.getElementById('editDocId').value = id;
  if (document.getElementById('modalidadUbicacion')) {
    document.getElementById('modalidadUbicacion').value = obtenerUbicacionEfectiva(orden);
  }
  actualizarEstadoCamposModalidad();
  document.getElementById('clienteNombre').value = (orden.clienteNombre || '').toUpperCase();
  document.getElementById('clienteDni').value = orden.clienteDni || '';
  if (document.getElementById('clientePisoDepto')) {
    document.getElementById('clientePisoDepto').value = (orden.pisoDepto || orden.clientePisoDepto || '').toUpperCase();
  }
  if (orden.clienteDomCalle) {
    document.getElementById('clienteDomCalle').value = (orden.clienteDomCalle || '').toUpperCase();
    document.getElementById('clienteDomEntre').value = (orden.clienteDomEntre || '').toUpperCase();
    document.getElementById('clienteDomLoc').value = (orden.clienteDomLoc || 'LA PLATA / LOS HORNOS').toUpperCase();
  } else {
    document.getElementById('clienteDomCalle').value = (orden.clienteDom !== '-' ? (orden.clienteDom || '') : '').toUpperCase();
    document.getElementById('clienteDomEntre').value = '';
    document.getElementById('clienteDomLoc').value = 'LA PLATA / LOS HORNOS';
  }
  document.getElementById('clienteTel').value = orden.clienteTel || '';
  if (document.getElementById('clienteEmail')) {
    document.getElementById('clienteEmail').value = orden.emailCliente || orden.email || orden.clienteEmail || '';
  }
  document.getElementById('equipoClase').value = (orden.equipoClase || '').toUpperCase();
  document.getElementById('equipoMarca').value = (orden.equipoMarca || '').toUpperCase();
  document.getElementById('equipoModelo').value = (orden.equipoModelo || '').toUpperCase();
  document.getElementById('equipoSerie').value = (orden.equipoSerie !== '-' ? (orden.equipoSerie || '') : '').toUpperCase();
  
  const esSeg = orden.esSeguro || (orden.numPoliza && orden.numPoliza !== '-');
  document.getElementById('chkEsSeguro').checked = !!esSeg;
  toggleBoxSeguro();

  if (esSeg) {
    seleccionarOpcionAseguradora('numCompaniaSeguro', orden.numCompaniaSeguro || orden.aseguradora || '');
    document.getElementById('numPoliza').value = orden.numPoliza !== '-' ? (orden.numPoliza || '') : '';
  }

  document.getElementById('fallaDeclarada').value = (orden.fallaDeclarada || '').toUpperCase();
  document.getElementById('accesorios').value = (orden.accesorios !== 'NINGUNO' ? (orden.accesorios || '') : '').toUpperCase();

  arrayFotosEvidencia = orden.fotosEvidencia || [];
  renderPreviewFotos();

  if ((orden.lat && orden.lng) || (orden.coordenadas && orden.coordenadas.lat && orden.coordenadas.lng)) {
    const lat = Number(orden.lat || (orden.coordenadas && orden.coordenadas.lat));
    const lng = Number(orden.lng || (orden.coordenadas && orden.coordenadas.lng));
    if (!isNaN(lat) && !isNaN(lng)) {
      gModalOrdenCoords = { lat, lng };
      gModalOrdenUbicacionConfirmada = orden.ubicacionConfirmada !== undefined ? !!orden.ubicacionConfirmada : (orden.ubicacionManual !== undefined ? !!orden.ubicacionManual : true);
    } else {
      gModalOrdenCoords = null;
      gModalOrdenUbicacionConfirmada = false;
    }
  } else {
    gModalOrdenCoords = null;
    gModalOrdenUbicacionConfirmada = false;
  }

  const miniContainer = document.getElementById('modalOrdenMiniMapaContainer');
  if (miniContainer) miniContainer.style.display = 'none';
  actualizarIndicadorUbicacionModalOrden();
  initAutocompleteModalOrden();

  const esAdmin = (usuarioActualDoc.rol || '').toUpperCase() === 'ADMIN' || usuarioActualDoc.rol === 'Admin';
  const btnDel = document.getElementById('btnDeleteModal');
  if (btnDel) btnDel.style.display = esAdmin ? 'inline-flex' : 'none';

  document.getElementById('formTitle').innerText = '✏️ Editando Orden N° ' + orden.numeroReparacion;
  document.getElementById('btnSubmit').innerText = '💾 Guardar Cambios';
  document.getElementById('formModal').style.display = 'flex';
}

async function guardarOrden(e) {
  if (e) e.preventDefault();
  const btn = document.getElementById('btnSubmit') || e;
  const idEdit = document.getElementById('editDocId')?.value;

  return ejecutarConCarga(btn, async () => {
    let rawUbic = document.getElementById('modalidadUbicacion') ? document.getElementById('modalidadUbicacion').value : '';
    if (!rawUbic) {
      mostrarAlertaCustom("Por favor selecciona primero la modalidad / ubicación del equipo.");
      return;
    }
    const clienteDni = document.getElementById('clienteDni').value.trim();
    const clienteNombre = document.getElementById('clienteNombre').value.trim().toUpperCase();
    const clienteDomCalle = document.getElementById('clienteDomCalle').value.trim().toUpperCase();
    const clientePisoDepto = document.getElementById('clientePisoDepto') ? document.getElementById('clientePisoDepto').value.trim().toUpperCase() : '';
    const clienteDomEntre = document.getElementById('clienteDomEntre').value.trim().toUpperCase();
    const clienteDomLoc = document.getElementById('clienteDomLoc').value.trim().toUpperCase() || 'LA PLATA / LOS HORNOS';

    if (!clienteDomCalle) {
      mostrarAlertaCustom("Por favor ingrese Calle y Altura (campo obligatorio).");
      return;
    }

    const clienteDom = obtenerDireccionCompleta({ clienteDomCalle, pisoDepto: clientePisoDepto, clienteDomEntre, clienteDomLoc });
    const clienteTel = document.getElementById('clienteTel').value.trim();
    const clienteEmail = document.getElementById('clienteEmail') ? document.getElementById('clienteEmail').value.trim().toLowerCase() : '';
    const equipoClase = document.getElementById('equipoClase').value.trim().toUpperCase();
    const equipoMarca = document.getElementById('equipoMarca').value.trim().toUpperCase();
    const equipoModelo = document.getElementById('equipoModelo').value.trim().toUpperCase();
    const equipoSerie = document.getElementById('equipoSerie').value.trim().toUpperCase() || '-';
    const esSeguro = document.getElementById('chkEsSeguro').checked;
    const rawSelVal = document.getElementById('numCompaniaSeguro') ? document.getElementById('numCompaniaSeguro').value : '';
    const numCompaniaSeguro = esSeguro ? (obtenerNombreLegibleAseguradora(rawSelVal) || rawSelVal || '-') : '-';
    const numPoliza = esSeguro ? (document.getElementById('numPoliza').value.trim() || '-') : '-';
    const fallaDeclarada = document.getElementById('fallaDeclarada').value.trim().toUpperCase();
    const accesorios = document.getElementById('accesorios').value.trim().toUpperCase() || 'NINGUNO';

    let numFormateado;
    const existOrder = idEdit ? todasesOrdenes.find(o => o.id === idEdit) : null;
    if (idEdit) {
      numFormateado = existOrder ? existOrder.numeroReparacion : '000000';
    } else {
      let maxNum = 0;
      todasesOrdenes.forEach(o => {
        const n = parseInt(o.numeroReparacion, 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      });
      numFormateado = String(maxNum > 0 ? maxNum + 1 : 100).padStart(6, '0');
    }

    const formModalEl = document.getElementById('formModal');
    const estadoInicial = (formModalEl && formModalEl.dataset.estadoInicial)
      ? formModalEl.dataset.estadoInicial
      : (esSeguro ? 'Pend. Contacto (48hs)' : 'Pend. Cotización');

    const estadoEval = existOrder ? existOrder.estado : estadoInicial;
    const esPendContactoEval = (estadoEval === 'Pend. Contacto (48hs)' || estadoEval === 'Pend. Contacto');

    if (!rawUbic || (!existOrder && esPendContactoEval && rawUbic === 'Traído por Cliente - En Taller')) {
      rawUbic = esPendContactoEval ? 'En Domicilio - Pendiente de Retiro/Visita' : 'Traído por Cliente - En Taller';
    }

    const modalidadUbicacion = verificarYActualizarUbicacionSiCorresponde({ modalidadUbicacion: rawUbic, estado: estadoEval }, estadoEval);

    const esEnTallerUbic = (modalidadUbicacion === 'Retirado en Domicilio - En Taller' || modalidadUbicacion === 'Traído por Cliente - En Taller' || modalidadUbicacion.includes('En Taller'));
    let estadoAuto = estadoInicial;
    if (esEnTallerUbic && esPendContactoEval && modalidadUbicacion === 'Retirado en Domicilio - En Taller') {
      estadoAuto = 'Pend. Cotización';
    }

    const datos = {
      numeroReparacion: numFormateado,
      fecha: new Date().toLocaleDateString('es-AR'),
      fechaISO: new Date().toISOString(),
      fechaDerivacionISO: new Date().toISOString(),
      timestampOrden: Date.now(),
      createdAtMs: Date.now(),
      modalidadUbicacion,
      clienteDni,
      clienteNombre,
      clienteDomCalle,
      pisoDepto: clientePisoDepto,
      clientePisoDepto: clientePisoDepto,
      clienteDomEntre,
      clienteDomLoc,
      clienteDom,
      clienteTel,
      emailCliente: clienteEmail,
      email: clienteEmail,
      clienteEmail: clienteEmail,
      equipoClase,
      equipoMarca,
      equipoModelo,
      equipoSerie,
      esSeguro,
      numCompaniaSeguro,
      numPoliza,
      fallaDeclarada,
      accesorios,
      fotosEvidencia: arrayFotosEvidencia || [],
      estado: estadoAuto,
      usuarioAlta: (usuarioActualDoc && (usuarioActualDoc.nombre || usuarioActualDoc.email)) || 'Sistema'
    };

    if (gModalOrdenCoords && typeof gModalOrdenCoords.lat === 'number' && typeof gModalOrdenCoords.lng === 'number') {
      datos.lat = gModalOrdenCoords.lat;
      datos.lng = gModalOrdenCoords.lng;
      datos.coordenadas = { lat: gModalOrdenCoords.lat, lng: gModalOrdenCoords.lng };
      datos.ubicacionConfirmada = !!gModalOrdenUbicacionConfirmada;
      datos.ubicacionManual = !!gModalOrdenUbicacionConfirmada;
    } else if (clienteDomCalle) {
      if (!gGeocoder && window.google && window.google.maps) {
        gGeocoder = new google.maps.Geocoder();
      }
      if (gGeocoder) {
        try {
          const resGeo = await new Promise(resolve => {
            gGeocoder.geocode({ address: `${clienteDomCalle}, ${clienteDomLoc}, Buenos Aires, Argentina` }, (res, status) => {
              if (status === 'OK' && res && res[0]) resolve(res[0]);
              else resolve(null);
            });
          });
          if (resGeo && resGeo.geometry && resGeo.geometry.location) {
            const lat = resGeo.geometry.location.lat();
            const lng = resGeo.geometry.location.lng();
            datos.lat = lat;
            datos.lng = lng;
            datos.coordenadas = { lat, lng };
            datos.ubicacionConfirmada = false;
            datos.ubicacionManual = false;
          } else {
            datos.ubicacionConfirmada = false;
            datos.ubicacionManual = false;
          }
        } catch (e) {
          datos.ubicacionConfirmada = false;
          datos.ubicacionManual = false;
        }
      } else {
        datos.ubicacionConfirmada = false;
        datos.ubicacionManual = false;
      }
    } else {
      datos.ubicacionConfirmada = false;
      datos.ubicacionManual = false;
    }

    if (formModalEl) delete formModalEl.dataset.estadoInicial;

    try {
      if (idEdit) {
        if (esEnTallerUbic && (existOrder && (existOrder.estado === 'Pend. Contacto (48hs)' || existOrder.estado === 'Pend. Contacto'))) {
          datos.estado = 'Pend. Cotización';
        } else {
          delete datos.estado;
        }
        delete datos.fecha;
        delete datos.fechaISO;
        delete datos.fechaDerivacionISO;
        delete datos.usuarioAlta;
        await db.collection("ordenes").doc(idEdit).update(datos);
        const snap = await db.collection("ordenes").doc(idEdit).get();
        if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
        await registrarLog("ORDEN_ACTUALIZADA", `Orden N° ${numFormateado} actualizada para ${datos.clienteNombre}`);
        await registrarAuditoria("EDITAR_ORDEN", `Edición de orden N° ${numFormateado} (${datos.clienteNombre})`, idEdit);
        mostrarAlertaCustom(`✅ ¡Orden N° ${numFormateado} actualizada con éxito!`);
      } else {
        const docRef = await db.collection("ordenes").add(datos);
        await publicarSeguimiento({ id: docRef.id, ...datos });
        await registrarLog("NUEVA_ORDEN", `Orden N° ${numFormateado} ingresada para ${datos.clienteNombre}`);
        await registrarAuditoria("CREAR_ORDEN", `Creación de orden N° ${numFormateado} para ${datos.clienteNombre}`, docRef.id);
        mostrarAlertaCustom(`✅ ¡Orden N° ${numFormateado} generada con éxito!`);
      }
      cerrarModal('formModal');
    } catch (err) {
      mostrarAlertaCustom("Error al guardar la orden: " + err.message);
    }
  }, idEdit ? "Guardando Cambios..." : "Guardando Orden...");
}

let esVistaCalleRutaActiva = false;

function cambiarFiltroBusqueda() {
  paginaActual = 1;
  filtrarOrdenes();
}

function cambiarFiltroEstado() {
  paginaActual = 1;
  filtrarOrdenes();
}

function cambiarCantidadPorPagina() {
  paginaActual = 1;
  filtrarOrdenes();
}

function cambiarPagina(nuevaPagina) {
  paginaActual = nuevaPagina;
  filtrarOrdenes();
  const cardSection = document.getElementById('ordersTableBody');
  if (cardSection) {
    const parentCard = cardSection.closest('.card');
    if (parentCard) {
      parentCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}

function filtrarVistaCalleRuta() {
  esVistaCalleRutaActiva = !esVistaCalleRutaActiva;
  const btn = document.getElementById('btnVistaCalleRuta');
  if (btn) {
    if (esVistaCalleRutaActiva) {
      btn.style.background = '#15803d';
      btn.innerText = '📍 Vista Calle / Ruta (Filtrado)';
    } else {
      btn.style.background = '#0284c7';
      btn.innerText = '📍 Vista Calle / Ruta';
    }
  }
  filtrarOrdenes();
}

function actualizarTarjetasSeleccionadas() {
  const select = document.getElementById('filterEstadoSelect');
  const valActual = select ? select.value : 'ACTIVAS';
  document.querySelectorAll('.claims-card').forEach(card => {
    const est = card.getAttribute('data-estado');
    if (valActual !== 'TODOS' && valActual !== 'ACTIVAS' && est === valActual) {
      card.classList.add('active');
    } else {
      card.classList.remove('active');
    }
  });
}

function esOrdenExcluidaDeActivas(item) {
  if (!item) return true;
  if (item.eliminado === true) return true;
  if (item.mandadoAPagar === true || item.cerrada === true || item.pagada === true || 
      item.entregada === true || item.enRezago === true || item.esRezago === true || item.dadoDeBaja === true) {
    return true;
  }
  const estNorm = String(item.estado || 'Pend. Cotización')
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
  const exclusiones = [
    'ENTREGAD',
    'CANCELAD',
    'RECHAZAD',
    'CERRAD',
    'PAGAD',
    'MANDAD',
    'REZAGO',
    'REPUESTO',
    'NO APROBAD',
    'BAJA',
    'INDEMNIZ',
    'DESTRUCC',
    'IRREPARABLE'
  ];
  return exclusiones.some(ex => estNorm.includes(ex));
}

function filtrarOrdenes(resetearPagina = false) {
  if (resetearPagina) {
    paginaActual = 1;
  }
  const input = document.getElementById('searchInput');
  const select = document.getElementById('filterEstadoSelect');
  const itemsPerPageSelect = document.getElementById('itemsPerPageSelect');
  if (!input || !select) return;

  const query = input.value.toLowerCase().trim();
  const estFilter = select.value;
  let filtradas = todasesOrdenes.filter(o => o.eliminado !== true);

  if (esVistaCalleRutaActiva) {
    filtradas = filtradas.filter(item => {
      const modUbic = obtenerUbicacionEfectiva(item);
      const esEnDomicilio = modUbic === 'En Domicilio - Pendiente de Retiro/Visita' || modUbic.startsWith('En Domicilio');
      const esPendEntrega = item.estado === 'Pend. Entrega';
      const esLegacyCalle = !item.modalidadUbicacion && (((item.clienteDomCalle || '').trim() !== '' && item.clienteDomCalle !== '-') || ((item.clienteDom || '').trim() !== '' && item.clienteDom !== '-')) && item.estado !== 'Entregado';
      return esEnDomicilio || esPendEntrega || esLegacyCalle;
    });
  }

  if (estFilter !== 'TODOS') {
    if (estFilter === 'ACTIVAS') {
      filtradas = filtradas.filter(item => !esOrdenExcluidaDeActivas(item));
    } else if (estFilter === 'Cotización Demorada') {
      filtradas = filtradas.filter(item => (item.estado || 'Pend. Cotización') === 'Pend. Cotización' && calcularDiasTranscurridos(item.fecha) > 7);
    } else if (estFilter === 'Pend. Contacto (48hs)' || estFilter === 'Pend. Contacto') {
      filtradas = filtradas.filter(item => {
        const est = item.estado || 'Pend. Cotización';
        const modUbic = obtenerUbicacionEfectiva(item);
        const esEnTaller = (modUbic === 'Retirado en Domicilio - En Taller' || modUbic === 'Traído por Cliente - En Taller' || modUbic.includes('En Taller'));
        return (est === 'Pend. Contacto (48hs)' || est === 'Pend. Contacto') && !esEnTaller;
      });
    } else if (estFilter === 'Pend. Cotización') {
      filtradas = filtradas.filter(item => {
        const est = item.estado || 'Pend. Cotización';
        const modUbic = obtenerUbicacionEfectiva(item);
        const esEnTaller = (modUbic === 'Retirado en Domicilio - En Taller' || modUbic === 'Traído por Cliente - En Taller' || modUbic.includes('En Taller'));
        return est === 'Pend. Cotización' || ((est === 'Pend. Contacto (48hs)' || est === 'Pend. Contacto') && esEnTaller);
      });
    } else if (estFilter === 'Ingreso por Garantía' || estFilter === 'Garantía') {
      filtradas = filtradas.filter(item => esEstadoGarantia(item.estado));
    } else {
      filtradas = filtradas.filter(item => (item.estado || 'Pend. Cotización') === estFilter);
    }
  }

  if (query) {
    filtradas = filtradas.filter(item => {
      return (item.numeroReparacion || '').toString().toLowerCase().includes(query) ||
             (item.clienteNombre || '').toLowerCase().includes(query) ||
             (item.clienteDni || '').toLowerCase().includes(query) ||
             (item.numPoliza || '').toLowerCase().includes(query) ||
             ((item.equipoClase || '') + ' ' + (item.equipoMarca || '')).toLowerCase().includes(query);
    });
  }

  ordenarArrayOrdenes(filtradas);
  ordenesFiltradasActuales = filtradas;
  actualizarTarjetasSeleccionadas();

  const itemsPorPaginaVal = itemsPerPageSelect ? (parseInt(itemsPerPageSelect.value, 10) || 20) : 20;
  const totalOrdenes = filtradas.length;
  const totalPaginas = Math.ceil(totalOrdenes / itemsPorPaginaVal) || 1;

  if (paginaActual > totalPaginas) {
    paginaActual = totalPaginas;
  }
  if (paginaActual < 1) {
    paginaActual = 1;
  }

  const inicio = (paginaActual - 1) * itemsPorPaginaVal;
  const fin = Math.min(inicio + itemsPorPaginaVal, totalOrdenes);
  const ordenesPaginadas = filtradas.slice(inicio, fin);

  renderTabla(ordenesPaginadas);
  renderControlesPaginacion(totalOrdenes, totalPaginas, inicio, fin);
}

function filtrarPorEstadoDashboard(estadoNombre) {
  const select = document.getElementById('filterEstadoSelect');
  if (select) {
    if (select.value === estadoNombre) {
      select.value = 'ACTIVAS';
    } else {
      select.value = estadoNombre;
    }
    paginaActual = 1;
    filtrarOrdenes();
  }
}

function renderControlesPaginacion(totalOrdenes, totalPaginas, inicio, fin) {
  const container = document.getElementById('paginationControlsContainer');
  if (!container) return;

  if (totalOrdenes === 0) {
    container.innerHTML = `
      <div class="pagination-info">
        Página 1 de 1 (Mostrando 0–0 de 0 órdenes)
      </div>
      <div class="pagination-controls">
        <button type="button" class="btn-paginacion" disabled>← Anterior</button>
        <button type="button" class="btn-paginacion active" disabled>1</button>
        <button type="button" class="btn-paginacion" disabled>Siguiente →</button>
      </div>
    `;
    return;
  }

  const mostrandoInicio = inicio + 1;
  const mostrandoFin = fin;

  let botonesHtml = '';

  // Botón Anterior
  const disabledPrev = paginaActual <= 1 ? 'disabled' : '';
  botonesHtml += `<button type="button" class="btn-paginacion" ${disabledPrev} onclick="cambiarPagina(${paginaActual - 1})" title="Página anterior">← Anterior</button>`;

  // Números de página
  if (totalPaginas <= 7) {
    for (let i = 1; i <= totalPaginas; i++) {
      if (i === paginaActual) {
        botonesHtml += `<button type="button" class="btn-paginacion active" disabled>${i}</button>`;
      } else {
        botonesHtml += `<button type="button" class="btn-paginacion" onclick="cambiarPagina(${i})">${i}</button>`;
      }
    }
  } else {
    // Primera página
    if (paginaActual === 1) {
      botonesHtml += `<button type="button" class="btn-paginacion active" disabled>1</button>`;
    } else {
      botonesHtml += `<button type="button" class="btn-paginacion" onclick="cambiarPagina(1)">1</button>`;
    }

    let startPage = Math.max(2, paginaActual - 1);
    let endPage = Math.min(totalPaginas - 1, paginaActual + 1);

    if (paginaActual <= 3) {
      endPage = 4;
    }
    if (paginaActual >= totalPaginas - 2) {
      startPage = totalPaginas - 3;
    }

    if (startPage > 2) {
      botonesHtml += `<span class="paginacion-ellipsis">...</span>`;
    }

    for (let i = startPage; i <= endPage; i++) {
      if (i === paginaActual) {
        botonesHtml += `<button type="button" class="btn-paginacion active" disabled>${i}</button>`;
      } else {
        botonesHtml += `<button type="button" class="btn-paginacion" onclick="cambiarPagina(${i})">${i}</button>`;
      }
    }

    if (endPage < totalPaginas - 1) {
      botonesHtml += `<span class="paginacion-ellipsis">...</span>`;
    }

    // Última página
    if (paginaActual === totalPaginas) {
      botonesHtml += `<button type="button" class="btn-paginacion active" disabled>${totalPaginas}</button>`;
    } else {
      botonesHtml += `<button type="button" class="btn-paginacion" onclick="cambiarPagina(${totalPaginas})">${totalPaginas}</button>`;
    }
  }

  // Botón Siguiente
  const disabledNext = paginaActual >= totalPaginas ? 'disabled' : '';
  botonesHtml += `<button type="button" class="btn-paginacion" ${disabledNext} onclick="cambiarPagina(${paginaActual + 1})" title="Página siguiente">Siguiente →</button>`;

  container.innerHTML = `
    <div class="pagination-info">
      Página ${paginaActual} de ${totalPaginas} (Mostrando ${mostrandoInicio}–${mostrandoFin} de ${totalOrdenes} órdenes)
    </div>
    <div class="pagination-controls">
      ${botonesHtml}
    </div>
  `;
}

function exportarOrdenesExcel() {
  const lista = ordenesFiltradasActuales || [];
  if (lista.length === 0) {
    alert("⚠️ No hay órdenes filtradas para exportar.");
    return;
  }

  const d = new Date();
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const anio = d.getFullYear();
  const fechaNombre = `${anio}-${mes}-${dia}`;
  const nombreArchivo = `Ezequiel_Service_Ordenes_${fechaNombre}.xls`;

  let rowsHtml = '';
  lista.forEach(o => {
    const numOrden = o.numeroReparacion || o.id || '';
    const fecha = o.fecha || '';
    const modalidad = o.modalidadUbicacion || 'Traído por Cliente - En Taller';
    const estado = o.estado || 'Pend. Cotización';
    const cliente = o.clienteNombre || '';
    const dni = o.clienteDni || '';
    const telefono = o.clienteTel || '';
    const emailCliente = o.emailCliente || o.email || o.clienteEmail || '';
    const calleAltura = o.clienteDomCalle || o.clienteDom || '';
    const pisoDepto = o.pisoDepto || o.clientePisoDepto || '';
    const entrecalles = o.clienteDomEntre || '';
    const localidad = o.clienteDomLoc || '';
    const claseEquipo = o.equipoClase || '';
    const marca = o.equipoMarca || '';
    const modelo = o.equipoModelo || '';
    const serie = o.equipoSerie || o.numSerie || '';
    const falla = o.fallaDeclarada || '';
    const diagnostico = o.diagnosticoTecnico || o.diagDetalle || o.detalleTecnico || o.informeDetalle || '';
    const aseguradora = o.numCompaniaSeguro || o.aseguradora || o.companiaSeguro || '';
    const poliza = o.numPoliza || o.numSiniestro || '';
    const presupuesto = o.presupuesto ? (typeof formatearNumero === 'function' ? '$ ' + formatearNumero(o.presupuesto) : '$ ' + o.presupuesto) : '$ 0';
    const causaDano = o.causaDelDano || o.causaDano || o.asegCausa || '';
    const dictamen = o.dictamenReparabilidad || o.dictamen || o.asegDictamen || '';

    rowsHtml += `
      <tr>
        <td style="mso-number-format:'\\@';">${meEsc(numOrden)}</td>
        <td>${meEsc(fecha)}</td>
        <td>${meEsc(modalidad)}</td>
        <td>${meEsc(estado)}</td>
        <td>${meEsc(cliente)}</td>
        <td style="mso-number-format:'\\@';">${meEsc(dni)}</td>
        <td style="mso-number-format:'\\@';">${meEsc(telefono)}</td>
        <td>${meEsc(emailCliente)}</td>
        <td>${meEsc(calleAltura)}</td>
        <td>${meEsc(pisoDepto)}</td>
        <td>${meEsc(entrecalles)}</td>
        <td>${meEsc(localidad)}</td>
        <td>${meEsc(claseEquipo)}</td>
        <td>${meEsc(marca)}</td>
        <td>${meEsc(modelo)}</td>
        <td style="mso-number-format:'\\@';">${meEsc(serie)}</td>
        <td>${meEsc(falla)}</td>
        <td>${meEsc(diagnostico)}</td>
        <td>${meEsc(aseguradora)}</td>
        <td style="mso-number-format:'\\@';">${meEsc(poliza)}</td>
        <td>${meEsc(presupuesto)}</td>
        <td>${meEsc(causaDano)}</td>
        <td>${meEsc(dictamen)}</td>
      </tr>
    `;
  });

  const excelHtml = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <!--[if gte mso 9]>
  <xml>
    <x:ExcelWorkbook>
      <x:ExcelWorksheets>
        <x:ExcelWorksheet>
          <x:Name>Órdenes Recepción</x:Name>
          <x:WorksheetOptions>
            <x:DisplayGridlines/>
          </x:WorksheetOptions>
        </x:ExcelWorksheet>
      </x:ExcelWorksheets>
    </x:ExcelWorkbook>
  </xml>
  <![endif]-->
  <style>
    th { background-color: #16a34a; color: #ffffff; font-weight: bold; text-align: center; border: 0.5pt solid #cbd5e1; padding: 6px; }
    td { border: 0.5pt solid #cbd5e1; vertical-align: middle; padding: 5px; }
  </style>
</head>
<body>
  <table>
    <thead>
      <tr>
        <th>N° Orden</th>
        <th>Fecha</th>
        <th>Modalidad/Ubicación</th>
        <th>Estado</th>
        <th>Cliente</th>
        <th>DNI/CUIT</th>
        <th>Teléfono</th>
        <th>Email Cliente</th>
        <th>Calle y Altura</th>
        <th>Piso / Depto</th>
        <th>Entrecalles</th>
        <th>Localidad</th>
        <th>Clase Equipo</th>
        <th>Marca</th>
        <th>Modelo</th>
        <th>N° Serie</th>
        <th>Falla Declarada</th>
        <th>Diagnóstico Técnico</th>
        <th>Compañía de Seguros</th>
        <th>N° Siniestro/Póliza</th>
        <th>Presupuesto ($)</th>
        <th>Causa Daño</th>
        <th>Dictamen</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</body>
</html>
  `.trim();

  const blob = new Blob(['\uFEFF' + excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function verHistorialClienteModal(dni, nombre) {
  const title = document.getElementById('historialModalTitulo');
  const content = document.getElementById('historialModalContent');
  const modal = document.getElementById('historialClienteModal');
  if (!modal || !content || !title) return;

  const dniLimpio = (dni || '').trim();
  const nombreLimpio = (nombre || '').trim();

  title.innerHTML = `👤 Historial: <span style="color: var(--primary); font-weight: 800; margin-left: 4px;">${meEsc(nombreLimpio.toUpperCase())}</span> ${dniLimpio && dniLimpio !== '-' ? '<span style="font-size: 0.85rem; color: var(--text-muted); font-weight: 600;">(DNI: ' + meEsc(dniLimpio) + ')</span>' : ''}`;

  const ordenesCliente = todasesOrdenes.filter(o => o.eliminado !== true && 
    ((o.clienteDni && o.clienteDni.trim() === dniLimpio && dniLimpio !== '-') || 
     (o.clienteNombre && o.clienteNombre.trim().toUpperCase() === nombreLimpio.toUpperCase()))
  );

  ordenesCliente.sort((a, b) => compararCronologicamente(a, b, false));

  if (ordenesCliente.length === 0) {
    content.innerHTML = `
      <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted);">
        <span style="font-size: 2.5rem; display: block; margin-bottom: 0.5rem;">🔍</span>
        <p style="margin: 0; font-size: 0.95rem; font-weight: 600;">No se registraron otros servicios ni historial para este cliente.</p>
      </div>
    `;
  } else {
    const ult = ordenesCliente[0] || {};
    const emailCli = ult.emailCliente || ult.email || ult.clienteEmail || '-';
    const telCli = ult.clienteTel || ult.clienteTelefono || '-';
    const domCli = typeof obtenerDireccionCompleta === 'function' ? obtenerDireccionCompleta(ult) : '-';

    const rawTel = (telCli && telCli !== '-') ? telCli : '';
    let waUrl = '';
    let telUrl = '';
    let telValHtml = meEsc(telCli);

    if (rawTel) {
      const numOnly = rawTel.replace(/\D/g, '');
      if (numOnly.length >= 6) {
        telUrl = `tel:${numOnly}`;
        let waNum = numOnly;
        if (!waNum.startsWith('54')) {
          if (waNum.startsWith('0')) waNum = waNum.substring(1);
          if (waNum.startsWith('15')) waNum = waNum.substring(2);
          waNum = '549' + waNum;
        }
        waUrl = `https://wa.me/${waNum}`;
      }

      telValHtml = `
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span>${meEsc(rawTel)}</span>
          <div style="display: inline-flex; gap: 5px;">
            ${waUrl ? `<a href="${waUrl}" target="_blank" class="historial-btn-wa" title="Abrir chat de WhatsApp">💬 WhatsApp</a>` : ''}
            ${telUrl ? `<a href="${telUrl}" class="historial-btn-tel" title="Llamar al cliente">📞 Llamar</a>` : ''}
          </div>
        </div>
      `;
    }

    let html = `
      <div class="historial-ficha-card">
        <div class="historial-ficha-header">
          <span>📋 Ficha del Cliente</span>
        </div>
        <div class="historial-ficha-grid">
          <div class="historial-ficha-item">
            <span class="historial-label">Nombre</span>
            <span class="historial-value">${meEsc(nombreLimpio.toUpperCase())}</span>
          </div>
          <div class="historial-ficha-item">
            <span class="historial-label">DNI / CUIT</span>
            <span class="historial-value">${meEsc(dniLimpio || '-')}</span>
          </div>
          <div class="historial-ficha-item">
            <span class="historial-label">Teléfono</span>
            <span class="historial-value">${telValHtml}</span>
          </div>
          <div class="historial-ficha-item">
            <span class="historial-label">Email</span>
            <span class="historial-value">${meEsc(emailCli)}</span>
          </div>
          <div class="historial-ficha-item full-width">
            <span class="historial-label">Dirección Completa</span>
            <span class="historial-value">${meEsc(domCli)}</span>
          </div>
        </div>
      </div>

      <!-- VISTA ESCRITORIO: TABLA SIN SCROLL HORIZONTAL (min-width: 768px) -->
      <div class="historial-table-wrapper">
        <table class="historial-table">
          <thead>
            <tr>
              <th style="width: 14%;">N° Orden</th>
              <th style="width: 13%;">Fecha</th>
              <th style="width: 32%;">Equipo / Marca</th>
              <th style="width: 21%;">Estado</th>
              <th style="width: 10%;">Monto</th>
              <th style="width: 10%; text-align: center;">Acción</th>
            </tr>
          </thead>
          <tbody>
    `;
    ordenesCliente.forEach(h => {
      const safeHId = meEsc(h.id);
      const safeHNum = meEsc(h.numeroReparacion);
      const safeHFecha = meEsc(h.fecha || '-');
      const safeHEquipo = meEsc(((h.equipoClase || '') + ' ' + (h.equipoMarca || '') + ' ' + (h.equipoModelo || '')).trim().toUpperCase() || 'EQUIPO');
      const safeHEstado = h.estado || 'Pend. Cotización';
      const dias = typeof calcularDiasTranscurridos === 'function' ? calcularDiasTranscurridos(h.fecha) : 0;
      const badgeHtml = typeof obtenerBadgeEstado === 'function' ? obtenerBadgeEstado(safeHEstado, dias, h) : `<span class="status-badge status-badge-pend-cotizacion">${meEsc(safeHEstado)}</span>`;
      const montoFmt = typeof formatearNumero === 'function' ? formatearNumero(h.presupuesto) : (h.presupuesto || '0');

      html += `
        <tr>
          <td><strong style="color: var(--primary);">N° ${safeHNum}</strong></td>
          <td>${safeHFecha}</td>
          <td><span title="${safeHEquipo}">${safeHEquipo}</span></td>
          <td>${badgeHtml}</td>
          <td><strong>$ ${montoFmt}</strong></td>
          <td style="text-align: center;">
            <button type="button" class="historial-btn-abrir" onclick="cerrarModal('historialClienteModal'); abrirModalIngreso('${safeHId}');" title="Ver / Abrir Orden N° ${safeHNum}">
              👁️ Abrir
            </button>
          </td>
        </tr>
      `;
    });

    html += `
          </tbody>
        </table>
      </div>

      <!-- VISTA MÓVIL: TARJETAS VERTICALES (max-width: 767px) -->
      <div class="historial-cards-container">
    `;

    ordenesCliente.forEach(h => {
      const safeHId = meEsc(h.id);
      const safeHNum = meEsc(h.numeroReparacion);
      const safeHFecha = meEsc(h.fecha || '-');
      const safeHEquipo = meEsc(((h.equipoClase || '') + ' ' + (h.equipoMarca || '') + ' ' + (h.equipoModelo || '')).trim().toUpperCase() || 'EQUIPO');
      const safeHEstado = h.estado || 'Pend. Cotización';
      const dias = typeof calcularDiasTranscurridos === 'function' ? calcularDiasTranscurridos(h.fecha) : 0;
      const badgeHtml = typeof obtenerBadgeEstado === 'function' ? obtenerBadgeEstado(safeHEstado, dias, h) : `<span class="status-badge status-badge-pend-cotizacion">${meEsc(safeHEstado)}</span>`;
      const montoFmt = typeof formatearNumero === 'function' ? formatearNumero(h.presupuesto) : (h.presupuesto || '0');

      html += `
        <div class="historial-order-card">
          <div class="historial-card-header">
            <span class="historial-card-num">N° ${safeHNum}</span>
            <div class="historial-card-badge">${badgeHtml}</div>
          </div>
          <div class="historial-card-body">
            <div class="historial-card-row">
              <span class="historial-card-equipo">💻 ${safeHEquipo}</span>
            </div>
            <div class="historial-card-meta">
              <span>📅 ${safeHFecha}</span>
              <span class="historial-card-monto">💰 $ ${montoFmt}</span>
            </div>
          </div>
          <div class="historial-card-footer">
            <button type="button" class="historial-btn-abrir-mobile" onclick="cerrarModal('historialClienteModal'); abrirModalIngreso('${safeHId}');">
              👁️ Abrir Orden N° ${safeHNum}
            </button>
          </div>
        </div>
      `;
    });

    html += `
      </div>
    `;

    content.innerHTML = html;
  }

  modal.style.display = 'flex';
}

function buscarClientePorDni() {
  const input = document.getElementById('clienteDni');
  const box = document.getElementById('historialClienteBox');
  if (!input || !box) return;

  const dni = input.value.trim();
  if (!dni) return;

  const previos = todasesOrdenes.filter(o => o.clienteDni && o.clienteDni.trim() === dni);
  if (previos.length > 0) {
    const u = previos[0];
    document.getElementById('clienteNombre').value = (u.clienteNombre || '').toUpperCase();
    if (document.getElementById('clientePisoDepto')) {
      document.getElementById('clientePisoDepto').value = (u.pisoDepto || u.clientePisoDepto || '').toUpperCase();
    }
    if (u.clienteDomCalle) {
      document.getElementById('clienteDomCalle').value = (u.clienteDomCalle || '').toUpperCase();
      document.getElementById('clienteDomEntre').value = (u.clienteDomEntre || '').toUpperCase();
      document.getElementById('clienteDomLoc').value = (u.clienteDomLoc || 'LA PLATA / LOS HORNOS').toUpperCase();
    } else {
      document.getElementById('clienteDomCalle').value = (u.clienteDom !== '-' ? u.clienteDom : '').toUpperCase();
      document.getElementById('clienteDomEntre').value = '';
      document.getElementById('clienteDomLoc').value = 'LA PLATA / LOS HORNOS';
    }
    document.getElementById('clienteTel').value = u.clienteTel || '';
    if (document.getElementById('clienteEmail')) {
      document.getElementById('clienteEmail').value = u.emailCliente || u.email || u.clienteEmail || '';
    }

    box.innerHTML = `<strong>👤 Cliente recurrente (${previos.length} servicios anteriores):</strong> Último aparato: ${escapeHTML((u.equipoClase + ' ' + u.equipoMarca).toUpperCase())}`;
    box.style.display = 'block';
  } else {
    box.style.display = 'none';
  }
}

function imprimirElementoDirecto(elemId) {
  const elem = document.getElementById(elemId);
  if (!elem) return;
  const clone = elem.cloneNode(true);
  const win = window.open('', '', 'height=800,width=900');
  win.document.write('<html><head><title>Impresión Ezequiel Service</title><style>body{font-family:sans-serif;padding:20px;text-transform:uppercase;} .btn-primary, .btn-secondary, .btn-success, .btn-cancel { display: none !important; }</style></head><body>');
  win.document.write(clone.outerHTML);
  win.document.write('</body></html>');
  win.document.close();
  win.focus();
  setTimeout(() => { win.print(); win.close(); }, 300);
}

function abrirEtiquetaQR(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;

  const tagNum = document.getElementById('tagNum');
  const tagCliente = document.getElementById('tagCliente');
  const tagEquipo = document.getElementById('tagEquipo');
  if (tagNum) tagNum.innerText = `ORDEN N°: ${orden.numeroReparacion}`;
  if (tagCliente) tagCliente.innerText = orden.clienteNombre || '';
  if (tagEquipo) tagEquipo.innerText = `${orden.equipoClase || ''} ${orden.equipoMarca || ''}`;

  const qrBox = document.getElementById('qrcodeBox');
  if (qrBox) {
    qrBox.innerHTML = '';
    if (typeof QRCode !== 'undefined') {
      new QRCode(qrBox, {
        text: `https://ezequielservice.com/index.html?orden=${orden.numeroReparacion}`,
        width: 110,
        height: 110
      });
    }
  }

  const modal = document.getElementById('tagModal');
  if (modal) modal.style.display = 'flex';
}

function abrirPizarraFirma(tipo) {
  tipoFirmaActiva = tipo;
  const fsCanvas = document.getElementById('fullscreenCanvas');
  const modal = document.getElementById('modalFirmaPantallaCompleta');
  if (!fsCanvas || !modal) return;

  modal.style.display = 'flex';
  setTimeout(() => {
    fsCanvas.width = fsCanvas.offsetWidth;
    fsCanvas.height = fsCanvas.offsetHeight;
    const fsCtx = fsCanvas.getContext('2d');
    fsCtx.clearRect(0, 0, fsCanvas.width, fsCanvas.height);
    fsCtx.lineWidth = 3.5;
    fsCtx.lineCap = 'round';
    fsCtx.lineJoin = 'round';
  }, 50);
}

function cerrarPizarraFirma() {
  const modal = document.getElementById('modalFirmaPantallaCompleta');
  if (modal) modal.style.display = 'none';
}

function limpiarCanvasFullscreen() {
  const fsCanvas = document.getElementById('fullscreenCanvas');
  if (fsCanvas) {
    const fsCtx = fsCanvas.getContext('2d');
    fsCtx.clearRect(0, 0, fsCanvas.width, fsCanvas.height);
  }
}

async function autoActualizarModalidadIngreso(ordenId) {
  if (!ordenId) return;
  const orden = todasesOrdenes.find(o => o.id === ordenId);
  if (!orden) return;
  const modUbic = orden.modalidadUbicacion || '';
  if ((modUbic === 'En Domicilio - Pendiente de Retiro/Visita' || modUbic.startsWith('En Domicilio')) && modUbic !== 'Reparado en Domicilio') {
    orden.modalidadUbicacion = 'Retirado en Domicilio - En Taller';
    const esPendContacto = (orden.estado === 'Pend. Contacto (48hs)' || orden.estado === 'Pend. Contacto');
    const updateObj = { modalidadUbicacion: 'Retirado en Domicilio - En Taller' };
    if (esPendContacto) {
      orden.estado = 'Pend. Cotización';
      updateObj.estado = 'Pend. Cotización';
    }
    try {
      await db.collection("ordenes").doc(ordenId).update(updateObj);
      const snap = await db.collection("ordenes").doc(ordenId).get();
      if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
      await registrarLog("ORDEN_ACTUALIZADA", `Modalidad actualizada a Retirado en Domicilio - En Taller ${esPendContacto ? 'y estado a Pend. Cotización' : ''} para Orden N° ${orden.numeroReparacion}`);
      filtrarOrdenes();
    } catch (err) {
      console.warn("Error al actualizar modalidad de ingreso:", err);
    }
  }
}

async function confirmarFirmaPantallaCompleta() {
  const fsCanvas = document.getElementById('fullscreenCanvas');
  if (!fsCanvas) return;

  const dataUrl = fsCanvas.toDataURL("image/png");
  cerrarPizarraFirma();

  if (tipoFirmaActiva === 'INGRESO') {
    firmaActualDataUrl = dataUrl;
    actualizarEstampaFirmaEnRemito('INGRESO');
    if (currentOrdenId) {
      await db.collection("ordenes").doc(currentOrdenId).update({ firmaData: dataUrl });
      await autoActualizarModalidadIngreso(currentOrdenId);
      const snap = await db.collection("ordenes").doc(currentOrdenId).get();
      if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
    }
  } else {
    firmaSalidaActualDataUrl = dataUrl;
    actualizarEstampaFirmaEnRemito('SALIDA');
    if (currentOrdenId) {
      const updatesFirma = {
        firmaSalidaData: dataUrl,
        ubicacion: "ENTREGADO AL CLIENTE",
        modalidadUbicacion: "ENTREGADO AL CLIENTE"
      };
      const ordLocal = (typeof todasesOrdenes !== 'undefined' && Array.isArray(todasesOrdenes))
        ? todasesOrdenes.find(o => o.id === currentOrdenId)
        : null;
      if (ordLocal) {
        ordLocal.firmaSalidaData = dataUrl;
        ordLocal.ubicacion = "ENTREGADO AL CLIENTE";
        ordLocal.modalidadUbicacion = "ENTREGADO AL CLIENTE";
        if (ordLocal.modalidadIngreso !== undefined || ordLocal.modalidadIngreso) {
          ordLocal.modalidadIngreso = "ENTREGADO AL CLIENTE";
          updatesFirma.modalidadIngreso = "ENTREGADO AL CLIENTE";
        }
      }
      await db.collection("ordenes").doc(currentOrdenId).update(updatesFirma);
      const snap = await db.collection("ordenes").doc(currentOrdenId).get();
      if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
    }
  }
}

function actualizarEstampaFirmaEnRemito(tipo) {
  if (tipo === 'INGRESO') {
    const img = document.getElementById('imgFirmaStamp');
    const txt = document.getElementById('txtSinFirma') || document.getElementById('txtSinFirmaIngreso');
    if (img && txt) {
      if (firmaActualDataUrl) {
        img.src = firmaActualDataUrl;
        img.style.display = 'block';
        txt.style.display = 'none';
      } else {
        img.style.display = 'none';
        txt.style.display = 'block';
      }
    }
  } else {
    const img = document.getElementById('imgFirmaSalidaStamp');
    const txt = document.getElementById('txtSinFirmaSalida');
    if (img && txt) {
      if (firmaSalidaActualDataUrl) {
        img.src = firmaSalidaActualDataUrl;
        img.style.display = 'block';
        txt.style.display = 'none';
      } else {
        img.style.display = 'none';
        txt.style.display = 'block';
      }
    }
  }
}

async function limpiarFirmaRemito(tipo) {
  if (!currentOrdenId) return;
  if (confirm(`¿Borrar la firma de ${tipo}?`)) {
    if (tipo === 'INGRESO') {
      firmaActualDataUrl = "";
      actualizarEstampaFirmaEnRemito('INGRESO');
      if (currentOrdenId) await db.collection("ordenes").doc(currentOrdenId).update({ firmaData: "" });
    } else {
      firmaSalidaActualDataUrl = "";
      actualizarEstampaFirmaEnRemito('SALIDA');
      if (currentOrdenId) await db.collection("ordenes").doc(currentOrdenId).update({ firmaSalidaData: "" });
    }
    if (currentOrdenId) {
      const snap = await db.collection("ordenes").doc(currentOrdenId).get();
      if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
    }
  }
}


function abrirModalImportador() {
  const m = document.getElementById('importadorModal');
  const txt = document.getElementById('importRawText');
  if (txt) txt.value = '';
  if (m) m.style.display = 'flex';
}

function procesarTextoImportado() {
  const raw = document.getElementById('importRawText').value;
  if (!raw.trim()) return alert("El cuadro de texto está vacío.");

  const formModalEl = document.getElementById('formModal');
  if (formModalEl) formModalEl.dataset.estadoInicial = 'Pend. Contacto (48hs)';

  abrirModalFormulario();
  document.getElementById('chkEsSeguro').checked = true;
  toggleBoxSeguro();

  if (document.getElementById('modalidadUbicacion')) {
    document.getElementById('modalidadUbicacion').value = 'En Domicilio - Pendiente de Retiro/Visita';
  }

  const lineas = raw.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  let aseguradoNombre = "", dniEncontrado = "", telEncontrado = "", direccionEncontrada = "", emailEncontrado = "", pisoDeptoEncontrado = "";

  let aseguradoraDetectada = false;
  for (let l of lineas) {
    const matchAsegLine = l.match(/(?:ASEGURADORA|COMPAÑÍA|COMPANIA|SEGURO)\s*[:#\.\s]*([^\n]+)/i);
    if (matchAsegLine) {
      seleccionarOpcionAseguradora('numCompaniaSeguro', matchAsegLine[1].trim());
      aseguradoraDetectada = true;
    } else {
      const compMatch = normalizarAseguradora(l);
      if (compMatch && !aseguradoraDetectada) {
        seleccionarOpcionAseguradora('numCompaniaSeguro', compMatch.id || compMatch.nombre);
        aseguradoraDetectada = true;
      } else if (!aseguradoraDetectada && (l.includes("Federación Patronal") || l.toLowerCase().includes("federacion patronal") || l.includes("Aseguradora"))) {
        seleccionarOpcionAseguradora('numCompaniaSeguro', l);
        if (document.getElementById('numCompaniaSeguro').value) {
          aseguradoraDetectada = true;
        }
      }
    }
    const matchPoliza = l.match(/(?:SINIESTRO|PÓLIZA|POLIZA|RECLAMO)\s*[:#\.\s]*([0-9\/-]+)/i);
    if (matchPoliza) document.getElementById('numPoliza').value = matchPoliza[1].trim();

    const matchAsegurado = l.match(/(?:ASEGURADO|TITULAR|TERCERO)\s*[:#\.\s]*([A-ZÁÉÍÓÚÑ\s]+)/i);
    if (matchAsegurado) aseguradoNombre = matchAsegurado[1].trim();

    const matchDni = l.match(/(?:DNI|CUIT|CUIL)\s*[:#\.\s]*([0-9\.-]+)/i);
    if (matchDni) dniEncontrado = matchDni[1].replace(/\D/g, '');

    const matchDom = l.match(/(?:DOMICILIO|DIRECCIÓN|DIRECCION|CALLE)\s*[:#\.\s]*([^\n]+)/i);
    if (matchDom) direccionEncontrada = matchDom[1].trim();

    const matchPiso = l.match(/(?:PISO\/DEPTO|PISO\s*Y\s*DEPTO|PISO|DEPTO|DPTO)\s*[:#\.\s]*([^\n]+)/i);
    if (matchPiso && !pisoDeptoEncontrado) pisoDeptoEncontrado = matchPiso[1].trim();

    const matchEmail = l.match(/(?:EMAIL|E-MAIL|CORREO|MAIL)\s*[:#\.\s]*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i) || l.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i);
    if (matchEmail && !emailEncontrado) emailEncontrado = matchEmail[1].trim().toLowerCase();

    const numLimpio = l.replace(/\D/g, '');
    if (numLimpio.length >= 8 && numLimpio.length <= 11) {
      if (!dniEncontrado) dniEncontrado = numLimpio;
      else if (!telEncontrado && numLimpio !== dniEncontrado) telEncontrado = numLimpio;
    }
  }

  if (aseguradoNombre) document.getElementById('clienteNombre').value = aseguradoNombre.toUpperCase();
  if (dniEncontrado) document.getElementById('clienteDni').value = dniEncontrado;
  if (telEncontrado) document.getElementById('clienteTel').value = telEncontrado;
  if (direccionEncontrada) document.getElementById('clienteDomCalle').value = direccionEncontrada.toUpperCase();
  if (pisoDeptoEncontrado && document.getElementById('clientePisoDepto')) document.getElementById('clientePisoDepto').value = pisoDeptoEncontrado.toUpperCase();
  if (emailEncontrado && document.getElementById('clienteEmail')) document.getElementById('clienteEmail').value = emailEncontrado;

  document.getElementById('fallaDeclarada').value = "PENDIENTE DE DIAGNÓSTICO EN TALLER";
  cerrarModal('importadorModal');
}

// User CRUD & RBAC Permisos Helpers
function renderAcordeonPermisos(permisosUsuario = {}) {
  const container = document.getElementById('acordeonPermisosContainer');
  if (!container) return;

  let html = '';
  CATEGORIAS_PERMISOS.forEach((cat) => {
    html += `
      <div class="accordion-item" style="border: 1px solid #cbd5e1; border-radius: 8px; margin-bottom: 0.8rem; overflow: hidden; background: #ffffff;">
        <div class="accordion-header" onclick="toggleAcordeonCategoria('${cat.id}')" style="background: #f1f5f9; padding: 0.75rem 1rem; display: flex; justify-content: space-between; align-items: center; cursor: pointer; user-select: none;">
          <div style="font-weight: 700; color: #1e293b; display: flex; align-items: center; gap: 8px; font-size: 0.92rem;">
            <span id="arrow_${cat.id}" style="transition: transform 0.2s ease; display: inline-block;">▼</span>
            <span>${cat.icono} ${cat.titulo}</span>
          </div>
          <div onclick="event.stopPropagation();" style="display: flex; gap: 6px;">
            <button type="button" class="btn-secondary" style="padding: 0.25rem 0.55rem; font-size: 0.75rem; background: #0284c7;" onclick="marcarGrupoCategoria('${cat.id}', true)">Marcar grupo</button>
            <button type="button" class="btn-cancel" style="padding: 0.25rem 0.55rem; font-size: 0.75rem;" onclick="marcarGrupoCategoria('${cat.id}', false)">Desmarcar grupo</button>
          </div>
        </div>
        <div id="body_${cat.id}" class="accordion-body" style="padding: 1rem; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 0.8rem; background: #ffffff;">
    `;

    cat.permisos.forEach(p => {
      const isChecked = permisosUsuario[p.key] !== undefined ? !!permisosUsuario[p.key] : false;
      html += `
        <label style="display: flex; align-items: flex-start; gap: 8px; font-size: 0.83rem; color: #334155; cursor: pointer; padding: 0.35rem 0.5rem; border-radius: 6px; background: #fafafa; border: 1px solid #e2e8f0;">
          <input type="checkbox" class="permiso-checkbox" data-cat="${cat.id}" data-key="${p.key}" ${isChecked ? 'checked' : ''} style="width: 17px; height: 17px; margin-top: 2px; cursor: pointer;">
          <span style="line-height: 1.25;">${p.label}</span>
        </label>
      `;
    });

    html += `
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

function toggleAcordeonCategoria(catId) {
  const body = document.getElementById(`body_${catId}`);
  const arrow = document.getElementById(`arrow_${catId}`);
  if (body) {
    const isHidden = body.style.display === 'none';
    body.style.display = isHidden ? 'grid' : 'none';
    if (arrow) arrow.style.transform = isHidden ? 'rotate(0deg)' : 'rotate(-90deg)';
  }
}

function marcarGrupoCategoria(catId, estado) {
  const checkboxes = document.querySelectorAll(`.permiso-checkbox[data-cat="${catId}"]`);
  checkboxes.forEach(cb => cb.checked = !!estado);
}

function marcarTodosPermisos(estado) {
  const checkboxes = document.querySelectorAll('.permiso-checkbox');
  checkboxes.forEach(cb => cb.checked = !!estado);
}

function aplicarPlantillaRapida(nombrePlantilla) {
  const plantilla = PLANTILLAS_RAPIDAS[nombrePlantilla];
  if (!plantilla) return;

  const usrRol = document.getElementById('usrRol');
  if (usrRol) usrRol.value = plantilla.rol;

  const usrTopeDescuento = document.getElementById('usrTopeDescuento');
  const usrTopeFacturacion = document.getElementById('usrTopeFacturacion');
  const usrOcultarTel = document.getElementById('usrOcultarTelefonos');

  if (usrTopeDescuento && plantilla.restricciones) usrTopeDescuento.value = plantilla.restricciones.topeDescuento;
  if (usrTopeFacturacion && plantilla.restricciones) usrTopeFacturacion.value = plantilla.restricciones.topeFacturacion;
  if (usrOcultarTel && plantilla.restricciones) usrOcultarTel.checked = !!plantilla.restricciones.ocultarTelefonos;

  const checkboxes = document.querySelectorAll('.permiso-checkbox');
  checkboxes.forEach(cb => {
    const key = cb.getAttribute('data-key');
    if (plantilla.permisos === 'ALL') {
      cb.checked = true;
    } else if (Array.isArray(plantilla.permisos)) {
      cb.checked = plantilla.permisos.includes(key);
    } else {
      cb.checked = false;
    }
  });
}

function alCambiarRolOPlantilla(rolVal) {
  const selectorPlantilla = document.getElementById('usrPlantillaRapida');
  if (selectorPlantilla) {
    if (PLANTILLAS_RAPIDAS[rolVal]) {
      selectorPlantilla.value = rolVal;
      aplicarPlantillaRapida(rolVal);
    }
  }
}

function abrirModalNuevoUsuario() {
  document.getElementById('usrEditUid').value = '';
  document.getElementById('modalUsuarioTitulo').innerText = '➕ Registrar Nuevo Usuario y Permisos Granulares';
  document.getElementById('usrNombre').value = '';
  document.getElementById('usrEmail').value = '';
  document.getElementById('usrEmail').readOnly = false;
  document.getElementById('usrPassword').value = '';
  document.getElementById('usrPassword').required = true;
  document.getElementById('lblUsrPassword').innerText = 'Contraseña * (mín. 6 caracteres)';
  document.getElementById('usrRol').value = 'Técnico de Taller';
  document.getElementById('usrActivo').value = 'true';
  document.getElementById('usrPlantillaRapida').value = 'Técnico de Taller';

  renderAcordeonPermisos({});
  aplicarPlantillaRapida('Técnico de Taller');

  const modal = document.getElementById('modalUsuarioPermisos');
  if (modal) modal.style.display = 'flex';
}

function abrirModalEditarUsuario(id) {
  const u = todosUsuarios.find(user => user.id === id || user.uid === id || user.email === id);
  if (!u) return alert("No se encontró el usuario seleccionado.");

  document.getElementById('usrEditUid').value = u.id || u.uid || u.email;
  document.getElementById('modalUsuarioTitulo').innerText = `✏️ Permisos y Datos de ${u.nombre || u.email}`;
  document.getElementById('usrNombre').value = u.nombre || '';
  document.getElementById('usrEmail').value = u.email || '';
  document.getElementById('usrEmail').readOnly = true;
  document.getElementById('usrPassword').value = '';
  document.getElementById('usrPassword').required = false;
  document.getElementById('lblUsrPassword').innerText = 'Nueva Contraseña (Opcional - Dejar vacío si no se cambia)';
  document.getElementById('usrRol').value = u.rol || 'Técnico de Taller';
  document.getElementById('usrActivo').value = u.activo !== false ? 'true' : 'false';
  document.getElementById('usrPlantillaRapida').value = '';

  const restr = u.restricciones || {};
  document.getElementById('usrTopeDescuento').value = restr.topeDescuento !== undefined ? restr.topeDescuento : 10;
  document.getElementById('usrTopeFacturacion').value = restr.topeFacturacion !== undefined ? restr.topeFacturacion : 500000;
  document.getElementById('usrOcultarTelefonos').checked = !!restr.ocultarTelefonos;

  renderAcordeonPermisos(u.permisos || {});

  const modal = document.getElementById('modalUsuarioPermisos');
  if (modal) modal.style.display = 'flex';
}

async function guardarUsuarioConPermisos(e) {
  if (e) e.preventDefault();
  if (!tienePermiso('admin_gestion_usuarios')) return mostrarAlertaCustom("⚠️ Acceso denegado: Se requieren permisos de administración de usuarios.");

  const btnSubmit = document.getElementById('btnGuardarUsuarioModal') || e;

  return ejecutarConCarga(btnSubmit, async () => {
    try {
      const editUid = document.getElementById('usrEditUid').value;
    const nombre = document.getElementById('usrNombre').value.trim().toUpperCase();
    const email = document.getElementById('usrEmail').value.trim().toLowerCase();
    const password = document.getElementById('usrPassword').value;
    const rol = document.getElementById('usrRol').value;
    const activo = document.getElementById('usrActivo').value === 'true';

    const topeDescuento = parseFloat(document.getElementById('usrTopeDescuento').value) || 0;
    const topeFacturacion = parseFloat(document.getElementById('usrTopeFacturacion').value) || 0;
    const ocultarTelefonos = document.getElementById('usrOcultarTelefonos').checked;

    const permisos = {};
    document.querySelectorAll('.permiso-checkbox').forEach(cb => {
      const key = cb.getAttribute('data-key');
      if (key) {
        permisos[key] = cb.checked;
      }
    });

    const restricciones = { topeDescuento, topeFacturacion, ocultarTelefonos };

    if (!editUid) {
      if (!password || password.length < 6) {
        alert("⚠️ La contraseña debe tener al menos 6 caracteres.");
        if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.innerText = '💾 Guardar Usuario y Permisos'; }
        return;
      }

      let createdUid = null;
      try {
        const token = await auth.currentUser.getIdToken();
        const resp = await fetch('/api/admin/crear-usuario', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ nombre, email, password, rol, permisos, activo, restricciones })
        });
        const resData = await resp.json().catch(() => ({}));
        if (resp.ok && resData.ok) {
          createdUid = resData.uid || resData.localId;
        } else if (resData.error) {
          console.warn("Aviso del Worker:", resData.error);
        }
      } catch (workerErr) {
        console.warn("No se pudo invocar worker para crear usuario auth:", workerErr);
      }

      const finalUid = createdUid || email;
      const userDocData = {
        uid: finalUid,
        nombre,
        email,
        rol,
        activo,
        permisos,
        restricciones,
        fechaCreacion: new Date().toISOString(),
        ultimoAcceso: "Nunca"
      };

      await db.collection("usuarios").doc(finalUid).set(userDocData, { merge: true });
      await db.collection("usuarios").doc(email).set(userDocData, { merge: true });

      try {
        await auth.sendPasswordResetEmail(email, actionCodeSettings);
      } catch (mErr) {}

      await registrarLog("USUARIO_CREADO", `Usuario ${email} (${rol}) registrado exitosamente.`);
      await registrarAuditoria("MODIFICAR_PERMISOS_USUARIO", `Creación de usuario ${email} (${rol}) con asignación de permisos`, finalUid);
      mostrarAlertaCustom(`✅ ¡Usuario ${nombre} (${email}) registrado con éxito!`);
    } else {
      const userDocData = {
        nombre,
        email,
        rol,
        activo,
        permisos,
        restricciones
      };

      await db.collection("usuarios").doc(editUid).set(userDocData, { merge: true });
      await db.collection("usuarios").doc(email).set(userDocData, { merge: true });

      if (password && password.trim().length >= 6) {
        try {
          await auth.sendPasswordResetEmail(email, actionCodeSettings);
          mostrarAlertaCustom(`✅ ¡Datos del usuario actualizados! Se envió una solicitud de actualización de clave a ${email}.`);
        } catch (passErr) {}
      } else {
        mostrarAlertaCustom(`✅ ¡Permisos y datos de ${nombre} actualizados con éxito!`);
      }

      await registrarLog("USUARIO_ACTUALIZADO", `Usuario ${email} actualizado (${rol})`);
      await registrarAuditoria("MODIFICAR_PERMISOS_USUARIO", `Modificación de permisos/perfil del usuario ${email} (${rol})`, editUid);
    }

    cerrarModal('modalUsuarioPermisos');
    aplicarPermisosUI();
  } catch (err) {
    console.error("Error al guardar usuario:", err);
    mostrarAlertaCustom("❌ Error al guardar usuario: " + (err.message || err));
  }
  }, "Guardando Usuario...");
}

async function enviarClaveUsuario(email) {
  if (!confirm(`¿Enviar enlace de restablecimiento de contraseña a ${email}?`)) return;
  try {
    await auth.sendPasswordResetEmail(email, actionCodeSettings);
    alert(`📧 Se envió el correo de restablecimiento a ${email}`);
  } catch (e) {
    alert("Error al enviar correo: " + e.message);
  }
}

async function eliminarUsuario(id) {
  if (usuarioActualDoc.rol !== 'Admin') return alert("Solo administradores.");
  if (confirm(`¿Eliminar usuario ${id}?`)) {
    await db.collection("usuarios").doc(id).delete();
    await registrarLog("USUARIO_ELIMINADO", id);
  }
}

async function guardarRepuestoStock(e) {
  if (e) e.preventDefault();
  const nombre = document.getElementById('stockNombre').value.toUpperCase().trim();
  const cant = parseInt(document.getElementById('stockCantidad').value, 10) || 1;
  const costo = document.getElementById('stockCosto').value.replace(/\D/g, '') || 0;
  const categoria = document.getElementById('stockCategoria') ? document.getElementById('stockCategoria').value : 'Repuesto Nuevo';
  const ordenOrigen = document.getElementById('stockOrdenOrigen') ? document.getElementById('stockOrdenOrigen').value.trim() : '';
  const ubicacion = document.getElementById('stockUbicacion') ? document.getElementById('stockUbicacion').value.trim() : '';
  const notas = document.getElementById('stockNotas') ? document.getElementById('stockNotas').value.trim() : '';

  await db.collection("stock").add({
    nombre,
    cantidad: cant,
    costo,
    categoria,
    ordenOrigen,
    ubicacion,
    notas,
    fechaCreacionISO: obtenerFechaHoyLocal(),
    timestamp: Date.now()
  });

  await registrarLog("ALTA_STOCK", `${nombre} (${cant} un - ${categoria})`);
  e.target.reset();
}

async function editarStockPrompt(id) {
  const rep = (todosRepuestos || []).find(r => r.id === id);
  if (!rep) return;
  const nuevaCantStr = prompt(`Modificar cantidad en stock para ${rep.nombre}:`, rep.cantidad);
  if (nuevaCantStr === null) return;
  const nuevaCant = parseInt(nuevaCantStr, 10);
  if (isNaN(nuevaCant) || nuevaCant < 0) {
    alert("Cantidad no válida.");
    return;
  }
  const nuevasNotas = prompt(`Modificar comentarios / notas para ${rep.nombre}:`, rep.notas || '');
  if (nuevasNotas === null) return;

  const nuevaUbic = prompt(`Modificar ubicación física para ${rep.nombre}:`, rep.ubicacion || '');

  const updateObj = {
    cantidad: nuevaCant,
    notas: nuevasNotas.trim()
  };
  if (nuevaUbic !== null) updateObj.ubicacion = nuevaUbic.trim();

  try {
    await db.collection("stock").doc(id).update(updateObj);
    await registrarLog("EDITAR_STOCK", `${rep.nombre} -> Cant: ${nuevaCant}, Notas: ${nuevasNotas}`);
    if (typeof mostrarAlertaCustom === 'function') mostrarAlertaCustom("✅ Repuesto / Rezago actualizado.");
  } catch (err) {
    alert("Error al actualizar stock: " + err.message);
  }
}

async function eliminarStock(id) {
  if (usuarioActualDoc.rol !== 'Admin') return alert("Solo administradores.");
  if (confirm("¿Eliminar del inventario?")) {
    await db.collection("stock").doc(id).delete();
    await registrarLog("BAJA_STOCK", `Repuesto ID: ${id}`);
  }
}

// Canvas Touch & Pointer events for screen signature
window.addEventListener('DOMContentLoaded', () => {
  const fsCanvas = document.getElementById('fullscreenCanvas');
  if (!fsCanvas) return;
  let isDrawing = false;
  const fsCtx = fsCanvas.getContext('2d');

  function getPointerPos(e) {
    const r = fsCanvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: cx - r.left, y: cy - r.top };
  }

  fsCanvas.addEventListener('mousedown', (e) => { isDrawing = true; const p = getPointerPos(e); fsCtx.beginPath(); fsCtx.moveTo(p.x, p.y); });
  fsCanvas.addEventListener('mousemove', (e) => { if (!isDrawing) return; const p = getPointerPos(e); fsCtx.lineTo(p.x, p.y); fsCtx.stroke(); });
  window.addEventListener('mouseup', () => isDrawing = false);

  fsCanvas.addEventListener('touchstart', (e) => { isDrawing = true; const p = getPointerPos(e); fsCtx.beginPath(); fsCtx.moveTo(p.x, p.y); if (e.cancelable) e.preventDefault(); }, { passive: false });
  fsCanvas.addEventListener('touchmove', (e) => { if (!isDrawing) return; const p = getPointerPos(e); fsCtx.lineTo(p.x, p.y); fsCtx.stroke(); if (e.cancelable) e.preventDefault(); }, { passive: false });
  window.addEventListener('touchend', () => isDrawing = false);
});

function abrirModalIngreso(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  currentOrdenId = id;

  const elIngHeaderSub = document.getElementById('ingHeaderSub');
  const elIngDocBanner = document.getElementById('ingDocTypeBanner');
  const modUbicActual = orden.modalidadUbicacion || '';
  if (modUbicActual === 'Retirado en Domicilio - En Taller' || modUbicActual === 'En Domicilio - Pendiente de Retiro/Visita' || modUbicActual.startsWith('En Domicilio')) {
    if (elIngHeaderSub) elIngHeaderSub.innerText = 'CONSTANCIA DE RETIRO EN DOMICILIO';
    if (elIngDocBanner) elIngDocBanner.innerText = '📥 CONSTANCIA DE RETIRO EN DOMICILIO';
  } else {
    if (elIngHeaderSub) elIngHeaderSub.innerText = 'CONSTANCIA DE RECEPCIÓN EN TALLER';
    if (elIngDocBanner) elIngDocBanner.innerText = '📥 CONSTANCIA DE RECEPCIÓN EN TALLER';
  }

  document.getElementById('ingRepNum').innerText = `REPARACION Nº: ${orden.numeroReparacion}`;
  document.getElementById('ingFecha').innerText = orden.fecha;
  document.getElementById('ingNombre').innerText = `${orden.clienteNombre} (DNI: ${orden.clienteDni || '-'})`;
  document.getElementById('ingDni').innerText = orden.clienteDni || '-';
  
  const elDom = document.getElementById('ingDomicilio');
  if (elDom) {
    const domCompleto = obtenerDireccionCompleta(orden);
    const domMaps = obtenerDireccionMaps(orden);
    if (domCompleto && domCompleto !== '-') {
      elDom.innerHTML = `${meEsc(domCompleto)} <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(domMaps)}" target="_blank" style="background:#ea4335; color:white; padding:2px 8px; border-radius:4px; font-size:0.75rem; text-decoration:none; font-weight:600; margin-left:6px; display:inline-flex; align-items:center; gap:2px;">🗺️ Abrir en Google Maps</a>`;
    } else {
      elDom.innerText = '-';
    }
  }

  const elTel = document.getElementById('ingTel');
  if (elTel) {
    const cleanTel = (orden.clienteTel && orden.clienteTel !== '-') ? orden.clienteTel.replace(/\D/g, '') : '';
    if (cleanTel) {
      const waNum = cleanTel.startsWith('54') ? cleanTel : ('549' + cleanTel.replace(/^0+/, ''));
      elTel.innerHTML = `${meEsc(orden.clienteTel)} 
        <a href="tel:${cleanTel}" style="background:#0284c7; color:white; padding:2px 8px; border-radius:4px; font-size:0.75rem; text-decoration:none; font-weight:600; margin-left:6px; display:inline-flex; align-items:center; gap:2px;">📞 Llamar</a>
        <a href="https://wa.me/${waNum}" target="_blank" style="background:#22c55e; color:white; padding:2px 8px; border-radius:4px; font-size:0.75rem; text-decoration:none; font-weight:600; margin-left:4px; display:inline-flex; align-items:center; gap:2px;">💬 WhatsApp</a>`;
    } else {
      elTel.innerText = orden.clienteTel || '-';
    }
  }

  const elEmail = document.getElementById('ingEmail');
  if (elEmail) {
    elEmail.innerText = orden.emailCliente || orden.email || orden.clienteEmail || '-';
  }

  document.getElementById('ingClase').innerText = orden.equipoClase || '-';
  document.getElementById('ingMarcaModelo').innerText = `${orden.equipoMarca} ${orden.equipoModelo}`;
  document.getElementById('ingSerie').innerText = orden.equipoSerie || '-';
  document.getElementById('ingAccesorios').innerText = orden.accesorios || '-';
  document.getElementById('ingFalla').innerText = orden.fallaDeclarada || '-';

  const fotosWrap = document.getElementById('remitoIngresoFotosWrap');
  const fotosCont = document.getElementById('remitoIngresoFotos');
  if (fotosWrap && fotosCont) {
    fotosCont.innerHTML = '';
    if (orden.fotosEvidencia && orden.fotosEvidencia.length > 0) {
      orden.fotosEvidencia.forEach((src, idx) => {
        const card = document.createElement('div');
        card.className = 'photo-thumb-card';
        card.onclick = () => abrirLightbox(orden.fotosEvidencia, idx);
        card.title = 'Clic para ver en pantalla completa';
        card.innerHTML = `
          <img src="${src}" alt="Evidencia ${idx + 1}">
          <div class="photo-zoom-badge">🔍 Ampliar</div>
        `;
        fotosCont.appendChild(card);
      });
      fotosWrap.style.display = 'block';
    } else {
      fotosWrap.style.display = 'none';
    }
  }

  firmaActualDataUrl = orden.firmaData || "";
  actualizarEstampaFirmaEnRemito('INGRESO');

  const elBannerCliIng = document.getElementById('ingBannerCliente');
  if (elBannerCliIng) elBannerCliIng.innerText = (orden.clienteNombre || 'SIN NOMBRE').toUpperCase();
  const elBannerEqIng = document.getElementById('ingBannerEquipo');
  if (elBannerEqIng) elBannerEqIng.innerText = `${orden.equipoClase || ''} ${orden.equipoMarca || ''} ${orden.equipoModelo || ''}`.trim().toUpperCase();

  document.getElementById('remitoIngresoModal').style.display = 'flex';
}

function abrirModalSalida(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;

  const presMontoVal = Number(orden.cobroMonto || orden.presupuesto) || 0;
  const estUpper = String(orden.estado || '').toUpperCase().trim();
  const esInicialODeminado = presMontoVal <= 0 || 
    estUpper.includes('PEND. CONTACTO') || 
    estUpper.includes('PEND. COTIZ') || 
    estUpper.includes('COTIZACIÓN DEMORADA') ||
    estUpper.includes('COTIZACION DEMORADA') ||
    estUpper.includes('PEND. APROBA');

  if (esInicialODeminado) {
    let motivo = 'la orden no tiene presupuesto cargado o está en etapa de cotización/aprobación';
    if (presMontoVal <= 0) motivo = 'la orden no tiene presupuesto cargado';
    else if (estUpper.includes('PEND. CONTACTO') || estUpper.includes('PEND. COTIZ')) motivo = 'la orden está en etapa de cotización inicial';
    else if (estUpper.includes('PEND. APROBA')) motivo = 'la orden está pendiente de aprobación';
    if (typeof mostrarAlertaCustom === 'function') {
      mostrarAlertaCustom(`⚠️ No se puede generar Remito Salida: ${motivo}.`);
    } else {
      alert(`⚠️ No se puede generar Remito Salida: ${motivo}.`);
    }
    return;
  }

  currentOrdenId = id;

  document.getElementById('salidaRepNum').innerText = `REPARACION Nº: ${orden.numeroReparacion}`;
  
  const fechaEntregaGuardada = orden.fechaEntrega || orden.fechaEntregaISO || orden.fechaSalida;
  const fechaSalidaDisplay = fechaEntregaGuardada ? formatearFechaVisual(fechaEntregaGuardada) : formatearFechaVisual(obtenerFechaHoyLocal());
  const elemFecha = document.getElementById('salidaFecha');
  if (elemFecha) elemFecha.innerText = fechaSalidaDisplay;

  document.getElementById('salidaNombre').innerText = `${orden.clienteNombre} (Retira: ${orden.quienRetira || orden.clienteNombre})`;
  const elemDni = document.getElementById('salidaDni');
  if (elemDni) elemDni.innerText = orden.clienteDni || '-';
  const elemEquipo = document.getElementById('salidaEquipo');
  if (elemEquipo) elemEquipo.innerText = `${orden.equipoClase} ${orden.equipoMarca} (${orden.equipoModelo})`;
  const elemDet = document.getElementById('salidaDetalle');
  if (elemDet) elemDet.innerText = (orden.diagDetalle || "Diagnóstico finalizado.").toUpperCase();
  document.getElementById('salidaTotal').innerText = `$ ${formatearNumero(orden.cobroMonto || orden.presupuesto || 0)}`;

  const nomSeg = String(orden.numCompaniaSeguro || orden.aseguradora || orden.companiaSeguro || '').trim();
  const hasSegNombre = nomSeg && nomSeg !== '-' && nomSeg.toUpperCase() !== 'PARTICULAR' && nomSeg.toUpperCase() !== 'VACÍA' && nomSeg.toUpperCase() !== 'VACIA';
  const polizaVal = String(orden.numPoliza || orden.siniestro || orden.numSiniestro || orden.poliza || orden.numeroSiniestro || '').trim();
  const hasPoliza = polizaVal && polizaVal !== '-' && polizaVal.toUpperCase() !== 'S/D';
  const isSeguro = orden.esSeguro === true || hasSegNombre || hasPoliza || orden.cubiertoPorAseguradora === true || (typeof esOrdenSeguro === 'function' && esOrdenSeguro(orden));

  const secCobro = document.getElementById('salidaSeccionTrabajoCobro');
  const secSeg = document.getElementById('salidaSeccionSeguro');

  const esSinReparar = (typeof esOrdenSinReparar === 'function') ? esOrdenSinReparar(orden) : (orden.esReparado === false);
  const estadoBadge = esSinReparar ? '(VERIFICADO)' : '(REPARADO)';

  const elTitFirma = document.getElementById('salidaTituloFirma');
  const elAclFirma = document.getElementById('salidaAclaracionFirma');

  if (isSeguro) {
    if (secCobro) secCobro.style.display = 'none';
    if (secSeg) {
      secSeg.style.display = 'block';
      const elSegHom = document.getElementById('salidaSeguroDetalleHomologado');
      const horaStr = orden.horaEntrega || new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
      const dirCompleta = typeof obtenerDireccionCompleta === 'function' ? obtenerDireccionCompleta(orden) : (orden.clienteDireccion || orden.clienteDom || '-');
      const telStr = orden.clienteTel || orden.clienteTelefono || '-';
      const segNombreStr = (nomSeg || 'SEGURO').toUpperCase();
      const polizaValStr = (polizaVal || 'S/D').toUpperCase();
      const titularDniStr = `${(orden.quienRetira || orden.clienteNombre || '-').toUpperCase()} (DNI: ${orden.clienteDni || '-'})`;
      const equipoStr = `${orden.equipoClase || ''} ${orden.equipoMarca || ''} (${orden.equipoModelo || ''}) ${estadoBadge}`.trim();

      if (elSegHom) {
        elSegHom.innerHTML = `
          <p style="margin:0 0 0.25rem 0;"><strong>🏢 COMPAÑÍA DE SEGUROS:</strong> ${segNombreStr}</p>
          <p style="margin:0 0 0.25rem 0;"><strong>📋 N° DE SINIESTRO / PÓLIZA:</strong> ${polizaValStr}</p>
          <p style="margin:0 0 0.25rem 0;"><strong>👤 TITULAR QUE RETIRA:</strong> ${titularDniStr}</p>
          <p style="margin:0 0 0.25rem 0;"><strong>📍 DIRECCIÓN Y TELÉFONO:</strong> ${dirCompleta} | TEL: ${telStr}</p>
          <p style="margin:0 0 0.25rem 0;"><strong>📅 FECHA Y HORA DE ENTREGA:</strong> ${fechaSalidaDisplay} - ${horaStr} hs</p>
          <p style="margin:0 0 0.25rem 0;"><strong>📱 EQUIPO ENTREGADO:</strong> ${equipoStr}</p>
          <div style="margin-top:0.4rem; padding-top:0.4rem; border-top:1px dashed #cbd5e1; font-weight:700; color:#1e293b;">
            <div>🛡️ Franquicia a pagar por el asegurado: $ 0,00</div>
            <div>💵 Importe a abonar por el cliente: $ 0,00 + IVA</div>
          </div>
        `;
      }
    }
    const boxCond = document.getElementById('salidaBoxCondicional');
    if (boxCond) {
      boxCond.style.display = 'block';
      boxCond.style.background = "#eff6ff";
      boxCond.style.border = "1.5px solid #bfdbfe";
      boxCond.style.color = "#1e3a8a";
      boxCond.innerHTML = `<strong>📜 CLÁUSULA LEGAL DE CONFORMIDAD Y EXONERACIÓN:</strong><br>Por la presente expreso mi plena conformidad con la entrega y el funcionamiento del artículo consignado en esta orden, cuya prestación se efectuó en tiempo y forma. Consecuentemente, declaro no tener nada más que reclamar al respecto, desistiendo y/o renunciando a toda denuncia, reclamo y/o acción contra la Compañía de Seguros y/o contra el taller interviniente en relación al siniestro individualizado.`;
    }
    if (elTitFirma) elTitFirma.innerText = "FIRMA DE CONFORMIDAD DE RETIRO DEL TITULAR:";
    if (elAclFirma) elAclFirma.innerText = `Aclaración: ${(orden.quienRetira || orden.clienteNombre || '').toUpperCase()} — DNI: ${orden.clienteDni || '-'}`;
  } else {
    if (secCobro) secCobro.style.display = 'block';
    if (secSeg) secSeg.style.display = 'none';
    if (elTitFirma) elTitFirma.innerText = "Firma Conformidad de Retiro del Cliente:";
    if (elAclFirma) elAclFirma.innerText = "";

    const estadoUpper = String(orden.estado || '').toUpperCase();
    const respUpper = String(orden.respuestaPresupuesto || orden.presupuestoEstado || orden.resultadoPresupuesto || '').toUpperCase();
    const presMonto = parseFloat(orden.cobroMonto || orden.presupuesto || 0);
    const esGarantia = orden.garantia === true || orden.esGarantia === true || String(orden.tipoServicio || '').toUpperCase().includes('GARANTIA') || String(orden.tipoServicio || '').toUpperCase().includes('GARANTÍA');

    const esEstadoAprobadoOReparado = ['ENTREGADO', 'PEND. ENTREGA', 'REPARADO', 'APROBADO', 'APROBADA', 'PEND. REPARACION', 'EN REPARACION'].includes(estadoUpper) || estadoUpper.includes('ENTREGA') || estadoUpper.includes('REPARAD') || estadoUpper.includes('APROBAD');

    const esRechazoExplicito = estadoUpper === 'RECHAZADA' || estadoUpper === 'NO APROBADA' ||
      respUpper === 'RECHAZADA' || respUpper === 'NO APROBADA' ||
      estadoUpper.includes('RECHAZ') || estadoUpper.includes('NO APROBAD') ||
      respUpper.includes('RECHAZ') || respUpper.includes('NO APROBAD') ||
      (!esEstadoAprobadoOReparado && presMonto <= 0 && !esGarantia);

    const boxCond = document.getElementById('salidaBoxCondicional');
    if (boxCond) {
      boxCond.style.display = 'block';
      if (esRechazoExplicito) {
        boxCond.style.background = "#fff7ed";
        boxCond.style.border = "1.5px solid #f97316";
        boxCond.style.color = "#c2410c";
        boxCond.innerHTML = `<strong>⚠️ RETIRO SIN REPARAR:</strong> Se devuelve en el mismo estado de ingreso por presupuesto no aceptado.`;
      } else {
        boxCond.style.background = "#f0fdf4";
        boxCond.style.border = "1.5px solid #22c55e";
        boxCond.style.color = "#15803d";
        const clausula = (typeof configTaller !== 'undefined' && configTaller.clausulaSalida) ? configTaller.clausulaSalida : "Ezequiel Service otorga una garantía legal de 90 DÍAS CORRIDOS sobre la mano de obra y componentes reemplazados.";
        boxCond.innerHTML = `<strong>🛡️ GARANTÍA ESCRITA:</strong> ${clausula}`;
      }
    }
  }

  firmaSalidaActualDataUrl = orden.firmaSalidaData || orden.firmaData || "";
  actualizarEstampaFirmaEnRemito('SALIDA');

  const elBannerCliSal = document.getElementById('salidaBannerCliente');
  if (elBannerCliSal) elBannerCliSal.innerText = (orden.clienteNombre || 'SIN NOMBRE').toUpperCase();
  const elBannerEqSal = document.getElementById('salidaBannerEquipo');
  if (elBannerEqSal) elBannerEqSal.innerText = `${orden.equipoClase || ''} ${orden.equipoMarca || ''} ${orden.equipoModelo || ''}`.trim().toUpperCase();

  document.getElementById('remitoSalidaModal').style.display = 'flex';
}

function enviarRemitoDigitalWhatsApp(tipo) {
  const orden = todasesOrdenes.find(o => o.id === currentOrdenId);
  if (!orden) {
    alert("No se encontró la información del remito actual.");
    return;
  }

  if (tipo === 'INGRESO') {
    autoActualizarModalidadIngreso(currentOrdenId);
  }

  const rawTel = orden.clienteTel || '';
  let cleanTel = rawTel.replace(/\D/g, '');

  if (!cleanTel) {
    alert("El cliente no posee un número de teléfono registrado.");
    return;
  }

  if (!cleanTel.startsWith('549')) {
    if (cleanTel.startsWith('54')) {
      cleanTel = '549' + cleanTel.slice(2);
    } else {
      if (cleanTel.startsWith('0')) {
        cleanTel = cleanTel.replace(/^0+/, '');
      }
      cleanTel = '549' + cleanTel;
    }
  }

  if (orden) {
    publicarSeguimiento(orden);
  }

  const baseUrl = (window.location.origin && window.location.origin !== 'null') 
    ? window.location.origin 
    : 'https://ezequielservice.com';
  const link = `${baseUrl}/comprobante.html?id=${orden.id}&tipo=${tipo}`;

  const clienteNombre = (orden.clienteNombre || '').toUpperCase();
  const numOrden = orden.numeroReparacion || orden.id;
  const equipoStr = [orden.equipoClase, orden.equipoMarca, orden.equipoModelo]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();

  let msg = `\u{00A1}Hola ${clienteNombre}! Te adjuntamos tu comprobante de ${tipo} de Ezequiel Service (Orden N° ${numOrden}):\n`;
  if (equipoStr) {
    msg += `\u{1F4F1} Equipo: ${equipoStr}\n`;
  }
  if (tipo === 'INGRESO' && orden.fallaDeclarada) {
    msg += `\u{1F527} Falla: ${(orden.fallaDeclarada || '').toUpperCase()}\n`;
  } else if (tipo === 'SALIDA') {
    const nomSeg = (orden.numCompaniaSeguro || orden.aseguradora || orden.companiaSeguro || '').trim();
    const hasSegNombre = nomSeg && nomSeg !== '-' && nomSeg.toUpperCase() !== 'PARTICULAR' && nomSeg.toUpperCase() !== 'VACÍA' && nomSeg.toUpperCase() !== 'VACIA';
    const polizaVal = (orden.numPoliza || orden.siniestro || orden.numSiniestro || orden.poliza || orden.numeroSiniestro || '').trim();
    const hasPoliza = polizaVal && polizaVal !== '-' && polizaVal.toUpperCase() !== 'S/D';
    const isSeg = orden.esSeguro === true || hasSegNombre || hasPoliza || orden.cubiertoPorAseguradora === true || (typeof esOrdenSeguro === 'function' && esOrdenSeguro(orden));

    if (isSeg) {
      msg += `\u{1F6E1}\u{FE0F} Cobertura: Equipo verificado y entregado - Gestión tramitada a través de su Compañía de Seguros\n`;
    } else {
      const det = orden.diagDetalle || orden.diagnosticoTecnico || orden.detalleTecnico || '';
      if (det) msg += `\u{1F4CB} Detalle: ${det.toUpperCase()}\n`;
      const tot = orden.cobroMonto || orden.presupuesto;
      if (tot) msg += `\u{1F4B0} Total: $${tot}\n`;
    }
  }
  msg += `\u{1F4C4} Comprobante Digital: ${link}`;

  window.open(`https://wa.me/${cleanTel}?text=${encodeURIComponent(msg)}`, '_blank');
}

async function abrirComprobanteImprimir(tipo) {
  if (!currentOrdenId) {
    alert("No se encontró la información del remito actual.");
    return;
  }
  if (tipo === 'INGRESO') {
    autoActualizarModalidadIngreso(currentOrdenId);
  }
  const orden = todasesOrdenes.find(o => o.id === currentOrdenId);
  if (orden) {
    await publicarSeguimiento(orden);
  }
  const url = `comprobante.html?id=${currentOrdenId}&tipo=${tipo}&autoprint=1`;
  window.open(url, '_blank');
}




async function confirmarEntregaYCobro() {
  if (!ordenEnEntrega) return;
  const btn = document.getElementById('btnConfirmarEntregaCobro');
  const elemMonto = document.getElementById('entregaMontoInput') || document.getElementById('entregaMontoCobrado');
  const elemLimpio = elemMonto ? elemMonto.value.replace(/\D/g, '') : '0';
  const montoCobrado = parseFloat(elemLimpio) || 0;
  const elemQuien = document.getElementById('entregaRetiraNombre') || document.getElementById('entregaQuienRetira');
  const quienRetira = elemQuien ? elemQuien.value.trim().toUpperCase() : '';

  if (!quienRetira) return mostrarAlertaCustom("Por favor complete el nombre de la persona que retira.");

  const isSeg = esOrdenSeguro(ordenEnEntrega);
  const hoyStr = new Date().toLocaleDateString('es-AR');
  const hoyISO = obtenerFechaHoyLocal();

  const chkArca = document.getElementById('chkEntregarSinFacturaArca');
  let esPendFacturaArca = chkArca ? chkArca.checked : false;

  const fFact = document.getElementById('entregaFacturaNumero');
  const facturaNumeroIngresada = fFact ? fFact.value.trim().toUpperCase() : '';
  const tieneFacturaIngresada = facturaNumeroIngresada !== '' && facturaNumeroIngresada !== 'PENDIENTE' && facturaNumeroIngresada !== '-';

  if (tieneFacturaIngresada) {
    esPendFacturaArca = false;
  }

  if (isSeg && !esPendFacturaArca && !tieneFacturaIngresada) {
    if (!facturaNumeroIngresada) {
      return mostrarAlertaCustom("Por favor ingrese el N° de Factura para el cobro del Seguro o marque 'Entregar ahora (Facturar ARCA después)'.");
    }
  }

  return ejecutarConCarga(btn, async () => {
    const nuevaUbicacion = verificarYActualizarUbicacionSiCorresponde(ordenEnEntrega, 'Entregado');

    const datosUpdate = {
      estado: 'Entregado',
      ubicacion: 'ENTREGADO AL CLIENTE',
      modalidadUbicacion: 'ENTREGADO AL CLIENTE',
      cobroMonto: montoCobrado,
      quienRetira: quienRetira,
      fechaEntrega: hoyStr,
      fechaEntregaISO: hoyISO,
      timestampOrden: Date.now(),
      createdAtMs: Date.now(),
      cobroTimestamp: Date.now(),
      cobroUsuario: usuarioActualDoc.nombre || usuarioActualDoc.email,
      pendienteFacturaArca: esPendFacturaArca
    };
    if (ordenEnEntrega.modalidadIngreso !== undefined || ordenEnEntrega.modalidadIngreso) {
      datosUpdate.modalidadIngreso = 'ENTREGADO AL CLIENTE';
      ordenEnEntrega.modalidadIngreso = 'ENTREGADO AL CLIENTE';
    }
    ordenEnEntrega.ubicacion = 'ENTREGADO AL CLIENTE';
    ordenEnEntrega.modalidadUbicacion = 'ENTREGADO AL CLIENTE';

    if (isSeg) {
      const fFact = document.getElementById('entregaFacturaNumero');
      const fEnvio = document.getElementById('entregaFechaEnvio');
      const fVenc = document.getElementById('entregaFechaVencimiento');

      const facturaNumero = fFact ? fFact.value.trim().toUpperCase() : '';
      const fechaEnvio = fEnvio ? fEnvio.value : hoyISO;
      const fechaVencimiento = fVenc && fVenc.value ? fVenc.value : sumarDiasISO(fechaEnvio, 10);

      datosUpdate.esSeguro = true;
      datosUpdate.estadoSeguro = (facturaNumero && facturaNumero !== 'PENDIENTE' && facturaNumero !== '-') ? 'Facturado' : 'Pendiente de Facturar';
      datosUpdate.facturaNumero = facturaNumero;
      datosUpdate.facturaFechaEmision = fechaEnvio;
      datosUpdate.fechaEnvioFactura = fechaEnvio;
      datosUpdate.facturaVencimiento = fechaVencimiento;
      datosUpdate.fechaVencimientoFactura = fechaVencimiento;
      datosUpdate.cobroMetodo = 'Aseguradora (Pendiente)';
    } else {
      const metodoPago = document.getElementById('entregaMetodoPago') ? document.getElementById('entregaMetodoPago').value : 'Efectivo';
      datosUpdate.cobroMetodo = metodoPago;
    }

    await db.collection("ordenes").doc(ordenEnEntrega.id).update(datosUpdate);

    if (typeof todasesOrdenes !== 'undefined' && Array.isArray(todasesOrdenes)) {
      const ordLocal = todasesOrdenes.find(o => o.id === ordenEnEntrega.id);
      if (ordLocal) Object.assign(ordLocal, datosUpdate);
    }

    if (typeof renderSeccionAseguradoras === 'function') {
      renderSeccionAseguradoras();
    }

    const snap = await db.collection("ordenes").doc(ordenEnEntrega.id).get();
    if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });

    if (isSeg) {
      await registrarLog("ENTREGA_SEGURO", `Orden N° ${ordenEnEntrega.numeroReparacion} entregada a ${quienRetira}. Registrada en Cobros Aseguradoras (Estado: ${datosUpdate.estadoSeguro}, Factura N° ${datosUpdate.facturaNumero})`);
    } else {
      await registrarLog("ENTREGA_Y_COBRO", `Orden N° ${ordenEnEntrega.numeroReparacion} entregada a ${quienRetira}. Cobrado: $${montoCobrado} (${datosUpdate.cobroMetodo})`);
    }

    cerrarModal('entregaCobroModal');
    abrirModalSalida(ordenEnEntrega.id);
  }, "Entregando y Cobrando...");
}

async function eliminarOrden(id) {
  const esAdmin = (usuarioActualDoc.rol || '').toUpperCase() === 'ADMIN' || usuarioActualDoc.rol === 'Admin';
  if (!esAdmin) {
    alert("⚠️ Acceso denegado: Solo el Administrador puede enviar órdenes a la papelera.");
    return false;
  }

  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return false;

  const confirmacion = confirm(`¿Seguro que deseas enviar la orden N° ${orden.numeroReparacion || id} a la Papelera?`);
  if (!confirmacion) return false;

  try {
    const usuarioActual = usuarioActualDoc.nombre || usuarioActualDoc.email || 'ADMIN';
    const fechaElim = new Date().toISOString();

    await db.collection('ordenes').doc(id).update({
      eliminado: true,
      fechaEliminado: fechaElim,
      eliminadoPor: usuarioActual
    });

    await db.collection('logs_auditoria').add({
      accion: "ORDEN_ENVIADA_PAPELERA",
      ordenId: id,
      numeroReparacion: orden ? (orden.numeroReparacion || '') : '',
      clienteNombre: orden ? (orden.clienteNombre || '') : '',
      clienteDni: orden ? (orden.clienteDni || '') : '',
      eliminadoPor: usuarioActual,
      usuarioEmail: usuarioActualDoc.email || '',
      usuarioNombre: usuarioActualDoc.nombre || '',
      rol: usuarioActualDoc.rol || 'Admin',
      fechaHora: new Date().toLocaleString('es-AR'),
      timestamp: firebase.firestore.FieldValue.serverTimestamp()
    });

    if (typeof registrarLog === 'function') {
      await registrarLog("ORDEN_ENVIADA_PAPELERA", `Orden N° ${orden ? orden.numeroReparacion : id} enviada a la papelera por ${usuarioActual}`);
    }
    await registrarAuditoria("ELIMINAR_ORDEN", `Orden N° ${orden ? orden.numeroReparacion : id} enviada a la papelera`, id);

    alert("✅ Orden enviada a la Papelera.");
    return true;
  } catch (error) {
    console.error("Error al enviar la orden a la papelera:", error);
    alert("❌ Error al enviar la orden a la papelera: " + error.message);
    return false;
  }
}

async function eliminarOrdenDesdeModal() {
  const editId = document.getElementById('editDocId')?.value;
  if (!editId) return;
  const ok = await eliminarOrden(editId);
  if (ok) {
    cerrarModal('formModal');
  }
}

function renderPapeleraOrdenes() {
  const tbody = document.getElementById('papeleraTableBody');
  if (!tbody) return;

  const eliminadas = todasesOrdenes.filter(o => o.eliminado === true);

  if (eliminadas.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #64748b; padding: 1rem;">No hay órdenes en la papelera.</td></tr>';
    return;
  }

  let html = '';
  eliminadas.forEach(o => {
    const safeId = meEsc(o.id);
    const safeNum = meEsc(o.numeroReparacion || '-');
    const safeFecha = meEsc(o.fecha || '-');
    const safeCliente = meEsc((o.clienteNombre || 'SIN NOMBRE').toUpperCase());
    const safeEquipo = meEsc(((o.equipoClase || '') + ' ' + (o.equipoMarca || '') + ' ' + (o.equipoModelo || '')).trim().toUpperCase() || '-');
    
    let infoEliminacion = '-';
    if (o.eliminadoPor || o.fechaEliminado) {
      const fechaElim = o.fechaEliminado ? new Date(o.fechaEliminado).toLocaleString('es-AR') : '';
      infoEliminacion = `<small><b>${meEsc(o.eliminadoPor || 'ADMIN')}</b><br>${fechaElim}</small>`;
    }

    html += `
      <tr>
        <td><strong>#${safeNum}</strong></td>
        <td>${safeFecha}</td>
        <td>${safeCliente}</td>
        <td>${safeEquipo}</td>
        <td>${infoEliminacion}</td>
        <td style="text-align: center;">
          <button type="button" class="btn-secondary" style="background: #10b981; color: white; padding: 0.35rem 0.65rem; font-size: 0.8rem;" onclick="restaurarOrden('${safeId}')" title="Restaurar orden a la lista activa">
            🔄 Restaurar Orden
          </button>
        </td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

async function restaurarOrden(id) {
  const esAdmin = (usuarioActualDoc.rol || '').toUpperCase() === 'ADMIN' || usuarioActualDoc.rol === 'Admin';
  if (!esAdmin) {
    alert("⚠️ Acceso denegado: Solo los administradores pueden restaurar órdenes.");
    return;
  }

  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;

  const confirmacion = confirm(`¿Deseas restaurar la orden N° ${orden.numeroReparacion || id}?`);
  if (!confirmacion) return;

  try {
    const usuarioActual = usuarioActualDoc.nombre || usuarioActualDoc.email || 'ADMIN';
    await db.collection("ordenes").doc(id).update({
      eliminado: false,
      fechaRestaurado: new Date().toISOString(),
      restauradoPor: usuarioActual
    });

    if (typeof registrarLog === 'function') {
      await registrarLog("ORDEN_RESTAURADA", `Orden N° ${orden.numeroReparacion || id} restaurada por ${usuarioActual}`);
    }

    alert("✅ Orden restaurada con éxito.");
  } catch (error) {
    console.error("Error al restaurar la orden:", error);
    alert("❌ Error al restaurar la orden: " + error.message);
  }
}

// Global scope window assignments
window.toggleMenuMobile = toggleMenuMobile;
window.toggleMobileMenu = toggleMobileMenu;
window.eliminarOrden = eliminarOrden;
window.eliminarOrdenDesdeModal = eliminarOrdenDesdeModal;
window.restaurarOrden = restaurarOrden;
window.renderPapeleraOrdenes = renderPapeleraOrdenes;
window.cerrarModal = cerrarModal;
window.cambiarTab = cambiarTab;
window.iniciarSesion = iniciarSesion;
window.recuperarClave = recuperarClave;
window.cerrarSesion = cerrarSesion;
window.actualizarInterfazPerfil = actualizarInterfazPerfil;
window.abrirModalEditarPerfil = abrirModalEditarPerfil;
window.guardarPerfilUsuario = guardarPerfilUsuario;

window.ordenarPorColumna = ordenarPorColumna;
window.renderTabla = renderTabla;
window.calcularDiasTranscurridos = calcularDiasTranscurridos;
window.filtrarOrdenes = filtrarOrdenes;
window.cambiarPagina = cambiarPagina;
window.cambiarFiltroBusqueda = cambiarFiltroBusqueda;
window.cambiarFiltroEstado = cambiarFiltroEstado;
window.cambiarCantidadPorPagina = cambiarCantidadPorPagina;
window.filtrarVistaCalleRuta = filtrarVistaCalleRuta;
window.filtrarPorEstadoDashboard = filtrarPorEstadoDashboard;
window.exportarOrdenesExcel = exportarOrdenesExcel;
window.obtenerBadgeEstado = obtenerBadgeEstado;
window.obtenerDireccionCompleta = obtenerDireccionCompleta;
window.obtenerDireccionMaps = obtenerDireccionMaps;

window.normalizarAseguradora = normalizarAseguradora;
window.obtenerNombreLegibleAseguradora = obtenerNombreLegibleAseguradora;
window.seleccionarOpcionAseguradora = seleccionarOpcionAseguradora;

window.abrirModalFormulario = abrirModalFormulario;
window.buscarClientePorDni = buscarClientePorDni;
window.toggleBoxSeguro = toggleBoxSeguro;
window.procesarFotosSeleccionadas = procesarFotosSeleccionadas;
window.eliminarFotoEvidencia = eliminarFotoEvidencia;
window.guardarOrden = guardarOrden;
window.cargarParaEditar = cargarParaEditar;
window.irACotizar = irACotizar;

window.abrirModalResolucion = abrirModalResolucion;
window.toggleDestinoRechazo = toggleDestinoRechazo;
window.confirmarResolucionPresupuesto = confirmarResolucionPresupuesto;
window.confirmarIniciarReparacion = confirmarIniciarReparacion;
window.confirmarMarcarReparado = confirmarMarcarReparado;
window.abrirModalEntregaCobro = abrirModalEntregaCobro;
window.confirmarEntregaYCobro = confirmarEntregaYCobro;

window.abrirAdminCorregirEstado = abrirAdminCorregirEstado;
window.abrirModalAdminEstado = abrirAdminCorregirEstado;
window.confirmarCambioAdminEstado = confirmarCambioAdminEstado;

window.esEstadoCierre = esEstadoCierre;
window.abrirModalIngreso = abrirModalIngreso;
window.abrirModalSalida = abrirModalSalida;
window.abrirComprobanteImprimir = abrirComprobanteImprimir;
window.enviarRemitoDigitalWhatsApp = enviarRemitoDigitalWhatsApp;
window.limpiarFirmaRemito = limpiarFirmaRemito;
window.abrirEtiquetaQR = abrirEtiquetaQR;
window.verHistorialClienteModal = verHistorialClienteModal;
window.imprimirElementoDirecto = imprimirElementoDirecto;

window.abrirImportadorSiniestros = abrirModalImportador;
window.abrirModalImportador = abrirModalImportador;
window.procesarTextoImportado = procesarTextoImportado;

window.poblardesplegables = poblardesplegables;
window.cargarDatosEnDiagnostico = cargarDatosEnDiagnostico;
window.sincronizarOpcionesEvaluacion = sincronizarOpcionesEvaluacion;
window.onEvaluacionSiniestroChange = onEvaluacionSiniestroChange;
window.actualizarTextoBotonGuardarDiagnostico = actualizarTextoBotonGuardarDiagnostico;
window.calcularTotalPresupuesto = calcularTotalPresupuesto;
window.guardarDiagnosticoTecnico = guardarDiagnosticoTecnico;
window.subirFotosDiagnostico = subirFotosDiagnostico;
window.copiarInformeClaims = copiarInformeClaims;
window.coordinarVisitaWhatsApp = coordinarVisitaWhatsApp;
window.abrirWhatsAppContextual = abrirWhatsAppContextual;
window.obtenerBotonWhatsAppContextual = obtenerBotonWhatsAppContextual;
window.actualizarConteosDashboard = actualizarConteosDashboard;
window.actualizarTarjetasSeleccionadas = actualizarTarjetasSeleccionadas;
window.actualizarEtiquetaPresupuestoAseguradora = actualizarEtiquetaPresupuestoAseguradora;
window.cargarDatosAseguradora = cargarDatosAseguradora;
window.generarInformeAseguradora = generarInformeAseguradora;
window.imprimirInformePDF = imprimirInformePDF;
window.abrirModalFacturarSeguro = abrirModalFacturarSeguro;
window.calcularVencimientoFacturaModal = calcularVencimientoFacturaModal;
window.confirmarFacturaSeguroModal = confirmarFacturaSeguroModal;

window.establecerRangoCaja = establecerRangoCaja;
window.actualizarCajaYMetricas = actualizarCajaYMetricas;
window.inicializarMapaMetricas = inicializarMapaMetricas;
window.filtrarTablaMetricas = filtrarTablaMetricas;
window.inicializarMapaCoberturaMetricas = inicializarMapaCoberturaMetricas;
window.actualizarMetricasNegocio = actualizarMetricasNegocio;
window.GOOGLE_MAPS_API_KEY = GOOGLE_MAPS_API_KEY;
window.cambiarSubtabMetricas = cambiarSubtabMetricas;
window.inicializarModuloRutas = inicializarModuloRutas;
window.cargarOrdenesRuta = cargarOrdenesRuta;
window.renderizarModuloRuta = renderizarModuloRuta;
window.optimizarRutaGoogle = optimizarRutaGoogle;
window.abrirRutaEnGoogleMaps = abrirRutaEnGoogleMaps;
window.agregarOrdenARutaSeleccionada = agregarOrdenARutaSeleccionada;
window.guardarFranjaOrdenRuta = guardarHorariosOrdenRuta;
window.guardarHorariosOrdenRuta = guardarHorariosOrdenRuta;
window.ajustarUbicacionEnMapa = ajustarUbicacionEnMapa;
window.guardarUbicacionManual = guardarUbicacionManual;
window.cancelarAjusteUbicacion = cancelarAjusteUbicacion;
window.initAutocompleteModalOrden = initAutocompleteModalOrden;
window.actualizarIndicadorUbicacionModalOrden = actualizarIndicadorUbicacionModalOrden;
window.buscarDireccionEnMapaModalOrden = buscarDireccionEnMapaModalOrden;
window.toggleMiniMapaModalOrden = toggleMiniMapaModalOrden;
window.desplegarMiniMapaModalOrden = desplegarMiniMapaModalOrden;
window.guardarConfigRutaGlobal = guardarConfigRutaGlobal;
window.toggleConfigRutaMovil = toggleConfigRutaMovil;
window.toggleStopCardDetail = toggleStopCardDetail;
window.establecerHoraSalidaAhora = establecerHoraSalidaAhora;
window.guardarPrioridadOrdenRuta = guardarPrioridadOrdenRuta;
window.copiarSalidaALlegada = copiarSalidaALlegada;
window.toggleTraficoLayer = toggleTraficoLayer;
window.abrirModalParadaExtra = abrirModalParadaExtra;
window.cerrarModalParadaExtra = cerrarModalParadaExtra;
window.guardarParadaExtra = guardarParadaExtra;
window.eliminarParadaExtra = eliminarParadaExtra;
window.toggleExcluirParadaRuta = toggleExcluirParadaRuta;
window.guardarTipoVisitaOrdenRuta = guardarTipoVisitaOrdenRuta;
window.moverOrdenRuta = moverOrdenRuta;
window.quitarOrdenRuta = quitarOrdenRuta;
window.enviarWhatsAppRuta = enviarWhatsAppRuta;
window.usarMiUbicacionComoOrigen = usarMiUbicacionComoOrigen;
window.toggleSeguimientoGPS = toggleSeguimientoGPS;
window.iniciarModoRecorrido = iniciarModoRecorrido;
window.finalizarModoRecorrido = finalizarModoRecorrido;
window.renderizarTarjetaModoRecorrido = renderizarTarjetaModoRecorrido;
window.navegarParadaActual = navegarParadaActual;
window.enviarWAEnCamino = enviarWAEnCamino;
window.marcarLlegadaParadaActual = marcarLlegadaParadaActual;
window.avanzarSiguienteParada = avanzarSiguienteParada;
window.abrirOrdenDesdeRuta = abrirOrdenDesdeRuta;
window.esOrdenSeguro = esOrdenSeguro;
window.calcularVencimientoFactura = calcularVencimientoFactura;
window.sumarDiasISO = sumarDiasISO;
window.buscarFacturaArcaParaOrden = buscarFacturaArcaParaOrden;
window.autocompletarEntregaFacturaArca = autocompletarEntregaFacturaArca;
window.alCambiarFacturaNumeroEntrega = alCambiarFacturaNumeroEntrega;
window.abrirModalRegistrarPagoSeguro = abrirModalRegistrarPagoSeguro;
window.confirmarPagoAcreditadoSeguro = confirmarPagoAcreditadoSeguro;

window.guardarRepuestoStock = guardarRepuestoStock;
window.editarStockPrompt = editarStockPrompt;
window.eliminarStock = eliminarStock;

window.tienePermiso = tienePermiso;
window.aplicarPermisosUI = aplicarPermisosUI;
window.abrirModalNuevoUsuario = abrirModalNuevoUsuario;
window.abrirModalEditarUsuario = abrirModalEditarUsuario;
window.guardarUsuarioConPermisos = guardarUsuarioConPermisos;
window.toggleAcordeonCategoria = toggleAcordeonCategoria;
window.marcarGrupoCategoria = marcarGrupoCategoria;
window.marcarTodosPermisos = marcarTodosPermisos;
window.aplicarPlantillaRapida = aplicarPlantillaRapida;
window.alCambiarRolOPlantilla = alCambiarRolOPlantilla;
window.enviarClaveUsuario = enviarClaveUsuario;
window.eliminarUsuario = eliminarUsuario;

/**
 * MÓDULO FIRMA DIGITAL OFICIAL DE EZEQUIEL SERVICE
 */
let firmaOficialCanvas = null;
let firmaOficialCtx = null;
let isDrawingFirmaOficial = false;
let tieneFirmaOficialTrazada = false;

function inicializarCanvasFirmaOficial() {
  firmaOficialCanvas = document.getElementById('canvasFirmaOficial');
  if (!firmaOficialCanvas) return;
  firmaOficialCtx = firmaOficialCanvas.getContext('2d');

  if (firmaOficialCanvas.offsetWidth > 0 && firmaOficialCanvas.height === 150) {
    const rect = firmaOficialCanvas.getBoundingClientRect();
    if (rect.width > 0) {
      firmaOficialCanvas.width = Math.round(rect.width * 2);
      firmaOficialCanvas.height = 300;
    }
  }

  firmaOficialCtx.lineWidth = 3;
  firmaOficialCtx.lineCap = 'round';
  firmaOficialCtx.lineJoin = 'round';
  firmaOficialCtx.strokeStyle = '#0f172a';

  const getPointerPos = (e) => {
    const rect = firmaOficialCanvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const scaleX = firmaOficialCanvas.width / rect.width;
    const scaleY = firmaOficialCanvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e) => {
    isDrawingFirmaOficial = true;
    tieneFirmaOficialTrazada = true;
    const p = getPointerPos(e);
    firmaOficialCtx.beginPath();
    firmaOficialCtx.moveTo(p.x, p.y);
    if (e.cancelable && e.type && e.type.startsWith('touch')) e.preventDefault();
  };

  const draw = (e) => {
    if (!isDrawingFirmaOficial) return;
    const p = getPointerPos(e);
    firmaOficialCtx.lineTo(p.x, p.y);
    firmaOficialCtx.stroke();
    if (e.cancelable && e.type && e.type.startsWith('touch')) e.preventDefault();
  };

  const stopDrawing = () => {
    isDrawingFirmaOficial = false;
  };

  firmaOficialCanvas.onmousedown = startDrawing;
  firmaOficialCanvas.onmousemove = draw;
  firmaOficialCanvas.onmouseup = stopDrawing;
  firmaOficialCanvas.onmouseleave = stopDrawing;

  firmaOficialCanvas.addEventListener('touchstart', startDrawing, { passive: false });
  firmaOficialCanvas.addEventListener('touchmove', draw, { passive: false });
  firmaOficialCanvas.addEventListener('touchend', stopDrawing);
  firmaOficialCanvas.addEventListener('touchcancel', stopDrawing);
}

function limpiarCanvasFirmaOficial() {
  if (!firmaOficialCanvas || !firmaOficialCtx) return;
  firmaOficialCtx.clearRect(0, 0, firmaOficialCanvas.width, firmaOficialCanvas.height);
  tieneFirmaOficialTrazada = false;
  const statusEl = document.getElementById('statusFirmaOficial');
  if (statusEl) {
    statusEl.innerText = "⚠️ Firma limpiada. Dibuje una nueva firma y haga clic en 'Guardar Firma Oficial'.";
    statusEl.style.color = "#d97706";
  }
}

async function cargarFirmaOficial() {
  inicializarCanvasFirmaOficial();
  const statusEl = document.getElementById('statusFirmaOficial');
  try {
    const snap = await db.collection("configuracion").doc("firma_oficial").get();
    if (snap.exists && snap.data()) {
      const data = snap.data();
      const b64 = data.imagen || data.firmaData;
      if (b64 && firmaOficialCanvas && firmaOficialCtx) {
        const img = new Image();
        img.onload = () => {
          firmaOficialCtx.clearRect(0, 0, firmaOficialCanvas.width, firmaOficialCanvas.height);
          firmaOficialCtx.drawImage(img, 0, 0, firmaOficialCanvas.width, firmaOficialCanvas.height);
          tieneFirmaOficialTrazada = true;
        };
        img.src = b64;
      }
      if (statusEl) {
        statusEl.innerText = `✅ Firma digital oficial activa en Firestore${data.fecha ? ' (Guardada: ' + data.fecha + ')' : ''}`;
        statusEl.style.color = "#16a34a";
      }
    } else {
      if (statusEl) {
        statusEl.innerText = "ℹ️ No hay firma oficial guardada actualmente. Dibuje la firma arriba y guarde.";
        statusEl.style.color = "#0284c7";
      }
    }
  } catch (err) {
    console.error("Error al cargar firma oficial:", err);
    if (statusEl) {
      statusEl.innerText = "⚠️ Error al consultar la firma oficial en Firestore: " + err.message;
      statusEl.style.color = "#dc2626";
    }
  }
}

async function guardarFirmaOficial() {
  if (!firmaOficialCanvas) inicializarCanvasFirmaOficial();
  if (!tieneFirmaOficialTrazada) {
    if (!confirm("El lienzo parece estar sin trazos. ¿Desea continuar y guardar de todos modos?")) return;
  }

  const btn = document.getElementById('btnGuardarFirmaOficial');
  return ejecutarConCarga(btn, async () => {
    try {
      const dataUrl = firmaOficialCanvas.toDataURL("image/png");
      const payload = {
        imagen: dataUrl,
        firmaData: dataUrl,
        fecha: new Date().toLocaleString('es-AR'),
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
        guardadoPor: (usuarioActualDoc && usuarioActualDoc.email) ? usuarioActualDoc.email : 'Admin'
      };

      await db.collection("configuracion").doc("firma_oficial").set(payload);
      await registrarLog("FIRMA_OFICIAL_GUARDADA", "Se actualizó la Firma Digital Oficial del taller");

      mostrarAlertaCustom("✅ Firma Digital Oficial de Ezequiel Service guardada correctamente en Firestore.");

      const statusEl = document.getElementById('statusFirmaOficial');
      if (statusEl) {
        statusEl.innerText = `✅ Firma digital oficial registrada correctamente (${payload.fecha})`;
        statusEl.style.color = "#16a34a";
      }
    } catch (err) {
      console.error("Error guardando firma oficial:", err);
      mostrarAlertaCustom("❌ Error guardando firma oficial: " + err.message);
    }
  }, "Guardando Firma...");
}

async function cargarPublicacionesInstagram() {
  const input1 = document.getElementById('cfgInstaPost1');
  const input2 = document.getElementById('cfgInstaPost2');
  const input3 = document.getElementById('cfgInstaPost3');
  if (!input1 || !input2 || !input3) return;

  const title1 = document.getElementById('cfgInstaTitulo1');
  const title2 = document.getElementById('cfgInstaTitulo2');
  const title3 = document.getElementById('cfgInstaTitulo3');

  const img1 = document.getElementById('cfgInstaImg1');
  const img2 = document.getElementById('cfgInstaImg2');
  const img3 = document.getElementById('cfgInstaImg3');

  const defaultPosts = [
    "https://www.instagram.com/p/DfQUj1KMLnH/",
    "https://www.instagram.com/p/DfQVVEHsLVa/",
    "https://www.instagram.com/p/DfNuETYMeuA/"
  ];

  try {
    const snap = await db.collection("configuracion").doc("instagram_web").get();
    if (snap.exists && snap.data()) {
      const data = snap.data();
      const posts = Array.isArray(data.posts) ? data.posts : [];
      input1.value = posts[0] || defaultPosts[0];
      input2.value = posts[1] || defaultPosts[1];
      input3.value = posts[2] || defaultPosts[2];

      const postsExtra = Array.isArray(data.postsExtra) ? data.postsExtra : [];
      if (title1) title1.value = (postsExtra[0] && postsExtra[0].titulo) || "";
      if (title2) title2.value = (postsExtra[1] && postsExtra[1].titulo) || "";
      if (title3) title3.value = (postsExtra[2] && postsExtra[2].titulo) || "";

      if (img1) img1.value = (postsExtra[0] && postsExtra[0].imagen) || "";
      if (img2) img2.value = (postsExtra[1] && postsExtra[1].imagen) || "";
      if (img3) img3.value = (postsExtra[2] && postsExtra[2].imagen) || "";
    } else {
      input1.value = defaultPosts[0];
      input2.value = defaultPosts[1];
      input3.value = defaultPosts[2];
    }
  } catch (err) {
    console.error("Error al cargar publicaciones de Instagram en panel:", err);
    input1.value = defaultPosts[0];
    input2.value = defaultPosts[1];
    input3.value = defaultPosts[2];
  }
}

async function guardarPublicacionesInstagram(e) {
  if (e) e.preventDefault();
  if (usuarioActualDoc && usuarioActualDoc.rol !== 'Admin') {
    return mostrarAlertaCustom("⚠️ Solo administradores pueden editar las publicaciones de Instagram.");
  }

  const btn = document.getElementById('btnSaveInstagram') || e;
  return ejecutarConCarga(btn, async () => {
    const input1 = document.getElementById('cfgInstaPost1');
    const input2 = document.getElementById('cfgInstaPost2');
    const input3 = document.getElementById('cfgInstaPost3');
    const title1 = document.getElementById('cfgInstaTitulo1');
    const title2 = document.getElementById('cfgInstaTitulo2');
    const title3 = document.getElementById('cfgInstaTitulo3');
    const img1 = document.getElementById('cfgInstaImg1');
    const img2 = document.getElementById('cfgInstaImg2');
    const img3 = document.getElementById('cfgInstaImg3');

    const statusEl = document.getElementById('statusInstagramSave');

    const defaultPosts = [
      "https://www.instagram.com/p/DfQUj1KMLnH/",
      "https://www.instagram.com/p/DfQVVEHsLVa/",
      "https://www.instagram.com/p/DfNuETYMeuA/"
    ];

    const raw1 = input1 ? input1.value : '';
    const raw2 = input2 ? input2.value : '';
    const raw3 = input3 ? input3.value : '';

    const clean1 = limpiarUrlInstagram(raw1) || defaultPosts[0];
    const clean2 = limpiarUrlInstagram(raw2) || defaultPosts[1];
    const clean3 = limpiarUrlInstagram(raw3) || defaultPosts[2];

    if (input1) input1.value = clean1;
    if (input2) input2.value = clean2;
    if (input3) input3.value = clean3;

    const postsExtra = [
      { titulo: title1 ? title1.value.trim() : '', imagen: img1 ? img1.value.trim() : '' },
      { titulo: title2 ? title2.value.trim() : '', imagen: img2 ? img2.value.trim() : '' },
      { titulo: title3 ? title3.value.trim() : '', imagen: img3 ? img3.value.trim() : '' }
    ];

    const payload = {
      posts: [clean1, clean2, clean3],
      postsExtra: postsExtra,
      actualizadoEn: firebase.firestore.FieldValue.serverTimestamp()
    };

    try {
      await db.collection("configuracion").doc("instagram_web").set(payload, { merge: true });
      await registrarLog("INSTAGRAM_WEB_ACTUALIZADO", "Se actualizaron las 3 publicaciones de Instagram de la portada");

      if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.style.color = '#16a34a';
        statusEl.innerHTML = '✅ Publicaciones de Instagram guardadas correctamente.';
        setTimeout(() => { if (statusEl) statusEl.style.display = 'none'; }, 4000);
      }
      mostrarAlertaCustom("✅ Publicaciones de Instagram guardadas correctamente.");
    } catch (err) {
      console.error("Error guardando publicaciones de Instagram:", err);
      if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.style.color = '#dc2626';
        statusEl.innerHTML = '❌ Error al guardar: ' + escapeHTML(err.message);
      }
      mostrarAlertaCustom("❌ Error guardando publicaciones: " + err.message);
    }
  }, "Guardando Publicaciones...");
}

function limpiarUrlInstagram(url) {
  if (!url) return '';
  let limpia = url.trim().split('?')[0];
  if (limpia && !limpia.endsWith('/')) {
    limpia += '/';
  }
  return limpia;
}

window.guardarConfiguracionTaller = guardarConfiguracionTaller;
window.limpiarCanvasFirmaOficial = limpiarCanvasFirmaOficial;
window.guardarFirmaOficial = guardarFirmaOficial;
window.cargarFirmaOficial = cargarFirmaOficial;
window.cargarPublicacionesInstagram = cargarPublicacionesInstagram;
window.guardarPublicacionesInstagram = guardarPublicacionesInstagram;
window.guardarTarifasSeguros = guardarTarifasSeguros;
window.cargarTarifasSeguros = cargarTarifasSeguros;
window.agregarCompaniaTarifa = agregarCompaniaTarifa;
window.actualizarCompaniaTarifa = actualizarCompaniaTarifa;
window.editarCompaniaTarifa = editarCompaniaTarifa;
window.eliminarCompaniaTarifa = eliminarCompaniaTarifa;
window.sincronizarTodoSeguimiento = sincronizarTodoSeguimiento;

window.abrirPizarraFirma = abrirPizarraFirma;
window.cerrarPizarraFirma = cerrarPizarraFirma;
window.limpiarCanvasFullscreen = limpiarCanvasFullscreen;
window.confirmarFirmaPantallaCompleta = confirmarFirmaPantallaCompleta;

window.abrirLightbox = abrirLightbox;
window.cerrarLightbox = cerrarLightbox;
window.lightboxNavegar = lightboxNavegar;
window.lightboxZoomIn = lightboxZoomIn;
window.lightboxZoomOut = lightboxZoomOut;
window.lightboxResetZoom = lightboxResetZoom;
window.descargarFotoLightbox = descargarFotoLightbox;

// NAVEGACIÓN Y BACKUP DE CONFIGURACIÓN
function cambiarSubtabConfig(subtabName) {
  const subtabs = ['taller', 'fiscal', 'aseguradoras', 'web', 'sistema'];
  subtabs.forEach(s => {
    const content = document.getElementById(`subtabCfg_${s}`);
    const btn = document.getElementById(`btnSubtabCfg_${s}`);
    if (content) {
      content.style.display = (s === subtabName) ? 'block' : 'none';
    }
    if (btn) {
      if (s === subtabName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    }
  });
}

async function exportarBackupJSON() {
  if (usuarioActualDoc && usuarioActualDoc.rol !== 'Admin') {
    return alert("⚠️ Acceso denegado: Solo administradores pueden exportar backups del sistema.");
  }

  const btn = document.getElementById('btnExportarBackupJson');
  try {
    if (btn) {
      btn.disabled = true;
      btn.innerText = "⏳ Generando respaldo...";
    }

    const backupData = {
      version: "1.0",
      fechaExportacion: new Date().toISOString(),
      taller: configTaller || {},
      ordenes: [],
      configuracion: {},
      aseguradoras: tarifasSeguros || {}
    };

    const snapOrdenes = await db.collection("ordenes").get();
    snapOrdenes.forEach(doc => {
      backupData.ordenes.push({ id: doc.id, ...doc.data() });
    });

    const snapConfig = await db.collection("configuracion").get();
    snapConfig.forEach(doc => {
      backupData.configuracion[doc.id] = doc.data();
    });

    const jsonStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const fechaHora = obtenerFechaHoyLocal();
    a.href = url;
    a.download = `backup_ezequiel_service_${fechaHora}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    await registrarLog("BACKUP_EXPORTADO", `Exportación JSON completada (${backupData.ordenes.length} órdenes)`);
    alert(`✅ Copia de seguridad exportada con éxito (${backupData.ordenes.length} órdenes incluidas).`);
  } catch (err) {
    console.error("Error al exportar backup JSON:", err);
    alert("❌ Error al generar la copia de seguridad: " + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = "📥 Exportar Copia de Seguridad (.json)";
    }
  }
}

async function restaurarBackupJSON() {
  if (usuarioActualDoc && usuarioActualDoc.rol !== 'Admin') {
    return alert("⚠️ Acceso denegado: Solo administradores pueden restaurar backups del sistema.");
  }

  const fileInput = document.getElementById('inputBackupJson');
  if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
    return alert("⚠️ Por favor selecciona un archivo .json de copia de seguridad primero.");
  }

  const file = fileInput.files[0];
  if (!file.name.toLowerCase().endsWith('.json')) {
    return alert("⚠️ El archivo seleccionado debe ser un JSON válido (.json).");
  }

  const confirmacion = confirm("⚠️ ATENCIÓN: Esta acción procesará el archivo JSON y actualizará los registros en Firestore. ¿Deseas continuar?");
  if (!confirmacion) return;

  const statusEl = document.getElementById('statusBackupJSON');
  if (statusEl) {
    statusEl.style.display = 'block';
    statusEl.style.color = '#0284c7';
    statusEl.innerText = "⏳ Leyendo archivo de respaldo y procesando...";
  }

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || typeof data !== 'object') {
        throw new Error("El archivo no tiene una estructura JSON de respaldo válida.");
      }

      let procesadosCount = 0;

      if (data.configuracion && typeof data.configuracion === 'object') {
        for (const [docId, docData] of Object.entries(data.configuracion)) {
          if (docData && typeof docData === 'object') {
            await db.collection("configuracion").doc(docId).set(docData, { merge: true });
          }
        }
      }

      if (Array.isArray(data.ordenes) && data.ordenes.length > 0) {
        const BATCH_SIZE = 400;
        let batch = db.batch();
        let count = 0;

        for (const ord of data.ordenes) {
          if (!ord.id) continue;
          const ordRef = db.collection("ordenes").doc(ord.id);
          const { id, ...ordData } = ord;
          batch.set(ordRef, ordData, { merge: true });
          count++;
          procesadosCount++;

          if (count >= BATCH_SIZE) {
            await batch.commit();
            batch = db.batch();
            count = 0;
          }
        }
        if (count > 0) {
          await batch.commit();
        }
      }

      await registrarLog("BACKUP_RESTAURADO", `Restauración JSON finalizada (${procesadosCount} órdenes procesadas)`);

      if (statusEl) {
        statusEl.style.color = '#16a34a';
        statusEl.innerText = `✅ Copia de seguridad restaurada correctamente (${procesadosCount} órdenes actualizadas).`;
      }
      alert(`✅ Copia de seguridad restaurada con éxito. Se procesaron ${procesadosCount} órdenes.`);

      cargarConfiguracionTaller();
      cargarDatosFiscalesArca();
      renderPapeleraOrdenes();
      fileInput.value = '';
    } catch (err) {
      console.error("Error al restaurar backup JSON:", err);
      if (statusEl) {
        statusEl.style.color = '#dc2626';
        statusEl.innerText = `❌ Error al restaurar: ${err.message}`;
      }
      alert("❌ Error al restaurar el respaldo JSON: " + err.message);
    }
  };

  reader.readAsText(file);
}

window.cambiarSubtabConfig = cambiarSubtabConfig;
window.exportarBackupJSON = exportarBackupJSON;
window.restaurarBackupJSON = restaurarBackupJSON;

// ==========================================
// MÓDULO FACTURACIÓN ARCA (FACTURA C)
// ==========================================
let arcaConfigCache = null;
let todasFacturasArca = [];
arcaListenerUnsubscribe = null;

// Diccionario de Tipos de Comprobantes ARCA (AFIP)
const TIPOS_COMPROBANTE_ARCA = {
  1: { nombre: "Factura A", letra: "A", codigo: "COD. 001", esNC: false, esND: false },
  2: { nombre: "Nota de Débito A", letra: "A", codigo: "COD. 002", esNC: false, esND: true },
  3: { nombre: "Nota de Crédito A", letra: "A", codigo: "COD. 003", esNC: true, esND: false },
  4: { nombre: "Recibo A", letra: "A", codigo: "COD. 004", esNC: false, esND: false },
  6: { nombre: "Factura B", letra: "B", codigo: "COD. 006", esNC: false, esND: false },
  7: { nombre: "Nota de Débito B", letra: "B", codigo: "COD. 007", esNC: false, esND: true },
  8: { nombre: "Nota de Crédito B", letra: "B", codigo: "COD. 008", esNC: true, esND: false },
  9: { nombre: "Recibo B", letra: "B", codigo: "COD. 009", esNC: false, esND: false },
  11: { nombre: "Factura C", letra: "C", codigo: "COD. 011", esNC: false, esND: false },
  12: { nombre: "Nota de Débito C", letra: "C", codigo: "COD. 012", esNC: false, esND: true },
  13: { nombre: "Nota de Crédito C", letra: "C", codigo: "COD. 013", esNC: true, esND: false },
  15: { nombre: "Recibo C", letra: "C", codigo: "COD. 015", esNC: false, esND: false }
};

async function cargarDatosFiscalesArca() {
  if (!firebase.auth().currentUser) return;
  try {
    const snap = await db.collection("configuracion").doc("arca_fiscal").get();
    if (snap.exists && snap.data()) {
      arcaConfigCache = snap.data();
      if (!arcaConfigCache.razonSocial) arcaConfigCache.razonSocial = "GONZALEZ GERARDO EZEQUIEL";
      if (!arcaConfigCache.conceptoDefault) arcaConfigCache.conceptoDefault = "3";
      if (!arcaConfigCache.condicionVentaDefault) arcaConfigCache.condicionVentaDefault = "Otros medios de pago electrónico";
    } else {
      arcaConfigCache = {
        razonSocial: "GONZALEZ GERARDO EZEQUIEL",
        cuit: "20351234567",
        iibb: "20-35123456-7",
        inicioActividades: "2020-01-01",
        domicilioFiscal: "Calle 155 N° 1820, Los Hornos, La Plata",
        ptoVta: 2,
        condicionFiscal: "MONOTRIBUTO",
        conceptoDefault: "3",
        condicionVentaDefault: "Otros medios de pago electrónico",
        modo: "SIMULACION_LOCAL",
        workerUrl: "",
        leyendaFactura: "EZEQUIEL SERVICE | www.ezequielservice.com"
      };
    }

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };

    setVal("arcaConfigRazonSocial", arcaConfigCache.razonSocial);
    setVal("arcaConfigCuit", arcaConfigCache.cuit);
    setVal("arcaConfigIIBB", arcaConfigCache.iibb);
    setVal("arcaConfigInicioActividades", arcaConfigCache.inicioActividades);
    setVal("arcaConfigDomicilio", arcaConfigCache.domicilioFiscal);
    setVal("arcaConfigPtoVta", arcaConfigCache.ptoVta || 2);
    setVal("arcaConfigCondicionFiscal", arcaConfigCache.condicionFiscal || "MONOTRIBUTO");
    setVal("arcaConfigConceptoDefault", arcaConfigCache.conceptoDefault || "3");
    setVal("arcaConfigCondicionVentaDefault", arcaConfigCache.condicionVentaDefault || "Otros medios de pago electrónico");
    setVal("arcaConfigWorkerUrl", arcaConfigCache.workerUrl || "");
    setVal("arcaConfigLeyendaFactura", arcaConfigCache.leyendaFactura || "EZEQUIEL SERVICE | www.ezequielservice.com");

    const modo = arcaConfigCache.modo || "SIMULACION_LOCAL";
    const radio = document.querySelector(`input[name="arcaModoRadio"][value="${modo}"]`);
    if (radio) radio.checked = true;

    toggleArcaWorkerUrlInput();
    actualizarBadgesArcaModo(modo);
    actualizarFormularioEmisionSegunCondicion();
  } catch (err) {
    console.error("Error cargando datos fiscales ARCA:", err);
  }
}

function toggleArcaConfigPanel() {
  const panelBody = document.getElementById("arcaConfigPanelBody");
  const icon = document.getElementById("arcaConfigToggleIcon");
  if (!panelBody) return;
  const isHidden = panelBody.style.display === "none";
  panelBody.style.display = isHidden ? "block" : "none";
  if (icon) icon.style.transform = isHidden ? "rotate(180deg)" : "rotate(0deg)";
}

function toggleArcaWorkerUrlInput() {
  const radio = document.querySelector('input[name="arcaModoRadio"]:checked');
  const grpWorker = document.getElementById("grpArcaWorkerUrl");
  if (grpWorker) {
    grpWorker.style.display = (radio && radio.value === "WORKER_PRODUCCION") ? "block" : "none";
  }
}

function actualizarBadgesArcaModo(modo) {
  const esSimulacion = modo === "SIMULACION_LOCAL";
  const badgeConfig = document.getElementById("badgeModoConfig");
  const kpiBadge = document.getElementById("kpiArcaEstadoBadge");
  const kpiModoSub = document.getElementById("kpiArcaModoSub");

  if (badgeConfig) {
    badgeConfig.textContent = esSimulacion ? "SIMULACIÓN LOCAL" : "WORKER PRODUCCIÓN";
    badgeConfig.style.background = esSimulacion ? "#f59e0b" : "#10b981";
  }

  if (kpiBadge) {
    kpiBadge.innerHTML = `<span class="status-badge ${esSimulacion ? 'status-badge-simulacion' : 'status-badge-produccion'}">${esSimulacion ? '🧪 SIMULACIÓN LOCAL' : '🚀 PRODUCCIÓN (WORKER)'}</span>`;
  }

  if (kpiModoSub) {
    kpiModoSub.textContent = esSimulacion ? "Certificados en trámite" : "Conectado a Cloudflare Worker";
  }
}

async function guardarDatosFiscalesArca(event) {
  if (event) event.preventDefault();
  const btn = document.getElementById("btnSaveDatosFiscales") || event;
  return ejecutarConCarga(btn, async () => {
    try {
      const radioModo = document.querySelector('input[name="arcaModoRadio"]:checked');
      const modoSel = radioModo ? radioModo.value : "SIMULACION_LOCAL";

      const elConceptoDef = document.getElementById("arcaConfigConceptoDefault");
      const elCondVentaDef = document.getElementById("arcaConfigCondicionVentaDefault");

      const nuevoConfig = {
        razonSocial: (document.getElementById("arcaConfigRazonSocial").value.trim() || "GONZALEZ GERARDO EZEQUIEL").toUpperCase(),
        cuit: document.getElementById("arcaConfigCuit").value.trim(),
        iibb: document.getElementById("arcaConfigIIBB").value.trim(),
        inicioActividades: document.getElementById("arcaConfigInicioActividades").value,
        domicilioFiscal: document.getElementById("arcaConfigDomicilio").value.trim(),
        ptoVta: parseInt(document.getElementById("arcaConfigPtoVta").value, 10) || 2,
        condicionFiscal: document.getElementById("arcaConfigCondicionFiscal").value || "MONOTRIBUTO",
        conceptoDefault: elConceptoDef ? elConceptoDef.value : "3",
        condicionVentaDefault: elCondVentaDef ? elCondVentaDef.value : "Otros medios de pago electrónico",
        modo: modoSel,
        workerUrl: (document.getElementById("arcaConfigWorkerUrl").value || "").trim(),
        leyendaFactura: (document.getElementById("arcaConfigLeyendaFactura").value || "").trim() || "EZEQUIEL SERVICE | www.ezequielservice.com",
        actualizadoEl: new Date().toISOString()
      };

      if (nuevoConfig.cuit.length !== 11 || isNaN(nuevoConfig.cuit)) {
        mostrarAlertaCustom("⚠️ El CUIT debe contener exactamente 11 dígitos numéricos.");
        return;
      }

      await db.collection("configuracion").doc("arca_fiscal").set(nuevoConfig, { merge: true });
      arcaConfigCache = nuevoConfig;
      actualizarBadgesArcaModo(modoSel);
      actualizarFormularioEmisionSegunCondicion();
      await registrarLog("CONFIG_ARCA_ACTUALIZADA", `Datos fiscales ARCA actualizados en modo ${modoSel}`);
      mostrarAlertaCustom("✅ Datos fiscales del emisor ARCA guardados correctamente en Firestore.");
      actualizarMetricasArca();
    } catch (err) {
      console.error("Error guardando datos fiscales ARCA:", err);
      mostrarAlertaCustom("❌ Error al guardar datos fiscales: " + err.message);
    }
  }, "Guardando Datos Fiscales...");
}

function onCondicionFiscalEmisorChange() {
  const elCond = document.getElementById("arcaConfigCondicionFiscal");
  const cond = elCond ? elCond.value : "MONOTRIBUTO";
  if (!arcaConfigCache) arcaConfigCache = {};
  arcaConfigCache.condicionFiscal = cond;
  actualizarFormularioEmisionSegunCondicion();
}

function actualizarFormularioEmisionSegunCondicion() {
  const cond = arcaConfigCache ? (arcaConfigCache.condicionFiscal || "MONOTRIBUTO") : "MONOTRIBUTO";
  const selTipo = document.getElementById("arcaEmisionTipoCmp");
  const secIva = document.getElementById("secArcaIvaBreakdown");
  const tituloForm = document.getElementById("arcaTituloFormEmision");

  if (!selTipo) return;

  const currentVal = parseInt(selTipo.value, 10);
  selTipo.innerHTML = "";

  if (cond === "RESPONSABLE_INSCRIPTO") {
    if (tituloForm) tituloForm.textContent = "⚡ Emisión de Comprobante (Responsable Inscripto)";
    const opts = [
      { val: 1, label: "Factura A (Código 001)" },
      { val: 2, label: "Nota de Débito A (Código 002)" },
      { val: 3, label: "Nota de Crédito A (Código 003)" },
      { val: 4, label: "Recibo A (Código 004)" },
      { val: 6, label: "Factura B (Código 006)" },
      { val: 7, label: "Nota de Débito B (Código 007)" },
      { val: 8, label: "Nota de Crédito B (Código 008)" },
      { val: 9, label: "Recibo B (Código 009)" }
    ];
    opts.forEach(o => {
      const opt = document.createElement("option");
      opt.value = o.val;
      opt.textContent = o.label;
      selTipo.appendChild(opt);
    });

    if ([1, 2, 3, 4, 6, 7, 8, 9].includes(currentVal)) {
      selTipo.value = String(currentVal);
    } else {
      selTipo.value = "6";
    }

    if (secIva) secIva.style.display = "block";
  } else {
    if (tituloForm) tituloForm.textContent = "⚡ Emisión de Comprobante (Monotributo)";
    const opts = [
      { val: 11, label: "Factura C (Código 011)" },
      { val: 12, label: "Nota de Débito C (Código 012)" },
      { val: 13, label: "Nota de Crédito C (Código 013)" },
      { val: 15, label: "Recibo C (Código 015)" }
    ];
    opts.forEach(o => {
      const opt = document.createElement("option");
      opt.value = o.val;
      opt.textContent = o.label;
      selTipo.appendChild(opt);
    });

    if ([11, 12, 13, 15].includes(currentVal)) {
      selTipo.value = String(currentVal);
    } else {
      selTipo.value = "11";
    }

    if (secIva) secIva.style.display = "none";
  }

  onReceptorCondicionIvaChange();
  onTipoCmpChange();
  calcularNetoEIvaArca('total');
}

function onReceptorCondicionIvaChange() {
  const elCondRec = document.getElementById("arcaEmisionCondicionIvaRec");
  const condRec = elCondRec ? elCondRec.value : "Consumidor Final";

  const selTipoDoc = document.getElementById("arcaEmisionTipoDocRec");
  const esCuitCond = ["Responsable Inscripto", "Exento", "IVA Exento", "Responsable Monotributo", "Monotributo"].includes(condRec);
  
  if (selTipoDoc) {
    if (esCuitCond) {
      selTipoDoc.value = "80"; // CUIT
    } else if (condRec === "Consumidor Final") {
      selTipoDoc.value = "96"; // DNI
    }
  }

  onTipoDocChange();

  const condEmisor = arcaConfigCache ? (arcaConfigCache.condicionFiscal || "MONOTRIBUTO") : "MONOTRIBUTO";
  if (condEmisor === "RESPONSABLE_INSCRIPTO") {
    const selTipo = document.getElementById("arcaEmisionTipoCmp");
    if (selTipo) {
      const currentVal = parseInt(selTipo.value, 10);
      const esNC = [3, 8].includes(currentVal);

      if (condRec === "Responsable Inscripto") {
        selTipo.value = esNC ? "3" : "1";
      } else {
        selTipo.value = esNC ? "8" : "6";
      }
      onTipoCmpChange();
    }
  }
}

function onTipoCmpChange() {
  const selTipo = document.getElementById("arcaEmisionTipoCmp");
  const blockAsoc = document.getElementById("blockCbteAsociado");
  const btnEmitir = document.getElementById("btnEmitirFacturaArca");

  if (!selTipo) return;
  const tipo = parseInt(selTipo.value, 10);
  const meta = TIPOS_COMPROBANTE_ARCA[tipo] || {};
  const esAsoc = meta.esNC || meta.esND || [13, 12, 3, 2, 8, 7].includes(tipo);

  if (blockAsoc) {
    blockAsoc.style.display = esAsoc ? "block" : "none";
    poblarDesplegableFacturasAsociadas();
  }

  if (btnEmitir) {
    btnEmitir.textContent = `⚡ Emitir ${meta.nombre || 'Comprobante'}`;
  }
}

function poblarDesplegableFacturasAsociadas() {
  const sel = document.getElementById("arcaCbteAsocSelect");
  if (!sel) return;

  const prevVal = sel.value;
  sel.innerHTML = `<option value="">-- Seleccionar Factura Previa --</option>`;

  todasFacturasArca.forEach(f => {
    const meta = TIPOS_COMPROBANTE_ARCA[f.tipoCmp] || {};
    if (!meta.esNC) {
      const opt = document.createElement("option");
      opt.value = f.id;
      const compStr = f.comprobanteNumeroFormateado || `${String(f.ptoVta||2).padStart(5,'0')}-${String(f.nroCmp||1).padStart(8,'0')}`;
      const impStr = (parseFloat(f.importe)||0).toFixed(2);
      opt.textContent = `${meta.nombre || 'Factura'} N° ${compStr} - ${f.razonSocialRec || 'Cliente'} ($${impStr})`;
      sel.appendChild(opt);
    }
  });

  if (prevVal) sel.value = prevVal;
}

function onCbteAsocSelectChange(docId) {
  if (!docId) return;
  const f = todasFacturasArca.find(item => item.id === docId);
  if (!f) return;

  const setIf = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };

  setIf("arcaCbteAsocTipoCmp", f.tipoCmp || 11);
  setIf("arcaCbteAsocPtoVta", f.ptoVta || 2);
  setIf("arcaCbteAsocNroCmp", f.nroCmp || 1);
  if (f.fechaEmision) setIf("arcaCbteAsocFecha", f.fechaEmision);

  setIf("arcaEmisionRazonSocialRec", f.razonSocialRec || "");
  setIf("arcaEmisionCondicionIvaRec", f.condicionIvaRec || "Consumidor Final");
  setIf("arcaEmisionTipoDocRec", f.tipoDocRec || 96);
  setIf("arcaEmisionNroDocRec", f.nroDocRec || "0");
  setIf("arcaEmisionDomicilioRec", f.domicilioRec || f.domicilioReceptor || "");
  setIf("arcaEmisionEmailRec", f.emailRec || f.emailReceptor || "");

  setIf("arcaEmisionConcepto", f.concepto || 3);
  onConceptoArcaChange();

  if (f.fechaServDesde) setIf("arcaEmisionFechaDesde", f.fechaServDesde);
  if (f.fechaServHasta) setIf("arcaEmisionFechaHasta", f.fechaServHasta);

  if (f.actividad) setIf("arcaEmisionActividad", f.actividad);
  if (f.condicionVenta) setIf("arcaEmisionCondicionVenta", f.condicionVenta);

  const meta = TIPOS_COMPROBANTE_ARCA[f.tipoCmp] || {};
  const compStr = f.comprobanteNumeroFormateado || `${String(f.ptoVta||2).padStart(5,'0')}-${String(f.nroCmp||1).padStart(8,'0')}`;
  setIf("arcaEmisionDescripcion", `Anulación / NC sobre ${meta.nombre || 'Factura C'} N° ${compStr}`);

  if (f.items && Array.isArray(f.items) && f.items.length > 0) {
    cargarItemsEnTablaArca(f.items);
  } else {
    const totalImp = parseFloat(f.importe) || 0;
    cargarItemsEnTablaArca([{
      codigo: "NC",
      descripcion: `Anulación / NC sobre ${meta.nombre || 'Factura C'} N° ${compStr}`,
      cantidad: 1,
      unidad: "7",
      precioUnitario: totalImp,
      bonifPorcentaje: 0,
      bonifImporte: 0,
      subtotal: totalImp
    }]);
  }

  if (f.alicuotaIva !== undefined) {
    setIf("arcaEmisionAlicuotaIva", String(f.alicuotaIva));
  }

  calcularTotalArcaDesdeTabla();
}

function cambiarSubtabArca(tabName) {
  const tabEmitir = document.getElementById("subtabArcaEmitir");
  const tabEmitidos = document.getElementById("subtabArcaEmitidos");
  const btnEmitir = document.getElementById("btnSubtabArcaEmitir");
  const btnEmitidos = document.getElementById("btnSubtabArcaEmitidos");

  if (tabName === 'emitidos') {
    if (tabEmitir) tabEmitir.style.display = "none";
    if (tabEmitidos) tabEmitidos.style.display = "block";
    if (btnEmitir) btnEmitir.classList.remove("active");
    if (btnEmitidos) btnEmitidos.classList.add("active");
    if (typeof filtrarFacturasArca === 'function') {
      filtrarFacturasArca();
    }
  } else {
    if (tabEmitir) tabEmitir.style.display = "block";
    if (tabEmitidos) tabEmitidos.style.display = "none";
    if (btnEmitir) btnEmitir.classList.add("active");
    if (btnEmitidos) btnEmitidos.classList.remove("active");
  }
}

async function prepararNotaCreditoArca(idFactura) {
  if (!idFactura) return;
  cambiarSubtabArca('emitir');
  let f = todasFacturasArca.find(item => item.id === idFactura);

  if (!f) {
    try {
      const snap = await db.collection("facturas_arca").doc(idFactura).get();
      if (snap.exists) {
        f = { id: snap.id, ...snap.data() };
      }
    } catch (e) {
      console.error("Error buscando factura para NC:", e);
    }
  }

  if (!f) {
    alert("⚠️ No se encontró el comprobante seleccionado.");
    return;
  }

  const selTipo = document.getElementById("arcaEmisionTipoCmp");
  if (selTipo) {
    if (f.tipoCmp === 1) selTipo.value = "3";
    else if (f.tipoCmp === 6) selTipo.value = "8";
    else selTipo.value = "13";
    onTipoCmpChange();
  }

  const blockAsoc = document.getElementById("blockCbteAsociado");
  if (blockAsoc) blockAsoc.style.display = "block";

  const selAsoc = document.getElementById("arcaCbteAsocSelect");
  if (selAsoc) selAsoc.value = idFactura;

  onCbteAsocSelectChange(idFactura);

  const formEl = document.getElementById("arcaFormEmision");
  if (formEl) {
    formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function parsearMontoNumero(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  const str = String(val).trim();
  if (!str) return 0;
  let cleanStr = str;
  if (cleanStr.includes(',')) {
    cleanStr = cleanStr.replace(/\./g, '').replace(',', '.');
  } else {
    const parts = cleanStr.split('.');
    if (parts.length === 2 && (parts[1].length === 1 || parts[1].length === 2)) {
      // decimal dot (ej: 5000.5 o 5000.50)
    } else {
      // miles con punto (ej: 5.000 o 125.500)
      cleanStr = cleanStr.replace(/\./g, '');
    }
  }
  cleanStr = cleanStr.replace(/[^\d.]/g, '');
  const num = parseFloat(cleanStr);
  return isNaN(num) ? 0 : num;
}

function formatearImporteEnTiempoReal(val) {
  if (val === null || val === undefined || val === '') return '';
  let str = String(val).trim();

  if (!str.includes(',')) {
    const parts = str.split('.');
    if (parts.length === 2 && (parts[1].length === 1 || parts[1].length === 2)) {
      str = parts[0] + ',' + parts[1];
    } else if (str.endsWith('.')) {
      str = str.slice(0, -1) + ',';
    }
  }

  const hasComma = str.includes(',');
  if (hasComma) {
    const parts = str.split(',');
    let entero = parts[0].replace(/\D/g, '');
    let decimal = parts.slice(1).join('').replace(/\D/g, '').slice(0, 2);
    let enteroFormatted = '';
    if (entero) {
      let num = parseInt(entero, 10);
      enteroFormatted = isNaN(num) ? '0' : num.toLocaleString('es-AR');
    } else {
      enteroFormatted = '0';
    }
    return enteroFormatted + ',' + decimal;
  } else {
    let entero = str.replace(/\D/g, '');
    if (!entero) return '';
    let num = parseInt(entero, 10);
    return isNaN(num) ? '' : num.toLocaleString('es-AR');
  }
}

function onInputImporteTotalArca(el) {
  if (!el) return;
  const originalPos = el.selectionStart;
  const originalLen = el.value.length;

  const formatted = formatearImporteEnTiempoReal(el.value);
  el.value = formatted;

  const newLen = el.value.length;
  const newPos = Math.max(0, originalPos + (newLen - originalLen));
  try {
    el.setSelectionRange(newPos, newPos);
  } catch (e) {}

  calcularNetoEIvaArca('total');
}

function agregarLineaItemArca(data = {}) {
  const tbody = document.getElementById("tbodyItemsArca");
  if (!tbody) return;

  const tr = document.createElement("tr");
  const code = data.codigo !== undefined ? data.codigo : "";
  const desc = data.descripcion !== undefined ? data.descripcion : "";
  const cant = data.cantidad !== undefined ? data.cantidad : 1;
  const unidad = data.unidad !== undefined ? data.unidad : "7";
  const precio = data.precioUnitario !== undefined ? data.precioUnitario : 0;
  const bonifPct = data.bonifPorcentaje !== undefined ? data.bonifPorcentaje : 0;
  const bonifImp = data.bonifImporte !== undefined ? data.bonifImporte : ((cant * precio) * (bonifPct / 100));
  const subtotal = data.subtotal !== undefined ? data.subtotal : ((cant * precio) - bonifImp);

  tr.innerHTML = `
    <td style="padding: 4px;"><input type="text" class="item-codigo" value="${escaparHTML(String(code))}" placeholder="Cód" style="width: 100%; font-size: 0.78rem; padding: 4px;"></td>
    <td style="padding: 4px;"><input type="text" class="item-desc" value="${escaparHTML(String(desc))}" placeholder="Descripción ítem" style="width: 100%; font-size: 0.78rem; padding: 4px;" required></td>
    <td style="padding: 4px;"><input type="number" step="0.01" min="0.01" class="item-cant" value="${cant}" oninput="recalcularFilaItemArca(this)" style="width: 100%; font-size: 0.78rem; padding: 4px;"></td>
    <td style="padding: 4px;">
      <select class="item-unidad" style="width: 100%; font-size: 0.75rem; padding: 4px;">
        <option value="7" ${String(unidad) === '7' ? 'selected' : ''}>Unidades</option>
        <option value="98" ${String(unidad) === '98' ? 'selected' : ''}>Servicios</option>
        <option value="99" ${String(unidad) === '99' ? 'selected' : ''}>Horas</option>
        <option value="10" ${String(unidad) === '10' ? 'selected' : ''}>Equipos/Sets</option>
        <option value="1" ${String(unidad) === '1' ? 'selected' : ''}>Kg</option>
      </select>
    </td>
    <td style="padding: 4px;"><input type="number" step="0.01" min="0" class="item-precio" value="${precio}" oninput="recalcularFilaItemArca(this)" style="width: 100%; font-size: 0.78rem; padding: 4px;"></td>
    <td style="padding: 4px;"><input type="number" step="0.01" min="0" max="100" class="item-bonif-pct" value="${bonifPct}" oninput="recalcularFilaItemArca(this)" style="width: 100%; font-size: 0.78rem; padding: 4px;"></td>
    <td style="padding: 4px;"><input type="number" step="0.01" min="0" class="item-bonif-imp" value="${bonifImp.toFixed(2)}" readonly style="width: 100%; font-size: 0.78rem; padding: 4px; background: rgba(0,0,0,0.04);"></td>
    <td style="padding: 4px;"><input type="number" step="0.01" class="item-subtotal" value="${subtotal.toFixed(2)}" readonly style="width: 100%; font-size: 0.78rem; font-weight: 700; padding: 4px; background: rgba(0,0,0,0.04);"></td>
    <td style="padding: 4px; text-align: center;"><button type="button" class="btn-danger" onclick="eliminarFilaItemArca(this)" style="padding: 2px 6px; font-size: 0.75rem;">🗑️</button></td>
  `;

  tbody.appendChild(tr);
  calcularTotalArcaDesdeTabla();
}

function recalcularFilaItemArca(inputEl) {
  const tr = inputEl.closest("tr");
  if (!tr) return;

  const cant = parseFloat(tr.querySelector(".item-cant")?.value) || 0;
  const precio = parseFloat(tr.querySelector(".item-precio")?.value) || 0;
  const bonifPct = parseFloat(tr.querySelector(".item-bonif-pct")?.value) || 0;

  const bonifImp = (cant * precio) * (bonifPct / 100);
  const subtotal = (cant * precio) - bonifImp;

  const elBonif = tr.querySelector(".item-bonif-imp");
  const elSub = tr.querySelector(".item-subtotal");
  if (elBonif) elBonif.value = bonifImp.toFixed(2);
  if (elSub) elSub.value = subtotal.toFixed(2);

  calcularTotalArcaDesdeTabla();
}

function eliminarFilaItemArca(btnEl) {
  const tr = btnEl.closest("tr");
  if (tr) {
    tr.remove();
    calcularTotalArcaDesdeTabla();
  }
}

function cargarItemsEnTablaArca(itemsList) {
  const tbody = document.getElementById("tbodyItemsArca");
  if (!tbody) return;
  tbody.innerHTML = "";
  if (!itemsList || itemsList.length === 0) {
    agregarLineaItemArca();
    return;
  }
  itemsList.forEach(it => agregarLineaItemArca(it));
}

function calcularTotalArcaDesdeTabla() {
  const tbody = document.getElementById("tbodyItemsArca");
  if (!tbody) return;

  const rows = tbody.querySelectorAll("tr");
  let sumaSubtotales = 0;

  rows.forEach(tr => {
    const sub = parseFloat(tr.querySelector(".item-subtotal")?.value) || 0;
    sumaSubtotales += sub;
  });

  const otrosTrib = parseFloat(document.getElementById("arcaEmisionOtrosTributos")?.value) || 0;
  const total = sumaSubtotales + otrosTrib;

  const inputTotal = document.getElementById("arcaEmisionImporteTotal");
  if (inputTotal) {
    inputTotal.value = total > 0 ? formatearImporteEnTiempoReal(total.toFixed(2).replace('.', ',')) : "0,00";
  }

  calcularNetoEIvaArca('total');
}

function obtenerItemsArcaFormulario() {
  const tbody = document.getElementById("tbodyItemsArca");
  if (!tbody) return [];

  const rows = tbody.querySelectorAll("tr");
  const items = [];

  rows.forEach(tr => {
    const cod = tr.querySelector(".item-codigo")?.value.trim() || "";
    const desc = tr.querySelector(".item-desc")?.value.trim() || "";
    const cant = parseFloat(tr.querySelector(".item-cant")?.value) || 1;
    const unidad = tr.querySelector(".item-unidad")?.value || "7";
    const precio = parseFloat(tr.querySelector(".item-precio")?.value) || 0;
    const bonifPct = parseFloat(tr.querySelector(".item-bonif-pct")?.value) || 0;
    const bonifImp = parseFloat(tr.querySelector(".item-bonif-imp")?.value) || 0;
    const subtotal = parseFloat(tr.querySelector(".item-subtotal")?.value) || 0;

    if (desc || subtotal > 0) {
      items.push({
        codigo: cod,
        descripcion: desc,
        cantidad: cant,
        unidad: unidad,
        precioUnitario: precio,
        bonifPorcentaje: bonifPct,
        bonifImporte: bonifImp,
        subtotal: subtotal
      });
    }
  });

  return items;
}

function calcularNetoEIvaArca(origen) {
  const condEmisor = arcaConfigCache ? (arcaConfigCache.condicionFiscal || "MONOTRIBUTO") : "MONOTRIBUTO";
  const elNeto = document.getElementById("arcaEmisionNeto");
  const elIvaMonto = document.getElementById("arcaEmisionIvaMonto");
  const elTotal = document.getElementById("arcaEmisionImporteTotal");
  const elAlicuota = document.getElementById("arcaEmisionAlicuotaIva");

  if (condEmisor !== "RESPONSABLE_INSCRIPTO") {
    const total = parsearMontoNumero(elTotal ? elTotal.value : 0);
    if (elNeto) elNeto.value = total > 0 ? total.toFixed(2) : "";
    if (elIvaMonto) elIvaMonto.value = "0.00";
    return;
  }

  const alicuota = parseFloat(elAlicuota ? elAlicuota.value : 21) || 0;
  const factor = 1 + (alicuota / 100);

  if (origen === 'neto' || origen === 'alicuota') {
    const neto = parseFloat(elNeto ? elNeto.value : 0) || 0;
    const iva = neto * (alicuota / 100);
    const total = neto + iva;
    if (elIvaMonto) elIvaMonto.value = iva.toFixed(2);
    if (elTotal) elTotal.value = total > 0 ? formatearImporteEnTiempoReal(total.toFixed(2).replace('.', ',')) : "";
  } else if (origen === 'total') {
    const total = parsearMontoNumero(elTotal ? elTotal.value : 0);
    const neto = alicuota > 0 ? (total / factor) : total;
    const iva = total - neto;
    if (elNeto) elNeto.value = neto > 0 ? neto.toFixed(2) : "";
    if (elIvaMonto) elIvaMonto.value = iva.toFixed(2);
  }
}

function escucharFacturasArca() {
  if (!firebase.auth().currentUser) return;
  if (arcaListenerUnsubscribe) arcaListenerUnsubscribe();
  arcaListenerUnsubscribe = db.collection("facturas_arca").onSnapshot((snapshot) => {
    todasFacturasArca = [];
    snapshot.forEach(docSnap => {
      todasFacturasArca.push({ id: docSnap.id, ...docSnap.data() });
    });

    todasFacturasArca.sort((a, b) => compararCronologicamente(a, b, false));

    actualizarMetricasArca();
    renderTablaFacturasArca(todasFacturasArca);
  }, (err) => {
    console.error("Error escuchando facturas_arca:", err);
  });
}

function cargarFacturacionArca() {
  cargarDatosFiscalesArca();
  escucharFacturasArca();

  const hoy = obtenerFechaHoyLocal();
  const inputFecha = document.getElementById("arcaEmisionFecha");
  const inputVto = document.getElementById("arcaEmisionFechaVtoPago");
  if (inputFecha && !inputFecha.value) inputFecha.value = hoy;
  if (inputVto && !inputVto.value) inputVto.value = hoy;

  const defConcepto = (arcaConfigCache && arcaConfigCache.conceptoDefault) ? String(arcaConfigCache.conceptoDefault) : "3";
  const defCondVenta = (arcaConfigCache && arcaConfigCache.condicionVentaDefault) ? arcaConfigCache.condicionVentaDefault : "Otros medios de pago electrónico";

  const selConcepto = document.getElementById("arcaEmisionConcepto");
  if (selConcepto) selConcepto.value = defConcepto;
  onConceptoArcaChange();

  const selCondVenta = document.getElementById("arcaEmisionCondicionVenta");
  if (selCondVenta) selCondVenta.value = defCondVenta;

  const tbody = document.getElementById("tbodyItemsArca");
  if (tbody && tbody.children.length === 0) {
    agregarLineaItemArca();
  }

  if (typeof todasesOrdenes !== 'undefined') {
    poblardesplegables(todasesOrdenes);
  }
}

function actualizarMetricasArca() {
  const ahora = new Date();
  const mesActualISO = meIsoString(ahora);

  let totalMes = 0;
  let maxNroCmp = 0;

  todasFacturasArca.forEach(f => {
    if (f.fechaEmision && f.fechaEmision.startsWith(mesActualISO)) {
      totalMes += (parseFloat(f.importe) || 0);
    }
    const n = parseInt(f.nroCmp, 10);
    if (!isNaN(n) && n > maxNroCmp) maxNroCmp = n;
  });

  const kpiFacturado = document.getElementById("kpiArcaFacturadoMes");
  if (kpiFacturado) kpiFacturado.textContent = `$ ${totalMes.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const kpiCant = document.getElementById("kpiArcaComprobantesCant");
  if (kpiCant) kpiCant.textContent = todasFacturasArca.length;

  const ptoVta = arcaConfigCache ? (arcaConfigCache.ptoVta || 2) : 2;
  const ptoVtaStr = String(ptoVta).padStart(5, '0');
  const nroCmpStr = String(maxNroCmp).padStart(8, '0');

  const kpiPtoVta = document.getElementById("kpiArcaPtoVtaUltNro");
  if (kpiPtoVta) kpiPtoVta.textContent = `${ptoVtaStr} - N° ${nroCmpStr}`;

  const kpiMesNombre = document.getElementById("kpiArcaMesNombre");
  if (kpiMesNombre) {
    const meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    kpiMesNombre.textContent = `${meses[ahora.getMonth()]} ${ahora.getFullYear()}`;
  }
}

function meIsoString(d) {
  return d.toISOString().slice(0, 7);
}

function vincularOrdenTallerArca(ordenId) {
  if (!ordenId) return;
  const orden = todasesOrdenes.find(o => o.id === ordenId);
  if (!orden) return;

  const defConcepto = (arcaConfigCache && arcaConfigCache.conceptoDefault) ? String(arcaConfigCache.conceptoDefault) : "3";
  const selConcepto = document.getElementById("arcaEmisionConcepto");
  if (selConcepto) {
    selConcepto.value = orden.concepto ? String(orden.concepto) : defConcepto;
    onConceptoArcaChange();
  }

  const nomSeguro = (orden.numCompaniaSeguro || orden.aseguradora || orden.companiaSeguro || '').trim();
  const hasSegNombre = nomSeguro && nomSeguro !== '-' && nomSeguro.toUpperCase() !== 'PARTICULAR';
  const esSeg = orden.esSeguro === true || hasSegNombre || orden.cubiertoPorAseguradora === true;

  const chkSeg = document.getElementById('chkArcaModoSeguro');

  if (esSeg) {
    if (chkSeg) chkSeg.checked = true;
    onToggleArcaModoSeguro(true, nomSeguro, orden);
  } else {
    if (chkSeg) chkSeg.checked = false;
    onToggleArcaModoSeguro(false, null, orden);
  }
}

function onToggleArcaModoSeguro(activo, nombreSeguroPref, ordenRef) {
  const grpSelect = document.getElementById('grpArcaSelectSeguro');
  const selSeg = document.getElementById('arcaSelectAseguradora');
  const currentOrdenId = document.getElementById('arcaSelectOrden')?.value;
  const orden = ordenRef || todasesOrdenes.find(o => o.id === currentOrdenId);

  if (grpSelect) grpSelect.style.display = activo ? 'block' : 'none';

  actualizarDesplegableAseguradoras();

  if (activo) {
    let matchComp = null;
    const compList = tarifasSeguros.compañias || [];

    if (nombreSeguroPref) {
      const targetClean = nombreSeguroPref.toLowerCase().trim();
      matchComp = compList.find(c => 
        (c.nombre && c.nombre.toLowerCase().trim() === targetClean) ||
        (c.id && c.id === targetClean) ||
        (c.nombre && targetClean.includes(c.nombre.toLowerCase().trim())) ||
        (c.nombre && c.nombre.toLowerCase().trim().includes(targetClean))
      );
    }

    if (!matchComp && selSeg && selSeg.value) {
      const val = selSeg.value;
      matchComp = compList.find(c => c.id === val || c.nombre === val);
    }

    if (!matchComp && compList.length > 0) {
      matchComp = compList[0];
    }

    if (matchComp && selSeg) {
      selSeg.value = matchComp.id || matchComp.nombre;
    }

    if (matchComp) {
      aplicarDatosFiscalesAseguradora(matchComp, orden);
    } else {
      aplicarDatosFiscalesAseguradora(null, orden);
    }
  } else {
    aplicarDatosClienteEnArca(orden);
  }
}

function onSeleccionarAseguradoraFactura(val) {
  if (!val) return;
  const comp = (tarifasSeguros.compañias || []).find(c => c.id === val || c.nombre === val);
  if (!comp) return;
  const currentOrdenId = document.getElementById('arcaSelectOrden')?.value;
  const orden = todasesOrdenes.find(o => o.id === currentOrdenId);
  aplicarDatosFiscalesAseguradora(comp, orden);
}

function aplicarDatosFiscalesAseguradora(comp, orden) {
  const inputNombre = document.getElementById("arcaEmisionRazonSocialRec");
  const inputDoc = document.getElementById("arcaEmisionNroDocRec");
  const selTipoDoc = document.getElementById("arcaEmisionTipoDocRec");
  const selCondIva = document.getElementById("arcaEmisionCondicionIvaRec");
  const inputDom = document.getElementById("arcaEmisionDomicilioRec");
  const selCondVenta = document.getElementById("arcaEmisionCondicionVenta");
  const textDesc = document.getElementById("arcaEmisionDescripcion");

  if (comp) {
    if (inputNombre) inputNombre.value = comp.razonSocial || comp.nombre || "";
    if (inputDoc) inputDoc.value = (comp.cuit || "").replace(/\D/g, "");
    if (selTipoDoc) selTipoDoc.value = "80";

    if (selCondIva) {
      let condMapped = parseCondicionIvaFromApi(comp.condicionIva || "Responsable Inscripto");
      if (condMapped === "Monotributo") condMapped = "Responsable Monotributo";
      selCondIva.value = condMapped;
    }

    if (inputDom) inputDom.value = comp.domicilioFiscal || comp.domicilio || "";
    if (selCondVenta) {
      selCondVenta.value = comp.condicionVenta || ((arcaConfigCache && arcaConfigCache.condicionVentaDefault) ? arcaConfigCache.condicionVentaDefault : "Otros medios de pago electrónico");
    }
  }

  if (!orden) {
    const currentOrdenId = document.getElementById('arcaSelectOrden')?.value;
    if (currentOrdenId) {
      orden = todasesOrdenes.find(o => o.id === currentOrdenId);
    }
  }

  let prodServStr = "";
  let monto = 0;

  if (orden) {
    const nombreCliente = (orden.clienteNombre || orden.cliente || "").trim();
    const polizaSiniestro = (orden.numPoliza || orden.numSiniestro || orden.siniestro || orden.poliza || "").trim();
    prodServStr = [nombreCliente, polizaSiniestro].filter(Boolean).join(" ").toUpperCase();
    monto = parseFloat(orden.presupuesto || orden.montoTotal || orden.honorarioAseguradora || orden.monto || 0);
  } else {
    const itemsActuales = obtenerItemsArcaFormulario();
    if (itemsActuales.length > 0) {
      prodServStr = itemsActuales[0].descripcion ? itemsActuales[0].descripcion.toUpperCase() : "";
      monto = itemsActuales[0].subtotal || itemsActuales[0].precioUnitario || 0;
    }
  }

  if (textDesc) textDesc.value = prodServStr;

  cargarItemsEnTablaArca([{
    codigo: "",
    descripcion: prodServStr,
    cantidad: 1,
    unidad: "98",
    precioUnitario: monto,
    bonifPorcentaje: 0,
    bonifImporte: 0,
    subtotal: monto
  }]);
}

function aplicarDatosClienteEnArca(orden) {
  const inputNombre = document.getElementById("arcaEmisionRazonSocialRec");
  const inputDoc = document.getElementById("arcaEmisionNroDocRec");
  const selTipoDoc = document.getElementById("arcaEmisionTipoDocRec");
  const selCondIva = document.getElementById("arcaEmisionCondicionIvaRec");
  const inputDom = document.getElementById("arcaEmisionDomicilioRec");
  const inputMail = document.getElementById("arcaEmisionEmailRec");
  const selCondVenta = document.getElementById("arcaEmisionCondicionVenta");
  const textDesc = document.getElementById("arcaEmisionDescripcion");

  if (!orden) {
    const currentOrdenId = document.getElementById('arcaSelectOrden')?.value;
    if (currentOrdenId) {
      orden = todasesOrdenes.find(o => o.id === currentOrdenId);
    }
  }

  if (!orden) {
    if (inputNombre) inputNombre.value = "";
    if (inputDoc) inputDoc.value = "";
    if (selTipoDoc) selTipoDoc.value = "96";
    if (selCondIva) selCondIva.value = "Consumidor Final";
    if (inputDom) inputDom.value = "";
    if (inputMail) inputMail.value = "";
    if (selCondVenta) selCondVenta.value = (arcaConfigCache && arcaConfigCache.condicionVentaDefault) ? arcaConfigCache.condicionVentaDefault : "Otros medios de pago electrónico";
    if (textDesc) textDesc.value = "";
    cargarItemsEnTablaArca([{
      codigo: "001",
      descripcion: "",
      cantidad: 1,
      unidad: "98",
      precioUnitario: 0,
      bonifPorcentaje: 0,
      bonifImporte: 0,
      subtotal: 0
    }]);
    return;
  }

  if (inputNombre) inputNombre.value = orden.clienteNombre || "";
  if (inputDom) inputDom.value = orden.clienteDomLoc || orden.clienteDomicilio || orden.domicilio || "";
  if (inputMail) inputMail.value = orden.clienteEmail || orden.email || "";

  const rawDoc = (orden.clienteDniCuit || orden.clienteDni || orden.cuit || "").replace(/\D/g, "");
  if (inputDoc) inputDoc.value = rawDoc;

  if (selTipoDoc) {
    if (rawDoc.length === 11) {
      selTipoDoc.value = "80";
    } else if (rawDoc.length >= 7) {
      selTipoDoc.value = "96";
    } else {
      selTipoDoc.value = "99";
    }
  }

  if (selCondIva) {
    let condMapped = parseCondicionIvaFromApi(orden.condicionIva || "Consumidor Final");
    if (condMapped === "Monotributo") condMapped = "Responsable Monotributo";
    selCondIva.value = condMapped;
  }

  if (selCondVenta) {
    selCondVenta.value = orden.condicionVenta || ((arcaConfigCache && arcaConfigCache.condicionVentaDefault) ? arcaConfigCache.condicionVentaDefault : "Otros medios de pago electrónico");
  }

  const equipoInfo = [orden.equipo || orden.equipoClase, orden.marca || orden.equipoMarca, orden.modelo || orden.equipoModelo].filter(Boolean).join(" ");
  const detalleTrabajo = orden.trabajoRealizado || orden.fallaDeclarada || orden.falla || "Servicio técnico y reparación";
  const descStr = `Reparación de ${equipoInfo || 'equipo'} - ${detalleTrabajo} (Orden N° ${orden.numeroReparacion || '000'})`;

  if (textDesc) textDesc.value = descStr;

  const monto = parseFloat(orden.presupuesto || orden.montoTotal || orden.monto || 0);
  cargarItemsEnTablaArca([{
    codigo: `ORD-${orden.numeroReparacion || '000'}`,
    descripcion: descStr,
    cantidad: 1,
    unidad: "98",
    precioUnitario: monto,
    bonifPorcentaje: 0,
    bonifImporte: 0,
    subtotal: monto
  }]);
}

function onTipoDocChange() {
  const sel = document.getElementById("arcaEmisionTipoDocRec");
  const inputDoc = document.getElementById("arcaEmisionNroDocRec");
  if (!sel || !inputDoc) return;

  if (sel.value === "80") {
    inputDoc.placeholder = "Ej: 20351234567 (11 dígitos sin guiones)";
  } else if (sel.value === "96") {
    inputDoc.placeholder = "Ej: 35123456 (Opcional en Consumidor Final)";
  } else if (sel.value === "99") {
    inputDoc.placeholder = "Sin Documento (99)";
    inputDoc.value = "0";
  } else if (inputDoc.value === "0") {
    inputDoc.value = "";
  }
}

let debounceSearchTimeout = null;

function onNroDocRecInput(inputEl) {
  if (!inputEl) return;
  const selTipo = document.getElementById("arcaEmisionTipoDocRec");
  const rawDoc = inputEl.value.trim().replace(/\D/g, "");

  if (rawDoc.length === 7 || rawDoc.length === 8) {
    if (selTipo && selTipo.value !== "96") {
      selTipo.value = "96"; // DNI
      if (typeof onTipoDocChange === "function") onTipoDocChange();
    }
  } else if (rawDoc.length === 11) {
    if (selTipo && selTipo.value !== "80") {
      selTipo.value = "80"; // CUIT
      if (typeof onTipoDocChange === "function") onTipoDocChange();
    }
  }

  if (rawDoc.length === 7 || rawDoc.length === 8 || rawDoc.length === 11) {
    if (debounceSearchTimeout) clearTimeout(debounceSearchTimeout);
    debounceSearchTimeout = setTimeout(() => {
      buscarDatosClientePorDoc(rawDoc);
    }, 350);
  }
}

function parseCondicionIvaFromApi(val) {
  if (!val) return "Consumidor Final";
  const str = String(val).toUpperCase().trim();
  if (str.includes("INSCRIPTO") || str.includes("RI")) return "Responsable Inscripto";
  if (str.includes("MONOTRIBUTO") || str.includes("RM") || str === "MONOTRIBUTISTA") return "Responsable Monotributo";
  if (str.includes("EXENTO")) return "Exento";
  if (str === "CONSUMIDOR FINAL" || str.includes("FINAL")) return "Consumidor Final";
  return val;
}

async function buscarDatosClientePorDoc(cuitOverride) {
  const inputDoc = document.getElementById("arcaEmisionNroDocRec");
  const btnBuscar = document.getElementById("btnBuscarCuitDoc");
  const rawDoc = (cuitOverride || (inputDoc ? inputDoc.value : "")).trim().replace(/\D/g, "");

  if (!rawDoc || rawDoc === "0") {
    if (!cuitOverride) alert("⚠️ Por favor ingresa un N° de CUIT o DNI para buscar.");
    return;
  }

  if (btnBuscar) {
    btnBuscar.disabled = true;
    btnBuscar.textContent = "⌛";
  }

  let clienteEncontrado = null;

  try {
    const docNum = parseInt(rawDoc, 10);

    // 1) Buscar en documentos ya cargados de 'facturas_arca' (en memoria)
    if (typeof todasFacturasArca !== "undefined" && Array.isArray(todasFacturasArca)) {
      const fLocal = todasFacturasArca.find(f => 
        String(f.nroDocRec || f.cuitRec || f.cuit || "") === rawDoc || 
        (docNum && f.nroDocRec === docNum)
      );
      if (fLocal && fLocal.razonSocialRec) {
        clienteEncontrado = {
          razonSocial: String(fLocal.razonSocialRec || "").toUpperCase(),
          condicionIva: fLocal.condicionIvaRec || "Consumidor Final",
          domicilio: fLocal.domicilioRec || fLocal.domicilioReceptor || fLocal.domicilio || "",
          cuit: rawDoc,
          origen: "facturas_arca"
        };
      }
    }

    // 2) Si no se halló localmente, buscar en la colección 'facturas_arca' en Firestore
    if (!clienteEncontrado) {
      try {
        const qArca = await db.collection("facturas_arca")
          .where("nroDocRec", "==", docNum)
          .limit(1)
          .get();

        if (!qArca.empty) {
          const f = qArca.docs[0].data();
          if (f.razonSocialRec) {
            clienteEncontrado = {
              razonSocial: String(f.razonSocialRec || "").toUpperCase(),
              condicionIva: f.condicionIvaRec || "Consumidor Final",
              domicilio: f.domicilioRec || f.domicilioReceptor || f.domicilio || "",
              cuit: rawDoc,
              origen: "facturas_arca"
            };
          }
        }
      } catch (errArca) {
        console.warn("Consulta Firestore facturas_arca:", errArca);
      }
    }

    // 3) Búsqueda en Firestore 'clientes'
    if (!clienteEncontrado) {
      try {
        const docDirecto = await db.collection("clientes").doc(rawDoc).get();
        if (docDirecto.exists && docDirecto.data()) {
          const d = docDirecto.data();
          clienteEncontrado = {
            razonSocial: String(d.razonSocial || d.nombre || d.nombreCliente || "").toUpperCase(),
            condicionIva: d.condicionIva || d.condicionFiscal || "Consumidor Final",
            domicilio: d.domicilio || d.direccion || d.domicilioFiscal || "",
            cuit: rawDoc,
            origen: "clientes"
          };
        } else {
          const qCuit = await db.collection("clientes").where("cuit", "==", rawDoc).limit(1).get();
          if (!qCuit.empty) {
            const d = qCuit.docs[0].data();
            clienteEncontrado = {
              razonSocial: String(d.razonSocial || d.nombre || d.nombreCliente || "").toUpperCase(),
              condicionIva: d.condicionIva || d.condicionFiscal || "Consumidor Final",
              domicilio: d.domicilio || d.direccion || d.domicilioFiscal || "",
              cuit: rawDoc,
              origen: "clientes"
            };
          }
        }
      } catch (_) {}
    }

    // 4) Búsqueda en Firestore 'ordenes' (por DNI o CUIT)
    if (!clienteEncontrado) {
      try {
        const fieldSearch = rawDoc.length < 11 ? "clienteDNI" : "cuit";
        const qOrd = await db.collection("ordenes").where(fieldSearch, "==", rawDoc).limit(1).get();
        if (!qOrd.empty) {
          const o = qOrd.docs[0].data();
          clienteEncontrado = {
            razonSocial: String(o.clienteNombre || o.nombre || "").toUpperCase(),
            condicionIva: o.condicionIva || "Consumidor Final",
            domicilio: o.clienteDireccion || o.clienteDomicilio || o.domicilio || "",
            cuit: rawDoc,
            origen: "ordenes"
          };
        }
      } catch (_) {}
    }

    await procesarResultadoBusquedaCliente(clienteEncontrado, rawDoc, cuitOverride);
  } catch (err) {
    console.error("Error en buscarDatosClientePorDoc:", err);
    if (!cuitOverride) alert("❌ Error al buscar datos del documento: " + err.message);
  } finally {
    if (btnBuscar) {
      btnBuscar.disabled = false;
      btnBuscar.textContent = "🔍";
    }
  }
}

async function procesarResultadoBusquedaCliente(clienteExistente, rawDoc, cuitOverride) {
  let clienteEncontrado = clienteExistente;
  let errorConsultaApi = null;

  // Si no se halló localmente/Firestore y el documento tiene 7, 8 o 11 dígitos, consultar Worker ARCA
  if (!clienteEncontrado && (rawDoc.length === 7 || rawDoc.length === 8 || rawDoc.length === 11)) {
    try {
      const workerBase = (typeof arcaConfigCache !== 'undefined' && arcaConfigCache && arcaConfigCache.workerUrl && arcaConfigCache.workerUrl.trim()) 
        ? arcaConfigCache.workerUrl.trim() 
        : "https://arca-worker.ezequielservice.workers.dev";
      const cleanWorkerUrl = workerBase.replace(/\/+$/, "");
      const apiUrl = `${cleanWorkerUrl}/api/consultar-cuit?cuit=${rawDoc}`;

      const userObj = (typeof auth !== 'undefined' && auth && auth.currentUser) ? auth.currentUser : (typeof firebase !== 'undefined' && firebase.auth ? firebase.auth().currentUser : null);
      const headers = {};
      if (userObj) {
        const token = await userObj.getIdToken();
        if (token) headers['Authorization'] = "Bearer " + token;
      }

      const resp = await fetch(apiUrl, { headers }).catch(err => {
        errorConsultaApi = err ? (err.message || String(err)) : "Error de red al consultar el Worker";
        return null;
      });

      if (resp) {
        let apiData = null;
        try {
          apiData = await resp.json();
        } catch (eJson) {
          errorConsultaApi = `Error al parsear respuesta JSON de la API (${resp.status})`;
        }

        if (resp.ok && apiData && apiData.ok !== false) {
          if (apiData.razonSocial || apiData.nombre) {
            clienteEncontrado = {
              razonSocial: String(apiData.razonSocial || apiData.nombre || "").toUpperCase(),
              condicionIva: parseCondicionIvaFromApi(apiData.condicionIva),
              domicilio: apiData.domicilio || apiData.domicilioFiscal || apiData.direccion || "",
              cuit: rawDoc,
              origen: "worker_api"
            };
          } else {
            errorConsultaApi = "El servicio respondió sin datos de razón social o nombre";
          }
        } else if (apiData && (apiData.error || apiData.mensaje || apiData.message)) {
          errorConsultaApi = apiData.error || apiData.mensaje || apiData.message;
        } else if (!resp.ok) {
          errorConsultaApi = `HTTP ${resp.status}: ${resp.statusText || "Error al consultar CUIT en el Worker"}`;
        }
      }
    } catch (errApi) {
      console.warn("Consulta API padrón CUIT:", errApi);
      errorConsultaApi = errApi ? (errApi.message || String(errApi)) : "Error inesperado al consultar CUIT";
    }
  }

  // Si se encontraron datos, autocompletar formulario
  if (clienteEncontrado && clienteEncontrado.razonSocial) {
    const inputRazon = document.getElementById("arcaEmisionRazonSocialRec");
    const selCondIva = document.getElementById("arcaEmisionCondicionIvaRec");
    const inputDom = document.getElementById("arcaEmisionDomicilioRec");

    // NOMBRE / RAZÓN SOCIAL RECEPTOR EN MAYÚSCULAS
    const razonUpper = String(clienteEncontrado.razonSocial).trim().toUpperCase();
    if (inputRazon) inputRazon.value = razonUpper;

    // DOMICILIO DEL RECEPTOR
    if (inputDom && clienteEncontrado.domicilio !== undefined) {
      inputDom.value = String(clienteEncontrado.domicilio || "").trim().toUpperCase();
    }

    // CONDICIÓN IVA RECEPTOR
    if (selCondIva && clienteEncontrado.condicionIva) {
      let condMapped = parseCondicionIvaFromApi(clienteEncontrado.condicionIva);
      if (condMapped === "Monotributo") condMapped = "Responsable Monotributo";
      selCondIva.value = condMapped;
      onReceptorCondicionIvaChange();
    }

    // Guardar o actualizar en la colección 'clientes' de Firestore
    try {
      await db.collection("clientes").doc(rawDoc).set({
        cuit: rawDoc,
        dni: rawDoc.length < 11 ? rawDoc : "",
        razonSocial: razonUpper,
        nombre: razonUpper,
        domicilio: clienteEncontrado.domicilio || "",
        condicionIva: clienteEncontrado.condicionIva || "Consumidor Final",
        ultimaActualizacion: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    } catch (_) {}

    if (!cuitOverride) {
      let msg = `✅ Cliente encontrado (${clienteEncontrado.origen || 'Firestore'}):\n${razonUpper}\nCondición IVA: ${clienteEncontrado.condicionIva || 'Consumidor Final'}`;
      if (clienteEncontrado.domicilio) msg += `\nDomicilio: ${clienteEncontrado.domicilio}`;
      alert(msg);
    }
  } else if (!cuitOverride) {
    if (errorConsultaApi) {
      alert(`❌ Error al consultar CUIT: ${errorConsultaApi}`);
    } else {
      alert("⚠️ No se encontraron datos para el N° de documento ingresado.");
    }
  }
}

function onConceptoArcaChange() {
  const selConcepto = document.getElementById("arcaEmisionConcepto");
  const rowFechas = document.getElementById("rowFechasServicio");
  if (!selConcepto || !rowFechas) return;

  const conc = selConcepto.value;
  if (conc === "2" || conc === "3") {
    rowFechas.style.display = "flex";
    const hoy = obtenerFechaHoyLocal();
    const fDesde = document.getElementById("arcaEmisionFechaDesde");
    const fHasta = document.getElementById("arcaEmisionFechaHasta");
    if (fDesde && !fDesde.value) fDesde.value = hoy;
    if (fHasta && !fHasta.value) fHasta.value = hoy;
  } else {
    rowFechas.style.display = "none";
  }
}

async function emitirFacturaArca(event) {
  if (event) event.preventDefault();

  const btnEmitir = document.getElementById("btnEmitirFacturaArca") || event;

  return ejecutarConCarga(btnEmitir, async () => {
    try {
    if (!arcaConfigCache) await cargarDatosFiscalesArca();

    const condFiscalEmisor = arcaConfigCache ? (arcaConfigCache.condicionFiscal || "MONOTRIBUTO") : "MONOTRIBUTO";
    const selTipoCmp = document.getElementById("arcaEmisionTipoCmp");
    const tipoCmp = selTipoCmp ? parseInt(selTipoCmp.value, 10) : 11;
    const metaCmp = TIPOS_COMPROBANTE_ARCA[tipoCmp] || TIPOS_COMPROBANTE_ARCA[11];

    let razonSocialRec = document.getElementById("arcaEmisionRazonSocialRec").value.trim().toUpperCase();
    const condicionIvaRec = document.getElementById("arcaEmisionCondicionIvaRec").value;
    let tipoDocRec = parseInt(document.getElementById("arcaEmisionTipoDocRec").value, 10);
    const nroDocRaw = document.getElementById("arcaEmisionNroDocRec").value.trim().replace(/\D/g, "");
    let nroDocRec = parseInt(nroDocRaw, 10) || 0;

    if (condicionIvaRec === "Consumidor Final") {
      if (!razonSocialRec) {
        razonSocialRec = "CONSUMIDOR FINAL";
      }
      if (!nroDocRec || nroDocRaw === "" || nroDocRaw === "0") {
        tipoDocRec = 99;
        nroDocRec = 0;
      }
    } else {
      if (!razonSocialRec) {
        throw new Error("Debes ingresar el nombre o Razón Social.");
      }
      if (!nroDocRec || nroDocRaw === "" || nroDocRaw === "0") {
        throw new Error("Debes ingresar un N° de Documento / CUIT válido para esta condición de IVA.");
      }
    }

    const concepto = parseInt(document.getElementById("arcaEmisionConcepto").value, 10);
    const fechaDesde = document.getElementById("arcaEmisionFechaDesde").value || obtenerFechaHoyLocal();
    const fechaHasta = document.getElementById("arcaEmisionFechaHasta").value || obtenerFechaHoyLocal();
    const fechaEmisionSel = document.getElementById("arcaEmisionFecha") ? (document.getElementById("arcaEmisionFecha").value || obtenerFechaHoyLocal()) : obtenerFechaHoyLocal();
    const fechaVtoPagoSel = document.getElementById("arcaEmisionFechaVtoPago") ? (document.getElementById("arcaEmisionFechaVtoPago").value || fechaEmisionSel) : fechaEmisionSel;
    const actividadSel = document.getElementById("arcaEmisionActividad") ? document.getElementById("arcaEmisionActividad").value : "952100";
    const domicilioRec = document.getElementById("arcaEmisionDomicilioRec") ? document.getElementById("arcaEmisionDomicilioRec").value.trim() : "";
    const emailRec = document.getElementById("arcaEmisionEmailRec") ? document.getElementById("arcaEmisionEmailRec").value.trim() : "";
    const condicionVenta = document.getElementById("arcaEmisionCondicionVenta") ? document.getElementById("arcaEmisionCondicionVenta").value : "Otros medios de pago electrónico";
    const remitoPtoVta = document.getElementById("arcaRemitoPtoVta") ? (parseInt(document.getElementById("arcaRemitoPtoVta").value, 10) || null) : null;
    const remitoNro = document.getElementById("arcaRemitoNro") ? (parseInt(document.getElementById("arcaRemitoNro").value, 10) || null) : null;
    const otrosTributos = document.getElementById("arcaEmisionOtrosTributos") ? (parseFloat(document.getElementById("arcaEmisionOtrosTributos").value) || 0) : 0;
    const itemsForm = obtenerItemsArcaFormulario();
    const descripcion = document.getElementById("arcaEmisionDescripcion").value.trim();
    const importeTotal = parsearMontoNumero(document.getElementById("arcaEmisionImporteTotal").value);
    const ordenIdSel = document.getElementById("arcaSelectOrden") ? document.getElementById("arcaSelectOrden").value : "";

    if (isNaN(importeTotal) || importeTotal <= 0) throw new Error("Importe total inválido.");

    // Validar Comprobante Asociado en Notas de Crédito
    let cbtesAsoc = [];
    let cbteAsocTexto = "";
    if (metaCmp.esNC || [13, 3, 8].includes(tipoCmp)) {
      const tipoAsoc = parseInt(document.getElementById("arcaCbteAsocTipoCmp").value || 11, 10);
      const ptoVtaAsoc = parseInt(document.getElementById("arcaCbteAsocPtoVta").value, 10);
      const nroAsoc = parseInt(document.getElementById("arcaCbteAsocNroCmp").value, 10);

      if (isNaN(ptoVtaAsoc) || ptoVtaAsoc <= 0 || isNaN(nroAsoc) || nroAsoc <= 0) {
        throw new Error("Para emitir una Nota de Crédito debes indicar el Punto de Venta y N° del Comprobante Original Asociado.");
      }

      cbtesAsoc = [{ Tipo: tipoAsoc, PtoVta: ptoVtaAsoc, Nro: nroAsoc }];
      const metaAsoc = TIPOS_COMPROBANTE_ARCA[tipoAsoc] || {};
      const ptoVtaAsocStr = String(ptoVtaAsoc).padStart(5, '0');
      const nroAsocStr = String(nroAsoc).padStart(8, '0');
      cbteAsocTexto = `${metaAsoc.nombre || 'Factura'} N° ${ptoVtaAsocStr}-${nroAsocStr}`;
    }

    // Calcular Neto e IVA según Condición Fiscal
    let neto = importeTotal;
    let ivaMonto = 0;
    let alicuotaIva = 0;
    let alicuotaIvaId = 3;
    let ivaArray = [];

    if (condFiscalEmisor === "RESPONSABLE_INSCRIPTO") {
      alicuotaIva = parseFloat(document.getElementById("arcaEmisionAlicuotaIva").value || 21);
      const factor = 1 + (alicuotaIva / 100);
      neto = parseFloat((alicuotaIva > 0 ? (importeTotal / factor) : importeTotal).toFixed(2));
      ivaMonto = parseFloat((importeTotal - neto).toFixed(2));

      if (alicuotaIva === 21) alicuotaIvaId = 5;
      else if (alicuotaIva === 10.5) alicuotaIvaId = 4;
      else alicuotaIvaId = 3;

      if (ivaMonto > 0) {
        ivaArray = [{ Id: alicuotaIvaId, BaseImp: neto, Importe: ivaMonto }];
      }
    }

    const modo = arcaConfigCache ? (arcaConfigCache.modo || "SIMULACION_LOCAL") : "SIMULACION_LOCAL";
    const ptoVtaNum = arcaConfigCache ? (arcaConfigCache.ptoVta || 2) : 2;
    const ptoVtaStr = String(ptoVtaNum).padStart(5, '0');

    let nextNro = 1;
    todasFacturasArca.forEach(f => {
      if ((f.tipoCmp === tipoCmp || (!f.tipoCmp && tipoCmp === 11)) && (f.ptoVta === ptoVtaNum || !f.ptoVta)) {
        const n = parseInt(f.nroCmp, 10);
        if (!isNaN(n) && n >= nextNro) nextNro = n + 1;
      }
    });

    let caeResult = "";
    let caeVtoResult = "";
    let nroCmpEmitido = nextNro;
    const fechaHoy = obtenerFechaHoyLocal();
    let resData = null;
    const currentUser = (typeof firebase !== 'undefined' && firebase.auth) ? firebase.auth().currentUser : null;

    if (modo === "SIMULACION_LOCAL") {
      const random12 = Math.floor(100000000000 + Math.random() * 900000000000);
      caeResult = "74" + random12;

      const fVto = new Date();
      fVto.setDate(fVto.getDate() + 10);
      caeVtoResult = obtenerFechaHoyLocal(fVto);

      resData = {
        success: true,
        cae: caeResult,
        caeVto: caeVtoResult,
        nroCmp: nroCmpEmitido,
        emitidoPor: currentUser ? currentUser.email : ""
      };
    } else {
      const workerUrl = arcaConfigCache ? arcaConfigCache.workerUrl : "";
      if (!workerUrl) throw new Error("Falta la URL del Cloudflare Worker.");

      const userObj = (typeof auth !== 'undefined' && auth && auth.currentUser) ? auth.currentUser : (typeof firebase !== 'undefined' && firebase.auth ? firebase.auth().currentUser : null);
      if (!userObj) throw new Error("Usuario no autenticado.");
      const token = await userObj.getIdToken();

      const response = await fetch(`${workerUrl.replace(/\/$/, '')}/api/emitir-factura`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': "Bearer " + token
        },
        body: JSON.stringify({
          ptoVta: ptoVtaNum,
          tipoCmp: tipoCmp,
          importe: importeTotal,
          impNeto: neto,
          impIVA: ivaMonto,
          ivaArray: ivaArray,
          cbtesAsoc: cbtesAsoc,
          tipoDocRec: tipoDocRec,
          nroDocRec: nroDocRec,
          receptorNombre: razonSocialRec.toUpperCase(),
          razonSocialRec: razonSocialRec.toUpperCase(),
          condicionIvaRec: condicionIvaRec,
          domicilioRec: domicilioRec,
          emailRec: emailRec,
          concepto: concepto,
          fechaServDesde: fechaDesde,
          fechaServHasta: fechaHasta
        })
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `Error Worker (${response.status})`);
      }

      resData = await response.json();
      if (!resData.success) throw new Error(resData.error || "El Worker ARCA no devolvió un CAE válido.");

      caeResult = resData.cae;
      caeVtoResult = resData.caeVto;
      if (resData.nroCmp) nroCmpEmitido = parseInt(resData.nroCmp, 10);
    }

    const nroCmpStr = String(nroCmpEmitido).padStart(8, '0');

    let facturaAsociadaNro = null;
    if ((metaCmp.esNC || [13, 3, 8].includes(tipoCmp)) && cbtesAsoc && cbtesAsoc.length > 0) {
      const ptoVtaAsocStr = String(cbtesAsoc[0].PtoVta).padStart(5, '0');
      const nroAsocStr = String(cbtesAsoc[0].Nro).padStart(8, '0');
      facturaAsociadaNro = `${ptoVtaAsocStr}-${nroAsocStr}`;
    }

    const nuevaFacturaDoc = {
      timestampOrden: Date.now(),
      createdAtMs: Date.now(),
      condicionFiscalEmisor: condFiscalEmisor,
      ptoVta: ptoVtaNum,
      ptoVtaStr: ptoVtaStr,
      tipoCmp: tipoCmp,
      tipoCmpNombre: metaCmp.nombre,
      letraCmp: metaCmp.letra,
      codCmp: metaCmp.codigo,
      nroCmp: nroCmpEmitido,
      nroCmpStr: nroCmpStr,
      comprobanteNumeroFormateado: `${ptoVtaStr}-${nroCmpStr}`,
      fechaEmision: fechaEmisionSel,
      fechaVtoPago: fechaVtoPagoSel,
      actividad: actividadSel,
      fechaEmisionISO: new Date().toISOString(),
      cuitEmisor: arcaConfigCache.cuit || "20351234567",
      razonSocialEmisor: arcaConfigCache.razonSocial || "GONZALEZ GERARDO EZEQUIEL",
      domicilioEmisor: arcaConfigCache.domicilioFiscal || "64 3395 - Los Hornos (Las Calles Con Altura Mayores A 900), Buenos Aires",
      leyendaFactura: arcaConfigCache.leyendaFactura || "EZEQUIEL SERVICE | www.ezequielservice.com",
      iibbEmisor: arcaConfigCache.iibb || "",
      inicioActividadesEmisor: arcaConfigCache.inicioActividades || "",
      razonSocialRec: razonSocialRec.toUpperCase(),
      condicionIvaRec: condicionIvaRec,
      tipoDocRec: tipoDocRec,
      nroDocRec: nroDocRec,
      domicilioRec: domicilioRec,
      emailRec: emailRec,
      condicionVenta: condicionVenta,
      remitoPtoVta: remitoPtoVta,
      remitoNro: remitoNro,
      concepto: concepto,
      fechaServDesde: fechaDesde,
      fechaServHasta: fechaHasta,
      descripcion: descripcion,
      items: itemsForm,
      otrosTributos: otrosTributos,
      importe: importeTotal,
      neto: neto,
      iva: ivaMonto,
      alicuotaIva: alicuotaIva,
      alicuotaIvaId: alicuotaIvaId,
      cbtesAsoc: cbtesAsoc,
      cbteAsocTexto: cbteAsocTexto,
      facturaAsociadaNro: facturaAsociadaNro,
      moneda: "PES",
      ctz: 1,
      cae: caeResult,
      caeVto: caeVtoResult,
      modo: modo,
      ordenId: ordenIdSel || null,
      usuarioEmisor: (usuarioActualDoc ? usuarioActualDoc.nombre : "Administrador"),
      emitidoPor: (resData && resData.emitidoPor) ? resData.emitidoPor : (currentUser ? currentUser.email : "")
    };

    const docId = `${tipoCmp}_${ptoVtaNum}_${nroCmpEmitido}`;
    await db.collection("facturas_arca").doc(docId).set(nuevaFacturaDoc, { merge: true });

    // Actualizar vinculación en la orden seleccionada en Firestore
    if (ordenIdSel && docId) {
      try {
        const facturaNumeroStr = `${ptoVtaStr}-${nroCmpStr}`;
        const fechaEmisionReal = fechaEmisionSel || obtenerFechaHoyLocal();
        const fechaVencimientoReal = sumarDiasISO(fechaEmisionReal, 10);

        const datosUpdateOrden = {
          facturaArcaId: docId,
          facturaNumero: facturaNumeroStr,
          facturaFechaEmision: fechaEmisionReal,
          fechaEnvioFactura: fechaEmisionReal,
          facturaVencimiento: fechaVencimientoReal,
          fechaVencimientoFactura: fechaVencimientoReal,
          facturaCae: caeResult,
          facturado: true,
          estadoSeguro: 'Facturado'
        };

        await db.collection("ordenes").doc(ordenIdSel).update(datosUpdateOrden);

        if (typeof todasesOrdenes !== 'undefined' && Array.isArray(todasesOrdenes)) {
          const ordLocal = todasesOrdenes.find(o => o.id === ordenIdSel);
          if (ordLocal) Object.assign(ordLocal, datosUpdateOrden);
        }

        if (typeof renderSeccionAseguradoras === 'function') {
          renderSeccionAseguradoras();
        }
      } catch (errOrden) {
        console.warn("Aviso al vincular orden en Firestore:", errOrden);
      }
    }

    // Actualizar documento de la Factura C original con anulada: true y notaCreditoNro
    if ((metaCmp.esNC || [13, 3, 8].includes(tipoCmp)) && cbtesAsoc && cbtesAsoc.length > 0) {
      const ptoVtaAsocNum = cbtesAsoc[0].PtoVta;
      const nroAsocNum = cbtesAsoc[0].Nro;
      const tipoAsocNum = cbtesAsoc[0].Tipo || 11;
      const ncNumeroStr = `${ptoVtaStr}-${nroCmpStr}`;

      let origId = null;
      const selAsoc = document.getElementById("arcaCbteAsocSelect");
      if (selAsoc && selAsoc.value) {
        origId = selAsoc.value;
      }
      if (!origId) {
        const origDoc = todasFacturasArca.find(f =>
          (f.tipoCmp === tipoAsocNum || (!f.tipoCmp && tipoAsocNum === 11)) &&
          (f.ptoVta === ptoVtaAsocNum || (!f.ptoVta && ptoVtaAsocNum === 2)) &&
          (f.nroCmp === nroAsocNum)
        );
        if (origDoc) origId = origDoc.id;
      }

      if (origId) {
        try {
          await db.collection("facturas_arca").doc(origId).update({
            anulada: true,
            notaCreditoNro: ncNumeroStr
          });
        } catch (errUpdOrig) {
          console.warn("Aviso al marcar Factura original como anulada en Firestore:", errUpdOrig);
        }
      } else {
        try {
          const snapOrig = await db.collection("facturas_arca")
            .where("ptoVta", "==", ptoVtaAsocNum)
            .where("nroCmp", "==", nroAsocNum)
            .get();
          snapOrig.forEach(d => {
            d.ref.update({
              anulada: true,
              notaCreditoNro: ncNumeroStr
            });
          });
        } catch (errQOrig) {
          console.warn("Aviso al buscar y actualizar Factura original:", errQOrig);
        }
      }
    }

    await registrarLog("FACTURA_ARCA_EMITIDA", `${metaCmp.nombre} N° ${ptoVtaStr}-${nroCmpStr} para ${razonSocialRec}`);
    const accionArca = metaCmp.esNC ? "EMITIR_NOTA_CREDITO_C" : "EMITIR_FACTURA_C";
    await registrarAuditoria(accionArca, `Emisión de ${metaCmp.nombre} N° ${ptoVtaStr}-${nroCmpStr} para ${razonSocialRec} ($${importeTotal})`, docId);

    mostrarAlertaCustom(`🎉 ¡${metaCmp.nombre} emitida con éxito!\nN° ${ptoVtaStr}-${nroCmpStr}\nCAE: ${caeResult}`);

    document.getElementById("arcaEmisionRazonSocialRec").value = "";
    document.getElementById("arcaEmisionNroDocRec").value = "";
    if (document.getElementById("arcaEmisionDomicilioRec")) document.getElementById("arcaEmisionDomicilioRec").value = "";
    if (document.getElementById("arcaEmisionEmailRec")) document.getElementById("arcaEmisionEmailRec").value = "";
    document.getElementById("arcaEmisionDescripcion").value = "";
    document.getElementById("arcaEmisionImporteTotal").value = "";
    if (document.getElementById("arcaEmisionOtrosTributos")) document.getElementById("arcaEmisionOtrosTributos").value = "";
    if (document.getElementById("arcaRemitoPtoVta")) document.getElementById("arcaRemitoPtoVta").value = "";
    if (document.getElementById("arcaRemitoNro")) document.getElementById("arcaRemitoNro").value = "";
    if (document.getElementById("arcaSelectOrden")) document.getElementById("arcaSelectOrden").value = "";

    const defConceptoReset = (arcaConfigCache && arcaConfigCache.conceptoDefault) ? String(arcaConfigCache.conceptoDefault) : "3";
    const defCondVentaReset = (arcaConfigCache && arcaConfigCache.condicionVentaDefault) ? arcaConfigCache.condicionVentaDefault : "Otros medios de pago electrónico";

    if (document.getElementById("arcaEmisionConcepto")) {
      document.getElementById("arcaEmisionConcepto").value = defConceptoReset;
      onConceptoArcaChange();
    }
    if (document.getElementById("arcaEmisionCondicionVenta")) {
      document.getElementById("arcaEmisionCondicionVenta").value = defCondVentaReset;
    }

    const hoyReset = obtenerFechaHoyLocal();
    if (document.getElementById("arcaEmisionFecha")) document.getElementById("arcaEmisionFecha").value = hoyReset;
    if (document.getElementById("arcaEmisionFechaVtoPago")) document.getElementById("arcaEmisionFechaVtoPago").value = hoyReset;

    cargarItemsEnTablaArca([]);

    window.open(`factura.html?id=${docId}`, '_blank');
  } catch (err) {
    console.error("Error emitir factura:", err);
    mostrarAlertaCustom("❌ Error al emitir Factura: " + err.message);
  }
  }, "Emitiendo en ARCA...");
}

function renderTablaFacturasArca(lista) {
  const tbody = document.getElementById("tbodyFacturasArca");
  if (!tbody) return;

  if (!lista || lista.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">No hay comprobantes emitidos registrados.</td></tr>`;
    return;
  }

  const listaOrdenada = [...lista].sort((a, b) => compararCronologicamente(a, b, false));

  tbody.innerHTML = "";
  listaOrdenada.forEach(item => {
    const tr = document.createElement("tr");

    const meta = TIPOS_COMPROBANTE_ARCA[item.tipoCmp] || { nombre: item.tipoCmpNombre || "Factura C", esNC: false };
    const isNC = meta.esNC || [13, 3, 8].includes(item.tipoCmp);

    const fechaFmt = item.fechaEmision ? item.fechaEmision.split('-').reverse().join('/') : '-';
    const compNum = item.comprobanteNumeroFormateado || `${String(item.ptoVta || 2).padStart(5, '0')}-${String(item.nroCmp || 0).padStart(8, '0')}`;
    const docLabel = item.tipoDocRec === 80 ? 'CUIT' : (item.tipoDocRec === 96 ? 'DNI' : 'Doc');
    const docNumStr = item.nroDocRec ? item.nroDocRec : 'Consumidor Final';

    // Chequear si está anulada o si existe una NC que la referencia
    let estaAnulada = item.anulada === true;
    let ncNumeroStr = item.notaCreditoNro || null;

    if (!isNC) {
      const ncQueLaAnula = todasFacturasArca.find(f => {
        const metaF = TIPOS_COMPROBANTE_ARCA[f.tipoCmp] || {};
        const esNC = metaF.esNC || [13, 3, 8].includes(f.tipoCmp);
        if (!esNC) return false;

        if (f.facturaAsociadaNro && f.facturaAsociadaNro === compNum) return true;

        if (f.cbtesAsoc && Array.isArray(f.cbtesAsoc) && f.cbtesAsoc.length > 0) {
          const asoc = f.cbtesAsoc[0];
          const t = asoc.Tipo || asoc.tipo || 11;
          const p = asoc.PtoVta || asoc.ptoVta || 2;
          const n = asoc.Nro || asoc.nro || 0;
          const itemTipo = item.tipoCmp || 11;
          const itemPto = item.ptoVta || 2;
          const itemNro = item.nroCmp || 0;
          if (t === itemTipo && p === itemPto && n === itemNro) return true;
        }

        if (f.cbteAsocTexto && f.cbteAsocTexto.includes(compNum)) return true;

        return false;
      });

      if (ncQueLaAnula) {
        estaAnulada = true;
        if (!ncNumeroStr) {
          ncNumeroStr = ncQueLaAnula.comprobanteNumeroFormateado || `${String(ncQueLaAnula.ptoVta || 2).padStart(5, '0')}-${String(ncQueLaAnula.nroCmp || 0).padStart(8, '0')}`;
        }
      }
    }

    // Formato de Importe
    let totalFmt = "";
    let importeStyle = "font-weight: 800; font-size: 0.85rem; color: var(--text-main);";

    if (isNC) {
      totalFmt = `- $ ${(parseFloat(item.importe) || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`;
      importeStyle = "font-weight: 800; font-size: 0.85rem; color: #ef4444;";
    } else {
      totalFmt = `$ ${(parseFloat(item.importe) || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`;
    }

    // Estilos de Fila
    if (isNC) {
      tr.classList.add("row-nc");
      tr.style.setProperty("border-left", "4px solid #ef4444", "important");
      tr.style.setProperty("box-shadow", "inset 4px 0 0 #ef4444", "important");
    } else if (estaAnulada) {
      tr.classList.add("row-anulada");
      tr.style.setProperty("background-color", "#fff5f5", "important");
      tr.style.setProperty("background", "#fff5f5", "important");
    }

    // Informaciones adicionales
    let extraInfoHtml = "";
    if (isNC) {
      let fcAsocNro = item.facturaAsociadaNro || "";
      if (!fcAsocNro && item.cbtesAsoc && Array.isArray(item.cbtesAsoc) && item.cbtesAsoc.length > 0) {
        const asoc = item.cbtesAsoc[0];
        const p = String(asoc.PtoVta || asoc.ptoVta || 2).padStart(5, '0');
        const n = String(asoc.Nro || asoc.nro || 0).padStart(8, '0');
        fcAsocNro = `${p}-${n}`;
      } else if (!fcAsocNro && item.cbteAsocTexto) {
        const match = item.cbteAsocTexto.match(/(\d{5}-\d{8})/);
        if (match) fcAsocNro = match[1];
        else fcAsocNro = item.cbteAsocTexto.replace(/.*N°\s*/, '');
      }

      if (fcAsocNro) {
        extraInfoHtml = `<div style="font-size: 0.72rem; color: #dc2626; font-weight: 600; margin-top: 3px;">↳ Anula FC ${escaparHTML(fcAsocNro)}</div>`;
      }
    } else if (estaAnulada) {
      const ncText = ncNumeroStr ? ` ${ncNumeroStr}` : '';
      extraInfoHtml = `
        <div style="margin-top: 3px;">
          <span style="display: inline-block; font-size: 0.65rem; padding: 2px 6px; border-radius: 4px; font-weight: 700; background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; white-space: nowrap;">
            ANULADA POR NC${escaparHTML(ncText)}
          </span>
        </div>
      `;
    }

    const shareText = `\u{1F4C4} *EZEQUIEL SERVICE - ${meta.nombre}*\nComprobante: N° ${compNum}\nCliente: ${item.razonSocialRec}\nImporte: ${totalFmt}\nCAE: ${item.cae}\n\nVer comprobante digital:\n${window.location.origin}/factura.html?id=${item.id}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

    const btnNC = (isNC || estaAnulada)
      ? ''
      : `<button class="btn-warning" style="padding: 0.35rem 0.6rem; font-size: 0.75rem;" onclick="prepararNotaCreditoArca('${item.id}')" title="Emitir Nota de Crédito / Anulación">↩️ Nota de Crédito</button>`;

    tr.innerHTML = `
      <td data-label="Fecha" style="white-space: nowrap; font-size: 0.8rem;">${escaparHTML(fechaFmt)}</td>
      <td data-label="Comprobante" style="font-weight: 800; font-size: 0.82rem;">
        <span style="display: inline-block; font-size: 0.68rem; padding: 2px 5px; border-radius: 4px; margin-bottom: 2px; font-weight: 800; background: ${isNC ? '#ef4444' : 'var(--primary)'}; color: white;">${escaparHTML(meta.nombre)}</span><br>
        <span style="color: var(--primary); font-family: monospace;">${escaparHTML(compNum)}</span>
        ${extraInfoHtml}
      </td>
      <td data-label="Receptor">
        <strong style="font-size: 0.82rem;">${escaparHTML(item.razonSocialRec || 'CONSUMIDOR FINAL')}</strong><br>
        <span style="font-size: 0.73rem; color: var(--text-muted);">${docLabel}: ${escaparHTML(String(docNumStr))}</span>
      </td>
      <td data-label="Importe" style="${importeStyle}">${totalFmt}</td>
      <td data-label="CAE" style="font-size: 0.75rem; font-family: monospace;">${escaparHTML(item.cae || '-')}</td>
      <td data-label="Acciones">
        <div class="action-buttons" style="display: flex; gap: 4px; flex-wrap: wrap;">
          <button class="btn-secondary" style="padding: 0.35rem 0.6rem; font-size: 0.75rem;" onclick="window.open('factura.html?id=${item.id}', '_blank')" title="Ver Factura">📄 Ver</button>
          ${btnNC}
          <a class="btn-success" style="padding: 0.35rem 0.6rem; font-size: 0.75rem; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;" href="${waUrl}" target="_blank" title="Compartir WhatsApp">💬 WA</a>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function filtrarFacturasArca() {
  const query = (document.getElementById("arcaSearchInput").value || "").toLowerCase().trim();
  if (!query) {
    renderTablaFacturasArca(todasFacturasArca);
    return;
  }
  const filtradas = todasFacturasArca.filter(f => {
    const comp = (f.comprobanteNumeroFormateado || "").toLowerCase();
    const cliente = (f.razonSocialRec || "").toLowerCase();
    const doc = String(f.nroDocRec || "");
    const cae = String(f.cae || "");
    const tipoNombre = (f.tipoCmpNombre || "").toLowerCase();
    return comp.includes(query) || cliente.includes(query) || doc.includes(query) || cae.includes(query) || tipoNombre.includes(query);
  });
  renderTablaFacturasArca(filtradas);
}

window.cargarFacturacionArca = cargarFacturacionArca;
window.toggleArcaConfigPanel = toggleArcaConfigPanel;
window.toggleArcaWorkerUrlInput = toggleArcaWorkerUrlInput;
window.guardarDatosFiscalesArca = guardarDatosFiscalesArca;
window.onCondicionFiscalEmisorChange = onCondicionFiscalEmisorChange;
window.actualizarFormularioEmisionSegunCondicion = actualizarFormularioEmisionSegunCondicion;
window.onReceptorCondicionIvaChange = onReceptorCondicionIvaChange;
window.onTipoCmpChange = onTipoCmpChange;
window.onCbteAsocSelectChange = onCbteAsocSelectChange;
window.prepararNotaCreditoArca = prepararNotaCreditoArca;
window.calcularNetoEIvaArca = calcularNetoEIvaArca;
window.consultarCuitWorker = consultarCuitWorker;
window.consultarCuitNuevaAseguradora = consultarCuitNuevaAseguradora;
window.consultarCuitAseguradoraTabla = consultarCuitAseguradoraTabla;
window.onToggleArcaModoSeguro = onToggleArcaModoSeguro;
window.onSeleccionarAseguradoraFactura = onSeleccionarAseguradoraFactura;
window.aplicarDatosFiscalesAseguradora = aplicarDatosFiscalesAseguradora;
window.aplicarDatosClienteEnArca = aplicarDatosClienteEnArca;
window.vincularOrdenTallerArca = vincularOrdenTallerArca;
window.onTipoDocChange = onTipoDocChange;
window.onNroDocRecInput = onNroDocRecInput;
window.buscarDatosClientePorDoc = buscarDatosClientePorDoc;
window.onConceptoArcaChange = onConceptoArcaChange;
window.emitirFacturaArca = emitirFacturaArca;
window.filtrarFacturasArca = filtrarFacturasArca;
window.cambiarSubtabArca = cambiarSubtabArca;
window.parsearMontoNumero = parsearMontoNumero;
window.formatearImporteEnTiempoReal = formatearImporteEnTiempoReal;
window.onInputImporteTotalArca = onInputImporteTotalArca;
window.agregarLineaItemArca = agregarLineaItemArca;
window.recalcularFilaItemArca = recalcularFilaItemArca;
window.eliminarFilaItemArca = eliminarFilaItemArca;
window.cargarItemsEnTablaArca = cargarItemsEnTablaArca;
window.calcularTotalArcaDesdeTabla = calcularTotalArcaDesdeTabla;
window.obtenerItemsArcaFormulario = obtenerItemsArcaFormulario;

// Lightbox interactive listeners
window.addEventListener('DOMContentLoaded', () => {
  const img = document.getElementById('lightboxImg');
  if (img) {
    img.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      if (lightboxZoomLevel === 1) {
        lightboxZoomLevel = 2;
      } else {
        lightboxZoomLevel = 1;
        lightboxTranslateX = 0;
        lightboxTranslateY = 0;
      }
      aplicarTransformLightbox();
    });

    img.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.deltaY < 0) {
        lightboxZoomIn();
      } else {
        lightboxZoomOut();
      }
    }, { passive: false });

    img.addEventListener('mousedown', (e) => {
      if (lightboxZoomLevel > 1) {
        lightboxIsDragging = true;
        lightboxStartX = e.clientX - lightboxTranslateX;
        lightboxStartY = e.clientY - lightboxTranslateY;
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (lightboxIsDragging && lightboxZoomLevel > 1) {
        lightboxTranslateX = e.clientX - lightboxStartX;
        lightboxTranslateY = e.clientY - lightboxStartY;
        aplicarTransformLightbox();
      }
    });

    window.addEventListener('mouseup', () => {
      lightboxIsDragging = false;
    });
  }

  window.addEventListener('keydown', (e) => {
    const menuModal = document.getElementById('modalMenuOpcionesOrden');
    if (menuModal && menuModal.classList.contains('active')) {
      if (e.key === 'Escape') cerrarMenuOpciones();
    }
    const modal = document.getElementById('lightboxModal');
    if (modal && (modal.style.display === 'flex' || modal.style.display === 'block')) {
      if (e.key === 'Escape') cerrarLightbox();
      else if (e.key === 'ArrowLeft') lightboxNavegar(-1);
      else if (e.key === 'ArrowRight') lightboxNavegar(1);
      else if (e.key === '+' || e.key === '=') lightboxZoomIn();
      else if (e.key === '-') lightboxZoomOut();
      else if (e.key === '0') lightboxResetZoom();
    }
  });
});

/* ==========================================================================
   MENÚ FLOTANTE / HOJA DE OPCIONES DE ORDEN
   ========================================================================== */
function abrirMenuOpciones(event, id) {
  if (event) event.stopPropagation();
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;

  const modal = document.getElementById('modalMenuOpcionesOrden');
  if (!modal) return;

  const safeId = meEsc(orden.id);
  const safeNum = meEsc(orden.numeroReparacion || '000');
  const safeNombre = meEsc((orden.clienteNombre || 'SIN NOMBRE').toUpperCase());
  const safeTel = (orden.clienteTel || '').trim();
  const ocultarTel = (usuarioActualDoc && usuarioActualDoc.restricciones && usuarioActualDoc.restricciones.ocultarTelefonos) || !tienePermiso('clientes_ver_telefonos');
  const cleanTel = (!ocultarTel && safeTel) ? safeTel.replace(/\D/g, '') : '';
  const waNum = cleanTel ? (cleanTel.startsWith('54') ? cleanTel : ('549' + cleanTel.replace(/^0+/, ''))) : '';
  const mapsQuery = obtenerDireccionMaps(orden);

  const headerTitleEl = document.getElementById('menuOpcionesHeaderTitle');
  if (headerTitleEl) {
    headerTitleEl.innerText = `${safeNombre} — N° ${safeNum}`;
  }

  const containerContacto = document.getElementById('menuOpcionesGrupoContacto');
  if (containerContacto) {
    let htmlContacto = '';
    if (!ocultarTel && cleanTel) {
      htmlContacto += `
        <a href="tel:${cleanTel}" class="menu-opcion-item">
          <span class="icon">📞</span>
          <span class="label">Llamar (${meEsc(safeTel)})</span>
        </a>
      `;
    } else {
      htmlContacto += `
        <div class="menu-opcion-item disabled">
          <span class="icon">📞</span>
          <span class="label">Llamar ${ocultarTel ? '(Teléfono Oculto)' : '(Sin Teléfono)'}</span>
        </div>
      `;
    }

    if (!ocultarTel && waNum) {
      htmlContacto += `
        <a href="https://wa.me/${waNum}" target="_blank" onclick="cerrarMenuOpciones()" class="menu-opcion-item wa-item">
          <span class="icon">💬</span>
          <span class="label">Enviar WhatsApp</span>
        </a>
      `;
    } else {
      htmlContacto += `
        <div class="menu-opcion-item disabled">
          <span class="icon">💬</span>
          <span class="label">WhatsApp ${ocultarTel ? '(Teléfono Oculto)' : '(Sin Teléfono)'}</span>
        </div>
      `;
    }

    if (mapsQuery) {
      htmlContacto += `
        <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}" target="_blank" onclick="cerrarMenuOpciones()" class="menu-opcion-item maps-item">
          <span class="icon">🗺️</span>
          <span class="label">Abrir en Maps</span>
        </a>
      `;
    } else {
      htmlContacto += `
        <div class="menu-opcion-item disabled">
          <span class="icon">🗺️</span>
          <span class="label">Maps (Sin Dirección)</span>
        </div>
      `;
    }

    containerContacto.innerHTML = htmlContacto;
  }

  const containerComprobantes = document.getElementById('menuOpcionesGrupoComprobantes');
  if (containerComprobantes) {
    let htmlComp = '';
    if (tienePermiso('docs_imprimir_remito')) {
      const presMontoRemito = Number(orden.cobroMonto || orden.presupuesto) || 0;
      const estUpperRemito = String(orden.estado || '').toUpperCase().trim();
      const esInicialODeminado = presMontoRemito <= 0 || 
        estUpperRemito.includes('PEND. CONTACTO') || 
        estUpperRemito.includes('PEND. COTIZ') || 
        estUpperRemito.includes('COTIZACIÓN DEMORADA') ||
        estUpperRemito.includes('COTIZACION DEMORADA') ||
        estUpperRemito.includes('PEND. APROBA');

      let btnRemitoSalidaHtml = '';
      if (esInicialODeminado) {
        let motivoSalida = 'Requiere presupuesto cargado y estar aprobada o en entrega';
        if (presMontoRemito <= 0) motivoSalida = 'No tiene presupuesto cargado';
        else if (estUpperRemito.includes('PEND. CONTACTO') || estUpperRemito.includes('PEND. COTIZ')) motivoSalida = 'La orden está en etapa de cotización inicial';
        else if (estUpperRemito.includes('PEND. APROBA')) motivoSalida = 'La orden está pendiente de aprobación';

        btnRemitoSalidaHtml = `
          <div class="menu-opcion-item disabled" style="opacity:0.5; cursor:not-allowed;" title="Bloqueado: ${motivoSalida}" onclick="mostrarAlertaCustom('⚠️ No se puede generar Remito Salida: ${motivoSalida}.');">
            <span class="icon">📤</span>
            <span class="label">Remito Salida 🔒</span>
          </div>
        `;
      } else {
        btnRemitoSalidaHtml = `
          <button type="button" class="menu-opcion-item" onclick="cerrarMenuOpciones(); abrirModalSalida('${safeId}');">
            <span class="icon">📤</span>
            <span class="label">Remito Salida</span>
          </button>
        `;
      }

      htmlComp += `
        <button type="button" class="menu-opcion-item" onclick="cerrarMenuOpciones(); abrirModalIngreso('${safeId}');">
          <span class="icon">📥</span>
          <span class="label">Remito Ingreso</span>
        </button>
        ${btnRemitoSalidaHtml}
        <button type="button" class="menu-opcion-item" onclick="cerrarMenuOpciones(); abrirModalIngreso('${safeId}');">
          <span class="icon">👁️</span>
          <span class="label">Ver Ingreso</span>
        </button>
      `;
    }
    htmlComp += `
      <button type="button" class="menu-opcion-item" onclick="cerrarMenuOpciones(); abrirEtiquetaQR('${safeId}');">
        <span class="icon">🏷️</span>
        <span class="label">Código QR</span>
      </button>
    `;
    if (tienePermiso('arca_emitir_factura')) {
      htmlComp += `
        <button type="button" class="menu-opcion-item arca-item" onclick="cerrarMenuOpciones(); facturarOrdenEnArca('${safeId}');">
          <span class="icon">🧾</span>
          <span class="label">Facturar ARCA</span>
        </button>
      `;
    }
    containerComprobantes.innerHTML = htmlComp;
  }

  const containerGestion = document.getElementById('menuOpcionesGrupoGestion');
  if (containerGestion) {
    const estadoMostrar = orden.estado || 'Pend. Cotización';
    const estUpperGest = String(estadoMostrar).toUpperCase().trim();
    const isSegGest = esOrdenSeguro(orden);
    const isRechazadaGest = estUpperGest.includes('RECHAZ') || estUpperGest.includes('DEVUEL') || estUpperGest.includes('SIN REPAR');
    const puedeEditar = tienePermiso('ordenes_editar') && (estadoMostrar !== 'Entregado');

    let iconBtnGest = '🚚';
    let labelBtnGest = 'Coordinar Entrega / Visita';

    if (estUpperGest.includes('PEND. CONTACTO') || estUpperGest.includes('PEND. COTIZ') || estUpperGest.includes('COTIZACIÓN DEMORADA') || estUpperGest.includes('COTIZACION DEMORADA')) {
      iconBtnGest = '📅';
      labelBtnGest = 'Coordinar Visita / Retiro';
    } else if (estUpperGest.includes('PEND. APROBA') || estUpperGest.includes('PEND. APROBACIÓN')) {
      if (isSegGest) {
        iconBtnGest = '📋';
        labelBtnGest = 'Gestión por Plataforma';
      } else {
        iconBtnGest = '💬';
        labelBtnGest = 'Enviar Presupuesto';
      }
    } else if (estUpperGest.includes('APROBAD') || estUpperGest.includes('EN REPARAC') || estUpperGest.includes('REPARAD') || estUpperGest.includes('PEND. ENTREGA') || isRechazadaGest) {
      iconBtnGest = '🚚';
      if (isRechazadaGest) {
        labelBtnGest = 'Coordinar Entrega (No Aprobado)';
      } else {
        labelBtnGest = 'Coordinar Entrega';
      }
    }

    let btnEditarHtml = puedeEditar ? `
      <button type="button" class="menu-opcion-item" onclick="cerrarMenuOpciones(); cargarParaEditar('${safeId}');">
        <span class="icon">✏️</span>
        <span class="label">Editar Orden</span>
      </button>
    ` : `
      <div class="menu-opcion-item disabled">
        <span class="icon">✏️</span>
        <span class="label">Editar Orden (${!tienePermiso('ordenes_editar') ? 'Sin Permiso' : 'Finalizada'})</span>
      </div>
    `;

    let btnEliminarHtml = tienePermiso('ordenes_eliminar') ? `
      <button type="button" class="menu-opcion-item" style="color:#ef4444;" onclick="cerrarMenuOpciones(); eliminarOrden('${safeId}');">
        <span class="icon">🗑️</span>
        <span class="label">Enviar a Papelera</span>
      </button>
    ` : '';

    let btnGarantiaPendEntregaHtml = '';
    if (esEstadoGarantia(estadoMostrar)) {
      btnGarantiaPendEntregaHtml = `
        <button type="button" class="menu-opcion-item" style="color:#16a34a;" onclick="cerrarMenuOpciones(); pasarGarantiaAPendEntrega('${safeId}');">
          <span class="icon">📦</span>
          <span class="label">Pasar a Pend. Entrega</span>
        </button>
      `;
    }

    containerGestion.innerHTML = `
      <button type="button" class="menu-opcion-item" onclick="cerrarMenuOpciones(); abrirWhatsAppContextual('${safeId}');">
        <span class="icon">${iconBtnGest}</span>
        <span class="label">${labelBtnGest}</span>
      </button>
      ${btnGarantiaPendEntregaHtml}
      ${btnEditarHtml}
      ${btnEliminarHtml}
    `;
  }

  modal.classList.add('active');
}

function cerrarMenuOpciones() {
  const modal = document.getElementById('modalMenuOpcionesOrden');
  if (modal) modal.classList.remove('active');
}

function facturarOrdenEnArca(id) {
  const itemMenu = document.getElementById('menuItemFacturacionArca');
  if (typeof cambiarTab === 'function') {
    cambiarTab('tabFacturacionArca', itemMenu);
  }
  const arcaSel = document.getElementById('arcaSelectOrden');
  if (arcaSel) {
    arcaSel.value = id;
    if (typeof vincularOrdenTallerArca === 'function') {
      vincularOrdenTallerArca(id);
    }
  }
}

/* ==========================================================================
   FLUJO Y EVALUACIÓN DE GARANTÍA
   ========================================================================== */
function esEstadoGarantia(estado) {
  if (!estado) return false;
  const estUpper = String(estado).toUpperCase().trim();
  return estUpper === 'INGRESO POR GARANTÍA' || estUpper === 'INGRESO POR GARANTIA' || estUpper === 'GARANTÍA' || estUpper === 'GARANTIA';
}

function onChangeSubOpcionGarantiaRechazo() {
  const radSinCargo = document.getElementById('subOpcionRechazoSinCargo');
  const contenedorExtra = document.getElementById('contenedorMontoExtraGarantia');
  const btnConfirmar = document.getElementById('btnConfirmarRechazoGarantia');

  const esSinCargo = radSinCargo ? radSinCargo.checked : true;

  if (contenedorExtra) {
    contenedorExtra.style.display = esSinCargo ? 'none' : 'block';
  }

  if (btnConfirmar) {
    if (esSinCargo) {
      btnConfirmar.innerText = 'Rechazar Garantía y Pasar a Pend. Entrega';
    } else {
      btnConfirmar.innerText = 'Rechazar Garantía y Sumar Presupuesto Extra';
    }
  }
}

function abrirModalEvaluarGarantia(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;

  const idEl = document.getElementById('evalGarantiaOrdenId');
  if (idEl) idEl.value = id;

  const infoEl = document.getElementById('evalGarantiaOrdenInfo');
  if (infoEl) {
    infoEl.innerHTML = `
      <div><strong>Orden N° ${escaparHTML(orden.numeroReparacion || '')}</strong> — ${escaparHTML((orden.clienteNombre || '').toUpperCase())}</div>
      <div style="margin-top: 4px; color: #64748b; font-size: 0.82rem;">
        <strong>Equipo:</strong> ${escaparHTML(((orden.equipoClase || '') + ' ' + (orden.equipoMarca || '') + ' ' + (orden.equipoModelo || '')).toUpperCase())}<br>
        <strong>Falla Reportada:</strong> ${escaparHTML(orden.fallaDeclarada || 'No especificada')}<br>
        <strong>Presupuesto Inicial:</strong> ${orden.presupuesto ? ('$' + formatearNumero(orden.presupuesto)) : 'Sin monto'}
      </div>
    `;
  }

  const elDetCub = document.getElementById('evalGarantiaDetalleCubierto');
  if (elDetCub) elDetCub.value = orden.presupuestoDetalle ? orden.presupuestoDetalle.replace('[CUBIERTO POR GARANTÍA] ', '') : '';

  const elMotRech = document.getElementById('evalGarantiaMotivoRechazo');
  if (elMotRech) elMotRech.value = orden.motivoRechazoGarantia || '';

  const radSinCargo = document.getElementById('subOpcionRechazoSinCargo');
  const radExtra = document.getElementById('subOpcionRechazoExtra');
  if (orden.presupuestoExtraGarantia && orden.presupuestoExtraGarantia > 0) {
    if (radExtra) radExtra.checked = true;
  } else {
    if (radSinCargo) radSinCargo.checked = true;
  }

  const elMontoNuevo = document.getElementById('evalGarantiaMontoNuevo');
  if (elMontoNuevo) elMontoNuevo.value = orden.presupuestoExtraGarantia ? formatearNumero(orden.presupuestoExtraGarantia) : (orden.presupuesto ? formatearNumero(orden.presupuesto) : '');

  const elDetNuevo = document.getElementById('evalGarantiaDetalleNuevo');
  if (elDetNuevo) elDetNuevo.value = orden.presupuestoDetalle || '';

  onChangeSubOpcionGarantiaRechazo();
  seleccionarOpcionGarantia('CORRESPONDE');

  const modal = document.getElementById('modalEvaluarGarantia');
  if (modal) modal.style.display = 'flex';
}

function cerrarModalEvaluarGarantia() {
  const modal = document.getElementById('modalEvaluarGarantia');
  if (modal) modal.style.display = 'none';
}

function seleccionarOpcionGarantia(opcion) {
  const btnA = document.getElementById('btnTabGarantiaCorresponde');
  const btnB = document.getElementById('btnTabGarantiaNoCorresponde');
  const bloqA = document.getElementById('bloqueGarantiaCorresponde');
  const bloqB = document.getElementById('bloqueGarantiaNoCorresponde');

  if (opcion === 'CORRESPONDE') {
    if (bloqA) bloqA.style.display = 'block';
    if (bloqB) bloqB.style.display = 'none';
    if (btnA) {
      btnA.style.borderColor = '#22c55e';
      btnA.style.background = '#f0fdf4';
      btnA.style.color = '#15803d';
    }
    if (btnB) {
      btnB.style.borderColor = '#cbd5e1';
      btnB.style.background = '#ffffff';
      btnB.style.color = '#64748b';
    }
  } else {
    if (bloqA) bloqA.style.display = 'none';
    if (bloqB) bloqB.style.display = 'block';
    if (btnA) {
      btnA.style.borderColor = '#cbd5e1';
      btnA.style.background = '#ffffff';
      btnA.style.color = '#64748b';
    }
    if (btnB) {
      btnB.style.borderColor = '#ef4444';
      btnB.style.background = '#fef2f2';
      btnB.style.color = '#b91c1c';
    }
  }
}

async function confirmarEvaluacionGarantia(opcion) {
  const idEl = document.getElementById('evalGarantiaOrdenId');
  const id = idEl ? idEl.value : '';
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;

  const numOrden = orden.numeroReparacion || '000';

  if (opcion === 'CORRESPONDE') {
    const elDet = document.getElementById('evalGarantiaDetalleCubierto');
    const detalle = elDet ? elDet.value.trim() : '';
    if (!detalle) {
      return mostrarAlertaCustom("Por favor ingrese el detalle de la reparación cubierta por garantía.");
    }
    const elEstadoDestino = document.getElementById('evalGarantiaEstadoDestino');
    const estadoDestino = elEstadoDestino ? elEstadoDestino.value : 'Pend. Entrega';

    const nuevaUbicacion = verificarYActualizarUbicacionSiCorresponde(orden, estadoDestino);

    const updates = {
      estado: estadoDestino,
      modalidadUbicacion: nuevaUbicacion,
      costoGarantia: 0,
      resolucionGarantia: 'aprobada_sin_cargo',
      presupuestoDetalle: `[CUBIERTO POR GARANTÍA] ${detalle}`,
      esGarantiaCubierta: true,
      etiquetaGarantia: 'CUBIERTO POR GARANTÍA',
      evaluacionGarantia: 'APROBADA_SIN_CARGO',
      fechaEvaluacionGarantiaISO: new Date().toISOString()
    };
    if (estadoDestino === 'Pend. Entrega') {
      updates.fechaFinalizado = new Date().toLocaleDateString('es-AR');
    }

    try {
      await db.collection("ordenes").doc(id).update(updates);
      Object.assign(orden, updates);
      const snap = await db.collection("ordenes").doc(id).get();
      if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
      await registrarLog("GARANTIA_APROBADA", `Garantía aprobada sin cargo ($ 0) para Orden N° ${numOrden}. Estado: ${estadoDestino}`);
      await registrarAuditoria("GARANTIA_EVALUADA", `Garantía correspondida (Sin cargo) para Orden N° ${numOrden}`, id);
      mostrarAlertaCustom(`✅ Garantía aprobada con éxito. La Orden N° ${numOrden} pasó a ${estadoDestino.toUpperCase()} ($ 0).`);
      cerrarModalEvaluarGarantia();
      filtrarOrdenes();
    } catch (err) {
      console.error("Error al aprobar garantía:", err);
      mostrarAlertaCustom("❌ Error al guardar la evaluación de garantía.");
    }

  } else if (opcion === 'NO_CORRESPONDE') {
    const elMotivo = document.getElementById('evalGarantiaMotivoRechazo');
    const motivo = elMotivo ? elMotivo.value.trim() : '';

    const radSinCargo = document.getElementById('subOpcionRechazoSinCargo');
    const esSinCargo = radSinCargo ? radSinCargo.checked : true;

    if (!motivo) {
      return mostrarAlertaCustom("Por favor ingrese el motivo del rechazo de garantía.");
    }

    if (esSinCargo) {
      // Opción A: Sin cargo / Devolución (Sin falla o mal uso / suciedad)
      const nuevaUbicacion = verificarYActualizarUbicacionSiCorresponde(orden, 'Pend. Entrega');
      const updates = {
        estado: 'Pend. Entrega',
        modalidadUbicacion: nuevaUbicacion,
        fechaFinalizado: new Date().toLocaleDateString('es-AR'),
        motivoRechazoGarantia: motivo,
        costoGarantia: 0,
        resolucionGarantia: 'rechazada_sin_cargo',
        esGarantiaCubierta: false,
        evaluacionGarantia: 'RECHAZADA_SIN_CARGO',
        fechaEvaluacionGarantiaISO: new Date().toISOString()
      };

      try {
        await db.collection("ordenes").doc(id).update(updates);
        Object.assign(orden, updates);
        const snap = await db.collection("ordenes").doc(id).get();
        if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
        await registrarLog("GARANTIA_RECHAZADA", `Garantía no corresponde (Sin cargo / Devolución) para Orden N° ${numOrden}. Motivo: ${motivo}. Pasó a Pend. Entrega.`);
        await registrarAuditoria("GARANTIA_EVALUADA", `Garantía no corresponde (Sin cargo) para Orden N° ${numOrden} (Motivo: ${motivo})`, id);
        mostrarAlertaCustom(`⚠️ Garantía rechazada (Sin cargo). La Orden N° ${numOrden} pasó a PEND. ENTREGA.`);
        cerrarModalEvaluarGarantia();
        filtrarOrdenes();
      } catch (err) {
        console.error("Error al rechazar garantía sin cargo:", err);
        mostrarAlertaCustom("❌ Error al guardar la evaluación de garantía.");
      }

    } else {
      // Opción B: Volver a presupuestar (Cobrar extra)
      const elMonto = document.getElementById('evalGarantiaMontoNuevo');
      const montoRaw = elMonto ? elMonto.value.replace(/\D/g, '') : '0';
      const montoVal = parseFloat(montoRaw) || 0;
      const elDetalle = document.getElementById('evalGarantiaDetalleNuevo');
      const detalleNuevo = elDetalle ? elDetalle.value.trim() : '';

      if (montoVal <= 0) {
        return mostrarAlertaCustom("Por favor ingrese un monto válido para el presupuesto extra / nueva reparación.");
      }

      const updates = {
        estado: 'Pend. Aprobación',
        presupuestoExtraGarantia: montoVal,
        presupuestoDetalle: detalleNuevo || `Garantía no corresponde (Extra): ${motivo}`,
        motivoRechazoGarantia: motivo,
        resolucionGarantia: 'rechazada_presupuesto_extra',
        esGarantiaCubierta: false,
        evaluacionGarantia: 'RECHAZADA_PRESUPUESTADA',
        fechaEvaluacionGarantiaISO: new Date().toISOString()
      };

      try {
        await db.collection("ordenes").doc(id).update(updates);
        Object.assign(orden, updates);
        const snap = await db.collection("ordenes").doc(id).get();
        if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
        await registrarLog("GARANTIA_RECHAZADA", `Garantía no corresponde para Orden N° ${numOrden}. Monto extra cotizado: $${montoVal}. Pasó a Pend. Aprobación.`);
        await registrarAuditoria("GARANTIA_EVALUADA", `Garantía no corresponde (Monto extra: $${montoVal}) para Orden N° ${numOrden} (Motivo: ${motivo})`, id);
        mostrarAlertaCustom(`⚠️ Garantía rechazada. Se sumó presupuesto extra de $${montoVal} a la Orden N° ${numOrden} y pasó a PEND. APROBACIÓN.`);
        cerrarModalEvaluarGarantia();
        filtrarOrdenes();
      } catch (err) {
        console.error("Error al rechazar garantía con monto extra:", err);
        mostrarAlertaCustom("❌ Error al guardar la cotización de garantía.");
      }
    }
  }
}

async function pasarGarantiaAPendEntrega(id) {
  const orden = todasesOrdenes.find(o => o.id === id);
  if (!orden) return;
  const numOrden = orden.numeroReparacion || '000';
  if (!confirm(`¿Deseas pasar la Orden N° ${numOrden} en Garantía directamente a PEND. ENTREGA (Sin cargo $ 0)?`)) {
    return;
  }
  const nuevaUbicacion = verificarYActualizarUbicacionSiCorresponde(orden, 'Pend. Entrega');
  const updates = {
    estado: 'Pend. Entrega',
    modalidadUbicacion: nuevaUbicacion,
    costoGarantia: 0,
    resolucionGarantia: 'aprobada_sin_cargo',
    esGarantiaCubierta: true,
    etiquetaGarantia: 'CUBIERTO POR GARANTÍA',
    fechaFinalizado: new Date().toLocaleDateString('es-AR')
  };
  try {
    await db.collection("ordenes").doc(id).update(updates);
    Object.assign(orden, updates);
    const snap = await db.collection("ordenes").doc(id).get();
    if (snap.exists) await publicarSeguimiento({ id: snap.id, ...snap.data() });
    await registrarLog("GARANTIA_PEND_ENTREGA", `Orden N° ${numOrden} pasada de GARANTÍA a PEND. ENTREGA (Sin cargo $ 0)`);
    await registrarAuditoria("GARANTIA_PEND_ENTREGA", `Orden N° ${numOrden} pasada a Pend. Entrega por menú Opciones`, id);
    mostrarAlertaCustom(`✅ Orden N° ${numOrden} pasada a PEND. ENTREGA.`);
    filtrarOrdenes();
  } catch (err) {
    console.error("Error al pasar garantía a Pend. Entrega:", err);
    mostrarAlertaCustom("❌ Error al actualizar el estado de la orden.");
  }
}

window.esEstadoGarantia = esEstadoGarantia;
window.abrirModalEvaluarGarantia = abrirModalEvaluarGarantia;
window.cerrarModalEvaluarGarantia = cerrarModalEvaluarGarantia;
window.seleccionarOpcionGarantia = seleccionarOpcionGarantia;
window.onChangeSubOpcionGarantiaRechazo = onChangeSubOpcionGarantiaRechazo;
window.confirmarEvaluacionGarantia = confirmarEvaluacionGarantia;
window.pasarGarantiaAPendEntrega = pasarGarantiaAPendEntrega;
window.onChangeModalidadUbicacion = onChangeModalidadUbicacion;
window.actualizarEstadoCamposModalidad = actualizarEstadoCamposModalidad;
window.abrirMenuOpciones = abrirMenuOpciones;
window.cerrarMenuOpciones = cerrarMenuOpciones;
window.facturarOrdenEnArca = facturarOrdenEnArca;

let _ultimoResumenTallerIA = null;
let _auditoriaChatHistorialData = [];

/* ==========================================================================
   MÓDULO DE AUDITORÍA INTELIGENTE CON IA (Gemini 2.5 Flash)
   ========================================================================== */

let _ultimoReporteIAText = "";

async function limpiarSilenciosamenteUbicacionEntregadas() {
  if (typeof todasesOrdenes === 'undefined' || !Array.isArray(todasesOrdenes)) return;
  const promesas = [];
  todasesOrdenes.forEach(o => {
    if (!o) return;
    const est = String(o.estado || '').toUpperCase();
    const esEntregada = (est === 'ENTREGADO' || est === 'ENTREGADA' || (est.includes('ENTREGAD') && !est.includes('PEND')));
    const ubic = String(o.ubicacion || o.modalidadUbicacion || '').toUpperCase();
    const esEnTaller = (ubic === 'TALLER' || ubic.includes('TALLER') || ubic === 'EN TALLER' || ubic === 'ESTANTERÍA' || ubic === 'DEPÓSITO');

    if (esEntregada && (esEnTaller || ubic !== 'ENTREGADO AL CLIENTE')) {
      o.ubicacion = 'ENTREGADO AL CLIENTE';
      o.modalidadUbicacion = 'ENTREGADO AL CLIENTE';
      if (o.modalidadIngreso !== undefined || o.modalidadIngreso) o.modalidadIngreso = 'ENTREGADO AL CLIENTE';

      if (o.id && typeof db !== 'undefined' && db) {
        const updateObj = {
          ubicacion: 'ENTREGADO AL CLIENTE',
          modalidadUbicacion: 'ENTREGADO AL CLIENTE'
        };
        if (o.modalidadIngreso !== undefined || o.modalidadIngreso) updateObj.modalidadIngreso = 'ENTREGADO AL CLIENTE';
        promesas.push(
          db.collection("ordenes").doc(o.id).update(updateObj).catch(err => {
            console.warn(`Limpieza silenciosa falló en orden ${o.id}:`, err);
          })
        );
      }
    }
  });

  if (promesas.length > 0) {
    await Promise.allSettled(promesas);
  }
}

async function asegurarDatosFirestoreAudit() {
  if (typeof db === 'undefined' || !db) return;
  const promesas = [];

  if (!window.todasesOrdenes || !Array.isArray(window.todasesOrdenes) || window.todasesOrdenes.length === 0) {
    promesas.push(
      db.collection("ordenes").get().then(snap => {
        const arr = [];
        snap.forEach(doc => arr.push({ id: doc.id, ...doc.data() }));
        window.todasesOrdenes = arr;
      }).catch(e => console.warn("Error leyendo ordenes desde Firestore para auditoría:", e))
    );
  }

  if (!window.todasFacturasArca || !Array.isArray(window.todasFacturasArca) || window.todasFacturasArca.length === 0) {
    promesas.push(
      db.collection("facturas_arca").get().then(snap => {
        const arr = [];
        snap.forEach(doc => arr.push({ id: doc.id, ...doc.data() }));
        window.todasFacturasArca = arr;
      }).catch(e => console.warn("Error leyendo facturas_arca desde Firestore para auditoría:", e))
    );
  }

  if (!window.coleccionCajaDocs || !Array.isArray(window.coleccionCajaDocs) || window.coleccionCajaDocs.length === 0) {
    window.coleccionCajaDocs = [];
    promesas.push(
      db.collection("caja").get().then(snap => {
        const arr = [];
        snap.forEach(doc => arr.push({ id: doc.id, ...doc.data() }));
        window.coleccionCajaDocs = arr;
      }).catch(e => console.warn("Error leyendo caja desde Firestore para auditoría:", e))
    );
  }

  if (!window.coleccionAseguradorasDocs || !Array.isArray(window.coleccionAseguradorasDocs) || window.coleccionAseguradorasDocs.length === 0) {
    window.coleccionAseguradorasDocs = [];
    promesas.push(
      db.collection("aseguradoras").get().then(snap => {
        const arr = [];
        snap.forEach(doc => arr.push({ id: doc.id, ...doc.data() }));
        window.coleccionAseguradorasDocs = arr;
      }).catch(e => console.warn("Error leyendo aseguradoras desde Firestore para auditoría:", e))
    );
  }

  if (promesas.length > 0) {
    await Promise.allSettled(promesas);
  }
}

function verificarFacturaVinculada(o, facturasArca) {
  if (!o) return false;
  if (o.facturaArcaId) return true;
  if (o.facturaCae && String(o.facturaCae).trim() !== '' && String(o.facturaCae).trim() !== '-') return true;
  if (o.cae && String(o.cae).trim() !== '' && String(o.cae).trim() !== '-') return true;

  const numFact = String(o.facturaNumero || '').trim().toUpperCase();
  if (numFact && numFact !== '-' && numFact !== 'PENDIENTE' && numFact !== 'SIN FACTURA' && numFact !== 'NO') {
    return true;
  }

  if (Array.isArray(facturasArca) && facturasArca.length > 0) {
    const safeOrdId = String(o.id || '');
    const safeNumRep = String(o.numeroReparacion || '').replace(/\D/g, '');

    const found = facturasArca.some(f => {
      if (f.ordenId && String(f.ordenId) === safeOrdId) return true;
      if (safeNumRep) {
        const fNumRep = String(f.numeroOrden || f.numeroReparacion || f.ordenNumero || '').replace(/\D/g, '');
        if (fNumRep && fNumRep === safeNumRep) return true;
      }
      return false;
    });
    if (found) return true;
  }

  return false;
}

function obtenerAnioYMesFactura(f) {
  if (!f) return { y: null, m: null };
  const str = String(f.fechaEmision || f.fechaEmisionISO || f.fecha || '');
  if (!str) return { y: null, m: null };
  if (/^\d{4}-\d{2}/.test(str)) {
    const parts = str.split('-');
    return { y: parseInt(parts[0], 10), m: parseInt(parts[1], 10) };
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(str)) {
    const parts = str.split('/');
    return { y: parseInt(parts[2], 10), m: parseInt(parts[1], 10) };
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    return { y: d.getFullYear(), m: d.getMonth() + 1 };
  }
  return { y: null, m: null };
}

async function ejecutarAuditoriaIA() {
  const userObj = (typeof auth !== 'undefined' && auth && auth.currentUser) 
    ? auth.currentUser 
    : (typeof firebase !== 'undefined' && firebase && firebase.auth ? firebase.auth().currentUser : null);

  if (!userObj) {
    if (typeof mostrarAlertaCustom === 'function') {
      mostrarAlertaCustom("⚠️ Debe iniciar sesión para ejecutar la Auditoría con IA.");
    } else {
      alert("Debe iniciar sesión para ejecutar la Auditoría con IA.");
    }
    return;
  }

  const modal = document.getElementById('modalAuditoriaIA');
  const loading = document.getElementById('auditoriaLoadingState');
  const content = document.getElementById('auditoriaResultadosContent');
  const btnCopiar = document.getElementById('btnCopiarReporteIA');

  if (modal) modal.style.display = 'flex';
  if (loading) loading.style.display = 'flex';
  if (content) content.style.display = 'none';
  if (btnCopiar) btnCopiar.style.display = 'none';

  try {
    // 1) Limpieza silenciosa de órdenes entregadas en taller
    await limpiarSilenciosamenteUbicacionEntregadas();

    // 2) Lectura directa / aseguramiento de colecciones desde Firestore
    await asegurarDatosFirestoreAudit();

    // 3) Recopilar resumen completo para la IA
    const resumenTaller = recopilarResumenTallerIA();
    _ultimoResumenTallerIA = resumenTaller;
    const workerBase = (typeof arcaConfigCache !== 'undefined' && arcaConfigCache && arcaConfigCache.workerUrl && arcaConfigCache.workerUrl.trim()) 
      ? arcaConfigCache.workerUrl.trim() 
      : "https://arca-ezequielservice.curly-pine-1ab7.workers.dev";
    const cleanWorkerUrl = workerBase.replace(/\/+$/, "");
    const token = await userObj.getIdToken();

    const resp = await fetch(`${cleanWorkerUrl}/api/auditar-ia`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json', 
        'Authorization': 'Bearer ' + token 
      },
      body: JSON.stringify(resumenTaller)
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.ok || data.error) {
      throw new Error(data.error || "No se pudo obtener el diagnóstico del Worker.");
    }

    renderResultadosAuditoriaIA(data);

  } catch (err) {
    console.error("Error al ejecutar la Auditoría con IA:", err);
    if (loading) loading.style.display = 'none';
    if (content) {
      content.style.display = 'flex';
      content.innerHTML = `
        <div style="background: #fef2f2; border: 1px solid #fca5a5; padding: 1.2rem; border-radius: 8px; color: #991b1b; width: 100%;">
          <h4 style="margin: 0 0 0.5rem 0; font-weight: 800; font-size: 1rem;">❌ Error en el análisis con IA</h4>
          <p style="margin: 0; font-size: 0.85rem; line-height: 1.4;">${err.message || String(err)}</p>
          <button onclick="ejecutarAuditoriaIA()" style="margin-top: 1rem; background: #dc2626; color: #fff; border: none; padding: 0.5rem 1rem; border-radius: 6px; cursor: pointer; font-weight: 700; font-size: 0.85rem;">🔄 Reintentar Diagnóstico</button>
        </div>
      `;
    }
  }
}
function recopilarResumenTallerIA() {
  const ahora = new Date();
  const h24 = 24 * 60 * 60 * 1000;
  const mesActualNum = ahora.getMonth() + 1;
  const anioActualNum = ahora.getFullYear();

  const activas = (typeof todasesOrdenes !== 'undefined' && Array.isArray(todasesOrdenes)) 
    ? todasesOrdenes.filter(o => !o.eliminado) 
    : [];

  const parseFecha = (str) => {
    if (!str) return null;
    if (str instanceof Date) return str;
    if (typeof str === 'object' && str.seconds) return new Date(str.seconds * 1000);
    const p = String(str).split('/');
    if (p.length === 3) {
      const d = parseInt(p[0], 10), m = parseInt(p[1], 10) - 1, y = parseInt(p[2], 10);
      return new Date(y, m, d);
    }
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  };

  const demorasContacto = [];
  const demorasCotizacion = [];
  const inconsistenciasUbicacion = [];
  const entregasSinFactura = [];
  const facturasVencidas = [];
  let entregasConFacturaCant = 0;

  activas.forEach(o => {
    const est = o.estado || '';
    const ubic = o.modalidadUbicacion || o.ubicacion || 'Taller';
    const fIngreso = parseFecha(o.fechaIngreso || o.fecha);
    const diasIngreso = fIngreso ? Math.floor((ahora - fIngreso) / h24) : 0;
    const numRep = o.numeroReparacion || o.id;
    const cliente = (o.clienteNombre || 'Sin Nombre').trim();

    if (est === 'Pend. Contacto (48hs)' || (est.toLowerCase().includes('contacto') && diasIngreso >= 2)) {
      demorasContacto.push({ id: o.id, numeroOrden: numRep, cliente, dias: diasIngreso, detalle: `Orden N° ${numRep} (${cliente}): ${diasIngreso} día(s) sin registrar contacto.` });
    }

    if (est === 'Cotización Demorada' || (est === 'Pend. Cotización' && diasIngreso >= 7)) {
      demorasCotizacion.push({ id: o.id, numeroOrden: numRep, cliente, dias: diasIngreso, detalle: `Orden N° ${numRep} (${cliente}): ${diasIngreso} días en cotización sin presupuestar.` });
    }

    const estUpper = est.toUpperCase();
    const esEntregadoOListo = (estUpper === 'PEND. ENTREGA' || estUpper === 'ENTREGADO' || estUpper === 'ENTREGADA');
    const esUbicTaller = (ubic === 'Taller' || ubic === 'Estantería' || ubic === 'Depósito' || ubic.toUpperCase().includes('TALLER'));
    const esReparando = (est === 'En Reparación' || est === 'Pend. Cotización' || est === 'Presupuestada');
    const esUbicCliente = (ubic === 'Cliente' || ubic === 'Entregado' || ubic === 'Ruta' || ubic === 'ENTREGADO AL CLIENTE');

    if (esEntregadoOListo && esUbicTaller) {
      inconsistenciasUbicacion.push({ id: o.id, numeroOrden: numRep, estado: est, ubicacion: ubic, detalle: `Orden N° ${numRep} (${cliente}) figura "${est}" pero su ubicación en sistema marca "${ubic}".` });
    } else if (esReparando && esUbicCliente) {
      inconsistenciasUbicacion.push({ id: o.id, numeroOrden: numRep, estado: est, ubicacion: ubic, detalle: `Orden N° ${numRep} (${cliente}) figura en proceso ("${est}") pero su ubicación indica fuera del taller ("${ubic}").` });
    }

    const esEntregadaTotal = (estUpper === 'ENTREGADO' || estUpper === 'ENTREGADA' || (estUpper.includes('ENTREGAD') && !estUpper.includes('PEND')));
    if (esEntregadaTotal) {
      const tieneFactura = verificarFacturaVinculada(o, todasFacturasArca);
      const montoCobro = parseFloat(o.cobroMonto || o.presupuesto || o.montoTotal || 0);

      if (tieneFactura) {
        entregasConFacturaCant++;
      } else if (montoCobro > 0) {
        entregasSinFactura.push({
          id: o.id,
          numeroOrden: numRep,
          cliente: cliente,
          monto: montoCobro,
          fechaEntrega: o.fechaEntrega || o.fechaEntregaISO || '-',
          facturaNumero: o.facturaNumero || 'SIN FACTURA',
          detalle: `Orden N° ${numRep} (${cliente}) entregada por $${montoCobro.toLocaleString('es-AR')} sin comprobante fiscal (Factura C) vinculado.`
        });
      }
    }
  });

  // Cálculo real de facturación ARCA (Mes actual y Año)
  let cantArcaMes = 0;
  let totalArcaMes = 0;
  let cantArcaAnio = 0;
  let totalArcaAnio = 0;

  if (typeof todasFacturasArca !== 'undefined' && Array.isArray(todasFacturasArca)) {
    todasFacturasArca.forEach(f => {
      const imp = parseFloat(f.importe || f.impTotal || f.montoTotal || f.monto || 0);
      const { y, m } = obtenerAnioYMesFactura(f);
      if (y === anioActualNum) {
        cantArcaAnio++;
        totalArcaAnio += imp;
        if (m === mesActualNum) {
          cantArcaMes++;
          totalArcaMes += imp;
        }
      }

      const fEmision = parseFecha(f.fechaEmision || f.fecha);
      const diasEmision = fEmision ? Math.floor((ahora - fEmision) / h24) : 0;
      const esPendPago = f.estadoPago === 'PENDIENTE' || f.estado === 'Pendiente de Pago';
      if (esPendPago && diasEmision >= 10) {
        facturasVencidas.push({
          comprobante: f.comprobanteNumeroFormateado || f.nroCmp || f.id,
          cliente: f.razonSocialRec || 'Cliente',
          importe: imp,
          dias: diasEmision,
          detalle: `Factura N° ${f.comprobanteNumeroFormateado || f.nroCmp} (${f.razonSocialRec || 'Cliente'}) pendiente de pago hace ${diasEmision} días.`
        });
      }
    });
  }

  // Cobros de aseguradoras pendientes y con >10 días desde facturaFechaEmision
  const cobrosAseguradoraPendientes = [];
  const aseguradorasPendientesCobroMas10Dias = [];

  activas.forEach(o => {
    const esSeg = (typeof esOrdenSeguro === 'function') ? esOrdenSeguro(o) : (o.esSeguro || o.numCompaniaSeguro || o.aseguradora);
    if (!esSeg) return;

    const estSeg = o.estadoSeguro || 'Pendiente';
    const esPendCobro = estSeg.toUpperCase().includes('PENDIENTE') || estSeg.toUpperCase().includes('FACTURADO') || o.cobroMetodo === 'Aseguradora (Pendiente)';
    if (!esPendCobro) return;

    const fEmisionStr = o.facturaFechaEmision || o.fechaEnvioFactura || o.fechaFactura || o.facturaFecha || '';
    const fEmisionDate = parseFecha(fEmisionStr);
    const diasFactura = fEmisionDate ? Math.floor((ahora - fEmisionDate) / h24) : 0;
    const montoOrd = parseFloat(o.cobroMonto || o.presupuesto || o.montoTotal || 0);

    const itemSeg = {
      id: o.id,
      numeroOrden: o.numeroReparacion || o.id,
      cliente: (o.clienteNombre || 'Sin Nombre').trim(),
      aseguradora: o.aseguradora || o.numCompaniaSeguro || 'Seguro',
      monto: montoOrd,
      estadoSeguro: estSeg,
      facturaNumero: o.facturaNumero || '-',
      facturaFechaEmision: fEmisionStr || '-',
      diasTranscurridosFactura: diasFactura
    };

    cobrosAseguradoraPendientes.push(itemSeg);

    if (fEmisionDate && diasFactura > 10) {
      aseguradorasPendientesCobroMas10Dias.push({
        ...itemSeg,
        detalle: `Orden de Aseguradora N° ${itemSeg.numeroOrden} (${itemSeg.aseguradora} - ${itemSeg.cliente}) con Factura N° ${itemSeg.facturaNumero} emitida el ${fEmisionStr} lleva ${diasFactura} días pendiente de cobro ($${montoOrd.toLocaleString('es-AR')}).`
      });
    }
  });

  const conteoEstados = {};
  activas.forEach(o => { const st = o.estado || 'Otros'; conteoEstados[st] = (conteoEstados[st] || 0) + 1; });

  const totalEntregadas = activas.filter(o => {
    const st = String(o.estado || '').toUpperCase();
    return st === 'ENTREGADO' || st === 'ENTREGADA' || (st.includes('ENTREGAD') && !st.includes('PEND'));
  }).length;

  return {
    fechaConsulta: ahora.toLocaleDateString('es-AR'),
    regimenFiscal: "Monotributista - Emite únicamente Factura C (nunca Factura B)",
    condicionFiscalTaller: {
      regimen: "Monotributo",
      tipoComprobanteEmitido: "Factura C únicamente (Nunca Factura B)",
      nota: "El taller opera como Monotributista y emite exclusivamente comprobantes Tipo C (Factura C). Jamás emite Facturas B ni A."
    },
    totalOrdenesActivas: activas.length,
    conteoPorEstado: conteoEstados,
    ordenesEntregadasStatus: {
      totalEntregadas: totalEntregadas,
      entregadasConFactura: entregasConFacturaCant,
      entregadasSinFacturaCant: entregasSinFactura.length,
      detalleSinFactura: entregasSinFactura
    },
    facturacionRealArca: {
      mesActual: {
        mes: mesActualNum,
        anio: anioActualNum,
        cantidadFacturas: cantArcaMes,
        montoTotalFacturado: totalArcaMes
      },
      anioActual: {
        anio: anioActualNum,
        cantidadFacturas: cantArcaAnio,
        montoTotalFacturado: totalArcaAnio
      },
      totalComprobantesRegistrados: (typeof todasFacturasArca !== 'undefined' && Array.isArray(todasFacturasArca)) ? todasFacturasArca.length : 0
    },
    alertasOperativas: {
      demorasContacto48hs: demorasContacto,
      demorasCotizacion7d: demorasCotizacion,
      inconsistenciasUbicacion: inconsistenciasUbicacion,
      entregasSinFactura: entregasSinFactura
    },
    alertasFinancieras: {
      facturasVencidas10d: facturasVencidas,
      cobrosAseguradorasPendientes: cobrosAseguradoraPendientes,
      aseguradorasPendientesCobroMas10Dias: aseguradorasPendientesCobroMas10Dias,
      totalComprobantesArca: (typeof todasFacturasArca !== 'undefined' && Array.isArray(todasFacturasArca)) ? todasFacturasArca.length : 0
    },
    movimientosCaja: (typeof window.coleccionCajaDocs !== 'undefined' && Array.isArray(window.coleccionCajaDocs)) ? window.coleccionCajaDocs.length : 0,
    catalogosAseguradoras: (typeof window.coleccionAseguradorasDocs !== 'undefined' && Array.isArray(window.coleccionAseguradorasDocs)) ? window.coleccionAseguradorasDocs.length : 0
  };
}

function renderResultadosAuditoriaIA(data) {
  const loading = document.getElementById('auditoriaLoadingState');
  const content = document.getElementById('auditoriaResultadosContent');
  const btnCopiar = document.getElementById('btnCopiarReporteIA');

  if (loading) loading.style.display = 'none';
  if (content) content.style.display = 'flex';
  if (btnCopiar) btnCopiar.style.display = 'inline-flex';

  const containerAnomalias = document.getElementById('containerAnomaliasIA');
  const containerFinanzas = document.getElementById('containerFinanzasIA');
  const containerConsejos = document.getElementById('containerConsejosIA');
  const badgeCant = document.getElementById('badgeCantAnomalias');

  const anomalias = Array.isArray(data.anomalias) ? data.anomalias : [];
  const finanzas = Array.isArray(data.finanzas) ? data.finanzas : [];
  const consejos = Array.isArray(data.consejos) ? data.consejos : [];

  if (badgeCant) {
    badgeCant.textContent = `${anomalias.length} detectada${anomalias.length === 1 ? '' : 's'}`;
  }

  if (containerAnomalias) {
    if (anomalias.length === 0) {
      containerAnomalias.innerHTML = `<div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 0.8rem; border-radius: 8px; color: #166534; font-size: 0.85rem; font-weight: 600;">✅ No se detectaron anomalías operativas críticas.</div>`;
    } else {
      let htmlAnomalias = '';
      anomalias.forEach(item => {
        const esAlta = (item.nivel || '').toLowerCase() === 'alta';
        const numOrd = String(item.numeroOrden || '').replace(/\D/g, '');
        let btnAcceso = '';
        if (numOrd && typeof todasesOrdenes !== 'undefined') {
          const ord = todasesOrdenes.find(o => String(o.numeroReparacion || o.id).replace(/\D/g, '') === numOrd || o.id === item.numeroOrden);
          if (ord) {
            btnAcceso = `<div style="margin-top: 6px; text-align: right;"><button type="button" onclick="abrirOrdenDesdeAuditoria('${ord.id}')" style="background: #0284c7; color: #fff; border: none; padding: 0.3rem 0.7rem; border-radius: 6px; font-size: 0.75rem; cursor: pointer; font-weight: 700;">🔍 Abrir Orden #${ord.numeroReparacion || item.numeroOrden}</button></div>`;
          }
        }
        htmlAnomalias += `<div style="background: var(--card, #ffffff); border: 1px solid var(--border, #cbd5e1); border-left: 5px solid ${esAlta ? '#dc2626' : '#f59e0b'}; padding: 0.8rem 1rem; border-radius: 8px; display: flex; flex-direction: column; gap: 4px;"><div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px;"><span style="font-weight: 800; font-size: 0.88rem; color: var(--text-main, #0f172a);">${esAlta ? '🚨' : '⚠️'} ${item.titulo || 'Anomalía Operativa'}</span><span style="background: ${esAlta ? '#fee2e2' : '#fef3c7'}; color: ${esAlta ? '#991b1b' : '#92400e'}; font-size: 0.7rem; font-weight: 800; padding: 0.15rem 0.55rem; border-radius: 4px; text-transform: uppercase;">Nivel ${esAlta ? 'ALTA' : 'MEDIA'}</span></div><p style="margin: 0.2rem 0; font-size: 0.83rem; color: var(--text-muted, #475569); line-height: 1.45;">${item.detalle || ''}</p>${btnAcceso}</div>`;
      });
      containerAnomalias.innerHTML = htmlAnomalias;
    }
  }

  if (containerFinanzas) {
    if (finanzas.length === 0) {
      containerFinanzas.innerHTML = `<div style="background: var(--card, #ffffff); border: 1px solid var(--border, #cbd5e1); padding: 0.8rem; border-radius: 8px; color: var(--text-muted, #64748b); font-size: 0.85rem;">No hay observaciones de facturación ni alertas adicionales.</div>`;
    } else {
      let htmlFinanzas = '';
      finanzas.forEach(item => {
        const texto = typeof item === 'string' ? item : (item.detalle || item.observacion || JSON.stringify(item));
        htmlFinanzas += `<div style="background: var(--card, #ffffff); border: 1px solid var(--border, #cbd5e1); border-left: 4px solid #0284c7; padding: 0.75rem 0.95rem; border-radius: 8px; font-size: 0.84rem; color: var(--text-main, #1e293b); display: flex; align-items: flex-start; gap: 8px;"><span style="font-size: 1rem;">💵</span><div style="flex: 1;">${texto}</div></div>`;
      });
      containerFinanzas.innerHTML = htmlFinanzas;
    }
  }

  if (containerConsejos) {
    if (consejos.length === 0) {
      containerConsejos.innerHTML = `<div style="background: var(--card, #ffffff); border: 1px solid var(--border, #cbd5e1); padding: 0.8rem; border-radius: 8px; color: var(--text-muted, #64748b); font-size: 0.85rem;">No se registraron recomendaciones particulares para el día de hoy.</div>`;
    } else {
      let htmlConsejos = '';
      consejos.forEach(item => {
        const texto = typeof item === 'string' ? item : (item.detalle || item.recomendacion || JSON.stringify(item));
        htmlConsejos += `<div style="background: var(--card, #ffffff); border: 1px solid var(--border, #cbd5e1); border-left: 4px solid #7c3aed; padding: 0.75rem 0.95rem; border-radius: 8px; font-size: 0.84rem; color: var(--text-main, #1e293b); display: flex; align-items: flex-start; gap: 8px;"><span style="font-size: 1rem;">💡</span><div style="flex: 1;">${texto}</div></div>`;
      });
      containerConsejos.innerHTML = htmlConsejos;
    }
  }

  _ultimoReporteIAText = generarTextoReporteIA(anomalias, finanzas, consejos);
}

function generarTextoReporteIA(anomalias, finanzas, consejos) {
  let txtReporte = `==================================================\n`;
  txtReporte += `🧠 AUDITORÍA INTELIGENTE CON IA - EZEQUIEL SERVICE\n`;
  txtReporte += `Fecha: ${new Date().toLocaleDateString('es-AR')}\n`;
  txtReporte += `==================================================\n\n`;

  txtReporte += `🚨 1. ANOMALÍAS DETECTADAS (${anomalias.length})\n`;
  if (anomalias.length === 0) {
    txtReporte += `- Sin anomalías detectadas.\n`;
  } else {
    anomalias.forEach(a => {
      txtReporte += `- [${(a.nivel || 'MEDIA').toUpperCase()}] (Orden #${a.numeroOrden || '-'}) ${a.titulo || 'Anomalía'}: ${a.detalle || ''}\n`;
    });
  }

  txtReporte += `\n💰 2. SALUD FINANCIERA Y COBROS\n`;
  if (finanzas.length === 0) {
    txtReporte += `- Sin observaciones financieras.\n`;
  } else {
    finanzas.forEach(f => {
      txtReporte += `- ${typeof f === 'string' ? f : (f.detalle || JSON.stringify(f))}\n`;
    });
  }

  txtReporte += `\n🚀 3. CONSEJOS ESTRATÉGICOS PARA HOY\n`;
  if (consejos.length === 0) {
    txtReporte += `- Sin consejos adicionales.\n`;
  } else {
    consejos.forEach(c => {
      txtReporte += `- ${typeof c === 'string' ? c : (c.detalle || JSON.stringify(c))}\n`;
    });
  }

  return txtReporte;
}

function abrirOrdenDesdeAuditoria(id) {
  if (typeof cerrarModal === 'function') {
    cerrarModal('modalAuditoriaIA');
  } else {
    const modal = document.getElementById('modalAuditoriaIA');
    if (modal) modal.style.display = 'none';
  }

  if (typeof abrirMenuOpciones === 'function') {
    abrirMenuOpciones(null, id);
  } else if (typeof abrirModalIngreso === 'function') {
    abrirModalIngreso(id);
  }
}

function copiarReporteIA() {
  if (!_ultimoReporteIAText) {
    alert("No hay ningún reporte generado para copiar.");
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(_ultimoReporteIAText).then(() => {
      if (typeof mostrarAlertaCustom === 'function') {
        mostrarAlertaCustom("📋 Reporte de Auditoría IA copiado al portapapeles.");
      } else {
        alert("📋 Reporte de Auditoría IA copiado al portapapeles.");
      }
    }).catch(() => {
      copiarFallbackIA(_ultimoReporteIAText);
    });
  } else {
    copiarFallbackIA(_ultimoReporteIAText);
  }
}

function copiarFallbackIA(texto) {
  const ta = document.createElement("textarea");
  ta.value = texto;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    if (typeof mostrarAlertaCustom === 'function') {
      mostrarAlertaCustom("📋 Reporte de Auditoría IA copiado al portapapeles.");
    } else {
      alert("📋 Reporte de Auditoría IA copiado al portapapeles.");
    }
  } catch (err) {
    alert("No se pudo copiar el reporte automáticamente.");
  }
  document.body.removeChild(ta);
}

function formatChatTextAuditoria(text) {
  if (!text) return '';
  const clean = String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const boldFormatted = clean.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  return boldFormatted.replace(/\n/g, '<br>');
}

async function enviarPreguntaAuditorIA(e) {
  if (e) e.preventDefault();
  const input = document.getElementById('auditoriaChatInput');
  const btn = document.getElementById('btnEnviarChatAuditoria');
  const container = document.getElementById('auditoriaChatHistorial');

  if (!input || !container) return;
  const preguntaText = input.value.trim();
  if (!preguntaText) return;

  const userObj = (typeof auth !== 'undefined' && auth && auth.currentUser) 
    ? auth.currentUser 
    : (typeof firebase !== 'undefined' && firebase && firebase.auth ? firebase.auth().currentUser : null);

  if (!userObj) {
    if (typeof mostrarAlertaCustom === 'function') {
      mostrarAlertaCustom("⚠️ Debe iniciar sesión para consultar al Auditor IA.");
    } else {
      alert("Debe iniciar sesión para consultar al Auditor IA.");
    }
    return;
  }

  input.value = '';
  input.disabled = true;
  if (btn) btn.disabled = true;

  const userMsgHtml = `
    <div style="align-self: flex-end; background: #e0e7ff; color: #3730a3; padding: 0.6rem 0.9rem; border-radius: 12px 12px 2px 12px; max-width: 85%; font-size: 0.84rem; border: 1px solid #c7d2fe; line-height: 1.4;">
      <strong>👤 Tú:</strong> ${formatChatTextAuditoria(preguntaText)}
    </div>
  `;
  container.insertAdjacentHTML('beforeend', userMsgHtml);

  const ultimosMensajes = [..._auditoriaChatHistorialData];
  _auditoriaChatHistorialData.push({ role: 'user', text: preguntaText });

  const pensandoId = 'auditoriaChatPensando_' + Date.now();
  const pensandoHtml = `
    <div id="${pensandoId}" style="align-self: flex-start; background: #f1f5f9; color: #475569; padding: 0.6rem 0.9rem; border-radius: 12px 12px 12px 2px; max-width: 85%; font-size: 0.84rem; border: 1px solid #e2e8f0; display: flex; align-items: center; gap: 6px;">
      <span>🧠 <strong>Auditor IA:</strong> <em>Pensando...</em></span>
    </div>
  `;
  container.insertAdjacentHTML('beforeend', pensandoHtml);
  container.scrollTop = container.scrollHeight;

  try {
    const workerBase = (typeof arcaConfigCache !== 'undefined' && arcaConfigCache && arcaConfigCache.workerUrl && arcaConfigCache.workerUrl.trim()) 
      ? arcaConfigCache.workerUrl.trim() 
      : "https://arca-ezequielservice.curly-pine-1ab7.workers.dev";
    const cleanWorkerUrl = workerBase.replace(/\/+$/, "");
    const token = await userObj.getIdToken();

    const resumenTaller = _ultimoResumenTallerIA || (typeof recopilarResumenTallerIA === 'function' ? recopilarResumenTallerIA() : {});

    const resp = await fetch(`${cleanWorkerUrl}/api/auditar-ia`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json', 
        'Authorization': 'Bearer ' + token 
      },
      body: JSON.stringify({
        modo: "chat",
        pregunta: preguntaText,
        resumenTaller: resumenTaller,
        historial: ultimosMensajes
      })
    });

    const data = await resp.json().catch(() => ({}));

    const elPensando = document.getElementById(pensandoId);
    if (elPensando) elPensando.remove();

    if (!resp.ok || !data.ok || data.error) {
      throw new Error(data.error || "No se pudo obtener respuesta del Auditor IA.");
    }

    const respuestaText = data.respuesta || "Sin respuesta.";
    _auditoriaChatHistorialData.push({ role: 'model', text: respuestaText });

    const aiMsgHtml = `
      <div style="align-self: flex-start; background: #f8fafc; color: #0f172a; padding: 0.65rem 0.95rem; border-radius: 12px 12px 12px 2px; max-width: 88%; font-size: 0.84rem; border: 1px solid #cbd5e1; border-left: 4px solid #7c3aed; line-height: 1.45;">
        <strong>🧠 Auditor IA:</strong><br>${formatChatTextAuditoria(respuestaText)}
      </div>
    `;
    container.insertAdjacentHTML('beforeend', aiMsgHtml);

  } catch (err) {
    console.error("Error al consultar chat con Auditor IA:", err);
    const elPensando = document.getElementById(pensandoId);
    if (elPensando) elPensando.remove();

    const errorHtml = `
      <div style="align-self: flex-start; background: #fef2f2; color: #991b1b; padding: 0.6rem 0.9rem; border-radius: 12px; max-width: 85%; font-size: 0.82rem; border: 1px solid #fca5a5;">
        ❌ <strong>Error:</strong> ${formatChatTextAuditoria(err.message || String(err))}
      </div>
    `;
    container.insertAdjacentHTML('beforeend', errorHtml);
  } finally {
    input.disabled = false;
    if (btn) btn.disabled = false;
    input.focus();
    container.scrollTop = container.scrollHeight;
  }
}

window.ejecutarAuditoriaIA = ejecutarAuditoriaIA;
window.copiarReporteIA = copiarReporteIA;
window.abrirOrdenDesdeAuditoria = abrirOrdenDesdeAuditoria;
window.enviarPreguntaAuditorIA = enviarPreguntaAuditorIA;
window.esOrdenExcluidaDeActivas = esOrdenExcluidaDeActivas;


