/* ═══════════════════════════════════════════════════════════
   PRÁCTICAS PROFESIONALIZANTES — script.js
   Lógica modular en JavaScript vanilla (sin dependencias)
   Autor: generado por Antigravity AI
═══════════════════════════════════════════════════════════ */

'use strict';

/* ═══════════════════════════════════════════════════════════
   CONSTANTES Y ESTADO GLOBAL
═══════════════════════════════════════════════════════════ */
const META_MINUTOS   = 200 * 60;  // 200 horas en minutos
const STORAGE_KEY    = 'practicas_profesionalizantes_v2';

/** Estado de la aplicación */
let state = {
  registros: [],   // Array de objetos { id, fecha, entrada, salida, minutos, notas }
};

/* ═══════════════════════════════════════════════════════════
   REFERENCIAS AL DOM
═══════════════════════════════════════════════════════════ */
const $ = id => document.getElementById(id);

const DOM = {
  form:          $('form-registro'),
  inpFecha:      $('inp-fecha'),
  inpEntrada:    $('inp-entrada'),
  inpSalida:     $('inp-salida'),
  inpNotas:      $('inp-notas'),
  charCount:     $('char-count'),
  formAlert:     $('form-alert'),
  btnRegistrar:  $('btn-registrar'),
  dailyPreview:  $('daily-preview'),
  previewText:   $('preview-text'),

  // Stats
  statTotalHms:  $('stat-total-hms'),
  statTotalDec:  $('stat-total-dec'),
  statRemHms:    $('stat-remaining-hms'),
  statRemDec:    $('stat-remaining-dec'),
  statPct:       $('stat-percent-val'),
  statEntries:   $('stat-entries'),

  // Progress
  progressBar:   $('progress-bar'),
  progressGlow:  $('progress-glow'),
  progLabel:     $('prog-label'),
  progressTrack: document.querySelector('.progress-track'),

  // History
  emptyState:    $('empty-state'),
  tableWrapper:  $('table-wrapper'),
  histTbody:     $('history-tbody'),
  histCount:     $('hist-count'),

  // Theme toggle
  btnTheme:      $('btn-theme'),
  iconMoon:      $('icon-moon'),
  iconSun:       $('icon-sun'),

  // Modal
  modalOverlay:  $('modal-overlay'),
  modalCancel:   $('modal-cancel'),
  modalConfirm:  $('modal-confirm'),
  btnReset:      $('btn-reset'),

  // Exportar / Importar
  btnExport:     $('btn-export'),
  btnImport:     $('btn-import'),
  fileImport:    $('file-import'),

  // Toast
  toast:         $('toast'),

  // Footer year
  footerYear:    $('footer-year'),
};

/* ═══════════════════════════════════════════════════════════
   UTILIDADES DE TIEMPO
═══════════════════════════════════════════════════════════ */

/**
 * Convierte "HH:MM" a minutos totales desde medianoche.
 * @param {string} timeStr - Cadena en formato "HH:MM"
 * @returns {number} Minutos totales
 */
function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Formatea minutos totales como "X hrs Y mins".
 * @param {number} totalMinutos
 * @returns {string}
 */
function formatHrsMinutos(totalMinutos) {
  const h = Math.floor(totalMinutos / 60);
  const m = totalMinutos % 60;
  return `${h} hrs ${m} mins`;
}

/**
 * Convierte minutos totales a horas decimales con 2 decimales.
 * @param {number} totalMinutos
 * @returns {string}
 */
function formatDecimal(totalMinutos) {
  return (totalMinutos / 60).toFixed(2);
}

/**
 * Formatea una cadena de fecha "YYYY-MM-DD" a formato legible "DD/MM/YYYY".
 * @param {string} fechaStr
 * @returns {string}
 */
function formatFecha(fechaStr) {
  const [y, m, d] = fechaStr.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Genera un ID único basado en timestamp + random.
 * @returns {string}
 */
function generarId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/* ═══════════════════════════════════════════════════════════
   PERSISTENCIA — localStorage
═══════════════════════════════════════════════════════════ */

/** Guarda el estado actual en localStorage. */
function guardarEstado() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Error al guardar en localStorage:', e);
    mostrarToast('⚠️ Sin espacio disponible para guardar.', 'error');
  }
}

