/**
 * Cloudflare Worker: ARCA (AFIP) Facturación Electrónica WSFEv1 + Auditoría IA
 * Endpoints: WSAA, WSFEv1, Padrón A5/A13, Gestión Usuarios y /api/auditar-ia
 *
 * Variables de entorno secretas requeridas en Cloudflare Workers:
 * - ARCA_CERT_PEM: Certificado digital (.crt / .pem) emitido por ARCA/AFIP
 * - ARCA_KEY_PEM: Clave privada (.key / .pem) correspondiente al CUIT
 * - ARCA_CUIT: CUIT del emisor (11 dígitos)
 * - ARCA_ENV: "PRODUCCION" o "HOMOLOGACION" (default: PRODUCCION)
 * - GEMINI_API_KEY: Clave de API de Google AI Studio (Gemini 3.5 Flash-Lite)
 * - FIREBASE_PROJECT_ID: (Opcional, default: "ezequiel-service")
 * - ALLOWED_ORIGIN: (Opcional, override de origin CORS)
 */

const DEFAULT_FIREBASE_PROJECT = 'ezequiel-service';
const GOOGLE_JWK_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedJwks = null;
let jwkCacheTime = 0;

let cachedTAs = {};

export default {
  async fetch(request, env, ctx) {
    const corsHeaders = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);

    try {
      if (url.pathname === '/' || url.pathname === '/api/health') {
        return jsonResponse({
          ok: true,
          status: 'ok',
          service: 'Worker ARCA Factura C / A / B (WSFEv1) + Auditoría IA',
          modo: env.ARCA_ENV || 'PRODUCCION',
          timestamp: new Date().toISOString()
        }, 200, corsHeaders);
      }

      if (url.pathname === '/api/auth-wsaa' && request.method === 'POST') {
        const authHeader = request.headers.get('Authorization');
        await validarTokenFirebase(authHeader, env);
        const ta = await obtenerTicketAccesoWSAA(env);
        return jsonResponse({ ok: true, success: true, token: ta.token, expiration: ta.expirationTime }, 200, corsHeaders);
      }

      if (url.pathname === '/api/ultimo-comprobante' && (request.method === 'GET' || request.method === 'POST')) {
        const authHeader = request.headers.get('Authorization');
        await validarTokenFirebase(authHeader, env);

        let data = {};
        if (request.method === 'POST') {
          data = await request.json().catch(() => ({}));
        } else {
          data = {
            ptoVta: url.searchParams.get('ptoVta') || 2,
            tipoCmp: url.searchParams.get('tipoCmp') || 11
          };
        }

        const cuitEmisor = parseInt((env.ARCA_CUIT || data.cuitEmisor || '20351234567').replace(/\D/g, ''), 10);
        const ptoVta = parseInt(data.ptoVta || 2, 10);
        const tipoCmp = parseInt(data.tipoCmp || 11, 10);

        if (!env.ARCA_CERT_PEM || !env.ARCA_KEY_PEM) {
          return jsonResponse({ ok: true, success: true, ptoVta, tipoCmp, cbteNro: 0, modo: 'SIMULACION_CERT_PENDIENTE' }, 200, corsHeaders);
        }

        const ta = await obtenerTicketAccesoWSAA(env);
        const ultimoNro = await obtenerUltimoComprobanteAutorizado(env, ta, cuitEmisor, ptoVta, tipoCmp);
        return jsonResponse({ ok: true, success: true, ptoVta, tipoCmp, cbteNro: ultimoNro }, 200, corsHeaders);
      }

      if (url.pathname === '/api/admin/crear-usuario' && request.method === 'POST') {
        const authHeader = request.headers.get('Authorization');
        const decodedToken = await validarTokenFirebase(authHeader, env);

        const userEmail = (decodedToken.email || '').toLowerCase().trim();
        const userUid = decodedToken.sub || decodedToken.user_id || '';

        let esAdmin = (userEmail === 'info@ezequielservice.com');
        if (!esAdmin) {
          esAdmin = await verificarPermisoAdminUsuarios(env, authHeader, userEmail, userUid);
        }

        if (!esAdmin) {
          return jsonResponse({
            ok: false,
            error: 'Acceso denegado: Se requieren permisos de administración de usuarios (admin_usuarios o Administrador principal).'
          }, 403, corsHeaders);
        }

        const body = await request.json().catch(() => ({}));
        const { nombre, email, password, rol, permisos, activo, restricciones } = body;

        if (!email || typeof email !== 'string' || !email.includes('@')) {
          return jsonResponse({ ok: false, error: 'El correo electrónico es requerido y debe ser válido.' }, 400, corsHeaders);
        }

        if (!password || typeof password !== 'string' || password.length < 6) {
          return jsonResponse({ ok: false, error: 'La contraseña es requerida y debe tener al menos 6 caracteres.' }, 400, corsHeaders);
        }

        const apiKey = env.FIREBASE_API_KEY || "AIzaSyAGmbP6YEZBaukfJh4h7lqJ8Y8OC8HhyJQ";
        const signUpUrl = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`;

        const signUpResp = await fetch(signUpUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            password: password,
            returnSecureToken: true
          })
        });

        const signUpData = await signUpResp.json();

        if (!signUpResp.ok || signUpData.error) {
          const msg = signUpData.error?.message || 'Error al crear la cuenta en Firebase Auth';
          let userFriendlyMsg = msg;
          if (msg === 'EMAIL_EXISTS') {
            userFriendlyMsg = 'El correo electrónico ya se encuentra registrado en Firebase Auth.';
          } else if (msg.includes('WEAK_PASSWORD')) {
            userFriendlyMsg = 'La contraseña es demasiado débil. Debe tener al menos 6 caracteres.';
          } else if (msg.includes('INVALID_EMAIL')) {
            userFriendlyMsg = 'El formato del correo electrónico es inválido.';
          }
          return jsonResponse({ ok: false, error: userFriendlyMsg, details: signUpData.error }, 400, corsHeaders);
        }

        const localId = signUpData.localId;

        return jsonResponse({
          ok: true,
          success: true,
          localId: localId,
          uid: localId,
          email: signUpData.email || email,
          message: 'Usuario creado exitosamente en Firebase Authentication'
        }, 200, corsHeaders);
      }

      if (url.pathname === '/api/emitir-factura' && request.method === 'POST') {
        const authHeader = request.headers.get('Authorization');
        const decodedToken = await validarTokenFirebase(authHeader, env);
        const emailAutenticado = (decodedToken && decodedToken.email) ? decodedToken.email.toLowerCase().trim() : '';

        const body = await request.json();
        const resultado = await procesarEmisionComprobante(env, body);

        resultado.emitidoPor = emailAutenticado;

        return jsonResponse(resultado, 200, corsHeaders);
      }

      if ((url.pathname === '/api/consultar-cuit' || url.pathname === '/api/consultar-doc') && (request.method === 'GET' || request.method === 'POST')) {
        const authHeader = request.headers.get('Authorization');
        await validarTokenFirebase(authHeader, env);

        let inputDoc = url.searchParams.get('cuit') || url.searchParams.get('doc') || url.searchParams.get('dni');
        if (!inputDoc && request.method === 'POST') {
          const b = await request.json().catch(() => ({}));
          inputDoc = b.cuit || b.doc || b.dni || b.nroDoc;
        }

        const docClean = String(inputDoc || '').replace(/\D/g, '');
        if (!docClean) {
          return jsonResponse({ ok: false, error: 'Debe ingresar un CUIT o DNI.' }, 400, corsHeaders);
        }

        if (docClean.length === 11) {
          try {
            const datos = await consultarConstanciaInscripcionA5(env, docClean);

            if (datos && datos.razonSocial) {
              return jsonResponse({
                ok: true,
                cuit: docClean,
                razonSocial: datos.razonSocial.toUpperCase(),
                condicionIva: datos.condicionIva || 'Consumidor Final',
                domicilio: (datos.domicilio || '').toUpperCase()
              }, 200, corsHeaders);
            }

            return jsonResponse({ ok: false, error: 'CUIT no encontrado en padrón ARCA/AFIP' }, 400, corsHeaders);
          } catch (err) {
            const msg = err.message || 'Error al consultar ARCA PersonaServiceA5';
            return jsonResponse({ ok: false, error: msg }, 400, corsHeaders);
          }
        } else if (docClean.length === 7 || docClean.length === 8) {
          const cuiles = generarPosiblesCuiles(docClean);
          let ultimoError = 'Persona física no encontrada en padrón ARCA/AFIP';

          for (const candidatoCuil of cuiles) {
            try {
              let datos = null;
              try {
                datos = await consultarPersonaA13(env, candidatoCuil);
              } catch (errA13) {
                ultimoError = errA13.message || ultimoError;
                try {
                  datos = await consultarConstanciaInscripcionA5(env, candidatoCuil);
                } catch (errA5) {
                  // Error en fallback A5
                }
              }

              if (datos && datos.razonSocial) {
                return jsonResponse({
                  ok: true,
                  cuit: candidatoCuil,
                  dni: docClean,
                  razonSocial: datos.razonSocial.toUpperCase(),
                  condicionIva: datos.condicionIva || 'Consumidor Final',
                  domicilio: (datos.domicilio || '').toUpperCase()
                }, 200, corsHeaders);
              }
            } catch (err) {
              ultimoError = err.message || ultimoError;
            }
          }

          return jsonResponse({ ok: false, error: `No se encontró persona en ARCA para DNI ${docClean}: ${ultimoError}` }, 400, corsHeaders);
        } else {
          return jsonResponse({ ok: false, error: 'El CUIT/DNI debe tener 7, 8 u 11 dígitos.' }, 400, corsHeaders);
        }
      }

      if ((url.pathname === '/api/auditar-ia' || url.pathname === '/auditar-ia') && request.method === 'POST') {
        const authHeader = request.headers.get('Authorization');
        await validarTokenFirebase(authHeader, env);

        if (!env.GEMINI_API_KEY) {
          return jsonResponse({
            ok: false,
            error: 'Falta configurar el secreto GEMINI_API_KEY en Cloudflare Workers.'
          }, 500, corsHeaders);
        }

        const body = await request.json().catch(() => ({}));
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY.trim())}`;

        if (body.modo === 'chat') {
          const pregunta = body.pregunta || '';
          const resumenTaller = body.resumenTaller || {};
          const historial = body.historial || [];

          const systemPrompt = [
            'Eres el auditor operativo y financiero interno del taller "EZEQUIEL SERVICE" (La Plata, Argentina).',
            'Reglas de negocio estrictas del taller (NO las contradigas):',
            '1. Régimen fiscal: El titular es MONOTRIBUTISTA. Emite ÚNICAMENTE Factura C (nunca Factura A ni B).',
            '2. Responde en forma concisa, clara, directa, profesional y respetuosa en español argentino.',
            '3. Basate en los datos reales del taller proporcionados a continuación y el historial de conversación para responder las preguntas del usuario.',
            '',
            'DATOS ACTUALES DEL TALLER:',
            JSON.stringify(resumenTaller)
          ].join('\n');

          const contents = [
            {
              role: 'user',
              parts: [{ text: systemPrompt + '\n\nPor favor confirma que entendiste los datos del taller.' }]
            },
            {
              role: 'model',
              parts: [{ text: 'Entendido. Estoy listo para responder consultas sobre el taller basándome en los datos proporcionados.' }]
            }
          ];

          if (Array.isArray(historial)) {
            historial.forEach(msg => {
              if (msg && msg.role && msg.text) {
                contents.push({
                  role: msg.role === 'user' ? 'user' : 'model',
                  parts: [{ text: String(msg.text) }]
                });
              }
            });
          }

          contents.push({
            role: 'user',
            parts: [{ text: String(pregunta) }]
          });

          const gemResp = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: contents,
              generationConfig: {
                temperature: 0.3
              }
            })
          });

          const gemRaw = await gemResp.json();
          if (!gemResp.ok) {
            const errMsg = gemRaw?.error?.message || 'Error al consultar la API de Gemini';
            return jsonResponse({ ok: false, error: errMsg }, 502, corsHeaders);
          }

          const respuesta = gemRaw?.candidates?.[0]?.content?.parts?.[0]?.text || 'No se pudo generar respuesta.';

          return jsonResponse({
            ok: true,
            respuesta: respuesta
          }, 200, corsHeaders);
        }

        const resumenTaller = body.resumenTaller || body;

        const promptAuditoria = [
          'Eres el auditor operativo y financiero interno del taller "EZEQUIEL SERVICE" (La Plata, Argentina).',
          'Reglas de negocio estrictas del taller (NO las contradigas):',
          '1. Régimen fiscal: El titular es MONOTRIBUTISTA. Emite ÚNICAMENTE Factura C (nunca Factura A ni B).',
          '2. Flujo de estados: "Pend. Contacto (48hs)" (debe estar en domicilio, máx 48hs) -> "Pend. Cotizar" (máx 7 días) -> "Pend. Aprobación" -> "Aprobada" / "En Reparación" -> "Pend. Entrega" -> "Entregada".',
          '3. Aseguradoras (Federación Patronal, etc.): Al entregar el equipo se emite Factura C a la compañía y se espera el cobro a 10-15 días. Alertar solo si pasaron más de 12 días desde facturaFechaEmision sin cobrar.',
          '4. Particulares: NO alertes ni retes al usuario por órdenes de particulares entregadas sin factura ARCA salvo que el campo pendienteFacturaArca sea true. Enfócate en demoras de contacto, cotizaciones vencidas, garantías abiertas y facturación/cobros pendientes de aseguradoras.',
          '5. En "anomalias", crea UN ítem separado por cada orden puntual afectada con su "numeroOrden" exacto (para que el botón abra esa orden) y usa "GENERAL" solo para métricas globales.',
          '',
          'Devuelve ÚNICAMENTE un objeto JSON válido con esta estructura exacta:',
          '{',
          '  "anomalias": [',
          '    { "nivel": "alta" | "media", "numeroOrden": "N° exacto de orden o GENERAL", "titulo": "Título claro", "detalle": "Diagnóstico concreto y acción recomendada" }',
          '  ],',
          '  "finanzas": [',
          '    "Análisis real basado en los totales de facturas_arca, caja diaria, cobros pendientes de aseguradoras y margen del Monotributo"',
          '  ],',
          '  "consejos": [',
          '    "3 a 4 acciones concretas y priorizadas para hoy con nombres de clientes o números de orden reales"',
          '  ]',
          '}',
          '',
          'DATOS ACTUALES DEL TALLER:',
          JSON.stringify(resumenTaller)
        ].join('\n');

        const gemResp = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptAuditoria }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.2
            }
          })
        });

        const gemRaw = await gemResp.json();
        if (!gemResp.ok) {
          const errMsg = gemRaw?.error?.message || 'Error al consultar la API de Gemini';
          return jsonResponse({ ok: false, error: errMsg }, 502, corsHeaders);
        }

        const textoRaw = gemRaw?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const textoJson = textoRaw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const diagnostico = JSON.parse(textoJson);

        return jsonResponse({
          ok: true,
          ...diagnostico
        }, 200, corsHeaders);
      }

      return jsonResponse({ ok: false, success: false, error: 'Endpoint no encontrado' }, 404, corsHeaders);

    } catch (err) {
      console.error('Error en Cloudflare Worker ARCA:', err);
      return jsonResponse({ ok: false, success: false, error: err.message || 'Error interno del servidor' }, err.status || 500, corsHeaders);
    }
  }
};

