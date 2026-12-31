const DB_NAME='ns-messenger-device-vault';
const STORE='identities';
function openVault(){return new Promise((resolve,reject)=>{const request=indexedDB.open(DB_NAME,1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE)};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
async function withStore(mode,work){const db=await openVault();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let result;work(store,value=>{result=value});tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
const REMEMBER_MS=30*24*60*60*1000;
// "Remember me" only works in the installed home-screen app (PWA), not in a normal browser tab.
export const isInstalledApp=()=>{try{return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true}catch{return false}};
// Some accounts remember for less time (asked for by the account holders): @daniel and @luke_r 5 days.
const SHORT_REMEMBER={'39495659-4431-4246-b582-1a4e6678e667':5*24*60*60*1000,'504c9e69-5afd-4153-8a42-f5be61840c66':5*24*60*60*1000};
export async function saveRememberedIdentity(userId,key){if(!isInstalledApp())return;return withStore('readwrite',(store)=>store.put({key,expires:Date.now()+(SHORT_REMEMBER[userId]||REMEMBER_MS)},userId))}
export async function getRememberedIdentity(userId){
 if(!isInstalledApp())return null;
 const saved=await withStore('readonly',(store,set)=>{const req=store.get(userId);req.onsuccess=()=>set(req.result||null);req.onerror=()=>set(null)});
 if(!saved)return null;
 // Older saves had no expiry: give them 30 days from now.
 if(!saved.expires){await saveRememberedIdentity(userId,saved);return saved}
 const cap=SHORT_REMEMBER[userId];if(cap&&saved.expires>Date.now()+cap){saved.expires=Date.now()+cap;await withStore('readwrite',store=>store.put(saved,userId))}
 if(Date.now()>saved.expires){await clearRememberedIdentity(userId);return null}
 return saved.key;
}
export async function clearRememberedIdentity(userId){if(!userId)return;return withStore('readwrite',(store)=>store.delete(userId))}

// Passkeys: after a passkey sign-in this device can unlock your messages without your password.
// Works in the browser too, but only straight after a passkey sign-in (see Passkeys.jsx).
const PK=id=>'passkey:'+id;
export async function savePasskeyIdentity(userId,key){return withStore('readwrite',(store)=>store.put({key,expires:Date.now()+(SHORT_REMEMBER[userId]||REMEMBER_MS)},PK(userId)))}
export async function getPasskeyIdentity(userId){
 const saved=await withStore('readonly',(store,set)=>{const req=store.get(PK(userId));req.onsuccess=()=>set(req.result||null);req.onerror=()=>set(null)});
 if(!saved)return null;
 if(Date.now()>saved.expires){await clearPasskeyIdentity(userId);return null}
 return saved.key;
}
export async function clearPasskeyIdentity(userId){if(!userId)return;return withStore('readwrite',(store)=>store.delete(PK(userId)))}
