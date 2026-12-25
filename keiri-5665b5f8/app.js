'use strict';
const app=document.getElementById('app'),fileIn=document.getElementById('file'),cam=document.getElementById('cam');
const MENU=['カット','カラー','パーマ','縮毛矯正','トリートメント','商品の販売'];
const PAY=[['cash','現金','現金'],['card','カード','売掛金'],['qr','PayPayなど','売掛金']];
// 表示名・仕訳の科目。科目は税理士に確かめて、ここを直す
const CAT=[['zai','材料・薬剤','仕入高'],['shohin','売る商品の仕入れ','仕入高'],['shomo','消耗品','消耗品費'],['suido','電気・水道・ガス','水道光熱費'],['tsushin','電話・ネット','通信費'],['yachin','家賃','地代家賃'],['kokoku','広告・予約サイト','広告宣伝費'],['kotsu','交通・駐車場','旅費交通費'],['kenshu','講習・勉強','研修費'],['kosai','お祝い・手みやげ','接待交際費'],['tesuryo','手数料','支払手数料'],['etc','その他','雑費']];
const FROM=[['cash','店の現金','現金'],['own','自分のお金','事業主借'],['bank','店の口座','普通預金'],['card','店のカード','未払金']];
const by=(t,k)=>t.find(x=>x[0]===k)||[];
let db;
const open=()=>new Promise((ok,ng)=>{const r=indexedDB.open('salonfree-keiri',1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('e',{keyPath:'id'}).createIndex('date','date');d.createObjectStore('p');d.createObjectStore('k')};r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error)});
const tx=(ss,mode,fn)=>new Promise((ok,ng)=>{const t=db.transaction(ss,mode),q=fn(...[].concat(ss).map(s=>t.objectStore(s)));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>ng(t.error)});
const range=(a,b)=>tx('e','readonly',s=>s.index('date').getAll(IDBKeyRange.bound(a,b))),all=()=>tx('e','readonly',s=>s.getAll()),photo=id=>tx('p','readonly',s=>s.get(id));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),today=()=>iso(new Date());
const D=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d||1)};
const jd=s=>{const d=D(s);return (d.getFullYear()===new Date().getFullYear()?'':d.getFullYear()+'年')+(d.getMonth()+1)+'月'+d.getDate()+'日（'+'日月火水木金土'[d.getDay()]+'）'};
const yen=n=>(n<0?'−':'')+'¥'+Math.abs(n).toLocaleString('ja-JP'),sum=a=>a.reduce((x,e)=>x+(e.amt||0),0);
function h(t,p,...k){const e=document.createElement(t);for(const a in p||{}){const v=p[a];if(v==null||v===false)continue;if(a.startsWith('on'))e.addEventListener(a.slice(2),v);else if(a==='value')e.value=v;else e.setAttribute(a,v===true?'':v)}for(const c of k.flat(3))if(c!=null&&c!==false)e.append(c);return e}
let tm;const toast=s=>{const t=document.getElementById('toast');t.textContent=s;t.className='on';clearTimeout(tm);tm=setTimeout(()=>t.className='',2400)};
let urls=[];const src=b=>{const u=URL.createObjectURL(b);urls.push(u);return u};
const show=(...k)=>{const old=urls;urls=[];const n=k.flat(3).filter(Boolean);app.replaceChildren(...n);setTimeout(()=>old.forEach(u=>[...app.querySelectorAll('img')].some(i=>i.src===u)?urls.push(u):URL.revokeObjectURL(u)),0);scrollTo(0,0)};
const head=(t,back,...r)=>h('header',{},h('button',{onclick:()=>back(),'aria-label':'戻る',style:'margin-left:-12px'},'← 戻る'),h('h1',{},t),...r);
const bar=(...b)=>h('div',{class:'bar'},h('div',{},b));
const tab=()=>/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone;
// 仕訳：1つの入力から1行。金額がまだの物は作らない
const journal=e=>!e.amt?null:e.t==='s'?{date:e.date,dr:by(PAY,e.pay)[2],cr:'売上高',amt:e.amt,memo:[(e.menu||[]).join('・'),e.who,e.pay==='cash'?'':by(PAY,e.pay)[1],e.memo].filter(Boolean).join(' ')}:{date:e.date,dr:by(CAT,e.cat)[2],cr:by(FROM,e.from)[2],amt:e.amt,memo:[e.shop,by(CAT,e.cat)[1],e.memo].filter(Boolean).join(' ')};

