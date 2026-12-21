'use strict';
(() => {
  const RELEASE = 'locator/v1.0.0/stable/1';
  const ITERATIONS = 600000;
  const PAYLOAD = './app.enc.json?v=1.0.0-stable-1';
  const DB = 'locator.activation.v1', STORE = 'keys';
  const $ = id => document.getElementById(id);
  const enc = new TextEncoder();
  const message = text => { $('activation-status').textContent = text; };
  let envelope, busy = false, executed = false;
  function bytes(value, min, max = min) {
    if (typeof value !== 'string' || value.length > Math.ceil(max/3)*4 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4) throw Error('Invalid encoding');
    const binary = atob(value);
    if (btoa(binary) !== value || binary.length < min || binary.length > max) throw Error('Invalid size');
    return Uint8Array.from(binary, c => c.charCodeAt(0));
  }
  function validate(o) {
    if (!o || o.schema !== 1 || o.release !== RELEASE || o.kdf !== 'PBKDF2-SHA256' ||
        o.iterations !== ITERATIONS || o.cipher !== 'AES-256-GCM') throw Error('Unsupported envelope');
    return {salt:bytes(o.salt,16), iv:bytes(o.iv,12), ciphertext:bytes(o.ciphertext,17,1048576)};
  }
  async function derive(password, e) {
    const material = await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:e.salt,iterations:ITERATIONS},
      material,{name:'AES-GCM',length:256},false,['decrypt']);
  }
  function validKey(key) {
    return key && key.type==='secret' && key.extractable===false && key.algorithm?.name==='AES-GCM' &&
      key.algorithm.length===256 && key.usages.length===1 && key.usages[0]==='decrypt';
  }
  async function decrypt(key,e) {
    if (!validKey(key)) throw Error('Invalid key');
    return crypto.subtle.decrypt({name:'AES-GCM',iv:e.iv,additionalData:enc.encode(RELEASE),tagLength:128},key,e.ciphertext);
  }
  // IndexedDB operations are optional and bounded. A denied or blocked database never prevents activation.
  function keyStore(mode,key) {
    return new Promise(resolve => {
      let db, settled=false;
      const finish = result => { if(settled)return;settled=true;clearTimeout(timer);try{db?.close();}catch{}resolve(result); };
      const timer = setTimeout(()=>finish(null),2000);
      try {
        const request = indexedDB.open(DB,1);
        request.onupgradeneeded = () => { if(!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE); };
        request.onerror = request.onblocked = () => finish(null);
        request.onsuccess = () => {
          db=request.result;
          if(settled){db.close();return;}
          try{
            const tx=db.transaction(STORE,mode);
            const store=tx.objectStore(STORE);
            const op=mode==='readonly'?store.get(RELEASE):store.put(key,RELEASE);
            tx.oncomplete=()=>finish(mode==='readonly'?op.result:true);
            tx.onerror=tx.onabort=()=>finish(null);
          } catch {finish(null);}
        };
      } catch {finish(null);}
    });
  }
  async function execute(clear) {
    if (executed) throw Error('Already started');
    const code = new TextDecoder('utf-8',{fatal:true}).decode(clear);
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    try {
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src=url;
        script.onload=()=>{script.remove();resolve();};
        script.onerror=()=>{script.remove();reject(Error('Execution failed'));};
        document.head.appendChild(script);
      });
      if(window.locatorAppReady!==true) throw Error('Initialization failed');
      executed=true;
      $('activation').hidden=true;
      $('locator-shell').hidden=false;
    } finally {URL.revokeObjectURL(url);}
  }
  function setBusy(value){busy=value;$('activation-submit').disabled=value;$('activation-password').disabled=value;}
  $('activation-form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||executed||!envelope)return;
    const password=$('activation-password').value;
    $('activation-password').value='';
    if(!password){message('Enter the release password.');return;}
    setBusy(true);message('Activating…');
    try {
      const key=await derive(password,envelope);
      let clear;
      try {clear=await decrypt(key,envelope);} catch {message('Incorrect password or damaged encrypted file. Try again.');return;}
      try {await execute(clear);} catch {message('Authenticated, but startup failed. Reload the app.');return;}
      if($('activation-remember').checked) await keyStore('readwrite',key);
    } catch {message('Activation failed. Reload and try again.');}
    finally {if(!executed)setBusy(false);}
  });
  async function boot(){
    setBusy(true);message('Checking release…');
    if(!window.isSecureContext||!globalThis.crypto?.subtle){message('Open with HTTPS or trusted localhost.');return;}
    if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
    try {
      const response=await fetch(PAYLOAD);
      if(!response.ok)throw Error('Missing payload');
      envelope=validate(await response.json());
    } catch {message('Encrypted release unavailable or invalid. Reload after checking deployment.');return;}
    const remembered=await keyStore('readonly');
    if(validKey(remembered)){
      let clear;
      try {clear=await decrypt(remembered,envelope);} catch {/* stale or corrupt key: prompt */}
      if(clear){
        try {await execute(clear);return;} catch {message('Authenticated, but startup failed. Reload the app.');return;}
      }
    }
    setBusy(false);message('Enter the release password.');
  }
  void boot();
})();
