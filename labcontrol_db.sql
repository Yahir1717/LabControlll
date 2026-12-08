-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Servidor: localhost
-- Tiempo de generación: 08-12-2026 a las 01:33:29
-- Versión del servidor: 8.0.46
-- Versión de PHP: 8.2.35

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `labcontrol_db`
CREATE DATABASE IF NOT EXISTS `labcontrol_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `labcontrol_db`;
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `equipos`
--

CREATE TABLE `equipos` (
  `id_registro` int NOT NULL,
  `codigo_equipo` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `laboratorio_id` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `numero_equipo` int NOT NULL,
  `numero_serie` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `procesador` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ram_gb` int NOT NULL,
  `almacenamiento` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `perifericos_json` json DEFAULT NULL,
  `software_json` json DEFAULT NULL,
  `fuera_servicio_manual` tinyint(1) NOT NULL DEFAULT '0',
  `actualizado_en` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `equipos`
--

INSERT INTO `equipos` (`id_registro`, `codigo_equipo`, `laboratorio_id`, `numero_equipo`, `numero_serie`, `procesador`, `ram_gb`, `almacenamiento`, `perifericos_json`, `software_json`, `fuera_servicio_manual`, `actualizado_en`) VALUES
(1, 'LAB1-PC01', 'LAB1', 1, 'SN-9948210', 'Intel Core i5-12400', 16, '512 GB NVMe SSD', '{\"red\": \"OK\", \"mouse\": \"OK\", \"monitor\": \"OK\", \"teclado\": \"OK\"}', '[\"python 3.12\", \"vs code\"]', 0, '2026-12-08 01:08:58'),
(2, 'LAB1-PC02', 'LAB1', 2, 'SN-9948211', 'Intel Core i5-12400', 16, '512 GB NVMe SSD', '{\"red\": \"OK\", \"mouse\": \"OK\", \"monitor\": \"OK\", \"teclado\": \"OK\"}', '[\"python 3.12\", \"docker\", \"vs code\"]', 0, '2026-12-08 01:08:58'),
(3, 'LAB2-PC01', 'LAB2', 1, 'SN-8821001', 'AMD Ryzen 5 5600G', 16, '512 GB SSD', '{\"red\": \"OK\", \"mouse\": \"OK\", \"monitor\": \"OK\", \"teclado\": \"OK\"}', '[\"python 3.12\", \"netbeans\"]', 0, '2026-12-08 01:08:58');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `laboratorios`
--

