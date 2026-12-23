<?php
/**
 * A contact email set through the Setup Assistant takes effect, and "Open Tenant
 * Portal" opens the site's own portal (12.1.2).
 *
 * The settings page is RENDERED (its real template, under stubs), so the address
 * in the Contact Form tab and the button's link are what a site admin sees.
 *
 * Runs standalone (no WordPress bootstrap).
 *
 * @package widrow-ai/tests
 */

declare(strict_types=1);

require_once __DIR__ . '/wp-stubs.php';

// ── WP stubs ────────────────────────────────────────────────────────────
class WP_User {
	public $ID           = 1;
	public $display_name = 'Admin';
	public $first_name   = '';
	public function __construct( int $id = 1 ) { $this->ID = $id; }
	public function exists(): bool { return true; }
	public function has_cap( string $cap ): bool { return true; }
}
class WP_REST_Request {
	private $params;
	private $body;
	public function __construct( array $params, array $body = array() ) {
		$this->params = $params;
		$this->body   = $body;
	}
	public function get_param( string $key ) { return $this->params[ $key ] ?? null; }
	public function get_json_params(): array { return $this->body; }
	public function get_header( string $key ) { return null; }
}
class WP_REST_Response {
	private $data;
	private $status;
	public function __construct( $data = null, int $status = 200 ) {
		$this->data   = $data;
		$this->status = $status;
	}
	public function get_data() { return $this->data; }
	public function get_status(): int { return $this->status; }
}
function wp_get_current_user(): WP_User { return new WP_User(); }
function get_user_by( string $field, $value ): WP_User { return new WP_User( (int) $value ); }
function get_users( array $args = array() ): array { return array(); }
function is_user_logged_in(): bool { return true; }
function current_user_can( string $cap ): bool { return true; }
function wp_verify_nonce( $nonce, $action = -1 ) { return 1; }
function wp_create_nonce( $action = -1 ): string { return 'nonce'; }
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
function wp_enqueue_style( ...$args ): void {}
function wp_enqueue_script( ...$args ): void {}
function wp_enqueue_media( ...$args ): void {}
function wp_localize_script( ...$args ): void {}
class WP_Error {}
function is_wp_error( $thing ): bool { return $thing instanceof WP_Error; }
function wp_remote_get( ...$args ): WP_Error { return new WP_Error(); }
function rest_url( string $path = '' ): string { return 'https://site.example/wp-json/' . $path; }
function admin_url( string $path = '' ): string { return 'https://site.example/wp-admin/' . $path; }
function get_bloginfo( string $show = '' ): string { return 'Example Site'; }
function date_i18n( ...$args ): string { return 'a date'; }
function wp_date( ...$args ): string { return 'a date'; }
function checked( $a, $b = true, $echo = true ): void {}
function selected( $a, $b = true, $echo = true ): void {}
function __( string $t, string $d = '' ): string { return $t; }
function esc_html( $t ): string { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_attr( $t ): string { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_textarea( $t ): string { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_url( $t ): string { return htmlspecialchars( (string) $t, ENT_QUOTES ); }
function esc_html__( string $t, string $d = '' ): string { return esc_html( $t ); }
function esc_attr__( string $t, string $d = '' ): string { return esc_attr( $t ); }
function esc_html_e( string $t, string $d = '' ): void { echo esc_html( $t ); }
function esc_attr_e( string $t, string $d = '' ): void { echo esc_attr( $t ); }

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

function fresh_site(): void {
	_wp_test_reset_options();
	$GLOBALS['_wp_test_transients'] = array();
	update_option( 'admin_email', 'admin@site.example' );
}

function settings_page(): string {
	ob_start();
	Widrow_AI_Admin::render_settings_page();
	return (string) ob_get_clean();
}

/** The address the Contact Form tab shows for a channel. */
function tab_shows( string $channel ): ?string {
	return preg_match( '/<input[^>]*id="[^"]*escalation[_-]' . $channel . '"[^>]*>/s', settings_page(), $m )
		&& preg_match( '/value="([^"]*)"/', $m[0], $v ) ? $v[1] : null;
}

/** Where a contact request on a channel is addressed. */
function requests_go_to( string $channel ): array {
	return Widrow_AI_Escalation::get_escalation_settings( new WP_REST_Request( array( 'channel' => $channel ) ) )->get_data()['to'];
}

function assistant_reads( string $channel ) {
	$request = new WP_REST_Request( array( 'key' => "widrow_ai_escalation_$channel" ) );
	return ( new Widrow_AI_Admin_API() )->rest_get_setting( $request )->get_data()['data']['value'];
}

function assistant_saves( string $channel, string $email ): int {
	$request = new WP_REST_Request( array( 'key' => "widrow_ai_escalation_$channel" ), array( 'value' => $email ) );
	return ( new Widrow_AI_Admin_API() )->rest_update_setting( $request )->get_status();
}

function contact_email_check_passes(): bool {
	return ( new Widrow_AI_Admin_API() )->rest_get_status( new WP_REST_Request( array() ) )->get_data()['data']['checkpoints']['escalation']['passed'];
}

/** The link on the Connection tab's "Open Tenant Portal" button. */
function portal_button(): ?string {
	return preg_match( '/<a href="([^"]*)"[^>]*>\s*Open Tenant Portal/', settings_page(), $m ) ? $m[1] : null;
}

function connect( array $extra ): void {
	$apply = new ReflectionMethod( 'Widrow_AI_OAuth', 'apply_connection_config' );
	$apply->setAccessible( true );
	$apply->invoke( null, array( 'api_key' => 'k', 'service_auth_secret' => 's', 'config_revision' => 1 ) + $extra );
}

foreach ( array( 'customer', 'setup_assistant' ) as $channel ) {
	$option = "widrow_ai_escalation_$channel";
	echo "[$channel]\n";

	// ── 1. An address the assistant saves takes effect ──────────────────
	fresh_site();
	Widrow_AI_Escalation::save_channel_settings( $channel, array( 'to' => 'old@site.example', 'cc' => 'cc@site.example', 'bcc' => 'bcc@site.example', 'include_transcript' => true ) );
	$before = get_option( $option );
	check_same( 200, assistant_saves( $channel, 'owner@site.example' ), '1. the save is accepted' );
	check_same( 'owner@site.example', tab_shows( $channel ), '1. the Contact Form tab shows the saved address' );
	check_same( array( 'owner@site.example' ), requests_go_to( $channel ), '1. contact requests go to the saved address' );
	check_same( array_merge( $before, array( 'to' => array( 'owner@site.example' ) ) ), get_option( $option ), '1. the other stored keys are kept' );
	$log   = get_option( 'widrow_ai_setup_audit_log' );
	$entry = end( $log );
	check_same( array( 'old@site.example', 'owner@site.example' ), array( $entry['old_value'], $entry['new_value'] ), '1. the audit log records both addresses as strings' );

	// ── 2. The assistant reads one plain address, however it was saved ──
	check_same( 'owner@site.example', assistant_reads( $channel ), '2. saved by the assistant: read as a string' );
	Widrow_AI_Escalation::save_channel_settings( $channel, array( 'to' => array( 'first@site.example', 'second@site.example' ) ) );
	check_same( 'first@site.example', assistant_reads( $channel ), '2. saved by the tab: the first address, as a string' );

	// ── 3. An empty value clears it ─────────────────────────────────────
	Widrow_AI_Escalation::save_channel_settings( $channel, array( 'to' => 'owner@site.example', 'cc' => 'cc@site.example' ) );
	check_same( 200, assistant_saves( $channel, '' ), '3. an empty value is accepted' );
	check_same( array( 'admin@site.example' ), requests_go_to( $channel ), '3. requests fall back to the site admin address' );
	check_same( array( array(), array( 'cc@site.example' ) ), array( get_option( $option )['to'] ?? null, get_option( $option )['cc'] ?? null ), '3. only the address is cleared' );
	check_same( '', assistant_reads( $channel ), '3. a cleared address reads as an empty string' );
	fresh_site();
	check_same( '', assistant_reads( $channel ), '3. an address never set reads as an empty string' );

	// ── 4. An address stored as a string before 12.1.2 ──────────────────
	fresh_site();
	update_option( 'widrow_ai_db_version', '11.0.0' );
	update_option( $option, 'owner@site.example' );
	Widrow_AI::maybe_upgrade();
	check_same( 'owner@site.example', tab_shows( $channel ), '4. after the update the tab shows it' );
	check_same( array( 'owner@site.example' ), requests_go_to( $channel ), '4. after the update requests go to it' );
	$converted = get_option( $option );
	update_option( 'widrow_ai_db_version', '11.0.0' );
	Widrow_AI::maybe_upgrade();
	check_same( $converted, get_option( $option ), '4. running the step again changes nothing' );

	// ── 5. The setup-status check ───────────────────────────────────────
	fresh_site();
	check_same( false, contact_email_check_passes(), '5. nothing stored: not passed' );
	Widrow_AI_Escalation::save_channel_settings( $channel, array( 'to' => '', 'cc' => 'cc@site.example' ) );
	check_same( false, contact_email_check_passes(), '5. stored settings with no address: not passed' );
	Widrow_AI_Escalation::save_channel_settings( $channel, array( 'to' => 'owner@site.example' ) );
	check_same( true, contact_email_check_passes(), '5. an address held: passed' );
}

echo "[update]\n";
fresh_site();
update_option( 'widrow_ai_db_version', '11.0.0' );
Widrow_AI::maybe_upgrade();
check_same( false, get_option( 'widrow_ai_escalation_customer' ), '4. a site with no contact email gets no new option' );

echo "[Open Tenant Portal]\n";
$portal = Widrow_AI_OAuth::get_defho_url();
$host   = (string) wp_parse_url( $portal, PHP_URL_HOST );
$option = 'widrow_ai_tenant_portal_url';

fresh_site();
check_same( $portal, portal_button(), 'nothing stored: the button opens the portal address' );
connect( array() );
check_same( $portal, portal_button(), 'connected without an address: the button opens the portal address' );

foreach ( array(
	"http://$host/t/shop",
	'https://other.example/t/shop',
	"https://evil$host/t/shop",
	"https://$host.other.example/t/shop",
	"https://other.example/$host/t/shop",
	"https://user@$host/t/shop",
	"https://user:pass@partner.$host/t/shop",
	"https://other.example\\@$host/t/shop",
	"//$host/t/shop",
	"$host/t/shop",
	'javascript:alert(1)',
	'https://',
	'',
	null,
	7,
	array( "https://$host/t/shop" ),
) as $bad ) {
	fresh_site();
	connect( array( 'portal_url' => $bad ) );
	check_same( false, get_option( $option ), 'not stored: ' . json_encode( $bad ) );
	check_same( $portal, portal_button(), 'the button stays on the portal address: ' . json_encode( $bad ) );
}

foreach ( array( "https://$host/t/shop", "https://partner.$host/t/shop-2" ) as $good ) {
	fresh_site();
	connect( array( 'portal_url' => $good ) );
	check_same( $good, get_option( $option ), "stored: $good" );
	check_same( $good, portal_button(), "the button opens the site's own portal: $good" );

	$_POST['nonce'] = 'nonce';
	try {
		Widrow_AI_OAuth::ajax_disconnect();
	} catch ( RuntimeException $e ) {
		check_same( 'json_success', $e->getMessage(), 'disconnected' );
	}
	check_same( false, get_option( $option ), 'disconnect clears the address' );
	check_same( $portal, portal_button(), 'after disconnect the button opens the portal address' );
}

foreach ( array( 'no address' => array(), 'an invalid address' => array( 'portal_url' => 'https://other.example/t/shop' ) ) as $label => $sent ) {
	fresh_site();
	connect( array( 'portal_url' => "https://partner.$host/t/previous" ) );
	connect( $sent );
	check_same( false, get_option( $option ), "a new connection with $label holds none" );
	check_same( $portal, portal_button(), "a new connection with $label: the button opens the portal address" );
}

// A development site points DEF_DEFHO_URL at an http portal: that scheme is then the one accepted.
define( 'DEF_DEFHO_URL', 'http://portal.test:5173' );
foreach ( array( 'http://partner.portal.test:5173/t/shop' => true, 'https://partner.portal.test/t/shop' => false ) as $url => $kept ) {
	fresh_site();
	connect( array( 'portal_url' => $url ) );
	check_same( $kept ? $url : 'http://portal.test:5173', portal_button(), "http development portal: $url" );
}

echo "\n$pass passed, $fail failed\n";
exit( $fail > 0 ? 1 : 0 );
