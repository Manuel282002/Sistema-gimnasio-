<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

requireAuth();
$db = getDB();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $state = fetchAllState($db);
    jsonOut(['ok' => true, 'mems' => $state['mems']]);
}

if ($method === 'POST') {
    $b = readJsonBody();
    $soc = (int)($b['soc'] ?? 0);
    $tipo = trim((string)($b['tipo'] ?? 'Mensual'));
    $ini = trim((string)($b['ini'] ?? ''));
    $ven = trim((string)($b['ven'] ?? ''));
    $est = trim((string)($b['est'] ?? 'Activa'));

    $errors = [];
    if ($soc <= 0) {
        $errors['soc'] = 'Selecciona un socio de la lista.';
    } else {
        $chk = $db->prepare('SELECT idSocio FROM Socio WHERE idSocio = ?');
        $chk->execute([$soc]);
        if (!$chk->fetch()) {
            $errors['soc'] = 'El socio no existe.';
        }
    }

    if (!in_array($tipo, TIPOS_MEMBRESIA, true)) {
        $errors['tipo'] = 'Tipo de membresía inválido.';
    }

    if ($err = valDateRange($ini, 'inicio')) {
        $errors['ini'] = $err;
    }

    if ($ven === '') {
        $errors['ven'] = 'La fecha de vencimiento es obligatoria.';
    } else {
        $dtVen = DateTimeImmutable::createFromFormat('Y-m-d', $ven);
        if (!$dtVen || $dtVen->format('Y-m-d') !== $ven) {
            $errors['ven'] = 'La fecha de vencimiento no tiene un formato válido.';
        } elseif ($ini !== '' && $ven <= $ini) {
            $errors['ven'] = 'Fecha de vencimiento inválida: debe ser posterior a la de inicio (RN-05).';
        }
    }

    if (!in_array($est, ESTADOS_MEMBRESIA, true)) {
        $errors['est'] = 'Estado de membresía inválido.';
    } elseif ($est === 'Activa' && $ven !== '' && $ven < date('Y-m-d')) {
        $errors['est'] = 'Una membresía Activa no puede tener fecha de vencimiento pasada.';
    }

    if ($errors !== []) {
        jsonErr('Validación fallida.', 422, $errors);
    }

    $stmt = $db->prepare(
        'INSERT INTO Membresia (tipo, fechaInicio, fechaVencimiento, estado, Socio_idSocio)
         VALUES (?, ?, ?, ?, ?)'
    );
    $stmt->execute([$tipo, $ini, $ven, $est, $soc]);
    $newId = (int)$db->lastInsertId();

    jsonOut([
        'ok' => true,
        'id' => $newId,
        'state' => fetchAllState($db),
    ], 201);
}

jsonErr('Método no permitido.', 405);
