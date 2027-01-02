import{supabase}from'./supabase';

// Reactions in direct chats, mute and leaving groups need the chat_upgrade database migration.
// Until it has been applied the app hides them and works as before; afterwards they appear on the next refresh.
let known=null;
export function chatUpgrade(){
 return known||(known=supabase.rpc('get_team_chats').then(({error})=>{if(error&&error.code!=='PGRST202')known=null;return!error},()=>{known=null;return false}));
}
