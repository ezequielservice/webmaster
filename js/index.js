/**
 * Index Public Portal Logic - Ezequiel Service
 */

const dbPublic = firebase.firestore();
const pageStartTime = Date.now();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutos
const MAX_CONTACT_SUBMISSIONS = 2;

/**
 * Control de rate limit en localStorage para el formulario de contacto
 */
function checkContactoRateLimit() {
  try {
    const raw = localStorage.getItem('eze_contacto_rate_limit');
    const timestamps = raw ? JSON.parse(raw) : [];
    const now = Date.now();
    const recent = timestamps.filter(ts => (now - ts) < RATE_LIMIT_WINDOW_MS);
    return recent.length < MAX_CONTACT_SUBMISSIONS;
  } catch (err) {
    return true;
  }
}

function recordContactoSubmission() {
  try {
    const raw = localStorage.getItem('eze_contacto_rate_limit');
    const timestamps = raw ? JSON.parse(raw) : [];
    const now = Date.now();
    const recent = timestamps.filter(ts => (now - ts) < RATE_LIMIT_WINDOW_MS);
    recent.push(now);
    localStorage.setItem('eze_contacto_rate_limit', JSON.stringify(recent));
  } catch (err) {}
}

// 1. Animación de apertura "Compuerta Técnica" Bóveda Laboratorio de Precisión (1.3s apertura con 3D depth)
(function initTechGatePreloader() {
  const preloader = document.getElementById('techGatePreloader');
  if (!preloader) return;

  if (sessionStorage.getItem('eze_gate_shown')) {
    preloader.classList.add('gate-closed-direct');
    return;
  }

  // Destello de desbloqueo inicial (500ms), luego apertura suave en 1.3s
  setTimeout(() => {
    preloader.classList.add('unlocking');
    setTimeout(() => {
      preloader.classList.add('opening');
      sessionStorage.setItem('eze_gate_shown', 'true');
      setTimeout(() => {
        preloader.classList.add('gate-closed-direct');
      }, 1300);
    }, 300);
  }, 500);
})();

// Header scroll effect
window.addEventListener('scroll', () => {
  const header = document.getElementById('mainHeader');
  if (!header) return;
  if (window.scrollY > 40) {
    header.classList.add('scrolled');
  } else {
    header.classList.remove('scrolled');
  }
});

// Card entrance animations & Menú Móvil
document.addEventListener('DOMContentLoaded', () => {
  // Configuración del Menú Hamburguesa Móvil
  const navToggle = document.getElementById('mobileMenuToggle');
  const navMenu = document.getElementById('mainNav');

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = navMenu.classList.toggle('open');
      navToggle.classList.toggle('open', isOpen);
      navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    // Cerrar automáticamente al tocar cualquier enlace dentro del menú
    navMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('open');
        navToggle.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });

    // Cerrar al tocar fuera del menú
    document.addEventListener('click', (e) => {
      if (navMenu.classList.contains('open') && !navMenu.contains(e.target) && !navToggle.contains(e.target)) {
        navMenu.classList.remove('open');
        navToggle.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  const elementsToAnimate = document.querySelectorAll('.card, .guarantee-item, .search-box, .contacto-glass-box');
  const observerOptions = {
    threshold: 0.12,
    rootMargin: "0px 0px -30px 0px"
  };

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry, index) => {
      if (entry.isIntersecting) {
        setTimeout(() => {
          entry.target.classList.add('appear');
        }, index * 80);
        obs.unobserve(entry.target);
      }
    });
  }, observerOptions);

  elementsToAnimate.forEach(el => observer.observe(el));

  // Check URL query parameters for direct order lookup
  const urlParams = new URLSearchParams(window.location.search);
  const ordenParam = urlParams.get('orden');
  if (ordenParam) {
    const inputOrder = document.getElementById('publicSearchInput');
    const inputDni = document.getElementById('publicDniInput');
    if (inputOrder) inputOrder.value = ordenParam;
    if (inputDni) inputDni.focus();
    window.location.hash = '#estado';
  }

  // Inicializar sección de Trabajos / Instagram
  initInstagramWorksSection();
});

