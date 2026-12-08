<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

requireAuth();
$db = getDB();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $state = fetchAllState($db);
    jsonOut(['ok' => true, 'ruts' => $state['ruts']]);
}

if ($method === 'POST' || $method === 'PUT') {
    $b = readJsonBody();
    $id = $method === 'PUT' ? (int)($b['id'] ?? 0) : 0;

    if ($method === 'PUT') {
        if ($id <= 0) {
            jsonErr('ID de rutina inválido.', 400);
        }
        $chk = $db->prepare('SELECT idRutina FROM Rutina WHERE idRutina = ?');
        $chk->execute([$id]);
        if (!$chk->fetch()) {
            jsonErr('La rutina no existe.', 404);
        }
    }

    $nombre = trim((string)($b['nombre'] ?? ''));
    $durStr = trim((string)($b['dur'] ?? ''));
    $niv = trim((string)($b['niv'] ?? 'Básico'));
    $desc = trim((string)($b['desc'] ?? ''));

    $errors = [];
    $lenNom = strLenUtf8($nombre);
    if ($nombre === '') {
        $errors['nombre'] = 'El nombre es obligatorio.';
    } elseif ($lenNom < 3 || $lenNom > 50) {
        $errors['nombre'] = 'El nombre debe tener entre 3 y 50 caracteres.';
    } elseif (!preg_match('/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/u', $nombre)) {
        $errors['nombre'] = 'El nombre debe contener letras.';
    }

    if ($durStr === '') {
        $errors['dur'] = 'La duración es obligatoria.';
    } elseif (!ctype_digit($durStr)) {
        $errors['dur'] = 'La duración debe ser un número entero de semanas.';
    } else {
        $dur = (int)$durStr;
        if ($dur < 1 || $dur > 52) {
            $errors['dur'] = 'La duración debe estar entre 1 y 52 semanas.';
        }
    }

    if (!in_array($niv, NIVELES_RUTINA, true)) {
        $errors['niv'] = 'Nivel inválido.';
    }

    $lenDesc = strLenUtf8($desc);
    if ($desc === '') {
        $errors['desc'] = 'La descripción es obligatoria.';
    } elseif ($lenDesc < 10) {
        $errors['desc'] = 'La descripción debe tener al menos 10 caracteres.';
    } elseif ($lenDesc > 200) {
        $errors['desc'] = 'La descripción no puede superar 200 caracteres.';
    }

    if ($errors !== []) {
        jsonErr('Validación fallida.', 422, $errors);
    }

    if ($method === 'POST') {
        $stmt = $db->prepare('INSERT INTO Rutina (nombre, descripcion, duracion, nivel) VALUES (?, ?, ?, ?)');
        $stmt->execute([$nombre, $desc, (int)$durStr, $niv]);
        $newId = (int)$db->lastInsertId();
        jsonOut(['ok' => true, 'id' => $newId, 'state' => fetchAllState($db)], 201);
    }

    $stmt = $db->prepare('UPDATE Rutina SET nombre = ?, descripcion = ?, duracion = ?, nivel = ? WHERE idRutina = ?');
    $stmt->execute([$nombre, $desc, (int)$durStr, $niv, $id]);
    jsonOut(['ok' => true, 'state' => fetchAllState($db)]);
}

jsonErr('Método no permitido.', 405);
