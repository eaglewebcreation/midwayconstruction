<?php
/*
 * Midway Construction & Dirtwork: estimate form handler.
 * Emails each request from /contact to Pete. Spam checks: a hidden honeypot field,
 * a minimum fill time, and a limit of 5 sends per visitor per hour.
 * Answers JSON to the page's script, or sends the visitor back to /contact without it.
 */

const SEND_TO   = 'pete.midway@gmail.com';
// Hostinger only sends mail from a mailbox on the hosting account.
const SEND_FROM = 'talon@eaglewebcreation.com';
const FROM_NAME = 'Midway Construction website';

date_default_timezone_set('America/Denver');

$wantsJson = isset($_SERVER['HTTP_ACCEPT']) && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false;

function finish($ok, $code, $msg) {
    global $wantsJson;
    if ($wantsJson) {
        http_response_code($ok ? 200 : $code);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode(['ok' => $ok, 'message' => $msg]);
    } else {
        header('Location: /contact?' . ($ok ? 'sent=1' : 'error=1') . '#estimate', true, 303);
    }
    exit;
}

function clean($v, $max) {
    $v = is_string($v) ? trim($v) : '';
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v);
    return mb_substr($v, 0, $max, 'UTF-8');
}

function oneLine($v) {
    return trim(preg_replace('/[\r\n]+/', ' ', $v));
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Location: /contact#estimate', true, 303);
    exit;
}

// Honeypot: people never see this field, bots fill it in. Pretend it worked.
if (!empty($_POST['company'])) finish(true, 200, 'Thanks.');

// Filled in faster than a person could? Treat it as a bot. (t = ms on the page, set by the page script.)
$elapsed = isset($_POST['t']) && $_POST['t'] !== '' ? (int)$_POST['t'] : -1;
if ($elapsed >= 0 && $elapsed < 3000) finish(true, 200, 'Thanks.');

$name    = oneLine(clean($_POST['name'] ?? '', 100));
$phone   = oneLine(clean($_POST['phone'] ?? '', 40));
$email   = oneLine(clean($_POST['email'] ?? '', 150));
$where   = oneLine(clean($_POST['where'] ?? '', 200));
$when    = oneLine(clean($_POST['when'] ?? '', 60));
$message = clean($_POST['message'] ?? '', 4000);

$needLabels = [
    'excavation' => 'Excavation / dirtwork',
    'utilities'  => 'Water, sewer, utility trenching',
    'concrete'   => 'Foundation or concrete',
    'shop'       => 'Shop or building',
    'driveway'   => 'Road or driveway',
    'finish'     => 'Finish work',
    'trampoline' => 'In-ground trampoline',
];
$needs = [];
foreach ((array)($_POST['needs'] ?? []) as $n) {
    if (is_string($n) && isset($needLabels[$n])) $needs[] = $needLabels[$n];
}

if ($name === '' || $phone === '') finish(false, 422, 'Please add your name and phone number.');
if (!preg_match('/\d{3}.*\d{4}/', $phone)) finish(false, 422, 'Please check the phone number.');
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) finish(false, 422, 'Please check the email address, or leave it blank.');

// No more than 5 sends per visitor per hour.
$ip   = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$file = sys_get_temp_dir() . '/mcd-estimate-' . md5($ip);
$now  = time();
$hits = [];
if (is_readable($file)) {
    $hits = array_filter(array_map('intval', explode(',', (string)@file_get_contents($file))), function ($t) use ($now) { return $t > $now - 3600; });
}
if (count($hits) >= 5) finish(false, 429, 'Too many requests. Please call or text 307-254-0578.');
$hits[] = $now;
@file_put_contents($file, implode(',', $hits), LOCK_EX);

$lines = [
    'New estimate request from the website',
    '',
    'Name:   ' . $name,
    'Phone:  ' . $phone,
    'Email:  ' . ($email !== '' ? $email : '(none given)'),
    'Needs:  ' . ($needs ? implode(', ', $needs) : '(none ticked)'),
    'Where:  ' . ($where !== '' ? $where : '(not given)'),
    'When:   ' . ($when !== '' ? $when : '(not given)'),
    '',
    'About the job:',
    $message !== '' ? $message : '(nothing written)',
    '',
    '--',
    'Sent from the estimate form on ' . ($_SERVER['HTTP_HOST'] ?? 'the website') . ' on ' . date('M j, Y g:i A T') . '.',
    $email !== '' ? 'Hit reply to answer ' . $name . ' by email.' : 'No email given, so call or text ' . $phone . '.',
];
$body = implode("\r\n", $lines);

$subject = '=?UTF-8?B?' . base64_encode('Estimate request: ' . $name) . '?=';
$headers = [
    'From: =?UTF-8?B?' . base64_encode(FROM_NAME) . '?= <' . SEND_FROM . '>',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'X-Mailer: MCD-site',
];
if ($email !== '') $headers[] = 'Reply-To: =?UTF-8?B?' . base64_encode($name) . '?= <' . $email . '>';

$sent = @mail(SEND_TO, $subject, $body, implode("\r\n", $headers), '-f' . SEND_FROM);

if (!$sent) finish(false, 500, "Sorry, that didn't go through. Please call or text 307-254-0578.");
finish(true, 200, "Thanks, it's on its way to Pete. He'll get back to you soon.");