// 書きかけ（レシートの写真ごと）を残す
let form=null,dt;const draft=()=>{clearTimeout(dt);if(form)dt=setTimeout(()=>form&&tx('k','readwrite',s=>s.put({d:form.d,b:form.b,n:form.n},'draft')).catch(()=>{}),150)};
const endForm=()=>{clearTimeout(dt);form=null;return tx('k','readwrite',s=>s.delete('draft'))};
const changed=()=>form&&(JSON.stringify(form.d)!==form.o||form.b!==form.b0);
const leave=go=>async()=>{if(changed()&&!confirm('保存していない入力があります。消して戻りますか？'))return;await endForm();go()};
app.addEventListener('input',draft);app.addEventListener('click',draft);

const row=(e,img)=>h('button',{class:'item',onclick:()=>edit(e)},img&&h('img',{class:'thumb',src:img,alt:''}),h('span',{class:'who'},h('b',{},e.t==='s'?((e.menu||[]).join('・')||'売上'):(e.shop||by(CAT,e.cat)[1]||'レシート')),h('small',{},e.t==='s'?[by(PAY,e.pay)[1],e.who].filter(Boolean).join('　'):[by(CAT,e.cat)[1],by(FROM,e.from)[1]].filter(Boolean).join('　'))),h('span',{class:'num'},e.amt?(e.t==='s'?'':'−')+yen(e.amt):h('span',{class:'tag'},'金額がまだ')));
const tabs=on=>h('div',{class:'tabs'},h('button',{'aria-pressed':String(on===0),onclick:()=>day()},'1日'),h('button',{'aria-pressed':String(on===1),onclick:()=>month()},'1か月'));
const addBar=d=>bar(h('button',{class:'line',onclick:()=>edit({t:'x',date:d,from:'cash'},1)},'経費・レシート'),h('button',{class:'main',onclick:()=>edit({t:'s',date:d,pay:'cash',menu:[]},1)},'売上を入れる'));
const topbar=()=>h('header',{},h('h1',{class:'brand'},'salon free.'),h('button',{class:'line',onclick:backup},'控え'));

async function day(d=today()){
  const es=(await range(d,d)).sort((a,b)=>a.at-b.at),S=es.filter(e=>e.t==='s'),X=es.filter(e=>e.t==='x'),im={};
  for(const e of X)if(e.ph){const b=await photo(e.id);if(b)im[e.id]=src(b)}
  const keep=urls;urls=[];const go=n=>{const x=D(d);x.setDate(x.getDate()+n);day(iso(x))};
  const todo=(await all()).filter(e=>!e.amt),bk=+localStorage.kbackup||+localStorage.kfirst||0,old=localStorage.kdirty&&bk&&Date.now()-bk>14*864e5;
  show(topbar(),tab()&&h('div',{class:'card warn'},h('b',{},'先にホーム画面へ追加してください'),h('div',{class:'sub'},'画面の下、アドレスの左の印を押す →「共有」→「ホーム画面に追加」。下に共有ボタン（□に↑）が見えている時は、それを押します。追加したアイコンから開いて使います。ここで入力した分は、アイコンから開いた方には出てきません。')),
    old&&h('div',{class:'card warn'},h('b',{},'控えを取りましょう'),h('div',{class:'sub'},'記録はこのスマホの中だけにあります。上の「控え」から書き出せます。')),
    tabs(0),h('div',{class:'day'},h('button',{class:'line',onclick:()=>go(-1),'aria-label':'前の日'},'◀'),h('b',{},(d===today()?'今日 ':'')+jd(d)),h('button',{class:'line',onclick:()=>go(1),'aria-label':'次の日'},'▶')),
    h('div',{class:'card'},h('div',{class:'sub'},'売上 '+S.length+'件'),h('div',{class:'sum num'},yen(sum(S))),X.length>0&&h('div',{class:'sub num'},'経費 '+yen(sum(X)))),
    todo.length>0&&h('section',{},h('h2',{class:'grp'},'金額を入れていないレシート（'+todo.length+'枚）'),h('div',{class:'card list'},todo.map(e=>h('button',{class:'item',onclick:()=>edit(e)},h('b',{},jd(e.date)+(e.shop?'　'+e.shop:'')),h('span',{class:'tag'},'金額を入れる'))))),
    S.length>0&&h('section',{},h('h2',{class:'grp'},'売上'),h('div',{class:'card list'},S.map(e=>row(e)))),X.length>0&&h('section',{},h('h2',{class:'grp'},'経費'),h('div',{class:'card list'},X.map(e=>row(e,im[e.id])))),
    !es.length&&h('p',{class:'empty'},'この日の記録はまだありません'),addBar(d));urls.push(...keep)}

