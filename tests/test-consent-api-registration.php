<?php
/**
 * The plugin declares to the WP Consent API that it follows it (12.1.1).
 *
 * The API's Site Health check calls consent_api_registered( $plugin ) for each
 * entry in active_plugins, which returns
 * apply_filters( "wp_consent_api_registered_{$plugin}", false ). The plugin's
 * registration statement is found in includes/class-widrow-ai.php by the hook
 * name and run over stubs of add_filter, apply_filters and plugin_basename.
 *
 * Runs standalone (no WordPress bootstrap).
 */

declare(strict_types=1);

define( 'WP_PLUGIN_DIR', '/srv/site/wp-content/plugins' );
define( 'WIDROW_AI_PLUGIN_DIR', WP_PLUGIN_DIR . '/widrow-ai/' );

$GLOBALS['filters'] = array();
function add_filter( $hook, $cb, $priority = 10, $args = 1 ) {
	$GLOBALS['filters'][ $hook ][] = $cb;
	return true;
}
function apply_filters( $hook, $value ) {
	foreach ( $GLOBALS['filters'][ $hook ] ?? array() as $cb ) {
		$value = $cb( $value );
	}
	return $value;
}
function plugin_basename( $file ) {
	return substr( $file, strlen( WP_PLUGIN_DIR ) + 1 );
}
function __return_true() {
	return true;
}

$passed = 0;
$failed = 0;
function check( bool $ok, string $name ): void {
	global $passed, $failed;
	$ok ? $passed++ : $failed++;
	echo ( $ok ? "  \xE2\x9C\x93 " : "  \xE2\x9C\x97 FAILED: " ) . $name . "\n";
}

echo "=== WP Consent API registration ===\n\n";

$main = (string) file_get_contents( __DIR__ . '/../includes/class-widrow-ai.php' );
preg_match( '/^[^\n]*wp_consent_api_registered_[^;]*;/m', $main, $statement );
eval( trim( $statement[0] ?? '' ) ); // phpcs:ignore Squiz.PHP.Eval.Discouraged -- runs the shipped statement over the stubs above.

check( array( 'wp_consent_api_registered_widrow-ai/widrow-ai.php' ) === array_keys( $GLOBALS['filters'] ) && ! function_exists( 'consent_api_registered' ),
	'with no API on the site, the statement only adds its one filter: nothing else runs' );
// What the API's consent_api_registered() returns for the plugin's active_plugins entry.
check( true === apply_filters( 'wp_consent_api_registered_widrow-ai/widrow-ai.php', false ),
	'the API reads the plugin as registered under its active_plugins entry, widrow-ai/widrow-ai.php' );

echo "\n$passed passed, $failed failed\n";
exit( $failed > 0 ? 1 : 0 );
