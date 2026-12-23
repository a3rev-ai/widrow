<?php
/**
 * GET chat/config: the values the chat panel shows, read when the chat is opened, so a
 * page cached before the site was connected cannot show old ones (12.1.4); and the cached
 * assistant name and credit line dropped whenever the connection changes.
 *
 * Runs standalone (no WordPress bootstrap).
 *
 * @package widrow-ai/tests
 */

declare(strict_types=1);

require_once __DIR__ . '/wp-stubs.php';

// ── WP stubs ────────────────────────────────────────────────────────────
class WP_User {
	public $ID           = 7;
	public $display_name = 'Signed-in Person';
	public $first_name   = 'Signed-in Person';
}
class WP_REST_Request {
	private $body;
	public function __construct( array $body = array() ) { $this->body = $body; }
	public function get_json_params(): array { return $this->body; }
}
class WP_REST_Response {
	public $data;
	public $status;
	public $headers = array();
	public function __construct( $data = null, int $status = 200 ) {
		$this->data   = $data;
		$this->status = $status;
	}
	public function set_headers( array $headers ): void { $this->headers = $headers; }
}
class WP_Error {}
$routes  = array();
$actions = array();
$page    = array();
function register_rest_route( string $ns, string $route, array $args ): void { $GLOBALS['routes'][ $ns . $route ] = $args; }
function do_action( string $hook, ...$args ): void { $GLOBALS['actions'][] = $hook; }
function apply_filters( string $hook, $value ) { return $value; }
function wp_localize_script( string $handle, string $name, array $data ): void {
	$GLOBALS['page'] = $data;
	throw new RuntimeException( 'page values built' ); // Nothing the page adds after them is under test.
}
function wp_get_current_user(): WP_User { return new WP_User(); }
function is_user_logged_in(): bool { return true; }
function is_admin(): bool { return false; }
function current_user_can( string $cap ): bool { return true; }
function wp_verify_nonce( $nonce, $action = -1 ) { return 1; }
function wp_create_nonce( $action = -1 ): string { return 'a-nonce'; }
function wp_send_json_success( $data = null ): void { throw new RuntimeException( 'json_success' ); }
function delete_option( string $key ): bool {
	unset( $GLOBALS['_wp_test_options'][ $key ] );
	return true;
}
function add_action( ...$args ): void {}
function add_filter( ...$args ): void {}
function add_shortcode( ...$args ): void {}
function register_activation_hook( ...$args ): void {}
function register_deactivation_hook( ...$args ): void {}
function plugin_basename( string $file ): string { return basename( $file ); }
function wp_next_scheduled( ...$args ): int { return 1; }
function get_theme_mod( ...$args ) { return false; }
function wp_get_attachment_image_url( int $id, $size ) { return "https://site.example/$id-$size.png"; }
function rest_url( string $path = '' ): string { return 'https://site.example/wp-json/' . $path; }
function admin_url( string $path = '' ): string { return 'https://site.example/wp-admin/' . $path; }
function get_bloginfo( string $show = '' ): string { return 'Example Site'; }
function esc_attr( $t ): string { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function __( string $t, string $d = '' ): string { return $t; }
if ( ! defined( 'WIDROW_AI_PLUGIN_URL' ) ) {
	define( 'WIDROW_AI_PLUGIN_URL', 'https://site.example/wp-content/plugins/widrow-ai/' );
}
if ( ! defined( 'MINUTE_IN_SECONDS' ) ) {
	define( 'MINUTE_IN_SECONDS', 60 );
}

// Loads every class, and starts the plugin.
require_once WIDROW_AI_PLUGIN_DIR . 'includes/class-widrow-ai.php';

// ── Harness ─────────────────────────────────────────────────────────────
const IDENTITY = 'widrow_ai_customer_assistant_name';
const CREDIT   = array( 'text' => 'A credit', 'url' => 'https://example.com/' );
$pass = 0;
$fail = 0;

function check_same( $expected, $actual, string $label ): void {
	global $pass, $fail;
	if ( $expected === $actual ) {
		$pass++;
		return;
	}
	$fail++;
	echo "  FAIL: $label\n    expected: " . var_export( $expected, true ) . "\n    got:      " . var_export( $actual, true ) . "\n";
}

function site( ?array $identity ): void {
	_wp_test_reset_options();
	$GLOBALS['_wp_test_transients'] = array();
	$GLOBALS['actions']             = array();
	update_option( 'widrow_ai_display_name', 'Smith &amp; Example' );
	update_option( 'widrow_ai_logo_id', 5 );
	update_option( 'widrow_ai_chat_opening_message', 'Hello there' );
	update_option( 'widrow_ai_chat_escalation_pref_enabled', '1' );
	update_option( 'widrow_ai_chat_escalation_pref_options', "Phone\nEmail" );
	if ( $identity ) {
		Widrow_AI_Encryption::set_secret( 'widrow_ai_api_key', 'a-secret-key' );
		set_transient( IDENTITY, $identity );
	}
}

function answer(): WP_REST_Response {
	return call_user_func( $GLOBALS['routes']['a3-ai/v1/chat/config']['callback'], new WP_REST_Request() );
}

echo "[the route]\n";
Widrow_AI_Routes::register_rest_routes();
$route = $routes['a3-ai/v1/chat/config'] ?? null;
check_same( array( 'GET', '__return_true' ), array( $route['methods'] ?? null, $route['permission_callback'] ?? null ), 'a public GET' );

echo "[a connected site with a credit]\n";
site( array( 'name' => 'Joe', 'credit' => CREDIT ) );
$got = answer();
check_same( 200, $got->status, 'answers 200' );
check_same( array( 'Cache-Control' => 'no-store' ), $got->headers, 'no-store' );
check_same( array( 'litespeed_control_set_nocache' ), $actions, 'LiteSpeed Cache is told not to cache it' );
check_same( array( 'Joe', CREDIT, 'Smith & Example', 'Hello there' ), array( $got->data['assistantName'], $got->data['credit'], $got->data['displayName'], $got->data['openingMessage'] ), 'the current values, with entities decoded as WordPress decodes them for the page' );

// The whole list, so nothing joins a public answer unnoticed: no nonce, no user value, no
// secret, and nothing the launcher draws.
$keys = array_keys( $got->data );
sort( $keys );
check_same(
	array(
		'assistantName', 'complianceText', 'credit', 'displayName', 'escalationBusinessFields', 'escalationPrefOptions',
		'heroImageMobileUrl', 'heroImageUrl', 'logoMaxHeight', 'logoShow', 'logoUrl', 'openingMessage', 'privacyLinkLabel', 'privacyUrl',
		'welcomeChip1', 'welcomeChip1Intro', 'welcomeChip2', 'welcomeChip2Intro', 'welcomeChip3', 'welcomeChip3Intro',
	),
	$keys,
	'exactly these keys'
);
check_same( 0, preg_match( '/a-nonce|a-secret-key|Signed-in/', (string) json_encode( $got->data ) ), 'no nonce, secret or user value' );

echo "[the page carries the same values]\n";
try {
	Widrow_AI::instance()->enqueue_frontend_assets();
} catch ( RuntimeException $e ) {
	check_same( 'page values built', $e->getMessage(), 'the page builds its values' );
}
$on_page                = array_intersect_key( $page, $got->data );
$on_page['displayName'] = html_entity_decode( $on_page['displayName'], ENT_QUOTES, 'UTF-8' ); // wp_localize_script() does this.
check_same( array(), array_diff_key( $got->data, $page ), 'every value answered is one the page source carries' );
ksort( $on_page );
ksort( $got->data );
check_same( $on_page, $got->data, 'and is the same value' );

echo "[no credit; not connected]\n";
site( array( 'name' => 'Joe', 'credit' => null ) );
$got = answer()->data;
check_same( array( 'Joe', true, null ), array( $got['assistantName'], array_key_exists( 'credit', $got ), $got['credit'] ), 'no credit: an explicit null' );
site( array( 'name' => '', 'credit' => null ) );
$got = answer()->data;
check_same( array( false, false, 'Hello there' ), array( array_key_exists( 'assistantName', $got ), array_key_exists( 'credit', $got ), $got['openingMessage'] ), 'no answer from the service: the page keeps its name and credit' );
site( null );
$got = answer()->data;
check_same( array( '', true, null, 'Smith & Example' ), array( $got['assistantName'], array_key_exists( 'credit', $got ), $got['credit'], $got['displayName'] ), 'not connected: no name, null credit, the site\'s own branding' );
check_same( false, get_transient( IDENTITY ), 'not connected: no request was made (a fetch always writes the cache)' );

echo "[the cached name and credit go when the connection changes]\n";
$connection = array( 'api_key' => 'k', 'service_auth_secret' => 's', 'config_revision' => 2 );
$apply      = new ReflectionMethod( 'Widrow_AI_OAuth', 'apply_connection_config' );
$apply->setAccessible( true );
$_POST = array( 'nonce' => 'n', 'api_key' => 'k' );
foreach ( array(
	'connected'                => fn() => $apply->invoke( null, $connection ),
	'disconnected'             => fn() => Widrow_AI_OAuth::ajax_disconnect(),
	'a pushed connection'      => fn() => Widrow_AI_Connection_Config::receive_connection_config( new WP_REST_Request( $connection ) ),
	'a key entered by hand'    => fn() => Widrow_AI_Admin::ajax_save_manual_connection(),
) as $moment => $change ) {
	site( array( 'name' => 'Old', 'credit' => CREDIT ) );
	try {
		$change();
	} catch ( RuntimeException $e ) {
		check_same( 'json_success', $e->getMessage(), "$moment: succeeded" );
	}
	check_same( false, get_transient( IDENTITY ), "$moment: the old name and credit are dropped" );
}

echo "\n$pass passed, $fail failed\n";
exit( $fail > 0 ? 1 : 0 );