async function month(m=today().slice(0,7)){
  const es=(await range(m+'-01',m+'-31')).sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at),S=es.filter(e=>e.t==='s'),X=es.filter(e=>e.t==='x'),J=es.map(journal).filter(Boolean),no=es.filter(e=>!e.amt).length;
  const go=n=>{const x=D(m+'-01');x.setMonth(x.getMonth()+n);month(iso(x).slice(0,7))},T=(a,b,l)=>h('div',{class:'tot'+(l?' l':'')},h('span',{},a),h('span',{class:'num'},b));
  const grp=(a,t,k)=>t.map(x=>[x[1],a.filter(e=>e[k]===x[0])]).filter(x=>x[1].length).sort((p,q)=>sum(q[1])-sum(p[1])).map(x=>T(x[0]+'（'+x[1].length+'件）',yen(sum(x[1]))));
  const jb=h('div',{hidden:true},J.map(j=>h('div',{class:'j'},h('div',{},h('span',{},jd(j.date)),h('b',{class:'num'},yen(j.amt))),h('div',{},h('span',{},j.dr+' ／ '+j.cr)),h('div',{class:'sub'},j.memo))));
  show(topbar(),tabs(1),h('div',{class:'day'},h('button',{class:'line',onclick:()=>go(-1),'aria-label':'前の月'},'◀'),h('b',{},+m.slice(0,4)+'年'+ +m.slice(5)+'月'),h('button',{class:'line',onclick:()=>go(1),'aria-label':'次の月'},'▶')),
    h('div',{class:'card'},T('売上',yen(sum(S))),T('経費','−'+yen(sum(X))),T('差し引き',yen(sum(S)-sum(X)),1),no>0&&h('div',{class:'tag'},'金額を入れていないレシート '+no+'枚は、まだ入っていません')),
    S.length>0&&h('div',{class:'card'},h('h2',{},'売上の内わけ'),grp(S,PAY,'pay'),T('1件あたり',yen(Math.round(sum(S)/S.length)),1)),
    X.length>0&&h('div',{class:'card'},h('h2',{},'経費の内わけ'),grp(X.filter(e=>e.amt),CAT,'cat')),
    J.length>0?h('div',{class:'card'},h('div',{class:'top'},h('h2',{style:'margin:0'},'仕訳（'+J.length+'行）'),h('button',{onclick:e=>{jb.hidden=!jb.hidden;e.target.textContent=jb.hidden?'見る':'閉じる'}},'見る')),jb):h('p',{class:'empty'},'この月の記録はまだありません'),
    es.length>0&&h('button',{class:'line',style:'width:100%',onclick:()=>zipOut(m,es)},'この月を書き出す（仕訳とレシート写真）'),addBar(m===today().slice(0,7)?today():m+'-01'))}

function pick(o,k,opts,multi,after){const w=h('div',{class:'chips'});const on=x=>multi?(o[k]||[]).includes(x[0]):o[k]===x[0];w.paint=()=>[...w.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(on(opts[i]))));
  opts.forEach(x=>w.append(h('button',{type:'button',onclick:()=>{if(multi){const s=o[k]||[];o[k]=s.includes(x[0])?s.filter(y=>y!==x[0]):opts.map(z=>z[0]).filter(z=>s.includes(z)||z===x[0])}else o[k]=x[0];w.paint();after&&after()}},x[1])));w.paint();return w}
