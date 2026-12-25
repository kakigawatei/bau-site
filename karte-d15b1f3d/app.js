'use strict';
const app=document.getElementById('app'),fileIn=document.getElementById('file');
const PRE=[['kabure','カラーのかぶれ'],['allergy','アレルギー'],['scalp','頭皮の痛み・傷'],['shimi','しみやすさ'],['preg','妊娠中'],['straight','縮毛矯正をした','いつごろ'],['bleach','ブリーチをした','いつごろ']];
const HAIR=[['thick','太さ',['細い','ふつう','太い']],['vol','量',['少ない','ふつう','多い']],['curl','くせ',['なし','少し','強い']]];
let db;
const open=()=>new Promise((ok,ng)=>{const r=indexedDB.open('salonfree-karte',1);r.onupgradeneeded=()=>r.result.createObjectStore('c',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error)});
const tx=(mode,fn)=>new Promise((ok,ng)=>{const t=db.transaction('c',mode),q=fn(t.objectStore('c'));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>ng(t.error)});
const all=()=>tx('readonly',s=>s.getAll()),get=id=>tx('readonly',s=>s.get(id));
const put=async c=>{c.updated=Date.now();await tx('readwrite',s=>s.put(c));localStorage.dirty='1'};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const jd=s=>s?s.replace(/^(\d+)-0?(\d+)-0?(\d+)$/,'$1年$2月$3日'):'';
const md=s=>s.slice(0,4)===today().slice(0,4)?s.replace(/^\d+-0?(\d+)-0?(\d+)$/,'$1月$2日'):jd(s);
function h(t,p,...k){const e=document.createElement(t);for(const a in p||{}){const v=p[a];if(v==null||v===false)continue;if(a.startsWith('on'))e.addEventListener(a.slice(2),v);else if(a==='value')e.value=v;else e.setAttribute(a,v===true?'':v)}for(const c of k.flat(3))if(c!=null&&c!==false)e.append(c);return e}
let tm;const toast=s=>{const t=document.getElementById('toast');t.textContent=s;t.className='on';clearTimeout(tm);tm=setTimeout(()=>t.className='',2200)};
const show=(...k)=>{app.replaceChildren(...k.flat(3).filter(Boolean));scrollTo(0,0)};
const head=(title,back,...r)=>h('header',{},back&&h('button',{onclick:()=>back(),'aria-label':'戻る',style:'margin-left:-12px'},'← 戻る'),h('h1',{},title),...r);
const bar=(...b)=>h('div',{class:'bar'},h('div',{},...b));
const field=(o,k,label,p={})=>h('label',{class:'f'},h('span',{},label),h(p.area?'textarea':'input',{type:p.area?null:p.type||'text',value:o[k]||'',inputmode:p.mode,autocomplete:'off',placeholder:p.ph,oninput:e=>o[k]=e.target.value}));
function seg(o,k,opts){const w=h('div',{class:'seg'});opts.forEach(x=>w.append(h('button',{type:'button','aria-pressed':String(o[k]===x),onclick:()=>{o[k]=o[k]===x?'':x;[...w.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(o[k]===opts[i])));w.dispatchEvent(new Event('pick'))}},x)));return w}
const last=c=>(c.visits||[]).map(v=>v.date).sort().pop()||'';
const alerts=c=>PRE.filter(p=>c.pre&&c.pre[p[0]]==='あり');
const norm=s=>(s||'').normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g,m=>String.fromCharCode(m.charCodeAt(0)-96)).replace(/[\s\-]/g,'');
// 書きかけは、画面が閉じても残す
const DR='draft';let dirtyForm=null;
const saveDraft=()=>{if(dirtyForm)localStorage[DR]=JSON.stringify(dirtyForm)};
const endForm=()=>{dirtyForm=null;localStorage.removeItem(DR)};
app.addEventListener('input',saveDraft);app.addEventListener('click',saveDraft);
const leave=go=>()=>{if(dirtyForm&&JSON.stringify(dirtyForm.d)!==dirtyForm.o&&!confirm('保存していない入力があります。消して戻りますか？'))return;endForm();go()};

