<?php
declare(strict_types=1);

define('DB_HOST', getenv('GYMSOFT_DB_HOST') ?: '127.0.0.1');
define('DB_PORT', getenv('GYMSOFT_DB_PORT') ?: '3306');
define('DB_NAME', getenv('GYMSOFT_DB_NAME') ?: 'gymsoft');
define('DB_USER', getenv('GYMSOFT_DB_USER') ?: 'root');
define('DB_PASS', getenv('GYMSOFT_DB_PASS') ?: '');
define('DB_CHARSET', 'utf8mb4');

/**
 * Retorna una instancia unica de PDO conectada a MySQL.
 */
function getDB(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=%s',
        DB_HOST,
        DB_PORT,
        DB_NAME,
        DB_CHARSET
    );

    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    return $pdo;
}
