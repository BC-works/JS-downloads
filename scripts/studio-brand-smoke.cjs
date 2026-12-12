// Runs on a real installed Windows build and on the shared desktop payload in Linux QA.
const assert=require('node:assert/strict');

async function verifyBrand(app,page,version){
 const iconSizes=await app.evaluate(async({app})=>{
  if(process.platform!=='win32')return [];
  const require=process.getBuiltinModule('node:module').createRequire(app.getAppPath()+'/package.json');
  const fs=require('node:fs'),path=require('node:path');
  const exe=app.getPath('exe'),binary=fs.readFileSync(exe);
  const icon=fs.readFileSync(path.join(app.getAppPath(),'jyotish.ico'));
  const sizes=[];
  for(let i=0;i<icon.readUInt16LE(4);i++){
   const entry=6+i*16,offset=icon.readUInt32LE(entry+12),size=icon.readUInt32LE(entry+8);
   if(!size||offset+size>icon.length||!binary.includes(icon.subarray(offset,offset+size)))
    throw Error('Installed executable is missing an approved icon');
   sizes.push(icon[entry]||256);
  }
  if((await app.getFileIcon(exe,{size:'normal'})).isEmpty())throw Error('Windows returned an empty app icon');
  return sizes;
 });
 if(iconSizes.length)assert.deepEqual(iconSizes.slice().sort((a,b)=>a-b),[16,20,24,32,40,48,64,96,128,256]);
 await page.locator('#studio-launch').waitFor({state:'detached',timeout:5000});
 const mark=page.locator('.window-title .app-emblem');
 await mark.waitFor();
 assert.equal((await mark.boundingBox()).width,22);
 assert.match(await mark.evaluate(el=>getComputedStyle(el).backgroundImage),/compact\.png/);
 await page.locator('[data-menu="Help"]').click();
 await page.locator('[data-menu-action="about"]').click();
 const about=page.locator('.studio-about');
 await about.waitFor();
 await page.waitForFunction(v=>document.querySelector('[data-studio-version]')?.textContent==='Version '+v,version,{timeout:10000});
 assert.ok(await about.locator('[data-studio-status]').textContent());
 await about.locator('summary').click();
 await about.getByText('BC-works',{exact:true}).waitFor();
 const images=await page.evaluate(async()=>Promise.all(['compact.png','mandala.webp'].map(async name=>{
  const img=new Image();img.src='/assets/brand/'+name;await img.decode();return img.naturalWidth;
 })));
 assert.deepEqual(images,[128,640]);
 await page.keyboard.press('Escape');
 await about.waitFor({state:'detached'});
 console.log(JSON.stringify({nativeStudioBrand:true,version,iconSizes,about:true,credits:true}));
}
module.exports={verifyBrand};
