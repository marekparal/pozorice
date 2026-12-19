<?php
/**
 * Živé polohy autobusů pro 3D model (zapíná se v ../config.js volbou php: true).
 * GET vrací poslední známý stav, POST si vyžádá nový sběr; ten je společný pro všechny
 * návštěvníky a hlídá si vlastní pětiminutový limit i odstup po chybě.
 */
declare(strict_types=1);

require_once __DIR__ . '/lib/config.php';
require_once __DIR__ . '/lib/PozoriceTransit.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');

try {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, ['GET', 'POST'], true)) {
        http_response_code(405);
        header('Allow: GET, POST');
        exit('{"error":"method"}');
    }
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
        http_response_code(403);
        exit('{"error":"origin"}');
    }
    $store = new \Pozorice\PozoriceTransit(pozorice_config()['var_dir'] . '/transit');
    $view = $store->transact(fn(&$s) => \Pozorice\PozoriceTransit::viewer($s, time()));
    if ($method === 'POST') {
        require_once __DIR__ . '/lib/PozoriceTransitStream.php';
        set_time_limit(50);
        ignore_user_abort(true);
        $result = $store->run([\Pozorice\PozoriceTransitStream::class, 'collect']);
    } else {
        $result = $view;
    }
    echo json_encode($result, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(503);
    echo '{"status":"unavailable","vehicles":[]}';
}
