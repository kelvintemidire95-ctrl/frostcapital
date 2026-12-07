// Frost Capital Telegram Mini App. Node 18+, zero dependencies.
// ENV: BOT_TOKEN, BOT_USERNAME, APP_URL (your Render URL), ADMIN_KEY
const http=require('http'),fs=require('fs'),crypto=require('crypto');
const T=process.env.BOT_TOKEN||'',BOT=process.env.BOT_USERNAME||'YourBot',APP=process.env.APP_URL||'',
AID=String(process.env.ADMIN_ID||''),PORT=process.env.PORT||3000,F=process.env.DATA_FILE||'data.json';
let D={users:{},pend:{},tasks:[{id:1,title:'Join Telegram Channel',desc:'Join our channel',reward:50,link:'https://t.me/telegram'}],
codes:{},wd:[],channels:[],dep:[],plans:[{id:1,name:'Starter',price:1000,daily:50,days:30},{id:2,name:'Silver',price:5000,daily:250,days:30},{id:3,name:'Gold',price:20000,daily:1000,days:30}],cfg:{name:'Frost Capital',cur:'₦',addr:'Not set',music:'/music.mp3,/music2.mp3',ref:100,checkin:20,min:1000,max:5000}};
try{D=Object.assign(D,JSON.parse(fs.readFileSync(F)))}catch(e){}
if(!D.cfg.cur||D.cfg.cur=='Naira'){Object.assign(D.cfg,{cur:'₦',ref:100,checkin:20,min:1000,max:5000});D.plans=[{id:1,name:'Starter',price:1000,daily:50,days:30},{id:2,name:'Silver',price:5000,daily:250,days:30},{id:3,name:'Gold',price:20000,daily:1000,days:30}]}if(['XMAS EARN','XEN Naira'].includes(D.cfg.name))D.cfg.name='Frost Capital';
const save=()=>fs.writeFileSync(F,JSON.stringify(D));
const hm=(k,d)=>crypto.createHmac('sha256',k).update(d).digest();
function auth(initData){
  if(!T)return {id:1,first_name:'Dev'};
  const p=new URLSearchParams(initData),h=p.get('hash');p.delete('hash');
  const s=[...p.entries()].map(([k,v])=>k+'='+v).sort().join('\n');
  if(!h||hm(hm('WebAppData',T),s).toString('hex')!==h)return null;
  return JSON.parse(p.get('user'));
}
function accrue(u){u.inv=u.inv||[];const n=Date.now();for(const i of u.inv){if(i.done)continue;const t=Math.min(n,i.end),e=Math.max(0,(t-i.last)/864e5*i.daily);if(e>0){u.bal+=e;u.taskE+=e;i.last=t}if(n>=i.end){u.bal+=i.price;i.done=true}}u.bal=Math.round(u.bal*1e6)/1e6;u.taskE=Math.round(u.taskE*1e6)/1e6}
function getUser(tu){
  let u=D.users[tu.id];
  if(!u){u=D.users[tu.id]={id:tu.id,inv:[],bal:0,taskE:0,refE:0,refs:0,wd:0,done:[],started:{},bank:null,last:0,cd:[],ref:D.pend[tu.id]||null};
    const r=u.ref&&D.users[u.ref];if(r&&r.id!=u.id){r.bal+=D.cfg.ref;r.refE+=D.cfg.ref;r.refs++;}}
  u.name=tu.first_name||'User';u.un=tu.username||'';accrue(u);return u;
}
const tgApi=(m,b)=>fetch('https://api.telegram.org/bot'+T+'/'+m,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json()).catch(()=>({}));
async function poll(off){
  if(!T)return;
  const r=await tgApi('getUpdates',{offset:off,timeout:30});let o=off;
  for(const x of r.result||[]){o=x.update_id+1;const m=x.message;
    if(m&&m.text&&m.text.startsWith('/start')){
      const a=m.text.split(' ')[1]||'';if(a.startsWith('ref_')&&!D.users[m.from.id]){D.pend[m.from.id]=+a.slice(4);save();}
      tgApi('sendMessage',{chat_id:m.chat.id,text:'Welcome to '+D.cfg.name+' 👋\n\nGrow your Naira with daily profit:\n1️⃣ Deposit and pick an investment plan\n2️⃣ Earn profit every day\n3️⃣ Invite friends\n4️⃣ Cash out to your bank\n\nTap the button below to start 👇',
      reply_markup:{inline_keyboard:[[{text:'Open '+D.cfg.name,web_app:{url:APP}}]]}});}}
  setTimeout(()=>poll(o),r.result?0:3000);
}
const view=u=>({admin:String(u.id)===AID,u:{id:u.id,name:u.name,un:u.un,bal:u.bal,taskE:u.taskE,refE:u.refE,refs:u.refs,wd:u.wd,done:u.done,started:Object.keys(u.started),bank:u.bank,last:u.last,joined:u.joined,link:'https://t.me/'+BOT+'?start=ref_'+u.id},
  tasks:D.tasks,cfg:D.cfg,channels:D.channels,plans:D.plans,inv:u.inv,today:u.wd0||0,wds:D.wd.filter(w=>w.uid==u.id).slice(-5)});