const field=(o,k,label,p={})=>h('label',{class:'f'},h('span',{},label),h('input',{type:p.type||'text',value:o[k]||'',autocomplete:'off',placeholder:p.ph,oninput:e=>{o[k]=e.target.value;p.on&&p.on()}}));
const shrink=async f=>{const u=URL.createObjectURL(f);try{const i=new Image();i.src=u;await i.decode();const r=Math.min(1,1500/Math.max(i.naturalWidth,i.naturalHeight)),c=h('canvas');c.width=Math.round(i.naturalWidth*r);c.height=Math.round(i.naturalHeight*r);c.getContext('2d').drawImage(i,0,0,c.width,c.height);const b=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.72));if(!b)throw 0;return b}finally{URL.revokeObjectURL(u)}};

async function edit(e,isNew,dr){
  const d=dr?dr.d:structuredClone(e);if(!d.id){d.id=uid();d.at=Date.now()}const b0=isNew||!d.ph?null:await photo(d.id)||null;
  form={d,b:dr?dr.b:b0,b0,o:dr?'':JSON.stringify(d),n:!!isNew};const S=d.t==='s',back=()=>day(d.date||today()),hist=(await all()).filter(x=>x.t===d.t&&x.id!==d.id&&x.amt).sort((a,b)=>b.at-a.at);
  const amt=h('input',{class:'big num',inputmode:'numeric',autocomplete:'off','aria-label':'金額',value:d.amt?d.amt.toLocaleString('ja-JP'):'',placeholder:'0',oninput:()=>{const n=+amt.value.normalize('NFKC').replace(/\D/g,'').slice(0,9);d.amt=n||0;amt.value=n?n.toLocaleString('ja-JP'):'';big()}});
  const hint=h('div',{class:'sub',hidden:true},'10万円以上の道具や設備は、1回で経費にできないことがあります。税理士さんに確かめてください。'),big=()=>hint.hidden=S||d.amt<1e5;big();
  const rec=h('div',{class:'chips',style:'margin-top:8px'}),recent=()=>{const k=(d.menu||[]).join();const v=S&&k?[...new Set(hist.filter(x=>(x.menu||[]).join()===k).map(x=>x.amt))].slice(0,3):[];rec.replaceChildren(...v.map(n=>h('button',{type:'button',onclick:()=>{d.amt=n;amt.value=n.toLocaleString('ja-JP')}},yen(n))))};recent();
  const ph=h('div',{class:'sec'}),paint=()=>ph.replaceChildren(...(form.b?[h('img',{class:'photo',src:src(form.b),alt:'レシートの写真'}),h('button',{onclick:()=>cam.click()},'撮り直す')]:[h('button',{class:'shot',onclick:()=>cam.click()},'レシートを撮る・写真を選ぶ')]));
  if(!S){cam.onchange=async()=>{const f=cam.files[0];cam.value='';if(!f||!form)return;try{form.b=await shrink(f);d.ph=1;paint();draft()}catch(x){toast('この写真は読めませんでした。もう一度撮ってください')}};paint()}
  const cat=!S&&pick(d,'cat',CAT),sec=(t,...k)=>h('div',{class:'sec'},h('span',{class:'lab'},t),k);
  const save=async ev=>{if(!d.date)return toast('日付を入れてください');if(!d.amt&&(S||!form.b))return toast('金額を入れてください');if(d.amt&&!S&&!d.cat)return toast('何の経費か選んでください');
    ev.target.disabled=true;try{const b=form.b;await tx(['e','p'],'readwrite',(s,p)=>{s.put(d);if(b)p.put(b,d.id)});localStorage.kdirty='1';localStorage.kfirst||(localStorage.kfirst=Date.now());await endForm();toast(d.amt?'保存しました':'写真を保存しました。金額は後で入れられます');back()}catch(x){ev.target.disabled=false;toast('保存できませんでした。スマホの空きを確かめて、もう一度押してください')}};
  const shops=[...new Set(hist.map(x=>x.shop).filter(Boolean))].slice(0,20);
  show(head(S?(isNew?'売上を入れる':'売上を直す'):(isNew?'経費を入れる':'経費を直す'),leave(back)),h('div',{class:'card'},!S&&ph,
      S&&sec('メニュー（いくつでも）',pick(d,'menu',MENU.map(x=>[x,x]),1,recent)),sec('金額（税込）',h('div',{class:'yen'},amt),rec,hint),
      S?sec('支払い方法',pick(d,'pay',PAY)):[h('label',{class:'f'},h('span',{},'お店の名前'),h('input',{value:d.shop||'',list:'shops',autocomplete:'off',oninput:v=>{d.shop=v.target.value;const l=hist.find(x=>x.shop===d.shop);if(l&&!d.cat){d.cat=l.cat;cat.paint()}}}),h('datalist',{id:'shops'},shops.map(x=>h('option',{value:x})))),sec('何の経費？',cat),sec('どこから払った？',pick(d,'from',FROM))],
      field(d,'date','日付',{type:'date'}),S&&field(d,'who','お客さんの名前（なくてもOK）'),field(d,'memo','メモ（なくてもOK）')),
    !isNew&&h('button',{class:'red',onclick:async()=>{if(!confirm('この記録を消しますか？'+(d.ph?'レシートの写真も消えます。':'')+'元に戻せません。'))return;await tx(['e','p'],'readwrite',(s,p)=>{s.delete(d.id);p.delete(d.id)});localStorage.kdirty='1';await endForm();toast('消しました');back()}},'この記録を消す'),
    bar(h('button',{class:'main',onclick:save},'保存する')))}

