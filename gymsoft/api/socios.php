<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

requireAuth();
$db = getDB();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $state = fetchAllState($db);
    jsonOut(['ok' => true, 'socios' => $state['socios']]);
}

if ($method === 'POST') {
    $b = readJsonBody();
    $nombre = trim((string)($b['nombre'] ?? ''));
    $doc = trim((string)($b['doc'] ?? ''));
    $tel = trim((string)($b['tel'] ?? ''));
    $edadStr = trim((string)($b['edad'] ?? ''));
    $estado = trim((string)($b['estado'] ?? 'Pendiente'));

    $errors = [];
    if ($err = valNombre($nombre)) {
        $errors['nombre'] = $err;
    }
    if ($doc === '') {
        $errors['doc'] = 'El documento es obligatorio.';
    } elseif (!ctype_digit($doc)) {
        $errors['doc'] = 'El documento solo admite números, sin puntos ni espacios.';
    } elseif (strlen($doc) < 6 || strlen($doc) > 10) {
        $errors['doc'] = 'El documento debe tener entre 6 y 10 dígitos.';
    } else {
        $chk = $db->prepare('SELECT idSocio FROM Socio WHERE documento = ? LIMIT 1');
        $chk->execute([$doc]);
        if ($chk->fetch()) {
            $errors['doc'] = 'El documento ya está registrado (RN-02).';
        }
    }
    if ($err = valTel($tel)) {
        $errors['tel'] = $err;
    }
    if ($edadStr === '') {
        $errors['edad'] = 'La edad es obligatoria.';
    } elseif (!ctype_digit($edadStr)) {
        $errors['edad'] = 'La edad debe ser un número entero.';
    } else {
        $edad = (int)$edadStr;
        if ($edad < 14 || $edad > 80) {
            $errors['edad'] = 'La edad debe estar entre 14 y 80 años (RN-01).';
        }
    }
    if (!in_array($estado, ESTADOS_PAGO, true)) {
        $errors['estado'] = 'Estado inválido.';
    }

    if ($errors !== []) {
        jsonErr('Validación fallida.', 422, $errors);
    }

    $stmt = $db->prepare(
        'INSERT INTO Socio (nombre, documento, telefono, edad, estado, Entrenador_idEntrenador, Rutina_idRutina)
         VALUES (?, ?, ?, ?, ?, NULL, NULL)'
    );
    $stmt->execute([$nombre, $doc, $tel, (int)$edadStr, $estado]);
    $newId = (int)$db->lastInsertId();

    jsonOut([
        'ok' => true,
        'id' => $newId,
        'state' => fetchAllState($db),
    ], 201);
}

if ($method === 'PUT') {
    $b = readJsonBody();
    $id = (int)($b['id'] ?? 0);
    if ($id <= 0) {
        jsonErr('ID de socio inválido.', 400);
    }

    $stmtCur = $db->prepare('SELECT * FROM Socio WHERE idSocio = ? LIMIT 1');
    $stmtCur->execute([$id]);
    $cur = $stmtCur->fetch();
    if (!$cur) {
        jsonErr('El socio ya no existe.', 404);
    }

    if (($b['action'] ?? '') === 'asignar') {
        $tipo = (string)($b['tipo'] ?? '');
        $target = $b['targetId'] ?? null;
        $targetId = ($target === null || $target === '') ? null : (int)$target;

        if ($tipo === 'ent') {
            if ($targetId !== null) {
                $chk = $db->prepare('SELECT idEntrenador FROM Entrenador WHERE idEntrenador = ?');
                $chk->execute([$targetId]);
                if (!$chk->fetch()) {
                    jsonErr('El entrenador seleccionado no existe.', 404);
                }
            }
            $upd = $db->prepare('UPDATE Socio SET Entrenador_idEntrenador = ? WHERE idSocio = ?');
            $upd->execute([$targetId, $id]);
        } elseif ($tipo === 'rut') {
            if ($targetId !== null) {
                $chk = $db->prepare('SELECT idRutina FROM Rutina WHERE idRutina = ?');
                $chk->execute([$targetId]);
                if (!$chk->fetch()) {
                    jsonErr('La rutina seleccionada no existe.', 404);
                }
            }
            $upd = $db->prepare('UPDATE Socio SET Rutina_idRutina = ? WHERE idSocio = ?');
            $upd->execute([$targetId, $id]);
        } else {
            jsonErr('Tipo de asignación inválido.', 400);
        }

        jsonOut(['ok' => true, 'state' => fetchAllState($db)]);
    }

    $nombre = trim((string)($b['nombre'] ?? ''));
    $tel = trim((string)($b['tel'] ?? ''));
    $edadStr = trim((string)($b['edad'] ?? ''));
    $estado = trim((string)($b['estado'] ?? $cur['estado']));

    $errors = [];
    if ($err = valNombre($nombre)) {
        $errors['nombre'] = $err;
    }
    if ($err = valTel($tel)) {
        $errors['tel'] = $err;
    }
    if ($edadStr === '') {
        $errors['edad'] = 'La edad es obligatoria.';
    } elseif (!ctype_digit($edadStr)) {
        $errors['edad'] = 'La edad debe ser un número entero.';
    } else {
        $edad = (int)$edadStr;
        if ($edad < 14 || $edad > 80) {
            $errors['edad'] = 'La edad debe estar entre 14 y 80 años (RN-01).';
        }
    }
    if (!in_array($estado, ESTADOS_PAGO, true)) {
        $errors['estado'] = 'Estado inválido.';
    }

    if ($errors !== []) {
        jsonErr('Validación fallida.', 422, $errors);
    }

    $db->beginTransaction();
    try {
        $upd = $db->prepare('UPDATE Socio SET nombre = ?, telefono = ?, edad = ?, estado = ? WHERE idSocio = ?');
        $upd->execute([$nombre, $tel, (int)$edadStr, $estado, $id]);

        if ($cur['estado'] !== $estado) {
            if ($estado === 'Pagado') {
                $pUpd = $db->prepare("UPDATE Pago SET estado = 'Pagado' WHERE Socio_idSocio = ?");
                $pUpd->execute([$id]);
            } else {
                $pUpd = $db->prepare(
                    "UPDATE Pago SET estado = 'Pendiente'
                     WHERE idPago = (
                       SELECT idPago FROM (
                         SELECT idPago FROM Pago WHERE Socio_idSocio = ? ORDER BY fecha DESC, idPago DESC LIMIT 1
                       ) AS latest
                     )"
                );
                $pUpd->execute([$id]);
            }
        }
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }

    jsonOut(['ok' => true, 'state' => fetchAllState($db)]);
}

if ($method === 'DELETE') {
    $b = readJsonBody();
    $id = (int)($_GET['id'] ?? ($b['id'] ?? 0));
    if ($id <= 0) {
        jsonErr('ID de socio inválido.', 400);
    }

    $stmt = $db->prepare('DELETE FROM Socio WHERE idSocio = ?');
    $stmt->execute([$id]);
    if ($stmt->rowCount() === 0) {
        jsonErr('El socio ya había sido eliminado.', 404);
    }

    jsonOut(['ok' => true, 'state' => fetchAllState($db)]);
}

jsonErr('Método no permitido.', 405);
