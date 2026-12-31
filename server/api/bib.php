<?php
declare(strict_types=1);

// Gemeinsame Grundlage für index.php (Schnittstelle der App) und ../einrichten.php.

const CONFIG_DATEI = __DIR__ . '/config.php';
const PASSWORT_MIN = 10;

// Spalten der Tabellen. Ein "!" heißt: darf nicht leer (null) sein.
const TABELLEN = [
    'kunden' => [
        'id' => 'uuid!', 'name' => 'kurz!', 'kunden_nr' => 'kurz', 'anschrift' => 'text',
        'ansprechpartner' => 'kurz', 'telefon' => 'kurz', 'email' => 'kurz', 'bemerkungen' => 'text', 'logo' => 'text',
        'archiviert' => 'ja!', 'created_at' => 'zeit!',
    ],
    'containers' => [
        'id' => 'uuid!', 'name' => 'kurz!', 'etiketten_id' => 'kurz', 'bemerkungen' => 'text',
        'created_at' => 'zeit!', 'kunde_id' => 'uuid!', 'typ' => 'orttyp!',
    ],
    'betriebsmittel' => [
        'id' => 'uuid!', 'etiketten_id' => 'kurz!', 'hersteller' => 'kurz', 'geraeteart' => 'kurz',
        'typenbezeichnung' => 'kurz', 'seriennummer' => 'kurz', 'schutzklasse' => 'klasse',
        'container_id' => 'uuid', 'pruefintervall' => 'ganz!', 'letzte_pruefung' => 'datum',
        'naechste_pruefung' => 'datum', 'letztes_ergebnis' => 'kurz', 'bemerkungen' => 'text',
        'foto_pfad' => 'foto', 'created_at' => 'zeit!', 'updated_at' => 'zeit!', 'kunde_id' => 'uuid!',
        'leitungslaenge' => 'zahl', 'querschnitt' => 'zahl', 'heizleistung' => 'zahl', 'fi_strom' => 'zahl',
    ],
    'pruefungen' => [
        'id' => 'uuid!', 'betriebsmittel_id' => 'uuid!', 'etiketten_id' => 'kurz', 'geraete_name' => 'kurz',
        'schutzklasse' => 'klasse', 'schutzleiterwiderstand' => 'zahl', 'isolationswiderstand' => 'zahl',
        'pruefspannung' => 'zahl', 'ersatzableitstrom' => 'zahl', 'pruefdatum' => 'datum!', 'ergebnis' => 'kurz!',
        'pruefer' => 'kurz', 'created_at' => 'zeit!', 'sichtpruefung' => 'ja', 'funktionspruefung' => 'ja',
        'bemerkungen' => 'text', 'grenzwerte' => 'json', 'pruefart' => 'kurz', 'messverfahren' => 'kurz',
        'fi_zeit' => 'zahl', 'pruefgeraet' => 'text', 'pruefgeraet_nr' => 'kurz', 'kalibriert_bis' => 'datum',
    ],
    'einstellungen' => [
        'nutzer' => 'uuid!', 'pruefer' => 'kurz', 'pruefgeraet' => 'text', 'pruefspannung' => 'zahl',
        'grenzwerte' => 'json', 'geaendert' => 'zeit!', 'pruefgeraet_nr' => 'kurz', 'kalibriert_bis' => 'datum',
        'firma' => 'kurz', 'firmenlogo' => 'text', 'pruefgeraet_bild' => 'text',
        'firma_anschrift' => 'text', 'firma_telefon' => 'kurz', 'firma_email' => 'kurz', 'firma_web' => 'kurz',
    ],
];

const SQL_TYP = [
    'uuid' => 'CHAR(36) CHARACTER SET ascii COLLATE ascii_bin', 'kurz' => 'VARCHAR(255)', 'text' => 'TEXT',
    'orttyp' => 'VARCHAR(20)', 'ganz' => 'INT', 'klasse' => 'TINYINT', 'ja' => 'BOOLEAN', 'zahl' => 'DECIMAL(16,6)',
    'datum' => 'DATE', 'zeit' => 'DATETIME(6)', 'json' => 'LONGTEXT', 'foto' => 'VARCHAR(100)',
];

const VORGABEN = [
    'kunden.archiviert' => 'DEFAULT 0', 'containers.typ' => "DEFAULT 'container'",
    'betriebsmittel.pruefintervall' => 'DEFAULT 6', 'pruefungen.ergebnis' => "DEFAULT 'bestanden'",
    'betriebsmittel.updated_at' => 'DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)',
];

const SCHLUESSEL = [
    'kunden' => 'PRIMARY KEY (id), UNIQUE KEY kunden_name (name)',
    'containers' => 'PRIMARY KEY (id), UNIQUE KEY orte_name (kunde_id, name),
        CONSTRAINT ort_kunde FOREIGN KEY (kunde_id) REFERENCES kunden (id) ON DELETE CASCADE',
    'betriebsmittel' => 'PRIMARY KEY (id), UNIQUE KEY geraet_etikett (kunde_id, etiketten_id),
        CONSTRAINT geraet_kunde FOREIGN KEY (kunde_id) REFERENCES kunden (id) ON DELETE RESTRICT,
        CONSTRAINT geraet_ort FOREIGN KEY (container_id) REFERENCES containers (id) ON DELETE SET NULL',
    'pruefungen' => 'PRIMARY KEY (id), KEY pruefung_geraet (betriebsmittel_id, pruefdatum),
        CONSTRAINT pruefung_geraet FOREIGN KEY (betriebsmittel_id) REFERENCES betriebsmittel (id) ON DELETE CASCADE',
    'einstellungen' => 'PRIMARY KEY (nutzer),
        CONSTRAINT einstellung_nutzer FOREIGN KEY (nutzer) REFERENCES nutzer (id) ON DELETE CASCADE',
];