/**
 * Publicaciones dinámicas de Instagram en portada (#trabajos)
 */
const DEFAULT_INSTAGRAM_POSTS = [
  "https://www.instagram.com/p/DfQUj1KMLnH/",
  "https://www.instagram.com/p/DfQVVEHsLVa/",
  "https://www.instagram.com/p/DfNuETYMeuA/"
];

let instaFallbackTimer = null;

/**
 * Limpia los parámetros de seguimiento (?igsh=..., ?utm=..., #...) de la URL de Instagram
 */
function limpiarUrlInstagramIndex(url) {
  if (!url || typeof url !== 'string') return '';
  let limpia = url.trim().split('?')[0].split('#')[0];
  if (limpia && !limpia.endsWith('/')) {
    limpia += '/';
  }
  return limpia;
}

function renderInstagramPosts(postsData) {
  const container = document.getElementById('worksGrid');
  if (!container) return;

  if (instaFallbackTimer) {
    clearTimeout(instaFallbackTimer);
  }

  const html = postsData.map((item, idx) => {
    const cleanUrl = limpiarUrlInstagramIndex(item.url || DEFAULT_INSTAGRAM_POSTS[idx]);
    const permalink = `${cleanUrl}?utm_source=ig_embed`;
    return `
      <div class="insta-card" data-post-index="${idx}">
        <blockquote class="instagram-media" data-instgrm-permalink="${permalink}" data-instgrm-version="14" style="background:#FFF; border:0; border-radius:12px; margin:0; max-width:360px; min-width:290px; width:100%;"></blockquote>
      </div>
    `;
  }).join('');

  container.innerHTML = html;
  cargarYProcesarInstagramEmbeds();

  // Fallback elegante a los 2.5 segundos (2500 ms)
  instaFallbackTimer = setTimeout(() => {
    activarInstagramFallback(postsData);
  }, 2500);
}

function cargarYProcesarInstagramEmbeds() {
  const tryProcess = () => {
    if (window.instgrm && window.instgrm.Embeds && typeof window.instgrm.Embeds.process === 'function') {
      window.instgrm.Embeds.process();
      return true;
    }
    return false;
  };

  if (tryProcess()) {
    setTimeout(tryProcess, 300);
    return;
  }

  let script = document.querySelector('script[src*="instagram.com/embed.js"]') ||
               document.querySelector('script[src*="platform.instagram.com"]');
  if (!script) {
    script = document.createElement('script');
    script.src = 'https://www.instagram.com/embed.js';
    script.async = true;
    script.onload = () => {
      tryProcess();
      setTimeout(tryProcess, 300);
    };
    document.head.appendChild(script);
  } else {
    script.addEventListener('load', () => {
      tryProcess();
      setTimeout(tryProcess, 300);
    });
    setTimeout(tryProcess, 500);
    setTimeout(tryProcess, 1500);
  }
}

/**
 * Fallback de 2.5s: Si el iframe de Instagram no renderizó o fue bloqueado, muestra tarjetas visuales elegantes.
 */
