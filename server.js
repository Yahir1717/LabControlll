require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const path = require('path');

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('Falta JWT_SECRET en las variables de entorno.');
  process.exit(1);
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'labcontrol_db',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  timezone: 'Z'
});

const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const safeUser = u => ({
  id: Number(u.id), nombre: u.nombre,
  identificador_login: u.identificador_login, rol: u.rol, grupo: u.grupo
});
function tokenFor(user) {
  return jwt.sign(safeUser(user), JWT_SECRET, { expiresIn: '12h' });
}
function setAuthCookie(res, token) {
  res.cookie('labcontrol_token', token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    maxAge: 12 * 60 * 60 * 1000, path: '/'
  });
}
function auth(req, res, next) {
  try {
    const token = req.cookies.labcontrol_token;
    if (!token) return res.status(401).json({ ok: false, error: 'Debes iniciar sesión para continuar.' });
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ ok: false, error: 'Tu sesión expiró. Inicia sesión nuevamente.' });
  }
}
function roles(...allowed) {
  return (req, res, next) => {
    if (!allowed.includes(req.user.rol)) return res.status(403).json({ ok: false, error: 'No tienes permisos para realizar esta acción.' });
    next();
  };
}
const body = req => req.body || {};

app.get('/api/auth/me', (req, res) => {
  try {
    const token = req.cookies.labcontrol_token;
    if (!token) return res.json({ ok: true, authenticated: false, usuario: null });
    const user = jwt.verify(token, JWT_SECRET);
    return res.json({ ok: true, authenticated: true, usuario: safeUser(user) });
  } catch {
    return res.json({ ok: true, authenticated: false, usuario: null });
  }
});
app.post('/api/auth', asyncRoute(async (req, res) => {
  const b = body(req);
  if (b.action === 'logout') {
    res.clearCookie('labcontrol_token', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' });
    return res.json({ ok: true, message: 'Sesión cerrada' });
  }
  const identificador = String(b.identificador || '').trim();
  const password = String(b.password || '');
  if (!identificador || !password) return res.status(400).json({ ok: false, error: 'Ingresa tu matrícula/usuario y contraseña.' });
  const [rows] = await pool.execute(
    'SELECT id,nombre,identificador_login,password_hash,rol,grupo FROM usuarios WHERE LOWER(identificador_login)=LOWER(?) LIMIT 1',
    [identificador]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, String(user.password_hash).replace(/^\$2y\$/, '$2b$')))) {
    return res.status(401).json({ ok: false, error: 'Credenciales incorrectas.' });
  }
  setAuthCookie(res, tokenFor(user));
  return res.json({ ok: true, authenticated: true, usuario: safeUser(user) });
}));

