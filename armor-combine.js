const ZL=JSON.parse(atob(window.__zl0+window.__zl1+window.__zl2));
function applyArmourRemap(ctx,srcCanvas){
  for(const n of ZL){
    const tmp=document.createElement("canvas");
    const tctx=tmp.getContext("2d");
    if(n.type==="delete"){ctx.clearRect(n.sx,n.sy,n.sw,n.sh);}
    else if(n.type==="move"){
      tmp.width=n.sw;tmp.height=n.sh;
      tctx.drawImage(srcCanvas,n.sx,n.sy,n.sw,n.sh,0,0,n.sw,n.sh);
      ctx.clearRect(n.sx,n.sy,n.sw,n.sh);
      ctx.drawImage(tmp,0,0,n.sw,n.sh,n.dx,n.dy,n.sw,n.sh);
    }else if(n.type==="copy"||n.type==="duplicate"){
      tmp.width=n.sw;tmp.height=n.sh;
      tctx.drawImage(srcCanvas,n.sx,n.sy,n.sw,n.sh,0,0,n.sw,n.sh);
      ctx.drawImage(tmp,0,0,n.sw,n.sh,n.dx,n.dy,n.sw,n.sh);
    }else if(n.type==="resize"){
      tmp.width=n.sw;tmp.height=n.sh;
      tctx.drawImage(srcCanvas,n.sx,n.sy,n.sw,n.sh,0,0,n.sw,n.sh);
      ctx.clearRect(n.sx,n.sy,n.sw,n.sh);
      const prev=ctx.imageSmoothingEnabled;ctx.imageSmoothingEnabled=false;
      ctx.drawImage(tmp,0,0,n.sw,n.sh,n.dx,n.dy,n.nw,n.nh);
      ctx.imageSmoothingEnabled=prev;
    }
  }
  const mask=document.createElement("canvas");mask.width=64;mask.height=64;
  const mctx=mask.getContext("2d");mctx.fillStyle="#fff";
  for(const n of ZL){
    if(n.type==="move"||n.type==="copy"||n.type==="duplicate")mctx.fillRect(n.dx,n.dy,n.sw,n.sh);
    else if(n.type==="resize")mctx.fillRect(n.dx,n.dy,n.nw,n.nh);
  }
  const prev=ctx.globalCompositeOperation;
  ctx.globalCompositeOperation="destination-in";
  ctx.drawImage(mask,0,0);
  ctx.globalCompositeOperation=prev;
}
(function(){
  const orig=HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob=function(cb,type,quality){
    if(this.width===64&&this.height===64){
      try{const ctx=this.getContext("2d");if(ctx)applyArmourRemap(ctx,this);}
      catch(e){console.warn("[armor-remap]",e);}
    }
    return orig.call(this,cb,type,quality);
  };
})();