function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const defaultDomain = env.ALLOWED_ORIGIN || 'https://ezequielservice.com';
  const allowedDomains = [
    'localhost',
    '127.0.0.1',
    'ezequielservice.com',
    'ezequiel-service.web.app',
    'ezequiel-service.firebaseapp.com'
  ];

  let allowOrigin = defaultDomain;
  if (env.ALLOWED_ORIGIN) {
    allowOrigin = env.ALLOWED_ORIGIN;
  } else if (origin) {
    const isAllowed = allowedDomains.some(domain => origin.toLowerCase().includes(domain));
    if (isAllowed) {
      allowOrigin = origin;
    }
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
}

function jsonResponse(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers
    }
  });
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

async function validarTokenFirebase(authHeader, env) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const err = new Error('No autorizado: Token de Firebase requerido');
    err.status = 401;
    throw err;
  }

  const token = authHeader.split('Bearer ')[1].trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    const err = new Error('No autorizado: Token JWT con formato inválido');
    err.status = 401;
    throw err;
  }

  const [headerB64, payloadB64, signatureB64] = parts;

  let header, payload;
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlDecode(headerB64)));
    payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(payloadB64)));
  } catch (e) {
    const err = new Error('No autorizado: Token de Firebase no decodificable');
    err.status = 401;
    throw err;
  }

  const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT;
  const now = Math.floor(Date.now() / 1000);

  if (payload.exp && payload.exp <= now) {
    const err = new Error('No autorizado: Token de Firebase expirado');
    err.status = 401;
    throw err;
  }

  const expectedAud = projectId;
  const expectedIss = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== expectedAud) {
    const err = new Error(`No autorizado: Proyecto Firebase no coincide (aud: ${payload.aud})`);
    err.status = 401;
    throw err;
  }

  if (payload.iss !== expectedIss) {
    const err = new Error(`No autorizado: Emisor de token no coincide (iss: ${payload.iss})`);
    err.status = 401;
    throw err;
  }

  if (!payload.sub || typeof payload.sub !== 'string') {
    const err = new Error('No autorizado: Token sin identificador de usuario (sub)');
    err.status = 401;
    throw err;
  }

  try {
    const jwks = await obtenerClavesPublicasGoogle();
    const matchingJwk = jwks.find(k => k.kid === header.kid);

    if (!matchingJwk) {
      throw new Error(`Clave pública no encontrada para kid: ${header.kid}`);
    }

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      matchingJwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const dataToVerify = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const signatureBytes = base64UrlDecode(signatureB64);

    const isValid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signatureBytes,
      dataToVerify
    );

    if (!isValid) {
      throw new Error('Firma criptográfica del token inválida');
    }
  } catch (e) {
    const err = new Error('No autorizado: ' + (e.message || 'Error al verificar firma de Firebase'));
    err.status = 401;
    throw err;
  }

  const adminEmail = (env.ADMIN_EMAIL || env.ARCA_ADMIN_EMAIL || 'info@ezequielservice.com').toLowerCase().trim();
  const tokenEmail = (payload.email || '').toLowerCase().trim();
  if (adminEmail && tokenEmail !== adminEmail) {
    const err = new Error('No autorizado: El email del token no coincide con el administrador del taller');
    err.status = 401;
    throw err;
  }

  return payload;
}

