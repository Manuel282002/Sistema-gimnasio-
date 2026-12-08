SET NAMES utf8mb4;

-- GymSoft - Base de datos MySQL
-- Basada en el modelo gym.mwb y adaptada para cubrir todos los RF/RN del sistema GymSoft.
-- Puedes abrir y ejecutar este script directamente en MySQL Workbench o phpMyAdmin.

CREATE DATABASE IF NOT EXISTS `gymsoft`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `gymsoft`;

-- -----------------------------------------------------
-- Tabla: Usuario (Autenticacion Administrador RF-00)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `Usuario` (
  `idUsuario` INT NOT NULL AUTO_INCREMENT,
  `usuario` VARCHAR(50) NOT NULL,
  `passwordHash` VARCHAR(255) NOT NULL,
  `nombre` VARCHAR(80) NOT NULL,
  `creadoEn` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`idUsuario`),
  UNIQUE KEY `uk_Usuario_usuario` (`usuario`)
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Tabla: Entrenador (RF-05, RF-06)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `Entrenador` (
  `idEntrenador` INT NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(60) NOT NULL,
  `especialidad` VARCHAR(45) NOT NULL,
  `telefono` VARCHAR(15) NOT NULL,
  PRIMARY KEY (`idEntrenador`)
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Tabla: Rutina (RF-08, RF-09, RF-11)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `Rutina` (
  `idRutina` INT NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(50) NOT NULL,
  `descripcion` VARCHAR(255) NOT NULL,
  `duracion` INT NOT NULL,
  `nivel` ENUM('Básico', 'Intermedio', 'Avanzado') NOT NULL DEFAULT 'Básico',
  PRIMARY KEY (`idRutina`)
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Tabla: Socio (RF-01, RF-02, RF-03, RF-04, RF-07, RF-10)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `Socio` (
  `idSocio` INT NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(60) NOT NULL,
  `documento` VARCHAR(20) NOT NULL,
  `telefono` VARCHAR(15) NOT NULL,
  `edad` TINYINT UNSIGNED NOT NULL,
  `estado` ENUM('Pagado', 'Pendiente') NOT NULL DEFAULT 'Pendiente',
  `Entrenador_idEntrenador` INT NULL DEFAULT NULL,
  `Rutina_idRutina` INT NULL DEFAULT NULL,
  PRIMARY KEY (`idSocio`),
  UNIQUE KEY `uk_Socio_documento` (`documento`),
  KEY `fk_Socio_Entrenador_idx` (`Entrenador_idEntrenador`),
  KEY `fk_Socio_Rutina1_idx` (`Rutina_idRutina`),
  CONSTRAINT `fk_Socio_Entrenador`
    FOREIGN KEY (`Entrenador_idEntrenador`)
    REFERENCES `Entrenador` (`idEntrenador`)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT `fk_Socio_Rutina1`
    FOREIGN KEY (`Rutina_idRutina`)
    REFERENCES `Rutina` (`idRutina`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Tabla: Pago (RF-12, RF-13, RF-16)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `Pago` (
  `idPago` INT NOT NULL AUTO_INCREMENT,
  `valor` DECIMAL(10,2) NOT NULL,
  `fecha` DATE NOT NULL,
  `estado` ENUM('Pagado', 'Pendiente') NOT NULL DEFAULT 'Pendiente',
  `medio` VARCHAR(45) NOT NULL DEFAULT '',
  `Socio_idSocio` INT NOT NULL,
  PRIMARY KEY (`idPago`),
  KEY `fk_Pago_Socio1_idx` (`Socio_idSocio`),
  CONSTRAINT `fk_Pago_Socio1`
    FOREIGN KEY (`Socio_idSocio`)
    REFERENCES `Socio` (`idSocio`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=101;

-- -----------------------------------------------------
-- Tabla: Membresia (RF-14, RF-15)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `Membresia` (
  `idMembresia` INT NOT NULL AUTO_INCREMENT,
  `tipo` VARCHAR(45) NOT NULL,
  `fechaInicio` DATE NOT NULL,
  `fechaVencimiento` DATE NOT NULL,
  `estado` ENUM('Activa', 'Vencida', 'Cancelada') NOT NULL DEFAULT 'Activa',
  `Socio_idSocio` INT NOT NULL,
  PRIMARY KEY (`idMembresia`),
  KEY `fk_Membresia_Socio1_idx` (`Socio_idSocio`),
  CONSTRAINT `fk_Membresia_Socio1`
    FOREIGN KEY (`Socio_idSocio`)
    REFERENCES `Socio` (`idSocio`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=201;

-- -----------------------------------------------------
-- Datos iniciales de demostracion
-- -----------------------------------------------------
-- Usuario administrador por defecto: admin / admin123
INSERT IGNORE INTO `Usuario` (`idUsuario`, `usuario`, `passwordHash`, `nombre`) VALUES
  (1, 'admin', '$2y$10$FICF.RCsdOTNxACUymOaZelJNKo5MQ.uUMHaoCHera35SwhxEyfLW', 'Administrador');

INSERT IGNORE INTO `Entrenador` (`idEntrenador`, `nombre`, `especialidad`, `telefono`) VALUES
  (1, 'Julián Torres', 'Musculación', '3151112233'),
  (2, 'Diana Soto', 'Funcional y cardio', '3162223344'),
  (3, 'Mauricio Díaz', 'Rehabilitación', '3173334455');

INSERT IGNORE INTO `Rutina` (`idRutina`, `nombre`, `descripcion`, `duracion`, `nivel`) VALUES
  (1, 'Full body inicial', 'Circuito de cuerpo completo, 3 días por semana.', 8, 'Básico'),
  (2, 'Cardio y resistencia', 'Intervalos y trabajo aeróbico.', 12, 'Intermedio'),
  (3, 'Hipertrofia split', 'División por grupos musculares, 5 días.', 16, 'Avanzado');

INSERT IGNORE INTO `Socio` (`idSocio`, `nombre`, `documento`, `telefono`, `edad`, `estado`, `Entrenador_idEntrenador`, `Rutina_idRutina`) VALUES
  (1, 'Laura Gómez', '1075321456', '3105558821', 28, 'Pagado', 1, 1),
  (2, 'Carlos Ruiz', '1075998877', '3123334455', 45, 'Pendiente', 2, 2),
  (3, 'Marta Pérez', '36501234', '3009871122', 63, 'Pendiente', NULL, NULL),
  (4, 'Andrés Vela', '1004556677', '3187776655', 17, 'Pagado', 1, 3);

INSERT IGNORE INTO `Pago` (`idPago`, `valor`, `fecha`, `estado`, `medio`, `Socio_idSocio`) VALUES
  (101, 90000.00, DATE_SUB(CURDATE(), INTERVAL 20 DAY), 'Pagado', 'Transferencia', 1),
  (102, 90000.00, DATE_SUB(CURDATE(), INTERVAL 12 DAY), 'Pendiente', '', 2),
  (103, 90000.00, DATE_SUB(CURDATE(), INTERVAL 3 DAY), 'Pendiente', '', 2),
  (104, 60000.00, DATE_ADD(CURDATE(), INTERVAL 5 DAY), 'Pendiente', '', 3),
  (105, 90000.00, DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'Pagado', 'Efectivo', 4);

INSERT IGNORE INTO `Membresia` (`idMembresia`, `tipo`, `fechaInicio`, `fechaVencimiento`, `estado`, `Socio_idSocio`) VALUES
  (201, 'Mensual', DATE_SUB(CURDATE(), INTERVAL 20 DAY), DATE_ADD(CURDATE(), INTERVAL 10 DAY), 'Activa', 1),
  (202, 'Trimestral', DATE_SUB(CURDATE(), INTERVAL 120 DAY), DATE_SUB(CURDATE(), INTERVAL 30 DAY), 'Vencida', 2),
  (203, 'Mensual', DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 25 DAY), 'Activa', 3),
  (204, 'Anual', DATE_SUB(CURDATE(), INTERVAL 1 DAY), DATE_ADD(CURDATE(), INTERVAL 364 DAY), 'Activa', 4);
