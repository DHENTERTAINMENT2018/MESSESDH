import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const productionOrigin="https://nsmessages.co.uk";
const allowedOrigins=new Set([productionOrigin, "https://messages.dhentertainment.co.uk", "https://www.nsmessages.co.uk", "https://dh-messenger.pages.dev","http://localhost:5173"]);
const cors=(o:string|null)=>({"access-control-allow-origin":o&&allowedOrigins.has(o)?o:productionOrigin,"access-control-allow-headers":"authorization, apikey, content-type, x-client-info","access-control-allow-methods":"POST, OPTIONS","vary":"Origin"});
const reply=(status:number,body:unknown,o:string|null)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store",...cors(o)}});
Deno.serve(async(req:Request)=>{
 const o=req.headers.get("origin");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(o)});
 if(req.method!=="POST")return reply(405,{error:"Method not allowed"},o);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),anon=Deno.env.get("SUPABASE_ANON_KEY");
 if(!url||!key||!anon)return reply(503,{error:"Moderation service unavailable"},o);
 const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
 if(!token)return reply(401,{error:"Sign in required"},o);
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user:actor},error:authError}=await admin.auth.getUser(token);
 if(authError||!actor)return reply(401,{error:"Invalid session"},o);
 let body:any;try{body=await req.json()}catch{return reply(400,{error:"Invalid JSON"},o)}
 const target=String(body.user_id||""),action=String(body.action||""),reason=String(body.reason||"").trim().slice(0,500);
 if(!/^[0-9a-f-]{36}$/i.test(target)||!["warn","ban","unban","delete"].includes(action)||reason.length<3)return reply(400,{error:"A valid account, action and reason are required"},o);
 const asActor=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:isOwner,error:ownerCheckError}=await asActor.rpc("admin_panel_can",{p_perm:"owner"});
 if(ownerCheckError)return reply(503,{error:"Could not verify administrator authority"},o);
 if(isOwner!==true){
   const {data:allowed,error:permissionError}=await asActor.rpc("admin_panel_can",{p_perm:action==="delete"?"delete_users":"moderate"});
   if(permissionError||allowed!==true)return reply(403,{error:"You do not have permission, or the admin panel is locked"},o);
 }
 if(target===actor.id)return reply(400,{error:"You cannot moderate your own account"},o);
 const {data:targetProfile,error:targetError}=await admin.from("profiles").select("id,username,role").eq("id",target).maybeSingle();
 if(targetError||!targetProfile)return reply(404,{error:"Account not found"},o);
 const {data:isTargetStaff,error:staffError}=await admin.rpc("admin_panel_is_staff",{p_uid:target});
 if(staffError)return reply(503,{error:"Could not verify target account permissions"},o);
 if(isTargetStaff===true&&isOwner!==true)return reply(403,{error:"Staff and Full Admin accounts are protected. Only a Super Admin can moderate staff."},o);
 if(action==="delete"&&body.confirm_delete!==true)return reply(400,{error:"Explicit delete confirmation required"},o);
 if(action==="warn"){
   // Also writes the moderation history entry.
   const {error}=await admin.rpc("moderation_warn",{p_user:target,p_reason:reason,p_by:actor.id,p_meta:{username:targetProfile.username}});
   if(error)return reply(400,{error:error.message},o);
   return reply(200,{ok:true,action,username:targetProfile.username},o);
 }
 if(action==="ban"){
   // Lengths like 30m, 12h, 30d or 2w. "permanent" (or anything else) means 100 years.
   const unitMs:{[k:string]:number}={m:60e3,h:3600e3,d:86400e3,w:604800e3};
   const mt=/^(\d{1,7})([mhdw])$/.exec(String(body.duration||""));
   const ms=mt?Math.min(Number(mt[1])*unitMs[mt[2]],100*365*86400e3):100*365*86400e3;
   const until=new Date(Date.now()+ms).toISOString();
   // Stored by the site, so the person can still sign in and see the banned screen.
   const {error}=await admin.rpc("moderation_set_ban",{p_user:target,p_until:until,p_reason:reason,p_by:actor.id});
   if(error)return reply(500,{error:"Could not ban account"},o);
   await admin.auth.admin.updateUserById(target,{ban_duration:"none"});
 }else if(action==="unban"){
   const {error}=await admin.rpc("moderation_set_ban",{p_user:target,p_until:null,p_reason:reason,p_by:actor.id});
   if(error)return reply(500,{error:"Could not lift ban"},o);
   await admin.auth.admin.updateUserById(target,{ban_duration:"none"});
 }else{
   const {data:ownedGroups,error:groupsError}=await admin.from("group_conversations").select("id").eq("created_by",target);
   if(groupsError)return reply(500,{error:"Could not prepare group ownership transfer"},o);
   for(const group of ownedGroups||[]){
     const {data:successor,error:memberError}=await admin.from("group_members").select("user_id").eq("group_id",group.id).neq("user_id",target).order("added_at",{ascending:true}).limit(1).maybeSingle();
     if(memberError)return reply(500,{error:"Could not inspect group membership"},o);
     if(successor){
       const {error}=await admin.from("group_conversations").update({created_by:successor.user_id}).eq("id",group.id);
       if(error)return reply(500,{error:"Could not transfer group ownership"},o);
     }else{
       const {error}=await admin.from("group_conversations").delete().eq("id",group.id);
       if(error)return reply(500,{error:"Could not remove empty group"},o);
     }
   }
   const {error:logError}=await admin.from("moderation_actions").insert({account_id:target,action:"delete",reason,performed_by:actor.id,metadata:{username:targetProfile.username}});
   if(logError)return reply(500,{error:"Could not record moderation action"},o);
   const {error}=await admin.auth.admin.deleteUser(target);
   if(error)return reply(500,{error:"Could not delete account"},o);
   return reply(200,{ok:true,action,username:targetProfile.username},o);
 }
 const {error:logError}=await admin.from("moderation_actions").insert({account_id:target,action,reason,performed_by:actor.id,metadata:{username:targetProfile.username,duration:action==="ban"?String(body.duration||"permanent"):undefined}});
 if(logError)return reply(500,{error:"Action applied but audit logging failed; contact support immediately"},o);
 return reply(200,{ok:true,action,username:targetProfile.username},o);
});
