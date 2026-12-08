<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

requireAuth();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    jsonErr('Método no permitido.', 405);
}

$db = getDB();
jsonOut(['ok' => true, 'state' => fetchAllState($db)]);