async function obtenerClavesPublicasGoogle() {
  const now = Date.now();
  if (cachedJwks && (now - jwkCacheTime < 3600000)) {
    return cachedJwks;
  }

  const resp = await fetch(GOOGLE_JWK_URL);
  if (!resp.ok) {
    throw new Error('No se pudieron obtener las claves públicas de Firebase Auth');
  }

  const data = await resp.json();
  cachedJwks = data.keys || [];
  jwkCacheTime = now;
  return cachedJwks;
}

function base64UrlDecode(str) {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function procesarEmisionComprobante(env, data) {
  const cuitEmisor = parseInt((env.ARCA_CUIT || data.cuitEmisor || '20351234567').replace(/\D/g, ''), 10);
  const ptoVta = parseInt(data.ptoVta || 2, 10);
  const tipoCmp = parseInt(data.tipoCmp || 11, 10);
  const importe = parseFloat(data.importe || data.impTotal || 0);
  const impNeto = parseFloat(data.impNeto !== undefined ? data.impNeto : importe);
  const impIVA = parseFloat(data.impIVA || 0);
  const cbtesAsoc = data.cbtesAsoc || [];
  const ivaArray = data.ivaArray || data.iva || [];

  const fechaEmision = data.fechaEmision || obtenerFechaHoyLocal();
  const fechaVtoPago = data.fechaVtoPago || data.fchVtoPago || data.fechaServHasta || fechaEmision;
  const domicilioReceptor = String(data.domicilioReceptor || data.domicilioRec || data.domicilio || '').trim().toUpperCase();
  const razonSocialRec = String(data.receptorNombre || data.razonSocialRec || data.razonSocial || data.nombreReceptor || '').trim().toUpperCase();
  const razonSocialEmisor = String(data.razonSocialEmisor || env.ARCA_RAZON_SOCIAL || 'GONZALEZ GERARDO EZEQUIEL').trim().toUpperCase();
  const condicionVenta = data.condicionVenta || data.formaPago || 'Contado';
  const emailReceptor = data.emailReceptor || data.email || '';
  const remitoAsociado = data.remitoAsociado || data.remito || '';
  const items = data.items || data.itemsDetalle || data.detalles || [];

  if (isNaN(importe) || importe <= 0) {
    throw new Error('El importe debe ser un número positivo.');
  }

  const esNotaCreditoODebito = [2, 3, 7, 8, 12, 13].includes(tipoCmp);
  if (esNotaCreditoODebito && (!cbtesAsoc || cbtesAsoc.length === 0)) {
    throw new Error('La Nota de Crédito / Nota de Débito requiere la asociación del comprobante original (CbtesAsoc).');
  }

  let nroDocRec = parseInt(data.nroDocRec || 0, 10);
  if (isNaN(nroDocRec)) nroDocRec = 0;

  let tipoDocRec = parseInt(data.tipoDocRec || 96, 10);
  if (isNaN(tipoDocRec)) tipoDocRec = 96;

  const condicionIvaRec = (data.condicionIvaRec || data.condicionIva || 'Consumidor Final').toString().trim();
  const esConsumidorFinal = !data.condicionIvaRec || /consumidor\s*final/i.test(condicionIvaRec) || tipoDocRec === 99;
  const sinNroDoc = !data.nroDocRec || nroDocRec === 0 || String(data.nroDocRec).trim() === '' || String(data.nroDocRec).trim() === '0';

  if (sinNroDoc && esConsumidorFinal) {
    tipoDocRec = 99;
    nroDocRec = 0;
  }

  if (!env.ARCA_CERT_PEM || !env.ARCA_KEY_PEM) {
    console.warn('Secretos ARCA_CERT_PEM / ARCA_KEY_PEM no encontrados. Ejecutando simulación.');
    const random12 = Math.floor(100000000000 + Math.random() * 900000000000);
    const simulatedCae = "74" + random12;
    const fVto = new Date();
    fVto.setDate(fVto.getDate() + 10);
    const caeFchVto = obtenerFechaHoyLocal(fVto);
    const cbteNro = data.nroCmp || Math.floor(10 + Math.random() * 50);

    return {
      ok: true,
      success: true,
      cae: simulatedCae,
      caeFchVto: caeFchVto,
      caeVto: caeFchVto,
      cbteNro: cbteNro,
      nroCmp: cbteNro,
      ptoVta: ptoVta,
      tipoCmp: tipoCmp,
      resultado: 'A',
      cuitEmisor: cuitEmisor,
      razonSocialEmisor: razonSocialEmisor,
      tipoDocRec: tipoDocRec,
      nroDocRec: nroDocRec,
      razonSocialRec: razonSocialRec,
      condicionIvaRec: condicionIvaRec,
      domicilioReceptor: domicilioReceptor,
      emailReceptor: emailReceptor,
      condicionVenta: condicionVenta,
      remitoAsociado: remitoAsociado,
      fechaVtoPago: fechaVtoPago,
      fechaEmision: fechaEmision,
      concepto: parseInt(data.concepto || 2, 10),
      importe: importe,
      impNeto: impNeto,
      impIVA: impIVA,
      cbtesAsoc: cbtesAsoc,
      ivaArray: ivaArray,
      items: items,
      modo: 'WORKER_SIMULACION_CERT_PENDIENTE'
    };
  }

  const ta = await obtenerTicketAccesoWSAA(env);
  const ultimoNro = await obtenerUltimoComprobanteAutorizado(env, ta, cuitEmisor, ptoVta, tipoCmp);
  const proximoNroCmp = ultimoNro + 1;

  const resCAE = await solicitarCAE_WSFEv1(env, ta, {
    cuitEmisor,
    ptoVta,
    tipoCmp,
    nroCmp: proximoNroCmp,
    importe,
    impNeto,
    impIVA,
    cbtesAsoc,
    ivaArray,
    tipoDocRec,
    nroDocRec,
    concepto: parseInt(data.concepto || 2, 10),
    fechaServDesde: data.fechaServDesde,
    fechaServHasta: data.fechaServHasta,
    fechaVtoPago: fechaVtoPago,
    fechaEmision: fechaEmision
  });

  return {
    ok: true,
    success: true,
    cae: resCAE.cae,
    caeFchVto: resCAE.caeFchVto,
    caeVto: resCAE.caeVto,
    cbteNro: proximoNroCmp,
    nroCmp: proximoNroCmp,
    ptoVta: ptoVta,
    tipoCmp: tipoCmp,
    resultado: resCAE.resultado,
    cuitEmisor: cuitEmisor,
    razonSocialEmisor: razonSocialEmisor,
    tipoDocRec: tipoDocRec,
    nroDocRec: nroDocRec,
    razonSocialRec: razonSocialRec,
    condicionIvaRec: condicionIvaRec,
    domicilioReceptor: domicilioReceptor,
    emailReceptor: emailReceptor,
    condicionVenta: condicionVenta,
    remitoAsociado: remitoAsociado,
    fechaVtoPago: fechaVtoPago,
    fechaEmision: fechaEmision,
    concepto: parseInt(data.concepto || 2, 10),
    importe: importe,
    impNeto: impNeto,
    impIVA: impIVA,
    cbtesAsoc: cbtesAsoc,
    ivaArray: ivaArray,
    items: items,
    modo: (env.ARCA_ENV || 'PRODUCCION') === 'PRODUCCION' ? 'WORKER_PRODUCCION_ONLINE' : 'WORKER_HOMOLOGACION_ONLINE'
  };
}

async function obtenerTicketAccesoWSAA(env, service = 'wsfe') {
  const now = Date.now();
  const kvKey = `ta_${service}`;

  if (env.ARCA_KV) {
    try {
      const kvTa = await env.ARCA_KV.get(kvKey, 'json');
      if (kvTa && kvTa.token && kvTa.sign && kvTa.expirationTime > now) {
        return kvTa;
      }
    } catch (e) {
      console.warn(`Advertencia al consultar KV ARCA_KV (${service}):`, e);
    }
  }

  const memTa = cachedTAs[service];
  if (memTa && memTa.token && memTa.sign && memTa.expirationTime > now) {
    return memTa;
  }

  const certPem = env.ARCA_CERT_PEM;
  const keyPem = env.ARCA_KEY_PEM;

  if (!certPem || !keyPem) {
    throw new Error('Faltan las variables secretas ARCA_CERT_PEM y/o ARCA_KEY_PEM en Cloudflare Worker.');
  }

  const esProd = (env.ARCA_ENV || 'PRODUCCION') === 'PRODUCCION';
  const wsaaUrl = esProd
    ? 'https://wsaa.afip.gov.ar/ws/services/LoginCms'
    : 'https://wsaahomo.afip.gov.ar/ws/services/LoginCms';

  const traXml = generarTRAXML(service);
  const cmsSignedBase64 = await firmarCMS(traXml, certPem, keyPem);

  const soapReq = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:wsaa="http://wsaa.afip.gov.ar/ws/services/LoginCms">
  <soapenv:Header/>
  <soapenv:Body>
    <wsaa:loginCms>
      <wsaa:in0>${cmsSignedBase64}</wsaa:in0>
    </wsaa:loginCms>
  </soapenv:Body>
</soapenv:Envelope>`;

  const resp = await fetch(wsaaUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml;charset=UTF-8',
      'SOAPAction': ''
    },
    body: soapReq
  });

  const rawText = await resp.text();
  const unescaped = unescapeXml(rawText);

  const tokenMatch = unescaped.match(/<token>([\s\S]*?)<\/token>/i);
  const signMatch = unescaped.match(/<sign>([\s\S]*?)<\/sign>/i);

  if (!tokenMatch || !signMatch) {
    const errFault = unescaped.match(/<faultstring>([\s\S]*?)<\/faultstring>/i);
    throw new Error(`No se pudo autenticar ante ARCA WSAA (${service}): ` + (errFault ? errFault[1] : unescaped));
  }

  const expirationTime = now + (10 * 3600 * 1000);

  const newTA = {
    token: tokenMatch[1].trim(),
    sign: signMatch[1].trim(),
    expirationTime
  };

  cachedTAs[service] = newTA;

  if (env.ARCA_KV) {
    try {
      await env.ARCA_KV.put(kvKey, JSON.stringify(newTA), { expirationTtl: 36000 });
    } catch (e) {
      console.warn(`Advertencia al guardar ticket en KV ARCA_KV (${service}):`, e);
    }
  }

  return newTA;
}

function generarTRAXML(service = 'wsfe') {
  const now = new Date();
  const genTime = new Date(now.getTime() - 600000).toISOString();
  const expTime = new Date(now.getTime() + 600000).toISOString();

  return `<?xml version="1.0" encoding="UTF-8"?>
<loginTicketRequest version="1.0">
  <header>
    <uniqueId>${Math.floor(Date.now() / 1000)}</uniqueId>
    <generationTime>${genTime}</generationTime>
    <expirationTime>${expTime}</expirationTime>
  </header>
  <service>${service}</service>
</loginTicketRequest>`;
}

async function firmarCMS(xmlText, certPem, keyPem) {
  try {
    const xmlBytes = new TextEncoder().encode(xmlText);
    const certDer = pemToCertDer(certPem);
    const privateKeyCrypto = await importPrivateKey(keyPem);

    const digestBuffer = await crypto.subtle.digest('SHA-256', xmlBytes);
    const digestBytes = new Uint8Array(digestBuffer);

    const { issuerDer, serialNumberDer } = parseCertIssuerAndSerial(certDer);
    const issuerAndSerial = asn1Sequence([issuerDer, serialNumberDer]);

    const attrContentType = asn1Sequence([
      asn1Oid([1, 2, 840, 113549, 1, 9, 3]),
      asn1Set([asn1Oid([1, 2, 840, 113549, 1, 7, 1])])
    ]);

    const attrMessageDigest = asn1Sequence([
      asn1Oid([1, 2, 840, 113549, 1, 9, 4]),
      asn1Set([asn1OctetString(digestBytes)])
    ]);

    const attrSigningTime = asn1Sequence([
      asn1Oid([1, 2, 840, 113549, 1, 9, 5]),
      asn1Set([getUtcTimeDer(new Date())])
    ]);

    const authenticatedAttributesSet = asn1Set([attrContentType, attrMessageDigest, attrSigningTime]);
    const signatureBuffer = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKeyCrypto, authenticatedAttributesSet);
    const signatureBytes = new Uint8Array(signatureBuffer);

    const authenticatedAttributesImplicit = asn1Tag(0xA0, concat([attrContentType, attrMessageDigest, attrSigningTime]));

    const signerInfoVersion = new Uint8Array([0x02, 0x01, 0x01]);
    const sha256Alg = asn1Sequence([
      asn1Oid([2, 16, 840, 1, 101, 3, 4, 2, 1]),
      new Uint8Array([0x05, 0x00])
    ]);
    const rsaEncAlg = asn1Sequence([
      asn1Oid([1, 2, 840, 113549, 1, 1, 1]),
      new Uint8Array([0x05, 0x00])
    ]);
    const encryptedDigestOctet = asn1OctetString(signatureBytes);

    const signerInfo = asn1Sequence([
      signerInfoVersion,
      issuerAndSerial,
      sha256Alg,
      authenticatedAttributesImplicit,
      rsaEncAlg,
      encryptedDigestOctet
    ]);

    const signedDataVersion = new Uint8Array([0x02, 0x01, 0x01]);
    const digestAlgorithmsSet = asn1Set([sha256Alg]);

    const contentInfoAttached = asn1Sequence([
      asn1Oid([1, 2, 840, 113549, 1, 7, 1]),
      asn1Tag(0xA0, asn1OctetString(xmlBytes))
    ]);

    const certificatesImplicit = asn1Tag(0xA0, certDer);
    const signerInfosSet = asn1Set([signerInfo]);

    const signedDataBody = asn1Sequence([
      signedDataVersion,
      digestAlgorithmsSet,
      contentInfoAttached,
      certificatesImplicit,
      signerInfosSet
    ]);

    const outerContentInfo = asn1Sequence([
      asn1Oid([1, 2, 840, 113549, 1, 7, 2]),
      asn1Tag(0xA0, signedDataBody)
    ]);

    return uint8ArrayToBase64(outerContentInfo);
  } catch (err) {
    throw new Error('Error al firmar LoginTicketRequest CMS/PKCS#7 con WebCrypto: ' + err.message);
  }
}

async function importPrivateKey(keyPem) {
  const cleanPem = keyPem
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');

  const der = base64ToUint8Array(cleanPem);

  try {
    return await crypto.subtle.importKey(
      'pkcs8',
      der,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign']
    );
  } catch (e) {
    const rsaOid = asn1Oid([1, 2, 840, 113549, 1, 1, 1]);
    const nullParam = new Uint8Array([0x05, 0x00]);
    const algIdent = asn1Sequence([rsaOid, nullParam]);
    const version = new Uint8Array([0x02, 0x01, 0x00]);
    const octetKey = asn1OctetString(der);
    const pkcs8Der = asn1Sequence([version, algIdent, octetKey]);

    return await crypto.subtle.importKey(
      'pkcs8',
      pkcs8Der,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign']
    );
  }
}

function pemToCertDer(certPem) {
  const cleanPem = certPem
    .replace(/-----BEGIN CERTIFICATE-----/g, '')
    .replace(/-----END CERTIFICATE-----/g, '')
    .replace(/\s+/g, '');
  return base64ToUint8Array(cleanPem);
}

function parseCertIssuerAndSerial(certDer) {
  if (certDer[0] !== 0x30) throw new Error('Certificado no válido (no inicia con SEQUENCE)');
  const certSeq = decodeAsn1At(certDer, 0);

  const tbsDer = certSeq.children[0].raw;
  const tbsSeq = decodeAsn1At(tbsDer, 0);

  let idx = 0;
  if ((tbsSeq.children[idx].tag & 0xc0) === 0x80) {
    idx++;
  }

  const serialNumberItem = tbsSeq.children[idx];
  const issuerItem = tbsSeq.children[idx + 2];

  return {
    serialNumberDer: serialNumberItem.raw,
    issuerDer: issuerItem.raw
  };
}

function decodeAsn1At(bytes, offset = 0) {
  const tag = bytes[offset];
  let pos = offset + 1;

  let len = 0;
  const lenByte = bytes[pos++];
  if ((lenByte & 0x80) === 0) {
    len = lenByte;
  } else {
    const numBytes = lenByte & 0x7f;
    for (let i = 0; i < numBytes; i++) {
      len = (len << 8) | bytes[pos++];
    }
  }

  const content = bytes.subarray(pos, pos + len);
  const raw = bytes.subarray(offset, pos + len);

  const children = [];
  if ((tag & 0x20) === 0x20 || tag === 0x30 || tag === 0x31) {
    let cPos = 0;
    while (cPos < content.length) {
      const child = decodeAsn1At(content, cPos);
      children.push(child);
      cPos += child.raw.length;
    }
  }

  return { tag, len, content, raw, children };
}

function concat(arrays) {
  let totalLen = arrays.reduce((acc, a) => acc + a.length, 0);
  let res = new Uint8Array(totalLen);
  let offset = 0;
  for (let a of arrays) {
    res.set(a, offset);
    offset += a.length;
  }
  return res;
}

function encodeLength(len) {
  if (len < 128) {
    return new Uint8Array([len]);
  } else if (len < 256) {
    return new Uint8Array([0x81, len]);
  } else if (len < 65536) {
    return new Uint8Array([0x82, (len >> 8) & 0xff, len & 0xff]);
  } else if (len < 16777216) {
    return new Uint8Array([0x83, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff]);
  } else {
    throw new Error('Longitud ASN.1 excede límite de 16MB');
  }
}

function asn1Tag(tag, contentBytes) {
  const lenBytes = encodeLength(contentBytes.length);
  return concat([new Uint8Array([tag]), lenBytes, contentBytes]);
}

function asn1Sequence(items) {
  return asn1Tag(0x30, concat(items));
}

function asn1Set(items) {
  return asn1Tag(0x31, concat(items));
}

function asn1OctetString(bytes) {
  return asn1Tag(0x04, bytes);
}

function asn1Oid(arcs) {
  const bytes = [];
  bytes.push(arcs[0] * 40 + arcs[1]);
  for (let i = 2; i < arcs.length; i++) {
    let val = arcs[i];
    let buf = [];
    buf.push(val & 0x7f);
    while (val >= 0x80) {
      val = val >> 7;
      buf.push((val & 0x7f) | 0x80);
    }
    buf.reverse();
    bytes.push(...buf);
  }
  return asn1Tag(0x06, new Uint8Array(bytes));
}

function getUtcTimeDer(date = new Date()) {
  const yy = String(date.getUTCFullYear()).slice(-2);
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  const str = `${yy}${mm}${dd}${hh}${min}${ss}Z`;
  return asn1Tag(0x17, new TextEncoder().encode(str));
}

function base64ToUint8Array(base64) {
  let clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  let binary = atob(clean);
  let bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes) {
  let binary = '';
  let len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function obtenerUltimoComprobanteAutorizado(env, ta, cuit, ptoVta, tipoCmp) {
  const esProd = (env.ARCA_ENV || 'PRODUCCION') === 'PRODUCCION';
  const wsfeUrl = esProd
    ? 'https://servicios1.afip.gov.ar/wsfev1/service.asmx'
    : 'https://wswhomo.afip.gov.ar/wsfev1/service.asmx';

  const soapMsg = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <FECompUltimoAutorizado xmlns="http://ar.gov.afip.dif.FEV1/">
      <Auth>
        <Token>${ta.token}</Token>
        <Sign>${ta.sign}</Sign>
        <Cuit>${cuit}</Cuit>
      </Auth>
      <PtoVta>${ptoVta}</PtoVta>
      <CbteTipo>${tipoCmp}</CbteTipo>
    </FECompUltimoAutorizado>
  </soap:Body>
</soap:Envelope>`;

  const resp = await fetch(wsfeUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': 'http://ar.gov.afip.dif.FEV1/FECompUltimoAutorizado'
    },
    body: soapMsg
  });

  const xmlText = unescapeXml(await resp.text());
  const matchNro = xmlText.match(/<CbteNro>(\d+)<\/CbteNro>/i);
  if (matchNro) {
    return parseInt(matchNro[1], 10);
  }

  const errMatch = xmlText.match(/<Msg>([\s\S]*?)<\/Msg>/i) || xmlText.match(/<ErrMsg>([\s\S]*?)<\/ErrMsg>/i);
  if (errMatch) {
    throw new Error('Error en FECompUltimoAutorizado ARCA: ' + errMatch[1]);
  }

  return 0;
}

