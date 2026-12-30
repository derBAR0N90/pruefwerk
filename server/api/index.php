<?php
declare(strict_types=1);

// Schnittstelle der App. Versteht dieselben Abfragen, die die App früher an Supabase geschickt hat
// (nur den Teil, den sie wirklich benutzt). Tabellen- und Spaltennamen kommen nie ungeprüft in SQL.

require __DIR__ . '/bib.php';

ini_set('display_errors', '0');
ini_set('serialize_precision', '-1');
ini_set('zlib.output_compression', '0');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

const SITZUNG_TAGE = 90;
const FOTO_MAX = 10 * 1024 * 1024;
const FOTO_PFAD = '#^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9]{1,16}\.(jpg|png|webp)$#D';

function antworten(mixed $daten, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($daten, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}

function koerper(): array
{
    $roh = (string) file_get_contents('php://input');
    $erwartet = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($erwartet > strlen($roh)) throw new Meldung('Die Daten sind für diesen Webspace zu groß.', 413);
    $daten = json_decode($roh);
    if (!is_object($daten)) throw new Meldung('Die Anfrage ist unvollständig.');
    return get_object_vars($daten);
}

function text(array $daten, string $feld): string
{
    $wert = $daten[$feld] ?? null;
    if (!is_string($wert)) throw new Meldung("Angabe fehlt: $feld");
    return $wert;
}

// ---------- Werte prüfen und umwandeln ----------

function datumPruefen(mixed $wert): ?string
{
    if (!is_string($wert) || !preg_match('/^(\d{4})-(\d\d)-(\d\d)$/D', $wert, $t)) return null;
    return (int) $t[1] > 0 && checkdate((int) $t[2], (int) $t[3], (int) $t[1]) ? $wert : null;
}

function zeitPruefen(mixed $wert): ?string
{
    if (!is_string($wert) || !preg_match('/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(\.\d{1,6})?(Z|[+-]\d\d(:?\d\d)?)$/D', $wert)) return null;
    try {
        return (new DateTimeImmutable($wert))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s.u');
    } catch (Exception) {
        return null;
    }
}

/** Wert aus der App → Wert für die Datenbank. Passt er nicht zur Spalte, gibt es eine Meldung. */
function fuerDb(string $tabelle, string $spalte, mixed $wert): string|int|null
{
    $typ = TABELLEN[$tabelle][$spalte] ?? throw new Meldung("Unbekannte Spalte: $tabelle.$spalte");
    if ($wert === null) {
        if (str_ends_with($typ, '!')) throw new Meldung("Darf nicht leer sein: $spalte");
        return null;
    }
    $ergebnis = match (rtrim($typ, '!')) {
        'uuid' => is_string($wert) && preg_match('/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/D', $wert) ? $wert : null,
        'kurz' => is_string($wert) && mb_check_encoding($wert, 'UTF-8') && mb_strlen($wert) <= 255 ? $wert : null,
        'text' => is_string($wert) && mb_check_encoding($wert, 'UTF-8') && strlen($wert) <= 65535 ? $wert : null,
        'orttyp' => in_array($wert, ['gebaeude', 'raum', 'container'], true) ? $wert : null,
        'ganz' => is_int($wert) && $wert > 0 && $wert <= 1200 ? $wert : null,
        'klasse' => in_array($wert, [1, 2, 3], true) ? $wert : null,
        'ja' => is_bool($wert) ? (int) $wert : null,
        'zahl' => (is_int($wert) || is_float($wert)) && is_finite((float) $wert) && abs($wert) < 1e10
            ? number_format((float) $wert, 6, '.', '') : null,
        'datum' => datumPruefen($wert),
        'zeit' => zeitPruefen($wert),
        'json' => is_object($wert) ? json_encode($wert, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) : null,
        'foto' => is_string($wert) && preg_match(FOTO_PFAD, $wert) ? $wert : null,
    };
    if ($ergebnis === null || ("$tabelle.$spalte" === 'kunden.name' && trim((string) $wert) === '')) {
        throw new Meldung("Ungültiger oder zu langer Wert: $spalte");
    }
    if ("$tabelle.$spalte" === 'einstellungen.pruefspannung' && $wert <= 0) {
        throw new Meldung('Die Prüfspannung muss größer als 0 sein.');
    }
    return $ergebnis;
}

function ausDb(string $typ, mixed $wert): mixed
{
    if ($wert === null) return null;
    return match (rtrim($typ, '!')) {
        'ganz', 'klasse' => (int) $wert,
        'ja' => (bool) (int) $wert,
        'zahl' => (float) $wert == (int) $wert ? (int) $wert : (float) $wert,
        'zeit' => str_replace(' ', 'T', (string) $wert) . '+00:00',
        'json' => json_decode((string) $wert),
        default => (string) $wert,
    };
}

// ---------- Abfragen ----------

/** Filter wie "id=eq.…" oder "id=in.(…,…)" → [SQL-Bedingungen, Werte] */
function filter(string $tabelle, array $abfrage): array
{
    $sql = [];
    $werte = [];
    foreach ($abfrage as $spalte => $ausdruck) {
        if (in_array($spalte, ['select', 'order', 'limit', 'offset'], true)) continue;
        if (!isset(TABELLEN[$tabelle][$spalte]) || !is_string($ausdruck)) throw new Meldung('Unbekannter Filter.');
        if (str_starts_with($ausdruck, 'eq.')) $liste = [substr($ausdruck, 3)];
        elseif (preg_match('/^in\.\((.+)\)$/Ds', $ausdruck, $t)) $liste = explode(',', $t[1]);
        else throw new Meldung('Unbekannter Filter.');
        $liste = array_map(fn($w) => fuerDb($tabelle, $spalte, $w), $liste);
        $sql[] = "t.$spalte IN (" . implode(',', array_fill(0, count($liste), '?')) . ')';
        array_push($werte, ...$liste);
    }
    return [$sql, $werte];
}

function lesen(PDO $db, array $nutzer, string $tabelle, array $abfrage): array
{
    $spalten = TABELLEN[$tabelle];
    [$bedingungen, $werte] = filter($tabelle, $abfrage);
    if ($tabelle === 'einstellungen') {
        $bedingungen[] = 't.nutzer = ?';
        $werte[] = $nutzer['id'];
    }
    $felder = [];
    $mitOrt = false;
    foreach (explode(',', $abfrage['select'] ?? '*') as $feld) {
        if ($feld === '*') $felder = array_keys($spalten);
        elseif ($feld === 'containers(name)' && $tabelle === 'betriebsmittel') $mitOrt = true;
        elseif (isset($spalten[$feld])) $felder[] = $feld;
        else throw new Meldung('Unbekannte Spalte.');
    }
    $sql = 'SELECT ' . implode(', ', array_map(fn($f) => "t.$f", $felder)) . ($mitOrt ? ', o.name AS ort_name' : '')
        . " FROM $tabelle t" . ($mitOrt ? ' LEFT JOIN containers o ON o.id = t.container_id' : '')
        . ($bedingungen ? ' WHERE ' . implode(' AND ', $bedingungen) : '');

    $sortierung = [];
    foreach (array_filter(explode(',', $abfrage['order'] ?? '')) as $teil) {
        if (!preg_match('/^(\w+)\.(asc|desc)(\.nullslast)?$/D', $teil, $t) || !isset($spalten[$t[1]])) {
            throw new Meldung('Unbekannte Sortierung.');
        }
        $spalte = "t.{$t[1]}";
        // Leere Werte wie bisher: aufsteigend am Ende, absteigend am Anfang.
        $sortierung[] = "$spalte IS NULL " . ($t[2] === 'asc' || isset($t[3]) ? 'ASC' : 'DESC');
        $istText = in_array(rtrim($spalten[$t[1]], '!'), ['kurz', 'text'], true);
        $sortierung[] = $spalte . ($istText ? ' COLLATE utf8mb4_unicode_ci ' : ' ') . $t[2];
    }
    if ($sortierung) $sql .= ' ORDER BY ' . implode(', ', $sortierung);
    if (isset($abfrage['limit'])) {
        $sql .= ' LIMIT ' . max(0, (int) $abfrage['limit']) . ' OFFSET ' . max(0, (int) ($abfrage['offset'] ?? 0));
    }
    $st = $db->prepare($sql);
    $st->execute($werte);
    return array_map(function (array $zeile) use ($felder, $spalten, $mitOrt) {
        $aus = [];
        foreach ($felder as $f) $aus[$f] = ausDb($spalten[$f], $zeile[$f]);
        if ($mitOrt) $aus['containers'] = $zeile['ort_name'] === null ? null : ['name' => $zeile['ort_name']];
        return $aus;
    }, $st->fetchAll());
}

function einfuegen(PDO $db, string $tabelle, array $zeile): void
{
    $werte = [];
    foreach ($zeile as $spalte => $wert) $werte[$spalte] = fuerDb($tabelle, (string) $spalte, $wert);
    $spalten = implode(', ', array_keys($werte));
    $platz = implode(', ', array_fill(0, count($werte), '?'));
    $db->prepare("INSERT INTO $tabelle ($spalten) VALUES ($platz)")->execute(array_values($werte));
}

function orteGehoerenZumKunden(PDO $db): void
{
    $falsch = $db->query('SELECT COUNT(*) FROM betriebsmittel b JOIN containers o ON o.id = b.container_id
        WHERE o.kunde_id <> b.kunde_id')->fetchColumn();
    if ($falsch) throw new Meldung('Der Ort gehört zu einem anderen Kunden.');
}

/** Führt alles oder nichts aus. */
function ganzOderGarNicht(PDO $db, callable $arbeit): mixed
{
    $db->beginTransaction();
    try {
        $ergebnis = $arbeit();
        $db->commit();
        return $ergebnis;
    } catch (Throwable $e) {
        if ($db->inTransaction()) $db->rollBack();
        throw $e;
    }
}

function anlegen(PDO $db, array $nutzer, string $tabelle, array $zeile): array
{
    if ($tabelle === 'einstellungen') throw new Meldung('Unbekannte Tabelle.');
    $zeile['id'] ??= neueId();
    return ganzOderGarNicht($db, function () use ($db, $nutzer, $tabelle, $zeile) {
        einfuegen($db, $tabelle, $zeile);
        if ($tabelle === 'betriebsmittel') orteGehoerenZumKunden($db);
        return lesen($db, $nutzer, $tabelle, ['id' => 'eq.' . $zeile['id']]);
    });
}

function aendern(PDO $db, array $nutzer, string $tabelle, array $abfrage, array $werte): array
{
    [$bedingungen, $filterWerte] = filter($tabelle, $abfrage);
    if ($tabelle === 'einstellungen' || !$bedingungen || !$werte) throw new Meldung('Unvollständige Änderung.');
    foreach (['id', 'kunde_id', 'betriebsmittel_id', 'created_at'] as $fest) {
        if (array_key_exists($fest, $werte)) throw new Meldung("Nicht änderbar: $fest");
    }
    return ganzOderGarNicht($db, function () use ($db, $nutzer, $tabelle, $abfrage, $werte, $bedingungen, $filterWerte) {
        $setzen = implode(', ', array_map(fn($s) => (isset(TABELLEN[$tabelle][$s]) ? $s : throw new Meldung('Unbekannte Spalte.')) . ' = ?', array_keys($werte)));
        $neu = array_map(fn($s) => fuerDb($tabelle, $s, $werte[$s]), array_keys($werte));
        $db->prepare("UPDATE $tabelle t SET $setzen WHERE " . implode(' AND ', $bedingungen))->execute([...$neu, ...$filterWerte]);
        if (array_key_exists('container_id', $werte)) orteGehoerenZumKunden($db);
        $zeilen = lesen($db, $nutzer, $tabelle, $abfrage);
        if (array_key_exists('foto_pfad', $werte)) {
            foreach ($zeilen as $z) alteFotosLoeschen($db, $z['id'], $z['foto_pfad']);
        }
        return $zeilen;
    });
}

function loeschen(PDO $db, array $nutzer, string $tabelle, array $abfrage): array
{
    [$bedingungen, $filterWerte] = filter($tabelle, $abfrage);
    if ($tabelle === 'einstellungen' || !$bedingungen) throw new Meldung('Unvollständige Löschung.');
    return ganzOderGarNicht($db, function () use ($db, $nutzer, $tabelle, $abfrage, $bedingungen, $filterWerte) {
        $zeilen = lesen($db, $nutzer, $tabelle, $abfrage);
        $db->prepare("DELETE t FROM $tabelle t WHERE " . implode(' AND ', $bedingungen))->execute($filterWerte);
        if ($tabelle === 'betriebsmittel') {
            foreach ($zeilen as $z) alteFotosLoeschen($db, $z['id'], null);
        }
        return $zeilen;
    });
}

function einstellungenSpeichern(PDO $db, array $nutzer, array $zeile): array
{
    unset($zeile['nutzer'], $zeile['geaendert']);
    return ganzOderGarNicht($db, function () use ($db, $nutzer, $zeile) {
        $db->prepare('DELETE FROM einstellungen WHERE nutzer = ?')->execute([$nutzer['id']]);
        einfuegen($db, 'einstellungen', ['nutzer' => $nutzer['id'], ...$zeile]);
        return lesen($db, $nutzer, 'einstellungen', []);
    });
}

// ---------- Fotos ----------

function alteFotosLoeschen(PDO $db, string $geraet, ?string $behalten): void
{
    $db->prepare('DELETE FROM fotos WHERE pfad LIKE ? AND pfad <> ?')->execute(["$geraet/%", $behalten ?? '']);
}

function fotoSpeichern(PDO $db, string $pfad): void
{
    if (!preg_match(FOTO_PFAD, $pfad)) throw new Meldung('Ungültiger Bildname.');
    $daten = (string) file_get_contents('php://input', false, null, 0, FOTO_MAX + 1);
    if (strlen($daten) > FOTO_MAX || strlen($daten) < (int) ($_SERVER['CONTENT_LENGTH'] ?? 0)) {
        throw new Meldung('Das Bild ist zu groß.', 413);
    }
    $typ = (@getimagesizefromstring($daten) ?: [])['mime'] ?? '';
    if (!in_array($typ, ['image/jpeg', 'image/png', 'image/webp'], true)) throw new Meldung('Das ist kein lesbares Bild.');
    $st = $db->prepare('REPLACE INTO fotos (pfad, typ, daten) VALUES (?, ?, ?)');
    $st->bindValue(1, $pfad);
    $st->bindValue(2, $typ);
    $st->bindValue(3, $daten, PDO::PARAM_LOB);
    $st->execute();
}

function fotoAusgeben(PDO $db, string $pfad): never
{
    $st = $db->prepare('SELECT typ, daten FROM fotos WHERE pfad = ?');
    $st->execute([$pfad]);
    $foto = $st->fetch() ?: throw new Meldung('Foto nicht gefunden.', 404);
    header('Content-Type: ' . $foto['typ']);
    header('Content-Length: ' . strlen($foto['daten']));
    header('Cache-Control: private, max-age=86400');
    echo $foto['daten'];
    exit;
}

// ---------- Sicherung einspielen ----------

/** Ersetzt alle Daten durch die Sicherung. Die Fotos hat die App vorher schon hochgeladen. */
function wiederherstellen(PDO $db, array $nutzer, array $daten): array
{
    $tabellen = $daten['tabellen'] ?? null;
    if (!is_object($tabellen)) throw new Meldung('Die Sicherung ist unvollständig.');
    $reihenfolge = ['kunden', 'containers', 'betriebsmittel', 'pruefungen'];
    foreach ($reihenfolge as $t) {
        if (!is_array($tabellen->$t ?? null)) throw new Meldung("Die Sicherung ist unvollständig ($t fehlt).");
    }
    return ganzOderGarNicht($db, function () use ($db, $nutzer, $tabellen, $reihenfolge) {
        foreach (array_reverse($reihenfolge) as $t) $db->exec("DELETE FROM $t");
        $anzahl = [];
        foreach ($reihenfolge as $t) {
            foreach ($tabellen->$t as $zeile) {
                if (!is_object($zeile) || !isset($zeile->id)) throw new Meldung("Die Sicherung ist beschädigt ($t).");
                einfuegen($db, $t, get_object_vars($zeile));
            }
            $anzahl[$t] = (int) $db->query("SELECT COUNT(*) FROM $t")->fetchColumn();
        }
        orteGehoerenZumKunden($db);
        $fehlen = $db->query('SELECT COUNT(*) FROM betriebsmittel b LEFT JOIN fotos f ON f.pfad = b.foto_pfad
            WHERE b.foto_pfad IS NOT NULL AND f.pfad IS NULL')->fetchColumn();
        if ($fehlen) throw new Meldung("In der Sicherung fehlen $fehlen Fotos.");
        $db->exec('DELETE f FROM fotos f LEFT JOIN betriebsmittel b ON b.foto_pfad = f.pfad WHERE b.id IS NULL');
        $eigene = $tabellen->einstellungen ?? null;
        if (is_array($eigene) && isset($eigene[0]) && is_object($eigene[0])) {
            $zeile = get_object_vars($eigene[0]);
            unset($zeile['nutzer'], $zeile['geaendert']);
            $db->prepare('DELETE FROM einstellungen WHERE nutzer = ?')->execute([$nutzer['id']]);
            einfuegen($db, 'einstellungen', ['nutzer' => $nutzer['id'], ...$zeile]);
        }
        return $anzahl;
    });
}

// ---------- Anmeldung ----------

function cookieSetzen(string $wert, int $bis): void
{
    setcookie('pruefwerk', $wert, [
        'expires' => $bis,
        'path' => rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/',
        'secure' => istSicher(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
}

function sitzungStarten(PDO $db, string $nutzerId): void
{
    $token = bin2hex(random_bytes(32));
    $bis = time() + SITZUNG_TAGE * 86400;
    $db->prepare('INSERT INTO sitzungen (schluessel, nutzer, gueltig_bis) VALUES (?, ?, ?)')
        ->execute([hash('sha256', $token), $nutzerId, gmdate('Y-m-d H:i:s', $bis)]);
    cookieSetzen($token, $bis);
}

function angemeldet(PDO $db): array
{
    $token = $_COOKIE['pruefwerk'] ?? '';
    if (is_string($token) && $token !== '') {
        $st = $db->prepare('SELECT n.id, n.email, n.passwort, s.schluessel, s.gueltig_bis FROM sitzungen s
            JOIN nutzer n ON n.id = s.nutzer WHERE s.schluessel = ? AND s.gueltig_bis > UTC_TIMESTAMP()');
        $st->execute([hash('sha256', $token)]);
        if ($nutzer = $st->fetch()) {
            // Wer die App regelmäßig benutzt, bleibt angemeldet.
            $bis = time() + SITZUNG_TAGE * 86400;
            if (strtotime($nutzer['gueltig_bis'] . ' UTC') < $bis - 86400) {
                $db->prepare('UPDATE sitzungen SET gueltig_bis = ? WHERE schluessel = ?')
                    ->execute([gmdate('Y-m-d H:i:s', $bis), $nutzer['schluessel']]);
                cookieSetzen($token, $bis);
            }
            return $nutzer;
        }
    }
    throw new Meldung('Sitzung abgelaufen. Bitte neu anmelden.', 401);
}

/** Bremst das Durchprobieren von Passwörtern: 10 Fehlversuche je Anschluss in 15 Minuten. */
function passwortVersuch(PDO $db, callable $stimmt): bool
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $roh = @inet_pton($ip);
    if ($roh !== false && strlen($roh) === 16) $ip = bin2hex(substr($roh, 0, 8)); // IPv6: ganzer Anschluss
    $db->exec('DELETE FROM fehlversuche WHERE zeit < UTC_TIMESTAMP() - INTERVAL 15 MINUTE');
    $db->prepare('INSERT INTO fehlversuche (adresse, zeit) VALUES (?, UTC_TIMESTAMP())')->execute([$ip]);
    $eigener = $db->lastInsertId();
    $st = $db->prepare('SELECT COUNT(*) FROM fehlversuche WHERE adresse = ?');
    $st->execute([$ip]);
    if ($st->fetchColumn() > 10) {
        $db->prepare('DELETE FROM fehlversuche WHERE id = ?')->execute([$eigener]);
        throw new Meldung('Zu viele Versuche. Bitte in 15 Minuten noch einmal probieren.', 429);
    }
    if (!$stimmt()) return false;
    $db->prepare('DELETE FROM fehlversuche WHERE adresse = ?')->execute([$ip]);
    return true;
}

function anmelden(PDO $db, string $email, string $passwort): array
{
    if (!istSicher() && !istLokal()) {
        throw new Meldung('Bitte die Adresse mit https:// aufrufen. Sonst wäre dein Passwort unterwegs lesbar.');
    }
    $st = $db->prepare('SELECT id, email, passwort FROM nutzer WHERE email = ?');
    $st->execute([mb_strtolower(trim($email))]);
    $nutzer = $st->fetch();
    $stimmt = function () use ($nutzer, $passwort) {
        if ($nutzer) return password_verify($passwort, $nutzer['passwort']);
        password_hash($passwort, PASSWORD_DEFAULT); // gleich lange rechnen: verrät nicht, welche Adressen es gibt
        return false;
    };
    if (!passwortVersuch($db, $stimmt)) {
        throw new Meldung('E-Mail oder Passwort stimmt nicht.');
    }
    $db->exec('DELETE FROM sitzungen WHERE gueltig_bis < UTC_TIMESTAMP()');
    sitzungStarten($db, $nutzer['id']);
    return ['email' => $nutzer['email']];
}

function passwortAendern(PDO $db, array $nutzer, string $alt, string $neu): void
{
    passwortPruefen($neu);
    if (!passwortVersuch($db, fn() => password_verify($alt, $nutzer['passwort']))) {
        throw new Meldung('Das bisherige Passwort stimmt nicht.');
    }
    kontoSpeichern($db, $nutzer['email'], $neu); // meldet alle anderen Geräte ab
    sitzungStarten($db, $nutzer['id']);
}

// ---------- Ablauf ----------

function ausfuehren(): never
{
    if (!is_file(CONFIG_DATEI)) {
        throw new Meldung('PrüfWerk ist noch nicht eingerichtet. Bitte zuerst die Seite einrichten.php aufrufen.', 503);
    }
    $aktion = $_GET['aktion'] ?? '';
    $schreibt = !in_array($aktion, ['zeilen', 'foto', 'ich'], true);
    if (($_SERVER['REQUEST_METHOD'] === 'POST') !== $schreibt) throw new Meldung('Falsche Anfrageart.', 405);
    // Fremde Seiten können diese Kopfzeile nicht mitschicken.
    if ($schreibt && ($_SERVER['HTTP_X_PRUEFWERK'] ?? '') !== '1') throw new Meldung('Anfrage abgelehnt.', 403);

    $db = verbinden(require CONFIG_DATEI);
    if ($aktion === 'anmelden') {
        $d = koerper();
        antworten(anmelden($db, text($d, 'email'), text($d, 'passwort')));
    }
    $nutzer = angemeldet($db);
    $abfrage = array_diff_key($_GET, ['aktion' => 1, 'tabelle' => 1, 'pfad' => 1]);
    foreach ($abfrage as $wert) if (!is_string($wert)) throw new Meldung('Unbekannter Filter.');
    $tabelle = $_GET['tabelle'] ?? '';
    if (in_array($aktion, ['zeilen', 'anlegen', 'aendern', 'loeschen'], true) && (!is_string($tabelle) || !isset(TABELLEN[$tabelle]))) {
        throw new Meldung('Unbekannte Tabelle.');
    }
    $pfad = is_string($_GET['pfad'] ?? '') ? $_GET['pfad'] ?? '' : '';

    switch ($aktion) {
        case 'ich':
            antworten(['email' => $nutzer['email']]);
        case 'zeilen':
            antworten(lesen($db, $nutzer, $tabelle, $abfrage));
        case 'anlegen':
            antworten(anlegen($db, $nutzer, $tabelle, koerper()));
        case 'aendern':
            antworten(aendern($db, $nutzer, $tabelle, $abfrage, koerper()));
        case 'loeschen':
            antworten(loeschen($db, $nutzer, $tabelle, $abfrage));
        case 'einstellungen':
            antworten(einstellungenSpeichern($db, $nutzer, koerper()));
        case 'foto':
            fotoAusgeben($db, $pfad);
        case 'foto-speichern':
            fotoSpeichern($db, $pfad);
            antworten(true);
        case 'wiederherstellen':
            antworten(wiederherstellen($db, $nutzer, koerper()));
        case 'passwort':
            $d = koerper();
            passwortAendern($db, $nutzer, text($d, 'alt'), text($d, 'neu'));
            antworten(true);
        case 'abmelden':
            $db->prepare('DELETE FROM sitzungen WHERE schluessel = ?')->execute([$nutzer['schluessel']]);
            cookieSetzen('', 1);
            antworten(true);
    }
    throw new Meldung('Unbekannte Anfrage.', 404);
}

try {
    ausfuehren();
} catch (Meldung $e) {
    antworten(['message' => $e->getMessage()], $e->status);
} catch (PDOException $e) {
    $nr = $e->errorInfo[1] ?? 0;
    // Die englischen Stichworte wertet die App aus (siehe z. B. src/pages/Kunden.tsx).
    [$text, $status] = match ($nr) {
        1062 => ['duplicate key: Diesen Eintrag gibt es schon.', 409],
        1451 => ['foreign key: Der Eintrag wird noch verwendet.', 409],
        1452 => ['Der zugehörige Eintrag wurde inzwischen gelöscht.', 409],
        default => ['Die Datenbank ist gerade nicht erreichbar oder meldet einen Fehler.', 500],
    };
    if ($status === 500) error_log('PrüfWerk: ' . $e->getMessage());
    antworten(['message' => $text], $status);
} catch (Throwable $e) {
    error_log('PrüfWerk: ' . $e);
    antworten(['message' => 'Auf dem Server ist ein Fehler aufgetreten.'], 500);
}
