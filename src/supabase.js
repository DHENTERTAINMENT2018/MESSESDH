import { createClient } from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL, key=import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase=url&&key?createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,experimental:{passkey:true}}}):null;
export async function functionError(error,fallback){try{const body=await error?.context?.json();if(body?.error)return body.error}catch{}return fallback}
export const onUserChange=handler=>{let last;return supabase.auth.onAuthStateChange((_,s)=>{const id=s?.user?.id||null;if(id===last)return;last=id;setTimeout(()=>handler(s),0)})};
