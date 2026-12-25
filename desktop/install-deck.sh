#!/bin/bash
# Installs the newest Stack Clash on a Steam Deck, or updates it. Saved games are kept.
set -euo pipefail
repo=https://api.github.com/repos/GoochMcTaint/stack-attack
app="$HOME/Applications/Stack-Clash.AppImage"
# Installed under the game's old name: stay there, because the Steam library entry points at that file.
if [ -f "$HOME/Applications/Stack-Attack.AppImage" ]; then app="$HOME/Applications/Stack-Attack.AppImage"; fi
menu="$HOME/.local/share/applications/stack-attack.desktop" icon="$HOME/.local/share/icons/stack-attack.png"
get() { curl -fsSL -H "Accept: $1" "${@:3}" "$2"; }

mkdir -p "$(dirname "$app")" "$(dirname "$menu")" "$(dirname "$icon")"
release=$(get application/vnd.github+json "$repo/releases/latest") || { echo "Could not reach the Stack Clash downloads on GitHub. Try again in a few minutes."; exit 1; }
read -r version url sum < <(python3 -c '
import json, sys
r = json.load(sys.stdin); a = next(k for k in r["assets"] if k["name"] == "Stack-Clash.AppImage")
print(r["tag_name"], a["url"], a["digest"].removeprefix("sha256:"))' <<< "$release")
echo "Downloading Stack Clash $version"
trap 'rm -f "$app.part"' EXIT
get application/octet-stream "$url" --no-silent --progress-bar -o "$app.part"
echo "$sum  $app.part" | sha256sum --check --quiet
chmod +x "$app.part"; mv "$app.part" "$app"
rm -f "$HOME/.config/stack-attack-update/key" # version 0.8.1 needed one

get application/vnd.github.raw+json "$repo/contents/desktop/icon.png" -o "$icon"
cat > "$menu" <<EOF
[Desktop Entry]
Type=Application
Name=Stack Clash
Exec="$app"
Icon=$icon
Categories=Game;
EOF
chmod +x "$menu"

if grep -qs "Applications/$(basename "$app")" "$HOME"/.local/share/Steam/userdata/*/config/shortcuts.vdf; then echo "Already in your Steam library."
elif command -v steamos-add-to-steam > /dev/null && steamos-add-to-steam "$menu"; then echo "Added to your Steam library."
else echo "Now add it in Steam: Games, Add a Non-Steam Game, Stack Clash."; fi
echo "Done. Stack Clash $version is installed."
