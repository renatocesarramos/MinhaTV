const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const port = Number(process.env.MINHATV_PORT || 8765);
const mockAccount = JSON.parse(fs.readFileSync(path.join(process.env.LOCALAPPDATA,'MinhaTV','mock-account.json'),'utf8').replace(/^\uFEFF/,''));
const names = ['Horizonte TV','Arena Esportes','Cinema Central','Mundo Natural','Notícias 24','Som Brasil','Arena Dois','Cinema Brasil'];
const groups = ['Variedades','Esportes','Filmes e Séries','Documentários','Jornalismo','Música'];
const titles = ['Manhã na cidade','Rodada ao vivo','Sessão de cinema','Planeta azul','Giro de notícias','Palco ao vivo','Esporte em foco','Cinema nacional'];
const realAccount = {...mockAccount, server:'http://prtas3.me'};
http.createServer(async (req,res) => {
  const url = new URL(req.url,'http://localhost');
  if(url.pathname === '/provider/player_api.php'){
    const upstream=new URL('/player_api.php',realAccount.server);
    upstream.search=url.search;
    try {
      const response=await fetch(upstream,{signal:AbortSignal.timeout(12000),redirect:'error'});
      res.writeHead(response.status,{'Content-Type':'application/json','Cache-Control':'no-store'});
      return res.end(await response.text());
    } catch {
      if (!res.headersSent) res.writeHead(502);
      return res.end();
    }
  }
  if(url.pathname === '/player_api.php'){
    const action=url.searchParams.get('action');
    const groupIds=[1,2,3,4,5,6,2,3];
    let data={user_info:{auth:1}};
    if(url.searchParams.get('username')!==mockAccount.user || url.searchParams.get('password')!==mockAccount.pass){
      res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({user_info:{auth:0}}));
    }
    if(action==='get_live_categories') data=groups.map((category_name,i)=>({category_name,category_id:i+1}));
    if(action==='get_live_streams') data=names.map((name,i)=>({name,stream_id:i+1,category_id:groupIds[i]}));
    if(action==='get_short_epg'){
      const idx=Number(url.searchParams.get('stream_id'))-1;
      const start=Math.floor(Date.now()/1800000)*1800;
      data={epg_listings:[titles[idx],'Especial da tarde','Em destaque','Próxima edição'].map((title,i)=>({title,description:'Programação de demonstração.',start_timestamp:start+i*1800,stop_timestamp:start+(i+1)*1800}))};
    }
    res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(data));
  }
  const files={'/':'index.html','/demo':'index.html','/lista':'index.html','/app.js':'app.js','/style.css':'style.css'};
  if (!Object.hasOwn(files,url.pathname)){res.writeHead(404);return res.end();}
  const file=files[url.pathname];
  let content=fs.readFileSync(path.join(__dirname,'app',file),'utf8');
  if(url.pathname==='/demo') content=content.replace('<script src="app.js">',()=>'<script>window.minhaTVMockAccount='+JSON.stringify(mockAccount).replace(/</g,'\\u003c')+'</script><script src="app.js">');
  if(url.pathname==='/lista') content=content.replace('<script src="app.js">',()=>'<script>window.minhaTVPreviewAccount='+JSON.stringify(realAccount).replace(/</g,'\\u003c')+'</script><script src="app.js">');
  res.writeHead(200,{'Content-Type':({'index.html':'text/html','app.js':'application/javascript','style.css':'text/css'})[file]+'; charset=utf-8'});
  res.end(content);
}).listen(port,'127.0.0.1',()=>console.log('Prévia em http://127.0.0.1:'+port+'/demo'));
