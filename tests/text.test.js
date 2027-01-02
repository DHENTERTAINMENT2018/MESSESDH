import test from'node:test';
import assert from'node:assert/strict';
import{merge,onlyEmoji,pieces,unwrap,wrap}from'../src/text.js';

const links=t=>pieces(t).filter(p=>p.href).map(p=>p.href);
test('links: only real web links, without the full stop after them',()=>{
 assert.deepEqual(links('see https://nsmessages.co.uk. ok'),['https://nsmessages.co.uk/']);
 assert.deepEqual(links('www.bbc.co.uk/news, and (https://a.com/b)'),['https://www.bbc.co.uk/news','https://a.com/b']);
 assert.deepEqual(links('https://en.wikipedia.org/wiki/A_(b)'),['https://en.wikipedia.org/wiki/A_(b)']);
 assert.deepEqual(links('javascript:alert(1) data:text/html,x http://localhost hi.there'),[]);
});
test('links: no text is lost',()=>{for(const t of['','a https://x.co b www.y.com!','"https://x.co"'])assert.equal(pieces(t).map(p=>p.text).join(''),t)});
test('big emoji: one to three emoji only',()=>{
 for(const t of['😂','❤️','👍🏽','👨‍👩‍👧','🇬🇧','🔥🔥🔥','😂 😂'])assert.equal(onlyEmoji(t),true,t);
 for(const t of['','hi','😂 hi','🔥🔥🔥🔥','123','#'])assert.equal(onlyEmoji(t),false,t);
});
test('message format: replies survive, plain text that looks like JSON is left alone',()=>{
 assert.deepEqual(unwrap(wrap('hi',{id:'1',username:'bob',text:'x'.repeat(300)})),{text:'hi',replyTo:{id:'1',username:'bob',text:'x'.repeat(240)}});
 assert.deepEqual(unwrap(wrap('hi')),{text:'hi',replyTo:null});
 for(const t of['hello','{"v":2','{"a":1}','ns-voice:{}','{"v":2,"text":5}'])assert.deepEqual(unwrap(t),{text:t,replyTo:null});
});
test('merge: updates in place, adds new ones in time order',()=>{
 const a={id:'a',created_at:'2026-01-01T10:00:00Z',text:'1'},b={id:'b',created_at:'2026-01-01T10:02:00Z'};
 assert.equal(merge([a,b],{id:'a',text:'2'})[0].text,'2');
 assert.deepEqual(merge([a,b],{id:'c',created_at:'2026-01-01T10:01:00Z'}).map(x=>x.id),['a','c','b']);
});