app.get('/api/equipos', auth, asyncRoute(async (req, res) => {
  const [labs] = await pool.query('SELECT id,nombre FROM laboratorios ORDER BY id ASC');
  const [rows] = await pool.query(`SELECT id_registro,codigo_equipo,laboratorio_id,numero_equipo,numero_serie,
    procesador,ram_gb,almacenamiento,perifericos_json,software_json,fuera_servicio_manual,actualizado_en
    FROM equipos ORDER BY codigo_equipo ASC`);
  const equipos = rows.map(r => ({
    ...r, ram_gb: Number(r.ram_gb), numero_equipo: Number(r.numero_equipo),
    fuera_servicio_manual: Boolean(r.fuera_servicio_manual),
    perifericos: r.perifericos_json ? (typeof r.perifericos_json === 'string' ? JSON.parse(r.perifericos_json) : r.perifericos_json) : { monitor:'OK', teclado:'OK', mouse:'OK', red:'OK' },
    software: r.software_json ? (typeof r.software_json === 'string' ? JSON.parse(r.software_json) : r.software_json) : []
  })).map(({ perifericos_json, software_json, ...r }) => r);
  res.json({ ok: true, laboratorios: labs, equipos });
}));
app.post('/api/equipos', auth, roles('encargado'), asyncRoute(async (req, res) => {
  const b = body(req);
  const laboratorioId = String(b.laboratorio_id || '').trim().toUpperCase();
  const numeroEquipo = Number.parseInt(b.numero_equipo, 10);
  const ramGb = Number.parseInt(b.ram_gb, 10);
  const numeroSerie = String(b.numero_serie || '').trim();
  const procesador = String(b.procesador || '').trim();
  const almacenamiento = String(b.almacenamiento || '').trim();
  if (!laboratorioId || !Number.isInteger(numeroEquipo) || numeroEquipo < 1 || !numeroSerie || !procesador || !Number.isInteger(ramGb) || ramGb < 1 || !almacenamiento)
    return res.status(400).json({ ok:false, error:'Completa laboratorio, número de equipo, serie, procesador, RAM (> 0) y almacenamiento.' });
  const [lab] = await pool.execute('SELECT id FROM laboratorios WHERE id=? LIMIT 1', [laboratorioId]);
  if (!lab.length) return res.status(400).json({ ok:false, error:'El laboratorio seleccionado no existe.' });
  const codigo = `${laboratorioId}-PC${String(numeroEquipo).padStart(2,'0')}`;
  const [dup] = await pool.execute('SELECT id_registro FROM equipos WHERE LOWER(codigo_equipo)=LOWER(?) OR (laboratorio_id=? AND numero_equipo=?) LIMIT 1', [codigo,laboratorioId,numeroEquipo]);
  if (dup.length) return res.status(409).json({ ok:false, error:`El ID/código ${codigo} ya existe en ${laboratorioId}. Usa otro número de equipo.` });
  let software = b.software || [];
  if (!Array.isArray(software)) software = String(software).split(',');
  software = [...new Set(software.map(x => String(x).trim().toLowerCase()).filter(Boolean))];
  const perifericos = b.perifericos && typeof b.perifericos === 'object' ? b.perifericos : { monitor:'OK', teclado:'OK', mouse:'OK', red:'OK' };
  const [result] = await pool.execute(`INSERT INTO equipos
    (codigo_equipo,laboratorio_id,numero_equipo,numero_serie,procesador,ram_gb,almacenamiento,perifericos_json,software_json,fuera_servicio_manual)
    VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [codigo,laboratorioId,numeroEquipo,numeroSerie,procesador,ramGb,almacenamiento,JSON.stringify(perifericos),JSON.stringify(software),b.fuera_servicio_manual ? 1 : 0]);
  res.status(201).json({ ok:true, id_registro:result.insertId, codigo_equipo:codigo, message:`Equipo ${codigo} guardado con ID de registro #${result.insertId}.` });
}));

app.get('/api/prestamos', auth, asyncRoute(async (req,res) => {
  let rows;
  if (req.user.rol === 'alumno') {
    [rows] = await pool.execute(`SELECT id,folio,equipo_id_registro,codigo_equipo,usuario_id,matricula,nombre_alumno,grupo,docente,asignatura,hora_entrada,hora_salida,estado_sesion FROM prestamos WHERE usuario_id=? ORDER BY id DESC`, [req.user.id]);
  } else {
    [rows] = await pool.query(`SELECT id,folio,equipo_id_registro,codigo_equipo,usuario_id,matricula,nombre_alumno,grupo,docente,asignatura,hora_entrada,hora_salida,estado_sesion FROM prestamos ORDER BY id DESC`);
  }
  res.json({ ok:true, prestamos:rows });
}));
app.post('/api/prestamos', auth, asyncRoute(async (req,res) => {
  const b=body(req);
  if (b.action === 'checkout') {
    const folio=String(b.folio||'').trim(), id=Number(b.id);
    if (!folio && !Number.isInteger(id)) return res.status(400).json({ok:false,error:'Indica el folio o ID del préstamo a cerrar.'});
    const [rows] = folio ? await pool.execute('SELECT * FROM prestamos WHERE folio=? LIMIT 1',[folio]) : await pool.execute('SELECT * FROM prestamos WHERE id=? LIMIT 1',[id]);
    const loan=rows[0];
    if (!loan) return res.status(404).json({ok:false,error:'Préstamo no encontrado.'});
    if (loan.estado_sesion !== 'activo') return res.status(409).json({ok:false,error:'Este préstamo ya fue finalizado.'});
    if (Number(loan.usuario_id)!==Number(req.user.id) && !['docente','encargado'].includes(req.user.rol))
      return res.status(403).json({ok:false,error:'Solo puedes cerrar tus propias sesiones activas.'});
    await pool.execute("UPDATE prestamos SET hora_salida=NOW(),estado_sesion='finalizado' WHERE id=?",[loan.id]);
    return res.json({ok:true,folio:loan.folio,codigo_equipo:loan.codigo_equipo,message:`Check-out registrado para ${loan.codigo_equipo}.`});
  }
  const codigo=String(b.codigo_equipo||'').trim().toUpperCase();
  const matricula=String(b.matricula||'').trim(), nombre=String(b.nombre_alumno||'').trim(), grupo=String(b.grupo||'').trim(), docente=String(b.docente||'').trim(), asignatura=String(b.asignatura||'').trim();
  if (![codigo,matricula,nombre,grupo,docente,asignatura].every(Boolean)) return res.status(400).json({ok:false,error:'Todos los campos del Check-in son obligatorios.'});
  const [eqs]=await pool.execute('SELECT id_registro,codigo_equipo,fuera_servicio_manual FROM equipos WHERE codigo_equipo=? LIMIT 1',[codigo]);
  const eq=eqs[0];
  if (!eq) return res.status(404).json({ok:false,error:`El equipo ${codigo} no existe.`});
  if (eq.fuera_servicio_manual) return res.status(409).json({ok:false,error:`El equipo ${codigo} no está disponible para préstamo.`});
  const [[activeLoan]] = await pool.execute("SELECT id FROM prestamos WHERE equipo_id_registro=? AND estado_sesion='activo' LIMIT 1",[eq.id_registro]);
  const [[openTicket]] = await pool.execute("SELECT id FROM tickets WHERE equipo_id_registro=? AND estatus!='Resuelto' LIMIT 1",[eq.id_registro]);
  if (activeLoan || openTicket) return res.status(409).json({ok:false,error:`El equipo ${codigo} no está disponible para préstamo.`});
  const [[dupStudent]] = await pool.execute("SELECT id FROM prestamos WHERE matricula=? AND estado_sesion='activo' LIMIT 1",[matricula]);
  if (dupStudent) return res.status(409).json({ok:false,error:`La matrícula ${matricula} ya tiene un préstamo activo.`});
  const folio = `PREST-${Date.now().toString().slice(-6)}${Math.floor(Math.random()*90+10)}`;
  await pool.execute(`INSERT INTO prestamos (folio,equipo_id_registro,codigo_equipo,usuario_id,matricula,nombre_alumno,grupo,docente,asignatura,hora_entrada,hora_salida,estado_sesion)
    VALUES (?,?,?,?,?,?,?,?,?,NOW(),NULL,'activo')`,[folio,eq.id_registro,eq.codigo_equipo,req.user.id,matricula,nombre,grupo,docente,asignatura]);
  res.status(201).json({ok:true,folio,codigo_equipo:eq.codigo_equipo,message:`Préstamo ${folio} iniciado en ${eq.codigo_equipo}.`});
}));

app.get('/api/tickets', auth, asyncRoute(async (req,res) => {
  let rows;
  if(req.user.rol==='alumno') [rows]=await pool.execute('SELECT id,codigo_ticket,equipo_id_registro,codigo_equipo,usuario_id,categoria,prioridad,estatus,reportado_por,descripcion,creado_en FROM tickets WHERE usuario_id=? ORDER BY id DESC',[req.user.id]);
  else [rows]=await pool.query('SELECT id,codigo_ticket,equipo_id_registro,codigo_equipo,usuario_id,categoria,prioridad,estatus,reportado_por,descripcion,creado_en FROM tickets ORDER BY id DESC');
  if(rows.length){
    const ids=rows.map(t=>t.id);
    const placeholders=ids.map(()=>'?').join(',');
    const [hist]=await pool.execute(`SELECT id,ticket_id,autor,estatus,nota,registrado_en FROM ticket_historial WHERE ticket_id IN (${placeholders}) ORDER BY id ASC`,ids);
    const map={}; hist.forEach(h=>(map[h.ticket_id] ||= []).push(h));
    rows.forEach(t=>t.historial=map[t.id]||[]);
  }
  res.json({ok:true,tickets:rows});
}));
app.post('/api/tickets', auth, asyncRoute(async (req,res) => {
  const b=body(req), cats=['Falla de hardware','Sin conexión a red','Software faltante','Periférico dañado'], priorities=['Baja','Media','Alta'], statuses=['Abierto','En revisión','Resuelto'];
  if(b.action==='update'){
    if(req.user.rol!=='encargado') return res.status(403).json({ok:false,error:'No tienes permisos para realizar esta acción.'});
    const id=Number(b.ticket_id), status=String(b.estatus||''), note=String(b.nota||'').trim();
    if(!Number.isInteger(id)||!statuses.includes(status)||!note) return res.status(400).json({ok:false,error:'Indica ticket_id, estatus válido y observación técnica.'});
    const conn=await pool.getConnection();
    try{
      await conn.beginTransaction();
      const [found]=await conn.execute('SELECT id,codigo_ticket,codigo_equipo FROM tickets WHERE id=? LIMIT 1',[id]);
      if(!found.length){await conn.rollback();return res.status(404).json({ok:false,error:'Ticket no encontrado.'});}
      await conn.execute('UPDATE tickets SET estatus=? WHERE id=?',[status,id]);
      await conn.execute('INSERT INTO ticket_historial (ticket_id,autor,estatus,nota) VALUES (?,?,?,?)',[id,req.user.nombre,status,note]);
      await conn.commit();
      return res.json({ok:true,codigo_ticket:found[0].codigo_ticket,estatus:status,message:`Ticket ${found[0].codigo_ticket} actualizado a '${status}'.`});
    }catch(e){await conn.rollback();throw e;}finally{conn.release();}
  }
  const code=String(b.codigo_equipo||'').trim().toUpperCase(), category=String(b.categoria||''), priority=String(b.prioridad||'Media'), reporter=String(b.reportado_por||req.user.nombre).trim(), description=String(b.descripcion||'').trim();
  if(!code||!cats.includes(category)||!priorities.includes(priority)) return res.status(400).json({ok:false,error:'Verifica el equipo, categoría y prioridad del reporte.'});
  if([...description].length<10) return res.status(400).json({ok:false,error:'La descripción debe tener al menos 10 caracteres.'});
  const [eqs]=await pool.execute('SELECT id_registro,codigo_equipo FROM equipos WHERE codigo_equipo=? LIMIT 1',[code]);
  if(!eqs.length) return res.status(404).json({ok:false,error:`El equipo ${code} no existe.`});
  const codeTicket=`TCK-${Date.now().toString().slice(-6)}${Math.floor(Math.random()*90+10)}`;
  const conn=await pool.getConnection();
  try{
    await conn.beginTransaction();
    const [result]=await conn.execute("INSERT INTO tickets (codigo_ticket,equipo_id_registro,codigo_equipo,usuario_id,categoria,prioridad,estatus,reportado_por,descripcion) VALUES (?,?,?,?,?,?,'Abierto',?,?)",[codeTicket,eqs[0].id_registro,eqs[0].codigo_equipo,req.user.id,category,priority,reporter,description]);
    await conn.execute("INSERT INTO ticket_historial (ticket_id,autor,estatus,nota) VALUES (?,?,'Abierto',?)",[result.insertId,reporter,description]);
    await conn.commit();
    res.status(201).json({ok:true,id:result.insertId,codigo_ticket:codeTicket,codigo_equipo:eqs[0].codigo_equipo,message:`Ticket ${codeTicket} creado para ${eqs[0].codigo_equipo}.`});
  }catch(e){await conn.rollback();throw e;}finally{conn.release();}
}));

app.get('/api/usuarios', auth, roles('encargado'), asyncRoute(async(req,res)=>{
  const [usuarios]=await pool.query('SELECT id,nombre,identificador_login,rol,grupo,creado_en FROM usuarios ORDER BY id ASC');
  res.json({ok:true,usuarios});
}));
app.post('/api/usuarios', auth, roles('encargado'), asyncRoute(async(req,res)=>{
  const b=body(req), nombre=String(b.nombre||'').trim(), ident=String(b.identificador_login||'').trim(), password=String(b.password||''), rol=String(b.rol||'alumno'), grupo=String(b.grupo||'').trim()||null;
  if(!nombre||!ident||!password||!['alumno','docente','encargado'].includes(rol)) return res.status(400).json({ok:false,error:'Completa nombre, usuario/matrícula, contraseña y rol válido.'});
  const [[dupId]]=await pool.execute('SELECT id FROM usuarios WHERE LOWER(identificador_login)=LOWER(?) LIMIT 1',[ident]);
  if(dupId) return res.status(409).json({ok:false,error:`El usuario o matrícula '${ident}' ya está registrado.`});
  const [[dupName]]=await pool.execute('SELECT id FROM usuarios WHERE LOWER(TRIM(nombre))=LOWER(TRIM(?)) LIMIT 1',[nombre]);
  if(dupName) return res.status(409).json({ok:false,error:`Ya existe un usuario registrado con el nombre '${nombre}'.`});
  const hash=await bcrypt.hash(password,12);
  const [r]=await pool.execute('INSERT INTO usuarios (nombre,identificador_login,password_hash,rol,grupo) VALUES (?,?,?,?,?)',[nombre,ident,hash,rol,grupo]);
  res.status(201).json({ok:true,id:r.insertId,message:`Usuario '${ident}' (${nombre}) creado correctamente.`});
}));

app.post('/api/reporte', asyncRoute(async(req,res)=>{
  const b=body(req), code=String(b.codigo_equipo||'').trim().toUpperCase();
  if(!code) return res.status(400).json({ok:false,error:'Indica codigo_equipo (ej. LAB1-PC01).'});
  const [rows]=await pool.execute('SELECT id_registro,procesador,ram_gb,almacenamiento,perifericos_json,software_json,fuera_servicio_manual FROM equipos WHERE codigo_equipo=? LIMIT 1',[code]);
  const eq=rows[0];
  if(!eq) return res.status(404).json({ok:false,error:`Equipo ${code} no encontrado en MySQL.`});
  const peripherals=Array.isArray(b.perifericos)?b.perifericos:(eq.perifericos_json||{});
  const software=Array.isArray(b.software)?b.software:(eq.software_json||[]);
  await pool.execute('UPDATE equipos SET procesador=?,ram_gb=?,almacenamiento=?,perifericos_json=?,software_json=?,fuera_servicio_manual=? WHERE id_registro=?',[
    String(b.procesador||eq.procesador),Number(b.ram_gb)||Number(eq.ram_gb),String(b.almacenamiento||eq.almacenamiento),
    JSON.stringify(peripherals),JSON.stringify(software),Object.prototype.hasOwnProperty.call(b,'fuera_servicio_manual')?(b.fuera_servicio_manual?1:0):Number(eq.fuera_servicio_manual),eq.id_registro
  ]);
  res.json({ok:true,codigo_equipo:code,message:`Reporte de ${code} guardado en MySQL.`});
}));

// Evita publicar archivos internos del backend y dependencias.
app.use((req, res, next) => {
  if (/^\/(?:node_modules|database|docs)(?:\/|$)/i.test(req.path) ||
      /^\/(?:server\.js|package(?:-lock)?\.json|labcontrol_db\.sql)$/i.test(req.path)) {
    return res.sendStatus(404);
  }
  next();
});
app.use('/api', (req, res, next) => {
  if (!res.headersSent) return res.status(404).json({ ok: false, error: 'Ruta API no encontrada.' });
  next();
});
app.use(express.static(path.join(__dirname)));
app.get('*', (req,res)=>res.sendFile(path.join(__dirname,'index.html')));
app.use((err,req,res,next)=>{
  console.error(err);
  if(res.headersSent) return next(err);
  res.status(500).json({ok:false,error:'Error interno del servidor. Revisa la configuración de la base de datos.'});
});

app.listen(PORT,()=>console.log(`LabControl activo en puerto ${PORT}`));
