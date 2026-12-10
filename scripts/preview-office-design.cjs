// Isolated, synthetic-data preview. Never reads the production config or credentials.
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..'),dir=path.join(root,'.fleet-preview/office-design');
fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,'data.json');if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify(require('./test-local-fixture.cjs').fixture));
process.env.FLEET_PREVIEW_PORT=process.env.FLEET_PREVIEW_PORT||'4250';process.env.FLEET_PREVIEW_DATA=file;process.env.REPORTING_PREVIEW_DB='memory';process.env.INSPECTION_PREVIEW_DB='memory';
console.log('Office design: http://127.0.0.1:'+process.env.FLEET_PREVIEW_PORT+'/office-3d.html');
require('./preview-fleet-workspace.cjs');
