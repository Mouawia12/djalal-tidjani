<?php
/* =========================================================
   China Cars — MySQL API + session login (XAMPP / server)
   - Auto-creates the database and table on first run.
   - Real auth: the app's login page posts the password here;
     a PHP session cookie then guards every data request.
   - Endpoints:
       POST   api.php  {action:"login",  password:"…"}  -> start session
       POST   api.php  {action:"logout"}                -> end session
       GET    api.php                                   -> { ok, deals:[…] }   (auth required)
       POST   api.php  {action:"upsert", deal:{…}}      -> save one            (auth required)
       POST   api.php  {action:"bulk",   deals:[…]}     -> save many           (auth required)
       DELETE api.php?id=<id>                           -> delete one          (auth required)
   ========================================================= */

session_start();
header("Content-Type: application/json; charset=utf-8");
header("X-Content-Type-Options: nosniff");
/* Served from the same domain as the front-end, so no CORS is needed. */

/* ---------- Defaults (XAMPP local) ---------- */
$DB_HOST = "127.0.0.1";
$DB_PORT = "3306";
$DB_USER = "root";
$DB_PASS = "";            // XAMPP default
$DB_NAME = "chinacars";
$AUTH_PASSWORD = "changeme";

/* ---------- Server overrides (kept OUT of git) ----------
   On the server, create an untracked file `config.local.php` next to this
   one to set the real values — a future `git pull` will never touch it:
       <?php
       $DB_HOST = "127.0.0.1"; $DB_USER = "chinacars_user";
       $DB_PASS = "…"; $DB_NAME = "chinacars";
       $AUTH_PASSWORD = "your-strong-password"; */
$cfg = __DIR__ . "/config.local.php";
if (is_file($cfg)) { include $cfg; }

function fail($msg, $code = 500) {
  http_response_code($code);
  echo json_encode(["ok" => false, "error" => $msg]);
  exit;
}
function requireAuth() {
  if (empty($_SESSION["ok"])) fail("auth", 401);
}

/* ---------- Handle auth actions before touching the DB ---------- */
$method = $_SERVER["REQUEST_METHOD"];
$body = null;
if ($method === "POST") {
  $body = json_decode(file_get_contents("php://input"), true);
  if (!is_array($body)) fail("bad_json", 400);
  $action = $body["action"] ?? "upsert";

  if ($action === "login") {
    $pw = (string)($body["password"] ?? "");
    if ($pw !== "" && hash_equals((string)$AUTH_PASSWORD, $pw)) {
      $_SESSION["ok"] = true;
      echo json_encode(["ok" => true]);
    } else {
      fail("bad_credentials", 401);
    }
    exit;
  }
  if ($action === "logout") {
    $_SESSION = [];
    session_destroy();
    echo json_encode(["ok" => true]);
    exit;
  }
}

