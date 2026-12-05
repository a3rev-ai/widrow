<?php
/**
 * The Staff AI console's look: its palette is readable, its colours live in
 * tokens, its mono face ships with the plugin, and its motion stops on request.
 *
 * Usage: php tests/test-staff-ai-console-look.php
 *
 * @package widrow-ai/tests
 */

declare(strict_types=1);

$pass = 0;
$fail = 0;
function check( bool $ok, string $label ): void {
	global $pass, $fail;
	if ( $ok ) {
		$pass++;
		echo "  ok: $label\n";
	} else {
		$fail++;
		echo "  FAIL: $label\n";
	}
}

$root  = dirname( __DIR__ );
$css   = (string) file_get_contents( $root . '/assets/css/staff-ai.css' );
$shell = (string) file_get_contents( $root . '/templates/staff-ai-shell.php' );
$bare  = preg_replace( '#/\*.*?\*/#s', '', $css );

// The two token blocks: the light `:root` and the `.dark-theme` override.
function token_block( string $css, string $selector_re ): string {
	return preg_match( '/(?:^|\n)' . $selector_re . '\s*\{([^}]*)\}/', $css, $m ) ? $m[1] : '';
}
$light = token_block( $bare, ':root' );
$dark  = token_block( $bare, '\.dark-theme' );

function token( string $block, string $name ): ?string {
	return preg_match( '/--' . preg_quote( $name, '/' ) . ':\s*([^;]+);/', $block, $m ) ? trim( $m[1] ) : null;
}

// A token's colour in a theme: its own value, else the light one it inherits, following var().
function resolve( string $name, string $theme ): ?string {
	global $light, $dark;
	$value = ( 'dark' === $theme ? token( $dark, $name ) : null ) ?? token( $light, $name );
	for ( $i = 0; null !== $value && $i < 5 && preg_match( '/^var\(\s*--([\w-]+)\s*\)$/', $value, $v ); $i++ ) {
		$value = ( 'dark' === $theme ? token( $dark, $v[1] ) : null ) ?? token( $light, $v[1] );
	}
	return $value;
}

function rgba( string $colour ): ?array {
	if ( preg_match( '/^#([0-9a-f]{3}|[0-9a-f]{6})$/i', $colour, $h ) ) {
		$hex = 3 === strlen( $h[1] ) ? preg_replace( '/(.)/', '$1$1', $h[1] ) : $h[1];
		return array( hexdec( substr( $hex, 0, 2 ) ), hexdec( substr( $hex, 2, 2 ) ), hexdec( substr( $hex, 4, 2 ) ), 1.0 );
	}
	if ( preg_match( '/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i', $colour, $m ) ) {
		return array( (float) $m[1], (float) $m[2], (float) $m[3], isset( $m[4] ) ? (float) $m[4] : 1.0 );
	}
	return null;
}

// WCAG 2.2 relative luminance: sRGB channels linearised, weighted 0.2126 / 0.7152 / 0.0722.
function luminance( array $c ): float {
	$lin = array_map(
		function ( $v ) {
			$v = $v / 255;
			return $v <= 0.04045 ? $v / 12.92 : pow( ( $v + 0.055 ) / 1.055, 2.4 );
		},
		array_slice( $c, 0, 3 )
	);
	return 0.2126 * $lin[0] + 0.7152 * $lin[1] + 0.0722 * $lin[2];
}

// Contrast ratio (L1 + 0.05) / (L2 + 0.05). A translucent colour is first blended over its ground.
function contrast( array $fg, array $bg ): float {
	$fg = array_map( fn( $i ) => $fg[3] * $fg[ $i ] + ( 1 - $fg[3] ) * $bg[ $i ], array( 0, 1, 2 ) );
	$l1 = luminance( $fg );
	$l2 = luminance( $bg );
	return ( max( $l1, $l2 ) + 0.05 ) / ( min( $l1, $l2 ) + 0.05 );
}

echo "=== 1. The console's text and control colours clear WCAG 2.2 AA, both themes ===\n";
check( '' !== $light && '' !== $dark, 'the stylesheet has a :root token block and a .dark-theme token block' );

