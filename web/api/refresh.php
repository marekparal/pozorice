<?php
/**
 * Obnova datových souborů přes web (pro plánovač hostingu): api/refresh.php?key=<refresh_key>.
 * Klíč se nastavuje v api/config.php; bez něj je tato adresa vypnutá. Složka data/ musí být zapisovatelná.
 */
declare(strict_types=1);

require_once __DIR__ . '/lib/config.php';
require_once __DIR__ . '/lib/refresh.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');

$config = pozorice_config();
$key = (string) $config['refresh_key'];
$given = (string) ($_GET['key'] ?? '');
if (strlen($key) < 24 || !hash_equals($key, $given)) {
    http_response_code(404);
    exit('{"status":"not-found"}');
}

set_time_limit(150);
ignore_user_abort(true);
echo json_encode(pozorice_refresh(dirname(__DIR__), (string) $config['var_dir']), JSON_UNESCAPED_UNICODE);