/** Carga el estado desde localStorage. */
function cargarEstado() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = { registros: Array.isArray(parsed.registros) ? parsed.registros : [] };
    }
  } catch (e) {
    console.error('Error al leer localStorage:', e);
    state = { registros: [] };
  }
}

/* ═══════════════════════════════════════════════════════════
   EXPORTAR / IMPORTAR DATOS
═══════════════════════════════════════════════════════════ */

/**
 * Exporta todos los registros a un archivo .json que se descarga automáticamente.
 * Usaré este archivo para importar en otro dispositivo (ej. el teléfono).
 */
function exportarDatos() {
  if (state.registros.length === 0) {
    mostrarToast('⚠️ No hay datos para exportar. Registra algunas jornadas primero.', 'error');
    return;
  }

  const payload = {
    version:     2,
    exportadoEn: new Date().toISOString(),
    totalRegistros: state.registros.length,
    registros:   state.registros,
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);

  // Crear link de descarga virtual y hacer click automático
  const a       = document.createElement('a');
  a.href        = url;
  const fecha   = new Date().toISOString().split('T')[0];
  a.download    = `practicas-backup-${fecha}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  mostrarToast(`✅ Exportados ${state.registros.length} registros correctamente.`, 'success');
}

/**
 * Importa registros desde un archivo .json previamente exportado.
 * Fusiona los datos nuevos con los existentes (evita duplicados por ID).
 * @param {File} archivo - Objeto File del input type=file
 */
function importarDatos(archivo) {
  if (!archivo) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const datos = JSON.parse(e.target.result);

      // Validar estructura básica del archivo
      if (!datos.registros || !Array.isArray(datos.registros)) {
        throw new Error('Formato inválido: no se encontró la clave "registros".');
      }

      // Registros existentes: guardar IDs en un Set para evitar duplicados
      const idsExistentes = new Set(state.registros.map(r => r.id));
      let importados = 0;
      let duplicados = 0;

      datos.registros.forEach(r => {
        // Validar que el registro tiene los campos mínimos requeridos
        if (!r.id || !r.fecha || !r.entrada || !r.salida || typeof r.minutos !== 'number') {
          return; // Saltar registros mal formados
        }
        if (idsExistentes.has(r.id)) {
          duplicados++;
          return; // Saltar duplicados
        }
        state.registros.push(r);
        idsExistentes.add(r.id);
        importados++;
      });

      guardarEstado();
      renderizarTabla();
      actualizarDashboard();

      let mensaje = `✅ Importación completa: ${importados} registros nuevos agregados.`;
      if (duplicados > 0) mensaje += ` (${duplicados} duplicados omitidos)`;
      mostrarToast(mensaje, 'success', 5000);

    } catch (err) {
      console.error('Error al importar:', err);
      mostrarToast(`❌ Error al leer el archivo: ${err.message}`, 'error', 6000);
    }

    // Resetear el input para permitir importar el mismo archivo de nuevo si es necesario
    DOM.fileImport.value = '';
  };

  reader.onerror = () => {
    mostrarToast('❌ No se pudo leer el archivo. Intenta de nuevo.', 'error');
    DOM.fileImport.value = '';
  };

  reader.readAsText(archivo, 'UTF-8');
}

/* ═══════════════════════════════════════════════════════════
   CÁLCULO ACUMULADO
═══════════════════════════════════════════════════════════ */

/**
 * Calcula el total de minutos acumulados de todos los registros.
 * @returns {number} Total en minutos
 */
function calcularTotalMinutos() {
  return state.registros.reduce((acc, r) => acc + r.minutos, 0);
}

/* ═══════════════════════════════════════════════════════════
   RENDERIZADO — ESTADÍSTICAS Y PROGRESO
═══════════════════════════════════════════════════════════ */

/** Actualiza todos los indicadores del dashboard en tiempo real. */
function actualizarDashboard() {
  const total     = calcularTotalMinutos();
  const restante  = Math.max(META_MINUTOS - total, 0);
  const pct       = Math.min((total / META_MINUTOS) * 100, 100);
  const entries   = state.registros.length;

  // ─ Total acumulado
  DOM.statTotalHms.textContent  = formatHrsMinutos(total);
  DOM.statTotalDec.textContent  = `${formatDecimal(total)} hrs en decimal`;

  // ─ Horas restantes
  DOM.statRemHms.textContent    = formatHrsMinutos(restante);
  DOM.statRemDec.textContent    = `${formatDecimal(restante)} hrs en decimal`;

  // ─ Porcentaje
  DOM.statPct.textContent       = `${pct.toFixed(2)}%`;
  DOM.statEntries.textContent   = `${entries} jornada${entries !== 1 ? 's' : ''} registrada${entries !== 1 ? 's' : ''}`;

  // ─ Barra de progreso
  const pctStr = `${pct.toFixed(2)}%`;
  DOM.progressBar.style.width  = pctStr;
  DOM.progressGlow.style.width = pctStr;
  DOM.progLabel.textContent    = pctStr;
  DOM.progressTrack.setAttribute('aria-valuenow', pct.toFixed(2));

  // ─ Historial conteo
  DOM.histCount.textContent = `${entries} registro${entries !== 1 ? 's' : ''}`;

  // ─ Cambiar color de progreso al completar
  if (pct >= 100) {
    DOM.progressBar.style.background  = 'linear-gradient(90deg, #10b981 0%, #34d399 100%)';
    DOM.progressGlow.style.background = 'linear-gradient(90deg, #10b981 0%, #34d399 100%)';
  } else {
    DOM.progressBar.style.background  = '';
    DOM.progressGlow.style.background = '';
  }
}

/* ═══════════════════════════════════════════════════════════
   RENDERIZADO — HISTORIAL (TABLA)
═══════════════════════════════════════════════════════════ */

/**
 * Renderiza una fila de la tabla para un registro.
 * @param {object} registro
 * @param {boolean} isNew - Si es true, añade clase de animación
 * @returns {HTMLTableRowElement}
 */
function crearFila(registro, isNew = false) {
  const tr = document.createElement('tr');
  if (isNew) tr.classList.add('row-new');

  const notasTexto = registro.notas
    ? escapeHtml(registro.notas)
    : '<span style="color:var(--text-muted);">—</span>';

  tr.innerHTML = `
    <td><strong>${formatFecha(registro.fecha)}</strong></td>
    <td>${registro.entrada}</td>
    <td>${registro.salida}</td>
    <td><span class="badge-hours">${formatHrsMinutos(registro.minutos)}</span></td>
    <td class="notes-cell" title="${escapeHtml(registro.notas || '')}">${notasTexto}</td>
    <td class="td-action">
      <button class="btn-delete" data-id="${registro.id}" aria-label="Eliminar registro del ${formatFecha(registro.fecha)}">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
          <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
        </svg>
        Borrar
      </button>
    </td>
  `;
  return tr;
}

/**
 * Escapa caracteres HTML para prevenir XSS.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

/** Re-renderiza la tabla completa desde el estado. */
function renderizarTabla() {
  DOM.histTbody.innerHTML = '';

  // Ordenar cronológicamente por fecha, luego por hora de entrada
  const ordenados = [...state.registros].sort((a, b) => {
    if (a.fecha !== b.fecha) return a.fecha.localeCompare(b.fecha);
    return a.entrada.localeCompare(b.entrada);
  });

  if (ordenados.length === 0) {
    DOM.emptyState.classList.remove('hidden');
    DOM.tableWrapper.classList.add('hidden');
    return;
  }

  DOM.emptyState.classList.add('hidden');
  DOM.tableWrapper.classList.remove('hidden');

  ordenados.forEach(r => {
    DOM.histTbody.appendChild(crearFila(r, false));
  });
}

/* ═══════════════════════════════════════════════════════════
   VALIDACIÓN DEL FORMULARIO
═══════════════════════════════════════════════════════════ */

/**
 * Valida los campos del formulario.
 * @returns {{ valid: boolean, message?: string, minutosJornada?: number }}
 */
function validarFormulario() {
  const fecha   = DOM.inpFecha.value.trim();
  const entrada = DOM.inpEntrada.value.trim();
  const salida  = DOM.inpSalida.value.trim();

  if (!fecha)   return { valid: false, message: '📅 Por favor, selecciona una fecha para esta jornada.' };
  if (!entrada) return { valid: false, message: '⏰ La hora de entrada es obligatoria.' };
  if (!salida)  return { valid: false, message: '⏰ La hora de salida es obligatoria.' };

  const minEntrada = timeToMinutes(entrada);
  const minSalida  = timeToMinutes(salida);

  if (minSalida <= minEntrada) {
    return { valid: false, message: '⚠️ La hora de salida debe ser posterior a la hora de entrada.' };
  }

  const minutosJornada = minSalida - minEntrada;

  if (minutosJornada > 16 * 60) {
    return { valid: false, message: '⚠️ La jornada supera las 16 horas. Verifica los horarios ingresados.' };
  }

  return { valid: true, minutosJornada, fecha, entrada, salida };
}

/* ═══════════════════════════════════════════════════════════
   ALERTAS Y NOTIFICACIONES
═══════════════════════════════════════════════════════════ */

/**
 * Muestra un mensaje de alerta dentro del formulario.
 * @param {string} message
 * @param {'error'|'success'} type
 */
function mostrarAlertaForm(message, type = 'error') {
  DOM.formAlert.textContent = message;
  DOM.formAlert.className   = `form-alert${type === 'success' ? ' success' : ''}`;
  DOM.formAlert.hidden      = false;
  // Ocultar después de 5 segundos si es error
  if (type === 'error') {
    clearTimeout(DOM.formAlert._timer);
    DOM.formAlert._timer = setTimeout(ocultarAlertaForm, 5000);
  }
}

/** Oculta la alerta del formulario. */
function ocultarAlertaForm() {
  DOM.formAlert.hidden = true;
  DOM.formAlert.textContent = '';
}

/** Toast global en la esquina inferior derecha.
 * @param {string} message
 * @param {'success'|'error'|''} type
 * @param {number} duracion - milisegundos
 */
let _toastTimer = null;
function mostrarToast(message, type = '', duracion = 3000) {
  DOM.toast.textContent  = message;
  DOM.toast.className    = `toast show${type ? ' ' + type : ''}`;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => {
    DOM.toast.classList.remove('show');
  }, duracion);
}

/* ═══════════════════════════════════════════════════════════
   MANEJADORES DE EVENTOS
═══════════════════════════════════════════════════════════ */

/** Maneja el envío del formulario para registrar una nueva jornada. */
function manejarRegistro(e) {
  e.preventDefault();
  ocultarAlertaForm();

  const resultado = validarFormulario();

  if (!resultado.valid) {
    mostrarAlertaForm(resultado.message);
    return;
  }

  const { minutosJornada, fecha, entrada, salida } = resultado;
  const notas = DOM.inpNotas.value.trim();

  // Crear nuevo registro
  const nuevoRegistro = {
    id:      generarId(),
    fecha,
    entrada,
    salida,
    minutos: minutosJornada,
    notas,
  };

  // Añadir al estado
  state.registros.push(nuevoRegistro);
  guardarEstado();

  // Actualizar UI
  renderizarTabla();
  actualizarDashboard();

  // Preview de la jornada registrada
  DOM.previewText.textContent = `${formatFecha(fecha)}  ·  ${formatHrsMinutos(minutosJornada)}`;
  DOM.dailyPreview.classList.remove('hidden');

  // Toast de confirmación
  mostrarToast(`✅ Jornada registrada: ${formatHrsMinutos(minutosJornada)}`, 'success');

  // Animación del botón
  DOM.btnRegistrar.textContent = '¡Guardado!';
  setTimeout(() => {
    DOM.btnRegistrar.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
      Registrar Día
    `;
  }, 1500);

  // Scroll a la tabla en móvil
  if (window.innerWidth <= 1024) {
    setTimeout(() => {
      document.querySelector('.card-history')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 200);
  }

  // Limpiar formulario (excepto la fecha)
  DOM.inpEntrada.value = '';
  DOM.inpSalida.value  = '';
  DOM.inpNotas.value   = '';
  DOM.charCount.textContent = '0 / 200';
}