$text = 4.5;
$ui   = 3.0;
$pairs = array(
	// What sits on what, and the ratio it needs.
	array( 'text-primary', 'bg-sidebar', $text, 'body text on the chat ground' ),
	array( 'text-primary', 'bg-main', $text, 'body text and the reply on a panel' ),
	array( 'text-primary', 'bg-modal', $text, 'body text in a dialog or menu' ),
	array( 'text-primary', 'bg-input', $text, 'text in a field' ),
	array( 'text-primary', 'bg-raised', $text, 'code and tiles on their fill' ),
	array( 'text-heading', 'bg-sidebar', $text, 'headings on the chat ground' ),
	array( 'text-secondary', 'bg-sidebar', $text, 'secondary text on the chat ground' ),
	array( 'text-secondary', 'bg-main', $text, 'secondary text on a panel' ),
	array( 'text-secondary', 'bg-input', $text, 'secondary text in a field' ),
	array( 'text-secondary', 'bg-raised', $text, 'secondary text on a raised fill' ),
	array( 'text-placeholder', 'bg-main', $text, 'the placeholder in the message box' ),
	array( 'text-placeholder', 'bg-input', $text, 'the placeholder in a field' ),
	array( 'rail-ink', 'rail', $text, 'sidebar text' ),
	array( 'rail-mute', 'rail', $text, 'sidebar times, project names and footer' ),
	array( 'rail-ink', 'rail-active', $text, 'the current conversation and section' ),
	array( 'rail-mute', 'rail-active', $text, 'time and project on the current conversation' ),
	array( 'me-ink', 'me', $text, 'the person\'s message' ),
	array( 'me-ink', 'me-chip', $text, 'a file inside the person\'s message' ),
	array( 'on-brass', 'brass', $text, 'the primary button\'s label on brass' ),
	array( 'on-accent', 'accent', $text, 'a teal button\'s label' ),
	array( 'link', 'bg-main', $text, 'links in a reply' ),
	array( 'link', 'bg-sidebar', $text, 'links on the chat ground' ),
	array( 'accent-green', 'bg-sidebar', $text, 'Done on a working line' ),
	array( 'banner-error-text', 'bg-sidebar', $text, 'Failed on a working line' ),
	array( 'banner-error-text', 'bg-main', $text, 'Delete and Disconnect on a panel' ),
	array( 'banner-info-text', 'banner-info-bg', $text, 'ok text on its tint (info banner, Active)' ),
	array( 'accent-green', 'banner-info-bg', $text, 'Connected and scheduled pills' ),
	array( 'banner-error-text', 'banner-error-bg', $text, 'error text on its tint' ),
	array( 'on-accent', 'banner-error-text', $text, 'the live microphone and End voice, a solid fill' ),
	array( 'warning-text', 'warning-bg', $text, 'warning text on its tint (handoff card)' ),
	array( 'text-primary', 'warning-bg', $text, 'handoff card text' ),
	array( 'readonly-text', 'readonly-bg', $text, 'the read-only pill' ),
	array( 'chip-text', 'chip-bg', $text, 'a share recipient chip' ),
	array( 'focus-ring', 'bg-sidebar', $ui, 'the focus ring on the chat ground' ),
	array( 'focus-ring', 'bg-main', $ui, 'the focus ring on a panel, menu or dialog' ),
	array( 'rail-focus', 'rail', $ui, 'the focus ring in the sidebar' ),
	array( 'rail-focus', 'rail-active', $ui, 'the focus ring on the current sidebar row' ),
	array( 'border-medium', 'bg-sidebar', $ui, 'the message box edge on the chat ground' ),
	array( 'border-medium', 'bg-main', $ui, 'input and chip edges on a panel' ),
	array( 'border-medium', 'bg-input', $ui, 'input edges against their own fill' ),
	array( 'border-hover', 'bg-sidebar', $ui, 'outlined button edges on the chat ground' ),
	array( 'border-hover', 'bg-main', $ui, 'outlined button edges on a panel' ),
	array( 'accent-indigo', 'border-light', $ui, 'the usage bar against its track' ),
);
// My documents' file-type icons: the label on each fill, and each fill against a card.
foreach ( array( 'word', 'sheet', 'pdf', 'slides', 'artifact', 'other' ) as $kind ) {
	$pairs[] = array( 'doc-icon-label', "doc-icon-$kind", $text, "the label on a $kind file icon" );
	$pairs[] = array( "doc-icon-$kind", 'bg-main', $ui, "a $kind file icon on a card" );
}
foreach ( array( 'light', 'dark' ) as $theme ) {
	foreach ( $pairs as $p ) {
		$fg = resolve( $p[0], $theme );
		$bg = resolve( $p[1], $theme );
		$f  = null !== $fg ? rgba( $fg ) : null;
		$b  = null !== $bg ? rgba( $bg ) : null;
		if ( null === $f || null === $b || $b[3] < 1 ) {
			check( false, "$theme: --{$p[0]} on --{$p[1]} are both opaque-ground colours (" . var_export( $fg, true ) . ' on ' . var_export( $bg, true ) . ')' );
			continue;
		}
		$r = contrast( $f, $b );
		check( $r >= $p[2], sprintf( '%s: %s, --%s on --%s, %.2f:1 (needs %.1f)', $theme, $p[3], $p[0], $p[1], $r, $p[2] ) );
	}
}

// The three names the stylesheet used before ever declaring them.
foreach ( array( 'border-color', 'surface-2', 'accent-color' ) as $name ) {
	check( null !== token( $light, $name ) && null !== token( $dark, $name ), "--$name is declared in both themes" );
}

