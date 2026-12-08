<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

requireAuth();
$db = getDB();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $state = fetchAllState($db);
    jsonOut(['ok' => true, 'ents' => $state['ents']]);
}

if ($method === 'POST') {
    $b = readJsonBody();
    $nombre = trim((string)($b['nombre'] ?? ''));
    $esp = trim((string)($b['esp'] ?? ''));
    $tel = trim((string)($b['tel'] ?? ''));

    $errors = [];
    if ($err = valNombre($nombre)) {
        $errors['nombre'] = $err;
    }
    if ($esp === '') {
        $errors['esp'] = 'Selecciona una especialidad de la lista.';
    } elseif (!in_array($esp, ESPECIALIDADES, true)) {
        $errors['esp'] = 'Especialidad inválida.';
    }
    if ($err = valTel($tel)) {
        $errors['tel'] = $err;
    }

    if ($errors !== []) {
        jsonErr('Validación fallida.', 422, $errors);
    }

    $stmt = $db->prepare('INSERT INTO Entrenador (nombre, especialidad, telefono) VALUES (?, ?, ?)');
    $stmt->execute([$nombre, $esp, $tel]);
    $newId = (int)$db->lastInsertId();

    jsonOut([
        'ok' => true,
        'id' => $newId,
        'state' => fetchAllState($db),
    ], 201);
}

jsonErr('Método no permitido.', 405);