/**
 * Maneja la eliminación de un registro individual.
 * @param {string} id - ID del registro a eliminar
 */
function eliminarRegistro(id) {
  const index = state.registros.findIndex(r => r.id === id);
  if (index === -1) return;

  state.registros.splice(index, 1);
  guardarEstado();
  renderizarTabla();
  actualizarDashboard();
  mostrarToast('🗑️ Registro eliminado correctamente.', '');
}

/** Maneja clics en la tabla para delegación de eventos. */
function manejarClickTabla(e) {
  const btnDelete = e.target.closest('.btn-delete');
  if (!btnDelete) return;

  const id = btnDelete.dataset.id;
  if (id) eliminarRegistro(id);
}

/** Abre el modal de confirmación para reiniciar. */
function abrirModalReset() {
  DOM.modalOverlay.classList.remove('hidden');
  DOM.modalCancel.focus();
}

/** Cierra el modal de confirmación. */
function cerrarModalReset() {
  DOM.modalOverlay.classList.add('hidden');
}

/** Ejecuta el reinicio completo del historial. */
function ejecutarReset() {
  state.registros = [];
  guardarEstado();
  renderizarTabla();
  actualizarDashboard();
  DOM.dailyPreview.classList.add('hidden');
  cerrarModalReset();
  mostrarToast('🔄 Historial reiniciado correctamente.', '');
}