function activarInstagramFallback(postsData) {
  const cards = document.querySelectorAll('#worksGrid .insta-card');
  const defaultTitles = [
    "Diagnóstico y Reparación de Placas Electrónicas",
    "Caso de Éxito en Laboratorio Técnico",
    "Reparación Especializada en La Plata"
  ];

  cards.forEach((card, idx) => {
    const item = postsData[idx] || {};
    const cleanUrl = limpiarUrlInstagramIndex(item.url || DEFAULT_INSTAGRAM_POSTS[idx]);
    const titulo = item.titulo && item.titulo.trim() !== '' ? item.titulo.trim() : (defaultTitles[idx] || `Caso de Éxito #${idx + 1}`);
    const imagen = item.imagen && item.imagen.trim() !== '' ? item.imagen.trim() : '';

    const iframe = card.querySelector('iframe');
    const bq = card.querySelector('blockquote');

    // Verificar si el iframe renderizó correctamente
    const isIframeOk = iframe && iframe.offsetHeight > 100 && window.getComputedStyle(iframe).display !== 'none';
    const isBqOk = bq && (bq.getAttribute('data-instgrm-rendered') === 'true' || bq.offsetHeight > 200);

    if (!isIframeOk && !isBqOk) {
      const imgHtml = imagen ? `<img src="${escapeHTML(imagen)}" alt="${escapeHTML(titulo)}" class="insta-fallback-img">` : '';
      card.innerHTML = `
        <div class="insta-fallback-card">
          <div class="insta-fallback-header">
            <div class="insta-fallback-icon">
              <svg viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
              </svg>
            </div>
            <span class="insta-fallback-badge">@ezequielservicelp</span>
          </div>
          ${imgHtml}
          <h4 class="insta-fallback-title">${escapeHTML(titulo)}</h4>
          <a href="${cleanUrl}" target="_blank" rel="noopener" class="btn-insta-fallback">
            📸 Ver publicación en @ezequielservicelp
          </a>
        </div>
      `;
    }
  });
}

async function initInstagramWorksSection() {
  const container = document.getElementById('worksGrid');
  if (!container) return;

  const defaultTitles = [
    "Diagnóstico y Reparación de Placas Electrónicas",
    "Caso de Éxito en Laboratorio Técnico",
    "Reparación Especializada en La Plata"
  ];

  let postsData = DEFAULT_INSTAGRAM_POSTS.map((url, i) => ({
    url: url,
    titulo: defaultTitles[i] || `Caso de Éxito #${i + 1}`,
    imagen: ''
  }));

  try {
    const snap = await dbPublic.collection("configuracion").doc("instagram_web").get();
    if (snap.exists && snap.data()) {
      const data = snap.data();
      const rawPosts = Array.isArray(data.posts) ? data.posts : [];
      const postsExtra = Array.isArray(data.postsExtra) ? data.postsExtra : [];

      if (rawPosts.length > 0) {
        postsData = [0, 1, 2].map((i) => {
          const rawUrl = rawPosts[i] || DEFAULT_INSTAGRAM_POSTS[i];
          const cleanUrl = limpiarUrlInstagramIndex(rawUrl) || DEFAULT_INSTAGRAM_POSTS[i];
          const extra = postsExtra[i] || {};
          return {
            url: cleanUrl,
            titulo: extra.titulo ? extra.titulo.trim() : (defaultTitles[i] || `Caso de Éxito #${i + 1}`),
            imagen: extra.imagen ? extra.imagen.trim() : ''
          };
        });
      }
    }
  } catch (err) {
    console.error("Error al cargar publicaciones de Instagram desde Firestore:", err);
  }

  renderInstagramPosts(postsData);
}

/**
 * Public function to check equipment status in Firestore
 */
