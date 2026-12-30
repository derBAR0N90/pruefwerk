<?php
// Einmalige Einrichtung: verbindet die App mit der Datenbank und legt das Konto an.
// Passwort vergessen? api/config.php löschen und diese Seite noch einmal ausfüllen – die Daten bleiben erhalten.
// Diese Datei bleibt absichtlich einfach, damit auch zu altes PHP noch eine verständliche Meldung zeigt.

ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Cache-Control: no-store');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; frame-ancestors 'none'");

$fehlt = array();
if (PHP_VERSION_ID < 80100) $fehlt[] = 'Auf diesem Webspace läuft PHP ' . PHP_VERSION . '. PrüfWerk braucht PHP 8.1 oder neuer. Das lässt sich meist in der Verwaltung des Anbieters umstellen.';
if (!extension_loaded('pdo_mysql')) $fehlt[] = 'Die PHP-Erweiterung „pdo_mysql“ fehlt. Bitte beim Anbieter einschalten.';
if (!extension_loaded('mbstring')) $fehlt[] = 'Die PHP-Erweiterung „mbstring“ fehlt. Bitte beim Anbieter einschalten.';

$fertig = false;
$schon = is_file(__DIR__ . '/api/config.php');
$fehler = '';
$werte = array('host' => 'localhost', 'name' => '', 'nutzer' => '', 'email' => '');

