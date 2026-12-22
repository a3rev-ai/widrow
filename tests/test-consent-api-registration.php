<?php
/**
 * The plugin declares to the WP Consent API that it follows it (12.1.1).
 *
 * The API's readme asks each plugin that follows it for
 * `add_filter( "wp_consent_api_registered_{$plugin}", '__return_true' )` with the
 * plugin's basename, and its Site Health check reads that filter through
 * consent_api_registered( $plugin ) for every entry in active_plugins. The line is
 * read out of includes/class-widrow-ai.php and run over stubs of add_filter,
 * apply_filters and plugin_basename, so the check bites on the shipped line.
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

$main = file_get_contents( __DIR__ . '/../includes/class-widrow-ai.php' );
preg_match_all( "/^\s*(add_filter\(\s*'wp_consent_api_registered_'[^;]*;)/m", $main, $lines );
check( 1 === count( $lines[1] ), 'the plugin source has one registration line' );
$line = $lines[1][0] ?? '';
check( 1 === preg_match( '/^add_filter\(\s*\'wp_consent_api_registered_\'\s*\.\s*plugin_basename\(\s*WIDROW_AI_PLUGIN_DIR\s*\.\s*\'widrow-ai\.php\'\s*\),\s*\'__return_true\'\s*\);$/', $line ),
	'it calls only add_filter and plugin_basename, so it does nothing on a site without the API' );

eval( $line );
// The API's own check, as consent_api_registered() does it.
check( true === apply_filters( 'wp_consent_api_registered_widrow-ai/widrow-ai.php', false ),
	'the API reads the plugin as registered under its active_plugins entry, widrow-ai/widrow-ai.php' );
check( false === apply_filters( 'wp_consent_api_registered_other/other.php', false ), 'no other plugin is declared' );

echo "\n$passed passed, $failed failed\n";
exit( $failed > 0 ? 1 : 0 );
