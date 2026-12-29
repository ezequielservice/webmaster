/**
 * Official Receipt Logic - Ezequiel Service
 */

const db = firebase.firestore();

// Funciones de ayuda seguras para manipulación del DOM sin lanzar excepciones por elementos nulos
const setText = (id, val) => {
  const el = document.getElementById(id);
  if (el) {
    el.innerText = (val !== undefined && val !== null && String(val).trim() !== '') ? String(val) : '-';
  }
};

const setHTML = (id, val) => {
  const el = document.getElementById(id);
  if (el) {
    el.innerHTML = (val !== undefined && val !== null) ? String(val) : '';
  }
};

const setDisplay = (id, displayStyle) => {
  const el = document.getElementById(id);
  if (el) {
    el.style.display = displayStyle;
  }
};

const setClass = (id, className) => {
  const el = document.getElementById(id);
  if (el) {
    el.className = className;
  }
};

function obtenerDireccionCompleta(data) {
  if (!data) return '-';
  const calle = (data.clienteDomCalle || '').trim();
  const pisoDepto = (data.pisoDepto || data.clientePisoDepto || '').trim();
  const entre = (data.clienteDomEntre || '').trim();
  const loc = (data.clienteDomLoc || '').trim();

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

  const legacy = data.clienteDireccion || data.clienteDir || data.clienteDom;
  if (legacy && legacy !== '-') {
    let res = legacy;
    if (pisoDepto && !res.toLowerCase().includes(pisoDepto.toLowerCase())) {
      res += ` - ${pisoDepto}`;
    }
    return res;
  }
  return '-';
}

function obtenerDireccionMaps(data) {
  if (!data) return '';
  const calle = (data.clienteDomCalle || '').trim();
  const loc = (data.clienteDomLoc || 'La Plata / Los Hornos').trim();

  if (calle) {
    return `${calle}, ${loc}`;
  }

  const legacy = data.clienteDireccion || data.clienteDir || data.clienteDom;
  if (legacy && legacy !== '-') {
    return legacy;
  }
  return '';
}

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

function formatearFechaVisual(str) {
  if (!str) return '-';
  const clean = String(str).trim().split(' ')[0].split('T')[0];
  if (clean.includes('-')) {
    const p = clean.split('-');
    if (p.length === 3) return `${p[2].padStart(2, '0')}/${p[1].padStart(2, '0')}/${p[0]}`;
  }
  return str;
}

/**
 * Determina si una orden no fue reparada (Rechazada, Sin Reparación, Presupuesto No Aceptado, Indemnización/Baja, Devolución)
 */
function esOrdenSinReparar(data) {
  if (!data) return false;

  if (data.esReparado === false) return true;

  const estado = String(data.estado || '').toUpperCase();
  const resp = String(data.respuestaPresupuesto || data.presupuestoEstado || data.resultadoPresupuesto || '').toUpperCase();
  const tipoHon = String(data.tipoHonorarioSeguro || '').toUpperCase();

  const esEstadoAprobado = ['ENTREGADO', 'PEND. ENTREGA', 'REPARADO', 'APROBADO', 'APROBADA', 'PEND. REPARACION', 'EN REPARACION'].includes(estado) || estado.includes('ENTREGA') || estado.includes('REPARAD') || estado.includes('APROBAD');

  if (esEstadoAprobado) return false;

  const palabrasClave = [
    'RECHAZ',
    'SIN REPARA',
    'NO ACEPTAD',
    'INDEMNIZ',
    'BAJA',
    'DEVOLUC',
    'SIN REPARACION',
    'SIN REPARACIÓN',
    'DESTRUC'
  ];

  for (let kw of palabrasClave) {
    if (estado.includes(kw) || resp.includes(kw) || tipoHon.includes(kw)) {
      return true;
    }
  }

  if (data.destinoRechazo || data.motivoRechazo) {
    return true;
  }

  const presMonto = parseFloat(data.cobroMonto || data.presupuesto || 0);
  const esGarantia = data.garantia === true || data.esGarantia === true || String(data.tipoServicio || '').toUpperCase().includes('GARANTIA') || String(data.tipoServicio || '').toUpperCase().includes('GARANTÍA');

  if (presMonto <= 0 && !esGarantia) {
    return true;
  }

  return false;
}

/**
  * Calcula la fecha de vencimiento sumando un número de días corridos (por defecto 15) a la fecha de emisión.
  */
