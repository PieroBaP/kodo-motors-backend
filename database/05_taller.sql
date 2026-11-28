-- =====================================================================
-- Fase 3 · Taller: órdenes, repuestos usados y pagos
-- Base nueva: Docker lo ejecuta solo (orden alfabético). Base existente: ejecútalo UNA vez.
-- =====================================================================
SET NAMES utf8mb4;
USE kodo_db;

-- 1. Cinco etapas, las mismas del tablero Kanban del backoffice:
--    recibido → diagnostico → en_proceso → listo → entregado
ALTER TABLE ordenes_servicio
  MODIFY estado ENUM('recibido','diagnostico','en_proceso','listo','entregado') NOT NULL DEFAULT 'recibido';

-- 2. De dónde sale el costo (se congela al abrir la orden) y de qué reserva nace
ALTER TABLE ordenes_servicio
  ADD COLUMN reserva_id      INT          NULL UNIQUE AFTER servicio_id,
  ADD COLUMN promocion_id    INT          NULL AFTER reserva_id,
  ADD COLUMN precio_servicio DECIMAL(8,2) NOT NULL DEFAULT 0 AFTER diagnostico,
  ADD COLUMN descuento       DECIMAL(8,2) NOT NULL DEFAULT 0 AFTER precio_servicio,
  ADD COLUMN fecha_entrega   DATETIME     NULL AFTER fecha_ingreso,
  ADD COLUMN updated_at      TIMESTAMP    NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  ADD CONSTRAINT fk_orden_reserva   FOREIGN KEY (reserva_id)   REFERENCES reservas(id),
  ADD CONSTRAINT fk_orden_promocion FOREIGN KEY (promocion_id) REFERENCES promociones(id);

-- Las órdenes de antes no tenían desglose: su costo completo se toma como precio del servicio
UPDATE ordenes_servicio SET precio_servicio = costo WHERE precio_servicio = 0;

-- 3. Repuestos usados en cada orden. El precio se congela: si mañana sube, la orden no cambia
CREATE TABLE IF NOT EXISTS orden_repuestos (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  orden_id         INT          NOT NULL,
  repuesto_id      INT          NOT NULL,
  cantidad         INT          NOT NULL,
  precio_unitario  DECIMAL(8,2) NOT NULL,
  created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_orden_repuesto (orden_id, repuesto_id),
  CONSTRAINT fk_ordrep_orden    FOREIGN KEY (orden_id)    REFERENCES ordenes_servicio(id),
  CONSTRAINT fk_ordrep_repuesto FOREIGN KEY (repuesto_id) REFERENCES repuestos(id),
  CONSTRAINT chk_ordrep_cantidad CHECK (cantidad > 0)
);

-- 4. Defensa en la base: aunque la API fallara, el stock nunca queda negativo
ALTER TABLE repuestos ADD CONSTRAINT chk_repuestos_stock CHECK (stock >= 0);
