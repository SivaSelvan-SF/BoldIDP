#!/bin/sh
# Runs when the container starts (nginx image runs everything in /docker-entrypoint.d/).
# Writes /config.js from environment variables, so one image serves every customer and nothing is baked in at build time.
set -eu

# Escape for a JavaScript string: backslash and double quote, and drop line breaks.
esc() { printf '%s' "$1" | tr -d '\r\n' | sed 's/\\/\\\\/g; s/"/\\"/g'; }

cat > /usr/share/nginx/html/config.js <<EOF
window.__BOLDIDP_CONFIG__ = { syncfusionLicenseKey: "$(esc "${SYNCFUSION_LICENSE_KEY:-}")" };
EOF