function generarPosiblesCuiles(dni) {
  const dniStr = String(dni).padStart(8, '0');
  const prefijos = [20, 27, 23, 24];
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const cuiles = [];

  for (const pref of prefijos) {
    const base = `${pref}${dniStr}`;
    let suma = 0;
    for (let i = 0; i < 10; i++) {
      suma += parseInt(base[i], 10) * pesos[i];
    }
    const resto = suma % 11;
    let dv = 11 - resto;
    if (dv === 11) dv = 0;
    if (dv < 10) {
      cuiles.push(`${base}${dv}`);
    }
  }
  return cuiles;
}

async function solicitarCAE_WSFEv1(env, ta, p) {
  const esProd = (env.ARCA_ENV || 'PRODUCCION') === 'PRODUCCION';
  const wsfeUrl = esProd
    ? 'https://servicios1.afip.gov.ar/wsfev1/service.asmx'
    : 'https://wswhomo.afip.gov.ar/wsfev1/service.asmx';

  const formatFechaAFIP = (f) => {
    if (!f) return obtenerFechaHoyLocal().replace(/-/g, '');
    const clean = String(f).replace(/\D/g, '');
    if (clean.length === 8) return clean;
    return obtenerFechaHoyLocal().replace(/-/g, '');
  };

  const cbteFch = formatFechaAFIP(p.fechaEmision || p.cbteFch);
  const impTotalNum = parseFloat(p.importe || p.impTotal || 0);
  const impNetoNum = parseFloat(p.impNeto !== undefined ? p.impNeto : impTotalNum);
  const impIvaNum = parseFloat(p.impIVA || 0);
  const concepto = parseInt(p.concepto || 2, 10);

  let serviceDatesXml = '';
  if (concepto === 2 || concepto === 3) {
    const fDesde = formatFechaAFIP(p.fechaServDesde || p.fchServDesde || p.fechaDesde);
    const fHasta = formatFechaAFIP(p.fechaServHasta || p.fchServHasta || p.fechaHasta);
    const fVtoPago = formatFechaAFIP(p.fchVtoPago || p.fechaVtoPago || fHasta);
    serviceDatesXml = `
            <FchServDesde>${fDesde}</FchServDesde>
            <FchServHasta>${fHasta}</FchServHasta>
            <FchVtoPago>${fVtoPago}</FchVtoPago>`;
  }

  let cbtesAsocXml = '';
  if (p.cbtesAsoc && Array.isArray(p.cbtesAsoc) && p.cbtesAsoc.length > 0) {
    cbtesAsocXml = `
            <CbtesAsoc>
              ${p.cbtesAsoc.map(c => {
                const tipoAsoc = parseInt(c.Tipo || c.tipo || 11, 10);
                const ptoVtaAsoc = parseInt(c.PtoVta || c.ptoVta || 2, 10);
                const nroAsoc = parseInt(c.Nro || c.nro || 1, 10);
                const cuitAsoc = String(c.Cuit || c.cuit || p.cuitEmisor || '23406654109').replace(/\D/g, '');
                const fchAsoc = (c.CbteFch || c.cbteFch || c.fecha) ? formatFechaAFIP(c.CbteFch || c.cbteFch || c.fecha) : '';
                return `
              <CbteAsoc>
                <Tipo>${tipoAsoc}</Tipo>
                <PtoVta>${ptoVtaAsoc}</PtoVta>
                <Nro>${nroAsoc}</Nro>${cuitAsoc ? `
                <Cuit>${cuitAsoc}</Cuit>` : ''}${fchAsoc ? `
                <CbteFch>${fchAsoc}</CbteFch>` : ''}
              </CbteAsoc>`;
              }).join('')}
            </CbtesAsoc>`;
  }

  let ivaXml = '';
  if (p.ivaArray && Array.isArray(p.ivaArray) && p.ivaArray.length > 0 && impIvaNum > 0) {
    ivaXml = `
            <Iva>
              ${p.ivaArray.map(i => `
              <AlicIva>
                <Id>${parseInt(i.Id || i.id, 10)}</Id>
                <BaseImp>${parseFloat(i.BaseImp || i.baseImp).toFixed(2)}</BaseImp>
                <Importe>${parseFloat(i.Importe || i.importe).toFixed(2)}</Importe>
              </AlicIva>`).join('')}
            </Iva>`;
  }

  const soapMsg = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <FECAESolicitar xmlns="http://ar.gov.afip.dif.FEV1/">
      <Auth>
        <Token>${ta.token}</Token>
        <Sign>${ta.sign}</Sign>
        <Cuit>${p.cuitEmisor}</Cuit>
      </Auth>
      <FeCAEReq>
        <FeCabReq>
          <CantReg>1</CantReg>
          <PtoVta>${p.ptoVta}</PtoVta>
          <CbteTipo>${p.tipoCmp}</CbteTipo>
        </FeCabReq>
        <FeDetReq>
          <FECAEDetRequest>
            <Concepto>${concepto}</Concepto>
            <DocTipo>${p.tipoDocRec}</DocTipo>
            <DocNro>${p.nroDocRec}</DocNro>
            <CbteDesde>${p.nroCmp}</CbteDesde>
            <CbteHasta>${p.nroCmp}</CbteHasta>
            <CbteFch>${cbteFch}</CbteFch>
            <ImpTotal>${impTotalNum.toFixed(2)}</ImpTotal>
            <ImpTotConc>0.00</ImpTotConc>
            <ImpNeto>${impNetoNum.toFixed(2)}</ImpNeto>
            <ImpOpEx>0.00</ImpOpEx>
            <ImpTrib>0.00</ImpTrib>
            <ImpIVA>${impIvaNum.toFixed(2)}</ImpIVA>
            <MonId>PES</MonId>
            <MonCotiz>1</MonCotiz>
            <CanMisMonExt>N</CanMisMonExt>${serviceDatesXml}${cbtesAsocXml}${ivaXml}
          </FECAEDetRequest>
        </FeDetReq>
      </FeCAEReq>
    </FECAESolicitar>
  </soap:Body>
</soap:Envelope>`;

  const resp = await fetch(wsfeUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'SOAPAction': 'http://ar.gov.afip.dif.FEV1/FECAESolicitar'
    },
    body: soapMsg
  });

  const xmlText = unescapeXml(await resp.text());

  const caeMatch = xmlText.match(/<Cae>(\d+)<\/Cae>/i) || xmlText.match(/<CAE>(\d+)<\/CAE>/i);
  const vtoMatch = xmlText.match(/<CAEFchVto>(\d{8})<\/CAEFchVto>/i) || xmlText.match(/<CaeFchVto>(\d{8})<\/CaeFchVto>/i);
  const resultadoMatch = xmlText.match(/<Resultado>([AR])<\/Resultado>/i);
  const resultado = resultadoMatch ? resultadoMatch[1] : (caeMatch ? 'A' : 'R');

  if (!caeMatch || resultado === 'R') {
    const errMsgs = [];
    const errRegex = /<Msg>([\s\S]*?)<\/Msg>/gi;
    let match;
    while ((match = errRegex.exec(xmlText)) !== null) {
      errMsgs.push(match[1]);
    }
    const errorDetail = errMsgs.length > 0 ? errMsgs.join(' | ') : xmlText;
    throw new Error('Error al solicitar CAE en ARCA/AFIP WSFEv1: ' + errorDetail);
  }

  const rawVto = vtoMatch ? vtoMatch[1] : '';
  const formattedVto = rawVto ? `${rawVto.substring(0, 4)}-${rawVto.substring(4, 6)}-${rawVto.substring(6, 8)}` : '';

  return {
    cae: caeMatch[1],
    caeFchVto: formattedVto,
    caeVto: formattedVto,
    resultado
  };
}

function unescapeXml(xml) {
  if (!xml) return '';
  return xml
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

async function consultarConstanciaInscripcionA5(env, cuitClean) {
  const ta = await obtenerTicketAccesoWSAA(env, 'ws_sr_constancia_inscripcion');
  const cuitEmisor = String(env.ARCA_CUIT || '20351234567').replace(/\D/g, '');

  const soapMsg = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:a5="http://a5.soap.ws.server.puc.sr/">
  <soapenv:Header/>
  <soapenv:Body>
    <a5:getPersona_v2>
      <token>${ta.token}</token>
      <sign>${ta.sign}</sign>
      <cuitRepresentada>${cuitEmisor}</cuitRepresentada>
      <idPersona>${cuitClean}</idPersona>
    </a5:getPersona_v2>
  </soapenv:Body>
</soapenv:Envelope>`;

  const resp = await fetch('https://aws.afip.gov.ar/sr-padron/webservices/personaServiceA5', {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml;charset=UTF-8',
      'SOAPAction': ''
    },
    body: soapMsg
  });

  const rawXml = await resp.text();
  const xmlText = unescapeXml(rawXml);

  const faultMatch = xmlText.match(/<faultstring>([\s\S]*?)<\/faultstring>/i);
  if (faultMatch) {
    throw new Error('Error SOAP ARCA PersonaServiceA5: ' + faultMatch[1].trim());
  }

  const errMatch = xmlText.match(/<errorConstancia>([\s\S]*?)<\/errorConstancia>/i) ||
                   xmlText.match(/<errorPersona>([\s\S]*?)<\/errorPersona>/i) ||
                   xmlText.match(/<errorRegimenGeneral>([\s\S]*?)<\/errorRegimenGeneral>/i) ||
                   xmlText.match(/<errorMonotributo>([\s\S]*?)<\/errorMonotributo>/i);
  if (errMatch) {
    const errDesc = errMatch[1].match(/<descripcionError>([\s\S]*?)<\/descripcionError>/i);
    const msg = errDesc ? errDesc[1].trim() : errMatch[1].trim();
    throw new Error('Error ARCA PersonaServiceA5: ' + msg);
  }

  const datosGenMatch = xmlText.match(/<datosGenerales>([\s\S]*?)<\/datosGenerales>/i);
  const datosGenXml = datosGenMatch ? datosGenMatch[1] : xmlText;

  let razonSocial = '';
  const rsMatch = datosGenXml.match(/<razonSocial>([\s\S]*?)<\/razonSocial>/i);
  if (rsMatch && rsMatch[1].trim()) {
    razonSocial = rsMatch[1].trim();
  } else {
    const apellidoMatch = datosGenXml.match(/<apellido>([\s\S]*?)<\/apellido>/i);
    const nombreMatch = datosGenXml.match(/<nombre>([\s\S]*?)<\/nombre>/i);
    const apellido = apellidoMatch ? apellidoMatch[1].trim() : '';
    const nombre = nombreMatch ? nombreMatch[1].trim() : '';
    razonSocial = [apellido, nombre].filter(Boolean).join(' ').trim();
  }

  if (!razonSocial) {
    const altRs = xmlText.match(/<razonSocial>([\s\S]*?)<\/razonSocial>/i);
    if (altRs && altRs[1].trim()) {
      razonSocial = altRs[1].trim();
    }
  }

  let domicilio = '';
  const domMatch = xmlText.match(/<domicilioFiscal[\s>]([\s\S]*?)<\/domicilioFiscal>/i) ||
                   xmlText.match(/<domicilio[\s>]([\s\S]*?)<\/domicilio>/i);
  const domXml = domMatch ? domMatch[1] : xmlText;

  const calleMatch = domXml.match(/<calle>([\s\S]*?)<\/calle>/i);
  const numMatch = domXml.match(/<numero>([\s\S]*?)<\/numero>/i);
  const dirMatch = domXml.match(/<direccion>([\s\S]*?)<\/direccion>/i);
  const locMatch = domXml.match(/<localidad>([\s\S]*?)<\/localidad>/i) || domXml.match(/<descripcionLocalidad>([\s\S]*?)<\/descripcionLocalidad>/i);
  const provMatch = domXml.match(/<descripcionProvincia>([\s\S]*?)<\/descripcionProvincia>/i) || domXml.match(/<provincia>([\s\S]*?)<\/provincia>/i);
  const cpMatch = domXml.match(/<codPostal>([\s\S]*?)<\/codPostal>/i) || domXml.match(/<cp>([\s\S]*?)<\/cp>/i);

  const calle = calleMatch ? calleMatch[1].trim() : '';
  const num = (numMatch && numMatch[1].trim() !== '0') ? numMatch[1].trim() : '';
  const dir = dirMatch ? dirMatch[1].trim() : '';
  const loc = locMatch ? locMatch[1].trim() : '';
  const prov = provMatch ? provMatch[1].trim() : '';
  const cp = cpMatch ? cpMatch[1].trim() : '';

  let via = '';
  if (calle) {
    via = num ? `${calle} ${num}` : calle;
  } else if (dir) {
    via = dir;
  }

  const partes = [via, loc, prov].filter(Boolean);
  if (cp) partes.push(`CP ${cp}`);
  domicilio = partes.join(', ').trim();

  let condicionIva = 'Consumidor Final';
  const hasRI = /<idImpuesto>\s*30\s*<\/idImpuesto>/i.test(xmlText);
  const hasMonotributo = /<datosMonotributo[\s>]/i.test(xmlText) || /<idImpuesto>\s*20\s*<\/idImpuesto>/i.test(xmlText);
  const hasExento = /<idImpuesto>\s*32\s*<\/idImpuesto>/i.test(xmlText);

  if (hasRI) {
    condicionIva = 'Responsable Inscripto';
  } else if (hasMonotributo) {
    condicionIva = 'Monotributo';
  } else if (hasExento) {
    condicionIva = 'IVA Exento';
  } else {
    condicionIva = 'Consumidor Final';
  }

  return {
    razonSocial: razonSocial.toUpperCase(),
    condicionIva,
    domicilio: domicilio.toUpperCase()
  };
}

