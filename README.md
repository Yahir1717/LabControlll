# LabControl v4 — versión sin PHP (Node.js + MySQL)

Esta versión reemplaza el backend PHP por una API en **Node.js + Express**. La interfaz HTML/CSS/JavaScript y la base de datos **MySQL** se conservan. No se necesita PHP.

## Importante sobre el hosting

No basta con que un hosting admita HTML y JavaScript. Para conservar MySQL y todas las operaciones seguras, el hosting debe ofrecer:

- Aplicaciones Node.js (Node 18 o superior).
- Base de datos MySQL 8 o compatible.
- Variables de entorno para configurar el servidor.

Un hosting estático que solo sirve HTML/CSS/JavaScript no puede conectarse de forma segura directamente a MySQL. No pongas las credenciales de MySQL dentro de archivos JavaScript del navegador.

## Archivos principales

- `index.html`, `css/`, `js/`: interfaz y lógica del cliente.
- `server.js`: API Node.js que sustituye los endpoints PHP.
- `package.json`: dependencias y comando de arranque.
- `.env.example`: ejemplo de variables de entorno.
- `database/labcontrol.sql` y `labcontrol_db.sql`: scripts SQL originales del proyecto, conservados.
- `docs/manual-usuario.md`: manual de uso.

## Configuración local

1. Instala Node.js 18 o superior.
2. Crea una base MySQL llamada `labcontrol_db` e importa `database/labcontrol.sql` desde phpMyAdmin o tu administrador MySQL. La importación se hace una sola vez y no requiere PHP en el sitio.
3. Copia `.env.example` como `.env`.
4. Completa `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` y `DB_PASSWORD` con los datos reales de MySQL.
5. Cambia `JWT_SECRET` por una clave privada larga y aleatoria.
6. Abre una terminal en la carpeta del proyecto y ejecuta:

   ```bash
   npm install
   npm start
   ```

7. Abre `http://localhost:3000`.

## Configuración en un hosting con Node.js

1. Sube el contenido de esta carpeta al servicio de aplicaciones Node.js del hosting.
2. Configura las variables de entorno del panel del hosting con los mismos valores de `.env.example`. No subas un `.env` con contraseñas a un repositorio público.
3. Configura el comando de inicio como `npm start`.
4. Usa la base MySQL del hosting. Si el servidor MySQL está en otro host, coloca ese host en `DB_HOST`; no asumas que será `localhost`.
5. Importa el SQL original a esa base de datos.
6. Reinicia la aplicación.

## Accesos de demostración del SQL

- Encargado: `admin01`
- Docente: `doc01`
- Alumno: `20241099`

La contraseña de demostración indicada en la versión original es `123456`. Cámbiala antes de usar el sistema con información real.

## Seguridad

- La contraseña se verifica contra el hash guardado en `usuarios.password_hash`. Los hashes bcrypt existentes son compatibles con la verificación del servidor Node.
- La sesión se mantiene mediante una cookie HttpOnly firmada con JWT.
- Las credenciales de MySQL y `JWT_SECRET` solo se configuran en el servidor.
- Usa HTTPS en producción para proteger la sesión.
- No compartas las credenciales de la base de datos ni publiques el archivo `.env`.

## Nota de compatibilidad

Se conservaron los archivos SQL originales, incluyendo tablas, columnas, índices, relaciones y datos de demostración. La aplicación usa la API Node.js en `/api/...`; ya no necesita los archivos `.php`.
