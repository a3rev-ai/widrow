<?php
/**
 * Starting free from the Connection tab (12.1.3): the tab opens once after the
 * plugin is activated, opens first while the site is not connected and says a
 * business can start free; the button's link carries a token the site signs; after
 * connecting, one line says the website is being read and then that the assistant is
 * ready. Activating and connecting (12.1.9) each clear the site's page cache once.
 *
 * The activation handler, the settings page and the AJAX handler are the shipped
 * ones, under stubs; the service's answers are canned.
 *
 * Runs standalone (no WordPress bootstrap).
 *
 * @package widrow-ai/tests
 */

declare(strict_types=1);

// create_table() requires WordPress's upgrade.php; an empty one stands in.
define( 'ABSPATH', sys_get_temp_dir() . '/widrow-ai-start-free-' . getmypid() . '/' );
mkdir( ABSPATH . 'wp-admin/includes', 0700, true );
touch( ABSPATH . 'wp-admin/includes/upgrade.php' );
register_shutdown_function(
	function () {
		unlink( ABSPATH . 'wp-admin/includes/upgrade.php' );
		rmdir( ABSPATH . 'wp-admin/includes' );
		rmdir( ABSPATH . 'wp-admin' );
		rmdir( ABSPATH );
	}
);
define( 'MINUTE_IN_SECONDS', 60 );

require_once __DIR__ . '/wp-stubs.php';

