<?php
/**
 * Příjem formulářů webu Voda v krajině Pozořic (pamětníci, podnět). Volitelná PHP část:
 * na statickém hostingu se formuláře nezobrazí (viz ../config.js a assets/formular.js).
 * Ukládá JSON řádky do pracovní složky (var_dir z ../api/config.php) a přesměruje na dekujeme.html.
 * Bez databáze, bez závislostí. Ochrana: honeypot, limity délky, jednoduchý limit na IP.
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/api/lib/config.php';

const FORMS = [
    'pametnici' => ['misto' => 2000, 'kdy' => 300, 'jmeno' => 200, 'kontakt' => 300],
    'podnet' => ['jmeno' => 200, 'ulice' => 200, 'email' => 300],
];
const REQUIRED = ['pametnici' => ['misto'], 'podnet' => ['jmeno', 'ulice']];
const MAX_PER_IP_PER_DAY = 20;
// Soubory s odpověďmi mají příponu .php a tento první řádek, takže je server nikomu nevydá ani bez .htaccess.
const GUARD = "<?php http_response_code(404); exit; ?>\n";

function fail(int $code, string $text): never
{
    http_response_code($code);
    header('Content-Type: text/plain; charset=utf-8');
    echo $text;
    exit;
}

function guarded_read(string $file): string
{
    $text = is_file($file) ? (string) file_get_contents($file) : '';
    return str_starts_with($text, GUARD) ? substr($text, strlen(GUARD)) : '';
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Location: index.html', true, 303);
    exit;
}
if (trim((string) ($_POST['web'] ?? '')) !== '') {
    // honeypot vyplněn: tvářit se jako úspěch, nic neukládat
    header('Location: dekujeme.html', true, 303);
    exit;
}
$form = (string) ($_POST['form-name'] ?? '');
if (!isset(FORMS[$form])) {
    fail(400, 'Neznámý formulář.');
}

$data = [];
foreach (FORMS[$form] as $field => $max) {
    $value = trim(str_replace(["\r\n", "\r"], "\n", (string) ($_POST[$field] ?? '')));
    if (mb_strlen($value) > $max) {
        fail(400, "Pole $field je příliš dlouhé.");
    }
    $data[$field] = $value;
}
foreach (REQUIRED[$form] as $field) {
    if ($data[$field] === '') {
        fail(400, "Chybí povinné pole $field.");
    }
}

$config = pozorice_config();
$dir = $config['var_dir'] . '/voda';
if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
    fail(500, 'Úložiště odpovědí není dostupné.');
}

$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
$rateFile = $dir . '/rate-' . date('Y-m-d') . '.php';
$rate = json_decode(guarded_read($rateFile), true) ?: [];
$ipKey = hash('sha256', $ip);
if (($rate[$ipKey] ?? 0) >= MAX_PER_IP_PER_DAY) {
    fail(429, 'Příliš mnoho odeslání, zkuste to zítra.');
}
$rate[$ipKey] = ($rate[$ipKey] ?? 0) + 1;
@file_put_contents($rateFile, GUARD . json_encode($rate), LOCK_EX);

$record = [
    'cas' => date('c'),
    'formular' => $form,
    'data' => $data,
    'ip_hash' => substr($ipKey, 0, 16),
    'ua' => mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 200),
];
$line = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG);
if ($line === false) {
    fail(400, 'Text obsahuje neplatné znaky.');
}
$file = $dir . "/odpovedi-$form.php";
$handle = @fopen($file, 'c+');
if (!$handle || !flock($handle, LOCK_EX)) {
    fail(500, 'Odpověď se nepodařilo uložit.');
}
$saved = (fstat($handle)['size'] > 0 || fwrite($handle, GUARD) !== false)
    && fseek($handle, 0, SEEK_END) === 0
    && fwrite($handle, $line . "\n") !== false;
flock($handle, LOCK_UN);
fclose($handle);
if (!$saved) {
    fail(500, 'Odpověď se nepodařilo uložit.');
}

// Upozornění e-mailem je jen bonus; když selže nebo není nastavené, odpověď je stejně uložená.
$to = trim((string) $config['voda_mail_to']);
$from = trim((string) $config['voda_mail_from']);
if ($to !== '' && $from !== '' && !preg_match('/[\r\n]/', $to . $from)) {
    $subject = '=?UTF-8?B?' . base64_encode("Voda Pozořice: nová odpověď ($form)") . '?=';
    $body = "Formulář: $form\nČas: {$record['cas']}\n\n";
    foreach ($data as $k => $v) {
        $body .= "$k: $v\n";
    }
    @mail($to, $subject, $body, "Content-Type: text/plain; charset=UTF-8\r\nFrom: $from\r\n");
}

header('Location: dekujeme.html', true, 303);
exit;
