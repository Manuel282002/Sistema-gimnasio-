<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    if (empty($_SESSION['user']) || !is_array($_SESSION['user'])) {
        jsonOut(['ok' => true, 'authenticated' => false]);
    }
    $db = getDB();
    jsonOut([
        'ok' => true,
        'authenticated' => true,
        'user' => $_SESSION['user'],
        'state' => fetchAllState($db),
    ]);
}

if ($method === 'POST') {
    $body = readJsonBody();
    $usr = trim((string)($body['usr'] ?? ''));
    $pwd = (string)($body['pwd'] ?? '');

    $errors = [];
    if ($usr === '') {
        $errors['usr'] = 'Ingresa tu usuario.';
    }
    if ($pwd === '') {
        $errors['pwd'] = 'Ingresa tu contraseña.';
    }
    if ($errors !== []) {
        jsonErr('Error de autenticación.', 422, $errors);
    }

    $db = getDB();
    $stmt = $db->prepare('SELECT idUsuario, usuario, passwordHash, nombre FROM Usuario WHERE usuario = ? LIMIT 1');
    $stmt->execute([$usr]);
    $row = $stmt->fetch();

    if (!$row || !password_verify($pwd, (string)$row['passwordHash'])) {
        jsonErr('Usuario o contraseña incorrectos.', 401, [
            'pwd' => 'Usuario o contraseña incorrectos.',
        ]);
    }

    session_regenerate_id(true);
    $_SESSION['user'] = [
        'id' => (int)$row['idUsuario'],
        'usuario' => $row['usuario'],
        'nombre' => $row['nombre'],
    ];

    jsonOut([
        'ok' => true,
        'authenticated' => true,
        'user' => $_SESSION['user'],
        'state' => fetchAllState($db),
    ]);
}

if ($method === 'DELETE') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            $params['secure'],
            $params['httponly']
        );
    }
    session_destroy();
    jsonOut(['ok' => true, 'authenticated' => false]);
}

jsonErr('Método no permitido.', 405);
