<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

set_exception_handler(static function (Throwable $e): void {
    $status = 500;
    $msg = 'Error interno del servidor.';
    if ($e instanceof PDOException) {
        $msg = 'Error de base de datos MySQL: ' . $e->getMessage();
    }
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode(['ok' => false, 'error' => $msg], JSON_UNESCAPED_UNICODE);
    exit;
});

const ESPECIALIDADES = [
    'Musculación',
    'Crossfit',
    'Funcional y cardio',
    'Yoga y pilates',
    'Spinning',
    'Rehabilitación',
    'Boxeo',
];

const MEDIOS_PAGO = [
    'Efectivo',
    'Transferencia',
    'Tarjeta débito',
    'Tarjeta crédito',
    'Nequi',
    'PSE',
];

const NIVELES_RUTINA = ['Básico', 'Intermedio', 'Avanzado'];
const TIPOS_MEMBRESIA = ['Mensual', 'Trimestral', 'Semestral', 'Anual'];
const ESTADOS_MEMBRESIA = ['Activa', 'Vencida', 'Cancelada'];
const ESTADOS_PAGO = ['Pagado', 'Pendiente'];

function jsonOut(array $data, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function jsonErr(string $message, int $status = 400, array $errors = []): never
{
    $payload = ['ok' => false, 'error' => $message];
    if ($errors !== []) {
        $payload['errors'] = $errors;
    }
    jsonOut($payload, $status);
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        jsonErr('Cuerpo JSON inválido.', 400);
    }
    return $decoded;
}

function requireAuth(): array
{
    if (empty($_SESSION['user']) || !is_array($_SESSION['user'])) {
        jsonErr('Sesión no iniciada o expirada.', 401);
    }
    return $_SESSION['user'];
}

function strLenUtf8(string $value): int
{
    return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
}

function valNombre(string $v): ?string
{
    if ($v === '') {
        return 'El nombre es obligatorio.';
    }
    $len = strLenUtf8($v);
    if ($len < 3) {
        return 'El nombre debe tener al menos 3 caracteres.';
    }
    if ($len > 60) {
        return 'El nombre no puede superar 60 caracteres.';
    }
    $letters = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
    if (!preg_match("/^[{$letters}]+(?:[ '\\-][{$letters}]+)*$/u", $v)) {
        return 'El nombre solo admite letras y espacios (sin números ni símbolos).';
    }
    return null;
}

function valTel(string $v): ?string
{
    if ($v === '') {
        return 'El teléfono es obligatorio.';
    }
    if (!ctype_digit($v)) {
        return 'El teléfono solo admite números.';
    }
    if (strlen($v) !== 10) {
        return 'El teléfono debe tener exactamente 10 dígitos numéricos (RN-03).';
    }
    return null;
}

function valDateRange(string $v, string $label): ?string
{
    if ($v === '') {
        return "La fecha de {$label} es obligatoria.";
    }
    $dt = DateTimeImmutable::createFromFormat('Y-m-d', $v);
    if (!$dt || $dt->format('Y-m-d') !== $v) {
        return "La fecha de {$label} no tiene un formato válido.";
    }
    $min = (new DateTimeImmutable('today'))->modify('-365 days')->format('Y-m-d');
    $max = (new DateTimeImmutable('today'))->modify('+365 days')->format('Y-m-d');
    if ($v < $min || $v > $max) {
        return "La fecha de {$label} debe estar dentro del año anterior o siguiente a hoy.";
    }
    return null;
}

/**
 * Recalcula Socio.estado segun los pagos asociados en BD.
 */
function syncSocioEstado(PDO $db, int $socioId): void
{
    $stmt = $db->prepare('SELECT COUNT(*) FROM Pago WHERE Socio_idSocio = ?');
    $stmt->execute([$socioId]);
    $total = (int)$stmt->fetchColumn();
    if ($total === 0) {
        return;
    }

    $stmtPend = $db->prepare("SELECT COUNT(*) FROM Pago WHERE Socio_idSocio = ? AND estado = 'Pendiente'");
    $stmtPend->execute([$socioId]);
    $estado = ((int)$stmtPend->fetchColumn() > 0) ? 'Pendiente' : 'Pagado';

    $upd = $db->prepare('UPDATE Socio SET estado = ? WHERE idSocio = ?');
    $upd->execute([$estado, $socioId]);
}

/**
 * Obtiene el estado completo del sistema desde MySQL para hidratar el frontend.
 */
function fetchAllState(PDO $db): array
{
    $socios = $db->query(
        'SELECT idSocio AS id, nombre, documento AS doc, telefono AS tel, edad,
                Entrenador_idEntrenador AS ent, Rutina_idRutina AS rut, estado
         FROM Socio
         ORDER BY idSocio ASC'
    )->fetchAll();

    foreach ($socios as &$s) {
        $s['id'] = (int)$s['id'];
        $s['edad'] = (int)$s['edad'];
        $s['ent'] = $s['ent'] !== null ? (int)$s['ent'] : null;
        $s['rut'] = $s['rut'] !== null ? (int)$s['rut'] : null;
    }
    unset($s);

    $ents = $db->query(
        'SELECT idEntrenador AS id, nombre, especialidad AS esp, telefono AS tel
         FROM Entrenador
         ORDER BY idEntrenador ASC'
    )->fetchAll();
    foreach ($ents as &$e) {
        $e['id'] = (int)$e['id'];
    }
    unset($e);

    $ruts = $db->query(
        'SELECT idRutina AS id, nombre, descripcion AS `desc`, duracion AS dur, nivel AS niv
         FROM Rutina
         ORDER BY idRutina ASC'
    )->fetchAll();
    foreach ($ruts as &$r) {
        $r['id'] = (int)$r['id'];
        $r['dur'] = (int)$r['dur'];
    }
    unset($r);

    $pagos = $db->query(
        'SELECT idPago AS id, Socio_idSocio AS soc, valor AS val, fecha AS fec,
                estado AS est, medio AS med
         FROM Pago
         ORDER BY idPago ASC'
    )->fetchAll();
    foreach ($pagos as &$p) {
        $p['id'] = (int)$p['id'];
        $p['soc'] = (int)$p['soc'];
        $p['val'] = (float)$p['val'];
    }
    unset($p);

    $mems = $db->query(
        'SELECT idMembresia AS id, Socio_idSocio AS soc, tipo,
                fechaInicio AS ini, fechaVencimiento AS ven, estado AS est
         FROM Membresia
         ORDER BY idMembresia ASC'
    )->fetchAll();
    foreach ($mems as &$m) {
        $m['id'] = (int)$m['id'];
        $m['soc'] = (int)$m['soc'];
    }
    unset($m);

    return [
        'today' => date('Y-m-d'),
        'socios' => $socios,
        'ents' => $ents,
        'ruts' => $ruts,
        'pagos' => $pagos,
        'mems' => $mems,
    ];
}
