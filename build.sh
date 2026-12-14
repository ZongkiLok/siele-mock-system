#!/bin/bash
set -eu
cd "$(dirname "$0")"
out="${1:-$PWD/dist}"
mkdir -p "$out"
out=$(cd "$out" && pwd)
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
export CGO_ENABLED=0
build() {
 GOOS="$1" GOARCH="$2" go build -buildvcs=false -trimpath -ldflags="-s -w $3" -o "$4" .
}
build windows amd64 '-H windowsgui' "$out/SIELE-Classroom-Windows-x64.exe"
build darwin arm64 '' "$temp/apple"
build darwin amd64 '' "$temp/intel"
app="$temp/image/SIELE Classroom.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
lipo -create "$temp/apple" "$temp/intel" -output "$app/Contents/MacOS/Classroom"
cp mac/Info.plist "$app/Contents/"
cp mac/Spanish.icns "$app/Contents/Resources/"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
ln -s /Applications "$temp/image/Applications"
hdiutil create -quiet -ov -format UDZO -fs HFS+ -volname 'SIELE Classroom' -srcfolder "$temp/image" "$out/SIELE-Classroom-macOS-Universal.dmg"
(cd "$out" && shasum -a 256 SIELE-Classroom-*.{exe,dmg} > SHA256SUMS.txt)
