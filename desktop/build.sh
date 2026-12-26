#!/bin/bash
# Run on macOS with Go, Xcode command line tools and Node.js 22+.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p "${1:-dist}"
out=$(cd "${1:-dist}" && pwd)
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
src="$PWD"
cp go.mod main.go alert_{darwin,windows}.go "$temp/"
cd ..
node --test
# Include only local assets directly referenced by the public page, plus notices.
node - "$temp/site" <<'JS'
const fs=require('node:fs'),path=require('node:path')
const out=process.argv[2], html=fs.readFileSync('index.html','utf8')
require('./js/voice-tracks.js')
const tracks = new Set(Object.values(SpanishTracks).map(([name])=>'audio-es/'+name))
const files=[...tracks,'LICENSE','docs/guide.md','data/conjugate-esp-LICENSE.txt',
 'data/lucide-license.txt','data/fast-diff-LICENSE.txt','brand/icon-dark.svg',
 ...Array.from(html.matchAll(/(?:src|href)="([^"#]+)"/g),m=>m[1])]
for(const file of files){
 if(!/^[a-zA-Z0-9./-]+$/.test(file)||file.includes('..')||path.isAbsolute(file)||
   !fs.lstatSync(file).isFile()||fs.realpathSync(file)!==path.resolve(file))throw Error(file)
 const dest=path.join(out,file)
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 fs.copyFileSync(file,dest)
}
fs.writeFileSync(path.join(out,'index.html'),html.replace('<html lang=', '<html data-desktop lang='))
JS
icons="$temp/Spanish.iconset"
mkdir "$icons"
for size in 16 32 128 256 512; do
 sips -z "$size" "$size" brand/icon-1024.png --out "$icons/icon_${size}x${size}.png" >/dev/null
 sips -z "$((size*2))" "$((size*2))" brand/icon-1024.png --out "$icons/icon_${size}x${size}@2x.png" >/dev/null
done
cd "$temp"
export CGO_ENABLED=0
build() {
 GOOS="$1" GOARCH="$2" go build -buildvcs=false -trimpath -ldflags="-s -w $3" -o "$4" .
}
build windows amd64 '-H windowsgui' "$out/Spanish-Center-Windows-x64.exe"
build darwin arm64 '' apple
build darwin amd64 '' intel
app="$temp/image/西班牙语高阶训练中心.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
lipo -create apple intel -output "$app/Contents/MacOS/Classroom"
cp "$src/Info.plist" "$app/Contents/"
iconutil -c icns "$icons" -o "$app/Contents/Resources/Spanish.icns"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
ln -s /Applications "$temp/image/Applications"
hdiutil create -quiet -ov -format UDZO -fs HFS+ -volname 'Spanish Center' -srcfolder "$temp/image" "$out/Spanish-Center-macOS-Universal.dmg"
cd "$out"
shasum -a 256 Spanish-Center-Windows-x64.exe Spanish-Center-macOS-Universal.dmg > SHA256SUMS.txt
