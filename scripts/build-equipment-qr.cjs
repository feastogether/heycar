// Install qrcode@1.5.4, jsqr@1.4.0 and esbuild into .fleet-preview/qr-build first.
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..'),deps=path.join(root,'.fleet-preview/qr-build');
const esbuild=require(process.env.ESBUILD_MODULE||path.join(deps,'node_modules/esbuild'));
const entry=path.join(deps,'equipment-qr-entry.js');
fs.writeFileSync(entry,"const QR=require('qrcode/lib/browser');const read=require('jsqr');window.HeycarEquipmentQr={dataURL:text=>QR.toDataURL(text,{width:640,margin:4,errorCorrectionLevel:'M'}),decode:(pixels,w,h)=>read(pixels,w,h,{inversionAttempts:'dontInvert'})?.data||''};");
fs.mkdirSync(path.join(root,'assets/vendor'),{recursive:true});
esbuild.buildSync({entryPoints:[entry],outfile:path.join(root,'assets/vendor/equipment-qr.js'),bundle:true,platform:'browser',format:'iife',minify:true,legalComments:'eof',banner:{js:'/* qrcode 1.5.4 + jsQR 1.4.0; MIT licenses: equipment-qr.LICENSE.txt */'}});
fs.writeFileSync(path.join(root,'assets/vendor/equipment-qr.LICENSE.txt'),'qrcode 1.5.4\n'+fs.readFileSync(path.join(deps,'node_modules/qrcode/license'),'utf8')+'\n\ndijkstrajs 1.0.3\n'+fs.readFileSync(path.join(deps,'node_modules/dijkstrajs/LICENSE.md'),'utf8')+'\n\njsQR 1.4.0\n'+fs.readFileSync(path.join(deps,'node_modules/jsqr/LICENSE'),'utf8'));
console.log('Built local QR encoder/decoder. No remote image service or customer data used.');
