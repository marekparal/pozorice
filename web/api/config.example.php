<?php
/**
 * Nastavení volitelné PHP části. Zkopírujte jako config.php (ten do gitu nepatří) a vyplňte.
 * Bez config.php platí výchozí hodnoty: obnova dat přes web je vypnutá a formulář jen ukládá.
 */
return [
    // Složka pro pracovní soubory (polohy autobusů, mezipaměť snímků, odpovědi z formulářů).
    // Na serveru bez .htaccess (IIS, nginx) ji dejte mimo složku webu.
    'var_dir' => __DIR__ . '/var',

    // Klíč pro api/refresh.php?key=… (aspoň 24 znaků). Prázdný = obnova přes web vypnutá.
    'refresh_key' => '',

    // Kam poslat upozornění na novou odpověď z formulářů Vody. Prázdné = jen uložit.
    'voda_mail_to' => '',
    'voda_mail_from' => '',
];
