<?php
/**
 * Obnova datových souborů z příkazové řádky:  php tools/refresh.php
 * Stáhne kalendář svozu odpadu a sezónní družicové snímky do web/data/.
 * Potřebuje PHP 8.2+ s rozšířeními curl a gd. Pracovní soubory jsou ve web/api/var/ (není v gitu).
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$web = dirname(__DIR__) . '/web';
require_once $web . '/api/lib/config.php';
require_once $web . '/api/lib/refresh.php';

$failed = false;
foreach (pozorice_refresh($web, (string) pozorice_config()['var_dir']) as $part => $message) {
    echo str_pad($part, 8) . ' ' . $message . "\n";
    $failed = $failed || str_starts_with($message, 'chyba');
}
exit($failed ? 1 : 0);
