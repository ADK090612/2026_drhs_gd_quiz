import {mkdir,copyFile} from "node:fs/promises";
import {join,resolve} from "node:path";
const root=resolve(process.argv[2]??"../Daeryunhs_GongDae");
const out=join(root,"quiz");
await mkdir(out,{recursive:true});
for(const file of ["index.html","schools.html","schools.js"])await copyFile(join("mobile",file),join(out,file));
for(const file of ["keyboard.js","quiz.css","favicon.svg","qrcode.js","qrcode-LICENSE.txt","theme.js","codes.js","floor.js","jsQR.js","jsQR-LICENSE.txt","Pretendard.woff2","Pretendard-OFL.txt","play.js"]){
  await copyFile(join("public",file),join(out,file));
}
console.log("Mobile bundle:",out);