const tab=()=>/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone;
const ROWS=[['あ','ぁ-お'],['か','か-ご'],['さ','さ-ぞ'],['た','た-ど'],['な','な-の'],['は','は-ぽ'],['ま','ま-も'],['や','ゃ-よ'],['ら','ら-ろ'],['わ','ゎ-ん']].map(x=>[x[0],new RegExp('^['+x[1]+']')]);
const key=c=>norm(c.kana||c.name),rowOf=c=>(ROWS.find(r=>r[1].test(key(c)))||['ほか'])[0];
// pick=true は「今日の記録」を書く相手を選ぶ画面
async function list(pick){
  pick=pick===true;const cs=await all(),box=h('div'),q=h('input',{type:'search',placeholder:'名前・ふりがな・電話で探す','aria-label':'お客さんを探す',oninput:draw});
  let sort=localStorage.sort==='kana'?'kana':'new';
  const sw=h('div',{class:'seg',style:'margin:10px 0 14px'},[['new','最近の順'],['kana','五十音順']].map(x=>h('button',{type:'button','data-k':x[0],onclick:()=>{sort=localStorage.sort=x[0];draw()}},x[1])));
  const jump=h('div',{class:'jump'});
  const item=c=>{const v=[...(c.visits||[])].sort((a,b)=>b.date.localeCompare(a.date)||b.at-a.at)[0],al=alerts(c);
    return h('button',{class:'item',onclick:()=>pick?visit(c,null):view(c.id)},h('span',{class:'who'},h('small',{},c.kana&&c.name?c.kana:''),h('b',{},c.name||c.kana||'（名前なし）'),al.length?h('span',{class:'tag'},al.map(p=>p[1].replace('をした','')).join('・')):null),
      h('span',{class:'when'},v?[h('span',{},md(v.date)),h('small',{},v.menu||''),h('small',{},c.visits.length+'回')]:h('small',{},'記録なし')))};
  function draw(){[...sw.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k===sort)));
    const s=norm(q.value),r=cs.filter(c=>!s||norm(c.name).includes(s)||norm(c.kana).includes(s)||norm(c.tel).includes(s)||norm(c.no)===s);
    r.sort(sort==='kana'?(a,b)=>{const i=x=>{const n=ROWS.findIndex(y=>y[0]===rowOf(x));return n<0?99:n};return i(a)-i(b)||key(a).localeCompare(key(b),'ja')}:(a,b)=>last(b).localeCompare(last(a))||b.updated-a.updated);
    const g=new Map();r.forEach(c=>{const k=sort==='kana'?rowOf(c):last(c)?last(c).replace(/^(\d+)-0?(\d+).*/,'$1年$2月'):'まだ記録なし';g.has(k)||g.set(k,[]);g.get(k).push(c)});
    jump.replaceChildren(...(sort==='kana'&&!s&&g.size>1?[...g.keys()].map(k=>h('button',{type:'button',onclick:()=>document.getElementById('g-'+k).scrollIntoView({behavior:'smooth'})},k)):[]));
    box.replaceChildren(...(r.length?[...g].map(([k,v])=>h('section',{id:'g-'+k},h('h2',{class:'grp'},k),h('div',{class:'card list'},v.map(item)))):[h('p',{class:'empty'},cs.length?'見つかりません':'まだ1人も入っていません。「新しいお客さん」から始めます。')]))}
  draw();
  if(cs.length&&!localStorage.first)localStorage.first=Date.now();
  const lb=+localStorage.backup||+localStorage.first||0,old=!pick&&cs.length&&localStorage.dirty&&Date.now()-lb>14*864e5;
  show(pick?head('どなたの記録ですか？',list):h('header',{},h('h1',{class:'brand'},'salon free.'),h('button',{class:'line',onclick:backup},'控え')),
    !pick&&tab()&&h('div',{class:'card warn'},h('b',{},'先にホーム画面へ追加してください'),h('div',{class:'sub'},'画面の下、アドレスの左の印を押す →「共有」→「ホーム画面に追加」。下に共有ボタン（□に↑）が見えている時は、それを押します。追加したアイコンから開いて使います。ここで入力した分は、アイコンから開いた方には出てきません。')),
    old&&h('div',{class:'card warn'},h('b',{},'控えを取りましょう'),h('div',{class:'sub'},'カルテはこのスマホの中だけにあります。上の「控え」から書き出せます。')),
    cs.length>0&&[q,sw,jump],box,bar(h('button',{class:'line',onclick:()=>edit(null,null,pick)},'新しいお客さん'),!pick&&cs.length>0&&h('button',{class:'main',onclick:()=>list(true)},'今日の記録を書く')))}