function calcularFechaVencimiento(fechaStr, dias = 15) {
  let d, m, y;
  let parsed = false;

  if (fechaStr) {
    if (typeof fechaStr === 'string') {
      const cleanStr = fechaStr.trim().split(' ')[0];
      if (cleanStr.includes('/')) {
        const parts = cleanStr.split('/');
        if (parts.length >= 3) {
          d = parseInt(parts[0], 10);
          m = parseInt(parts[1], 10) - 1;
          y = parseInt(parts[2], 10);
          if (!isNaN(d) && !isNaN(m) && !isNaN(y)) parsed = true;
        }
      } else if (cleanStr.includes('-')) {
        const parts = cleanStr.split('T')[0].split('-');
        if (parts.length >= 3) {
          y = parseInt(parts[0], 10);
          m = parseInt(parts[1], 10) - 1;
          d = parseInt(parts[2], 10);
          if (!isNaN(d) && !isNaN(m) && !isNaN(y)) parsed = true;
        }
      }
    } else if (fechaStr instanceof Date) {
      d = fechaStr.getDate();
      m = fechaStr.getMonth();
      y = fechaStr.getFullYear();
      parsed = true;
    } else if (typeof fechaStr.toDate === 'function') {
      const dt = fechaStr.toDate();
      d = dt.getDate();
      m = dt.getMonth();
      y = dt.getFullYear();
      parsed = true;
    }
  }

  if (!parsed) {
    const fallback = new Date();
    d = fallback.getDate();
    m = fallback.getMonth();
    y = fallback.getFullYear();
  }

  const dtObj = new Date(y, m, d);
  dtObj.setDate(dtObj.getDate() + dias);

  const resD = String(dtObj.getDate()).padStart(2, '0');
  const resM = String(dtObj.getMonth() + 1).padStart(2, '0');
  const resY = dtObj.getFullYear();

  return `${resD}/${resM}/${resY}`;
}

/**
  * Determina si el equipo ya figura como entregado y abonado
  */
function esEntregadoYAbonado(data) {
  if (!data) return false;
  const estadoUpper = String(data.estado || '').toUpperCase();
  const estadoSeguroUpper = String(data.estadoSeguro || '').toUpperCase();
  const pagoEstadoUpper = String(data.pagoEstado || data.estadoPago || data.resultadoPago || '').toUpperCase();

  const esEntregado = data.entregado === true || 
                      estadoUpper.includes('ENTREGAD') || 
                      Boolean(data.fechaEntrega || data.fechaEntregaISO || data.quienRetira);

  const esAbonado = data.abonado === true || 
                    data.cobrado === true || 
                    data.pagoAcreditado === true || 
                    pagoEstadoUpper.includes('ABONAD') || 
                    pagoEstadoUpper.includes('PAGAD') || 
                    pagoEstadoUpper.includes('COBRAD') || 
                    estadoSeguroUpper.includes('PAGO ACREDITADO') ||
                    (data.cobroMonto !== undefined && Number(data.cobroMonto) > 0);

  if (data.entregadoYAbonado === true) return true;
  if (estadoUpper === 'ENTREGADO' || (esEntregado && esAbonado)) return true;

  return false;
}