async function consultarEstadoFirebase(e) {
  if (e) e.preventDefault();
  const searchInput = document.getElementById('publicSearchInput');
  const dniInput = document.getElementById('publicDniInput');
  const resultBox = document.getElementById('searchResult');
  const btn = document.getElementById('btnConsultar');

  if (!searchInput || !dniInput || !resultBox || !btn) return;

  const inputVal = searchInput.value.trim();
  const dniVal = dniInput.value.replace(/\D/g, '');

  if (!inputVal || !dniVal) {
    alert("Por favor completa el N° de orden y el DNI para la validación.");
    return;
  }

  btn.disabled = true;
  btn.innerText = "Consultando...";
  resultBox.style.display = 'block';
  resultBox.innerHTML = '<p style="text-align:center; color:#64748b; font-weight:700; font-size:0.9rem; padding:1rem 0;">🔎 Consultando datos del equipo...</p>';

  try {
    const clave = normalizarClaveConsulta(inputVal);
    const id = await sha256Hex(clave + '|' + dniVal);
    const snap = await dbPublic.collection("seguimiento").doc(id).get();
    const orden = snap.exists ? snap.data() : null;

    if (orden) {
      if (orden.estado === 'Entregado') {
        resultBox.innerHTML = `
          <div style="background:#fef2f2; border:1.5px solid #f87171; padding:1.2rem; border-radius:12px; color:#991b1b; text-align:center; font-size:0.9rem;">
            <strong style="font-size:1.05rem; display:block; margin-bottom:0.4rem;">🔒 ORDEN FINALIZADA Y ENTREGADA</strong>
            El equipo ya fue retirado de nuestro taller. El seguimiento web finaliza al concretarse la entrega.<br>
            <small style="color:#7f1d1d; display:block; margin-top:0.4rem;">Garantía oficial de 90 días en vigencia. Consultas a info@ezequielservice.com</small>
          </div>
        `;
        return;
      }

      const estadoColor = colorPorEstado(orden.estado);
      const tienePresupuesto = Number(orden.presupuesto) > 0;
      const numRepSafe = escapeHTML(orden.numeroReparacion || '');
      const estadoSafe = escapeHTML(orden.estado || 'EN REVISIÓN');
      const clienteSafe = escapeHTML(orden.clienteNombre || '-');
      const equipoClaseSafe = escapeHTML(orden.equipoClase || '');
      const equipoMarcaSafe = escapeHTML(orden.equipoMarca || '');
      const equipoModeloSafe = escapeHTML(orden.equipoModelo || 'S/D');
      const fechaSafe = escapeHTML(orden.fecha || '-');
      const fallaSafe = escapeHTML(orden.fallaDeclarada || '-');

      const nomSeguroIndex = String(orden.numCompaniaSeguro || orden.aseguradora || orden.companiaSeguro || '').trim().toUpperCase();
      const hasSegNombreIndex = nomSeguroIndex && nomSeguroIndex !== '-' && nomSeguroIndex !== 'PARTICULAR' && nomSeguroIndex !== 'VACÍA' && nomSeguroIndex !== 'VACIA';
      const polizaValIndex = String(orden.numPoliza || orden.siniestro || orden.poliza || '').trim().toUpperCase();
      const hasPolizaIndex = polizaValIndex && polizaValIndex !== '-' && polizaValIndex !== 'S/D';
      const numRepIndex = String(orden.numeroReparacion || '').trim().toUpperCase();
      const hasAutoPrefixIndex = numRepIndex.includes('AUTO-');
      const esSeguroIndex = orden.esSeguro === true || orden.cubiertoPorAseguradora === true || hasSegNombreIndex || hasPolizaIndex || hasAutoPrefixIndex;

      resultBox.innerHTML = `
        <div class="result-card-box">
          <div class="result-top">
            <span class="order-id">ORDEN N° ${numRepSafe}</span>
            <span class="status-pill" style="background:${estadoColor};">${estadoSafe}</span>
          </div>

          <div class="result-details">
            <div class="detail-item">
              <span class="lbl">Titular Registrado</span>
              <span class="val">${clienteSafe}</span>
            </div>
            <div class="detail-item">
              <span class="lbl">Equipo / Modelo</span>
              <span class="val">${equipoClaseSafe} ${equipoMarcaSafe} (${equipoModeloSafe})</span>
            </div>
            <div class="detail-item">
              <span class="lbl">Fecha de Ingreso</span>
              <span class="val">${fechaSafe}</span>
            </div>
            <div class="detail-item">
              <span class="lbl">Defecto Notificado</span>
              <span class="val">${fallaSafe}</span>
            </div>
          </div>

          ${esSeguroIndex ? `
            <div class="budget-display">
              <span>GESTIÓN DE PRESUPUESTO:</span>
              <strong style="font-size:0.95rem;">A cargo de Compañía de Seguros</strong>
            </div>
          ` : (tienePresupuesto ? `
            <div class="budget-display">
              <span>Presupuesto Total:</span>
              <strong>$ ${formatearNumero(orden.presupuesto)}</strong>
            </div>
          ` : '')}

          <a href="https://wa.me/5492216956480?text=${encodeURIComponent('Hola Ezequiel Service, consulto por mi Orden N° ' + (orden.numeroReparacion || ''))}"
             target="_blank" rel="noopener"
             class="btn-wa-action">
            💬 Consultar por WhatsApp
          </a>
        </div>
      `;
    } else {
      resultBox.innerHTML = `
        <div style="background:#fef2f2; border:1px solid #fecaca; padding:1.1rem; border-radius:10px; color:#b91c1c; text-align:center; font-size:0.9rem; font-weight:700;">
          ❌ No encontramos ninguna orden con esos datos.<br>
          <span style="font-weight:400; font-size:0.82rem; color:#7f1d1d;">Verificá que el N° de orden (o siniestro) y el DNI coincidan con los de tu remito.</span>
        </div>
      `;
    }
  } catch (error) {
    resultBox.innerHTML = `
      <div style="background:#fef2f2; border:1px solid #fecaca; padding:1rem; border-radius:10px; color:#b91c1c; text-align:center; font-size:0.85rem;">
        No pudimos consultar en este momento. Intentá de nuevo en unos minutos.
      </div>
    `;
  } finally {
    btn.disabled = false;
    btn.innerText = "🔍 Consultar Estado";
  }
}

