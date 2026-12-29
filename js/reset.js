/**
 * Password Reset Logic - Ezequiel Service
 */

const auth = firebase.auth();

const urlParams = new URLSearchParams(window.location.search);
const mode = urlParams.get('mode');
const actionCode = urlParams.get('oobCode');

const feedback = document.getElementById('feedbackBox');
const form = document.getElementById('resetForm');
const btn = document.getElementById('btnGuardar');

window.addEventListener('DOMContentLoaded', async () => {
  if (mode !== 'resetPassword' || !actionCode) {
    mostrarError("El enlace de restablecimiento es inválido o ya ha expirado.");
    if (form) form.style.display = 'none';
    return;
  }

  try {
    const email = await auth.verifyPasswordResetCode(actionCode);
    const subtitulo = document.getElementById('subtituloCard');
    if (subtitulo) {
      subtitulo.innerText = `Definir clave para: ${email}`;
    }
  } catch (err) {
    mostrarError("Este enlace de seguridad ya fue utilizado o caducó. Solicita uno nuevo desde el panel.");
    if (form) form.style.display = 'none';
  }
});

async function guardarNuevaClave(e) {
  if (e) e.preventDefault();
  const pass1 = document.getElementById('newPassword').value;
  const pass2 = document.getElementById('confirmPassword').value;

  if (pass1 !== pass2) {
    mostrarError("Las contraseñas no coinciden. Verifícalas.");
    return;
  }

  btn.disabled = true;
  btn.innerText = "Guardando...";

  try {
    await auth.confirmPasswordReset(actionCode, pass1);
    feedback.className = 'success-box';
    feedback.style.display = 'block';
    feedback.innerHTML = "✅ ¡Tu contraseña fue actualizada con éxito!";
    if (form) form.style.display = 'none';
    const backBtn = document.getElementById('backToLogin');
    if (backBtn) backBtn.style.display = 'block';
  } catch (err) {
    mostrarError("Error al guardar: " + (err.message || 'Error desconocido'));
    btn.disabled = false;
    btn.innerText = "💾 Actualizar Contraseña";
  }
}

function mostrarError(msg) {
  if (!feedback) return;
  feedback.className = 'error-box';
  feedback.style.display = 'block';
  feedback.innerText = msg;
}
