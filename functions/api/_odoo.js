// The only site these endpoints may ever read from.
export const ORIGIN='https://dhentertainment.odoo.com';
export const TTL=900;
export const UA={'user-agent':'Mozilla/5.0 (compatible; BusinessPage/1.0)'};
// Turns any link found on the website into a clean same-site URL, or null if it points elsewhere.
export function own(href,base=ORIGIN){try{const u=new URL(href,base);if(u.hostname==='dhentertainment.co.uk'||u.hostname==='www.dhentertainment.co.uk'||u.origin===ORIGIN.replace('https:','http:'))return new URL(u.pathname+u.search,ORIGIN);return u.origin===ORIGIN?u:null}catch{return null}}
// Pictures only: uploaded images and stock photos, never the decorative background shapes.
export const isPicture=path=>/^\/(web\/image|unsplash|web_editor\/image|html_editor\/image|[a-z_]+\/static)\//.test(path)&&!/\/shapes?\//.test(path);