/**
 * Función pública para enviar consulta web general a Firestore
 */
async function enviarConsultaWeb(e) {
  if (e) e.preventDefault();

  // 1) Campo trampa (honeypot): si tiene algún valor, abortar silenciosamente
  const honeypotVal = (document.getElementById('website_url')?.value || '').trim();
  if (honeypotVal) {
    return;
  }

  // 2) Control de tiempo mínimo (menos de 3000 ms desde que cargó la página)
  if (Date.now() - pageStartTime < 3000) {
    alert('Envío rechazado por comportamiento automatizado.');
    return;
  }

  const form = document.getElementById('formContactoWeb');
  const btn = document.getElementById('btnEnviarConsulta');
  const feedback = document.getElementById('contactoFeedback');

  // 3) Control de Rate Limit en localStorage (máx 2 envíos cada 15 min)
  if (!checkContactoRateLimit()) {
    if (feedback) {
      feedback.style.display = 'block';
      feedback.className = 'contacto-feedback feedback-error';
      feedback.innerHTML = `
        <div class="feedback-card" style="border-color: #f59e0b;">
          <div class="feedback-icon">⚠️</div>
          <h3>Límite de envíos alcanzado</h3>
          <p>Has alcanzado el límite máximo de 2 consultas cada 15 minutos. Si necesitás atención inmediata, podés contactarnos por WhatsApp.</p>
          <div class="feedback-actions">
            <a href="https://wa.me/5492216956480" target="_blank" rel="noopener" class="btn-contacto-wa">
              💬 Abrir WhatsApp Directo
            </a>
          </div>
        </div>
      `;
    }
    alert('Has alcanzado el límite de 2 consultas cada 15 minutos. Por favor intenta más tarde o comunícate por WhatsApp.');
    return;
  }

  // 4) Extracción y recorte de espacios (trim)
  const nombreVal = (document.getElementById('contactoNombre')?.value || '').trim();
  const telefonoVal = (document.getElementById('contactoTelefono')?.value || '').trim();
  const emailVal = (document.getElementById('contactoEmail')?.value || '').trim();
  const localidadVal = (document.getElementById('contactoLocalidad')?.value || '').trim();
  const mensajeVal = (document.getElementById('contactoMensaje')?.value || '').trim();

  if (!nombreVal || !telefonoVal || !mensajeVal) {
    alert('Por favor complete todos los campos requeridos (*).');
    return;
  }

  // Validación de teléfono: al menos 7 dígitos numéricos
  const telefonoNumeros = telefonoVal.replace(/\D/g, '');
  if (telefonoNumeros.length < 7) {
    alert('El número de teléfono debe incluir al menos 7 dígitos numéricos.');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '⏳ Enviando consulta...';
  }

  try {
    const fechaLocal = new Date().toLocaleString('es-AR');

    // Mantiene exactamente los 10 campos permitidos por las reglas de Firestore
    await dbPublic.collection('consultas_web').add({
      nombre: nombreVal,
      telefono: telefonoVal,
      email: emailVal,
      localidad: localidadVal,
      tipoConsulta: 'Consulta General',
      equipo: '-',
      mensaje: mensajeVal,
      fecha: fechaLocal,
      notificadoMail: false,
      estado: 'PENDIENTE'
    });

    recordContactoSubmission();

    const waText = encodeURIComponent(`Hola Ezequiel Service, mi nombre es ${nombreVal}. Envié una consulta desde la web: "${mensajeVal}"`);
    const waLink = `https://wa.me/5492216956480?text=${waText}`;

    if (feedback) {
      feedback.style.display = 'block';
      feedback.className = 'contacto-feedback feedback-success';
      feedback.innerHTML = `
        <div class="feedback-card">
          <div class="feedback-icon">✅</div>
          <h3>¡Consulta enviada! Nos pondremos en contacto a la brevedad</h3>
          <p>Tu mensaje fue registrado correctamente en nuestro sistema.</p>
          <div class="feedback-actions">
            <a href="${waLink}" target="_blank" rel="noopener" class="btn-contacto-wa">
              💬 Abrir WhatsApp Directo
            </a>
          </div>
        </div>
      `;
    }

    if (form) form.reset();
  } catch (error) {
    console.error("Error al enviar la consulta:", error);
    if (feedback) {
      feedback.style.display = 'block';
      feedback.className = 'contacto-feedback feedback-error';
      feedback.innerHTML = `
        <div class="feedback-card" style="border-color: #ef4444;">
          <div class="feedback-icon">❌</div>
          <h3>Error al enviar la consulta</h3>
          <p>Ocurrió un inconveniente de conexión. Por favor intentá nuevamente o comunicate por WhatsApp.</p>
          <div class="feedback-actions">
            <a href="https://wa.me/5492216956480" target="_blank" rel="noopener" class="btn-contacto-wa">
              💬 Abrir WhatsApp Directo
            </a>
          </div>
        </div>
      `;
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '🚀 Enviar Consulta';
    }
  }
}

