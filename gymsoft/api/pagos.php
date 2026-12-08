<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

requireAuth();
$db = getDB();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $state = fetchAllState($db);
    jsonOut(['ok' => true, 'pagos' => $state['pagos']]);
}

if ($method === 'POST' || $method === 'PUT') {
    $b = readJsonBody();
    $isEdit = $method === 'PUT';
    $id = $isEdit ? (int)($b['id'] ?? 0) : 0;
    $soc = (int)($b['soc'] ?? 0);

    if ($isEdit) {
        if ($id <= 0) {
            jsonErr('ID de pago inválido.', 400);
        }
        $chkP = $db->prepare('SELECT Socio_idSocio FROM Pago WHERE idPago = ? LIMIT 1');
        $chkP->execute([$id]);
        $rowP = $chkP->fetch();
        if (!$rowP) {
            jsonErr('El pago no existe.', 404);
        }
        $soc = (int)$rowP['Socio_idSocio'];
    }

    $valStr = trim((string)($b['val'] ?? ''));
    $fec = trim((string)($b['fec'] ?? ''));
    $est = trim((string)($b['est'] ?? 'Pagado'));
    $med = trim((string)($b['med'] ?? ''));

    $errors = [];
    if (!$isEdit) {
        if ($soc <= 0) {
            $errors['soc'] = 'Selecciona un socio de la lista.';
        } else {
            $chkS = $db->prepare('SELECT idSocio FROM Socio WHERE idSocio = ?');
            $chkS->execute([$soc]);
            if (!$chkS->fetch()) {
                $errors['soc'] = 'El socio no existe.';
            }
        }
    }

    if ($valStr === '') {
        $errors['val'] = 'El valor es obligatorio.';
    } elseif (!ctype_digit($valStr)) {
        $errors['val'] = 'Ingresa solo números, sin puntos ni símbolos.';
    } else {
        $val = (int)$valStr;
        if ($val < 10000 || $val > 1000000) {
            $errors['val'] = 'El valor debe estar entre $10.000 y $1.000.000 COP.';
        }
    }

    if ($err = valDateRange($fec, 'vencimiento')) {
        $errors['fec'] = $err;
    }

    if (!in_array($est, ESTADOS_PAGO, true)) {
        $errors['est'] = 'Estado de pago inválido.';
    }

    if ($est === 'Pagado' && $med === '') {
        $errors['med'] = 'Selecciona el medio de pago (obligatorio si el estado es Pagado).';
    } elseif ($med !== '' && !in_array($med, MEDIOS_PAGO, true)) {
        $errors['med'] = 'Medio de pago inválido.';
    }

    if ($errors !== []) {
        jsonErr('Validación fallida.', 422, $errors);
    }

    $db->beginTransaction();
    try {
        if ($isEdit) {
            $upd = $db->prepare('UPDATE Pago SET valor = ?, fecha = ?, estado = ?, medio = ? WHERE idPago = ?');
            $upd->execute([(int)$valStr, $fec, $est, $med, $id]);
            $newId = $id;
        } else {
            $ins = $db->prepare('INSERT INTO Pago (valor, fecha, estado, medio, Socio_idSocio) VALUES (?, ?, ?, ?, ?)');
            $ins->execute([(int)$valStr, $fec, $est, $med, $soc]);
            $newId = (int)$db->lastInsertId();
        }

        syncSocioEstado($db, $soc);
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }

    jsonOut([
        'ok' => true,
        'id' => $newId,
        'state' => fetchAllState($db),
    ], $isEdit ? 200 : 201);
}

jsonErr('Método no permitido.', 405);
