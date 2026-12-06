import {cp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
const input=new URL('../',import.meta.url), output=new URL('./dist/',import.meta.url);
await rm(output,{force:true,recursive:true});await mkdir(output,{recursive:true});
for(const f of [
'index.html','manifest.json','service-worker.js','v33-content.css','v33-content.js','v331-install.css','v331-install.js',
'v37-shell.css','v37-shell.js','v34-fixes.js','v34-paths.css','v37-paths.js','reminders.css','backup-v1.css','backup-v1.js',
'icon-192.png','icon-512.png','icon-maskable-512.png','assets'
])await cp(new URL(f,input),new URL(f,output),{recursive:true});
const reminders=await readFile(new URL('reminders.js',input),'utf8');
if(!reminders.includes("credentials: 'omit'"))throw Error('Pilot auth integration changed');
await writeFile(new URL('reminders.js',output),reminders.replace("credentials: 'omit'","credentials: 'same-origin'"));
