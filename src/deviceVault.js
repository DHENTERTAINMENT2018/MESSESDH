const DB_NAME='ns-messenger-device-vault';
const STORE='identities';
function openVault(){return new Promise((resolve,reject)=>{const request=indexedDB.open(DB_NAME,1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE)};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
async function withStore(mode,work){const db=await openVault();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let result;work(store,value=>{result=value});tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
export async function saveRememberedIdentity(userId,key){return withStore('readwrite',(store)=>store.put(key,userId))}
export async function getRememberedIdentity(userId){return withStore('readonly',(store,set)=>{const req=store.get(userId);req.onsuccess=()=>set(req.result||null);req.onerror=()=>set(null)})}
export async function clearRememberedIdentity(userId){if(!userId)return;return withStore('readwrite',(store)=>store.delete(userId))}
