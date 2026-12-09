const ZL=JSON.parse(atob(window.__zl0+window.__zl1+window.__zl2));
function applyArmourRemap(ctx,srcCanvas){
  const work=document.createElement("canvas");
  work.width=64;work.height=64;
  const wctx=work.getContext("2d");
  wctx.imageSmoothingEnabled=false;
  wctx.drawImage(srcCanvas,0,0);

  for(const n of ZL){
    const tmp=document.createElement("canvas");
    const tctx=tmp.getContext("2d");
    tctx.imageSmoothingEnabled=false;
    if(n.type==="delete"){
      wctx.clearRect(n.sx,n.sy,n.sw,n.sh);
    }else if(n.type==="move"){
      tmp.width=n.sw;tmp.height=n.sh;
      tctx.drawImage(work,n.sx,n.sy,n.sw,n.sh,0,0,n.sw,n.sh);
      wctx.clearRect(n.sx,n.sy,n.sw,n.sh);
      wctx.drawImage(tmp,0,0,n.sw,n.sh,n.dx,n.dy,n.sw,n.sh);
    }else if(n.type==="copy"||n.type==="duplicate"){
      tmp.width=n.sw;tmp.height=n.sh;
      tctx.drawImage(work,n.sx,n.sy,n.sw,n.sh,0,0,n.sw,n.sh);
      wctx.drawImage(tmp,0,0,n.sw,n.sh,n.dx,n.dy,n.sw,n.sh);
    }else if(n.type==="resize"){
      tmp.width=n.sw;tmp.height=n.sh;
      tctx.clearRect(0,0,n.sw,n.sh);
      tctx.drawImage(work,n.sx,n.sy,n.sw,n.sh,0,0,n.sw,n.sh);
      wctx.clearRect(n.sx,n.sy,n.sw,n.sh);
      wctx.drawImage(tmp,0,0,n.sw,n.sh,n.dx,n.dy,n.nw,n.nh);
    }
  }

  const mask=document.createElement("canvas");mask.width=64;mask.height=64;
  const mctx=mask.getContext("2d");mctx.fillStyle="#fff";
  for(const n of ZL){
    if(n.type==="move"||n.type==="copy"||n.type==="duplicate")
      mctx.fillRect(n.dx,n.dy,n.sw,n.sh);
    else if(n.type==="resize")
      mctx.fillRect(n.dx,n.dy,n.nw,n.nh);
  }
  wctx.globalCompositeOperation="destination-in";
  wctx.drawImage(mask,0,0);
  wctx.globalCompositeOperation="source-over";

  ctx.clearRect(0,0,64,64);
  ctx.drawImage(work,0,0);
}
(function(){
  const orig=HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob=function(cb,type,quality){
    if(this.width===64&&this.height===64&&!this.__bloxdArmorRemapped){
      try{
        const ctx=this.getContext("2d");
        if(ctx){applyArmourRemap(ctx,this);this.__bloxdArmorRemapped=true;}
      }catch(e){console.warn("[armor-remap]",e);}
    }
    return orig.call(this,cb,type,quality);
  };
})();
