// Chat times: just the time today, otherwise day and time.
export const when=v=>{const d=new Date(v),time=d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});return d.toDateString()===new Date().toDateString()?time:d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+', '+time};