CREATE TABLE `laboratorios` (
  `id` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `laboratorios`
--

INSERT INTO `laboratorios` (`id`, `nombre`) VALUES
('LAB1', 'Lab 1 (Sistemas)'),
('LAB2', 'Lab 2 (Redes)');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `prestamos`
--

CREATE TABLE `prestamos` (
  `id` int NOT NULL,
  `folio` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `equipo_id_registro` int NOT NULL,
  `codigo_equipo` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `usuario_id` int DEFAULT NULL,
  `matricula` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre_alumno` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `grupo` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `docente` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `asignatura` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `hora_entrada` datetime NOT NULL,
  `hora_salida` datetime DEFAULT NULL,
  `estado_sesion` enum('activo','finalizado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'activo'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tickets`
--

CREATE TABLE `tickets` (
  `id` int NOT NULL,
  `codigo_ticket` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `equipo_id_registro` int NOT NULL,
  `codigo_equipo` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `usuario_id` int DEFAULT NULL,
  `categoria` enum('Falla de hardware','Sin conexión a red','Software faltante','Periférico dañado') COLLATE utf8mb4_unicode_ci NOT NULL,
  `prioridad` enum('Baja','Media','Alta') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Media',
  `estatus` enum('Abierto','En revisión','Resuelto') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Abierto',
  `reportado_por` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `creado_en` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `ticket_historial`
--

CREATE TABLE `ticket_historial` (
  `id` int NOT NULL,
  `ticket_id` int NOT NULL,
  `autor` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `estatus` enum('Abierto','En revisión','Resuelto') COLLATE utf8mb4_unicode_ci NOT NULL,
  `nota` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `registrado_en` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `usuarios`
--

CREATE TABLE `usuarios` (
  `id` int NOT NULL,
  `nombre` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `identificador_login` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `rol` enum('alumno','docente','encargado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'alumno',
  `grupo` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `creado_en` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `usuarios`
--

INSERT INTO `usuarios` (`id`, `nombre`, `identificador_login`, `password_hash`, `rol`, `grupo`, `creado_en`) VALUES
(1, 'Encargado Principal', 'admin01', '$2y$12$kDYPdiyYd4zA3K6RU.duru48tMMiQ2k1q43S4mp3ztIhF7asA62te', 'encargado', NULL, '2026-12-08 01:13:10'),
(2, 'Ing. Laura Morales', 'doc01', '$2y$12$kDYPdiyYd4zA3K6RU.duru48tMMiQ2k1q43S4mp3ztIhF7asA62te', 'docente', NULL, '2026-12-08 01:13:10'),
(3, 'Ana Sofía López Díaz', '20241099', '$2y$12$kDYPdiyYd4zA3K6RU.duru48tMMiQ2k1q43S4mp3ztIhF7asA62te', 'alumno', '5A', '2026-12-08 01:13:10');

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `equipos`
--
ALTER TABLE `equipos`
  ADD PRIMARY KEY (`id_registro`),
  ADD UNIQUE KEY `codigo_equipo` (`codigo_equipo`),
  ADD UNIQUE KEY `uq_lab_num` (`laboratorio_id`,`numero_equipo`);

--
-- Indices de la tabla `laboratorios`
--
ALTER TABLE `laboratorios`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `prestamos`
--
ALTER TABLE `prestamos`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `folio` (`folio`),
  ADD KEY `fk_prestamos_eq` (`equipo_id_registro`),
  ADD KEY `fk_prestamos_usr` (`usuario_id`);

--
-- Indices de la tabla `tickets`
--
ALTER TABLE `tickets`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `codigo_ticket` (`codigo_ticket`),
  ADD KEY `fk_tickets_eq` (`equipo_id_registro`),
  ADD KEY `fk_tickets_usr` (`usuario_id`);

--
-- Indices de la tabla `ticket_historial`
--
ALTER TABLE `ticket_historial`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_historial_ticket` (`ticket_id`);

--
-- Indices de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `identificador_login` (`identificador_login`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `equipos`
--
ALTER TABLE `equipos`
  MODIFY `id_registro` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `prestamos`
--
ALTER TABLE `prestamos`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `tickets`
--
ALTER TABLE `tickets`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `ticket_historial`
--
ALTER TABLE `ticket_historial`
  MODIFY `id` int NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `equipos`
--
ALTER TABLE `equipos`
  ADD CONSTRAINT `fk_equipos_lab` FOREIGN KEY (`laboratorio_id`) REFERENCES `laboratorios` (`id`);

--
-- Filtros para la tabla `prestamos`
--
ALTER TABLE `prestamos`
  ADD CONSTRAINT `fk_prestamos_eq` FOREIGN KEY (`equipo_id_registro`) REFERENCES `equipos` (`id_registro`),
  ADD CONSTRAINT `fk_prestamos_usr` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`);

--
-- Filtros para la tabla `tickets`
--
ALTER TABLE `tickets`
  ADD CONSTRAINT `fk_tickets_eq` FOREIGN KEY (`equipo_id_registro`) REFERENCES `equipos` (`id_registro`),
  ADD CONSTRAINT `fk_tickets_usr` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`);

--
-- Filtros para la tabla `ticket_historial`
--
ALTER TABLE `ticket_historial`
  ADD CONSTRAINT `fk_historial_ticket` FOREIGN KEY (`ticket_id`) REFERENCES `tickets` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