async function view(id){
  const c=await get(id);if(!c)return list();const al=alerts(c),row=(a,b)=>b?[h('dt',{},a),h('dd',{},b)]:[];
  const vs=[...(c.visits||[])].sort((a,b)=>b.date.localeCompare(a.date)||b.at-a.at);
  const hair=HAIR.filter(x=>c.hair&&c.hair[x[0]]).map(x=>x[1]+'：'+c.hair[x[0]]).join('　');
  const pre=PRE.filter(p=>c.pre&&c.pre[p[0]]).map(p=>row(p[1],c.pre[p[0]]+(c.pre[p[0]+'_m']?'（'+c.pre[p[0]+'_m']+'）':'')));
  show(head(c.name||c.kana||'（名前なし）',list,h('button',{class:'line',onclick:()=>edit(c)},'直す')),
    (al.length||c.care)&&h('div',{class:'card warn'},al.map(p=>h('div',{},h('b',{},p[1]),c.pre[p[0]+'_m']?'　'+c.pre[p[0]+'_m']:'')),c.care&&h('div',{style:'white-space:pre-wrap'},c.care),c.preDate&&h('div',{class:'sub'},'確認日 '+jd(c.preDate))),
    h('h2',{style:'margin-top:18px'},'来店の記録（'+vs.length+'回）'),
    vs.length?vs.map(v=>h('div',{class:'card'},h('div',{class:'top'},h('h2',{style:'margin:0'},jd(v.date)),h('button',{onclick:()=>visit(c,v)},'直す')),h('dl',{},row('メニュー',v.menu),row('カラー',v.color),row('薬剤',v.chem),row('会話',v.talk)))):h('p',{class:'empty',style:'padding:16px'},'まだありません'),
    h('div',{class:'card',style:'margin-top:18px'},h('h2',{},'お客さんの情報'),h('dl',{},row('ふりがな',c.kana),row('No.',c.no),row('誕生日',jd(c.birth)),c.tel?[h('dt',{},'電話'),h('dd',{},h('a',{href:'tel:'+c.tel.replace(/[^\d+]/g,''),style:'color:inherit'},c.tel))]:[],row('住所',c.addr),row('趣味',c.hobby),row('髪',hair),row('髪その他',c.hairMemo),pre)),
    bar(h('button',{class:'main',onclick:()=>visit(c,null)},'今日の記録を書く')))}

function edit(src,draft,then){
  const isNew=!src,c=draft||(src?structuredClone(src):{id:uid(),visits:[]});c.pre=c.pre||{};c.hair=c.hair||{};
  dirtyForm={t:'c',d:c,o:draft?'':JSON.stringify(c),n:isNew};const back=isNew?()=>list(!!then):()=>view(c.id);
  show(head(isNew?'お客さんを追加':'情報を直す',leave(back)),
    h('div',{class:'card'},field(c,'name','お名前'),field(c,'kana','ふりがな'),field(c,'tel','電話',{type:'tel'}),field(c,'birth','誕生日',{type:'date'}),field(c,'addr','住所'),field(c,'hobby','趣味'),field(c,'no','No.（紙のカルテの番号など）')),
    h('div',{class:'card'},h('h2',{},'施術前に確認すること'),PRE.map(p=>{const m=h('input',{type:'text',autocomplete:'off',value:c.pre[p[0]+'_m']||'',placeholder:p[2]||'くわしく','aria-label':p[1]+'のメモ',oninput:e=>c.pre[p[0]+'_m']=e.target.value});const s=seg(c.pre,p[0],['なし','あり']);const f=()=>{m.hidden=c.pre[p[0]]!=='あり';if(m.hidden){c.pre[p[0]+'_m']='';m.value=''}c.preDate=today()};m.hidden=c.pre[p[0]]!=='あり';s.addEventListener('pick',f);return h('div',{class:'q'},h('span',{class:'lab'},p[1]),s,m)})),
    h('div',{class:'card'},h('h2',{},'髪の特徴'),HAIR.map(x=>h('div',{class:'q'},h('span',{class:'lab'},x[1]),seg(c.hair,x[0],x[2]))),field(c,'hairMemo','その他')),
    h('div',{class:'card'},field(c,'care','気をつけること',{area:1})),
    !isNew&&h('button',{class:'red',onclick:async()=>{if(!confirm((c.name||'このお客さん')+'のカルテを、来店の記録ごと消します。元に戻せません。消しますか？'))return;await tx('readwrite',s=>s.delete(c.id));localStorage.dirty='1';endForm();toast('消しました');list()}},'このお客さんを消す'),
    bar(h('button',{class:'main',onclick:async e=>{if(!(c.name||c.kana||'').trim())return toast('お名前を入れてください');e.target.disabled=true;try{await put(c);endForm();toast('保存しました');then?visit(c,null):view(c.id)}catch(x){e.target.disabled=false;toast('保存できませんでした。もう一度押してください')}}},then?'保存して記録を書く':'保存する')))}

