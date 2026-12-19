<?php
declare(strict_types=1);

/** Nastavení volitelné PHP části: výchozí hodnoty přepsané souborem api/config.php, pokud existuje. */
function pozorice_config(): array
{
    $defaults = [
        'var_dir' => dirname(__DIR__) . '/var',
        'refresh_key' => '',
        'voda_mail_to' => '',
        'voda_mail_from' => '',
    ];
    $file = dirname(__DIR__) . '/config.php';
    $own = is_file($file) ? require $file : [];
    return array_merge($defaults, is_array($own) ? $own : []);
}