// 書き出し
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c}return t})();
const crc=u=>{let c=~0;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return ~c>>>0};
function zip(fs){const enc=new TextEncoder(),out=[],cd=[];let off=0;const n=new Date(),dt=((n.getFullYear()-1980)<<9)|((n.getMonth()+1)<<5)|n.getDate();
  for(const [name,u] of fs){const nm=enc.encode(name),c=crc(u),mk=(sig,cen)=>{const b=new DataView(new ArrayBuffer(cen?46:30));let p=0;const w2=v=>{b.setUint16(p,v,true);p+=2},w4=v=>{b.setUint32(p,v,true);p+=4};w4(sig);if(cen)w2(20);w2(20);w2(0x800);w2(0);w2(0);w2(dt);w4(c);w4(u.length);w4(u.length);w2(nm.length);w2(0);if(cen){w2(0);w2(0);w2(0);w4(0);w4(off)}return new Uint8Array(b.buffer)};
    cd.push(mk(0x02014b50,1),nm);out.push(mk(0x04034b50),nm,u);off+=30+nm.length+u.length}
  const cl=cd.reduce((a,x)=>a+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,fs.length,true);e.setUint16(10,fs.length,true);e.setUint32(12,cl,true);e.setUint32(16,off,true);return new Blob([...out,...cd,new Uint8Array(e.buffer)],{type:'application/zip'})}
async function give(blob,name){const f=new File([blob],name,{type:blob.type});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});return true}catch(x){if(x.name==='AbortError')return false;if(x.name!=='NotAllowedError')throw x}}
  const u=URL.createObjectURL(f),a=h('a',{href:u,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);return true}