function visit(c,src,draft){
  const v=draft||(src?structuredClone(src):{id:uid(),date:today(),at:Date.now()});dirtyForm={t:'v',cid:c.id,d:v,o:draft?'':JSON.stringify(v),n:!src};
  const prev=[...(c.visits||[])].filter(x=>x.id!==v.id).sort((a,b)=>b.date.localeCompare(a.date)||b.at-a.at)[0],al=alerts(c);
  const body=h('div',{class:'card'}),draw=()=>body.replaceChildren(field(v,'date','日付',{type:'date'}),field(v,'menu','メニュー',{ph:'カット・カラー など'}),field(v,'color','カラーの調合',{area:1}),field(v,'chem','薬剤の配合',{area:1}),field(v,'talk','会話のメモ',{area:1}));draw();
  show(head((c.name||c.kana)+' さん',leave(()=>view(c.id))),
    (al.length||c.care)&&h('div',{class:'card warn'},al.map(p=>h('div',{},h('b',{},p[1]),c.pre[p[0]+'_m']?'　'+c.pre[p[0]+'_m']:'')),c.care&&h('div',{style:'white-space:pre-wrap'},c.care)),
    !src&&prev&&(prev.menu||prev.color||prev.chem)&&h('button',{class:'line',style:'width:100%;margin-bottom:12px',onclick:()=>{if((v.menu||v.color||v.chem)&&!confirm('いま書いてあるメニュー・カラー・薬剤を、前回の内容に置き換えますか？'))return;v.menu=prev.menu;v.color=prev.color;v.chem=prev.chem;draw();toast('前回の内容を入れました')}},'前回（'+jd(prev.date)+'）と同じ内容を入れる'),
    body,src&&h('button',{class:'red',onclick:async()=>{if(!confirm(jd(v.date)+'の記録を消しますか？元に戻せません。'))return;const f=await get(c.id);f.visits=f.visits.filter(x=>x.id!==v.id);await put(f);endForm();view(c.id)}},'この記録を消す'),
    bar(h('button',{class:'main',onclick:async e=>{if(!v.date)return toast('日付を入れてください');if(!(v.menu||v.color||v.chem||v.talk))return toast('まだ何も書かれていません');e.target.disabled=true;try{const f=await get(c.id);f.visits=(f.visits||[]).filter(x=>x.id!==v.id).concat(v);await put(f);endForm();toast('保存しました');view(c.id)}catch(x){e.target.disabled=false;toast('保存できませんでした。もう一度押してください')}}},'保存する')))}

async function backup(){
  const cs=await all(),lb=+localStorage.backup;
  show(head('控え',list),h('div',{class:'card'},h('h2',{},'控えを書き出す'),h('p',{class:'sub'},'カルテはこのスマホの中だけにあります。機種変更や故障に備えて、ときどき書き出して「ファイル」などに保存してください。お客さんの大事な情報が入っているので、人には送らないでください。'),h('p',{class:'sub'},'いま '+cs.length+'人分'+(lb?'／最後に書き出した日 '+new Date(lb).toLocaleDateString('ja-JP'):'／まだ書き出していません')),
      h('button',{class:'main',style:'width:100%',onclick:async()=>{if(!cs.length)return toast('まだカルテがありません');const n='karte_'+today()+'.json',f=new File([JSON.stringify({app:'salonfree-karte',v:1,at:Date.now(),customers:cs})],n,{type:'application/json'});
        try{if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});else{const a=h('a',{href:URL.createObjectURL(f),download:n});document.body.append(a);a.click();a.remove()}localStorage.backup=Date.now();localStorage.removeItem('dirty');toast('書き出しました');backup()}catch(x){if(x.name!=='AbortError')toast('書き出せませんでした')}}},'書き出す')),
    h('div',{class:'card'},h('h2',{},'控えから戻す'),h('p',{class:'sub'},'書き出したファイルを選ぶと、このスマホに入ります。同じお客さんは、新しく直した方が残ります。'),h('button',{class:'line',style:'width:100%',onclick:()=>fileIn.click()},'ファイルを選ぶ')))}
fileIn.addEventListener('change',async()=>{const f=fileIn.files[0];fileIn.value='';if(!f)return;try{const j=JSON.parse(await f.text());if(j.app!=='salonfree-karte'||!Array.isArray(j.customers)||!j.customers.every(c=>c&&typeof c.id==='string'&&Array.isArray(c.visits)))throw 0;
  const cur=new Map((await all()).map(c=>[c.id,c]));const add=j.customers.filter(c=>!cur.has(c.id)||(c.updated||0)>cur.get(c.id).updated);await tx('readwrite',s=>{add.forEach(c=>s.put(c))});localStorage.dirty='1';toast(add.length+'人分を戻しました');list()}catch(e){toast('このファイルは読めません（カルテの控えではないようです）')}});

(async()=>{try{db=await open()}catch(e){show(h('p',{class:'empty'},'このブラウザでは保存ができません。Safari か Chrome のふつうの画面（プライベートではない）で開いてください。'));return}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  let d;try{d=JSON.parse(localStorage[DR]||'null')}catch(e){}
  if(d&&JSON.stringify(d.d)!==d.o){if(d.t==='c'){const s=d.n?null:await get(d.d.id);if(d.n||s){edit(s,d.d);return toast('書きかけの続きです')}}else{const c=await get(d.cid);if(c){visit(c,d.n?null:d.d,d.d);return toast('書きかけの続きです')}}}
  endForm();list()})();
