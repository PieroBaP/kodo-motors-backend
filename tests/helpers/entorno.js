// Entorno de pruebas: se carga antes de cada archivo (jest.config.js → setupFiles).
// Valores solo para pruebas; los reales viven en el .env de cada integrante.
process.env.JWT_SECRET = 'secreto-solo-para-pruebas-con-mas-de-32-caracteres';
process.env.CORS_ORIGINS = 'http://localhost:3000';
process.env.BCRYPT_COSTO = '4'; // rápido en pruebas; en la API real es 12
process.env.LIMITE_PETICIONES = '100000';
process.env.LIMITE_LOGIN = process.env.LIMITE_LOGIN || '1000';
process.env.LIMITE_RESERVA_PUBLICA = '100000';
