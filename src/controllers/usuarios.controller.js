// Controlador de usuarios (solo admin).
const asyncHandler = require('../utils/asyncHandler');
const usuariosService = require('../services/usuarios.service');
const { leerPaginacion, ponerCabeceras } = require('../middlewares/paginacion');

const listar = asyncHandler(async (req, res) => {
  const paginacion = leerPaginacion(req.query);
  const { usuarios, total } = await usuariosService.listar({
    incluirInactivos: req.query.incluir_inactivos === 'true',
    limite: paginacion.limite,
    desplazamiento: paginacion.desplazamiento,
  });
  ponerCabeceras(res, { total, ...paginacion });
  res.json(usuarios);
});

const crear = asyncHandler(async (req, res) => {
  const { nombre, email, password, rol, sede_id } = req.body;
  res.status(201).json(await usuariosService.crear({ nombre, email, password, rol, sede_id }));
});

const darDeBaja = asyncHandler(async (req, res) => {
  await usuariosService.darDeBaja(Number(req.params.id), req.usuario.id);
  res.status(204).send();
});

module.exports = { listar, crear, darDeBaja };