echo "\n=== 2. No colour literal outside the two token blocks ===\n";
$outside = preg_replace( '/(?:^|\n)(?::root|\.dark-theme)\s*\{[^}]*\}/', "\n", $bare, 2 );
preg_match_all( '/\{([^{}]*)\}/', $outside, $bodies );
$literals = array();
foreach ( $bodies[1] as $body ) {
	if ( preg_match_all( '/#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(/i', $body, $hits ) ) {
		$literals = array_merge( $literals, $hits[0] );
	}
	if ( preg_match_all( '/var\(\s*--[\w-]+\s*,/', $body, $fallbacks ) ) {
		$literals = array_merge( $literals, $fallbacks[0] );
	}
}
check( array() === $literals, 'every colour outside the token blocks is a var() with no fallback (found: ' . implode( ' ', array_unique( $literals ) ) . ')' );
check( false === strpos( $shell, '#6366f1' ), 'the shell\'s browser theme colour is no longer the old indigo' );
check( preg_match( '/<meta name="theme-color" content="(#[0-9a-f]{6})">/i', $shell, $tc ) && strtolower( $tc[1] ) === strtolower( (string) resolve( 'rail', 'light' ) ), 'the browser theme colour is the sidebar\'s teal' );

echo "\n=== 3. The mono face ships inside the plugin, and nothing is fetched from elsewhere ===\n";
// The static export copies only what the rendered page links, so the page is read from it.
$out = sys_get_temp_dir() . '/staff-ai-console-look-' . getmypid();
exec( 'php ' . escapeshellarg( $root . '/bin/export-staff-ai-console.php' ) . ' ' . escapeshellarg( $out ) . ' 2>&1', $lines, $code );
$page = (string) @file_get_contents( $out . '/index.html' );
check( 0 === $code && '' !== $page, 'the console export runs' );
foreach ( array( 'Regular' => 400, 'Medium' => 500 ) as $style => $weight ) {
	$file = "assets/fonts/JetBrainsMono-$style.woff2";
	check( is_file( $root . '/' . $file ) && "wOF2" === substr( (string) file_get_contents( $root . '/' . $file ), 0, 4 ), "$file ships and is a woff2 file" );
	check( false !== strpos( $page, '<link rel="preload" as="font" type="font/woff2" crossorigin href="' . $file . '">' ), "the shell links $file" );
	check( is_file( $out . '/' . $file ), "the export copies $file" );
	check( 1 === preg_match( '/@font-face\s*\{(?=[^}]*font-family:\s*"JetBrains Mono")(?=[^}]*font-weight:\s*' . $weight . ';)(?=[^}]*font-display:\s*swap)(?=[^}]*url\("\.\.\/fonts\/JetBrainsMono-' . $style . '\.woff2"\))[^}]*\}/', $bare ), "the stylesheet declares JetBrains Mono $weight from the plugin's own file, with font-display swap" );
}
check( is_file( $root . '/assets/fonts/JetBrainsMono-OFL.txt' ), 'the mono face\'s licence text ships beside it' );
check( 1 === preg_match( '/--font-body:\s*"Switzer",/', $light ) && 1 === preg_match( '/--font-mono:\s*"JetBrains Mono",/', $light ), 'the body and mono stacks are tokens, the body naming Switzer first' );
check( array() === glob( $root . '/assets/fonts/*[Ss]witzer*' ), 'no Switzer font file is in the plugin' );
check( 0 === preg_match( '/@font-face\s*\{[^}]*Switzer/i', $bare ) && 0 === preg_match( '/switzer[^"\'\s)]*\.(?:woff2?|ttf|otf)/i', $css . $shell ), 'no Switzer face is declared or referenced' );
check( 0 === preg_match( '#url\(\s*["\']?(?:https?:)?//#i', $css ) && 0 === preg_match( '#(?:href|src)="(?:https?:)?//[^"]*(?:font|woff)#i', $shell ), 'no font is loaded from another address' );
check( 1 === preg_match( '/(?:^|\n)button,\s*input,\s*select,\s*textarea\s*\{[^}]*font-family:\s*inherit;/', $bare ), 'every button, input, select and textarea takes the page\'s font' );

check( 1 === preg_match( '/\.conversation-list-placeholder a\s*\{[^}]*color:\s*var\(--text-primary\)/', $bare ), 'the Retry link in the sidebar takes the sidebar\'s ink, not the browser\'s link blue' );
check( 1 === preg_match( '/\.send-btn\[data-voice="end"\]\s*\{[^}]*background:\s*var\(--banner-error-text\)/', $bare ), 'End voice is a solid fill, not a tint' );

echo "\n=== 4. Motion stops when the device asks for less ===\n";
$reduced = '';
if ( preg_match_all( '/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/', $bare, $blocks ) ) {
	$reduced = implode( "\n", $blocks[1] );
}
check( 1 === preg_match( '/\*,\s*\*::before,\s*\*::after\s*\{(?=[^}]*animation:\s*none\s*!important)(?=[^}]*transition:\s*none\s*!important)[^}]*\}/', $reduced ), 'a reduced-motion block stops every animation and transition, on pseudo-elements too (the streaming caret)' );
check( 1 === preg_match( '/\.sidebar\s*\{[^}]*transition:/', $bare ), 'the sidebar slide is a transition, which that block stops' );

exec( 'rm -rf ' . escapeshellarg( $out ) );

echo "\n$pass passed, $fail failed\n";
exit( $fail > 0 ? 1 : 0 );
