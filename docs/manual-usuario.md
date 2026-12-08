# Manual de Usuario — LabControl

**LabControl** gestiona el estado de estaciones de trabajo mediante un semáforo automático (Rojo, Amarillo, Azul, Verde), catálogo de equipos con ID/código único (`LAB1-PC01`), préstamos (Check-in / Check-out) y tickets de soporte respaldados en **MySQL** mediante **PHP**.

## Reglas anti-duplicados
- **Usuarios:** Cada usuario tiene su propio `password_hash` (pueden compartir la misma contraseña), pero no se permiten dos registros con el mismo usuario/matrícula (`identificador_login`) ni con el mismo nombre (`nombre`).
- **Equipos (PCs):** Dos PCs pueden tener exactamente el mismo procesador, RAM, almacenamiento o software, pero nunca el mismo ID/código (`codigo_equipo` ni combinación `laboratorio_id` + `numero_equipo`).
