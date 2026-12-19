<?php
declare(strict_types=1);

require_once __DIR__ . '/PozoriceWaste.php';
require_once __DIR__ . '/PozoriceSeasons.php';

/** Zapíše JSON přes dočasný soubor; vrací false, když se obsah nezměnil. */
function pozorice_write_json(string $file, array $data): bool
{
    $json = json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n";
    if (is_file($file) && file_get_contents($file) === $json) {
        return false;
    }
    $tmp = $file . '.tmp';
    if (file_put_contents($tmp, $json) === false || !rename($tmp, $file)) {
        @unlink($tmp);
        throw new RuntimeException('Nelze zapsat ' . basename($file));
    }
    return true;
}

/**
 * Obnoví datové soubory, které mají vnější zdroj:
 *   data/waste.json            – kalendář svozu odpadu (veřejný kalendář Google),
 *   data/seasons/manifest.json – sezónní družicové snímky (Sentinel-2 přes Planetary Computer) a jejich PNG.
 * Ostatní soubory v data/ se upravují ručně. Když zdroj neodpoví, zůstane poslední dobrý stav.
 */
function pozorice_refresh(string $webDir, string $varDir): array
{
    $report = [];

    // Svoz odpadu
    try {
        $file = $webDir . '/data/waste.json';
        $state = (new \Pozorice\PozoriceWaste($varDir . '/waste'))->get(time());
        if ($state['status'] !== 'ready') {
            $report['waste'] = 'zdroj nedostupný, soubor beze změny';
        } else {
            $old = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
            $same = is_array($old) && ($old['events'] ?? null) === $state['events'];
            // Web bere kalendář starší než 35 dní jako nedostupný; beze změny svozů proto stačí přepis po 6 dnech.
            if ($same && $state['updatedAt'] - (int) ($old['updatedAt'] ?? 0) < 6 * 86400) {
                $report['waste'] = 'beze změny';
            } else {
                pozorice_write_json($file, $state);
                $report['waste'] = count($state['events']) . ' svozů zapsáno';
            }
        }
    } catch (Throwable $e) {
        $report['waste'] = 'chyba: ' . $e->getMessage();
    }

    // Sezónní snímky
    try {
        if (!extension_loaded('gd') || !extension_loaded('curl')) {
            throw new RuntimeException('chybí rozšíření PHP gd nebo curl');
        }
        $public = $webDir . '/data/seasons';
        $cache = $varDir . '/seasons';
        $seasons = new \Pozorice\PozoriceSeasons($cache, null, $public);
        $result = $seasons->update();
        if (in_array($result['status'], ['ready', 'partial'], true)) {
            $manifest = $seasons->manifest();
            $slots = (array) $manifest['slots'];
            $used = [];
            foreach ($slots as $slot) {
                $name = $slot['file'];
                $used[$name] = true;
                $source = $seasons->imagePath($name);
                if ($source === null) {
                    throw new RuntimeException('chybí snímek ' . $name);
                }
                if (!is_file($public . '/' . $name) && !copy($source, $public . '/' . $name)) {
                    throw new RuntimeException('nelze zkopírovat ' . $name);
                }
            }
            $old = is_file($public . '/manifest.json') ? json_decode((string) file_get_contents($public . '/manifest.json'), true) : null;
            if (is_array($old) && ($old['slots'] ?? null) == $slots) {
                $report['seasons'] = 'beze změny';
            } else {
                // Veřejný soubor popisuje jen zveřejněné snímky; dočasný výpadek zdroje do něj nepatří.
                $manifest['status'] = count($slots) >= 5 ? 'ready' : 'partial';
                pozorice_write_json($public . '/manifest.json', $manifest);
                foreach (glob($public . '/*.png') ?: [] as $png) {
                    if (!isset($used[basename($png)])) {
                        unlink($png);
                    }
                }
                $report['seasons'] = 'zapsáno (' . $manifest['status'] . ', nových stažení ' . $result['downloads'] . ')';
            }
        } else {
            $report['seasons'] = match ($result['status']) {
                'throttled' => 'kontrolováno před méně než 24 hodinami',
                'busy' => 'jiná obnova právě běží',
                default => 'zdroj nedostupný, soubory beze změny',
            };
        }
    } catch (Throwable $e) {
        $report['seasons'] = 'chyba: ' . $e->getMessage();
    }

    return $report;
}