async function chk(u){
  if(!T||!D.channels.length){u.joined=true;return}
  for(const c of D.channels){const r=await tgApi('getChatMember',{chat_id:c.id,user_id:u.id});
    if(!r.ok||!['member','administrator','creator'].includes(r.result.status)){u.joined=false;return}}
  u.joined=true;
}
const act={
  buy:(u,b)=>{const p=D.plans.find(x=>x.id==b.id);if(!p)return {err:'Plan not found'};if(u.bal<p.price)return {err:'Insufficient balance. Deposit first'};u.bal-=p.price;u.inv.push({name:p.name,price:p.price,daily:p.daily,start:Date.now(),end:Date.now()+p.days*864e5,last:Date.now()});return {msg:p.name+' activated'}},
  deposit:(u,b)=>{const a=+b.amount;if(!(a>0)||!b.txid)return {err:'Enter amount and transaction ID'};D.dep.push({id:D.dep.length+1,uid:u.id,name:u.name,amt:a,txid:String(b.txid).slice(0,100),st:'pending',t:Date.now()});return {msg:'Deposit submitted, waiting for approval'}},
  me:async u=>{await chk(u);return {}},
  join:async u=>{await chk(u);return u.joined?{}:{err:'Join all channels first'}},
  checkin:(u)=>{const d=new Date().toDateString();if(u.last===d)return {err:'Already claimed today'};u.last=d;u.bal+=D.cfg.checkin;u.taskE+=D.cfg.checkin;return {msg:'+'+D.cfg.checkin}},
  start:(u,b)=>{u.started[b.id]=Date.now();return {}},
  claim:(u,b)=>{const t=D.tasks.find(x=>x.id==b.id);if(!t)return {err:'Not found'};if(u.done.includes(t.id))return {err:'Already done'};
    if(!u.started[t.id]||Date.now()-u.started[t.id]<8000)return {err:'Complete the task first'};u.done.push(t.id);u.bal+=t.reward;u.taskE+=t.reward;return {msg:'+'+t.reward}},
  redeem:(u,b)=>{const k=String(b.code||'').trim().toUpperCase(),c=D.codes[k];if(!c)return {err:'Invalid code'};
    if(c.used.includes(u.id))return {err:'Already used'};if(c.used.length>=c.max)return {err:'Code expired'};c.used.push(u.id);u.bal+=c.amt;return {msg:'+'+c.amt}},
  bank:(u,b)=>{if(!b.bank||!b.acct||!b.name)return {err:'Fill all fields'};u.bank={bank:String(b.bank).slice(0,40),acct:String(b.acct).slice(0,20),name:String(b.name).slice(0,60)};return {msg:'Saved'}},
  withdraw:(u,b)=>{const a=+b.amount,c=D.cfg;if(!u.bank)return {err:'Add bank account first'};if(!(a>=c.min&&a<=c.max))return {err:'Amount must be '+c.min+' - '+c.max};
    if(a>u.bal)return {err:'Insufficient balance'};u.bal-=a;u.wd+=a;D.wd.push({id:D.wd.length+1,uid:u.id,name:u.name,amt:a,bank:u.bank,st:'pending',t:Date.now()});return {msg:'Withdrawal submitted'}}
};
const adm={
  list:()=>({D:{plans:D.plans,dep:D.dep.slice(-30).reverse(),channels:D.channels,tasks:D.tasks,codes:D.codes,wd:D.wd.slice(-30).reverse(),cfg:D.cfg,users:Object.keys(D.users).length}}),
  addtask:b=>{D.tasks.push({id:Date.now(),title:b.title,desc:b.desc||'',reward:+b.reward,link:b.link});return {}},
  edittask:b=>{const t=D.tasks.find(x=>x.id==b.id);if(t)t.reward=+b.reward;return {}},
  addch:b=>{const id=String(b.id||'').trim();if(!id)return {};D.channels.push({id,title:b.title||id,link:b.link||(id.startsWith('@')?'https://t.me/'+id.slice(1):'')});return {}},
  delch:b=>{D.channels=D.channels.filter(x=>x.id!=b.id);return {}},
  addplan:b=>{D.plans.push({id:Date.now(),name:b.name,price:+b.price,daily:+b.daily,days:+b.days||30});return {}},
  delplan:b=>{D.plans=D.plans.filter(x=>x.id!=b.id);return {}},
  dep:b=>{const d=D.dep.find(x=>x.id==b.id);if(d&&d.st=='pending'){d.st=b.st;if(b.st=='approved'&&D.users[d.uid])D.users[d.uid].bal+=d.amt}return {}},
  deltask:b=>{D.tasks=D.tasks.filter(t=>t.id!=b.id);return {}},
  addcode:b=>{D.codes[String(b.code).toUpperCase()]={amt:+b.amt,max:+b.max||1,used:[]};return {}},
  cfg:b=>{for(const k of ['ref','checkin','min','max'])if(b[k]!=='')D.cfg[k]=+b[k];if(b.name)D.cfg.name=b.name;if(b.music)D.cfg.music=b.music;if(b.addr)D.cfg.addr=b.addr;if(b.cur)D.cfg.cur=b.cur;return {}},
  wd:b=>{const w=D.wd.find(x=>x.id==b.id);if(w&&w.st=='pending'){w.st=b.st;if(b.st=='rejected'&&D.users[w.uid])D.users[w.uid].bal+=w.amt;}return {}}
};
const body=r=>new Promise(res=>{let s='';r.on('data',c=>s+=c);r.on('end',()=>{try{res(JSON.parse(s||'{}'))}catch(e){res({})}})});
const send=(r,c,t,d)=>{r.writeHead(c,{'Content-Type':t});r.end(d)};
http.createServer(async(q,r)=>{
  const url=new URL(q.url,'http://x');
  if(q.method=='POST'&&url.pathname.startsWith('/api/')){
    const b=await body(q),tu=auth(b.initData);if(!tu)return send(r,401,'application/json','{"err":"auth"}');
    const u=getUser(tu),f=act[url.pathname.slice(5)];let o=!f?{err:'bad'}:(!['me','join'].includes(url.pathname.slice(5))&&D.channels.length&&!u.joined&&String(u.id)!==AID)?{err:'Join channels first'}:await f(u,b);save();
    return send(r,200,'application/json',JSON.stringify(Object.assign(view(u),o)));
  }
  if(q.method=='POST'&&url.pathname.startsWith('/adm/')){
    const b=await body(q);const au=auth(b.initData);if(!au||!AID||String(au.id)!==AID)return send(r,403,'application/json','{}');
    const f=adm[url.pathname.slice(5)];const o=f?f(b):{};save();return send(r,200,'application/json',JSON.stringify(Object.assign(adm.list(),o)));
  }
  const mt={mp3:'audio/mpeg',ogg:'audio/ogg',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'},m=url.pathname.match(/^\/([\w-]+\.(mp3|ogg|png|jpg|jpeg|webp))$/);
  if(m&&fs.existsSync(__dirname+'/'+m[1])){const d=fs.readFileSync(__dirname+'/'+m[1]),R=(q.headers.range||'').match(/bytes=(\d*)-(\d*)/);
    if(R){const a=+R[1]||0,e=R[2]?+R[2]:d.length-1;r.writeHead(206,{'Content-Type':mt[m[2]],'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+e+'/'+d.length,'Content-Length':e-a+1});return r.end(d.slice(a,e+1));}
    r.writeHead(200,{'Content-Type':mt[m[2]],'Accept-Ranges':'bytes','Content-Length':d.length});return r.end(d);}
  const P={'/':['index.html','text/html'],'/admin':['admin.html','text/html'],'/style.css':['style.css','text/css']}[url.pathname]||['index.html','text/html'];
  send(r,200,P[1],fs.readFileSync(__dirname+'/'+P[0]));
}).listen(PORT,()=>{console.log('Running on',PORT);poll(0)});

