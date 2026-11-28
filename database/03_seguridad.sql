-- Fase 1 · Seguridad: usuarios del sistema y sesiones (tokens de renovación).
-- No se siembra ningún usuario aquí: una contraseña en el repositorio sería pública.
-- El primer admin se crea con `npm run usuarios:crear-admin` (lee los datos del .env).
SET NAMES utf8mb4;
USE kodo_db;

CREATE TABLE IF NOT EXISTS usuarios (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  nombre         VARCHAR(100) NOT NULL,
  email          VARCHAR(120) NOT NULL UNIQUE,
  password_hash  CHAR(60)     NOT NULL,                 -- bcrypt: sal incluida, nunca la contraseña
  rol            ENUM('admin','gerente','asesor','tecnico','almacen') NOT NULL,
  sede_id        INT          NULL,
  activo         TINYINT(1)   NOT NULL DEFAULT 1,
  created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_usuario_sede FOREIGN KEY (sede_id) REFERENCES sedes(id)
);

-- Un token de renovación por fila. Se guarda solo su SHA-256: si la tabla se filtra, los tokens no sirven.
-- "familia" agrupa las rotaciones de un mismo inicio de sesión: si se reusa un token ya rotado,
-- se revoca toda la familia (señal de robo).
CREATE TABLE IF NOT EXISTS sesiones (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id  INT          NOT NULL,
  familia     CHAR(36)     NOT NULL,
  token_hash  CHAR(64)     NOT NULL UNIQUE,
  expira_en   DATETIME     NOT NULL,
  revocada    TINYINT(1)   NOT NULL DEFAULT 0,
  created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sesiones_familia (familia),
  CONSTRAINT fk_sesion_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);
