// Refresh the shared offline copy without changing the rest of the app.
const fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'../../index.html'),html=fs.readFileSync(file,'utf8');
const a=html.indexOf('// BEGIN DAILY RULES'),b=html.indexOf('// END DAILY RULES');
if(a<0||b<=a)throw Error('Cannot locate embedded rules');
const rules=fs.readFileSync(path.join(__dirname,'rules.js'),'utf8').replaceAll('\r\n','\n').trim();
fs.writeFileSync(file,html.slice(0,a)+'// BEGIN DAILY RULES\n'+rules+'\n'+html.slice(b));