if (!$fehlt && !$schon) {
    require __DIR__ . '/api/bib.php';
    if (!istSicher() && !istLokal()) {
        $fehlt[] = 'Diese Seite wurde ohne Verschlüsselung aufgerufen. Bitte beim Anbieter das SSL-Zertifikat einschalten und die Adresse mit https:// öffnen.';
    } elseif (!is_writable(__DIR__ . '/api')) {
        $fehlt[] = 'Der Ordner „api“ ist nicht beschreibbar. Bitte im Dateiprogramm die Rechte des Ordners auf 755 stellen.';
    } elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $feld = function ($name) {
            return isset($_POST[$name]) && is_string($_POST[$name]) ? $_POST[$name] : '';
        };
        foreach ($werte as $k => $v) $werte[$k] = trim($feld($k));
        try {
            $email = mb_strtolower($werte['email']);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) throw new Meldung('Bitte eine gültige E-Mail-Adresse eintragen.');
            if ($feld('passwort') !== $feld('passwort2')) throw new Meldung('Die beiden Passwörter sind verschieden.');
            passwortPruefen($feld('passwort'));
            if (!preg_match('/^([\w.-]+)(?::(\d{1,5}))?$/D', $werte['host'], $t)) throw new Meldung('Bitte den Datenbank-Server prüfen, zum Beispiel „localhost“.');
            if (!preg_match('/^[\w.$-]+$/D', $werte['name'])) throw new Meldung('Bitte den Namen der Datenbank prüfen.');
            $config = array('host' => $t[1], 'port' => isset($t[2]) ? (int) $t[2] : 0, 'name' => $werte['name'], 'nutzer' => $werte['nutzer'], 'passwort' => $feld('db_passwort'));
            try {
                $db = verbinden($config);
            } catch (PDOException $e) {
                throw new Meldung('Keine Verbindung zur Datenbank. Bitte Server, Name, Benutzer und Passwort mit den Angaben des Anbieters vergleichen.');
            }
            tabellenAnlegen($db);
            kontoSpeichern($db, $email, $feld('passwort'));
            $neu = __DIR__ . '/api/config.php';
            // "x": legt die Datei nur an, wenn es sie noch nicht gibt.
            $datei = @fopen($neu, 'x');
            if (!$datei) throw new Meldung('Die Einstellungen konnten nicht gespeichert werden (Ordner „api“ nicht beschreibbar).');
            fwrite($datei, "<?php\nreturn " . var_export($config, true) . ";\n");
            fclose($datei);
            @chmod($neu, 0600);
            if (function_exists('opcache_invalidate')) @opcache_invalidate($neu, true);
            $fertig = true;
        } catch (Meldung $e) {
            $fehler = $e->getMessage();
        } catch (Throwable $e) {
            error_log('PrüfWerk Einrichtung: ' . $e);
            $fehler = 'Die Datenbank konnte nicht eingerichtet werden. Technische Meldung: ' . $e->getMessage();
        }
    }
}
function h($t) { return htmlspecialchars($t, ENT_QUOTES, 'UTF-8'); }
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>PrüfWerk einrichten</title>
<link rel="icon" href="./logo.svg">
<style>
* { box-sizing: border-box }
body { margin: 0; padding: 2rem 1rem; background: #f4f7f7; color: #10272e; font: 1.0625rem/1.5 system-ui, sans-serif }
main { max-width: 34rem; margin: 0 auto; padding: 2rem; background: #fff; border: 1px solid #d5dfe1; border-radius: 12px }
h1 { margin: 0 0 .5rem; font-size: 1.75rem } h2 { margin: 2rem 0 .25rem; font-size: 1.25rem }
p { margin: 0 0 1rem } .leise { color: #4c636b }
label { display: block; margin-top: 1rem; font-weight: 600 }
input { display: block; width: 100%; margin-top: .25rem; padding: .75rem; border: 1px solid #8fa3a9; border-radius: 8px; font: inherit }
input:focus-visible, button:focus-visible, a:focus-visible { outline: 3px solid #2f8fa3; outline-offset: 2px }
button, .knopf { display: inline-block; margin-top: 1.5rem; padding: .8rem 1.5rem; border: 0; border-radius: 8px; background: #0f4a57; color: #fff; font: inherit; font-weight: 600; text-decoration: none; cursor: pointer }
.fehler { padding: 1rem; border-radius: 8px; background: #fdecea; color: #8c1d18 }
@media (max-width: 500px) { main { padding: 1.25rem } }
</style>
</head>
<body><main>
<h1>PrüfWerk einrichten</h1>
<?php if ($fertig): ?>
<p>Fertig! Datenbank und Konto sind eingerichtet. Du kannst dich jetzt anmelden.</p>
<p class="leise">Deine bisherigen Daten holst du danach unter „Einstellungen“ mit „Sicherung einspielen“ herüber.</p>
<a class="knopf" href="./">Zur App</a>
<?php elseif ($schon): ?>
<p>PrüfWerk ist schon eingerichtet.</p>
<p class="leise">Passwort vergessen? Lösche im Dateiprogramm deines Anbieters die Datei „config.php“ im Ordner „api“ und rufe diese Seite noch einmal auf. Deine Daten bleiben erhalten.</p>
<a class="knopf" href="./">Zur App</a>
<?php elseif ($fehlt): ?>
<?php foreach ($fehlt as $f): ?><p class="fehler" role="alert"><?= h($f) ?></p><?php endforeach ?>
<?php else: ?>
<p class="leise">Das machst du nur einmal. Die Angaben zur Datenbank stehen in der Verwaltung deines Anbieters.</p>
<?php if ($fehler): ?><p class="fehler" role="alert"><?= h($fehler) ?></p><?php endif ?>
<form method="post" autocomplete="off">
<h2>Datenbank</h2>
<label>Server<input name="host" required value="<?= h($werte['host']) ?>"></label>
<label>Name der Datenbank<input name="name" required value="<?= h($werte['name']) ?>"></label>
<label>Benutzer der Datenbank<input name="nutzer" required value="<?= h($werte['nutzer']) ?>"></label>
<label>Passwort der Datenbank<input name="db_passwort" type="password" required autocomplete="off"></label>
<h2>Dein Konto für PrüfWerk</h2>
<p class="leise">Damit meldest du dich in der App an. Nimm ein anderes Passwort als für die Datenbank.</p>
<label>E-Mail<input name="email" type="email" required autocomplete="email" value="<?= h($werte['email']) ?>"></label>
<label>Passwort (mindestens 10 Zeichen)<input name="passwort" type="password" required minlength="10" autocomplete="new-password"></label>
<label>Passwort wiederholen<input name="passwort2" type="password" required minlength="10" autocomplete="new-password"></label>
<button>Einrichten</button>
</form>
<?php endif ?>
</main></body></html>
