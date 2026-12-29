/**
 * Utility & Security Helpers - Ezequiel Service
 * Protection against XSS, input manipulation, and formatting tools.
 */

/**
 * Escapes unsafe HTML characters to prevent XSS attacks.
 * @param {string|number} str 
 * @returns {string} Safe string for insertion into HTML
 */
function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Escapes characters for HTML attributes.
 * @param {string|number} str 
 * @returns {string}
 */
function sanitizeAttr(str) {
  return escapeHTML(str).replace(/`/g, '&#96;');
}

/**
 * Validates DNI format (digits only, 6 to 10 digits).
 * @param {string} dni 
 * @returns {boolean}
 */
function validateDNI(dni) {
  const cleanDNI = String(dni || '').replace(/\D/g, '');
  return cleanDNI.length >= 6 && cleanDNI.length <= 10;
}

/**
 * Validates Email format.
 * @param {string} email 
 * @returns {boolean}
 */
function validateEmail(email) {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(String(email || '').toLowerCase().trim());
}

/**
 * Normalizes a tracking search key.
 * @param {string} val 
 * @returns {string}
 */
function normalizarClaveConsulta(val) {
  let k = String(val || '').trim().toLowerCase().replace(/\s+/g, '');
  if (/^\d{1,6}$/.test(k)) k = k.padStart(6, '0');
  return k;
}

/**
 * Computes SHA-256 hex string for secure tracking key generation.
 * @param {string} texto 
 * @returns {Promise<string>}
 */
async function sha256Hex(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generates tracking ID for customer verification.
 * @param {string} clave 
 * @param {string} dni 
 * @returns {Promise<string>}
 */
async function idSeguimiento(clave, dni) {
  const k = normalizarClaveConsulta(clave);
  const d = String(dni || '').replace(/\D/g, '');
  return sha256Hex(k + '|' + d);
}

/**
 * Formats a currency value for display in es-AR locale.
 * @param {string|number} val 
 * @returns {string}
 */
function formatearNumero(val) {
  if (!val) return '0';
  const num = parseInt(val.toString().replace(/\D/g, ''), 10);
  return isNaN(num) ? '0' : num.toLocaleString('es-AR');
}

/**
 * Formats input values live to prevent invalid currency entry.
 * @param {HTMLInputElement} input 
 */
function formatearInputMoneda(input) {
  if (!input) return;
  let valor = input.value.replace(/\D/g, '');
  if (valor === '') {
    input.value = '';
    return;
  }
  input.value = parseInt(valor, 10).toLocaleString('es-AR');
}

/**
 * Returns color code corresponding to a repair order status.
 * @param {string} estado 
 * @returns {string}
 */
function colorPorEstado(estado) {
  switch (estado) {
    case 'Pend. Cotización': return '#0284c7';
    case 'Cotización Demorada (>7d)':
    case 'Cotización Demorada': return '#ef4444';
    case 'Pend. Aprobación': return '#ea580c';
    case 'Aprobada': return '#16a34a';
    case 'Reparación en Curso': return '#0284c7';
    case 'Pend. Entrega': return '#16a34a';
    case 'Entregado': return '#334155';
    case 'Rechazada / Sin Reparación': return '#dc2626';
    case 'Ingreso por Garantía': return '#9333ea';
    default: return '#0284c7';
  }
}