// Telemetry & Visitor Geolocation tracking
(async function() {
  let geo = { ciudad: "La Plata", region: "Buenos Aires", lat: -34.9214, lon: -57.9545 };
  let gpsGuardado = null;

  try {
    const res = await fetch('https://ipapi.co/json/');
    if (res.ok) {
      const d = await res.json();
      geo = {
        ciudad: d.city || "La Plata",
        region: d.region || "Buenos Aires",
        lat: d.latitude || -34.9214,
        lon: d.longitude || -57.9545
      };
    }
  } catch (e) {}

  async function registrarInteraccion(tipo, detalle, extraGeo = null) {
    try {
      const datosGps = extraGeo || gpsGuardado;
      const isGps = !!(datosGps && datosGps.exacto);

      await dbPublic.collection("metricas_web").add({
        tipo: tipo,
        detalle: detalle,
        ciudad: isGps ? (datosGps.ciudad || geo.ciudad) : geo.ciudad,
        region: isGps ? (datosGps.region || geo.region) : geo.region,
        lat: isGps ? datosGps.lat : geo.lat,
        lon: isGps ? (datosGps.lon || datosGps.lng) : geo.lon,
        exacto: isGps,
        origenUbicacion: isGps ? 'GPS' : 'IP',
        fecha: new Date().toLocaleDateString('es-AR'),
        hora: new Date().toLocaleTimeString('es-AR'),
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
        dispositivo: /Mobi|Android/i.test(navigator.userAgent) ? 'Móvil' : 'Escritorio'
      });
    } catch (err) {
      console.error("Error telemetría:", err);
    }
  }

  // NUNCA pedir navigator.geolocation automáticamente al entrar al sitio
  registrarInteraccion("VISITA", "Ingreso al sitio web");

  async function reverseGeocodeGoogle(lat, lng) {
    try {
      const apiKey = "AIzaSyB1EpkSArN1d_cMSNOCVFuNVMK6J-uiI7Q";
      const resp = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`);
      if (resp.ok) {
        const data = await resp.json();
        if (data.results && data.results.length > 0) {
          const res = data.results[0];
          let barrio = '', ciudad = '', region = 'Buenos Aires';
          res.address_components.forEach(comp => {
            if (comp.types.includes('sublocality') || comp.types.includes('neighborhood')) {
              barrio = comp.long_name;
            }
            if (comp.types.includes('locality')) {
              ciudad = comp.long_name;
            }
            if (comp.types.includes('administrative_area_level_1')) {
              region = comp.long_name;
            }
          });
          const ciudadFinal = barrio ? `${barrio}, ${ciudad || 'La Plata'}` : (ciudad || 'La Plata');
          return { ciudad: ciudadFinal, region, direccionCompleta: res.formatted_address };
        }
      }
    } catch (e) {}
    return { ciudad: "La Plata", region: "Buenos Aires", direccionCompleta: "La Plata" };
  }

  function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  window.verificarCoberturaCliente = async function(e) {
    if (e) e.preventDefault();

    const consent = confirm("📍 ¿Querés compartir tu ubicación GPS exacta para verificar si tu domicilio está en nuestra zona de cobertura técnica en Gran La Plata?\n\n(Si seleccionás Cancelar, verificaremos usando tu zona aproximada)");

    if (consent && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const rev = await reverseGeocodeGoogle(lat, lng);

          gpsGuardado = {
            lat: lat,
            lon: lng,
            ciudad: rev.ciudad,
            region: rev.region,
            exacto: true
          };

          const distKm = calcularDistanciaKm(lat, lng, -34.9205, -57.9536);

          await registrarInteraccion("VERIFICACION_COBERTURA", `Consulta GPS exacto (${rev.ciudad})`, gpsGuardado);

          if (distKm <= 38) {
            alert(`📍 ¡Excelente! Tu ubicación en "${rev.ciudad}" se encuentra dentro de nuestra zona de cobertura activa en Gran La Plata.\n\nPodés solicitar servicio técnico a domicilio o retiro de equipo por WhatsApp.`);
          } else {
            alert(`📍 Tu ubicación actual (${rev.ciudad}) está a ${Math.round(distKm)} km de La Plata.\n\nContamos con taller en Calle 155 N° 1820, Los Hornos. ¡Podés enviarnos o traer tu equipo!`);
          }
        },
        async (err) => {
          await registrarInteraccion("VERIFICACION_COBERTURA", "Consulta por IP aproximada (GPS rechazado)");
          alert(`📍 Zona de Cobertura Principal:\nServicio técnico y retiros a domicilio en La Plata, Los Hornos, Berisso, Ensenada, Villa Elvira, Gonnet, City Bell, Villa Elisa y zonas aledañas.`);
        },
        { timeout: 8000, enableHighAccuracy: true }
      );
    } else {
      await registrarInteraccion("VERIFICACION_COBERTURA", "Consulta cobertura por IP aproximada");
      alert(`📍 Zona de Cobertura Principal:\nServicio técnico y retiros a domicilio en La Plata, Los Hornos, Berisso, Ensenada, Villa Elvira, Tolosa, Ringuelet, Gonnet, City Bell y San Carlos.`);
    }
  };

  document.addEventListener('click', (e) => {
    const elem = e.target.closest('a, button');
    if (!elem) return;

    const href = (elem.getAttribute('href') || '').toLowerCase();
    const text = (elem.innerText || '').toLowerCase();

    if (href.includes('wa.me') || text.includes('whatsapp')) {
      registrarInteraccion("CLICK_WHATSAPP", "Clic en WhatsApp de contacto");
    } else if (href.includes('google.com/maps') || text.includes('ubicación') || text.includes('mapa')) {
      registrarInteraccion("CLICK_MAPA", "Consulta de mapa del taller");
    } else if (href.includes('share.google') || text.includes('opiniones') || text.includes('reviews')) {
      registrarInteraccion("CLICK_RESEÑAS", "Lectura de reseñas en Google");
    } else if (href.includes('instagram.com') || text.includes('instagram')) {
      registrarInteraccion("CLICK_INSTAGRAM", "Visita al perfil de Instagram");
    }
  });
})();

