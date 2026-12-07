(() => {
"use strict";
const $=id=>document.getElementById(id),form=$("porter-form"),input=$("pack-file"),status=$("status"),results=$("results"),convert=$("convert-btn"),download=$("download-btn");
let selected=null,output=null,skyOptions=[];
const aliases={"short_grass":"grass","grass_block_top":"grass_top","grass_block_side":"grass_side","oak_log":"log_oak","oak_log_top":"log_oak_top","spruce_log":"log_spruce","birch_log":"log_birch","jungle_log":"log_jungle","acacia_log":"log_acacia","dark_oak_log":"log_dark_oak","water_still":"water","lava_still":"lava","bow_standby":"bow","cooked_beef":"beef","wood_sword":"wooden_sword","wood_pickaxe":"wooden_pickaxe","wood_axe":"wooden_axe","wood_shovel":"wooden_shovel","wood_hoe":"wooden_hoe","golden_helmet":"golden_helmet","golden_chestplate":"golden_chestplate","golden_leggings":"golden_leggings","golden_boots":"golden_boots","gold_helmet":"golden_helmet","gold_chestplate":"golden_chestplate","gold_leggings":"golden_leggings","gold_boots":"golden_boots"};
const setStatus=(s,k="")=>{status.textContent=s;status.className="status"+(k?" "+k:"");};
const clean=s=>(s||"Bloxd-Pack").trim().replace(/[\/:*?"<>|\x00-\x1f]/g,"-").replace(/\s+/g,"-").slice(0,60)||"Bloxd-Pack";
const stem=p=>p.split("/").pop().replace(/\.(png|jpe?g|webp)$/i,"").toLowerCase();
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
function mapName(path,targets){let n=aliases[stem(path)]||stem(path);if(targets){if(targets.has(n.toLowerCase()))return n;let hits=[...targets].filter(t=>norm(t)===norm(n));return hits.length===1?hits[0]:null;}return /^[a-z0-9_. -]+$/i.test(n)?n:null;}
function css(name){return "/* "+name+" — sample CSS. Check selectors against the current Bloxd UI. */\n:root{--ported-accent:#ff7138;--ported-panel:rgba(20,20,24,.94)}\n.InventoryPanel{background:var(--ported-panel);border:1px solid var(--ported-accent)}\n.InventorySlot{background:rgba(30,30,34,.9);border:1px solid rgba(255,255,255,.12)}\n.InventorySlot:hover{border-color:var(--ported-accent)}\n";}
function list(id,items,empty){let el=$(id);el.replaceChildren();if(!items.length){let li=document.createElement("li");li.textContent=empty;el.append(li);return;}items.slice(0,300).forEach(v=>{let li=document.createElement("li");li.textContent=v;el.append(li);});if(items.length>300){let li=document.createElement("li");li.textContent="… and "+(items.length-300)+" more";el.append(li);}}
function clearSkyObjectUrls(){if(window.__skyUrls){window.__skyUrls.forEach(u=>URL.revokeObjectURL(u));}window.__skyUrls=[];}
function resetSkySelect(msg){
  skyOptions=[];
  clearSkyObjectUrls();
  const hidden=$("sky-source");
  if(hidden)hidden.value="";
  const gal=$("sky-gallery");
  if(gal){
    gal.innerHTML="";
    const none=document.createElement("button");
    none.type="button";
    none.className="sky-card sky-card-none is-selected";
    none.dataset.sky="";
    none.innerHTML='<div class="sky-thumb sky-thumb-none">None</div><span class="sky-card-label">No skybox</span>';
    none.addEventListener("click",()=>selectSkyCard(none,""));
    gal.append(none);
  }
  const h=$("sky-hint");
  if(h)h.textContent=msg||"Select a Java pack ZIP to detect skyboxes";
}
function selectSkyCard(btn,value){
  const gal=$("sky-gallery");
  if(gal)gal.querySelectorAll(".sky-card").forEach(c=>c.classList.remove("is-selected"));
  if(btn)btn.classList.add("is-selected");
  const hidden=$("sky-source");
  if(hidden)hidden.value=value;
}
async function scanSkyOptions(zip){
  skyOptions=[];
  const files=Object.values(zip.files).filter(f=>!f.dir&&!f.name.startsWith("__MACOSX/"));
  const images=files.filter(f=>/\.(png|jpe?g|webp)$/i.test(f.name));
  const seen=new Set();
  const pan=new Map();
  for(const f of images){
    const m=f.name.replace(/\\/g,"/").match(/(?:^|\/)panorama_([0-5])\.(png|jpe?g|webp)$/i);
    if(m)pan.set(Number(m[1]),f);
  }
  if(pan.size===6){
    skyOptions.push({id:"panorama",label:"Title panorama (panorama_0…5)",type:"faces",faces:Object.fromEntries([...pan.entries()].map(([i,f])=>[i,f]))});
    seen.add("panorama");
  }
  for(const f of images){
    const p=f.name.replace(/\\/g,"/");
    const inSkyDir=/(?:^|\/)assets\/minecraft\/(?:optifine|mcpatcher)\/sky\//i.test(p);
    const leaf=p.split("/").pop();
    const base=leaf.replace(/\.(png|jpe?g|webp)$/i,"");
    if(/^(sun|moon)(_[a-z0-9]+)?$/i.test(base))continue;
    const nameLooksSky=
         /^(?:e?clouds?|sky|skybox|starfield|star_?field|horizon|aurora|galaxy|nebula|panorama|overworld|end_sky)(?:[_\-.]?\d+)?$/i.test(base)
      || /^(?:sky|cloud|ecloud|starfield)[_\-].+/i.test(base)
      || /_sky(?:box)?$/i.test(base);
    if(!inSkyDir){
      if(!nameLooksSky)continue;
      if(/\/(?:block|blocks|item|items|entity|entities|gui|painting|particle|colormap|font)\//i.test(p))continue;
      if(/dispenser|dropper|hopper|piston|observer|furnace|horizontal|vertical|side|top|bottom|front|back/i.test(base) && !/^sky/i.test(base))continue;
    }
    if(seen.has(p))continue;
    seen.add(p);
    const label=inSkyDir
      ? ("OptiFine → 6 faces: "+p.split("/").slice(-3).join("/"))
      : ("Sky → 6 faces: "+leaf);
    skyOptions.push({id:"eq:"+p,label:label,type:"equirect",file:f,path:p});
  }
  const byDir={};
  for(const f of images){
    const p=f.name.replace(/\\/g,"/");
    const base=p.split("/").pop().toLowerCase().replace(/\.(png|jpe?g|webp)$/i,"");
    if(!/^(px|nx|py|ny|pz|nz|posx|negx|posy|negy|posz|negz|right|left|top|bottom|front|back)$/.test(base))continue;
    const dir=p.slice(0,p.lastIndexOf("/")+1)||"/";
    (byDir[dir]=byDir[dir]||{})[base]=f;
  }
  const faceMap={px:["px","posx","right"],nx:["nx","negx","left"],py:["py","posy","top"],ny:["ny","negy","bottom"],pz:["pz","posz","front"],nz:["nz","negz","back"]};
  for(const [dir,files] of Object.entries(byDir)){
    const faces={};let ok=true;
    for(const [std,als] of Object.entries(faceMap)){
      const hit=als.find(a=>files[a]);
      if(!hit){ok=false;break;}
      faces[std]=files[hit];
    }
    if(!ok)continue;
    if(seen.has("cube:"+dir))continue;
    seen.add("cube:"+dir);
    skyOptions.push({id:"cube:"+dir,label:"Cubemap from pack — "+dir,type:"cubemap",faces});
  }
  clearSkyObjectUrls();
  window.__skyUrls=window.__skyUrls||[];
  const gal=$("sky-gallery");
  const hidden=$("sky-source");
  if(gal){
    gal.innerHTML="";
    const none=document.createElement("button");
    none.type="button";
    none.className="sky-card sky-card-none"+(skyOptions.length?"":" is-selected");
    none.dataset.sky="";
    none.innerHTML='<div class="sky-thumb sky-thumb-none">None</div><span class="sky-card-label">No skybox</span>';
    none.addEventListener("click",()=>selectSkyCard(none,""));
    gal.append(none);
    for(let i=0;i<skyOptions.length;i++){
      const opt=skyOptions[i];
      const btn=document.createElement("button");
      btn.type="button";
      btn.className="sky-card"+(i===0?" is-selected":"");
      btn.dataset.sky=String(i);
      const thumb=document.createElement("img");
      thumb.className="sky-thumb";
      thumb.alt=opt.label;
      let previewFile=null;
      if(opt.type==="equirect"&&opt.file)previewFile=opt.file;
      else if(opt.type==="faces"&&opt.faces)previewFile=opt.faces[0]||opt.faces[4]||Object.values(opt.faces)[0];
      else if(opt.type==="cubemap"&&opt.faces)previewFile=opt.faces.py||opt.faces.pz||Object.values(opt.faces)[0];
      if(previewFile){
        try{
          const blob=await previewFile.async("blob");
          const url=URL.createObjectURL(blob);
          window.__skyUrls.push(url);
          thumb.src=url;
        }catch(_){
          thumb.className="sky-thumb sky-thumb-none";
          thumb.removeAttribute("src");
          thumb.textContent="?";
        }
      }else{
        thumb.className="sky-thumb sky-thumb-none";
        thumb.textContent="?";
      }
      const lab=document.createElement("span");
      lab.className="sky-card-label";
      lab.textContent=opt.label;
      btn.append(thumb,lab);
      btn.addEventListener("click",()=>selectSkyCard(btn,String(i)));
      gal.append(btn);
    }
  }
  if(hidden)hidden.value=skyOptions.length?"0":"";
  if(skyOptions.length){
    $("sky-hint").textContent=skyOptions.length+" skybox(es) found — each converts to 6 Bloxd faces (px/nx/py/ny/pz/nz).png";
  }else{
    $("sky-hint").textContent="No sky textures found in this pack (panorama_*, optifine/sky, eCloud, starField, cubemaps)";
  }
}
input.addEventListener("change",async()=>{
  selected=input.files?.[0]||null;$("file-name").textContent=selected?.name||"No Java pack selected";output=null;results.hidden=true;resetSkySelect();
  if(!selected||!window.JSZip)return;
  try{setStatus("Scanning pack for skyboxes…");const z=await JSZip.loadAsync(selected,{checkCRC32:true});await scanSkyOptions(z);setStatus("Ready. Choose options and convert.");}
  catch(err){resetSkySelect("Could not scan skyboxes");setStatus("Could not read ZIP: "+(err?.message||"error"),"error");}
});
["dragenter","dragover"].forEach(t=>$("dropzone").addEventListener(t,e=>{e.preventDefault();$("dropzone").classList.add("dragging");}));
["dragleave","drop"].forEach(t=>$("dropzone").addEventListener(t,e=>{e.preventDefault();$("dropzone").classList.remove("dragging");}));
$("dropzone").addEventListener("drop",async e=>{
  let f=[...(e.dataTransfer?.files||[])].find(f=>f.name.toLowerCase().endsWith(".zip"));
  if(!f)return setStatus("Drop a valid ZIP file.","error");
  selected=f;input.value="";$("file-name").textContent=f.name;output=null;results.hidden=true;resetSkySelect();
  if(!window.JSZip)return;
  try{setStatus("Scanning pack for skyboxes…");const z=await JSZip.loadAsync(selected,{checkCRC32:true});await scanSkyOptions(z);setStatus("Ready. Choose options and convert.");}
  catch(err){resetSkySelect("Could not scan skyboxes");setStatus("Could not read ZIP: "+(err?.message||"error"),"error");}
});
form.addEventListener("submit",async e=>{
e.preventDefault();if(!selected)return setStatus("Choose a Minecraft Java ZIP first.","error");if(!window.JSZip)return setStatus("ZIP library failed to load. Check your connection and reload.","error");
convert.disabled=true;download.disabled=true;results.hidden=true;setStatus("Reading the ZIP in your browser…");
try{
const source=await JSZip.loadAsync(selected,{checkCRC32:true}),files=Object.values(source.files).filter(f=>!f.dir&&!f.name.startsWith("__MACOSX/")),target=new JSZip(),name=clean($("pack-name").value),mapped=[],unmapped=[],used=new Set();let skipped=0,counts={models:0,css:0,skyBoxes:0};
const images=files.filter(f=>/\.(png|jpe?g|webp)$/i.test(f.name));if(!images.length)throw Error("No PNG/JPG/WebP images found.");
const itemModels=new Map([
 ["apple","Apple"],["bread","Bread"],["coal","Coal"],["diamond","Diamond"],["diamond_sword","Diamond Sword"],["diamond_axe","Diamond Axe"],["diamond_pickaxe","Diamond Pickaxe"],["diamond_hoe","Diamond Hoe"],["diamond_shovel","Diamond Spade"],["diamond_spade","Diamond Spade"],["iron_sword","Iron Sword"],["iron_axe","Iron Axe"],["iron_pickaxe","Iron Pickaxe"],["iron_hoe","Iron Hoe"],["iron_shovel","Iron Spade"],["iron_spade","Iron Spade"],["golden_sword","Gold Sword"],["gold_sword","Gold Sword"],["golden_axe","Gold Axe"],["gold_axe","Gold Axe"],["golden_pickaxe","Gold Pickaxe"],["gold_pickaxe","Gold Pickaxe"],["golden_hoe","Gold Hoe"],["gold_hoe","Gold Hoe"],["wooden_sword","Wood Sword"],["wood_sword","Wood Sword"],["wooden_axe","Wood Axe"],["wood_axe","Wood Axe"],["wooden_pickaxe","Wood Pickaxe"],["wood_pickaxe","Wood Pickaxe"],["wooden_hoe","Wood Hoe"],["wood_hoe","Wood Hoe"],["stone_sword","Stone Sword"],["stone_axe","Stone Axe"],["stone_pickaxe","Stone Pickaxe"],["stone_hoe","Stone Hoe"],["stone_shovel","Stone Spade"],["stone_spade","Stone Spade"],["stick","Stick"],["arrow","Arrow"],["bow","Wood Bow"],["wood_bow","Wood Bow"],["stone_bow","Stone Bow"],["iron_bow","Iron Bow"],["gold_bow","Gold Bow"],["diamond_bow","Diamond Bow"],["wood_bow_charging_2","Wood Bowmetacharging2"],["wood_bow_charging_3","Wood Bowmetacharging3"],["wood_bow_charging_4","Wood Bowmetacharging4"],["stone_bow_charging_2","Stone Bowmetacharging2"],["stone_bow_charging_3","Stone Bowmetacharging3"],["stone_bow_charging_4","Stone Bowmetacharging4"],["iron_bow_charging_2","Iron Bowmetacharging2"],["iron_bow_charging_3","Iron Bowmetacharging3"],["iron_bow_charging_4","Iron Bowmetacharging4"],["gold_bow_charging_2","Gold Bowmetacharging2"],["gold_bow_charging_3","Gold Bowmetacharging3"],["gold_bow_charging_4","Gold Bowmetacharging4"],["diamond_bow_charging_2","Diamond Bowmetacharging2"],["diamond_bow_charging_3","Diamond Bowmetacharging3"],["diamond_bow_charging_4","Diamond Bowmetacharging4"],["bucket","Bucket"],["water_bucket","Water Bucket"],["lava_bucket","Lava Bucket"],["carrot","Carrot"],["baked_potato","Baked Potato"],["potato","Raw Potato"],["bone","Bone"],["bone_meal","Bone Meal"],["wheat","Wheat"],["melon_slice","Melon Slice"],["watermelon_slice","Watermelon Slice"],["pumpkin_pie","Pumpkin Pie"],["beetroot","Beetroot"],["mushroom_stew","Mushroom Soup"],["snowball","Snowball"],["book","Book"],["compass","Compass"],["rotten_flesh","Rotten Flesh"],["raw_iron","Raw Iron"],["raw_gold","Raw Gold"],["iron_ingot","Iron Bar"],["gold_ingot","Gold Bar"],["potion","Potion"],["shears","Shears"],["name_tag","Name Tag"],["leather","Leather"],["saddle","Saddle"],["cooked_beef","Steak"],["beef","Raw Beef"],["cooked_porkchop","Cooked Porkchop"],["porkchop","Raw Porkchop"],["cooked_mutton","Cooked Mutton"],["mutton","Raw Mutton"],
 ["diamond_helmet","Diamond Helmet"],["diamond_chestplate","Diamond Chestplate"],["diamond_leggings","Diamond Leggings"],["diamond_boots","Diamond Boots"],["diamond_gauntlets","Diamond Gauntlets"],
 ["iron_helmet","Iron Helmet"],["iron_chestplate","Iron Chestplate"],["iron_leggings","Iron Leggings"],["iron_boots","Iron Boots"],["iron_gauntlets","Iron Gauntlets"],
 ["golden_helmet","Gold Helmet"],["golden_chestplate","Gold Chestplate"],["golden_leggings","Gold Leggings"],["golden_boots","Gold Boots"],["golden_gauntlets","Gold Gauntlets"],
 ["gold_helmet","Gold Helmet"],["gold_chestplate","Gold Chestplate"],["gold_leggings","Gold Leggings"],["gold_boots","Gold Boots"],
 ["wood_helmet","Wood Helmet"],["wood_chestplate","Wood Chestplate"],["wood_leggings","Wood Leggings"],["wood_boots","Wood Boots"],["wood_gauntlets","Wood Gauntlets"],
 ["fur_chestplate","Fur Chestplate"],["spiked_boots","Spiked Boots"]
]);
const normalizeItem=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
const resolveItemModel=s=>{if(itemModels.has(s))return itemModels.get(s);const n=normalizeItem(s);for(const [key,value] of itemModels)if(normalizeItem(key)===n)return value;return null;};
const skyIdx=$("sky-source")?.value;
const skySlot=((($("sky-target")&&$("sky-target").value)||"default")).replace(/[^a-z0-9_\-]/gi,"")||"default";
const faceOrder=["px","nx","py","ny","pz","nz"];
const panToFace={0:"pz",1:"px",2:"nz",3:"nx",4:"py",5:"ny"};
if(skyIdx!==""&&skyOptions[Number(skyIdx)]){
  const opt=skyOptions[Number(skyIdx)];
  try{
    if(opt.type==="faces"){
      for(const [i,file] of Object.entries(opt.faces)){const face=panToFace[Number(i)]||faceOrder[Number(i)]||("f"+i);target.file("skyBoxes/"+skySlot+"/"+face+".png",await toPngBlob(await file.async("blob")));counts.skyBoxes++;}
      mapped.push(opt.label+" → skyBoxes/"+skySlot+"/{px,nx,py,ny,pz,nz}.png");
    }else if(opt.type==="cubemap"){
      for(const face of faceOrder){target.file("skyBoxes/"+skySlot+"/"+face+".png",await toPngBlob(await opt.faces[face].async("blob")));counts.skyBoxes++;}
      mapped.push(opt.label+" → skyBoxes/"+skySlot+"/{px,nx,py,ny,pz,nz}.png");
    }else if(opt.type==="equirect"){
      const faces=await panoramaToCube(await opt.file.async("blob"));
      for(const face of faceOrder){target.file("skyBoxes/"+skySlot+"/"+face+".png",faces[face]);counts.skyBoxes++;}
      mapped.push(opt.label+" → skyBoxes/"+skySlot+"/{px,nx,py,ny,pz,nz}.png (converted to 6 faces)");
    }
  }catch(err){unmapped.push("Skybox export failed: "+(err?.message||"error"));}
}
const armourMat={diamond:"diamond",iron:"iron",gold:"gold",golden:"gold",chainmail:"iron",leather:"wood"};
async function scaleTo64(blob){
  const bmp=await createImageBitmap(blob);
  const c=document.createElement("canvas");c.width=64;c.height=64;
  const ctx=c.getContext("2d");ctx.imageSmoothingEnabled=false;
  if(bmp.width===64&&bmp.height===32)ctx.drawImage(bmp,0,0,64,32);else ctx.drawImage(bmp,0,0,64,64);
  bmp.close();
  return await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error("armor atlas png failed")),"image/png"));
}
for(const f of images){
  const p=f.name.replace(/\\/g,"/");
  const am=p.match(/(?:^|\/)assets\/minecraft\/textures\/models\/armor\/([a-z0-9_]+)_layer_([12])\.(png|jpe?g|webp)$/i);
  if(!am)continue;
  const matRaw=am[1].toLowerCase(), layer=am[2];
  if(layer!=="1"){unmapped.push(p+" (armor layer_2 skipped — Bloxd uses single armour_2 atlas)");continue;}
  const mat=armourMat[matRaw];
  if(!mat){unmapped.push(p+" (skipped — no Bloxd armour equivalent for "+matRaw+")");continue;}
  const dest=mat+"_armour_2.png";
  if(used.has(dest)){unmapped.push(p+" (duplicate "+dest+")");continue;}
  try{
    let blob=await f.async("blob");
    if(!/\.png$/i.test(f.name))blob=await toPng(blob);
    blob=await scaleTo64(blob);
    used.add(dest);target.file("textures/"+dest,blob);mapped.push(p+" → textures/"+dest);
  }catch(err){unmapped.push(p+" (armor atlas failed: "+(err?.message||"error")+")");}
}
async function recolorBow(blob, targetTint){
  const bmp=await createImageBitmap(blob);
  const c=document.createElement("canvas");c.width=bmp.width;c.height=bmp.height;
  const ctx=c.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(bmp,0,0);bmp.close();
  const img=ctx.getImageData(0,0,c.width,c.height), d=img.data;
  let maxL=1;
  for(let i=0;i<d.length;i+=4){
    if(d[i+3]<40)continue;
    maxL=Math.max(maxL, 0.299*d[i]+0.587*d[i+1]+0.114*d[i+2]);
  }
  for(let i=0;i<d.length;i+=4){
    if(d[i+3]<40)continue;
    const L=(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2])/maxL;
    const tt=Math.pow(L,0.85);
    d[i]=Math.min(255,Math.round(targetTint.r*tt));
    d[i+1]=Math.min(255,Math.round(targetTint.g*tt));
    d[i+2]=Math.min(255,Math.round(targetTint.b*tt));
  }
  ctx.putImageData(img,0,0);
  return await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error("recolor failed")),"image/png"));
}
const bowTints={diamond:{r:45,g:220,b:200},gold:{r:245,g:195,b:40},iron:{r:175,g:175,b:185},stone:{r:120,g:120,b:120},wood:{r:155,g:100,b:45}};
const bowMats=["diamond","gold","iron","stone","wood"];
const bowFiles={};
for(const f of images){
  const p=f.name.replace(/\\/g,"/");
  const leaf=p.split("/").pop().toLowerCase();
  if(!/(?:^|\/)assets\/minecraft\/textures\/(?:item|items)\//i.test(p))continue;
  if(/^(bow|bow_standby)\.(png|jpe?g|webp)$/i.test(leaf))bowFiles.standby=f;
  else if(/^bow_pulling_0\.(png|jpe?g|webp)$/i.test(leaf))bowFiles.p0=f;
  else if(/^bow_pulling_1\.(png|jpe?g|webp)$/i.test(leaf))bowFiles.p1=f;
  else if(/^bow_pulling_2\.(png|jpe?g|webp)$/i.test(leaf))bowFiles.p2=f;
}
if(bowFiles.standby){
  try{
    const srcFrames=[
      {file:bowFiles.standby, suffix:"_bow.png", modelSuffix:" Bow"},
      {file:bowFiles.p0, suffix:"_bow_charging_2.png", modelSuffix:" Bowmetacharging2"},
      {file:bowFiles.p1, suffix:"_bow_charging_3.png", modelSuffix:" Bowmetacharging3"},
      {file:bowFiles.p2, suffix:"_bow_charging_4.png", modelSuffix:" Bowmetacharging4"}
    ];
    const loaded=[];
    for(const fr of srcFrames){
      if(!fr.file){loaded.push(null);continue;}
      let blob=await fr.file.async("blob");
      if(!/\.png$/i.test(fr.file.name))blob=await toPng(blob);
      loaded.push(blob);
    }
    for(const mat of bowMats){
      const matTitle=mat.charAt(0).toUpperCase()+mat.slice(1);
      for(let i=0;i<srcFrames.length;i++){
        const fr=srcFrames[i], src=loaded[i];
        if(!fr.file||!src)continue;
        const tex=mat+fr.suffix;
        const model=matTitle+fr.modelSuffix;
        if(used.has(tex)){unmapped.push(tex+" (duplicate)");continue;}
        let out=src;
        if(mat!=="diamond")out=await recolorBow(src, bowTints[mat]);
        used.add(tex);
        target.file("textures/"+tex,out);
        mapped.push((mat==="diamond"?fr.file.name.replace(/\\/g,"/")+" → ":"recolor → ")+"textures/"+tex);
        try{target.file("models/"+model+".glb",await makeItemGlb(out,model));counts.models++;}
        catch(err){unmapped.push(tex+" (bow GLB failed: "+err.message+")");}
      }
    }
  }catch(err){unmapped.push("Bow port failed: "+(err?.message||"error"));}
}
for(const f of images){
  const p=f.name.replace(/\\/g,"/");
  const m=p.match(/(?:^|\/)assets\/minecraft\/textures\/(?:block|blocks|item|items)\/(.+)\.(png|jpe?g|webp)$/i);
  const loose=p.match(/(?:^|\/)textures\/([^/]+)\.(png|jpe?g|webp)$/i);
  if(!m&&!loose){skipped++;continue;}
  const rel=m?m[1]:loose[1];
  if(rel.includes("/")){skipped++;continue;}
  const st=stem(p);
  if(/^(bow|bow_standby|bow_pulling_[012])$/.test(st)){continue;}
  const mappedName=mapName(p,null);
  if(!mappedName){unmapped.push(p+" (invalid texture name)");continue;}
  const dest=mappedName+".png";
  if(used.has(dest)){unmapped.push(p+" (duplicate destination: "+dest+")");continue;}
  let blob=await f.async("blob");
  if(!/\.png$/i.test(f.name)){try{blob=await toPng(blob);}catch{unmapped.push(p+" (could not convert to PNG)");continue;}}
  used.add(dest);target.file("textures/"+dest,blob);mapped.push(p+" → textures/"+dest);
  if(/(?:^|\/)assets\/minecraft\/textures\/(?:item|items)\//i.test(p)){
    const modelName=resolveItemModel(stem(p));
    if(modelName){try{target.file("models/"+modelName+".glb",await makeItemGlb(blob,modelName));counts.models++;}catch(err){unmapped.push(p+" (GLB failed: "+err.message+")");}}
    else unmapped.push(p+" (no confirmed Bloxd model equivalent; GLB not generated)");
  }
}
if($("include-css").checked)target.file("css/ported-interface.css",css(name));
target.folder("models");target.folder("skyBoxes");
output=await target.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:6}});
$("result-title").textContent=name;$("mapped-count").textContent=mapped.length;$("unmapped-count").textContent=unmapped.length;$("other-count").textContent=skipped;
$("report-note").textContent="GLBs: "+counts.models+". Skybox faces: "+counts.skyBoxes+(counts.skyBoxes?" → skyBoxes/"+skySlot+"/":"")+". Armor: *_armour_2. Bows: original→diamond_*, recolored→gold/iron/stone/wood.";
list("mapped-list",mapped,"No textures mapped.");list("unmapped-list",unmapped,"No unmapped images.");
results.hidden=false;download.disabled=false;setStatus("Conversion finished. Download and test the ZIP in Bloxd.","success");
}catch(err){console.error(err);setStatus("Conversion failed: "+(err?.message||"unknown error"),"error");}finally{convert.disabled=false;}
});
async function makeItemGlb(blob,label){
 const bitmap=await createImageBitmap(blob);
 const srcW=bitmap.width,srcH=bitmap.height;if(!srcW||!srcH)throw Error("empty image");
 const meshMax=32,meshW=Math.min(srcW,meshMax),meshH=Math.min(srcH,meshMax);
 const canvas=document.createElement("canvas");canvas.width=meshW;canvas.height=meshH;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.imageSmoothingEnabled=false;ctx.drawImage(bitmap,0,0,meshW,meshH);
 const {data}=ctx.getImageData(0,0,meshW,meshH);bitmap.close();
 const px=1/Math.max(meshW,meshH),thickness=1/64,positions=[],normals=[],uvs=[],indices=[];
 function addBox(x0,y0,x1,y1,z0,z1,u0,v0,u1,v1){
  const faces=[{p:[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],n:[0,0,1],uv:[[u0,v1],[u1,v1],[u1,v0],[u0,v0]]},{p:[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],n:[0,0,-1],uv:[[u1,v1],[u0,v1],[u0,v0],[u1,v0]]},{p:[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],n:[-1,0,0],uv:[[u0,v1],[u0,v1],[u0,v0],[u0,v0]]},{p:[[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],n:[1,0,0],uv:[[u1,v1],[u1,v1],[u1,v0],[u1,v0]]},{p:[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],n:[0,1,0],uv:[[u0,v0],[u1,v0],[u1,v0],[u0,v0]]},{p:[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],n:[0,-1,0],uv:[[u0,v1],[u1,v1],[u1,v1],[u0,v1]]}];
  faces.forEach(f=>{const base=positions.length/3;f.p.forEach((v,i)=>{positions.push(v[0],v[1],v[2]);normals.push(f.n[0],f.n[1],f.n[2]);uvs.push(f.uv[i][0],f.uv[i][1]);});indices.push(base,base+1,base+2,base,base+2,base+3);});
 }
 let opaque=0;
 for(let py=0;py<meshH;py++)for(let px_i=0;px_i<meshW;px_i++){
  const i=(py*meshW+px_i)*4;if(data[i+3]<16)continue;opaque++;
  addBox(px_i*px,(meshH-1-py)*px,(px_i+1)*px,(meshH-py)*px,0,thickness,px_i/meshW,py/meshH,(px_i+1)/meshW,(py+1)/meshH);
 }
 if(!opaque)throw Error("texture has no opaque pixels");
 if(positions.length/3>65535)throw Error("model would exceed Bloxd vertex limit");
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(let i=0;i<positions.length;i+=3){minX=Math.min(minX,positions[i]);maxX=Math.max(maxX,positions[i]);minY=Math.min(minY,positions[i+1]);maxY=Math.max(maxY,positions[i+1]);}
 const cx=(minX+maxX)/2,cy=(minY+maxY)/2;
 for(let i=0;i<positions.length;i+=3){positions[i]-=cx;positions[i+1]-=cy;positions[i+2]-=thickness/2;}
 const pos=new Float32Array(positions),nor=new Float32Array(normals),uv=new Float32Array(uvs);
 const use32=indices.length>65535,idx=use32?new Uint32Array(indices):new Uint16Array(indices);
 const imageBytes=new Uint8Array(await blob.arrayBuffer());
 let parts=[],views=[],byteLength=0;
 function push(src,target){const bytes=src instanceof Uint8Array?src:new Uint8Array(src.buffer,src.byteOffset,src.byteLength);const pad=(4-byteLength%4)%4;if(pad){parts.push(new Uint8Array(pad));byteLength+=pad;}const off=byteLength;parts.push(bytes);byteLength+=bytes.length;const view={buffer:0,byteOffset:off,byteLength:bytes.length};if(target!=null)view.target=target;views.push(view);return views.length-1;}
 const pvi=push(pos,34962),nvi=push(nor,34962),uvi=push(uv,34962),ivi=push(idx,34963),imi=push(imageBytes,null);
 const binary=new Uint8Array(byteLength);let cursor=0;for(const part of parts){binary.set(part,cursor);cursor+=part.length;}
 let bmin=[Infinity,Infinity,Infinity],bmax=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<pos.length;i+=3)for(let k=0;k<3;k++){bmin[k]=Math.min(bmin[k],pos[i+k]);bmax[k]=Math.max(bmax[k],pos[i+k]);}
 const nodeScale=[13.5,13.5,34.4];
 const gltf={asset:{version:"2.0",generator:"Bloxd Packs Port"},scene:0,scenes:[{nodes:[0]}],nodes:[{name:label,mesh:0,scale:nodeScale}],meshes:[{name:label,primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material:0}]}],materials:[{name:label+" texture",alphaMode:"MASK",alphaCutoff:0.05,doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0}}],textures:[{sampler:0,source:0}],samplers:[{magFilter:9728,minFilter:9728,wrapS:33071,wrapT:33071}],images:[{bufferView:imi,mimeType:"image/png"}],buffers:[{byteLength:binary.length}],bufferViews:views,accessors:[{bufferView:pvi,componentType:5126,count:pos.length/3,type:"VEC3",min:bmin,max:bmax},{bufferView:nvi,componentType:5126,count:nor.length/3,type:"VEC3"},{bufferView:uvi,componentType:5126,count:uv.length/2,type:"VEC2"},{bufferView:ivi,componentType:use32?5125:5123,count:idx.length,type:"SCALAR"}]};
 let jsonBytes=new TextEncoder().encode(JSON.stringify(gltf));const jp=(4-jsonBytes.length%4)%4;if(jp){const n=new Uint8Array(jsonBytes.length+jp);n.fill(0x20);n.set(jsonBytes);jsonBytes=n;}
 const bp=(4-binary.length%4)%4,binPadded=new Uint8Array(binary.length+bp);binPadded.set(binary);
 const total=12+8+jsonBytes.length+8+binPadded.length,glb=new ArrayBuffer(total),dv=new DataView(glb);let o=0;
 dv.setUint32(o,0x46546c67,true);o+=4;dv.setUint32(o,2,true);o+=4;dv.setUint32(o,total,true);o+=4;
 dv.setUint32(o,jsonBytes.length,true);o+=4;dv.setUint32(o,0x4e4f534a,true);o+=4;new Uint8Array(glb,o,jsonBytes.length).set(jsonBytes);o+=jsonBytes.length;
 dv.setUint32(o,binPadded.length,true);o+=4;dv.setUint32(o,0x004e4942,true);o+=4;new Uint8Array(glb,o,binPadded.length).set(binPadded);
 return new Blob([glb],{type:"model/gltf-binary"});
}
async function panoramaToCube(blob){
  const bmp = await createImageBitmap(blob);
  const w = bmp.width, h = bmp.height;
  if (w < 8 || h < 8) { bmp.close(); throw Error("sky image too small"); }
  const ratio = w / h;
  function canvasFace(size) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    return c;
  }
  async function canvasToPng(c) {
    return await new Promise((res, rej) =>
      c.toBlob(b => b ? res(b) : rej(Error("png failed")), "image/png")
    );
  }
  async function cropCell(sx, sy, sw, sh, outSize) {
    const c = canvasFace(outSize);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, outSize, outSize);
    return await canvasToPng(c);
  }
  if (ratio > 1.7 && ratio < 2.3) {
    const src = document.createElement("canvas");
    src.width = w; src.height = h;
    const sctx = src.getContext("2d", { willReadFrequently: true });
    sctx.drawImage(bmp, 0, 0);
    const readData = sctx.getImageData(0, 0, w, h);
    const faceSize = Math.min(512, Math.max(128, Math.floor(w / 4)));
    function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
    function mod(x, n) { return ((x % n) + n) % n; }
    function copyBilinear(xFrom, yFrom, write, to) {
      const { width, height, data } = readData;
      const xl = clamp(Math.floor(xFrom), 0, width - 1);
      const xr = clamp(Math.ceil(xFrom), 0, width - 1);
      const xf = xFrom - xl;
      const yl = clamp(Math.floor(yFrom), 0, height - 1);
      const yr = clamp(Math.ceil(yFrom), 0, height - 1);
      const yf = yFrom - yl;
      const idx = (x, y) => 4 * (y * width + x);
      const p00 = idx(xl, yl), p10 = idx(xr, yl), p01 = idx(xl, yr), p11 = idx(xr, yr);
      for (let c = 0; c < 3; c++) {
        const p0 = data[p00 + c] * (1 - xf) + data[p10 + c] * xf;
        const p1 = data[p01 + c] * (1 - xf) + data[p11 + c] * xf;
        write.data[to + c] = Math.round(p0 * (1 - yf) + p1 * yf);
      }
      write.data[to + 3] = 255;
    }
    const orientations = {
      pz: (o, x, y) => { o.x = -1; o.y = -x; o.z = -y; },
      nz: (o, x, y) => { o.x =  1; o.y =  x; o.z = -y; },
      px: (o, x, y) => { o.x =  x; o.y = -1; o.z = -y; },
      nx: (o, x, y) => { o.x = -x; o.y =  1; o.z = -y; },
      py: (o, x, y) => { o.x = -y; o.y = -x; o.z =  1; },
      ny: (o, x, y) => { o.x =  y; o.y = -x; o.z = -1; }
    };
    const faces = {};
    const cube = {};
    for (const [name, orient] of Object.entries(orientations)) {
      const write = new ImageData(faceSize, faceSize);
      for (let x = 0; x < faceSize; x++) {
        for (let y = 0; y < faceSize; y++) {
          const to = 4 * (y * faceSize + x);
          orient(cube, 2 * (x + 0.5) / faceSize - 1, 2 * (y + 0.5) / faceSize - 1);
          const r = Math.sqrt(cube.x * cube.x + cube.y * cube.y + cube.z * cube.z) || 1;
          const lon = mod(Math.atan2(cube.y, cube.x), 2 * Math.PI);
          const lat = Math.acos(cube.z / r);
          copyBilinear(w * lon / (Math.PI * 2) - 0.5, h * lat / Math.PI - 0.5, write, to);
        }
      }
      const c = canvasFace(faceSize);
      c.getContext("2d").putImageData(write, 0, 0);
      faces[name] = await canvasToPng(c);
    }
    bmp.close();
    return faces;
  }
  if (Math.abs(ratio - 1.5) < 0.2) {
    const cw = Math.floor(w / 3), ch = Math.floor(h / 2);
    const size = Math.min(cw, ch, 512);
    const faces = {
      ny: await cropCell(0,      0,  cw, ch, size),
      py: await cropCell(cw,     0,  cw, ch, size),
      nz: await cropCell(cw * 2, 0,  cw, ch, size),
      nx: await cropCell(0,      ch, cw, ch, size),
      pz: await cropCell(cw,     ch, cw, ch, size),
      px: await cropCell(cw * 2, ch, cw, ch, size)
    };
    bmp.close();
    return faces;
  }
  if (Math.abs(ratio - 4 / 3) < 0.15 && w >= 4 * 64) {
    const s = Math.floor(w / 4);
    if (h >= 3 * s) {
      const faces = {
        py: await cropCell(s, 0, s, s, Math.min(s, 512)),
        nx: await cropCell(0, s, s, s, Math.min(s, 512)),
        pz: await cropCell(s, s, s, s, Math.min(s, 512)),
        px: await cropCell(2 * s, s, s, s, Math.min(s, 512)),
        nz: await cropCell(3 * s, s, s, s, Math.min(s, 512)),
        ny: await cropCell(s, 2 * s, s, s, Math.min(s, 512))
      };
      bmp.close();
      return faces;
    }
  }
  const size = Math.min(512, Math.max(w, h));
  async function stretchFull() {
    const c = canvasFace(size);
    c.getContext("2d").drawImage(bmp, 0, 0, w, h, 0, 0, size, size);
    return await canvasToPng(c);
  }
  async function stretchStrip(y0, y1) {
    const c = canvasFace(size);
    const sh = Math.max(1, y1 - y0);
    c.getContext("2d").drawImage(bmp, 0, y0, w, sh, 0, 0, size, size);
    return await canvasToPng(c);
  }
  const topH = Math.max(1, Math.floor(h * 0.35));
  const botY = Math.floor(h * 0.65);
  const faces = {
    px: await stretchFull(),
    nx: await stretchFull(),
    pz: await stretchFull(),
    nz: await stretchFull(),
    py: await stretchStrip(0, topH),
    ny: await stretchStrip(botY, h)
  };
  bmp.close();
  return faces;
}
async function toPngBlob(blob){
  if(/png/i.test(blob.type||""))return blob;
  return await toPng(blob);
}
function toPng(blob){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(blob),img=new Image();img.onload=()=>{try{const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext("2d").drawImage(img,0,0);c.toBlob(b=>b?resolve(b):reject(Error("PNG conversion failed")),"image/png");}catch(e){reject(e);}finally{URL.revokeObjectURL(url);}};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error("Unsupported image"));};img.src=url;});}
download.addEventListener("click",()=>{if(!output)return;const url=URL.createObjectURL(output),a=document.createElement("a");a.href=url;a.download=clean($("pack-name").value)+"-bloxd.zip";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
})();