/** Alterna entre tema claro y oscuro. */
function alternarTema() {
  const esDark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (esDark) {
    document.documentElement.removeAttribute('data-theme');
    DOM.iconMoon.style.display = '';
    DOM.iconSun.style.display  = 'none';
    localStorage.setItem('tema', 'light');
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
    DOM.iconMoon.style.display = 'none';
    DOM.iconSun.style.display  = '';
    localStorage.setItem('tema', 'dark');
  }
}

/** Aplica el tema guardado al cargar. */
function aplicarTemaGuardado() {
  const tema = localStorage.getItem('tema');
  if (tema === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    DOM.iconMoon.style.display = 'none';
    DOM.iconSun.style.display  = '';
  }
}

/* ═══════════════════════════════════════════════════════════
   INICIALIZACIÓN
═══════════════════════════════════════════════════════════ */

/** Establece la fecha de hoy en el campo de fecha por defecto. */
function setFechaHoy() {
  const hoy = new Date();
  // Compensar zona horaria local
  const offset = hoy.getTimezoneOffset() * 60000;
  const local  = new Date(hoy.getTime() - offset);
  DOM.inpFecha.value = local.toISOString().split('T')[0];
}

/** Registra todos los event listeners de la aplicación. */
function registrarEventos() {
  // Formulario
  DOM.form.addEventListener('submit', manejarRegistro);

  // Contador de caracteres en notas
  DOM.inpNotas.addEventListener('input', () => {
    const len = DOM.inpNotas.value.length;
    DOM.charCount.textContent = `${len} / 200`;
  });

  // Tabla (delegación de eventos)
  DOM.histTbody.addEventListener('click', manejarClickTabla);

  // Modal de reset
  DOM.btnReset.addEventListener('click', abrirModalReset);
  DOM.modalCancel.addEventListener('click', cerrarModalReset);
  DOM.modalConfirm.addEventListener('click', ejecutarReset);
  DOM.modalOverlay.addEventListener('click', e => {
    if (e.target === DOM.modalOverlay) cerrarModalReset();
  });

  // Cerrar modal con Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !DOM.modalOverlay.classList.contains('hidden')) {
      cerrarModalReset();
    }
  });

  // Toggle de tema
  DOM.btnTheme.addEventListener('click', alternarTema);

  // Exportar datos
  DOM.btnExport.addEventListener('click', exportarDatos);

  // Importar datos: click en botón abre el selector de archivos
  DOM.btnImport.addEventListener('click', () => DOM.fileImport.click());
  DOM.fileImport.addEventListener('change', e => {
    const archivo = e.target.files[0];
    if (archivo) importarDatos(archivo);
  });

  // Ocultar alerta al interactuar con inputs
  [DOM.inpFecha, DOM.inpEntrada, DOM.inpSalida].forEach(inp => {
    inp.addEventListener('change', ocultarAlertaForm);
  });
}

/** Punto de entrada principal de la aplicación. */
function inicializar() {
  // Tema
  aplicarTemaGuardado();

  // Año en el footer
  DOM.footerYear.textContent = new Date().getFullYear();

  // Fecha predeterminada
  setFechaHoy();

  // Cargar datos persistidos
  cargarEstado();

  // Renderizar UI inicial
  renderizarTabla();
  actualizarDashboard();

  // Registrar eventos
  registrarEventos();

  console.info('✅ Control de Prácticas Profesionalizantes iniciado correctamente.');
}

/* ─── Arrancar la app cuando el DOM esté listo ─── */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', inicializar);
} else {
  inicializar();
}
