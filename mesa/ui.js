/* Mesa Cubonoventas: interfaz. */
(function(){
'use strict';
var M=window.Mesa,I=window.MesaIA,ESTATICA=!(window.claude&&window.claude.use),K='cubonoventas-partida-v1',KS='cubonoventas-mazos-v1';
var $=function(s,e){return (e||document).querySelector(s)},app=$('#app');
var S=null,V=null,yo=0,red=null,redTxt='',previos=[],sample=null,db=null,rival=null,modelo='default';
var U={el:[],qk:'',qt:0,num:0,sel:[],apunta:null,atq:null,bloq:null,zoom:null,lado:false,okFin:false,guardada:false};
var P={modo:ESTATICA?'amigo':'claude',mio:null,suyo:'mesa',alias:'',cod:'',busca:''};
function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
function lee(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
function pone(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var tt;function toast(x){var t=$('#toast');t.textContent=x;t.hidden=false;clearTimeout(tt);tt=setTimeout(function(){t.hidden=true},4200)}
function cruza(c){return 'https://scryfall.com/search?q='+encodeURIComponent('!"'+c+'"')}

/* ---------- mazos ---------- */
function simulador(){return (lee(KS)||[]).filter(function(r){return r&&Array.isArray(r.mazo)}).map(function(r){var b=r.basicas||{};
  return {n:r.nombre||'Mazo',c:r.mazo,l:{Plains:+b.W||0,Island:+b.U||0,Swamp:+b.B||0,Mountain:+b.R||0,Forest:+b.G||0},side:r.banquillo||[],s:r.semilla||0,de:'guardado en este navegador'}})}
var pegados=[],extra=[],pools={};
// ¿De qué draft viene esta lista? El pool que contiene todas sus cartas (mazo y banquillo).
function deQueDraft(c){var n=c.map(function(x){return typeof x==='number'?M.CARTAS[x].n:x}),todos=Object.assign({},window.DRAFT_POOLS,pools),r=[];
  for(var s in todos){var p={};todos[s].forEach(function(x){p[typeof x==='number'?M.CARTAS[x].n:x]=1});if(n.every(function(x){return p[x]}))r.push(+s)}return r.length===1?r[0]:0}
// El banquillo de un mazo: lo que venía en su archivo o, si se conoce el draft, el resto de lo que elegiste.
function conBanquillo(m){if(!m||m.side&&m.side.length)return m;var nm=function(x){return typeof x==='number'?M.CARTAS[x].n:x},resta=(m.todo&&m.todo.length>m.c.length?m.todo:Object.assign({},window.DRAFT_POOLS,pools)[m.s]||[]).map(nm);if(m.b)return m;
  m.c.map(nm).forEach(function(n){var i=resta.indexOf(n);if(i>=0)resta.splice(i,1)});return Object.assign({},m,{side:resta})}
function sube(fs){ // uno o más .txt: el mazo, el historial, o los dos juntos
  fs=[].slice.call(fs||[]).filter(function(f){return f.size<3e6});if(!fs.length)return;
  Promise.all(fs.map(function(f){return f.text().then(function(t){return {n:f.name.replace(/\.txt$/i,'').replace(/^[0-9a-f]{8}-/,'').replace(/_/g,' ').trim().slice(0,60),t:t}})})).then(function(l){
    var av=[],mz=null;l.sort(function(a,b){return (b.t.indexOf('== Mazos de los bots')>=0)-(a.t.indexOf('== Mazos de los bots')>=0)}).forEach(function(q){var r=pega(q.t);if(r.e)av.push(q.n+': '+r.e);else if(r.m){if(q.n)r.m.n=q.n;pegados.unshift(r.m);mz=r.m}else av.push(r.x)});
    if(!mz&&av.length&&P.mio&&P.mio.de==='pegado')mz=P.mio;
    if(mz){P.mio=mz;P.busca='';if(mz.s){P.suyo='mesa';av.unshift('Mazo del draft '+mz.s)}else if(P.modo==='claude')av.unshift('No reconozco de qué draft es. Sube también su historial .txt y lo siento con esa mesa')}
    toast(av.join('. ')||'Mazo listo');prep()},function(){toast('No pude leer ese archivo')})}
function mios(){var b=ESTATICA?window.MAZOS_BOTS.slice(0,140):[];
  return pegados.concat(simulador(),(window.MAZOS_PABLO||[]).map(function(m){return Object.assign({de:m.s?'draft '+m.s:''},m)}),b.map(function(m){return Object.assign({de:'bot '+m.b+', draft '+m.s},m)}))}
function bots(){return extra.concat(window.MAZOS_BOTS)}
function pega(t){ // lista .txt (la que descarga el simulador) o historial completo de un draft
  t=t.replace(/\r/g,'');var i=t.indexOf('== Mazos de los bots'),B={Plains:1,Island:1,Swamp:1,Mountain:1,Forest:1};
  if(i>=0){var s=+((/Semilla: (\d+)/.exec(t)||[])[1]||0),n=0;t.slice(i).split('\n').forEach(function(l){var m=/^Bot (\d) \(.*?\) · (.+?): ([^:]*;.*)$/.exec(l);if(!m)return;
      var k=m[3].lastIndexOf(' + '),c=(k<0?m[3]:m[3].slice(0,k)).split(';').map(function(x){return x.trim()}),q={};if(k>=0)m[3].slice(k).replace(/(\d+) (Plains|Island|Swamp|Mountain|Forest)/g,function(_,a,b){q[b]=+a});
      extra.unshift({n:m[2],c:c,l:q,s:s,b:+m[1]});n++});
    var pf=t.slice(Math.max(0,t.indexOf('== Pools finales'))),pm=/^Tú \(asiento \d\): (.*)$/m.exec(pf);if(s&&pm){pools[s]=pm[1].split(';').map(function(x){return x.trim()});pegados.forEach(function(q){if(!q.s)q.s=deQueDraft(q.todo||q.c)})}
    return n?{x:n+' mazos de bots agregados'+(s?' (draft '+s+')':'')}:{e:'No encontré mazos de bots en ese historial.'}}
  var c=[],l={},mal=[];t.trim().split(/\n\s*\n/)[0].split('\n').forEach(function(x){var m=/^\s*(\d+)?\s*x?\s*(.+?)\s*$/.exec(x);if(!m||!m[2])return;var n=Math.min(40,+(m[1]||1)),q=m[2].replace(/\s+\([A-Z0-9]+\).*$/,'');
    if(B[q])l[q]=(l[q]||0)+n;else{if(!M.POR[q])mal.push(q);while(n--)c.push(q)}});
  var todo=c.slice();t.trim().split(/\n\s*\n/).slice(1).join('\n').split('\n').forEach(function(x){var m=/^\s*(?:\d+\s*x?\s+)?(.+?)\s*$/.exec(x);if(m&&M.POR[m[1]]&&!B[m[1]])todo.push(m[1])});
  var tot=c.length+Object.keys(l).reduce(function(a,k){return a+l[k]},0);if(tot<20)return {e:'Esa lista trae '+tot+' cartas. Pega una carta por línea, con su cantidad.'};
  return {m:{n:'Mazo pegado ('+tot+')',c:c,l:l,s:deQueDraft(todo)||deQueDraft(c),todo:todo,de:'pegado'},x:mal.length?'Sin datos en la mesa: '+mal.slice(0,4).join(', '):'Mazo de '+tot+' cartas listo'}}
function limpiaMazo(m){ // lo que manda otra persona
  if(!m||!Array.isArray(m.c))return null;var l={};['Plains','Island','Swamp','Mountain','Forest'].forEach(function(b){l[b]=Math.max(0,Math.min(40,+(m.l||{})[b]||0))});
  var c=m.c.slice(0,100).filter(function(x){return typeof x==='string'||Number.isInteger(x)&&M.CARTAS[x]}).map(function(x){return typeof x==='string'?x.slice(0,50):x});return {n:String(m.n||'Mazo').slice(0,60),c:c,l:l,side:(Array.isArray(m.side)?m.side:[]).slice(0,60).filter(function(x){return typeof x==='string'||Number.isInteger(x)&&M.CARTAS[x]})}}

/* ---------- imágenes propias ----------
   Archivos que cada persona ya tiene en su computador. Se achican y quedan en IndexedDB de este navegador; no se envían a nadie. */
var IMG={},nImg=0;
function llave(x){return String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')}
var LL={};Object.keys(M.POR).forEach(function(n){LL[llave(n)]=n;if(n.indexOf(' // ')>0)LL[llave(n.split(' // ')[0])]=n});
function base(f){return new Promise(function(si,no){var r=indexedDB.open('mesa-cubonoventas',1);r.onupgradeneeded=function(){r.result.createObjectStore('img')};r.onsuccess=function(){si(r.result)};r.onerror=function(){no(r.error)}}).then(function(d){return new Promise(function(si,no){var t=d.transaction('img','readwrite'),o=f(t.objectStore('img'));t.oncomplete=function(){d.close();si(o)};t.onerror=function(){d.close();no(t.error)}})})}
function usa(n,b){if(IMG[n])URL.revokeObjectURL(IMG[n]);else nImg++;IMG[n]=URL.createObjectURL(b)}
function traeImg(){var l=[];return base(function(s){s.openCursor().onsuccess=function(e){var c=e.target.result;if(c){l.push([c.key,c.value]);c.continue()}}}).then(function(){l.forEach(function(x){usa(x[0],x[1])});if(l.length){if(V)pinta();else prep()}}).catch(function(){})}
function cargaImg(fs){
  var vis={},l=[].slice.call(fs||[]).filter(function(f){return /\.(jpe?g|png|webp)$/i.test(f.name)}).map(function(f){return [LL[llave(f.name.replace(/\.[a-z]+$/i,'').replace(/\.(full|xlhq|crop)$/i,'').replace(/\s*[\[(].*$/,'').replace(/\d+$/,''))],f]}).filter(function(x){return x[0]&&!vis[x[0]]&&(vis[x[0]]=1)});
  if(!l.length)return toast('No encontré cartas del cubo ahí. Cada archivo debe llamarse como la carta, por ejemplo Lightning Bolt.jpg');
  var ok=0;toast('Cargando '+l.length+' imágenes…');
  l.reduce(function(p,x){return p.then(function(){return createImageBitmap(x[1])}).then(function(b){var c=document.createElement('canvas');c.width=Math.min(488,b.width);c.height=Math.round(c.width*b.height/b.width);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();return new Promise(function(si){c.toBlob(si,'image/jpeg',.82)})}).then(function(b){if(!b)return;usa(x[0],b);ok++;return base(function(s){s.put(b,x[0])}).catch(function(){})}).catch(function(){})},Promise.resolve()).then(function(){toast(ok+' imágenes cargadas en este navegador');if(V)pinta();else prep()})}
function borraImg(){Object.keys(IMG).forEach(function(n){URL.revokeObjectURL(IMG[n])});IMG={};nImg=0;base(function(s){s.clear()}).catch(function(){});prep()}

/* ---------- pantalla de preparación ---------- */
function prep(){
  document.body.className='';V=null;$('#flechas').innerHTML='';var L=mios();if(!P.mio)P.mio=L[0]||null;var g=lee(K),am=P.modo==='amigo',q=P.busca.toLowerCase();
  var vis=L.map(function(m,i){return [m,i]}).filter(function(x){return !q||(x[0].n+' '+(x[0].de||'')).toLowerCase().indexOf(q)>=0}).slice(0,150);
  var mesa=P.mio&&P.mio.s?bots().filter(function(b){return b.s===P.mio.s}):[];if(!mesa.length&&P.suyo==='mesa')P.suyo='azar';
  var h='<main class="prep"><h1>Mesa Cubonoventas</h1><p class="bajada">Juega tus mazos carta por carta. Tú decides y la mesa aplica las reglas: cobra el maná, pide objetivos, resuelve los efectos y calcula el combate.</p>';
  if(g&&g.S)h+='<p><button class="pri" data-p="seguir">Seguir la partida guardada (turno '+esc(g.S.tn)+')</button></p>';
  h+='<div class="modos" role="group" aria-label="Rival">'+(ESTATICA?'':'<button data-m="claude">Contra Claude</button>')+(ESTATICA?'<button data-m="amigo">Con otra persona</button>':'')+'<button data-m="solo">Solo, sin rival</button></div>';
  h+='<div class="dos"><section class="caja"><h2>Tu mazo</h2><div class="suelta" id="suelta"><label class="boton" for="arch">Subir mazo .txt</label><input type="file" id="arch" accept=".txt,text/plain" multiple><span>'+(P.mio&&P.mio.de==='pegado'?'<b>'+esc(P.mio.n)+'</b>, '+(P.mio.s?'del draft '+esc(P.mio.s):'draft no reconocido'):ESTATICA?'O arrástralo aquí.':'O arrástralo aquí. Reconozco de qué draft es y te siento contra un bot de esa mesa.')+'</span></div><input id="busca" type="search" placeholder="Buscar mazo" aria-label="Buscar mazo" value="'+esc(P.busca)+'"><div class="lista" id="l1">'+vis.map(function(x){return '<button data-mz="'+x[1]+'" class="'+(P.mio===x[0]||P.mio&&P.mio.n===x[0].n&&P.mio.s===x[0].s&&P.mio.b===x[0].b&&P.mio.de===x[0].de?'on':'')+'"><span>'+esc(x[0].n)+'</span><small>'+esc(x[0].de||'')+'</small></button>'}).join('')+'</div>'+
    '<label for="pega">O pega la lista o el historial del draft</label><textarea id="pega" rows="3" placeholder="1 Lightning Bolt"></textarea><div class="fila"><button data-p="pega">Agregar</button></div></section>';
  h+='<section class="caja"><h2>'+(am?'La otra persona':P.modo==='solo'?'Probar solo':'Mazo de Claude')+'</h2>';
  if(P.modo==='claude'){
    h+='<label class="opc"><input type="radio" name="su" value="mesa" '+(P.suyo==='mesa'?'checked':'')+(mesa.length?'':' disabled')+'>Sorpresa, de la misma mesa de tu draft'+(mesa.length?' ('+mesa.length+' bots)':' (este mazo no trae draft)')+'</label><label class="opc"><input type="radio" name="su" value="azar" '+(P.suyo==='azar'?'checked':'')+'>Sorpresa, de cualquier draft</label><label class="opc"><input type="radio" name="su" value="elige" '+(P.suyo==='elige'?'checked':'')+'>Elegir yo</label>';
    if(P.suyo==='elige'){var ori=mesa.length?mesa:bots().slice(0,120);h+='<div class="lista">'+ori.map(function(m){return '<button data-su="'+bots().indexOf(m)+'" class="'+(P.suM===m?'on':'')+'"><span>'+esc(m.n)+'</span><small>bot '+esc(m.b)+'</small></button>'}).join('')+'</div>'}
    h+='<label for="modelo">Cuánto piensa Claude</label><select id="modelo"><option value="default">Normal</option><option value="complex">Más profundo, más lento y gasta más de tu plan</option></select>'+
      '<label for="atento">Cuándo puede responderte</label><select id="atento"><option value="util">Cuando tiene algo útil que hacer</option><option value="disimula">Se demora aunque no tenga respuesta (más lento)</option><option value="nunca">Solo si le escribo (lo más rápido)</option></select>'+
      '<p class="nota">Claude ve su mano y lo que está a la vista. Tu mano y el orden de los mazos no se le envían. Cada jugada suya usa tu plan de Claude.</p>'}
  else if(am){h+='<label for="alias">Tu nombre</label><input id="alias" maxlength="20" value="'+esc(P.alias||lee('cubonoventas-mesa-alias')||'')+'"><label for="cod">Código de la mesa (déjalo vacío para crear una)</label><input id="cod" maxlength="5" autocapitalize="characters" value="'+esc(P.cod)+'"><p class="nota">No hacen falta cuentas. Quien crea la mesa le pasa el enlace a la otra persona y deja su pestaña abierta.</p>'}
  else h+='<p>Robas, juegas tierras y haces tu curva sin nadie al frente. Sirve para ver manos iniciales y cómo se comporta la base de maná.</p>';
  if(!am)h+='<label for="alias">Tu nombre</label><input id="alias" maxlength="20" placeholder="Jugador" value="'+esc(P.alias||lee('cubonoventas-mesa-alias')||'')+'"><label for="parte">Parte</label><select id="parte"><option value="">'+(P.modo==='claude'?'Tirar un dado':'Yo')+'</option>'+(P.modo==='claude'?'<option value="0">Yo</option><option value="1">Claude</option>':'')+'</select>';
  h+='<div class="fila fin"><button class="pri" data-p="empezar">'+(am?'Abrir la mesa':'Repartir')+'</button></div></section></div>';
  h+='<section class="caja propias"><div><h2>Imágenes de las cartas</h2><p class="nota">'+(nImg?'Tienes '+nImg+' cartas con imagen en este navegador.':'Si ya tienes las imágenes en tu computador, cárgalas aquí. Cada archivo debe llamarse como la carta. Se quedan en este navegador y no se suben a ninguna parte.')+'</p></div><div class="fila"><label class="boton" for="imgcar">Elegir carpeta</label><input type="file" id="imgcar" webkitdirectory multiple><label class="boton" for="imgarc">Elegir archivos</label><input type="file" id="imgarc" accept="image/*" multiple>'+(nImg?'<button data-p="sinimg">Quitarlas</button>':'')+'</div></section>';
  h+='<p class="nota">'+(ESTATICA?'Para jugar contra Claude hay que abrir la mesa en claude.ai. ':'Para jugar con otra persona sin cuentas, usen la <a href="https://pviollier.github.io/cubonoventas/mesa/">mesa pública</a>. ')+'Las cartas llevan una nota breve; el texto oficial está en el enlace a Scryfall de cada una.'+(ESTATICA?'':' Tus partidas y lo que escribes en ellas se guardan en esta página para que Claude pueda leerlas desde el proyecto.')+'</p></main>';
  app.innerHTML=h;[].forEach.call(app.querySelectorAll('[data-m]'),function(b){b.className=b.dataset.m===P.modo?'on':''});
  if($('#modelo'))$('#modelo').value=modelo;var on=$('#l1 .on');if(on)$('#l1').scrollTop=on.offsetTop-$('#l1').offsetTop-80}
app.addEventListener('input',function(e){if(e.target.id==='num'){U.num=parseInt(e.target.value,10)||0;return}if(e.target.id==='busca'){P.busca=e.target.value;prep();var b=$('#busca');b.focus();b.setSelectionRange(99,99)}if(e.target.id==='alias')P.alias=e.target.value;if(e.target.id==='cod')P.cod=e.target.value;if(e.target.id==='modelo')modelo=e.target.value});
app.addEventListener('change',function(e){if(e.target.id==='arch')return sube(e.target.files);if(e.target.id==='imgcar'||e.target.id==='imgarc')return cargaImg(e.target.files);if(e.target.name==='su'){P.suyo=e.target.value;prep()}});
function clicPrep(b){
  if(b.dataset.m){P.modo=b.dataset.m;return prep()}
  if(b.dataset.mz){P.mio=mios()[+b.dataset.mz];return prep()}
  if(b.dataset.su){P.suM=bots()[+b.dataset.su];return prep()}
  if(b.dataset.p==='sinimg')return borraImg();
  if(b.dataset.p==='pega'){var r=pega($('#pega').value);if(r.e)return toast(r.e);if(r.m){pegados.unshift(r.m);P.mio=mios()[0];if(r.m.s)P.suyo='mesa'}toast(r.m&&r.m.s?'Mazo del draft '+r.m.s:r.x);return prep()}
  if(b.dataset.p==='seguir'){var g=lee(K);S=g.S;yo=0;if(S.modo==='amigo'){M.migra(S);return abreRed(g.cod,true)}if(!M.migra(S)){pone(K,null);S=null;toast('Esa partida es de la versión anterior de la mesa y ya no se puede seguir');return prep()}if(S.modo==='claude'&&!armaRival())return;pinta();if(rival&&S.seats[0].listo)rival.sigue();return}
  if(b.dataset.p==='empezar'){
    if(!P.mio)return toast('Elige un mazo');
    if(P.modo==='amigo'){pone('cubonoventas-mesa-alias',P.alias);var c=P.cod.toUpperCase().replace(/[^A-Z0-9]/g,'');if(c)return abreRed(c,false);c='';while(c.length<5)c+='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)];S=null;return abreRed(c,true)}
    var yoN=($('#alias').value.trim()||'Jugador').slice(0,20);pone('cubonoventas-mesa-alias',yoN);var pr=$('#parte').value,sig=P.modo==='claude';
    if(sig&&!sample)return toast('Claude no está disponible en esta vista. Abre la página en claude.ai con tu cuenta.');
    var mesa=bots().filter(function(x){return P.mio.s&&x.s===P.mio.s}),pool=P.suyo==='mesa'&&mesa.length?mesa:bots(),su=P.suyo==='elige'&&P.suM||pool[Math.floor(Math.random()*pool.length)];
    S=M.nueva({modo:P.modo,nombres:sig?[yoN,'Claude']:[yoN],mazos:sig?[conBanquillo(P.mio),su]:[conBanquillo(P.mio)],primero:sig?(pr===''?null:+pr):0});misParadas(S.seats[0]);
    if(sig){S.op={atento:$('#atento').value};S.secreto=su.n;S.seats[1].mazo='mazo sorpresa';if(P.suyo==='elige')S.seats[1].mazo=su.n;manoClaude();armaRival()}
    previos=[];yo=0;U.guardada=false;guarda();pinta()}}
// Claude decide su mano inicial con una regla simple: 2 a 5 tierras se queda.
function manoClaude(){var Q=S.seats[1];for(var i=0;i<3;i++){var t=Q.hand.filter(function(x){return M.tierra(S.cards[x])}).length;if(t>=2&&t<=5)break;M.act(S,1,{t:'mulligan'})}
  var fuera=[];while(fuera.length<Q.mull){var r=Q.hand.filter(function(x){return fuera.indexOf(x)<0}),ti=r.filter(function(x){return M.tierra(S.cards[x])});var no=r.filter(function(x){return !M.tierra(S.cards[x])}).sort(function(a,b){return M.dat(S.cards[b]).m-M.dat(S.cards[a]).m});fuera.push(ti.length>3||!no.length?ti[0]:no[0])}
  M.act(S,1,{t:'quedarse',ids:fuera})}

/* ---------- Claude ---------- */
var ERR={rate_limited:'Llegaste al límite de uso por ahora. Espera un rato y reintenta.',not_granted:'Falta tu permiso para que la página use Claude. Recarga y acéptalo.',session_expired:'Tu sesión de claude.ai expiró. Vuelve a entrar.',sampling_disabled:'Claude no está disponible para esta cuenta.',invalid_json:'La respuesta de Claude llegó mal escrita.'};
var ctl=null;
function armaRival(){
  if(!sample){toast('Claude no está disponible en esta vista. Abre la página en claude.ai con tu cuenta.');return false}
  rival=I.Rival({S:function(){return S},pregunta:function(t){ctl=new AbortController();return sample.json(t,{cache:false,modelTier:modelo,signal:ctl.signal})},motivo:function(e){return ERR[e&&e.code]||'Claude no pudo contestar.'},
    cambio:function(){guarda();pinta()}});return true}

/* ---------- acciones ---------- */
/* Copia privada de la partida en curso, para que Claude lea desde el proyecto lo que se escribió en la mesa. */
var relojDb=0;
function respalda(s){if(!db||!s||s.modo==='amigo')return;if(!s.pid)s.pid='curso'+Date.now();
  var reg=s.log.map(function(l){return 'T'+l.n+' '+(l.s==null?'':s.seats[l.s].name+(l.d?' dice: ':' '))+l.x}).join('\n');
  db.collection('partidas').doc(s.pid).set({fecha:new Date().toISOString(),estado:s.fin?'terminada':'en curso',gana:s.fin&&s.fin.g!=null?s.seats[s.fin.g].name:'',serie:s.serie?'partida '+s.serie.n+', '+s.serie.g.join(' a '):'',mio:s.seats[0].mazo,claude:s.secreto||'',modo:s.modo,turnos:s.tn,registro:reg.slice(-150000),plan:s.ia&&s.ia.plan?s.ia.plan.map(function(q){return 'T'+q.n+': '+q.x}).join('\n').slice(-40000):''}).catch(function(){})}
function guarda(){if(red&&!red.anf)return;if(!S)return;if(S.fin&&db&&!S.gua){S.gua=1;respalda(S)}if(db&&!relojDb)relojDb=setTimeout(function(){relojDb=0;if(S){respalda(S);pone(K,{S:S,cod:red&&red.cod})}},8000);pone(K,{S:S,cod:red&&red.cod});if(red)red.manda({t:'vista',V:M.vista(S,1)})}
// Acciones que no cambian lo que Claude traía pensado para su turno
var TRANQUI={elige:1,cancela:1,pasa:1,parada:1,seguir:1,bloquear:1,desbloquear:1,bloqueos_listos:1,decir:1,dado:1,moneda:1,flecha:1,sin_flecha:1,ordenar:1,nota:1};
function haz(a,callado){
  if(finRival()&&a.t==='pasa'&&Date.now()-(U.te||0)<FRENO){toast('Es el final del turno de '+V.seats[1-yo].name+' y puedes jugar '+loMio()+'. Para pasar, aprieta de nuevo');return 'freno'}
  if(a.t!=='decir'&&a.t!=='parada')U.vis=[];
  if(red&&!red.anf){if(U.ret&&(a.t==='lanzar'||a.t==='activar'))a.retiene=1;red.manda({t:'act',a:a})||toast('Sin conexión con la mesa');return ''}
  if(U.ret&&(a.t==='lanzar'||a.t==='activar'))a.retiene=1;
  if(rival&&rival.ocupado()&&a.t!=='decir'&&a.t!=='parada'){toast('Espera a que Claude termine, o detenlo.');return 'ocupado'}
  previos.push(JSON.stringify(S));if(previos.length>40)previos.shift();
  var e=M.act(S,yo,a);if(e){previos.pop();if(!callado)toast(e)}
  else{if(rival&&!TRANQUI[a.t])rival.toco()}
  guarda();pinta();if(!e&&rival&&a.t!=='decir'&&S.seats[yo].listo&&!S.fin)rival.sigue();return e}
function deshace(){if(red&&!red.anf)return red.manda({t:'deshacer'});if(rival&&rival.ocupado())return toast('Espera a que Claude termine.');if(!previos.length)return toast('No hay nada que deshacer');S=JSON.parse(previos.pop());if(rival)rival.olvida();U.sel=[];U.el=[];U.atq=U.bloq=U.apunta=null;guarda();pinta()}
function apunta(txt,cb,op){U.apunta={x:txt,cb:cb,op:op||{}};pinta()}
function cierraDlg(){$('#dlg').hidden=true;$('#dlg').innerHTML=''}
function pideTxt(tit,val,cb){var d=$('#dlg');d.innerHTML='<form class="hoja" style="width:min(420px,100%)"><h2>'+esc(tit)+'</h2><input id="dtx" aria-label="'+esc(tit)+'" value="'+esc(val)+'"><div class="fila fin"><button class="pri">Listo</button><button type="button" data-x="cerrar">Cancelar</button></div></form>';d.hidden=false;var i=$('#dtx');i.focus();i.select();$('form',d).onsubmit=function(e){e.preventDefault();var v=i.value;cierraDlg();cb(v)}}
function lanza(id,via){var c=V.cards[id];if(c)haz(M.tierra(c)?{t:'tierra',id:id}:{t:'lanzar',id:id,via:via})}
// Final del turno del otro, con algo que se puede jugar: es la última oportunidad, así que un clic o un espacio apurado no la salta.
var FRENO=window.MESA_FRENO||1500;
function finRival(){return !!V&&V.fase==='end'&&V.turn!==yo&&V.prio===yo&&!V.stack.length&&!V.fin&&!pregunta()&&Object.keys(U.pl||{}).length>0}
function loMio(){var l=Object.keys(U.pl).map(function(x){return V.cards[x]?M.nom(V.cards[x]):''}).filter(function(n,i,a){return n&&a.indexOf(n)===i});return l.length>4?l.slice(0,4).join(', ')+' y '+(l.length-4)+' más':l.length>1?l.slice(0,-1).join(', ')+' o '+l[l.length-1]:l.join('')}
function finDeTurno(){haz({t:'fin'})}
/* ---------- elegir ----------
   Cuando el motor necesita una decisión de este asiento, V.ask trae la pregunta y las cartas válidas. */
function pregunta(){return V&&V.ask&&V.ask.s===yo&&!V.ask.ajena?V.ask:null}
function aLaVista(x){if(/^s[01]$/.test(x))return true;var w=V.cards[x]&&M.donde(V,x);return !!w&&(w.z==='field'||w.z==='stack'||w.z==='hand'&&w.s===yo&&!V.seats[yo].look)}
function enHoja(q){return q.tipo==='opcion'?q.ops.length>6:q.tipo==='cartas'&&(!!(q.ver&&q.ver.length)||q.ops.some(function(x){return !aLaVista(x)}))}
function nuevaPregunta(q){var k=q?q.k+'|'+q.txt+'|'+(q.ops||''):'';if(k===U.qk)return;U.qk=k;U.el=[];U.qt=Date.now();U.tapa=false;if(q){U.bloq=U.apunta=null;$('#menu').hidden=true;cierraDlg();if(q.tipo==='reparto')U.rep=q.def.slice();if(q.tipo==='numero')U.num=/vale X/.test(q.txt)?q.max:q.min}}
function contesta(v){if(Date.now()-U.qt<350)return;haz({t:'elige',r:v})}
// Mueve un punto de daño: lo que gana uno lo pierde otro, así el total siempre calza
function mueveDano(i,d){var q=pregunta(),R=U.rep,o=-1,j;if(!q||q.tipo!=='reparto')return;if(d<0&&!R[i])return;
  if(d<0){o=(i+1)%R.length}else{for(j=0;j<R.length;j++)if(j!==i&&R[j]>0&&(o<0||R[j]>R[o]))o=j;if(o<0)return}
  R[i]+=d;R[o]-=d;pinta()}
function filasReparto(q){return '<div class="reparto">'+q.ops.map(function(x,i){var c=V.cards[x],n=U.rep[i],l=q.let1[i];
    return '<div><span>'+esc(c?M.nom(c)+' '+M.fr(V,x).join('/')+(c.dmg?', daño '+c.dmg:''):V.seats[+x[1]].name)+'</span><button data-b="rm'+i+'" aria-label="Quitar 1"'+(n?'':' disabled')+'>−</button><b>'+n+'</b><button data-b="rp'+i+'" aria-label="Agregar 1">+</button><em>'+(c?n>=l?'letal':'le faltan '+(l-n):'pasa al jugador')+'</em></div>'}).join('')+'</div>'}
function escoge(x){var q=pregunta();if(q&&q.tipo==='reparto'){var ri=q.ops.indexOf(x);return ri<0?toast('Reparte el daño entre los bloqueadores'):mueveDano(ri,1)}
  if(q&&q.tipo!=='cartas'&&q.tipo)return toast('Primero contesta la pregunta de la barra amarilla. Después podrás usar tus cartas');if(!q||q.tipo!=='cartas'||Date.now()-U.qt<350)return;if(q.ops.indexOf(x)<0)return toast('Eso no sirve. '+q.txt);
  if(q.max===1)return contesta([x]);var i=U.el.indexOf(x);if(i>=0)U.el.splice(i,1);else if(U.el.length<q.max)U.el.push(x);else return toast('Ya elegiste '+q.max+'. Quita una para cambiarla');pinta()}
function barra(q,B){var s='';
  if(q.tipo==='opcion'){if(!enHoja(q))q.ops.forEach(function(x,i){B('op'+i,x,!i)})}
  else if(q.tipo==='numero'){s='Entre '+q.min+' y '+q.max;B('menos','−');B('num',String(U.num));B('mas1','+');B('listo','Listo',1)}
  else if(q.tipo==='reparto'){s=q.tr?'Al jugador solo le llega algo si cada bloqueador recibe daño letal':'Puedes repartirlo como quieras';B('listo','Aplicar así',1)}
  else{q.ops.forEach(function(x){if(/^s[01]$/.test(x))B('jug'+x[1],(+x[1]===yo?'A ti':'A '+V.seats[+x[1]].name)+(U.el.indexOf(x)>=0?' ✓':''),+x[1]!==yo)});
    s=!q.ops.length?'':q.max===1?enHoja(q)?'Toca una carta de la lista':'Toca una de las opciones marcadas':'Marca '+(q.min===q.max?q.min:q.min?'de '+q.min+' a '+q.max:'hasta '+q.max)+'. Llevas '+U.el.length;
    if(q.max>1&&(U.el.length>=q.min&&(U.el.length||q.min===0)))B('listo',U.el.length?'Listo ('+U.el.length+')':q.nada||'Ninguna',1);else if(!q.max)B('listo','Seguir',1);else if(!q.min)B('ninguna',q.nada||'Ninguna');
    if(enHoja(q))B('tapa',U.tapa?'Ver las cartas':'Mirar la mesa')}
  if(q.cancel)B('cancela','Cancelar');return s}
// En una biblioteca hay muchas copias iguales: se muestran solo las que hacen falta, con la cantidad.
function sinRepetir(l,max){var n={},r=[];l.forEach(function(x){var w=M.donde(V,x),k=w&&w.z!=='lib'?x:V.cards[x].n;n[k]=(n[k]||0)+1;if(n[k]<=max||U.el.indexOf(x)>=0)r.push(x)});r.n=n;return r}
function hojaPide(q){if(!q||U.tapa||!enHoja(q))return '';
  if(q.tipo==='opcion')return '<div class="elegir"><div class="hoja"><h2>'+esc(q.txt)+'</h2><div class="fila">'+q.ops.map(function(x,i){return '<button data-b="op'+i+'">'+esc(x)+'</button>'}).join('')+'</div></div></div>';
  var l=q.ops.filter(function(x){return !/^s[01]$/.test(x)}),v=(q.ver||[]).filter(function(x){return l.indexOf(x)<0});
  function g(t,a,no){a=sinRepetir(a,no?1:q.max);return a.length?(t?'<h3>'+t+'</h3>':'')+'<div class="rej'+(no?' solover':'')+'">'+a.map(function(x){return '<div>'+carta(x)+(a.n[V.cards[x].n]>1?'<small>'+a.n[V.cards[x].n]+' copias</small>':V.seats[1]&&!no?dueno(x):'')+'</div>'}).join('')+'</div>':''}
  function dueno(x){var w=M.donde(V,x);return w&&w.z!=='lib'&&w.z!=='hand'?'<small>'+(w.s===yo?'Tuya':'De '+esc(V.seats[w.s].name))+'</small>':''}
  return '<div class="elegir"><div class="hoja"><h2>'+esc(q.txt)+'</h2>'+g('',l)+g(l.length?'También ves':'',v,1)+'<div class="fila fin">'+(q.max>1&&U.el.length>=q.min?'<button class="pri" data-b="listo">'+(U.el.length?'Listo ('+U.el.length+')':esc(q.nada||'Ninguna'))+'</button>':!q.max?'<button class="pri" data-b="listo">Seguir</button>':!q.min?'<button data-b="ninguna">'+esc(q.nada||'Ninguna')+'</button>':'')+'<button data-b="tapa">Mirar la mesa</button>'+(q.cancel?'<button data-b="cancela">Cancelar</button>':'')+'</div></div></div>'}
function dialogo(tit,ops){var d=$('#dlg');d.innerHTML='<div class="hoja" style="width:min(460px,100%)"><h2>'+esc(tit)+'</h2><div class="fila">'+ops.map(function(o,i){return '<button data-o="'+i+'" class="'+(i?'':'pri')+'">'+esc(o[0])+'</button>'}).join('')+'</div></div>';d.hidden=false;d.ops=ops}
function habla(x){
  if(!x.trim())return;if(/(^|\s)me rindo\b/i.test(x)&&!V.fin){haz({t:'decir',x:x});return rendir()}U.fondo=true;$('#dice').blur();haz({t:'decir',x:x});if(rival&&!S.fin)rival.habla()}

/* ---------- dibujo ---------- */
function carta(id,cl){
  var c=V.cards[id];if(!c)return '';var d=M.dat(c),w=M.donde(V,id)||{z:'',s:yo},f=M.criatura(c)||c.pt?M.fr(V,id):null,oc=c.fd&&c.n==='Boca abajo',k=d.k||'';
  var col=c.fd?'cX':k.length>1?'cM':k?'c'+k:/Land/.test(d.t)?'cL':'cA',ma=[];
  for(var q in c.cnt||{})ma.push(c.cnt[q]+' '+q);if(c.dmg)ma.push('daño '+c.dmg);if(c.regen)ma.push('regenera');if(c.x)ma.push('X='+c.x);if(c.nota)ma.push(c.nota);if(c.nunt)ma.push('no se endereza');if(w.z==='field'){if(c.exs&&viven(c.exs))ma.push('exilió: '+viven(c.exs));if(c.lig&&viven(c.lig))ma.push('sostiene: '+viven(c.lig))}(c.kw||[]).forEach(function(z){ma.push(M.nkw(z))});if(c.prev)ma.push('previene '+c.prev);if(c.o!==w.s&&w.z==='field')ma.push('de '+V.seats[c.o].name);
  if(d.k===''&&d.mn&&/Land/.test(d.t)&&d.mn[0].length<5)k='';
  var im=!c.fd&&!c.tok&&IMG[c.copia||c.n];
  return '<div '+(im?'style="background-image:url('+im+')" ':'')+'class="ca '+(im?'foto ':'')+col+' '+(cl||'')+(U.sel.indexOf(id)>=0||U.el.indexOf(id)>=0||U.bloq===id?' sel':'')+(U.op&&U.op[id]?' op':'')+(U.pl&&U.pl[id]?' pl':'')+(c.atk||U.atq&&U.atq.indexOf(id)>=0?' atk':'')+(c.blk?' blk':'')+(w.z==='field'&&c.sick&&M.criatura(c)?' sick':'')+'" data-id="'+id+'" tabindex="0" role="button" aria-label="'+esc(oc?'Carta boca abajo':c.n)+(c.tap?', girada':'')+'"><span class="no">'+esc(oc?'Boca abajo':c.fd?'Boca abajo: '+c.n:c.copia||c.n)+'</span>'+
   (c.fd?'':'<span class="co">'+(d.c?String(d.c).split(' // ').map(pips).join('<b>/</b>'):d.mn&&/Land/.test(d.t)?d.mn.map(function(z){return z.length>4?'<i class="pip" style="font-style:normal">★</i>':pips(z.split('').map(function(y){return '{'+y+'}'}).join(''))}).join(''):'')+'</span><span class="no2">'+esc([(d.kw||[]).map(function(z){return z==='proC'?'protección de criaturas':/^pro/.test(z)?'protección de '+{W:'blanco',U:'azul',B:'negro',R:'rojo',G:'verde'}[z[3]]:z}).join(', '),d.x||''].filter(Boolean).join('. '))+'</span>')+
   '<span class="ti" '+(f?'style="padding-right:34px"':'')+'>'+esc(c.fd?'Criatura':tipo(d.t))+'</span>'+(ma.length?'<span class="ma">'+ma.map(function(z){return '<i>'+esc(z)+'</i>'}).join('')+'</span>':'')+(f?'<span class="pt">'+f[0]+'/'+f[1]+'</span>':'')+'<span class="pun" title="Opciones" aria-hidden="true">⋮</span></div>'}
function viven(l){return l.filter(function(x){return V.cards[x]}).map(function(x){return M.nom(V.cards[x])}).join(', ')}
function tipo(t){return t.replace('Legendary ','').replace('Basic Land — ','Tierra ').replace('Token Creature','Ficha').replace('Artifact Creature','Artefacto').replace('Creature — ','').replace('Enchantment — Aura','Aura').replace('Enchantment','Encantamiento').replace(/^Artifact/,'Artefacto').replace(/^Land/,'Tierra').replace('Instant // Instant','Instantáneo').replace('Instant','Instantáneo').replace('Sorcery','Conjuro')}
function pips(c){return M.simbolos(c).map(function(z){return '<i class="pip p'+esc(z)+'" style="font-style:normal">'+esc(z)+'</i>'}).join('')}
function pieza(id){var c=V.cards[id],a=V.seats[0].field.concat(V.seats[1]?V.seats[1].field:[]).filter(function(x){return V.cards[x].att===id});
  return '<div class="gru"><div class="pz'+(c.tap?' tap':'')+'">'+carta(id)+'</div>'+a.map(function(x){return '<div class="pz aur'+(V.cards[x].tap?' tap':'')+'">'+carta(x)+'</div>'}).join('')+'</div>'}
function campo(s){
  var cr=[],ot=[],ti={};V.seats[s].field.forEach(function(x){var c=V.cards[x];if(c.att&&V.cards[c.att])return;if(M.criatura(c))cr.push(x);else if(M.tierra(c)){var k=c.n+(c.tap?'·':'')+(Object.keys(c.cnt||{}).length?x:'')+(M.auras(V,x).length?x:'');(ti[k]=ti[k]||[]).push(x)}else ot.push(x)});
  var f1='<div class="filas">'+cr.map(pieza).join('')+(cr.length&&ot.length?'<span style="width:18px"></span>':'')+ot.map(pieza).join('')+'</div>',f2='<div class="filas">'+Object.keys(ti).sort().map(function(k){return ti[k].length===1?pieza(ti[k][0]):'<div class="gru">'+ti[k].map(function(x){return '<div class="pz'+(V.cards[x].tap?' tap':'')+'">'+carta(x)+'</div>'}).join('')+'</div>'}).join('')+'</div>';
  return '<div class="campo'+(s===yo?' yo':'')+'" data-drop="campo'+s+'">'+(s===yo?f1+f2:f2+f1)+'</div>'}
function turno(s){return V.seats[1]&&V.turn===s&&!V.fin?' turno':''}
function columna(s){var Q=V.seats[s],n={};(Q.pool||'').split('').forEach(function(k){n[k]=(n[k]||0)+1});var mio=s===yo,g=Q.grave[Q.grave.length-1];
  function pila(z,t,c,x){return '<button class="mon m-'+z+'" data-z="'+z+','+s+'" '+(mio?'data-drop="'+z+'"':'')+' aria-label="'+t+': '+c+' cartas"><b>'+c+'</b><span>'+t+'</span>'+(x?'<small>'+esc(x)+'</small>':'')+'</button>'}
  var tu=V.seats[1]&&V.turn===s&&!V.fin;return '<section class="colu'+(U.op&&U.op['s'+s]?' op':'')+(U.el.indexOf('s'+s)>=0?' sel':'')+'" data-jug="'+s+'"><div class="quien"><span class="nom">'+esc(Q.name)+(tu?' <em>En turno</em>':'')+'</span><span class="vida"><button data-v="'+s+',-1" aria-label="Menos una vida">−</button><b>'+Q.life+'</b><button data-v="'+s+',1" aria-label="Más una vida">+</button></span></div><div class="mones">'+pila('lib','Mazo',Q.libN)+pila('hand','Mano',Q.handN)+pila('grave','Cementerio',Q.grave.length,g&&V.cards[g]?V.cards[g].n:'')+pila('exile','Exilio',Q.exile.length)+'</div><div class="reserva" role="group" aria-label="Reserva de maná">'+['W','U','B','R','G','C'].map(function(k){return '<button data-mana="'+k+'" '+(mio?'':'disabled')+' class="p'+k+(n[k]?' hay':'')+'" aria-label="Maná '+k+': '+(n[k]||0)+'">'+(n[k]||0)+'</button>'}).join('')+'</div></section>'}
var ETAPAS=[['upkeep','Mantención'],['draw','Robar'],['main1','Principal 1'],['combat','Comienzo',1],['ataque','Atacantes',1],['bloqueo','Bloqueos',1],['dano','Daño',1],['finc','Fin del combate',1],['main2','Principal 2'],['end','Final']];
var LARGO={combat:'Comienzo del combate',end:'Final del turno'};
function etapa(){return V.fase==='dano1'?'dano':V.fase==='limpia'?'end':V.fase}
/* Paradas: en qué etapas quiere detenerse la persona, en su turno (m) y en el del rival (r). Se recuerdan en este navegador. */
var KP='cubonoventas-paradas';
function fija(k){return k==='mmain1'||k==='mmain2'||k==='mbloqueo'||k==='rbloqueo'||k==='rend'}
function misParadas(Q){var g=lee(KP);if(g&&Q){Q.par={};Object.keys(g).forEach(function(k){if(g[k]===1)Q.par[k]=1})}}
function cambiaParada(k){if(fija(k))return toast(/main/.test(k)?'En tus etapas principales siempre te detienes':k==='rend'?'Al final del turno del otro siempre te detienes':'Después de los bloqueos y del daño de iniciativa siempre te detienes');var par=Object.assign({},V.seats[yo].par),v=!par[k];if(v)par[k]=1;else delete par[k];pone(KP,par);haz({t:'parada',k:k,v:v})}
function nombreParada(k){var e=ETAPAS.filter(function(q){return q[0]===k.slice(1)})[0];return (LARGO[e[0]]||e[1])+(k[0]==='m'?', en mi turno':', en el turno de '+V.seats[1-yo].name)}
function etapas(){var y=etapa(),mio=V.turn===yo&&!V.fin&&V.seats.every(function(q){return q.listo}),dos=!!V.seats[1],h=ETAPAS.filter(function(e){return dos||!e[2]}),par=V.seats[yo].par||{};
  function dot(k){var on=fija(k)||par[k],n=(on?'Me detengo: ':'No me detengo: ')+nombreParada(k);return '<button class="par '+k[0]+(on?' si':'')+(fija(k)?' fija':'')+'" data-par="'+k+'" aria-pressed="'+!!on+'" aria-label="'+esc(n)+'" title="'+esc(n)+'"></button>'}
  return '<nav class="etapas" aria-label="Etapas del turno">'+(V.serie?'<span class="serie" title="Mejor de tres"><small>Partida '+V.serie.n+'</small>'+V.serie.g[yo]+' – '+V.serie.g[1-yo]+'<small>tú – '+esc(V.seats[1-yo].name)+'</small></span>':'')+'<b>Turno '+V.tn+'</b><span class="de">'+esc(V.seats[V.turn].name)+'</span>'+(dos?'<span class="lp">Me detengo en<i>tu turno</i><i>el suyo</i></span>':'')+
   h.map(function(e){return '<div class="et'+(e[2]?' sub':'')+(e[0]===y?' on':'')+'"><button data-e="'+e[0]+'" '+(e[0]===y?'aria-current="step"':'')+(mio?'':' disabled')+'>'+e[1]+'</button>'+(dos?dot('m'+e[0])+dot('r'+e[0]):'')+'</div>'}).join('')+(dos&&!V.fin?'<button data-b="rendir" class="rendir">Rendirse</button>':'')+'</nav>'}
function vaEtapa(e){if(V.turn!==yo||pregunta()||e===etapa())return;if(V.stack.length)return toast('Queda algo en la pila');
  if(M.orde(e)<M.orde(V.fase))return toast('Esa etapa ya pasó');if((e==='bloqueo'||e==='dano'||e==='finc')&&!V.atq)return toast('Primero elige atacantes');
  if(e==='ataque'&&!puedoAtacar())return toast(V.ataco===V.tn?'Ya atacaste este turno':'No tienes criaturas que puedan atacar');haz({t:'fase',f:e})}
function atacantes(){return V.seats[yo].field.filter(function(x){return !M.puedeAtacar(V,x)})}
function puedoAtacar(){return V.turn===yo&&!V.atq&&V.ataco!==V.tn&&(V.fase==='main1'||V.fase==='combat'||V.decl==='atq')&&atacantes().length>0}
function atacan(){return V.seats[V.turn].field.filter(function(x){return V.cards[x].atk}).map(function(x){return M.nom(V.cards[x])}).join(', ')}
function bloquean(){var l=[];V.seats[1-V.turn]&&V.seats[1-V.turn].field.forEach(function(x){var b=V.cards[x].blk;if(b&&V.cards[b])l.push(M.nom(V.cards[x])+' bloquea a '+M.nom(V.cards[b]))});return l.join('. ')||'Sin bloqueos'}
function nomObj(l){return (l||[]).map(function(q){return q==='s'+yo?'tú':/^s[01]$/.test(q)?V.seats[+q[1]].name:V.cards[q]?M.nom(V.cards[q])+(M.donde(V,q)&&M.donde(V,q).z==='field'?(M.donde(V,q).s===yo?' (tuya)':' (de '+V.seats[M.donde(V,q).s].name+')'):''):'una carta que ya no está'}).join(', ')}
function medio(){
  var b=[],t='',s='',esp=false,w=rival&&S&&S.ia&&S.ia.wait,q=pregunta(),Y=V.seats[yo],mio=V.turn===yo,top=V.stack[V.stack.length-1],ct=V.cards[top];
  function B(k,x,p){b.push(k==='num'?'<input class="num" id="num" type="number" inputmode="numeric" aria-label="Cantidad" value="'+x+'" min="'+q.min+'" max="'+q.max+'">':'<button data-b="'+k+'" class="'+(p?'pri':'')+'"'+(p&&esp?' data-esp':'')+'>'+esc(x)+(p&&esp?'<kbd>espacio</kbd>':'')+'</button>')}
  if(U.apunta){t=U.apunta.x;s='Toca una carta'+(V.seats[1]?' o la vida de un jugador':'');if(U.apunta.op.sin)B('sinobj','Sin objetivo');B('noapunta','Cancelar')}
  else if(!Y.listo){t='Tu mano inicial';s=(V.dado?'Dado: '+(V.dado[yo])+' tú, '+V.dado[1-yo]+' '+V.seats[1-yo].name+'. '+(V.turn===yo?'Partes tú. ':'Parte '+V.seats[V.turn].name+'. '):'')+(Y.mull?'Toca '+Y.mull+' carta(s) para dejar al fondo y quédate con el resto':'¿Te quedas con estas 7?');B('keep','Me quedo',1);if(Y.mull<4)B('mull','Mulligan')}
  else if(V.seats[1]&&!V.seats[1].listo){t='Esperando que '+V.seats[1-yo].name+' elija su mano'}
  else if(V.fin){var gx=V.fin.g,li=serieLista();t=gx==null?'Partida terminada':li?(gx===yo?'Ganaste la serie ':V.seats[gx].name+' gana la serie ')+Math.max(V.serie.g[0],V.serie.g[1])+' a '+Math.min(V.serie.g[0],V.serie.g[1]):gx===yo?'Ganaste esta partida':'Gana '+V.seats[gx].name;
    s=li?(V.modo==='claude'?'Claude jugó '+(S.secreto||''):''):V.serie?'Van '+marcador()+(gx==null?'':'. En la siguiente '+(gx===yo?'parte '+V.seats[1-yo].name:'partes tú')):'';
    if(V.seats[1]&&!li&&(V.seats[yo].side||[]).length)B('banq','Cambiar cartas del banquillo');
    B('sig',!V.serie?'Repartir de nuevo':li?'Otra serie, mismos mazos':'Siguiente partida',1);B('copiar','Copiar registro');B('nueva','Otros mazos')}
  else if(!V.sigo&&muertos().some(Boolean)){var mu=muertos();t=mu[0]&&mu[1]?'Los dos perdieron':(mu[yo]?'Perdiste':V.seats[1-yo].name+' perdió')+' esta partida';s=V.seats[mu[yo]?yo:1-yo].sinmazo?'No quedan cartas para robar':'Sin vida';B('cierra','Terminar la partida',1);B('sigo','Seguir jugando')}
  else if(rival&&rival.ocupado()){t='Claude está pensando…';s='Suele tardar entre 10 y 60 segundos';B('corta','Detener')}
  else if(q){t=q.txt;s=barra(q,B)}
  else if(w){t=w.x;B('ok','Reintentar',1);B('termina',S.turn===1?'Terminar su turno':'Seguir sin respuesta')}
  else if(V.ask){t='Esperando que '+V.seats[V.ask.s].name+' elija'}
  else if(V.decl&&!top){esp=true;
    if(V.decl==='atq'){if(mio){var na=(U.atq||[]).length;t='Declara tus atacantes';s=na?U.atq.map(function(x){return M.nom(V.cards[x])}).join(', '):'Toca las criaturas marcadas';B('atacar',na?'Atacar con '+na:'No atacar',1);if(na<atacantes().length)B('todos','Todas')}else t=V.seats[1-yo].name+' declara atacantes'}
    else if(mio){t='Atacas con '+atacan();s='Esperando los bloqueos'}
    else{t='Declara tus bloqueos';s=U.bloq?'Ahora toca al atacante que bloquea '+M.nom(V.cards[U.bloq]):hayBloqueo()?'Toca una criatura tuya y luego al atacante que bloquea':'No tienes con qué bloquear';B('blqok',V.seats[yo].field.some(function(x){return V.cards[x].blk})?'Bloqueos listos':'No bloquear',1)}}
  else if(top){var suyo=ct.ctl!==yo,dt=M.dat(ct),tengo=V.prio===yo;esp=true;t=ct.habil?(suyo?V.seats[ct.ctl].name+', ':'')+ct.n:(suyo?V.seats[ct.ctl].name+' lanza ':'Lanzaste ')+(ct.fd&&ct.n==='Boca abajo'?'una criatura boca abajo':ct.n)+(ct.x?' con X='+ct.x:'');
    s=(ct.tg&&ct.tg.length?'Objetivo: '+nomObj(ct.tg)+'. ':'')+(!ct.habil&&!ct.fd&&dt.x?dt.x.replace(/\.$/,'')+'. ':'')+(tengo?V.seats[1]?'Puedes responder antes de que se resuelva.':'':'Falta que '+V.seats[1-yo].name+' pase o responda.');
    if(tengo)B('pasa',V.pas||!V.seats[1]?'OK, que se resuelva':'Pasar, sin responder',1)}
  else if(V.prio!==yo){t='Esperando a '+V.seats[1-yo].name;s=V.atq?(mio?'Atacas con ':'Te ataca con ')+atacan():''}
  else{esp=true;var ot=V.seats[1]?V.seats[1-yo].name:'',f=V.fase==='dano1'?'dano':V.fase,ini=V.fase==='dano1',re='Puedes usar un instantáneo o una habilidad antes de seguir';
    if(ini){t='Daño de iniciativa aplicado';s='Puedes responder antes del daño de las demás criaturas';B('pasa','Aplicar el resto del daño',1)}
    else if(f==='limpia'){t='Paso de limpieza';s=re;B('pasa','Seguir',1)}
    else if(f==='bloqueo'){t=bloquean();s='Última oportunidad para responder antes del daño';B('pasa','Aplicar el daño',1)}
    else if(!mio){t={upkeep:'Mantención de '+ot,draw:ot+' robó su carta',main1:ot+' termina su etapa principal 1',combat:ot+' va a declarar atacantes',ataque:ot+' te ataca con '+atacan(),dano:'Daño de combate aplicado',finc:'Fin del combate de '+ot,main2:ot+' termina su etapa principal 2',end:ot+' termina su turno'}[f]||'Turno de '+ot;s=f==='ataque'?'Puedes responder ahora. Los bloqueos vienen después':re;if(f==='end'){var pj=finRival();t=pj?'Última oportunidad: termina el turno de '+ot:t;s=pj?'Puedes jugar '+loMio():'No tienes nada que puedas jugar ahora'}B('pasa',f==='end'?'Pasar y empezar mi turno':f==='ataque'?'Ir a los bloqueos':'Seguir',1)}
    else if(f==='main1'||f==='main2'){t='Turno '+V.tn+(ot?', te toca a ti':'');s='Etapa principal '+f[4]+(Y.tierras?'':'. Aún no juegas tierra');
      if(f==='main1'){B('pasa',ot&&puedoAtacar()?'Ir al combate':'Ir a principal 2',1);B('pasar',ot?'Terminar turno':'Turno siguiente')}else B('pasa',ot?'Terminar turno':'Turno siguiente',1)}
    else{t={upkeep:'Tu mantención',draw:'Ya robaste tu carta',combat:'Comienzo del combate',ataque:'Atacas con '+atacan(),dano:'Daño de combate aplicado',finc:'Fin del combate',end:'Final de tu turno'}[f];s=re;B('pasa','Seguir',1)}}
  if(U.ret&&V.prio===yo&&!q)s+=(s?'. ':'')+'Conservas la prioridad al jugar';
  if(!U.apunta&&Y.look)B('finmirar',Y.look==='todo'?'Terminé de buscar (baraja)':'Terminé de mirar',1);
  if(!V.fin&&!q)b.push('<button data-b="dado" class="solo-grande">Dado</button>');if(!q)B('mas','Más');b.push('<button data-b="lado" class="solo-chico">Registro</button>');
  return '<div class="medio'+(q?' pide':finRival()?' ultima':'')+'" '+(q?'role="alert"':'')+'>'+(V.dado&&!Y.listo?'<div class="dados" aria-hidden="true">'+[yo,1-yo].map(function(i){return '<span class="'+(V.dado[i]>V.dado[1-i]?'gana':'')+'"><b>'+V.dado[i]+'</b><small>'+esc(i===yo?'Tú':V.seats[i].name)+'</small></span>'}).join('')+'</div>':'')+'<div class="est">'+esc(t)+(s?'<small>'+esc(s)+'</small>':'')+'</div>'+(q&&q.tipo==='reparto'?filasReparto(q):'')+(V.stack.length?'<div class="pila" data-drop="stack">'+V.stack.map(function(x){return V.cards[x].habil?'<span class="hab" data-id="'+x+'">'+esc(V.cards[x].n.length>46?V.cards[x].n.slice(0,44)+'…':V.cards[x].n)+'</span>':carta(x)}).join('')+'</div>':'')+'<div class="fila">'+b.join('')+'</div></div>'}
function hayBloqueo(){var at=V.seats[1-yo]?V.seats[1-yo].field.filter(function(x){return V.cards[x].atk}):[];return V.seats[yo].field.some(function(b){return at.some(function(a){return !M.puedeBloquear(V,b,a)})})}
// Qué se marca en la mesa: lo que se puede elegir ahora (op) y lo que se puede jugar (pl)
function marcas(){U.op={};U.pl={};var q=pregunta(),listo=V.seats.every(function(x){return x.listo});if(!listo||V.fin)return;
  if(q){if(q.tipo==='cartas'||q.tipo==='reparto')q.ops.forEach(function(x){U.op[x]=1});return}
  if(V.decl&&V.stack.length)return M.jugadas(V,yo).forEach(function(j){U.pl[j.id]=1});if(U.atq)return atacantes().forEach(function(x){U.op[x]=1});
  if(V.decl==='blq'&&V.turn!==yo){var at=V.seats[1-yo].field.filter(function(x){return V.cards[x].atk});if(U.bloq)at.forEach(function(a){if(!M.puedeBloquear(V,U.bloq,a))U.op[a]=1});else V.seats[yo].field.forEach(function(b){if(at.some(function(a){return !M.puedeBloquear(V,b,a)}))U.op[b]=1})}
  M.jugadas(V,yo).forEach(function(j){if(!(j.q&&j.q.h.mana))U.pl[j.id]=1})}
/* El registro muestra cada jugada como una sola entrada: arriba qué se jugó y debajo lo que se pagó y lo que pasó.
   Girar tierras y barajar no se muestran aquí, pero sí van en el registro que se copia. */
function jugadasLog(L){var o=[],g=null;L.forEach(function(l){if(l.m)return;if(l.g&&g&&g.g===l.g)g.l.push(l);else o.push(g={g:l.g,l:[l]})});
  function quien(s){return s==null||!V.seats[s]?'':'<b>'+esc(V.seats[s].name)+'</b> '}
  function texto(l,x){x=esc(x||l.x);(l.c||[]).filter(function(n,i,a){return a.indexOf(n)===i}).forEach(function(n){n=esc(n);x=x.split(n).join('<strong>'+n+'</strong>')});return x}
  return o.map(function(q){var l=q.l[0];if(!q.g||q.l.length===1)return '<div class="'+(l.t?'tt':l.d?'di':l.p?'pr':'')+'">'+quien(l.s)+texto(l)+'</div>';
    var h=q.l.filter(function(x){return x.h})[0],r=q.l.filter(function(x){return x.r})[0],e=h||r||l,d=q.l.filter(function(x){return x!==e&&!x.r});
    return '<div class="ju">'+quien(e.s)+texto(e,e.sh&&d.some(function(x){return x.c})?e.sh:null)+d.map(function(x){return '<div'+(x.p?' class="pr"':'')+'>'+(x.s==null||x.s===e.s?'':quien(x.s))+texto(x)+'</div>'}).join('')+'</div>'}).join('')}
/* Cartas que el otro descartó, buscó o mostró: se ven en grande hasta la próxima acción de esta persona. */
function cartasVistas(){var L=V.log.filter(function(l){return l.i}),u=L.length?L[L.length-1].i:0;if(U.nv==null||u<U.nv||V.pid!==U.nvp){U.nv=u;U.nvp=V.pid;U.vis=[];return ''}
  L.forEach(function(l){if(l.i>U.nv&&(l.s!==yo||l.pa))U.vis.push(l)});U.nv=u;U.vis=(U.vis||[]).slice(-4);if(!U.vis.length)return '';
  var T={descarta:'descartó',busca:'buscó',muestra:'mostró',exilia:'exilió de su mano'};
  return '<div class="vistas" role="status"><button data-b="novis" aria-label="Cerrar">×</button>'+U.vis.map(function(l){return '<figure><figcaption>'+esc((l.s===yo?'Tú: ':V.seats[l.s].name+' ')+(l.s===yo?{descarta:'descartada',exilia:'exiliada de tu mano'}[l.v]||l.v:T[l.v]))+'</figcaption><div>'+l.c.map(cartaSuelta).join('')+'</div></figure>'}).join('')+'</div>'}
function cartaSuelta(n){V.cards._v={id:'_v',n:n,o:0};var h=carta('_v').replace(' data-id="_v" tabindex="0" role="button"','').replace(/<span class="pun".*?<\/span>/,'');delete V.cards._v;return h}
function pinta(){
  if(red&&!red.anf){if(!V)return espera()}else{if(!S)return red?espera():prep();V=M.vista(S,0)}
  U.sel=U.sel.filter(function(x){return V.cards[x]});if(U.bloq&&!V.cards[U.bloq])U.bloq=null;
  var dq=V.decl==='atq'&&V.turn===yo&&!V.stack.length&&!V.fin;if(!dq)U.atq=null;else if(!U.atq){U.atq=U.quiero&&V.cards[U.quiero]&&!M.puedeAtacar(V,U.quiero)?[U.quiero]:[];U.quiero=null}if(V.fase!=='main1'&&!dq)U.quiero=null;
  var he=[V.tn,V.fase,V.decl,V.prio,V.pas,V.stack.join()].join('|');if(he!==U.he){U.he=he;U.te=Date.now()}
  nuevaPregunta(pregunta());marcas();var pq=pregunta();
  var r,tx=$('#dice')?$('#dice').value:'',foco=document.activeElement&&document.activeElement.id==='dice',ot=1-yo,dos=!!V.seats[1],ms=$('.mano')?$('.mano').scrollLeft:0;
  document.body.className=(U.apunta?'apunta':'')+(pq&&(pq.tipo==='cartas'||pq.tipo==='reparto')?' eligiendo':'');
  app.innerHTML='<div class="mesa'+(U.apunta?' obj':'')+'">'+etapas()+'<div class="pano">'+(dos?'<div class="mitad'+turno(ot)+'">'+columna(ot)+campo(ot)+cartasVistas()+'</div>':'')+medio()+'<div class="mitad'+turno(yo)+'">'+columna(yo)+campo(yo)+'</div>'+'<div class="mano'+turno(yo)+'" data-drop="hand">'+(V.seats[yo].look?'':V.seats[yo].hand.map(function(x){return carta(x)}).join(''))+(V.seats[yo].look?V.seats[yo].lib.map(function(x){return carta(x)}).join(''):'')+'</div></div>'+hojaPide(pq)+
   '<aside class="lado'+(U.lado?' ab':'')+'"><div class="zoom"></div><div class="reg" aria-live="polite">'+jugadasLog(V.log.slice(-320))+'</div>'+
   '<form class="hablar"><input id="dice" maxlength="400" placeholder="'+(V.modo==='claude'?'Dile algo a Claude':'Escribe')+'" aria-label="Mensaje"><button>Enviar</button></form><div class="fila"><button data-b="deshacer">Deshacer</button>'+(red?'<span>'+esc(redTxt==='ok'?'Mesa '+red.cod:redTxt)+'</span>':'')+'<button data-b="lado" class="solo-chico">Cerrar</button></div></aside></div>';
  medidas();ajusta();flechas();$('#dice').value=tx;if(foco)$('#dice').focus();$('.mano').scrollLeft=ms;zoom(U.zoom);alFondo()}
// El chat queda en lo más reciente, salvo que la persona haya subido a leer.
function alFondo(){var r=$('.reg');if(r)r.scrollTop=U.fondo===false?U.alto||0:r.scrollHeight}
function miraFondo(e){var r=e.target.closest&&e.target.closest('.reg');if(r)setTimeout(function(){U.fondo=r.scrollTop+r.clientHeight>r.scrollHeight-30;U.alto=r.scrollTop},120)}
['wheel','touchend','pointerup','keyup'].forEach(function(k){document.addEventListener(k,miraFondo,{passive:true})});
function medidas(){var h=innerHeight,w=innerWidth,dos=V&&V.seats[1],m=document.documentElement;
  var cwm=w<820?84:Math.max(80,Math.min(124,h*.115)),libre=h-cwm*1.4-105,cw=Math.max(50,Math.min(104,libre/(dos?4.3:2.4)/1.4));if(w<820)cw=Math.min(cw,h<900?56:66);
  m.style.setProperty('--cw',Math.round(cw)+'px');m.style.setProperty('--cwm',Math.round(cwm)+'px')}
// Si una mitad no cabe, achica sus cartas hasta que se vean todas
function ajusta(){[].forEach.call(app.querySelectorAll('.campo'),function(e){var cw=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cw'),10)||78;for(var i=0;i<14&&e.scrollHeight>e.clientHeight+2&&cw>40;i++){cw-=5;e.style.setProperty('--cw',cw+'px')}})}
function zoom(id){var z=$('.zoom');if(!z)return;var c=id&&V.cards[id];if(!c){if(!z.innerHTML)z.innerHTML='<p>Pasa el cursor sobre una carta para verla. Doble clic: jugarla. Clic: ver qué puede hacer. Las de borde dorado se pueden jugar ahora. Arrastrar con clic derecho: flecha hacia el objetivo. Lo que la mesa no haga bien se corrige en “A mano” o con Deshacer.</p>';return}
  U.zoom=id;var oc=c.n==='Boca abajo';z.innerHTML=carta(id)+(oc||c.tok?'':'<p><a href="'+esc(cruza(c.copia||c.n))+'" target="_blank" rel="noopener">Texto oficial de '+esc(c.copia||c.n)+'</a></p>');var q=$('.ca',z);q.removeAttribute('data-id');q.removeAttribute('tabindex');q.removeAttribute('role');$('.pun',q).remove();alFondo()}
function espera(){app.innerHTML='<main class="prep"><h1>Mesa '+esc(red.cod)+'</h1><p class="bajada">'+esc(redTxt==='ok'?'Conectados. Repartiendo…':redTxt||'Conectando…')+'</p>'+(red.anf?'<section class="caja"><h2>Invita a la otra persona</h2><p>Mándale este enlace y deja esta pestaña abierta.</p><input id="enl" readonly value="'+esc(location.href.split('#')[0]+'#mesa='+red.cod)+'"><div class="fila fin"><button class="pri" data-p="enlace">Copiar enlace</button><button data-p="salir">Salir</button></div></section>':'<p><button data-p="salir">Salir</button></p>')+'</main>'}
function verZona(z,s){
  var Q=V.seats[s],n={grave:'Cementerio',exile:'Exilio',hand:'Mano',lib:'Biblioteca'}[z];
  if(z==='lib'){if(s!==yo)return menuDe($('[data-z="lib,'+s+'"]'),'Mazo de '+Q.name,[['Mill de X',function(){pideTxt('¿Cuántas cartas?','1',function(v){haz({t:'mill',s:s,n:v})})}]]);
    return menuDe($('[data-z="lib,'+s+'"]'),'Tu mazo: quedan '+Q.libN,[['Robar una',function(){haz({t:'robar',n:1})}],['Robar X',function(){pideTxt('¿Cuántas robas?','2',function(v){haz({t:'robar',n:v})})}],['Mirar las X de arriba',function(){pideTxt('¿Cuántas miras?','4',function(v){haz({t:'mirar',n:parseInt(v,10)||1})})}],['Buscar una carta',function(){haz({t:'mirar',n:'todo'})}],['Barajar',function(){haz({t:'barajar'})}],['Mirar X y ordenarlas',function(){pideTxt('¿Cuántas ordenas?','3',function(v){haz({t:'mirar',n:parseInt(v,10)||1});toast('Clic en una carta para moverla antes, después o al fondo')})}],['Mostrar la de arriba',function(){haz({t:'revelar',n:1})}],['Mostrar las X de arriba',function(){pideTxt('¿Cuántas muestras?','5',function(v){haz({t:'revelar',n:v})})}],['Mill de X',function(){pideTxt('¿Cuántas cartas?','1',function(v){haz({t:'mill',s:s,n:v})})}],['La de arriba a la mesa',function(){haz({t:'de_arriba',a:'field'})}],['La de arriba a la mesa, boca abajo',function(){haz({t:'de_arriba',a:'field',fd:true})}],['Exiliar la de arriba',function(){haz({t:'de_arriba',a:'exile'})}],['La de arriba al fondo',function(){haz({t:'de_arriba',a:'lib'})}]])}
  if(z==='hand'){var ops=s===yo?[['Ordenar por coste',function(){haz({t:'ordenar'})}],[Q.rev?'Dejar de mostrarla':'Mostrar mi mano',function(){haz({t:'mostrar'})}],['Descartar 1 al azar',function(){haz({t:'azar',s:s,n:1})}],['Descartar X al azar',function(){pideTxt('¿Cuántas?','2',function(v){haz({t:'azar',s:s,n:v})})}]]
      :[['Descarta 1 al azar',function(){haz({t:'azar',s:s,n:1})}]];
    if(Q.rev&&s!==yo)ops.unshift(['Ver las cartas',function(){hoja('Mano de '+Q.name,Q.hand)}]);return menuDe($('[data-z="hand,'+s+'"]'),'Mano',ops)}
  if(z==='exile')return hojaExilio(n+' de '+Q.name,Q.exile);hoja(n+' de '+Q.name,Q[z])}
// El exilio, agrupado por la carta que lo causó; primero lo que puede volver
function hojaExilio(t,ids){var g={},o=[];ids.forEach(function(x){var c=V.cards[x],v=M.puedeVolver(V,x),k=(v?'0':'1')+(c.ex?c.ex.n+(v?c.ex.id:''):'');if(!g[k]){g[k]=[];o.push(k)}g[k].push(x)});
  o.sort();hoja(t,ids,o.map(function(k){var c=V.cards[g[k][0]],e=c.ex,v=k[0]==='0';return '<h3>'+(e?e.n==='a mano'?'Movida a mano':e.n==='flashback'?'Por su flashback':e.n==='madness'?'Por madness':'Exiliada por '+esc(e.n):'Sin origen registrado')+'<small>'+(v?'Vuelve si '+esc(e.n)+' deja la mesa':e&&e.n==='madness'?'':'No vuelve')+'</small></h3><div class="rej">'+g[k].map(function(x){return carta(x)}).join('')+'</div>'}).join(''))}
function hoja(t,ids,html){var d=$('#dlg');d.innerHTML='<div class="hoja"><h2>'+esc(t)+'</h2>'+(ids.length?'<p class="nota">Toca una carta para ver qué hacer con ella.</p>'+(html||'<div class="rej">'+ids.map(function(x){return carta(x)}).join('')+'</div>'):'<p>Está vacío.</p>')+'<div class="fila"><button data-x="cerrar" class="pri">Cerrar</button></div></div>';d.hidden=false}
function menuDe(el,tit,ops,x,y){var m=$('#menu');m.innerHTML=(tit?'<b>'+esc(tit)+'</b>':'')+ops.map(function(o,i){return '<button role="menuitem" data-o="'+i+'" class="'+(o[2]||'')+'">'+esc(o[0])+'</button>'}).join('');m.ops=ops;m.hidden=false;
  if(el){var r=el.getBoundingClientRect();x=r.left;y=r.bottom+4}m.style.left=Math.max(6,Math.min(x,innerWidth-m.offsetWidth-6))+'px';m.style.top=Math.max(6,Math.min(y,innerHeight-m.offsetHeight-6))+'px';var b=$('button',m);if(ops[0]&&ops[0][2]==='va ya'&&b){m.style.top=Math.max(6,Math.min(y-b.offsetTop-b.offsetHeight/2,innerHeight-m.offsetHeight-6))+'px';m.style.left=Math.max(6,Math.min(x-40,innerWidth-m.offsetWidth-6))+'px'}if(b)b.focus()}
function dado(el){function t(a){return function(){if(haz(a)||red&&!red.anf)return;var l=V.log[V.log.length-1];if(l)toast((V.seats[l.s]?V.seats[l.s].name+' ':'')+l.x)}}
  menuDe(el,'Dado',[['Dado de 6',t({t:'dado',n:6})],['Dado de 20',t({t:'dado',n:20})],['Otro dado',function(){pideTxt('¿De cuántas caras?','10',function(v){t({t:'dado',n:v})()})}],['Moneda',t({t:'moneda'})]],pos[0],pos[1])}
function alAzar(el){var d=function(n){return function(){haz({t:'azar',s:yo,n:n})}},t=V.seats[yo].handN,o=[];[1,2,3].forEach(function(n){if(n<=t)o.push(['Descartar '+n,d(n)])});if(t>3)o.push(['Otra cantidad',function(){pideTxt('¿Cuántas descartas al azar?','4',function(v){haz({t:'azar',s:yo,n:v})})}]);menuDe(el,'Descartar de tu mano al azar',o,pos[0],pos[1])}
function contadores(id){var c=V.cards[id],p=function(k,n){return function(){haz({t:'contador',id:id,k:k,d:n})}},o=[];
  if(M.criatura(c)||c.pt)['+1/+1','-1/-1','-0/-1','-2/-1'].forEach(function(k){o.push(['Uno '+k,p(k,1)])});o.push(['Varios…',function(){pideTxt('¿Cuántos y cuáles?','2 -1/-1',function(v){var m=/^\s*(\d+)\s+(.+)$/.exec(v);haz({t:'contador',id:id,k:(m?m[2]:v).trim(),d:m?+m[1]:1})})}],['Con otro nombre…',function(){pideTxt('Nombre del contador','carga',function(v){haz({t:'contador',id:id,k:v,d:1})})}]);
  menuDe(null,'Contadores en '+M.nom(c),o,pos[0],pos[1])}
// Primero lo que la carta puede hacer según las reglas (con el motivo si ahora no se puede); lo demás queda en "A mano".
function opciones(id){
  var c=V.cards[id],w=M.donde(V,id),d=M.dat(c),o=[],mio=w&&w.s===yo;if(!w)return o;
  function va(e,x,a){if(e)o.push([x+' (ahora no: '+e.charAt(0).toLowerCase()+e.slice(1)+')',function(){toast(e)},'nova']);else o.push([x,function(){haz(a)},w.z==='hand'?'va ya':'va'])}
  if(mio&&w.z==='hand'){
    if(M.tierra(c))va(V.seats[yo].tierras?'Ya jugaste una tierra este turno':M.principal(V,yo)?'':'Solo en tu etapa principal, con la pila vacía','Jugar tierra',{t:'tierra',id:id});
    else va(M.puedeLanzar(V,yo,id),'Lanzar '+(d.c||''),{t:'lanzar',id:id});
    if(!M.tierra(c)&&d.c&&!M.puedeLanzar(V,yo,id))o.push(['Lanzar eligiendo con qué pago',function(){haz({t:'lanzar',id:id,aMano:1})},'']);
    if(d.mo)va(M.puedeLanzar(V,yo,id,'fd'),'Lanzar boca abajo {3}',{t:'lanzar',id:id,via:'fd'})}
  if(mio&&w.z==='grave'&&d.fb)va(M.puedeLanzar(V,yo,id,'fb'),'Flashback '+d.fb,{t:'lanzar',id:id,via:'fb'});
  if(mio)M.habs(V,id).forEach(function(q,j){va(M.puedeActivar(V,yo,q),(q.h.c&&q.h.c!=='{0}'?q.h.c+': ':'')+q.h.x,{t:'activar',id:id,j:j});if(q.h.c&&q.h.c!=='{0}'&&!M.puedeActivar(V,yo,q))o.push(['Lo mismo, eligiendo con qué pago',function(){haz({t:'activar',id:id,j:j,aMano:1})},''])});
  if(mio&&w.z==='field'){var mn=M.mn(V,id);if(mn&&!c.tap&&!c.fd&&!(M.criatura(c)&&c.sick&&!M.tiene(V,id,'haste'))){(mn.length===1?mn[0].split(''):[mn[0][0]]).forEach(function(k){o.push(['Agregar maná '+COLOR[k]+(mn.length>1?' ('+mn.map(function(z){return z}).join('')+')':''),function(){haz({t:'girar_mana',id:id,k:k})}])})}
    if(puedoAtacar()&&!M.puedeAtacar(V,id))o.push(['Atacar con esta',function(){U.quiero=id;haz({t:'fase',f:'ataque'})}])}
  if(w.z==='stack'&&V.prio===yo&&V.stack[V.stack.length-1]===id)o.push(['OK, que se resuelva',function(){haz({t:'pasa'})},'va']);
  if(w.z!=='stack'||!c.habil)o.push(['A mano…',function(){menuDe(null,M.nom(c)+': a mano',manual(id),pos[0],pos[1])},'sub']);
  return o}
var COLOR={W:'blanco',U:'azul',B:'negro',R:'rojo',G:'verde',C:'incoloro'};
function manual(id){
  var c=V.cards[id],w=M.donde(V,id),o=[],f=function(t,a){o.push([t,function(){haz(Object.assign({id:id},a))}])},mz=function(t,z,x){f(t,Object.assign({t:'mover',a:z},x||{}))},mio=w.s===yo;
  if(w.z==='hand'){if(mio){mz('Descartar','grave');mz('Poner en la mesa','field');mz('Sobre la biblioteca','lib',{pos:0});mz('Al fondo de la biblioteca','lib',{pos:'bottom'});mz('Exiliar','exile')}else{mz('Que la descarte','grave');mz('Exiliar','exile')}}
  else if(w.z==='lib'){mz('A la mano','hand');mz('A la mesa','field');mz('A la mesa girada','field',{tap:true});mz('Al cementerio','grave');mz('Poner primera','lib',{pos:0});if(V.seats[yo].look!=='todo'){var ip=V.seats[yo].lib.indexOf(id);if(ip>0)mz('Una posición antes','lib',{pos:ip-1});if(ip<V.seats[yo].lib.length-1)mz('Una posición después','lib',{pos:ip+1})}mz('Al fondo','lib',{pos:'bottom'});mz('Exiliar','exile')}
  else if(w.z==='grave'||w.z==='exile'){mz('A la mano','hand');o.push(['A mi mesa',function(){haz({t:'mover',id:id,a:'field',s:yo})}]);mz(w.z==='grave'?'Exiliar':'Al cementerio',w.z==='grave'?'exile':'grave');mz('Sobre la biblioteca','lib',{pos:0});mz('Al fondo de la biblioteca','lib',{pos:'bottom'})}
  else if(w.z==='stack'){mz('Al cementerio, sin efecto','grave');mz('Devolver a la mano','hand');mz('Exiliar','exile')}
  else{
    f(c.tap?'Enderezar':'Girar',{t:'girar',ids:[id]});o.push(['Poner contador…',function(){contadores(id)}]);
    if(c.fd||M.dat(c).mo)f(c.fd?'Dar vuelta':'Poner boca abajo',{t:'voltear'});
    if(mio)f('Sacrificar',{t:'sacrificar'});f('Destruir (respeta regeneración)',{t:'destruir'});mz('Al cementerio','grave');mz('Exiliar','exile');mz('A la mano de su dueño','hand');mz('Sobre la biblioteca','lib',{pos:0});
    if(M.criatura(c)||c.pt){o.push(['Hacerle X de daño',function(){pideTxt('¿Cuánto daño?','2',function(v){haz({t:'dano',id:id,d:v})})}]);o.push(['+X/+X hasta fin de turno',function(){pideTxt('Fuerza/resistencia','+2/+2',function(v){var q=v.split('/');haz({t:'mod',id:id,p:q[0],r:q[1]==null?q[0]:q[1]})})}]);f('Preparar regeneración',{t:'regenerar'})}
    o.push(['Fijar fuerza/resistencia',function(){pideTxt('Fuerza/resistencia',(M.fr(V,id)||[2,2]).join('/'),function(v){var q=v.split('/');haz({t:'fr',id:id,p:q[0],r:q[1]})})}]);
    Object.keys(c.cnt||{}).forEach(function(k){f('Quitar contador '+k,{t:'contador',k:k,d:-1});f('Otro contador '+k,{t:'contador',k:k,d:1})});
    o.push([c.att?'Mover a otra carta…':'Adjuntar a…',function(){apunta('¿A qué carta va '+M.nom(c)+'?',function(q){haz({t:'adjuntar',id:id,a:q})})}]);if(c.att)f('Soltar',{t:'adjuntar',a:null});
    if(V.seats[1])f(w.s===yo?'Dar el control al rival':'Tomar el control',{t:'mover',a:'field',s:1-w.s});o.push(['Copiar a otra carta…',function(){apunta('¿Qué copia?',function(q){haz({t:'copiar',id:id,de:q})})}]);f(c.nunt?'Se endereza normalmente':'No se endereza en su turno',{t:'nunt'});o.push(['Nota…',function(){pideTxt('Nota',c.nota||'',function(v){haz({t:'nota',id:id,x:v})})}])}
  return o}
function menuParadas(){var l=[];ETAPAS.forEach(function(e){['m','r'].forEach(function(t){if(!fija(t+e[0])){var k=t+e[0];l.push([((V.seats[yo].par||{})[k]?'✓ ':'')+nombreParada(k),function(){cambiaParada(k)}])}})});menuDe(null,'Etapas donde me detengo',l,pos[0],pos[1])}
function mas(el){var o=[['Enderezar todo lo mío',function(){haz({t:'enderezar_todo'})}],['Tirar un dado o una moneda',function(){dado(null)}],['Crear una ficha',function(){fichas(null)}],['Agregar maná a mi reserva',function(){pideTxt('Maná (por ejemplo BBB)','',function(v){haz({t:'mana',x:v})})}],['Turno extra para mí',function(){haz({t:'turno_extra',s:yo})}]];
  if(V.modo==='claude'){if(rival)o.push(['Pedirle que revise la mesa',function(){rival.pregunta()}]);if(S.turn===1)o.push(['Terminar el turno de Claude',function(){rival.termina()}]);o.push(['Claude piensa: '+(modelo==='complex'?'profundo':'normal')+' (cambiar)',function(){modelo=modelo==='complex'?'default':'complex';toast(modelo==='complex'?'Desde ahora piensa más profundo':'Desde ahora piensa normal')}])}
  if(V.seats[1])o.push(['Elegir en qué etapas me detengo',menuParadas],[U.ret?'Dejar de conservar la prioridad al jugar':'Conservar la prioridad al jugar (para responderme a mí mismo)',function(){U.ret=!U.ret;pinta()}]);if(V.seats[yo].handN)o.push(['Descartar al azar',function(){alAzar(null)}]);if(!V.fin){o.push(['Terminar: gané',function(){haz({t:'terminar',g:yo})}]);if(V.seats[1])o.push(['Rendirme',rendir])}o.push(['Copiar registro',copia],['Salir a elegir mazos',salir]);menuDe(el,'',o)}
function calla(){if(rival)rival.olvida();if(ctl)ctl.abort()}
function rendir(){if(V.fin||!V.seats[1])return;dialogo('¿Te rindes en esta partida?',[['Sí, rendirme',function(){calla();if(haz({t:'rendirse'}))return;if(red&&!red.anf||serieLista())return;sigue()}],['Seguir jugando',function(){}]])}
function serieLista(){return V.serie&&Math.max(V.serie.g[0],V.serie.g[1])>=2}
// Partida siguiente con los mismos mazos
// Entre partidas: cartas del mazo a un lado, banquillo al otro. Un clic las cambia de lado.
var BAS=['Plains','Island','Swamp','Mountain','Forest'];
function banquillo(){var Y=V.seats[yo],A=U.arma;if(!A)A=U.arma={c:(Y.mia||[]).slice(),s:(Y.prox?Y.prox.side:Y.side||[]).slice()};
  function orden(l){return l.filter(function(n){return BAS.indexOf(n)<0}).sort(function(a,b){var p=M.POR[a]||{},q=M.POR[b]||{};return (p.m||0)-(q.m||0)||(a<b?-1:1)})}
  function lista(l,k){return '<div class="lista">'+orden(l).map(function(n){var d=M.POR[n]||{};return '<button data-arma="'+k+'" data-n="'+esc(n)+'"><span>'+esc(n)+'</span><small>'+(d.c?String(d.c).split(' // ').map(pips).join(' / '):tipo(d.t||''))+'</small></button>'}).join('')+'</div>'}
  var d=$('#dlg');d.innerHTML='<div class="hoja arma"><h2>Cambiar cartas del banquillo</h2><p class="nota">Toca una carta para pasarla al otro lado. Las tierras básicas son libres.</p><div class="dos"><section><h3>Mazo: '+A.c.length+' cartas</h3>'+lista(A.c,'c')+'<div class="bas">'+BAS.map(function(b){return '<div><span>'+b+'</span><button data-arma="-" data-n="'+b+'" aria-label="Quitar '+b+'">−</button><b>'+A.c.filter(function(x){return x===b}).length+'</b><button data-arma="+" data-n="'+b+'" aria-label="Agregar '+b+'">+</button></div>'}).join('')+'</div></section><section><h3>Banquillo: '+A.s.length+'</h3>'+lista(A.s,'s')+'</section></div><div class="fila fin"><button class="pri" data-arma="ok">Guardar este mazo</button><button data-x="cerrar">Cancelar</button></div></div>';d.hidden=false}
function tocaArma(b){var A=U.arma,k=b.dataset.arma,n=b.dataset.n,i;if(!A)return;
  if(k==='ok'){if(A.c.length<40&&A.c.length<(V.seats[yo].mia||[]).length)return toast('El mazo necesita al menos 40 cartas y tiene '+A.c.length);var e=haz({t:'armar',c:A.c});if(!e){cierraDlg();toast('Mazo listo para la siguiente partida: '+A.c.length+' cartas')}return}
  if(k==='c'||k==='s'){var de=k==='c'?A.c:A.s,a=k==='c'?A.s:A.c;i=de.indexOf(n);if(i>=0){de.splice(i,1);a.push(n)}}
  if(k==='+')A.c.push(n);if(k==='-'){i=A.c.indexOf(n);if(i>=0)A.c.splice(i,1)}
  var sc=[].map.call(document.querySelectorAll('#dlg .lista'),function(x){return x.scrollTop});banquillo();[].forEach.call(document.querySelectorAll('#dlg .lista'),function(x,j){x.scrollTop=sc[j]})}
function sigue(){calla();U.sel=[];U.atq=U.bloq=U.apunta=null;U.el=[];U.fondo=true;if(haz({t:'siguiente'}))return;if(red&&!red.anf)return;if(S.modo==='claude')manoClaude();previos=[];guarda();pinta()}
function muertos(){return V.seats[1]&&!V.fin?V.seats.map(function(q){return q.life<=0||!!q.sinmazo}):[]}
function marcador(){var s=V.serie;return s?s.g[yo]+' a '+s.g[1-yo]:''}
function salir(){dialogo('¿Salir de esta partida?',[['Seguir jugando',function(){}],['Salir',function(){if(rival)rival.olvida();if(ctl)ctl.abort();if(red)red.cierra();red=null;rival=null;S=V=null;pone(K,null);prep()}]])}
function registro(){var a=V.fin&&serieLista()&&S&&S.ia?S.ia.plan.map(function(p){return 'T'+p.n+': '+p.x}).join('\n'):'';return 'Mesa Cubonoventas\n'+V.seats.map(function(q){return q.name+': '+q.mazo+', '+q.life+' de vida'}).join('\n')+(S&&S.secreto&&V.fin&&serieLista()?'\nMazo de Claude: '+S.secreto:'')+'\n\n'+V.log.map(function(l){return (l.s==null?'':V.seats[l.s].name+' ')+l.x}).join('\n')+(a?'\n\nLo que pensaba Claude:\n'+a:'')}
function copia(){var t=registro();navigator.clipboard.writeText(t).then(function(){toast('Registro copiado')},function(){var d=$('#dlg');d.innerHTML='<div class="hoja"><h2>Copia el registro</h2><textarea rows="14" readonly></textarea><div class="fila fin"><button class="pri" data-x="cerrar">Cerrar</button></div></div>';$('textarea',d).value=t;d.hidden=false;$('textarea',d).select()})}

/* ---------- eventos ---------- */
function toca(id){ // clic simple
  var c=V.cards[id],w=c&&M.donde(V,id);
  if(pregunta())return escoge(id);if(!w)return;
  if(U.apunta){var a=U.apunta;U.apunta=null;a.cb(id);pinta();return}
  if(!V.seats[yo].listo){if(w.z==='hand'){var i=U.sel.indexOf(id);if(i>=0)U.sel.splice(i,1);else U.sel.push(id);pinta()}return}
  if(!$('#dlg').hidden)return abreMenu(id);
  if(U.atq){if(w.z==='field'&&w.s===yo){var k=U.atq.indexOf(id),e=M.puedeAtacar(V,id);if(k>=0)U.atq.splice(k,1);else if(e)return toast(e);else U.atq.push(id);pinta()}return}
  if(V.decl==='blq'&&V.turn!==yo&&w.z==='field'&&!V.stack.length){
    var at=V.seats[1-yo].field.filter(function(x){return V.cards[x].atk&&!M.puedeBloquear(V,U.bloq||id,x)});
    if(w.s===yo&&M.criatura(c)&&(c.blk||U.bloq===id||at.length)){if(c.blk)return haz({t:'desbloquear',id:id});if(U.bloq===id)U.bloq=null;else if(at.length===1&&V.seats[1-yo].field.filter(function(x){return V.cards[x].atk}).length===1)return haz({t:'bloquear',id:id,a:at[0]});else U.bloq=id;return pinta()}
    if(U.bloq&&c.atk){var b=U.bloq;U.bloq=null;haz({t:'bloquear',id:b,a:id});return pinta()}}
  if(w.z==='field'&&w.s===yo&&M.tierra(c)&&!M.criatura(c)&&!c.tap&&M.mn(V,id)&&!M.habs(V,id).length){var m=M.mn(V,id);if(m.length===1&&m[0].length===1)return haz({t:'girar_mana',id:id,k:m[0]})}
  abreMenu(id)}
var pos=[0,0];
function abreMenu(id){if(pregunta()||!M.donde(V,id))return;menuDe(null,M.nom(V.cards[id]),opciones(id),pos[0],pos[1]);U.mt=Date.now()}
function bajo(e){return document.elementsFromPoint(e.clientX,e.clientY).filter(function(x){return !x.closest('#flechas')})[0]}
var dr=null,largo=null,sinClic=0;
document.addEventListener('pointerdown',function(e){
  pos=[e.clientX,e.clientY];if(!e.target.closest('#menu'))$('#menu').hidden=true;var el=e.target.closest('.ca[data-id],.hab[data-id]'),mz=e.target.closest('.m-lib[data-drop]');
  if(el&&!e.button&&V&&!U.apunta&&V.seats[yo].listo&&e.target.closest('.pun')){pos=[e.clientX,e.clientY];dr={id:el.dataset.id,pun:1,el:el,x:e.clientX,y:e.clientY};return}
  if(mz&&!e.button&&V){dr={mazo:1,el:mz,x:e.clientX,y:e.clientY,on:false};return}
  if(el&&e.button===2&&V){var r=el.getBoundingClientRect();dr={id:el.dataset.id,der:1,el:el,x:e.clientX,y:e.clientY,x0:r.left+r.width/2,y0:r.top+r.height/2,on:false};return}
  if(!el||e.button||el.classList.contains('hab'))return;
  dr={id:el.dataset.id,el:el,x:e.clientX,y:e.clientY,on:false};clearTimeout(largo);if(e.pointerType!=='mouse')largo=setTimeout(function(){if(dr&&!dr.on){var i=dr.id;dr=null;zoom(i);if(!U.apunta)abreMenu(i)}},480)});
document.addEventListener('pointermove',function(e){
  if(!dr||dr.pun)return;if(dr.der){if(!dr.on&&Math.hypot(e.clientX-dr.x,e.clientY-dr.y)<8)return;dr.on=true;dr.px=e.clientX;dr.py=e.clientY;flechas();return}
  if(!dr.on){if(Math.hypot(e.clientX-dr.x,e.clientY-dr.y)<8||U.apunta||pregunta()||!$('#dlg').hidden)return;dr.on=true;clearTimeout(largo);if(dr.mazo){dr.g=document.createElement('div');dr.g.className='ca cX';dr.g.textContent='Carta de arriba'}else dr.g=dr.el.cloneNode(true);dr.g.classList.add('fant');dr.g.style.setProperty('--cw',Math.min(dr.el.offsetWidth,90)+'px');document.body.appendChild(dr.g)}
  dr.g.style.left=e.clientX-35+'px';dr.g.style.top=e.clientY-40+'px';var o=bajo(e),t=o&&o.closest('[data-drop]');if(dr.t!==t){if(dr.t)dr.t.classList.remove('sobre');if(t)t.classList.add('sobre');dr.t=t}});
document.addEventListener('pointerup',function(e){
  clearTimeout(largo);var d=dr;dr=null;if(!d)return;if(d.pun){if(V&&V.cards[d.id]){abreMenu(d.id);sinClic=Date.now()}return}
  if(d.der){if(!V||!V.cards[d.id]){flechas();return}if(!d.on){pos=[e.clientX,e.clientY];if(!U.apunta&&V.seats[yo].listo)abreMenu(d.id);return}
    var o0=bajo(e),t0=o0&&(o0.closest('.ca[data-id],.hab[data-id]')),j0=o0&&o0.closest('.colu');if(t0)haz({t:'flecha',id:d.id,a:t0.dataset.id});else if(j0)haz({t:'flecha',id:d.id,a:'s'+j0.dataset.jug});else flechas();return}
  if(d.mazo){if(!d.on)return;d.g.remove();sinClic=Date.now();if(!d.t||!V.seats[yo].listo)return;d.t.classList.remove('sobre');var zz=d.t.dataset.drop;if(zz==='hand')return haz({t:'robar',n:1});if(zz==='campo'+yo)zz='field';if(['field','grave','exile'].indexOf(zz)>=0)haz({t:'de_arriba',a:zz,n:1});return}if(!d.on){if(document.contains(d.el))toca(d.id);return}d.g.remove();if(d.t)d.t.classList.remove('sobre');if(!d.t||!V||!V.cards[d.id])return;
  var z=d.t.dataset.drop,w=M.donde(V,d.id),c=V.cards[d.id];if(!V.seats[yo].listo)return;
  if(/^campo/.test(z)){var s=+z.slice(5);if(w.z==='hand'&&s===yo&&w.s===yo)return lanza(d.id);if(w.z==='grave'&&s===yo&&w.s===yo&&M.dat(c).fb)return lanza(d.id,'fb');if(w.z==='field'&&w.s===s){var o=bajo(e),q=o&&o.closest('.ca[data-id]');if(q&&q.dataset.id!==d.id&&/Aura/.test(M.dat(c).t))haz({t:'adjuntar',id:d.id,a:q.dataset.id});return}return haz({t:'mover',id:d.id,a:'field',s:s})}
  if(z==='stack')return w.z==='stack'||lanza(d.id);if(z===w.z)return;haz({t:'mover',id:d.id,a:z,pos:0})});
document.addEventListener('pointercancel',function(){clearTimeout(largo);if(dr&&dr.g)dr.g.remove();dr=null});
document.addEventListener('contextmenu',function(e){if(V&&!e.target.closest('input,textarea,a'))e.preventDefault();var mn=e.target.closest('[data-mana]');if(mn&&!mn.disabled)return haz({t:'pool',k:mn.dataset.mana,d:-1});var zo=e.target.closest('[data-z]');if(zo&&V){var q=zo.dataset.z.split(',');verZona(q[0],+q[1])}});
document.addEventListener('mouseover',function(e){var el=e.target.closest&&e.target.closest('.ca[data-id]');if(el&&V&&!dr)zoom(el.dataset.id)});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){$('#menu').hidden=true;cierraDlg();if(U.apunta||U.atq||U.bloq){U.apunta=U.bloq=null;if(U.atq)U.atq=[];if(V)pinta()}return}
  if(e.key==='Enter'&&e.target.id==='num'){e.preventDefault();var bl=$('[data-b=listo]');if(bl)bl.click();return}
  // Barra espaciadora: lo mismo que el botón principal cuando se trata de pasar o avanzar
  if(e.key===' '&&e.target.closest&&e.target.closest('#menu')){e.preventDefault();return} // en el menú se elige con Enter
  if(e.key===' '&&V&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target.closest&&e.target.closest('input,textarea,select,a,#dlg,.elegir'))){e.preventDefault();var be=$('.medio [data-esp]');
    if(e.repeat||!be||!$('#menu').hidden||!$('#dlg').hidden||Date.now()-(U.te||0)<250)return;be.click();return}
  var el=e.target.closest&&e.target.closest('.ca[data-id]');if(el&&e.key==='Enter'){e.preventDefault();var r=el.getBoundingClientRect();pos=[r.left+20,r.bottom];if(e.shiftKey)abreMenu(el.dataset.id);else toca(el.dataset.id);return}
  if((e.ctrlKey||e.metaKey)&&e.key==='z'&&V&&!/INPUT|TEXTAREA/.test(e.target.tagName)){e.preventDefault();deshace()}});
$('#menu').addEventListener('click',function(e){var b=e.target.closest('[data-o]');if(!b)return;var m=$('#menu'),o=m.ops[+b.dataset.o];
  if(e.detail&&Date.now()-(U.mt||0)<300){if(!m.ops[0]||m.ops[0][2]!=='va ya')return;o=m.ops[0]} // doble clic: juega la carta, nunca otra opción que quedó bajo el cursor
  m.hidden=true;cierraDlg();o[1]()});
$('#dlg').addEventListener('click',function(e){var ar=e.target.closest('[data-arma]');if(ar)return tocaArma(ar);var d=$('#dlg'),b=e.target.closest('[data-o]');if(b){var o=d.ops[+b.dataset.o];cierraDlg();o[1]();return}if(e.target.closest('[data-x]')||e.target===d)cierraDlg()});
['dragover','drop'].forEach(function(n){document.addEventListener(n,function(e){if(!e.dataTransfer||[].indexOf.call(e.dataTransfer.types,'Files')<0)return;e.preventDefault();if(n==='drop'&&$('#suelta'))sube(e.dataTransfer.files)})});
app.addEventListener('submit',function(e){e.preventDefault();if(e.target.className==='hablar'){var i=$('#dice'),x=i.value;i.value='';habla(x)}});
app.addEventListener('click',function(e){
  var b=e.target.closest('button');
  if(U.apunta&&!b&&e.target.closest('[data-jug]')&&!e.target.closest('.mones')){var a=U.apunta;U.apunta=null;a.cb('s'+e.target.closest('[data-jug]').dataset.jug);pinta();return}
  if(!b&&pregunta()&&e.target.closest('[data-jug]'))return escoge('s'+e.target.closest('[data-jug]').dataset.jug);
  if(!b)return;
  if(b.dataset.p==='enlace'){navigator.clipboard.writeText($('#enl').value).then(function(){toast('Enlace copiado')},function(){$('#enl').select()});return}
  if(b.dataset.p==='salir'){red.cierra();red=null;S=V=null;return prep()}
  if(!V&&(b.dataset.m||b.dataset.mz||b.dataset.su||b.dataset.p))return clicPrep(b);
  if(b.dataset.par)return cambiaParada(b.dataset.par);
  if(b.dataset.e)return vaEtapa(b.dataset.e);
  if(pregunta()&&(b.dataset.v||b.dataset.mana||b.dataset.z)){var jj=b.closest('[data-jug]');if(jj&&U.op['s'+jj.dataset.jug]&&!b.dataset.mana)return escoge('s'+jj.dataset.jug);if(b.dataset.v||b.dataset.mana)return toast('Primero contesta: '+pregunta().txt)}
  if(b.dataset.v){var q=b.dataset.v.split(',');return haz({t:'vida',s:+q[0],d:+q[1]})}
  if(b.dataset.mana)return haz({t:'pool',k:b.dataset.mana,d:1});
  if(b.dataset.z){if(Date.now()-sinClic<300)return;q=b.dataset.z.split(',');return verZona(q[0],+q[1])}
  var w=S&&S.ia&&S.ia.wait,top=V&&V.stack[V.stack.length-1];
  var kb=b.dataset.b||'',pr=pregunta();
  if(pr&&/^op\d+$/.test(kb))return contesta(+kb.slice(2));if(pr&&/^jug[01]$/.test(kb))return escoge('s'+kb[3]);
  if(pr&&/^r[mp]\d+$/.test(kb))return mueveDano(+kb.slice(2),kb[1]==='p'?1:-1);
  switch(kb){
  case 'listo':if(pr&&pr.tipo==='numero'&&(U.num<pr.min||U.num>pr.max))return toast('Tiene que ser entre '+pr.min+' y '+pr.max);if(pr&&pr.tipo==='reparto'&&pr.tr&&U.rep[U.rep.length-1]>0&&pr.let1.some(function(l,i){return U.rep[i]<l}))return toast('Con trample, primero cada bloqueador tiene que recibir daño letal');return pr&&contesta(pr.tipo==='numero'?U.num:pr.tipo==='reparto'?U.rep:U.el);case 'ninguna':return contesta([]);case 'cancela':return haz({t:'cancela'});case 'tapa':U.tapa=!U.tapa;return pinta();
  case 'menos':case 'mas1':U.num=Math.max(pr.min,Math.min(pr.max,U.num+(kb==='menos'?-1:1)));return pinta();
  case 'keep':var m=V.seats[yo].mull;if(U.sel.length!==m)return toast(m?'Elige '+m+' carta(s) para el fondo':'Quita la selección de las cartas');var ids=U.sel;U.sel=[];haz({t:'quedarse',ids:ids});return;
  case 'mull':U.sel=[];return haz({t:'mulligan'});
  case 'ok':return rival.reintenta();case 'corta':if(ctl)ctl.abort();return rival.corta();case 'termina':return rival.termina();
  case 'sinobj':a=U.apunta;U.apunta=null;a.cb(null);return pinta();case 'noapunta':U.apunta=null;return pinta();
  case 'novis':U.vis=[];return pinta();case 'pasa':return haz({t:'pasa'});case 'pasar':return finDeTurno();case 'todos':U.atq=atacantes();return pinta();
  case 'atacar':ids=U.atq||[];if(!haz({t:'atacar',ids:ids}))U.atq=null;return;
  case 'blqok':U.bloq=null;return haz({t:'bloqueos_listos'});
  case 'rendir':return rendir();case 'sig':return sigue();case 'banq':U.arma=null;return banquillo();case 'cierra':var mz=muertos();calla();return haz({t:'terminar',g:mz[0]&&mz[1]?null:mz[0]?1:0});case 'sigo':return haz({t:'seguir'});
  case 'finmirar':return haz({t:'fin_mirar'});case 'mas':return mas(b);case 'dado':return dado(b);case 'lado':U.lado=!U.lado;return pinta();case 'deshacer':return deshace();
  case 'copiar':return copia();case 'nueva':return salir()}});
function fichas(el){var F=[['Goblin','1/1','R'],['Soldier','1/1','W'],['Saproling','1/1','G'],['Squirrel','1/1','G'],['Elephant','3/3','G'],['Beast','4/4','G'],['Wurm','6/6','G'],['Bird','1/1','W',['flying']],['Spirit','1/1','W',['flying']],['Pegasus','1/1','W',['flying']],['Angel','4/4','W',['flying']],['Goblin Soldier','1/1','RW'],['Bird','4/4','R',['flying']],['Zombie','2/2','B'],['Rat','1/1','B'],['Thrull','0/1','B'],['Serf','0/1','B'],['Snake','1/1','B',['deathtouch']]];
  menuDe(el,'Crear ficha',F.map(function(f){return [f[0]+' '+f[1]+(f[3]?' '+f[3]:''),function(){haz({t:'ficha',nombre:f[0],pt:f[1],color:f[2],kw:f[3],n:1})}]}).concat([['Otra…',function(){pideTxt('Nombre, F/R, color, cantidad','Minion, 5/5, B, 1',function(v){var q=v.split(',').map(function(x){return x.trim()});haz({t:'ficha',nombre:q[0],pt:q[1],color:q[2],n:q[3]||1})})}]]),pos[0],pos[1])}
addEventListener('resize',function(){if(V){[].forEach.call(app.querySelectorAll('.campo'),function(e){e.style.removeProperty('--cw')});medidas();ajusta();flechas()}});document.addEventListener('scroll',function(){if(V)flechas()},true);

/* ---------- flechas ---------- */
function centro(x){var e=/^s[01]$/.test(x)?$('.colu[data-jug="'+x[1]+'"] .vida'):$('.campo .ca[data-id="'+x+'"],.pila [data-id="'+x+'"]');if(!e&&V.cards[x]){var w=M.donde(V,x);if(w&&w.z==='grave')e=$('[data-z="grave,'+w.s+'"]')}
  if(!e)return null;var r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}
function trazo(a,b,cl,dat){var d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/d,uy=(b[1]-a[1])/d,k=Math.min(60,d*.18),mx=(a[0]+b[0])/2-uy*k,my=(a[1]+b[1])/2+ux*k,q=Math.atan2(b[1]-my,b[0]-mx),t=20,p=function(z){return (b[0]-t*Math.cos(q+z))+','+(b[1]-t*Math.sin(q+z))};
  return '<g class="'+cl+'" '+(dat||'')+'><path class="ancha" d="M'+a+'Q'+mx+','+my+' '+b+'"/><path class="linea" d="M'+a+'Q'+mx+','+my+' '+b+'"/><polygon points="'+b+' '+p(.5)+' '+p(-.5)+'"/>'+(dat?'<g class="x"><circle cx="'+(.49*a[0]+.42*mx+.09*b[0])+'" cy="'+(.49*a[1]+.42*my+.09*b[1])+'" r="11"/><text x="'+(.49*a[0]+.42*mx+.09*b[0])+'" y="'+(.49*a[1]+.42*my+.09*b[1]+5)+'">×</text></g>':'')+'</g>'}
function flechas(){var g=$('#flechas'),h='',ya={};if(!V){g.innerHTML='';return}
  function una(de,a,s,x){var k=de+'>'+a;if(ya[k])return;ya[k]=1;var p=centro(de),q=centro(a);if(p&&q)h+=trazo(p,q,s===yo?'mia':'suya',x?'data-fl="'+esc(k)+'"':'')}
  (V.fl||[]).forEach(function(f){una(f.de,f.a,f.s,1)});V.stack.forEach(function(x){(V.cards[x].tg||[]).forEach(function(t){una(x,t,V.cards[x].ctl)})});
  V.seats.forEach(function(Q,s){Q.field.forEach(function(x){if(V.cards[x].blk)una(x,V.cards[x].blk,s,s===yo&&V.decl==='blq')})});
  if(dr&&dr.der&&dr.on)h+=trazo([dr.x0,dr.y0],[dr.px,dr.py],'mia nueva');g.innerHTML=h}
$('#flechas').addEventListener('click',function(e){if(!e.target.closest('.x'))return;var g=e.target.closest('[data-fl]');var k=g.dataset.fl.split('>');if(V.cards[k[0]]&&V.cards[k[0]].blk===k[1])return;haz({t:'sin_flecha',id:k[0],a:k[1]})});

/* ---------- con otra persona ---------- */
function abreRed(cod,anf){
  rival=null;V=null;yo=anf?0:1;var mb=conBanquillo(P.mio),mz=P.mio&&{n:P.mio.n,c:P.mio.c,l:P.mio.l,side:mb.side||[]},al=String(P.alias||lee('cubonoventas-mesa-alias')||(anf?'Anfitrión':'Invitado')).slice(0,20),uid=lee('cubonoventas-mesa-uid')||Math.random().toString(36).slice(2);pone('cubonoventas-mesa-uid',uid);
  red=window.MesaRed(cod,anf,{estado:function(x){redTxt=x;pinta()},
    abre:function(){if(!anf)red.manda({t:'hola',uid:uid,n:al,m:mz})},
    llega:function(m){
      if(anf){
        if(m.t==='hola'){if(S){if(S.uid!==m.uid){red.manda({t:'llena'});return}guarda();return pinta()}var o=limpiaMazo(m.m);if(!o)return red.manda({t:'err',x:'Tu mazo no se pudo leer'});
          S=M.nueva({modo:'amigo',nombres:[al,String(m.n||'Invitado').slice(0,20)],mazos:[mz,o]});S.uid=String(m.uid).slice(0,40);misParadas(S.seats[0]);previos=[];guarda();return pinta()}
        if(!S)return;
        if(m.t==='act'){previos.push(JSON.stringify(S));if(previos.length>40)previos.shift();var e;try{e=M.act(S,1,m.a)}catch(x){e='Acción inválida';S=JSON.parse(previos[previos.length-1])}if(e)red.manda({t:'err',x:e});guarda();return pinta()}
        if(m.t==='deshacer'&&previos.length){S=JSON.parse(previos.pop());M.anota(S,1,'deshizo la última acción');guarda();pinta()}
      }else{if(m.t==='vista'){var pv=!V;V=m.V;if(pv){var gp=lee(KP),Pv=V.seats[1].par||{};if(gp)Object.keys(Object.assign({},gp,Pv)).forEach(function(k){if(!!gp[k]!==!!Pv[k])red.manda({t:'act',a:{t:'parada',k:k,v:!!gp[k]}})})}return pinta()}if(m.t==='err')toast(String(m.x).slice(0,200));if(m.t==='llena'){redTxt='Esa mesa ya tiene dos jugadores.';red.cierra();espera()}}}});
  pinta()}

/* ---------- partida ---------- */
if(window.indexedDB)traeImg();
window.MESA_PRUEBA={S:function(){return S},V:function(){return V},pon:function(s){S=s;guarda();pinta()}};
prep();
if(ESTATICA){var hm=/#mesa=([A-Za-z0-9]{5})/.exec(location.hash);if(hm){P.modo='amigo';P.cod=hm[1].toUpperCase();prep()}}
else{window.claude.use('sample').then(function(x){sample=x;if(!x&&!V)toast('Esta vista no permite que juegue Claude. Ábrela en claude.ai.')});window.claude.use('db').then(function(x){db=x;if(!x)return;if(V)pinta();var g=S?{S:S}:lee(K);if(g&&g.S){respalda(g.S);if(!S)pone(K,g)}})}
})();
