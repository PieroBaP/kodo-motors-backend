-- Fase 2 · Clientes y vehículos: borrado lógico y fecha de actualización.
-- En una base nueva, Docker lo ejecuta después de 01, 02 y 03.
-- En una base que ya existe, ejecútalo UNA vez (Workbench o Adminer): ALTER TABLE falla si la columna ya existe.
SET NAMES utf8mb4;
USE kodo_db;

ALTER TABLE contactos
  ADD COLUMN activo     TINYINT(1) NOT NULL DEFAULT 1,
  ADD COLUMN updated_at TIMESTAMP  DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

ALTER TABLE vehiculos
  ADD COLUMN activo     TINYINT(1) NOT NULL DEFAULT 1,
  ADD COLUMN created_at TIMESTAMP  DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN updated_at TIMESTAMP  DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

-- El historial busca por vehiculo_id en reservas y órdenes: esas columnas ya tienen índice
-- porque InnoDB crea uno para cada llave foránea.