/** Fehler, dessen Text die App dem Nutzer zeigen darf. */
final class Meldung extends Exception
{
    public function __construct(string $text, public int $status = 400)
    {
        parent::__construct($text);
    }
}

function verbinden(array $db): PDO
{
    $pdo = new PDO(
        "mysql:host={$db['host']};dbname={$db['name']};charset=utf8mb4"
            . (empty($db['port']) ? '' : ';port=' . (int) $db['port']),
        $db['nutzer'],
        $db['passwort'],
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 10,
        ],
    );
    // Strenger Modus: Zu lange oder falsche Werte sollen scheitern, statt still gekürzt zu werden.
    $pdo->exec("SET time_zone = '+00:00', sql_mode = 'STRICT_ALL_TABLES,NO_ENGINE_SUBSTITUTION,ERROR_FOR_DIVISION_BY_ZERO'");
    return $pdo;
}

function tabellenAnlegen(PDO $db): void
{
    $ende = ') ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin';
    $uuid = SQL_TYP['uuid'];
    $db->exec("CREATE TABLE IF NOT EXISTS nutzer (id $uuid NOT NULL PRIMARY KEY,
        email VARCHAR(190) NOT NULL UNIQUE, passwort VARCHAR(255) NOT NULL $ende");
    $db->exec("CREATE TABLE IF NOT EXISTS sitzungen (schluessel CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
        nutzer $uuid NOT NULL, gueltig_bis DATETIME NOT NULL,
        CONSTRAINT sitzung_nutzer FOREIGN KEY (nutzer) REFERENCES nutzer (id) ON DELETE CASCADE $ende");
    $db->exec("CREATE TABLE IF NOT EXISTS fehlversuche (id BIGINT AUTO_INCREMENT PRIMARY KEY,
        adresse VARCHAR(64) NOT NULL, zeit DATETIME NOT NULL, KEY versuch (adresse, zeit) $ende");
    $db->exec("CREATE TABLE IF NOT EXISTS fotos (pfad VARCHAR(100) NOT NULL PRIMARY KEY,
        typ VARCHAR(20) NOT NULL, daten MEDIUMBLOB NOT NULL $ende");
    foreach (TABELLEN as $tabelle => $spalten) {
        $zeilen = [];
        foreach ($spalten as $name => $typ) {
            $vorgabe = VORGABEN["$tabelle.$name"] ?? (rtrim($typ, '!') === 'zeit' ? 'DEFAULT CURRENT_TIMESTAMP(6)' : '');
            $zeilen[] = "$name " . SQL_TYP[rtrim($typ, '!')] . (str_ends_with($typ, '!') ? ' NOT NULL ' : ' NULL ') . $vorgabe;
        }
        $db->exec("CREATE TABLE IF NOT EXISTS $tabelle (" . implode(', ', $zeilen) . ', ' . SCHLUESSEL[$tabelle] . $ende);
        // Spalten, die es in älteren Einrichtungen noch nicht gibt, nachträglich ergänzen.
        $vorhanden = array_column($db->query("SHOW COLUMNS FROM $tabelle")->fetchAll(PDO::FETCH_ASSOC), 'Field');
        foreach ($spalten as $name => $typ) {
            if (!in_array($name, $vorhanden, true) && !str_ends_with($typ, '!')) {
                $db->exec("ALTER TABLE $tabelle ADD COLUMN $name " . SQL_TYP[rtrim($typ, '!')] . ' NULL');
            }
        }
    }
}

function neueId(): string
{
    $b = random_bytes(16);
    $b[6] = chr(ord($b[6]) & 0x0f | 0x40);
    $b[8] = chr(ord($b[8]) & 0x3f | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
}

function passwortPruefen(string $passwort): void
{
    if (mb_strlen($passwort) < PASSWORT_MIN) {
        throw new Meldung('Das Passwort ist zu kurz (mindestens ' . PASSWORT_MIN . ' Zeichen).');
    }
    if (strlen($passwort) > 72) {
        throw new Meldung('Das Passwort ist zu lang (höchstens 72 Zeichen).');
    }
}

/** Legt das Konto an oder setzt sein Passwort neu. */
function kontoSpeichern(PDO $db, string $email, string $passwort): void
{
    $hash = password_hash($passwort, PASSWORD_DEFAULT);
    $db->prepare('INSERT INTO nutzer (id, email, passwort) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE passwort = ?')
        ->execute([neueId(), $email, $hash, $hash]);
    $db->prepare('DELETE s FROM sitzungen s JOIN nutzer n ON n.id = s.nutzer WHERE n.email = ?')->execute([$email]);
}

/** Verschlüsselt aufgerufen? Auf dem eigenen Rechner (localhost) geht es auch ohne. */
function istSicher(): bool
{
    return (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off')
        || ($_SERVER['SERVER_PORT'] ?? '') === '443'
        || strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}

function istLokal(): bool
{
    return in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true);
}