window.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const orderId = (urlParams.get('id') || '').trim();
  const tipoDoc = (urlParams.get('tipo') || 'INGRESO').toUpperCase();
  const autoPrint = urlParams.get('autoprint') === '1';

  if (!orderId) {
    alert("Falta el ID del comprobante en el enlace.");
    return;
  }

  try {
    const docSnap = await db.collection("seguimiento").doc(orderId).get();
    if (!docSnap.exists) {
      alert("Comprobante no encontrado en el sistema.");
      return;
    }

    const data = docSnap.data() || {};

    // 1. Datos de Encabezado y Taller
    setText('lblTallerNombre', data.tallerNombre || "EZEQUIEL SERVICE");
    setText('txtRepNum', `REPARACIÓN Nº: ${data.numeroReparacion || '-'}`);
    setText('txtFecha', data.fecha || '-');

    // 2. Datos del Titular / Cliente
    setText('txtCliente', data.clienteNombre);
    setText('txtDni', data.clienteDni);
    const domCompleto = obtenerDireccionCompleta(data);
    const domMaps = obtenerDireccionMaps(data);
    const elDom = document.getElementById('txtDom');
    if (elDom) {
      if (domCompleto && domCompleto !== '-') {
        if (domMaps) {
          elDom.innerHTML = `${typeof escapeHTML === 'function' ? escapeHTML(domCompleto) : domCompleto} <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(domMaps)}" target="_blank" style="background:#ea4335; color:white; padding:2px 8px; border-radius:4px; font-size:0.75rem; text-decoration:none; font-weight:600; margin-left:6px; display:inline-flex; align-items:center; gap:2px;">🗺️ Abrir en Google Maps</a>`;
        } else {
          elDom.innerText = domCompleto;
        }
      } else {
        elDom.innerText = '-';
      }
    }
    setText('txtTel', data.clienteTelefono || data.clienteTel);
    setText('txtEmail', data.emailCliente || data.email || data.clienteEmail || '-');

    // 3. Datos del Equipo
    setText('txtEquipo', data.equipoClase || data.equipo);
    const marcaModelo = `${data.equipoMarca || ''} ${data.equipoModelo || ''}`.trim();
    setText('txtMarcaModelo', marcaModelo || '-');
    setText('txtSerie', data.equipoSerie || data.serie || 'S/N');
    setText('txtAccesorios', data.equipoAccesorios || data.accesorios || 'NINGUNO');

    // 4. Siniestro / Cobertura (Requerimiento 1)
    const segNombre = (data.numCompaniaSeguro || data.aseguradora || data.companiaSeguro || '').trim();
    const polizaVal = (data.numPoliza || data.siniestro || data.numSiniestro || data.poliza || '').trim();
    const numRepVal = String(data.numeroReparacion || '').trim().toUpperCase();
    const hasSegNombre = segNombre && segNombre !== '-' && segNombre.toUpperCase() !== 'PARTICULAR' && segNombre.toUpperCase() !== 'VACÍA' && segNombre.toUpperCase() !== 'VACIA';
    const hasPoliza = polizaVal && polizaVal !== '-' && polizaVal.toUpperCase() !== 'S/D';
    const hasAutoPrefix = numRepVal.includes('AUTO-');
    const esSeguro = data.esSeguro === true || hasSegNombre || hasPoliza || hasAutoPrefix || data.cubiertoPorAseguradora === true;

    if (esSeguro) {
      let textoCobertura = '';
      if (hasSegNombre && hasPoliza) {
        textoCobertura = `${segNombre.toUpperCase()} | SINIESTRO / PÓLIZA N°: ${polizaVal}`;
      } else if (hasSegNombre) {
        textoCobertura = `${segNombre.toUpperCase()}`;
      } else if (hasPoliza) {
        textoCobertura = `SEGURO | SINIESTRO / PÓLIZA N°: ${polizaVal}`;
      } else {
        textoCobertura = `SEGURO`;
      }
      setText('txtSiniestro', textoCobertura);
    } else {
      setText('txtSiniestro', 'PARTICULAR');
    }

    // 5. Presupuesto e Informe Técnico (Requerimiento 3)
    setText('txtDiagDetalle', data.diagnosticoTecnico || data.diagDetalle || data.detalleTecnico || data.informeDetalle || data.fallaDeclarada || '-');

    const elTotal = document.getElementById('txtTotalPresupuesto');
    if (elTotal) {
      if (esSeguro) {
        setText('lblTotalPresupuestoTitulo', 'GESTIÓN DE PRESUPUESTO: ');
        elTotal.innerText = 'A cargo de Compañía de Seguros';
        elTotal.style.color = '#2563eb';
      } else {
        const presNum = Number(data.cobroMonto || data.presupuesto) || 0;
        const sinReparar = esOrdenSinReparar(data);
        const presTexto = presNum > 0
          ? `$ ${typeof formatearNumero === 'function' ? formatearNumero(presNum) : presNum}`
          : (sinReparar ? '$ 0 (SIN CARGO DE REPARACIÓN)' : 'A CONFIRMAR');
        elTotal.innerText = presTexto;
        elTotal.style.color = '#E86328';
      }
    }

    if (esSeguro) {
      setDisplay('boxDiagContenedor', 'none');
      setDisplay('lblTotalPresupuestoCont', 'none');
      setDisplay('boxSeguroCoberturaDetalle', 'block');
    } else {
      setDisplay('boxDiagContenedor', 'block');
      setDisplay('lblTotalPresupuestoCont', 'block');
      setDisplay('boxSeguroCoberturaDetalle', 'none');
    }

    // Reseteo de visibilidad por defecto para secciones de informe
    setDisplay('boxSeccionAseguradora', 'none');
    setDisplay('boxSeccionCausa', 'none');
    setDisplay('boxSeccionDictamen', 'none');
    setDisplay('boxSeccionDetalle', 'none');
    setDisplay('boxDiagContenedor', esSeguro ? 'none' : 'block');
    setDisplay('boxLegalClausula', 'block');
    setDisplay('boxSiniestroInfo', 'block');

    // 6. Configuración de Vista según Tipo de Comprobante (INFORME / REMITO / SALIDA / INGRESO) y Estado
    const esSinReparar = esOrdenSinReparar(data);

    // Carga de Firma Digital Oficial desde Firestore
    let firmaOficialData = null;
    try {
      const firmaSnap = await db.collection("configuracion").doc("firma_oficial").get();
      if (firmaSnap.exists && firmaSnap.data()) {
        firmaOficialData = firmaSnap.data().imagen || firmaSnap.data().firmaData || null;
      }
    } catch (e) {
      console.warn("No se pudo cargar la firma oficial de Firestore:", e);
    }

    if (tipoDoc === 'INFORME') {
      document.title = `INFORME_TECNICO_${data.numeroReparacion || orderId}`;
      setText('labelDocTipo', "INFORME TÉCNICO OFICIAL PARA ASEGURADORA");
      setText('txtHeaderSub', "INFORME TÉCNICO OFICIAL DE SINIESTRO");
      setText('txtRepNum', `INFORME N°: ${data.numeroReparacion || '-'}`);
      setText('txtFecha', data.fechaInforme || data.fecha || new Date().toLocaleDateString('es-AR'));

      // Sección Aseguradora / Cobertura
      setDisplay('boxSeccionAseguradora', 'block');
      setText('txtInformeAseguradora', (data.numCompaniaSeguro || data.aseguradora || segNombre || 'PARTICULAR').replace(/_/g, ' ').toUpperCase());
      setText('txtInformePolizaSiniestro', (data.numPoliza || data.siniestro || polizaVal || 'S/D').toUpperCase());
      setDisplay('boxSiniestroInfo', 'none');

      // Sección Causa del Daño
      setDisplay('boxSeccionCausa', 'block');
      setText('txtInformeCausa', (data.causaDelDano || data.causaDano || '-').toUpperCase());

      // Sección Dictamen Técnico
      setDisplay('boxSeccionDictamen', 'block');
      const rawDictamen = (data.dictamenReparabilidad || data.dictamen || '-').toUpperCase();
      const rawCausa = (data.causaDelDano || data.causaDano || '-').toUpperCase();
      const esRechazoTec = rawDictamen.includes('RECHAZO TÉCNICO') || rawDictamen.includes('RECHAZO TECNICO') || rawCausa.includes('SIN DAÑO CONSTATADO');

      if (esRechazoTec) {
        setText('txtInformeDictamen', "RECHAZO TÉCNICO — EQUIPO OPERATIVO / SIN DAÑO INDEMNIZABLE");
      } else {
        setText('txtInformeDictamen', rawDictamen);
      }

      // Sección Detalle Técnico
      setDisplay('boxSeccionDetalle', 'block');
      setText('txtInformeDetalle', (data.diagnosticoTecnico || data.detalleTecnico || data.informeDetalle || data.diagDetalle || data.fallaDeclarada || '-').toUpperCase());

      // Presupuesto / Honorarios
      setDisplay('boxDetallePresupuesto', 'block');
      setDisplay('boxDiagContenedor', 'none');

      const presNum = Number(data.presupuestoInforme !== undefined && data.presupuestoInforme !== null && data.presupuestoInforme !== '' ? data.presupuestoInforme : (data.presupuesto || 0));
      const presTexto = presNum > 0
        ? `$ ${typeof formatearNumero === 'function' ? formatearNumero(presNum) : presNum}`
        : '$ 0';

      if (esRechazoTec) {
        setText('lblTotalPresupuestoTitulo', 'Honorarios por Visita y Diagnóstico Técnico: ');
        setText('txtTotalPresupuesto', presTexto);
        const elTotInfc = document.getElementById('txtTotalPresupuesto');
        if (elTotInfc) elTotInfc.style.color = '#1e293b';
      } else {
        setText('lblTotalPresupuestoTitulo', 'Presupuesto de Reparación: ');
        setText('txtTotalPresupuesto', presTexto);
        const elTotInfc = document.getElementById('txtTotalPresupuesto');
        if (elTotInfc) elTotInfc.style.color = '#E86328';
      }

      setDisplay('boxLegalClausula', 'block');
      if (esRechazoTec) {
        setClass('boxLegalClausula', 'legal-clause informe');
        setHTML('boxLegalClausula', `
          <strong>📌 CONSTANCIA DE VERIFICACIÓN TÉCNICA EN DOMICILIO / TALLER:</strong><br>
          Se deja constancia de que el equipo fue inspeccionado técnicamente por Ezequiel Service, constatándose su correcto funcionamiento operativo sin anomalías ni daños derivados del siniestro declarado. El presente documento certifica la verificación técnica realizada.
        `);
      } else {
        setClass('boxLegalClausula', 'legal-clause informe');
        setHTML('boxLegalClausula', `
          <strong>📌 NOTA AL PIE Y VALIDEZ DE COTIZACIÓN (LEY 24.240):</strong><br>
          El presente informe refleja el dictamen técnico constatado en taller, quedando la cobertura sujeta a los términos de la póliza del asegurado. La validez de la cotización es de 15 días corridos desde su emisión.
        `);
      }

      // Bloque de Firma y Sello Técnico
      setText('txtTituloFirma', "FIRMA Y SELLO TÉCNICO OFICIAL DE EZEQUIEL SERVICE:");
      setText('txtAclaracionFirma', '"Ezequiel Service - Servicio Técnico Especializado - Dictamen Técnico Pericial"');

      const imgFirma = document.getElementById('imgFirmaRender');
      const firmaAEstampar = firmaOficialData || data.firmaSalidaData || data.firmaData;
      if (imgFirma) {
        if (firmaAEstampar) {
          imgFirma.src = firmaAEstampar;
          imgFirma.style.display = 'block';
        } else if (imgFirma.parentElement) {
          imgFirma.parentElement.innerHTML = `
            <div style="text-align:center; padding: 10px; width: 100%;">
              <div style="font-weight: 800; font-size: 0.95rem; color: #E86328; letter-spacing: 1px;">EZEQUIEL SERVICE</div>
              <div style="font-size: 0.72rem; color: #0d0d0d; font-weight: 700; margin-top: 2px;">SERVICIO TÉCNICO ESPECIALIZADO</div>
              <div style="font-size: 0.68rem; color: #475569; margin-top: 3px;">FIRMA Y SELLO DE AUDITORÍA PERICIAL</div>
            </div>
          `;
        }
      }

    } else if (tipoDoc === 'REMITO') {
      document.title = `REMITO_OFICIAL_${data.numeroReparacion || orderId}`;
      setText('labelDocTipo', "REMITO TÉCNICO OFICIAL DE SERVICIO");
      setText('txtHeaderSub', "REMITO TÉCNICO OFICIAL");
      setText('txtRepNum', `REMITO N°: ${data.numeroReparacion || '-'}`);
      setText('txtFecha', data.fechaSalida || data.fecha || new Date().toLocaleDateString('es-AR'));

      setDisplay('boxDetallePresupuesto', 'block');
      if (esSeguro) {
        setDisplay('boxDiagContenedor', 'none');
        setDisplay('lblTotalPresupuestoCont', 'none');
        setDisplay('boxSeguroCoberturaDetalle', 'block');
      } else {
        setDisplay('boxDiagContenedor', 'block');
        setDisplay('lblTotalPresupuestoCont', 'block');
        setDisplay('boxSeguroCoberturaDetalle', 'none');
        setText('lblTotalPresupuestoTitulo', 'TOTAL COBRADO / PRESUPUESTO: ');
      }

      setClass('boxLegalClausula', 'legal-clause garantia');
      setHTML('boxLegalClausula', `
        <strong>🛡️ COMPROBANTE DE REMITO Y GARANTÍA ESCRITA (LEY 24.240): 90 DÍAS CORRIDOS</strong><br>
        Ezequiel Service otorga una garantía legal de <strong>90 DÍAS CORRIDOS</strong> que cubre exclusivamente la falla reparada y los componentes sustituidos, quedando anulada si se alteran los sellos de seguridad o interviene un tercero.
      `);

      setText('txtTituloFirma', "FIRMA Y SELLO TÉCNICO OFICIAL DE EZEQUIEL SERVICE:");
      setText('txtAclaracionFirma', '"Ezequiel Service - Servicio Técnico Especializado"');

      const imgFirma = document.getElementById('imgFirmaRender');
      const firmaAEstampar = firmaOficialData || data.firmaSalidaData || data.firmaData;
      if (imgFirma) {
        if (firmaAEstampar) {
          imgFirma.src = firmaAEstampar;
          imgFirma.style.display = 'block';
        } else if (imgFirma.parentElement) {
          imgFirma.parentElement.innerHTML = '<span style="color:#94a3b8; font-size:0.8rem;">SIN FIRMA REGISTRADA</span>';
        }
      }

    } else if (tipoDoc === 'SALIDA') {
      const fechaEntregaGuardada = data.fechaEntrega || data.fechaEntregaISO || data.fechaSalida;
      const fechaSalidaVisual = fechaEntregaGuardada ? formatearFechaVisual(fechaEntregaGuardada) : formatearFechaVisual(obtenerFechaHoyLocal());
      const horaEntrega = data.horaEntrega || (data.timestampOrden ? new Date(data.timestampOrden).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }));

      setText('txtFecha', `${fechaSalidaVisual} - ${horaEntrega} hs`);

      setDisplay('boxDetallePresupuesto', 'block');

      if (esSeguro) {
        setDisplay('boxDiagContenedor', 'none');
        setDisplay('lblTotalPresupuestoCont', 'none');
        setDisplay('boxSeguroCoberturaDetalle', 'block');

        const segNombreStr = (data.numCompaniaSeguro || data.aseguradora || segNombre || 'SEGURO').toUpperCase();
        const polizaValStr = (data.numPoliza || data.siniestro || polizaVal || 'S/D').toUpperCase();
        const titularStr = (data.quienRetira || data.clienteNombre || '-').toUpperCase();
        const dniStr = data.clienteDni || '-';
        const domCompleto = obtenerDireccionCompleta(data);
        const telStr = data.clienteTelefono || data.clienteTel || '-';
        const estadoBadge = esSinReparar ? '(VERIFICADO)' : '(REPARADO)';
        const equipoNombreStr = `${data.equipoClase || data.equipo || ''} ${data.equipoMarca || ''} (${data.equipoModelo || ''}) ${estadoBadge}`.trim();

        setHTML('txtSeguroDetalleHomologado', `
          <p style="margin:0 0 0.25rem 0;"><strong>🏢 COMPAÑÍA DE SEGUROS:</strong> ${segNombreStr}</p>
          <p style="margin:0 0 0.25rem 0;"><strong>📋 N° DE SINIESTRO / PÓLIZA:</strong> ${polizaValStr}</p>
          <p style="margin:0 0 0.25rem 0;"><strong>👤 TITULAR QUE RETIRA:</strong> ${titularStr} (DNI: ${dniStr})</p>
          <p style="margin:0 0 0.25rem 0;"><strong>📍 DIRECCIÓN Y TELÉFONO:</strong> ${domCompleto} | TEL: ${telStr}</p>
          <p style="margin:0 0 0.25rem 0;"><strong>📅 FECHA Y HORA DE ENTREGA:</strong> ${fechaSalidaVisual} - ${horaEntrega} hs</p>
          <p style="margin:0 0 0.25rem 0;"><strong>📱 EQUIPO ENTREGADO:</strong> ${equipoNombreStr}</p>
          <div style="margin-top:0.4rem; padding-top:0.4rem; border-top:1px dashed #cbd5e1; font-weight:700; color:#1e293b;">
            <div>🛡️ Franquicia a pagar por el asegurado: $ 0,00</div>
            <div>💵 Importe a abonar por el cliente: $ 0,00 + IVA</div>
          </div>
        `);

        document.title = `ACTA_ENTREGA_SEGURO_${data.numeroReparacion || orderId}`;
        setText('labelDocTipo', "ACTA DE CONFORMIDAD Y ENTREGA — COMPAÑÍA DE SEGUROS");
        setText('txtHeaderSub', "ACTA HOMOLOGADA DE ENTREGA DE ASEGURADORA");

        setClass('boxLegalClausula', 'legal-clause seguro');
        setHTML('boxLegalClausula', `
          <strong>📜 CLÁUSULA LEGAL DE CONFORMIDAD Y EXONERACIÓN:</strong><br>
          Por la presente expreso mi plena conformidad con la entrega y el funcionamiento del artículo consignado en esta orden, cuya prestación se efectuó en tiempo y forma. Consecuentemente, declaro no tener nada más que reclamar al respecto, desistiendo y/o renunciando a toda denuncia, reclamo y/o acción contra la Compañía de Seguros y/o contra el taller interviniente en relación al siniestro individualizado.
        `);
        setText('txtTituloFirma', "FIRMA DE CONFORMIDAD DE RETIRO DEL TITULAR:");
        setText('txtAclaracionFirma', `Aclaración: ${titularStr} — DNI: ${dniStr}`);
      } else {
        setDisplay('boxDiagContenedor', 'block');
        setDisplay('lblTotalPresupuestoCont', 'block');
        setDisplay('boxSeguroCoberturaDetalle', 'none');
        setText('lblTotalPresupuestoTitulo', 'TOTAL COBRADO / PRESUPUESTO: ');

        const presMontoVal = Number(data.cobroMonto || data.presupuesto) || 0;
        const estadoUpper = String(data.estado || '').toUpperCase();
        const esReparadaOAprobada = ['ENTREGADO', 'ENTREGADA', 'PEND. ENTREGA', 'REPARADO', 'REPARADA', 'APROBADO', 'APROBADA', 'EN REPARACION', 'EN REPARACIÓN'].includes(estadoUpper) || estadoUpper.includes('ENTREGA') || estadoUpper.includes('REPARAD') || estadoUpper.includes('APROBAD');
        const tieneGarantiaValida = esReparadaOAprobada && !esSinReparar && presMontoVal > 0;

        if (!tieneGarantiaValida) {
          document.title = `ACTA_DEVOLUCION_${data.numeroReparacion || orderId}`;
          setText('labelDocTipo', "ACTA DE DEVOLUCIÓN / INFORME TÉCNICO SIN REPARACIÓN");
          setText('txtHeaderSub', "ACTA DE DEVOLUCIÓN / INFORME TÉCNICO SIN REPARACIÓN");
          setText('lblDiagTitulo', "INFORME TÉCNICO / ESTADO DE ENTREGA:");

          setClass('boxLegalClausula', 'legal-clause sin-reparacion');
          setHTML('boxLegalClausula', `
            <strong>⚠️ ACTA DE RETIRO Y DEVOLUCIÓN SIN REPARACIÓN (SIN GARANTÍA):</strong><br>
            El titular / cliente declara retirar el equipo registrado <strong>EN EL MISMO ESTADO EN QUE INGRESÓ AL TALLER Y SIN HABER SIDO REPARADO</strong> (por rechazo de presupuesto, imposibilidad técnica de reparación, indemnización por baja o decisión del cliente). Se entrega en las condiciones técnicas y físicas revisadas. <strong>EL EQUIPO NO POSEE NINGÚN TIPO DE GARANTÍA</strong> por parte de Ezequiel Service, deslindando al taller de toda responsabilidad técnica sobre fallas previas o preexistentes.
          `);
          setText('txtTituloFirma', "FIRMA DE CONFORMIDAD DE RETIRO DEL CLIENTE:");
          setText('txtAclaracionFirma', '"Retiro el equipo registrado sin reparar en el estado en que se encuentra y sin garantía"');
        } else {
          document.title = `ACTA_ENTREGA_${data.numeroReparacion || orderId}`;
          setText('labelDocTipo', "ACTA DE CONFORMIDAD Y ENTREGA REPARADO");
          setText('txtHeaderSub', "ACTA DE CONFORMIDAD Y ENTREGA REPARADO");
          setText('lblDiagTitulo', "INFORME DE REPARACIÓN REALIZADA:");

          setClass('boxLegalClausula', 'legal-clause garantia');
          setHTML('boxLegalClausula', `
            <strong>🛡️ GARANTÍA ESCRITA OFICIAL DE REPARACIÓN (LEY 24.240): 90 DÍAS CORRIDOS</strong><br>
            Ezequiel Service otorga una garantía legal de <strong>90 DÍAS CORRIDOS</strong> sobre la mano de obra y componentes reemplazados. La garantía cubre exclusivamente la falla reparada y los componentes sustituidos, quedando anulada si se alteran los sellos de seguridad o interviene un tercero. El cliente declara retirar el equipo en óptimo funcionamiento.
          `);
          setText('txtTituloFirma', "FIRMA DE CONFORMIDAD DE RETIRO DEL TITULAR:");
          setText('txtAclaracionFirma', '"Retiro el equipo registrado reparado a mi entera conformidad"');
        }
      }

      // Render de Firma para Salida
      const imgFirma = document.getElementById('imgFirmaRender');
      if (imgFirma) {
        const firmaSalida = data.firmaSalidaData || data.firmaData || firmaOficialData;
        if (firmaSalida) {
          imgFirma.src = firmaSalida;
          imgFirma.style.display = 'block';
        } else if (imgFirma.parentElement) {
          imgFirma.parentElement.innerHTML = '<span style="color:#94a3b8; font-size:0.8rem;">SIN FIRMA REGISTRADA</span>';
        }
      }

    } else {
      // Comprobante de INGRESO
      let modUbic = data.modalidadUbicacion || '';
      if ((modUbic === 'En Domicilio - Pendiente de Retiro/Visita' || modUbic.startsWith('En Domicilio')) && modUbic !== 'Reparado en Domicilio') {
        modUbic = 'Retirado en Domicilio - En Taller';
        data.modalidadUbicacion = modUbic;
        const upObj = { modalidadUbicacion: 'Retirado en Domicilio - En Taller' };
        if (data.estado === 'Pend. Contacto (48hs)' || data.estado === 'Pend. Contacto') {
          data.estado = 'Pend. Cotización';
          upObj.estado = 'Pend. Cotización';
        }
        db.collection("seguimiento").doc(orderId).update(upObj).catch(e => console.warn(e));
        db.collection("ordenes").doc(orderId).update(upObj).catch(e => console.warn(e));
      }

      const esRetiroDomicilio = modUbic === 'Retirado en Domicilio - En Taller';
      const headerTexto = esRetiroDomicilio ? "CONSTANCIA DE RETIRO EN DOMICILIO" : "CONSTANCIA DE RECEPCIÓN EN TALLER";

      setDisplay('boxDetallePresupuesto', 'none');
      document.title = esRetiroDomicilio ? `CONSTANCIA_RETIRO_${data.numeroReparacion || orderId}` : `COMPROBANTE_INGRESO_${data.numeroReparacion || orderId}`;
      setText('labelDocTipo', headerTexto);
      setText('txtHeaderSub', headerTexto);

      setClass('boxLegalClausula', 'legal-clause');
      setHTML('boxLegalClausula', `
        <strong>⚠️ CONDICIONES DE RECEPCIÓN Y DIAGNÓSTICO (LEY 24.240):</strong><br>
        a) Equipo recibido a revisar según falla declarada, sujeto a verificación interna de componentes ocultos (display, placas, motores) en equipos ingresados sin encendido.<br>
        b) El taller no se responsabiliza por pérdida de datos, cuentas o configuraciones en equipos electrónicos.<br>
        c) Plazo de retiro: 30 días corridos desde la notificación de presupuesto o finalización (pasados 90 días sin retiro se considerará abandonado).
      `);

      setText('txtTituloFirma', "FIRMA ACEPTACIÓN DE CONDICIONES DE INGRESO:");
      setText('txtAclaracionFirma', '"Constancia con firma digital estampada en el taller"');

      // Render de Firma para Ingreso
      const imgFirma = document.getElementById('imgFirmaRender');
      if (imgFirma) {
        const firmaIngreso = data.firmaData || firmaOficialData;
        if (firmaIngreso) {
          imgFirma.src = firmaIngreso;
          imgFirma.style.display = 'block';
        } else if (imgFirma.parentElement) {
          imgFirma.parentElement.innerHTML = '<span style="color:#94a3b8; font-size:0.8rem;">SIN FIRMA REGISTRADA</span>';
        }
      }
    }

    // 7. Cláusula de Validez de Presupuesto (15 días corridos)
    const fechaEmision = (tipoDoc === 'INFORME' ? (data.fechaInforme || data.fechaPresupuesto || data.fecha) : (data.fechaPresupuesto || data.fechaEmision || data.fechaSalida || data.fecha)) || new Date().toLocaleDateString('es-AR');

    let presMonto = 0;
    if (tipoDoc === 'INFORME') {
      presMonto = Number(data.presupuestoInforme !== undefined && data.presupuestoInforme !== null && data.presupuestoInforme !== '' ? data.presupuestoInforme : (data.presupuesto || 0)) || 0;
    } else {
      presMonto = Number(data.presupuesto !== undefined && data.presupuesto !== null && data.presupuesto !== '' ? data.presupuesto : (data.cobroMonto || data.presupuestoInforme || 0)) || 0;
    }

    const estaEntregadoYAbonado = esEntregadoYAbonado(data);

    if (presMonto > 0 && !estaEntregadoYAbonado && !esSeguro) {
      const fechaVenc = calcularFechaVencimiento(fechaEmision, 15);
      setText('txtFechaVencimientoPresupuesto', fechaVenc);
      setDisplay('boxValidezPresupuesto', 'block');
    } else {
      setDisplay('boxValidezPresupuesto', 'none');
    }

    // 8. Generar Código QR de Validación con Logo Oficial y Nivel H
    generarQRCodeValidacion();

    if (autoPrint) {
      let printed = false;
      const triggerPrint = () => {
        if (!printed) {
          printed = true;
          window.print();
        }
      };
      const imgFirma = document.getElementById('imgFirmaRender');
      if (imgFirma && imgFirma.src && !imgFirma.complete) {
        imgFirma.onload = () => setTimeout(triggerPrint, 100);
        imgFirma.onerror = () => setTimeout(triggerPrint, 100);
        setTimeout(triggerPrint, 600);
      } else {
        setTimeout(triggerPrint, 300);
      }
    }
  } catch (err) {
    alert("Error al cargar comprobante: " + err.message);
  }
});

