import{chatKey,decrypt}from'./crypto';
import{supabase}from'./supabase';

// Working out a chat key and unlocking a message are the slow parts of opening a chat, so each is done once.
// Kept in memory only, and forgotten on sign-out.
let keys=new WeakMap(),plain=new Map();
export function keyFor(priv,theirKey){
 let mine=keys.get(priv);if(!mine)keys.set(priv,mine=new Map());
 const id=JSON.stringify(theirKey);
 if(!mine.has(id))mine.set(id,chatKey(priv,theirKey).catch(e=>{mine.delete(id);throw e}));
 return mine.get(id);
}
export async function read(priv,theirKey,m,aad){
 const id=m.id+m.iv;if(plain.has(id))return plain.get(id);
 const text=await decrypt(await keyFor(priv,theirKey),m.iv,m.ciphertext,aad);
 if(plain.size>5000)plain=new Map();
 plain.set(id,text);return text;
}
// Half-written messages, kept while the app is open.
export const drafts=new Map();
supabase?.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){keys=new WeakMap();plain=new Map();drafts.clear()}});