// ── WP stubs ────────────────────────────────────────────────────────────
class Json_Sent extends RuntimeException {
	public $ok;
	public $data;
	public $status;
	public function __construct( bool $ok, $data, ?int $status ) {
		parent::__construct( 'json' );
		$this->ok     = $ok;
		$this->data   = $data;
		$this->status = $status;
	}
}
class Redirected extends RuntimeException {}
class WP_User {
	public $ID           = 1;
	public $display_name = 'Admin';
	public $first_name   = '';
	public $user_login     = 'admin';
	public $user_firstname = '';
	public $user_email     = 'admin@site.example';
	public $roles          = array( 'administrator' );
	public function __construct( int $id = 1 ) { $this->ID = $id; }
	public function has_cap( string $cap ): bool { return true; }
	public function exists(): bool { return true; }
}
class WP_Error {
	private $message;
	public function __construct( string $code = '', string $message = '' ) { $this->message = $message; }
	public function get_error_message(): string { return $this->message; }
}
class WP_REST_Request {
	private $params;
	public function __construct( array $params = array() ) { $this->params = $params; }
	public function get_param( string $key ) { return $this->params[ $key ] ?? null; }
	public function get_query_params(): array { return $this->params; }
}
class WP_REST_Response {
	public $location;
	public $data;
	public function __construct( $data = null, int $status = 200 ) { $this->data = $data; }
	public function set_headers( array $headers ): void {}
	public function header( string $name, string $value ): void { $this->location = $value; }
}
$wpdb = new class() {
	public $prefix  = 'wp_';
	public $options = 'wp_options';
	public function __call( string $name, array $args ) { return in_array( $name, array( 'get_col', 'get_results' ), true ) ? array() : ''; }
	public function __get( string $name ) { return 'wp_' . $name; }
};
function dbDelta( $sql ): array { return array(); }
function wp_get_current_user(): WP_User { return new WP_User(); }
function get_user_by( string $field, $value ): WP_User { return new WP_User(); }
function get_users( array $args = array() ): array { return array( 1 ); }
function current_user_can( string $cap ): bool { return $GLOBALS['can'] && 'widrow_admin_access' === $cap; }
function wp_create_nonce( $action = -1 ): string { return "nonce:$action"; }
function wp_verify_nonce( $nonce, $action = -1 ) { return "nonce:$action" === $nonce ? 1 : false; }
function wp_send_json_success( $data = null, $status = null ): void { throw new Json_Sent( true, $data, $status ); }
function wp_send_json_error( $data = null, $status = null ): void { throw new Json_Sent( false, $data, $status ); }
function wp_safe_redirect( string $url ): bool { throw new Redirected( $url ); }
function wp_doing_ajax(): bool { return $GLOBALS['ajax']; }
function is_network_admin(): bool { return $GLOBALS['network']; }
function delete_option( string $key ): bool {
	unset( $GLOBALS['_wp_test_options'][ $key ] );
	return true;
}
function get_site_option( string $key, $default = false ) { return $default; }
function delete_site_option( string $key ): bool { return true; }
function add_action( string $hook, $callback, ...$rest ): void { $GLOBALS['hooks'][ $hook ][] = $callback; }
function has_action( string $hook ): bool { return ! empty( $GLOBALS['hooks'][ $hook ] ); }
function do_action( string $hook, ...$args ): void {
	foreach ( $GLOBALS['hooks'][ $hook ] ?? array() as $callback ) {
		$callback( ...$args );
	}
}
function add_filter( ...$args ): void {}
function apply_filters( string $hook, $value ) { return $value; }
function add_shortcode( ...$args ): void {}
function register_activation_hook( ...$args ): void {}
function register_deactivation_hook( ...$args ): void {}
function plugin_basename( string $file ): string { return basename( $file ); }
function wp_next_scheduled( ...$args ): int { return 1; }
function wp_unschedule_hook( string $hook ): int { return 0; }
function _get_cron_array(): array { return array(); }
function wp_load_alloptions( bool $force = false ): array { return array(); }
function wp_cache_flush(): bool { return true; }
function wp_get_global_styles( ...$args ): array { return array(); }
function wp_get_theme(): object {
	return new class() {
		public function get( string $key ): string { return ''; }
	};
}
function get_stylesheet_directory(): string { return ABSPATH; }
function wp_enqueue_style( ...$args ): void {}
function wp_enqueue_script( ...$args ): void {}
function wp_enqueue_media( ...$args ): void {}
function wp_localize_script( ...$args ): void {}
function is_wp_error( $thing ): bool { return $thing instanceof WP_Error; }
function wp_remote_get( string $url, array $args = array() ) {
	if ( ! str_contains( $url, '/api/wp-sync/' ) ) {
		return new WP_Error();
	}
	$GLOBALS['asked'][] = array( $url, $args );
	return $GLOBALS['engine'];
}
function wp_remote_post( string $url, array $args = array() ) { return $GLOBALS['exchange']; }
function wp_validate_auth_cookie( string $cookie = '', string $scheme = '' ) { return 1; }
function get_userdata( int $id ): WP_User { return new WP_User( $id ); }
function is_multisite(): bool { return $GLOBALS['multisite']; }
function get_current_blog_id(): int { return 3; }
function wp_remote_retrieve_response_code( $r ) { return is_array( $r ) ? $r['code'] : ''; }
function wp_remote_retrieve_body( $r ): string { return is_array( $r ) ? $r['body'] : ''; }
function get_post_type_object( string $type ) {
	$names = array(
		'page'    => array( 'Pages', 'Page' ),
		'product' => array( 'Products', 'Product' ),
		'post'    => array( 'Posts', 'Post' ),
		'faq'     => array( 'FAQs', 'FAQ' ),
		'case'    => array( 'Case Studies', 'Case Study' ),
		'woo'     => array( 'WooCommerce Products', 'WooCommerce Product' ),
	);
	return isset( $names[ $type ] ) ? (object) array( 'labels' => (object) array( 'name' => $names[ $type ][0], 'singular_name' => $names[ $type ][1] ) ) : null;
}
function get_site_url(): string { return 'https://test.example.com/wp'; } // Not home_url(): WordPress in its own folder.
function rest_url( string $path = '' ): string { return 'https://site.example/wp-json/' . $path; }
function admin_url( string $path = '' ): string { return 'https://site.example/wp-admin/' . $path; }
function add_query_arg( array $args, string $url ): string {
	$parts = explode( '#', $url, 2 );
	return $parts[0] . '&' . http_build_query( $args ) . ( isset( $parts[1] ) ? '#' . $parts[1] : '' );
}
function get_bloginfo( string $show = '' ): string { return 'Example Site'; }
function date_i18n( ...$args ): string { return 'a date'; }
function wp_date( ...$args ): string { return 'a date'; }
function checked( $a, $b = true, $echo = true ): void {}
function selected( $a, $b = true, $echo = true ): void {}
function __( string $t, string $d = '' ): string { return $t; }
function _n( string $one, string $many, int $n, string $d = '' ): string { return 1 === $n ? $one : $many; }
function esc_html( $t ): string { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_attr( $t ): string { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_textarea( $t ): string { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_url( $t ): string { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_html__( string $t, string $d = '' ): string { return esc_html( $t ); }
function esc_attr__( string $t, string $d = '' ): string { return esc_attr( $t ); }
function esc_html_e( string $t, string $d = '' ): void { echo esc_html( $t ); }
function esc_attr_e( string $t, string $d = '' ): void { echo esc_attr( $t ); }

$can     = true;
$ajax    = false;
$network = false;
$hooks   = array();
$asked   = array();
$engine  = null;

// Loads every class, and starts the plugin.
require_once WIDROW_AI_PLUGIN_DIR . 'includes/class-widrow-ai.php';

// ── Harness ─────────────────────────────────────────────────────────────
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

function site( bool $connected ): void {
	_wp_test_reset_options();
	$GLOBALS['_wp_test_transients']   = array();
	$GLOBALS['_wp_test_current_user'] = (object) array( 'ID' => 1 );
	$GLOBALS['can']                   = true;
	$GLOBALS['ajax']                  = false;
	$GLOBALS['network']               = false;
	$_GET  = array();
	$_POST = array();
	if ( $connected ) {
		update_option( 'widrow_ai_staff_ai_api_url', 'https://engine.test' );
		update_option( 'widrow_ai_conn_config_revision', 1 );
		Widrow_AI_Encryption::set_secret( 'widrow_ai_api_key', 'site-key' );
		set_transient( 'widrow_ai_customer_assistant_name', array( 'name' => 'Ada', 'credit' => null ) );
	}
}

/** As WordPress does it: the plugin's own activation hook, the plugin recorded as active, then `activated_plugin`. */
function activate( string $page = 'plugins.php', string $action = 'activate' ): void {
	$GLOBALS['pagenow'] = $page;
	$_REQUEST           = array( 'action' => $action );
	Widrow_AI::on_activate();
	$GLOBALS['cleared_before_active'] = $GLOBALS['cleared'] ?? array();
	do_action( 'activated_plugin', 'widrow-ai/widrow-ai.php', false );
	unset( $GLOBALS['hooks']['activated_plugin'] ); // The request ends.
	$_REQUEST = array();
}

/** Where the next admin page load is sent, or null when it is left alone. */
function next_page(): ?string {
	foreach ( $GLOBALS['hooks']['admin_init'] as $callback ) {
		if ( is_array( $callback ) && 'Widrow_AI' === $callback[0] && 'maybe_upgrade' !== $callback[1] ) {
			try {
				$callback();
			} catch ( Redirected $e ) {
				return $e->getMessage();
			}
		}
	}
	return null;
}

/** The parameters of the link the Connection tab's button opens. */
function start_link(): array {
	$_POST = array( 'nonce' => 'nonce:widrow_ai_oauth_start' );
	try {
		Widrow_AI_OAuth::ajax_start_oauth();
	} catch ( Json_Sent $sent ) {
		parse_str( (string) parse_url( $sent->data['redirect_url'], PHP_URL_QUERY ), $params );
		return $params;
	}
	throw new LogicException( 'no answer' );
}

// This file runs itself again with PHP's OpenSSL functions off (see "the start link").
if ( 'without-openssl' === ( $argv[1] ?? '' ) ) {
	site( false );
	$links = array( array_keys( start_link() ) );
	update_option( WIDROW_AI_OPTION_KEYS, array( 'private' => 'held', 'public' => 'held', 'kid' => 'held' ) );
	$links[] = array_keys( start_link() );
	echo json_encode( $links );
	exit( 0 );
}

$tab = 'https://site.example/wp-admin/admin.php?page=widrow-ai#connection';

echo "[after activation]\n";
site( false );
activate();
check_same( $tab, next_page(), 'one plugin activated from the Plugins list: the Connection tab opens' );
check_same( null, next_page(), 'once only' );

foreach ( array( 'bulk' => array( 'plugins.php', 'activate-selected' ), 'AJAX' => array( 'admin-ajax.php', 'activate-plugin' ), 'REST or WP-CLI' => array( 'index.php', '' ) ) as $how => $request ) {
	site( false );
	activate( ...$request );
	check_same( null, next_page(), "activated by $how: no redirect" );
}

site( false );
$network = true;
activate();
$network = false;
check_same( null, next_page(), 'network activation: no redirect' );

site( false );
activate();
$network = true;
check_same( null, next_page(), 'the next page is in the network admin: no redirect' );

site( false );
activate();
$ajax = true;
check_same( null, next_page(), 'an AJAX request in between is left alone' );
$ajax = false;
$_wp_test_current_user = (object) array( 'ID' => 2 );
check_same( null, next_page(), "another person's page load is left alone" );
$_wp_test_current_user = (object) array( 'ID' => 1 );
check_same( $tab, next_page(), 'and the person who activated still arrives' );

site( false );
activate();
$can = false;
check_same( null, next_page(), 'a person who may not manage the plugin: no redirect' );
$can = true;
check_same( null, next_page(), 'nor later' );

site( false );
activate();
$_GET = array( 'error' => 'true', 'charsout' => '12' );
check_same( null, next_page(), "WordPress's own warning about the activation stays on screen: no redirect" );
$_GET = array();
check_same( null, next_page(), 'nor after it' );

site( true );
activate();
check_same( null, next_page(), 'a site already connected: no redirect' );

// ── The Connection tab ──────────────────────────────────────────────────
function settings_page(): string {
	ob_start();
	Widrow_AI_Admin::render_settings_page();
	return (string) ob_get_clean();
}
function selected_tab( string $page ): ?string {
	return preg_match_all( '/id="tab-([a-z-]+)"[^>]*aria-selected="true"/s', $page, $m ) === 1 ? $m[1][0] : null;
}
/** The card's heading, text and button. */
function card( string $page ): array {
	preg_match( '/widrow-ai-oauth-connect-box">\s*<h3>(.*?)<\/h3>\s*<p class="description">(.*?)<\/p>.*?<button[^>]*>(.*?)<\/button>/s', $page, $m );
	return array_map( 'trim', array_slice( $m, 1 ) );
}

echo "[the Connection tab]\n";
site( false );
$page = settings_page();
check_same( 'connection', selected_tab( $page ), 'not connected: Connection is the tab marked open' );
check_same(
	array(
		'Start free',
		'Put Customer Chat on this website, answering your visitors from your own content. It is free to start: nothing to pay and no card. Starting free is not available in every country yet. If your business already has a Widrow account, the same button connects this site to it.',
		'Start free or connect',
	),
	card( $page ),
	'not connected: the card says a business can start free'
);
check_same( false, strpos( $page, 'widrow-ai-read-status' ), 'not connected: no status line' );
check_same( false, strpos( strip_tags( $page ), 'DEFHO' ), 'not connected: nothing on the page reads "DEFHO"' );
check_same( 0, preg_match( '/\bDEF\b/', strip_tags( $page ) ), 'not connected: nor "DEF"' );

site( true );
$page = settings_page();
check_same( 'branding', selected_tab( $page ), 'connected: Branding is the tab marked open' );
check_same( 1, preg_match( '/widrow-ai-conn-label">Connected<.*id="widrow-ai-read-status"[^>]*><\/div>.*id="widrow-ai-test-connection"/s', $page ), 'connected: an empty status line under "Connected"' );

set_transient( Widrow_AI_Encryption::TRANSIENT_ENCRYPTION_ERROR, 1 );
$page = settings_page();
check_same( array( 'Reconnect to Widrow', 'Reconnect to Widrow' ), array( card( $page )[0], card( $page )[2] ), 'credentials error: the card says Reconnect to Widrow' );
check_same( false, strpos( strip_tags( $page ), 'DEFHO' ), 'credentials error: nothing on the page reads "DEFHO"' );
check_same( 0, preg_match( '/\bDEF\b/', strip_tags( $page ) ), 'credentials error: nor "DEF"' );
check_same( false, strpos( $page, 'widrow-ai-read-status' ), 'credentials error: no status line' );

$_GET = array( 'def_oauth' => 'success' );
ob_start();
Widrow_AI_Admin::maybe_show_oauth_notice();
check_same( 'Connected to Widrow.', trim( strip_tags( (string) ob_get_clean() ) ), 'the notice after connecting' );

$oauth = file_get_contents( WIDROW_AI_PLUGIN_DIR . 'includes/class-widrow-ai-oauth.php' );
check_same( 1, preg_match_all( "/admin_url\( 'admin\.php\?page=widrow-ai#connection' \)/", $oauth ), 'the return address opens the Connection tab' );
check_same( 0, preg_match_all( "/admin\.php\?page=widrow-ai'/", $oauth ), 'and no return address is without it' );

// ── The start link ──────────────────────────────────────────────────────
function token_part( string $token, int $index ): array {
	return json_decode( base64_decode( strtr( explode( '.', $token )[ $index ], '-_', '+/' ) ), true );
}

echo "[the start link]\n";
site( false );
_wp_test_seed_rsa_keys();
$token = start_link()['start_token'] ?? '';
check_same( 3, count( explode( '.', $token ) ), 'the link carries a start token' );
if ( '' !== $token ) {
	list( $head, $body, $signature ) = explode( '.', $token );
	$jwk    = Widrow_AI_Tools::rest_get_jwks()->data['keys'][0];
	$to_pem = new ReflectionMethod( 'Widrow_AI_JWT', 'jwk_to_pem' );
	$to_pem->setAccessible( true );
	check_same( 1, openssl_verify( "$head.$body", base64_decode( strtr( $signature, '-_', '+/' ) ), $to_pem->invoke( null, $jwk ), OPENSSL_ALGO_SHA256 ), 'it verifies against the published key' );

	$chat = Widrow_AI_Tools::rest_issue_context_token()->data['token'];
	check_same( array( 'alg' => 'RS256', 'typ' => 'JWT', 'kid' => $jwk['kid'] ), token_part( $token, 0 ), 'its header names the published key' );
	check_same( token_part( $chat, 0 ), token_part( $token, 0 ), "and is the chat token's header" );

	$claims = token_part( $token, 1 );
	check_same( array( 'iss', 'aud', 'iat', 'exp' ), array_keys( $claims ), 'four claims and nothing else' );
	check_same( array( token_part( $chat, 1 )['iss'], 'widrow-start' ), array( $claims['iss'], $claims['aud'] ), "the site's address as the chat token writes it, and its own audience" );
	check_same( true, abs( time() - $claims['iat'] ) <= 5, 'issued now' );
	check_same( 1800, $claims['exp'] - $claims['iat'], 'good for 30 minutes' );
	check_same( WIDROW_AI_AUDIENCE, token_part( $chat, 1 )['aud'], "a chat token's audience is another" );
}

$as_before = array( 'response_type', 'client_id', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method' );
update_option( WIDROW_AI_OPTION_KEYS, array( 'private' => 'damaged', 'public' => 'damaged', 'kid' => 'x' ) );
check_same( $as_before, array_keys( start_link() ), 'a key that cannot sign: the link is built without the token' );

$off = 'openssl_pkey_new,openssl_pkey_get_private,openssl_sign';
exec( escapeshellarg( PHP_BINARY ) . " -d disable_functions=$off " . escapeshellarg( __FILE__ ) . ' without-openssl 2>&1', $output );
check_same( json_encode( array( $as_before, $as_before ) ), implode( "\n", $output ), 'no OpenSSL, with and without a key held: the same, and no error' );

// ── The status line ─────────────────────────────────────────────────────
function ask( array $post = array() ): Json_Sent {
	$_POST = $post + array( 'nonce' => 'nonce:widrow_ai_test_connection' );
	try {
		Widrow_AI_Admin::ajax_read_status();
	} catch ( Json_Sent $sent ) {
		return $sent;
	}
	throw new LogicException( 'no answer' );
}
function answers( $body, int $code = 200 ): void {
	$GLOBALS['engine'] = array( 'code' => $code, 'body' => is_string( $body ) ? $body : json_encode( $body ) );
}
function status( string $state, int $done = 0, array $by_type = array() ): array {
	return array( 'state' => $state, 'items_done' => $done, 'items_by_type' => $by_type );
}

echo "[the status line]\n";
site( true );
$portal = 'https://defho.ai/t/shop';
$see    = "If you cannot see Ada on your website, clear your website's cache.";
$open   = '[Open your website](https://test.example.com)';
update_option( Widrow_AI_OAuth::OPTION_TENANT_PORTAL_URL, $portal );

/** A line as it reads, its link as [words](address). */
function reads( ?array $line ): ?string {
	return null === $line ? null : $line['before'] . ( isset( $line['link'] ) ? "[{$line['link']}]({$line['url']}){$line['after']}" : '' );
}

$img = '<img src=x onerror=alert(1)>';
foreach ( array(
	array( status( 'reading' ), false, true, 'Reading your website…' ),
	array( status( 'reading', 1 ), false, true, 'Reading your website… 1 item so far.' ),
	array( status( 'reading', 12 ), false, true, 'Reading your website… 12 items so far.' ),
	array( status( 'ready', 47, array( 'page' => 12, 'product' => 30, 'post' => 5 ) ), false, false, "Your website has been read: 12 pages, 30 products and 5 posts. Ada is ready to answer your visitors. $see $open" ),
	array( status( 'ready', 32, array( 'page' => 1, 'product' => 30, 'post' => 1 ) ), false, false, "Your website has been read: 1 page, 30 products and 1 post. Ada is ready to answer your visitors. $see $open" ),
	array( status( 'ready', 9, array( 'woo' => 4, 'case' => 3, 'faq' => 2 ) ), false, false, "Your website has been read: 4 WooCommerce products, 3 case studies and 2 FAQs. Ada is ready to answer your visitors. $see $open" ),
	array( status( 'ready', 5, array( 'page' => 0, 'post' => 5 ) ), false, false, "Your website has been read: 5 posts. Ada is ready to answer your visitors. $see $open" ),
	array( status( 'ready', 9, array( 'faq' => 4, 'case' => 3, $img => 2 ) ), false, false, "Your website has been read: 4 FAQs, 3 case studies and 2 $img. Ada is ready to answer your visitors. $see $open" ),
	array( status( 'ready', 0, array( 'page' => 0 ) ), false, false, "Your website has been read. Ada is ready to answer your visitors. $see $open" ),
	array( status( 'failed' ), true, false, "Your website has not been fully read. Open your [Tenant Portal]($portal) to see what went wrong and start it again." ),
	array( status( 'none' ), true, true, 'Starting to read your website…' ),
	array( status( 'none' ), false, false, "Your website has not been read yet. You can start it in your [Tenant Portal]($portal)." ),
) as list( $answer, $arrived, $again, $text ) ) {
	answers( $answer );
	$sent  = ask( $arrived ? array( 'arrived' => '1' ) : array() );
	$label = json_encode( $answer ) . ( $arrived ? ' just arrived' : '' );
	check_same( array( true, $text ), array( $sent->ok, reads( $sent->data ) ), $label );
	check_same(
		$again ? array( $answer['items_done'], "Your website is still being read. You can check its progress in your [Tenant Portal]($portal)." ) : array( null, null ),
		array( $sent->data['done'] ?? null, reads( $sent->data['stalled'] ?? null ) ),
		"$label: " . ( $again ? 'asked again, with the count and the line for one that stops moving' : 'not asked again' )
	);
}

check_same( 'https://engine.test/api/wp-sync/status', $asked[0][0], 'the service is asked at its status route' );
check_same( 'site-key', $asked[0][1]['headers']['X-DEF-API-Key'], "with the site's key" );

set_transient( 'widrow_ai_customer_assistant_name', array( 'name' => '', 'credit' => null ) );
answers( '{"state":"ready"}' );
check_same( "Your website has been read. Your assistant is ready to answer your visitors. If you cannot see your assistant on your website, clear your website's cache. $open", reads( ask()->data ), 'no name held and no counts sent' );

foreach ( array( 404, 401, 500 ) as $code ) {
	answers( status( 'ready' ), $code );
	check_same( array( false, null ), array( ask()->ok, ask()->data ), "the service answers $code: no line" );
}
foreach ( array( 'not json', '"ready"', '{}', '{"state":"other"}', '{"state":["ready"]}' ) as $body ) {
	answers( $body );
	check_same( array( false, null ), array( ask()->ok, ask()->data ), "an answer it cannot read ($body): no line" );
}
$engine = new WP_Error();
check_same( false, ask()->ok, 'the service cannot be reached: no line' );

echo "[who may ask]\n";
answers( status( 'ready' ) );
$asked = array();
check_same( array( false, 403 ), array( ask( array( 'nonce' => 'wrong' ) )->ok, ask( array( 'nonce' => 'wrong' ) )->status ), 'a wrong nonce is refused' );
$can = false;
check_same( array( false, 403 ), array( ask()->ok, ask()->status ), 'a person without access is refused' );
site( false );
check_same( array( false, null ), array( ask()->ok, ask()->data ), 'a site that is not connected: no line' );
check_same( array(), $asked, 'and the service is asked nothing in any of these' );

// ── The page cache ──────────────────────────────────────────────────────
/** Starts and completes a connection; the outcome the browser is sent back with. */
function connect( int $code = 200 ): string {
	$GLOBALS['exchange'] = array(
		'code' => $code,
		'body' => json_encode( array( 'api_key' => 'k', 'service_auth_secret' => 's', 'config_revision' => 1 ) ),
	);
	$state = start_link()['state'];
	$sent  = Widrow_AI_OAuth::handle_callback( new WP_REST_Request( array( 'code' => 'c', 'state' => $state ) ) );
	parse_str( (string) parse_url( $sent->location, PHP_URL_QUERY ), $query );
	return $query['def_oauth'];
}
/** What was cleared while $do ran, sorted. */
function cleared( callable $do ): array {
	$GLOBALS['cleared'] = array();
	$do();
	sort( $GLOBALS['cleared'] );
	return $GLOBALS['cleared'];
}

echo "[the page cache]\n";
site( false );
check_same( array(), cleared( fn() => check_same( 'success', connect(), 'no cache plugin: the site connects' ) ), 'and nothing is called' );

$broken    = false;
$multisite = false;
if ( true ) { // Declared here and not earlier: until now no cache plugin was present.
	function rocket_clean_domain(): void {
		$GLOBALS['cleared'][] = 'function';
		if ( $GLOBALS['broken'] ) {
			echo 'Warning: output from a cache plugin';
			throw new Error( 'a cache plugin failed' );
		}
	}
	function wp_cache_clear_cache( $blog_id = 0 ): void { $GLOBALS['cleared'][] = "site $blog_id"; }
	class comet_cache {
		public static function clear(): void { $GLOBALS['cleared'][] = 'class'; }
	}
}
add_action( 'litespeed_purge_all', function () { $GLOBALS['cleared'][] = 'action'; } );
$each_once = array( 'action', 'class', 'function', 'site 0' );

site( false );
check_same( $each_once, cleared( fn() => check_same( 'success', connect(), 'cache plugins present: the site connects' ) ), 'and each is told to clear once' );
check_same( $each_once, cleared( fn() => connect() ), 'connecting again clears again, once' );
check_same( array(), cleared( fn() => check_same( 'error', connect( 400 ), 'a connection the service refuses' ) ), 'clears nothing' );
$store = new ReflectionMethod( 'Widrow_AI_OAuth', 'apply_connection_config' );
$store->setAccessible( true );
check_same( array(), cleared( fn() => $store->invoke( null, array( 'api_key' => 'k', 'service_auth_secret' => 's', 'config_revision' => 1 ) ) ), 'the clear runs after the connection step has returned, not in it' );
$multisite = true;
check_same( array( 'action', 'class', 'function', 'site 3' ), cleared( fn() => connect() ), 'on a multisite network WP Super Cache clears this site, not every site' );
$multisite = false;

$broken = true;
site( false );
ob_start();
$told    = cleared( function () use ( &$outcome ) { $outcome = connect(); } );
$printed = ob_get_clean();
check_same( array( 'success', $each_once ), array( $outcome, $told ), 'a cache plugin that throws: the site still connects, and the others are still told' );
check_same( '', $printed, 'and what it printed goes nowhere' );
check_same( true, Widrow_AI_OAuth::is_oauth_connected(), 'and the connection is held' );
$broken = false;

// The chat's files are on every page from the activation, connected or not.
site( false );
check_same( $each_once, cleared( fn() => activate() ), 'activating the plugin clears once' );
check_same( array(), $cleared_before_active, 'and not before WordPress has recorded the plugin as active' );

site( true );
check_same( array(), cleared( function () { next_page(); settings_page(); } ), 'an admin page load clears nothing' );

echo "\n$pass passed, $fail failed\n";
exit( $fail > 0 ? 1 : 0 );
