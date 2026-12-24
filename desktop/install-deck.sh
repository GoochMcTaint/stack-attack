#!/bin/bash
# Installs the newest Stack Attack on a Steam Deck, or updates it. Run it with KEY set to a read-only GitHub token.
# The token is saved so the game's own update button can use it. Saved games are kept.
set -euo pipefail
repo=https://api.github.com/repos/GoochMcTaint/stack-attack
app="$HOME/Applications/Stack-Attack.AppImage" keyfile="$HOME/.config/stack-attack-update/key"
menu="$HOME/.local/share/applications/stack-attack.desktop" icon="$HOME/.local/share/icons/stack-attack.png"
get() { curl -fsSL -H "Authorization: Bearer $KEY" -H "Accept: $1" "${@:3}" "$2"; }

mkdir -p "$(dirname "$app")" "$(dirname "$keyfile")" "$(dirname "$menu")" "$(dirname "$icon")"
release=$(get application/vnd.github+json "$repo/releases/latest") || { echo "GitHub did not accept that key."; exit 1; }
read -r version url sum < <(python3 -c '
import json, sys
r = json.load(sys.stdin); a = next(k for k in r["assets"] if k["name"] == "Stack-Attack.AppImage")
print(r["tag_name"], a["url"], a["digest"].removeprefix("sha256:"))' <<< "$release")
echo "Downloading Stack Attack $version"
trap 'rm -f "$app.part"' EXIT
get application/octet-stream "$url" --no-silent --progress-bar -o "$app.part"
echo "$sum  $app.part" | sha256sum --check --quiet
chmod +x "$app.part"; mv "$app.part" "$app"
(umask 077; printf '%s\n' "$KEY" > "$keyfile"); chmod 600 "$keyfile"

get application/vnd.github.raw+json "$repo/contents/desktop/icon.png" -o "$icon"
cat > "$menu" <<EOF
[Desktop Entry]
Type=Application
Name=Stack Attack
Exec="$app"
Icon=$icon
Categories=Game;
EOF
chmod +x "$menu"

if grep -qs "Applications/Stack-Attack.AppImage" "$HOME"/.local/share/Steam/userdata/*/config/shortcuts.vdf; then echo "Already in your Steam library."
elif command -v steamos-add-to-steam > /dev/null && steamos-add-to-steam "$menu"; then echo "Added to your Steam library."
else echo "Now add it in Steam: Games, Add a Non-Steam Game, Stack Attack."; fi
echo "Done. Stack Attack $version is installed."