/**
 * Genera un código QR compacto de alta corrección de errores (Nivel H)
 * apuntando a la URL actual del comprobante (window.location.href),
 * con un recuadro circular blanco en el centro y el logo oficial de Ezequiel Service.
 */
function generarQRCodeValidacion() {
  const qrContainer = document.getElementById('qrCodeContainer');
  if (!qrContainer) return;
  qrContainer.innerHTML = '';

  const qrUrl = window.location.href;

  if (typeof QRCode === 'undefined') {
    console.warn("La librería QRCode.js no está disponible.");
    return;
  }

  // Nivel H (High Error Correction - ~30%)
  const qrcode = new QRCode(qrContainer, {
    text: qrUrl,
    width: 75,
    height: 75,
    colorDark: "#000000",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.H
  });

  setTimeout(() => {
    const canvas = qrContainer.querySelector('canvas');
    const imgElement = qrContainer.querySelector('img');

    if (canvas) {
      const ctx = canvas.getContext('2d');
      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;
      const circleRadius = width * 0.17;

      // 1. Dibujar recuadro circular blanco en el centro del QR
      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, circleRadius, 0, 2 * Math.PI, false);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();

      // 2. Logo oficial de Ezequiel Service dentro del recuadro circular
      const logoImg = new Image();
      logoImg.crossOrigin = 'Anonymous';
      logoImg.onload = () => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX, centerY, circleRadius - 1.2, 0, 2 * Math.PI, false);
        ctx.clip();
        ctx.drawImage(logoImg, centerX - (circleRadius - 1.2), centerY - (circleRadius - 1.2), (circleRadius - 1.2) * 2, (circleRadius - 1.2) * 2);
        ctx.restore();

        if (imgElement) {
          imgElement.src = canvas.toDataURL("image/png");
          imgElement.style.display = 'block';
          canvas.style.display = 'none';
        }
      };
      logoImg.onerror = () => {
        ctx.fillStyle = '#e8632b';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('EZE', centerX, centerY);
        if (imgElement) {
          imgElement.src = canvas.toDataURL("image/png");
          imgElement.style.display = 'block';
          canvas.style.display = 'none';
        }
      };
      logoImg.src = 'favicon.png';
    }
  }, 60);
}