/* ---------- Connect + provision DB/table ---------- */
try {
  $opts = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC];
  $pdo = new PDO("mysql:host=$DB_HOST;port=$DB_PORT;charset=utf8mb4", $DB_USER, $DB_PASS, $opts);
  $pdo->exec("CREATE DATABASE IF NOT EXISTS `$DB_NAME` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  $pdo->exec("USE `$DB_NAME`");
  $pdo->exec("
    CREATE TABLE IF NOT EXISTS deals (
      id           VARCHAR(64)  NOT NULL PRIMARY KEY,
      name         VARCHAR(255) NOT NULL DEFAULT '',
      car          VARCHAR(255) NOT NULL DEFAULT '',
      phone        VARCHAR(64)  NOT NULL DEFAULT '',
      status       VARCHAR(32)  NOT NULL DEFAULT 'delivered',
      order_date   DATE         NULL,
      arrival_date DATE         NULL,
      price_usd    DECIMAL(14,2) NOT NULL DEFAULT 0,
      ship_usd     DECIMAL(14,2) NOT NULL DEFAULT 0,
      rate         DECIMAL(14,4) NOT NULL DEFAULT 0,
      sell_dzd     DECIMAL(16,2) NOT NULL DEFAULT 0,
      paid_dzd     DECIMAL(16,2) NOT NULL DEFAULT 0,
      created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  ");
} catch (PDOException $e) {
  fail("db_connect: " . $e->getMessage());
}

/* ---------- Helpers: map between JS (camelCase) and DB (snake_case) ---------- */
function d($v) { $v = trim((string)$v); return $v === "" ? null : $v; }
function n($v) { return is_numeric($v) ? 0 + $v : 0; }

function rowToDeal($r) {
  return [
    "id"          => $r["id"],
    "name"        => $r["name"],
    "car"         => $r["car"],
    "phone"       => $r["phone"],
    "status"      => $r["status"],
    "orderDate"   => $r["order_date"]   ?? "",
    "arrivalDate" => $r["arrival_date"] ?? "",
    "priceUSD"    => 0 + $r["price_usd"],
    "shipUSD"     => 0 + $r["ship_usd"],
    "rate"        => 0 + $r["rate"],
    "sellDZD"     => 0 + $r["sell_dzd"],
    "paidDZD"     => 0 + $r["paid_dzd"],
  ];
}

function upsertDeal($pdo, $x) {
  $sql = "INSERT INTO deals
      (id, name, car, phone, status, order_date, arrival_date, price_usd, ship_usd, rate, sell_dzd, paid_dzd)
    VALUES
      (:id, :name, :car, :phone, :status, :order_date, :arrival_date, :price_usd, :ship_usd, :rate, :sell_dzd, :paid_dzd)
    ON DUPLICATE KEY UPDATE
      name=VALUES(name), car=VALUES(car), phone=VALUES(phone), status=VALUES(status),
      order_date=VALUES(order_date), arrival_date=VALUES(arrival_date),
      price_usd=VALUES(price_usd), ship_usd=VALUES(ship_usd), rate=VALUES(rate),
      sell_dzd=VALUES(sell_dzd), paid_dzd=VALUES(paid_dzd)";
  $st = $pdo->prepare($sql);
  $st->execute([
    ":id"           => (string)($x["id"] ?? ""),
    ":name"         => (string)($x["name"] ?? ""),
    ":car"          => (string)($x["car"] ?? ""),
    ":phone"        => (string)($x["phone"] ?? ""),
    ":status"       => (string)($x["status"] ?? "delivered"),
    ":order_date"   => d($x["orderDate"]   ?? ""),
    ":arrival_date" => d($x["arrivalDate"] ?? ""),
    ":price_usd"    => n($x["priceUSD"] ?? 0),
    ":ship_usd"     => n($x["shipUSD"]  ?? 0),
    ":rate"         => n($x["rate"]     ?? 0),
    ":sell_dzd"     => n($x["sellDZD"]  ?? 0),
    ":paid_dzd"     => n($x["paidDZD"]  ?? 0),
  ]);
}

/* ---------- Data router (all require a valid session) ---------- */
try {
  if ($method === "GET") {
    requireAuth();
    $rows = $pdo->query("SELECT * FROM deals ORDER BY created_at DESC, id DESC")->fetchAll();
    echo json_encode(["ok" => true, "deals" => array_map("rowToDeal", $rows)]);
    exit;
  }

  if ($method === "POST") {
    requireAuth();
    $action = $body["action"] ?? "upsert";
    if ($action === "upsert") {
      if (empty($body["deal"]["id"])) fail("missing_id", 400);
      upsertDeal($pdo, $body["deal"]);
      echo json_encode(["ok" => true]);
      exit;
    }
    if ($action === "bulk") {
      $list = $body["deals"] ?? [];
      if (!is_array($list)) fail("bad_deals", 400);
      $pdo->beginTransaction();
      foreach ($list as $x) { if (!empty($x["id"])) upsertDeal($pdo, $x); }
      $pdo->commit();
      echo json_encode(["ok" => true, "count" => count($list)]);
      exit;
    }
    fail("unknown_action", 400);
  }

  if ($method === "DELETE") {
    requireAuth();
    $id = $_GET["id"] ?? "";
    if ($id === "") fail("missing_id", 400);
    $st = $pdo->prepare("DELETE FROM deals WHERE id = :id");
    $st->execute([":id" => $id]);
    echo json_encode(["ok" => true]);
    exit;
  }

  fail("method_not_allowed", 405);
} catch (PDOException $e) {
  if ($pdo->inTransaction()) $pdo->rollBack();
  fail("db_query: " . $e->getMessage());
}
