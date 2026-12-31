const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'https://messages.dhentertainment.co.uk','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,OPTIONS'}});

async function createUser(request,env){
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{'access-control-allow-origin':'https://messages.dhentertainment.co.uk','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,OPTIONS'}});
 if(request.method!=='POST')return json(405,{error:'Method not allowed'});
 const url=env.SUPABASE_URL,key=env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return json(503,{error:'Account provisioning is not configured on this Worker.'});
 const token=(request.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
 if(!token)return json(401,{error:'Sign in required'});
 const headers={'apikey':key,'authorization':'Bearer '+key,'content-type':'application/json'};
 const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:key,authorization:'Bearer '+token}});
 if(!auth.ok)return json(401,{error:'Invalid session'});
 const user=await auth.json();
 const profile=await fetch(url+'/rest/v1/profiles?id=eq.'+encodeURIComponent(user.id)+'&select=role',{headers});
 const rows=await profile.json();
 let allowed=profile.ok&&rows?.[0]?.role==='admin';
 // Super admins (owner permission) count as admins too.
 if(!allowed){const perms=await fetch(url+'/rest/v1/rpc/admin_panel_my_permissions',{method:'POST',headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},body:'{}'});const list=perms.ok?await perms.json():[];allowed=Array.isArray(list)&&list.includes('owner')}
 if(!allowed)return json(403,{error:'Administrator access required'});
 let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
 const email=String(body?.email||'').trim().toLowerCase(),password=String(body?.password||'');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json(400,{error:'Enter a valid email'});
 if(password.length<12)return json(400,{error:'Password must be at least 12 characters'});
 const created=await fetch(url+'/auth/v1/admin/users',{method:'POST',headers,body:JSON.stringify({email,password,email_confirm:true,user_metadata:{display_name:email.split('@')[0]}})});
 const result=await created.json();if(!created.ok)return json(400,{error:result.msg||result.message||'Could not create account'});
 return json(200,{user:{id:result.id,email:result.email}});
}

export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/api/health')return json(200,{ok:true,service:'ns-messenger',provisioningConfigured:Boolean(env.SUPABASE_URL&&env.SUPABASE_SERVICE_ROLE_KEY)});
 if(path==='/api/create-user')return createUser(request,env);
 return new Response('Not found',{status:404});
}};
