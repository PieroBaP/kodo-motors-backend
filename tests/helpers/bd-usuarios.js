// Usuarios y sesiones en memoria para las pruebas de autenticación (reemplazan a MySQL).
const bcrypt = require('bcryptjs');

const PASSWORD_DE_PRUEBA = 'ClaveDePrueba2026';
const HASH = bcrypt.hashSync(PASSWORD_DE_PRUEBA, 4);

let usuarios = [];
let sesiones = [];
let siguienteSesion = 1;

function reiniciar() {
  usuarios = [
    { id: 1, nombre: 'Ana Admin', email: 'admin@kodo.pe', password_hash: HASH, rol: 'admin', sede_id: null, activo: true },
    { id: 2, nombre: 'Tomás Técnico', email: 'tecnico@kodo.pe', password_hash: HASH, rol: 'tecnico', sede_id: 1, activo: true },
    { id: 3, nombre: 'Bruno Baja', email: 'baja@kodo.pe', password_hash: HASH, rol: 'asesor', sede_id: 1, activo: false },
  ];
  sesiones = [];
  siguienteSesion = 1;
}
reiniciar();

const sinHash = ({ password_hash: _omitido, ...resto }) => resto;

const usuariosRepo = {
  findByEmail: async (email) => usuarios.find((u) => u.email === email) || null,
  findById: async (id) => {
    const u = usuarios.find((x) => x.id === id);
    return u ? sinHash(u) : null;
  },
  findAll: async ({ incluirInactivos = false, limite = 100, desplazamiento = 0 } = {}) => {
    const lista = usuarios.filter((u) => incluirInactivos || u.activo);
    return lista.slice(desplazamiento, desplazamiento + limite).map((u) => ({ ...sinHash(u), total_filas: lista.length }));
  },
  create: async ({ nombre, email, passwordHash, rol, sede_id }) => {
    const nuevo = { id: usuarios.length + 1, nombre, email, password_hash: passwordHash, rol, sede_id: sede_id ?? null, activo: true };
    usuarios.push(nuevo);
    return sinHash(nuevo);
  },
  desactivar: async (id) => {
    const u = usuarios.find((x) => x.id === id && x.activo);
    if (!u) return false;
    u.activo = false;
    return true;
  },
};

const sesionesRepo = {
  crear: async ({ usuarioId, familia, tokenHash, expiraEn }) => {
    sesiones.push({ id: siguienteSesion++, usuario_id: usuarioId, familia, token_hash: tokenHash, expira_en: expiraEn, revocada: false });
  },
  buscarPorHash: async (hash) => sesiones.find((s) => s.token_hash === hash) || null,
  revocar: async (id) => {
    const s = sesiones.find((x) => x.id === id && !x.revocada);
    if (!s) return false;
    s.revocada = true;
    return true;
  },
  revocarFamilia: async (familia) => sesiones.filter((s) => s.familia === familia).forEach((s) => { s.revocada = true; }),
  revocarDeUsuario: async (id) => sesiones.filter((s) => s.usuario_id === id).forEach((s) => { s.revocada = true; }),
};

module.exports = {
  usuariosRepo,
  sesionesRepo,
  reiniciar,
  PASSWORD_DE_PRUEBA,
  usuarios: () => usuarios,
  sesiones: () => sesiones,
};
