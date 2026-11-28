// Crea el primer usuario admin con ADMIN_NOMBRE, ADMIN_EMAIL y ADMIN_PASSWORD del .env.
// Uso: npm run usuarios:crear-admin
// La contraseña nunca se imprime ni se guarda en el repositorio: solo su hash bcrypt en la base.
require('dotenv').config({ quiet: true });
const usuariosService = require('../src/services/usuarios.service');
const { pool } = require('../src/config/db');
const { LARGO_MINIMO_PASSWORD } = require('../src/validators/auth.validators');

async function crearAdmin() {
  const { ADMIN_NOMBRE: nombre, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  if (!nombre || !email || !password) {
    throw new Error('Faltan ADMIN_NOMBRE, ADMIN_EMAIL o ADMIN_PASSWORD en el .env');
  }
  if (password.length < LARGO_MINIMO_PASSWORD || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error(`ADMIN_PASSWORD debe tener al menos ${LARGO_MINIMO_PASSWORD} caracteres, con letras y números`);
  }
  const admin = await usuariosService.crear({ nombre, email: email.trim().toLowerCase(), password, rol: 'admin' });
  console.log(`✔ Admin creado (id ${admin.id}). Borra ADMIN_PASSWORD del .env.`);
}

crearAdmin()
  .catch((error) => {
    console.error('✘', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