async function consultarPersonaA13(env, cuitClean) {
  const ta = await obtenerTicketAccesoWSAA(env, 'ws_sr_padron_a13');
  const cuitEmisor = String(env.ARCA_CUIT || '23406654109').replace(/\D/g, '');

  const soapMsg = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:a13="http://a13.soap.ws.server.puc.sr/">
  <soapenv:Header/>
  <soapenv:Body>
    <a13:getPersona>
      <token>${ta.token}</token>
      <sign>${ta.sign}</sign>
      <cuitRepresentada>${cuitEmisor}</cuitRepresentada>
      <idPersona>${cuitClean}</idPersona>
    </a13:getPersona>
  </soapenv:Body>
</soapenv:Envelope>`;

  const resp = await fetch('https://aws.afip.gov.ar/sr-padron/webservices/personaServiceA13', {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml;charset=UTF-8',
      'SOAPAction': ''
    },
    body: soapMsg
  });

  const rawXml = await resp.text();
  const xmlText = unescapeXml(rawXml);

  const faultMatch = xmlText.match(/<faultstring>([\s\S]*?)<\/faultstring>/i);
  if (faultMatch) {
    throw new Error('Error SOAP ARCA PersonaServiceA13: ' + faultMatch[1].trim());
  }

  const errMatch = xmlText.match(/<errorConstancia>([\s\S]*?)<\/errorConstancia>/i) ||
                   xmlText.match(/<errorPersona>([\s\S]*?)<\/errorPersona>/i) ||
                   xmlText.match(/<errorRegimenGeneral>([\s\S]*?)<\/errorRegimenGeneral>/i) ||
                   xmlText.match(/<errorMonotributo>([\s\S]*?)<\/errorMonotributo>/i) ||
                   xmlText.match(/<error>([\s\S]*?)<\/error>/i);
  if (errMatch) {
    const errDesc = errMatch[1].match(/<descripcionError>([\s\S]*?)<\/descripcionError>/i) ||
                    errMatch[1].match(/<msg>([\s\S]*?)<\/msg>/i);
    const msg = errDesc ? errDesc[1].trim() : errMatch[1].trim();
    throw new Error('Error ARCA PersonaServiceA13: ' + msg);
  }

  const personaMatch = xmlText.match(/<personaReturn>([\s\S]*?)<\/personaReturn>/i) ||
                       xmlText.match(/<datosGenerales>([\s\S]*?)<\/datosGenerales>/i) ||
                       xmlText.match(/<persona>([\s\S]*?)<\/persona>/i);
  const personaXml = personaMatch ? personaMatch[1] : xmlText;

  let razonSocial = '';
  const apellidoMatch = personaXml.match(/<apellido>([\s\S]*?)<\/apellido>/i);
  const nombreMatch = personaXml.match(/<nombre>([\s\S]*?)<\/nombre>/i);
  const rsMatch = personaXml.match(/<razonSocial>([\s\S]*?)<\/razonSocial>/i);

  const apellido = apellidoMatch ? apellidoMatch[1].trim() : '';
  const nombre = nombreMatch ? nombreMatch[1].trim() : '';

  if (apellido || nombre) {
    razonSocial = [apellido, nombre].filter(Boolean).join(' ').trim();
  } else if (rsMatch && rsMatch[1].trim()) {
    razonSocial = rsMatch[1].trim();
  }

  if (!razonSocial) {
    const altRs = xmlText.match(/<razonSocial>([\s\S]*?)<\/razonSocial>/i);
    if (altRs && altRs[1].trim()) {
      razonSocial = altRs[1].trim();
    }
  }

  if (!razonSocial) {
    throw new Error('Persona no encontrada en padrón ARCA PersonaServiceA13');
  }

  let domicilio = '';
  const domMatch = xmlText.match(/<domicilioFiscal[\s>]([\s\S]*?)<\/domicilioFiscal>/i) ||
                   xmlText.match(/<domicilio[\s>]([\s\S]*?)<\/domicilio>/i);
  const domXml = domMatch ? domMatch[1] : xmlText;

  const calleMatch = domXml.match(/<calle>([\s\S]*?)<\/calle>/i);
  const numMatch = domXml.match(/<numero>([\s\S]*?)<\/numero>/i);
  const dirMatch = domXml.match(/<direccion>([\s\S]*?)<\/direccion>/i);
  const locMatch = domXml.match(/<localidad>([\s\S]*?)<\/localidad>/i) ||
                   domXml.match(/<descripcionLocalidad>([\s\S]*?)<\/descripcionLocalidad>/i);
  const provMatch = domXml.match(/<descripcionProvincia>([\s\S]*?)<\/descripcionProvincia>/i) ||
                    domXml.match(/<provincia>([\s\S]*?)<\/provincia>/i);
  const cpMatch = domXml.match(/<codPostal>([\s\S]*?)<\/codPostal>/i) ||
                  domXml.match(/<cp>([\s\S]*?)<\/cp>/i);

  const calle = calleMatch ? calleMatch[1].trim() : '';
  const num = (numMatch && numMatch[1].trim() !== '0') ? numMatch[1].trim() : '';
  const dir = dirMatch ? dirMatch[1].trim() : '';
  const loc = locMatch ? locMatch[1].trim() : '';
  const prov = provMatch ? provMatch[1].trim() : '';
  const cp = cpMatch ? cpMatch[1].trim() : '';

  let via = '';
  if (calle) {
    via = num ? `${calle} ${num}` : calle;
  } else if (dir) {
    via = dir;
  }

  const partes = [via, loc, prov].filter(Boolean);
  if (cp) partes.push(`CP ${cp}`);
  domicilio = partes.join(', ').trim();

  let condicionIva = 'Consumidor Final';
  const hasRI = /<idImpuesto>\s*30\s*<\/idImpuesto>/i.test(xmlText);
  const hasMonotributo = /<datosMonotributo[\s>]/i.test(xmlText) || /<idImpuesto>\s*20\s*<\/idImpuesto>/i.test(xmlText);
  const hasExento = /<idImpuesto>\s*32\s*<\/idImpuesto>/i.test(xmlText);

  if (hasRI) {
    condicionIva = 'Responsable Inscripto';
  } else if (hasMonotributo) {
    condicionIva = 'Monotributo';
  } else if (hasExento) {
    condicionIva = 'IVA Exento';
  }

  return {
    razonSocial: razonSocial.toUpperCase(),
    condicionIva,
    domicilio: domicilio.toUpperCase()
  };
}

async function verificarPermisoAdminUsuarios(env, authHeader, userEmail, userUid) {
  const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT;
  const token = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';

  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const docIdsToTry = [userEmail, userUid].filter(Boolean);

  for (const docId of docIdsToTry) {
    try {
      const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/usuarios/${encodeURIComponent(docId)}`;
      const resp = await fetch(firestoreUrl, { method: 'GET', headers });
      if (resp.ok) {
        const docData = await resp.json();
        const fields = docData.fields || {};

        const rolVal = fields.rol?.stringValue || '';
        if (/^admin/i.test(rolVal)) return true;

        const permisosField = fields.permisos;
        if (permisosField) {
          if (permisosField.arrayValue && Array.isArray(permisosField.arrayValue.values)) {
            const hasPerm = permisosField.arrayValue.values.some(v => v.stringValue === 'admin_usuarios');
            if (hasPerm) return true;
          }
          if (permisosField.mapValue && permisosField.mapValue.fields) {
            const val = permisosField.mapValue.fields.admin_usuarios;
            if (val && (val.booleanValue === true || val.stringValue === 'true')) return true;
          }
          if (permisosField.stringValue && permisosField.stringValue.includes('admin_usuarios')) return true;
          if (permisosField.booleanValue === true) return true;
        }
      }
    } catch (e) {
      console.warn('Error al verificar permisos en Firestore:', e);
    }
  }
  return false;
}

async function guardarFacturaEnFirestore(env, authHeader, datosFactura) {
  const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT;
  const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/facturas_arca`;

  const token = authHeader ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const fields = objectToFirestoreFields({
    ...datosFactura,
    fechaEmisionISO: datosFactura.fechaEmisionISO || new Date().toISOString()
  });

  const resp = await fetch(firestoreUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({ fields })
  });

  if (!resp.ok) {
    const errBody = await resp.text().catch(() => '');
    console.warn(`Error guardando factura en Firestore (${resp.status}):`, errBody);
    return null;
  }

  const createdDoc = await resp.json();
  return createdDoc.name ? createdDoc.name.split('/').pop() : null;
}

function convertToFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(convertToFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      fields[k] = convertToFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function objectToFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = convertToFirestoreValue(v);
    }
  }
  return fields;
}