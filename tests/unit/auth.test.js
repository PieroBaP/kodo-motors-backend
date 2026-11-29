// Unitarias de autenticación (401) y autorización (403) con JWT: req falso y next simulado.
const jwt = require('jsonwebtoken');
const { autenticar, autorizar } = require('../../src/middlewares/auth');
const { UnauthorizedError, ForbiddenError } = require('../../src/middlewares/errors/AppError');
const { EMISOR, AUDIENCIA } = require('../../src/services/tokens.service');
const { tokenDe } = require('../helpers/sesion');

// req mínimo: Express busca las cabeceras sin distinguir mayúsculas
const peticion = (cabeceras = {}) => {
  const normalizadas = Object.fromEntries(Object.entries(cabeceras).map(([k, v]) => [k.toLowerCase(), v]));
  return { header: (nombre) => normalizadas[nombre.toLowerCase()] };
};

const firmar = (datos, opciones = {}, secreto = process.env.JWT_SECRET) =>
  jwt.sign(datos, secreto, { subject: '7', issuer: EMISOR, audience: AUDIENCIA, expiresIn: 60, ...opciones });

const errorDe = (req) => {
  const next = jest.fn();
  autenticar(req, {}, next);
  return next.mock.calls[0][0];
};

describe('autenticar · token Bearer', () => {
  test('token válido: continúa y deja el usuario en req.usuario', () => {
    const req = peticion({ Authorization: `Bearer ${tokenDe('asesor')}` });
    const next = jest.fn();

    autenticar(req, {}, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.usuario).toMatchObject({ id: 3, rol: 'asesor', sede_id: 1 });
  });

  test.each([
    ['sin cabecera', {}, 'Falta el token de acceso'],
    ['cabecera vacía', { Authorization: '' }, 'Falta el token de acceso'],
    ['otro esquema (Basic)', { Authorization: 'Basic dXN1YXJpbzpjbGF2ZQ==' }, 'Falta el token de acceso'],
    ['Bearer sin token', { Authorization: 'Bearer' }, 'Falta el token de acceso'],
    ['texto que no es JWT', { Authorization: 'Bearer hola' }, 'Token de acceso inválido'],
  ])('%s → 401', (_caso, cabeceras, mensaje) => {
    const error = errorDe(peticion(cabeceras));

    expect(error).toBeInstanceOf(UnauthorizedError);
    expect(error.message).toBe(mensaje);
  });

  test('token vencido → 401 "venció"', () => {
    const token = firmar({ rol: 'admin' }, { expiresIn: -10 });

    expect(errorDe(peticion({ Authorization: `Bearer ${token}` })).message).toBe('El token de acceso venció');
  });

  test('firmado con otro secreto → 401', () => {
    const token = firmar({ rol: 'admin' }, {}, 'otro-secreto-de-un-atacante-de-32-caracteres!!');

    expect(errorDe(peticion({ Authorization: `Bearer ${token}` }))).toBeInstanceOf(UnauthorizedError);
  });

  test('algoritmo "none" (sin firma) → 401', () => {
    const token = jwt.sign({ rol: 'admin', sub: '7', iss: EMISOR, aud: AUDIENCIA }, null, { algorithm: 'none' });

    expect(errorDe(peticion({ Authorization: `Bearer ${token}` }))).toBeInstanceOf(UnauthorizedError);
  });

  test('de otro emisor → 401', () => {
    const token = firmar({ rol: 'admin' }, { issuer: 'otra-api' });

    expect(errorDe(peticion({ Authorization: `Bearer ${token}` }))).toBeInstanceOf(UnauthorizedError);
  });
});

describe('autorizar · el rol sale del token', () => {
  const conUsuario = (rol, cabeceras = {}) => ({ ...peticion(cabeceras), usuario: { id: 1, rol } });

  test('rol incluido: continúa', () => {
    const next = jest.fn();
    autorizar('admin', 'gerente')(conUsuario('gerente'), {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  test('rol no incluido → 403 con los roles requeridos', () => {
    const next = jest.fn();
    autorizar('admin')(conUsuario('tecnico'), {}, next);
    const error = next.mock.calls[0][0];
    expect(error).toBeInstanceOf(ForbiddenError);
    expect(error.message).toBe('Requiere rol: admin');
  });

  test('la cabecera x-rol se ignora: no sube privilegios', () => {
    const next = jest.fn();
    autorizar('admin')(conUsuario('tecnico', { 'x-rol': 'admin' }), {}, next);
    expect(next.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);
  });

  test('sin autenticar antes → 401', () => {
    const next = jest.fn();
    autorizar('admin')(peticion(), {}, next);
    expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });
});
