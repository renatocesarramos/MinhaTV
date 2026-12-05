'use strict';
if (!Element.prototype.replaceChildren) {
  Element.prototype.replaceChildren = function (...children) {
    this.textContent = '';
    this.append(...children);
  };
}
const $ = id => document.getElementById(id);
const el = (tag, value, cls) => {
  const node = document.createElement(tag);
  if (value != null) node.textContent = value;
  if (cls) node.className = cls;
  return node;
};
function focusIfPresent(node) { if (node) node.focus(); }
function button(label, action, cls) {
  const b = el('button', label, cls);
  b.onclick = action;
  return b;
}
const mockAccount = window.minhaTVMockAccount;
const previewAccount = window.minhaTVPreviewAccount;
const pageSize = 6, storageKey = mockAccount ? 'minhatv.demo.account' : 'minhatv.account';
function serverFor(a) {
  return mockAccount && new URL(a.server).origin === new URL(mockAccount.server).origin
    ? location.origin : a.server;
}
let account, channels = [], categories = [], selected = '', page = 0, filtered = [];
let generation = 0, requestId = 0, savedFocus, onBack, video, mediaTimer;
let cache = new Map(), visible = [];
const time = ms => new Date(ms).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'});
function clearOverlay() {
  if (video) {
    video.onerror = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video = null;
  }
  clearTimeout(mediaTimer);
  $('overlay').replaceChildren();
}
function openOverlay(back) {
  if ($('overlay').hidden) savedFocus = document.activeElement;
  clearOverlay();
  $('overlay').hidden = false;
  $('guide').setAttribute('aria-hidden','true');
  onBack = back;
}
function closeOverlay() {
  clearOverlay();
  $('overlay').hidden = true;
  $('guide').removeAttribute('aria-hidden');
  if (savedFocus && savedFocus.isConnected) savedFocus.focus();
  if (!$('guide').hidden && !$('guide').contains(document.activeElement)) $('cats').querySelector('.active').focus();
}
function panel(title, back) {
  openOverlay(back);
  const box = el('section', null, 'panel');
  box.setAttribute('role','dialog');
  box.setAttribute('aria-label',title);
  box.append(el('h2',title));
  $('overlay').append(box);
  return box;
}
function quit() { window.close(); }
function login() {
  const box = panel('Conectar ao Xtream Codes', !$('guide').hidden ? closeOverlay : quit);
  const form = el('form');
  const fields = ['Servidor','Usuário','Senha'].map((name,i) => {
    const label = el('label',name), input = el('input');
    input.type = ['url','text','password'][i];
    if (!i) input.placeholder = 'https://servidor:porta';
    input.required = true;
    label.append(input);
    form.append(label);
    return input;
  });
  const message = el('p', '', 'error');
  form.append(message, el('button','Conectar','primary'));
  form.onsubmit = e => {
    e.preventDefault();
    const url = new URL(fields[0].value);
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      message.textContent = 'Informe o endereço HTTP ou HTTPS do servidor, com a porta se necessário.';
      return;
    }
    sync({server:url.href.replace(/\/+$/,''), user:fields[1].value.trim(), pass:fields[2].value},true);
  };
  box.append(form, button(!$('guide').hidden ? 'Cancelar' : 'Sair do aplicativo', onBack));
  fields[0].focus();
}
async function api(a, params = {}) {
  const server = previewAccount && a.server === previewAccount.server ? location.origin + '/provider' : serverFor(a);
  const url = new URL(server + '/player_api.php');
  Object.entries({username:a.user,password:a.pass,...params}).forEach(([k,v]) => url.searchParams.set(k,v));
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(),15000);
  try {
    const response = await fetch(url,{signal:ctrl.signal,cache:'no-store',referrerPolicy:'no-referrer'});
    if (!response.ok) throw Error();
    return await response.json();
  } finally { clearTimeout(timer); }
}
async function sync(a, connecting=false) {
  const id = ++requestId;
  const cancel = () => { ++requestId; if (connecting || $('guide').hidden) login(); else closeOverlay(); };
  const box = panel('Sincronizando canais…',cancel);
  box.append(button('Cancelar',cancel));
  box.lastChild.focus();
  try {
    const auth = await api(a);
    if (+(auth.user_info && auth.user_info.auth) !== 1) throw Error('auth');
    const [cats,list] = await Promise.all(['get_live_categories','get_live_streams'].map(action => api(a,{action})));
    if (!Array.isArray(cats) || !Array.isArray(list)) throw Error();
    if (id !== requestId) return;
    localStorage.setItem(storageKey,JSON.stringify(a));
    account=a; categories=cats; channels=list.filter(c => c && c.stream_id != null);
    generation++; cache=new Map(); selected=''; page=0;
    $('guide').hidden=false;
    drawCategories(); drawRows(); closeOverlay(); $('cats').firstChild.focus();
  } catch(err) {
    if (id !== requestId) return;
    const back = $('guide').hidden || connecting ? login : closeOverlay;
    const error = panel(err.message === 'auth' ? 'Acesso recusado' : 'Falha na sincronização',back);
    error.append(el('p',err.message === 'auth' ? 'Confira o usuário, a senha e a validade da conta.' : 'Confira a conexão e o endereço do servidor.'),button('Tentar novamente',()=>sync(a,connecting)),button('Configurar conta',login));
    error.querySelector('button').focus();
  }
}
function settings() {
  const box=panel('Minha conta',closeOverlay);
  box.append(button('Sincronizar canais',()=>sync(account)),button('Trocar de conta',login),button('Desconectar',()=>{
    localStorage.removeItem(storageKey); account=null; generation++; cache.clear(); channels=[]; visible=[];
    $('rows').replaceChildren(); $('guide').hidden=true; login();
  }),button('Sair do aplicativo',quit),button('Voltar',closeOverlay));
  box.querySelector('button').focus();
}
function drawCategories() {
  $('cats').replaceChildren();
  for (const c of [{category_id:'',category_name:'Todos'},...categories]) {
    const key=String(c.category_id);
    const b=button(c.category_name,()=>{
      selected=key; page=0; drawCategories(); drawRows(); $('cats').querySelector('.active').focus();
    },key===selected?'active':'');
    b.setAttribute('aria-pressed', String(key===selected)); $('cats').append(b);
  }
  filtered=selected ? channels.filter(c=>String(c.category_id)===selected) : channels;
}
function decode(s) {
  if (!s) return '';
  try {
    const decoded=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
    return /[\u0000-\u001f]/.test(decoded) ? s : decoded;
  } catch { return s; }
}
function guideListings(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    if (!Object.keys(data).length) return [];
    if ('epg_listings' in data && !data.error) {
      const entries = data.epg_listings;
      if (entries == null || entries === '') return [];
      if (Array.isArray(entries)) return entries;
      if (typeof entries === 'object' && Object.keys(entries).every(key => /^\d+$/.test(key))) {
        return Object.values(entries);
      }
    }
  }
  throw Error('Formato de guia inesperado');
}
async function loadEPG(row) {
  const id=row.channel.stream_id, epoch=generation;
  let item=cache.get(id);
  if (!item || item.until<=Date.now()) {
    item={until:Infinity,status:'loading',events:[]};
    cache.set(id,item);
    try {
      const data=await api(account,{action:'get_short_epg',stream_id:id,limit:10});
      item.events=guideListings(data).filter(e=>e && typeof e==='object').map(e=>({start:Number(e.start_timestamp)*1000,end:Number(e.stop_timestamp)*1000,title:decode(e.title)||'Sem título',desc:decode(e.description)})).filter(e=>e.end>e.start).sort((a,b)=>a.start-b.start);
      item.status='ready'; item.until=Date.now()+300000;
    } catch { item.status='error'; item.until=Date.now()+60000; }
  }
  if (epoch===generation) visible.filter(r=>r.channel.stream_id===id).forEach(r=>paint(r,item));
}
function paint(row,item) {
  const now=Date.now(), current=item.events.find(e=>e.start<=now && now<e.end);
  const events=[current,...item.events.filter(e=>e.start>now)];
  const signature=JSON.stringify([item.status,events]);
  if (row.signature!==signature) {
    const index=Array.from(row.cards.children).indexOf(document.activeElement);
    row.signature=signature; row.cards.replaceChildren();
    events.forEach((e,i)=>{
      const title=(e && e.title) || ({error:'Falha ao consultar o guia',loading:'Carregando programação…'}[item.status] || 'Programação indisponível');
      const card=button('',()=>{
        if (!i) return play(row.channel);
        const box=panel(e.title,closeOverlay);
        box.append(el('p',new Date(e.start).toLocaleDateString('pt-BR')+' · '+time(e.start)+' – '+time(e.end)),el('p',e.desc),button('Voltar',closeOverlay));
        box.lastChild.focus();
      },'card');
      card.append(el('small',i?'A seguir':'Agora'),el('b',title),el('small',e ? time(e.start)+' – '+time(e.end) : 'Assistir ao canal'));
      if (!i && e) {const bar=el('div',null,'bar'); bar.append(el('i')); card.append(bar);}
      row.cards.append(card);
    });
    if(item.status==='error') row.cards.append(button('Tentar novamente',()=>{cache.delete(row.channel.stream_id);loadEPG(row);},'card'));
    if(index>=0) row.cards.children[Math.min(index,row.cards.children.length-1)].focus();
  }
  const bar=row.cards.querySelector('.bar i');
  if(bar && current) bar.style.width=(100*(now-current.start)/(current.end-current.start))+'%';
}
function drawRows() {
  $('rows').replaceChildren(); visible=[];
  filtered.slice(page*pageSize,(page+1)*pageSize).forEach(channel=>{
    const line=el('div',null,'row'), logo=button(channel.name,()=>play(channel),'logo'), cards=el('div',null,'cards');
    logo.setAttribute('aria-label','Assistir '+channel.name);
    if (/^https?:\/\//i.test(channel.stream_icon||'')) {
      const img=el('img'); img.alt=channel.name; img.onerror=()=>logo.replaceChildren(channel.name); img.src=channel.stream_icon; logo.replaceChildren(img);
    }
    line.append(logo,cards); $('rows').append(line);
    const row={channel,cards}; visible.push(row);
    paint(row,{status:'loading',events:[]}); loadEPG(row);
  });
  if(!visible.length) $('rows').append(el('p','Nenhum canal nesta categoria.'));
  $('prev').disabled=!page; $('next').disabled=(page+1)*pageSize>=filtered.length;
  $('count').textContent=filtered.length ? (page*pageSize+1)+'–'+Math.min(filtered.length,(page+1)*pageSize)+' de '+filtered.length+' canais' : '0 canais';
}
function movePage(delta, last=false, col=0) {
  const target=page+delta;
  if(target<0 || target*pageSize>=filtered.length) return false;
  page=target; drawRows();
  const row=visible[last?visible.length-1:0];
  const buttons=row.cards.parentNode.querySelectorAll('button'); buttons[Math.min(col,buttons.length-1)].focus();
  return true;
}
function play(c) {
  openOverlay(closeOverlay);
  const media=el('video'); video=media;
  const bar=el('div',c.name,'playerbar'), back=button('Voltar ao guia',closeOverlay);
  bar.append(back); $('overlay').append(media,bar); back.focus();
  const fail=()=>{
    if (video!==media) return;
    const box=panel('Não foi possível reproduzir o canal',closeOverlay);
    box.append(el('p',c.name),button('Tentar novamente',()=>play(c)),button('Voltar ao guia',closeOverlay));
    box.querySelector('button').focus();
  };
  media.onerror=fail;
  media.onplaying=()=>{clearTimeout(mediaTimer);mediaTimer=setTimeout(()=>{bar.hidden=true;},3200);};
  mediaTimer=setTimeout(fail,20000);
  const path=[account.user,account.pass,String(c.stream_id)].map(encodeURIComponent).join('/');
  media.src=serverFor(account)+'/live/'+path+'.m3u8';
  media.play().catch(fail);
}
$('settings').onclick=settings;
$('prev').onclick=()=>movePage(-1);
$('next').onclick=()=>movePage(1);
document.addEventListener('keydown',e=>{
  const active=document.activeElement, overlay=!$('overlay').hidden;
  if (e.keyCode===461 || e.key==='Escape' || (e.key==='Backspace' && active.tagName!=='INPUT')) {
    e.preventDefault(); if(overlay) onBack(); else settings(); return;
  }
  if(video && (e.key==='Enter' || e.key.startsWith('Arrow')) && $('overlay').lastChild.hidden){
    e.preventDefault(); $('overlay').lastChild.hidden=false; $('overlay').querySelector('button').focus(); return;
  }
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
  const horizontal=['ArrowLeft','ArrowRight'].includes(e.key), step=['ArrowRight','ArrowDown'].includes(e.key)?1:-1;
  if(overlay && active.tagName==='INPUT' && horizontal) return;
  e.preventDefault();
  if(overlay){
    const controls=Array.from($('overlay').querySelectorAll('button,input'));
    focusIfPresent(controls[controls.indexOf(active)+step]); return;
  }
  const row=active.closest('.row'), nav=$('cats'), cat=nav.contains(active), rows=Array.from($('rows').children);
  if(horizontal){
    const group=row || (cat ? nav : active.parentNode);
    const controls=Array.from(group.querySelectorAll('button:not(:disabled)'));
    focusIfPresent(controls[controls.indexOf(active)+step]); return;
  }
  if(row){
    const ri=rows.indexOf(row), col=Array.from(row.querySelectorAll('button')).indexOf(active);
    const neighbor=rows[ri+step];
    if(neighbor){const options=neighbor.querySelectorAll('button');options[Math.min(col,options.length-1)].focus();}
    else if(!movePage(step,step<0,col)) {
      if(step<0) nav.querySelector('.active').focus();
      else focusIfPresent($('guide').querySelector('footer button:not(:disabled)'));
    }
  } else if(cat) {
    if(step<0) $('settings').focus(); else focusIfPresent($('rows').querySelector('button'));
  } else if(active===$('settings')) nav.querySelector('.active').focus();
  else if(step<0) focusIfPresent(visible.length && visible[visible.length-1].cards.firstChild);
});
function tick(){
  $('clock').textContent=time(Date.now());
  if(!$('guide').hidden && $('overlay').hidden) visible.forEach(row=>loadEPG(row));
}
setInterval(tick,1000); tick();
try { account=JSON.parse(localStorage.getItem(storageKey)); } catch {}
if (mockAccount) account = mockAccount;
if (previewAccount) account = previewAccount;
if(account && account.server && account.user && account.pass) sync(account); else login();