const csv=rows=>new TextEncoder().encode('\ufeff'+rows.map(r=>r.map(x=>{x=String(x??'');if(/^[=+\-@\t]/.test(x)&&isNaN(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'}).join(',')).join('\r\n')+'\r\n');
const ready=(title,blob,name,done,back)=>show(head(title,back),h('div',{class:'card'},h('p',{},'用意ができました（'+(blob.size/1048576).toFixed(1)+'MB）。押すと、保存先や送り先を選べます。'),h('button',{class:'main',style:'width:100%',onclick:async()=>{try{if(await give(blob,name)){done&&done();toast('書き出しました')}}catch(x){toast('書き出せませんでした')}}},'書き出す')));
async function zipOut(m,es){toast('まとめています');const fs=[],rows=[['日付','借方科目','借方金額','貸方科目','貸方金額','摘要','レシート写真']],pend=[];let n=0;
  for(const e of es){let pn='';if(e.t==='x'&&e.ph){const b=await photo(e.id);if(b){n++;pn=String(n).padStart(3,'0')+'_'+e.date+'_'+(e.shop||'レシート').replace(/[\\/:*?"<>|\s]/g,'').slice(0,20)+'_'+(e.amt||'金額未入力')+'.jpg';fs.push(['レシート/'+pn,new Uint8Array(await b.arrayBuffer())])}}
    const j=journal(e);if(j)rows.push([j.date.replace(/-/g,'/'),j.dr,j.amt,j.cr,j.amt,j.memo,pn]);else pend.push([e.date,e.shop||'',pn])}
  fs.unshift(['仕訳_'+m+'.csv',csv(rows)]);if(pend.length)fs.push(['金額がまだのレシート.csv',csv([['日付','お店','レシート写真'],...pend])]);
  ready('この月を書き出す',zip(fs),'経理_salonfree_'+m+'.zip',null,()=>month(m))}
const b64=b=>new Promise((ok,ng)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=ng;r.readAsDataURL(b)});
const unb64=s=>{const [a,b]=s.split(','),x=atob(b),u=new Uint8Array(x.length);for(let i=0;i<x.length;i++)u[i]=x.charCodeAt(i);return new Blob([u],{type:/image\/\w+/.exec(a)[0]})};
async function backup(){const es=await all(),lb=+localStorage.kbackup,ys=[...new Set(es.map(e=>e.date.slice(0,4)))].sort().reverse();
  show(head('控え',()=>day()),h('div',{class:'card'},h('h2',{},'控えを書き出す'),h('p',{class:'sub'},'記録はこのスマホの中だけにあります。機種変更や故障に備えて、ときどき書き出して「ファイル」などに保存してください。'+(lb?'最後に書き出した日 '+new Date(lb).toLocaleDateString('ja-JP'):'まだ書き出していません。')),
      ys.length?ys.map(y=>h('button',{class:'line',style:'width:100%;margin-bottom:8px',onclick:async()=>{toast('まとめています');const p=['{"app":"salonfree-keiri","v":1,"entries":['];let c=0;for(const e of es.filter(e=>e.date.startsWith(y))){const b=e.ph&&await photo(e.id);p.push((c++?',':'')+JSON.stringify({e,p:b?await b64(b):null}))}p.push(']}');ready(y+'年の控え',new Blob(p,{type:'application/json'}),'keiri_'+y+'_'+today()+'.json',()=>{localStorage.kbackup=Date.now();localStorage.removeItem('kdirty')},backup)}},y+'年分（'+es.filter(e=>e.date.startsWith(y)).length+'件・写真も）')):h('p',{class:'sub'},'まだ記録がありません')),
    h('div',{class:'card'},h('h2',{},'控えから戻す'),h('p',{class:'sub'},'書き出したファイルを選ぶと、このスマホに無い記録だけが入ります。'),h('button',{class:'line',style:'width:100%',onclick:()=>fileIn.click()},'ファイルを選ぶ')),
    h('div',{class:'card'},h('h2',{},'レシートの紙'),h('p',{class:'sub',style:'margin:0'},'写真を撮っても、紙は捨てずに月ごとの封筒へ入れておいてください。')))}
fileIn.addEventListener('change',async()=>{const f=fileIn.files[0];fileIn.value='';if(!f)return;try{const j=JSON.parse(await f.text());if(j.app!=='salonfree-keiri'||!Array.isArray(j.entries)||!j.entries.every(x=>x.e&&typeof x.e.id==='string'&&/^\d{4}-\d\d-\d\d$/.test(x.e.date)&&'sx'.includes(x.e.t)))throw 0;
  const cur=new Set((await all()).map(e=>e.id)),add=j.entries.filter(x=>!cur.has(x.e.id)).map(x=>({e:x.e,b:x.p?unb64(x.p):null}));await tx(['e','p'],'readwrite',(s,p)=>{add.forEach(x=>{s.put(x.e);if(x.b)p.put(x.b,x.e.id)})});localStorage.kdirty='1';toast(add.length+'件を戻しました');day()}catch(e){toast('このファイルは読めません（経理の控えではないようです）')}});

(async()=>{try{db=await open()}catch(e){show(h('p',{class:'empty'},'このブラウザでは保存ができません。Safari か Chrome のふつうの画面（プライベートではない）で開いてください。'));return}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  const d=await tx('k','readonly',s=>s.get('draft')).catch(()=>null);
  if(d&&(d.d.amt||d.b||(d.d.menu||[]).length||d.d.shop)){await edit(d.d,d.n,d);toast('書きかけの続きです')}else day()})();
