/* Mesa Cubonoventas: interfaz. */
(function(){
'use strict';
var M=window.Mesa,I=window.MesaIA,ESTATICA=!(window.claude&&window.claude.use),K='cubonoventas-partida-v1',KS='cubonoventas-mazos-v1';
var $=function(s,e){return (e||document).querySelector(s)},app=$('#app');
var S=null,V=null,yo=0,red=null,redTxt='',previos=[],sample=null,db=null,rival=null,modelo='default';
var U={sel:[],apunta:null,atq:null,bloq:null,zoom:null,lado:false,okFin:false,guardada:false};
var P={modo:ESTATICA?'amigo':'claude',mio:null,suyo:'mesa',alias:'',cod:'',busca:''};
function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
function lee(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
function pone(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var tt;function toast(x){var t=$('#toast');t.textContent=x;t.hidden=false;clearTimeout(tt);tt=setTimeout(function(){t.hidden=true},4200)}
function cruza(c){return 'https://scryfall.com/search?q='+encodeURIComponent('!"'+c+'"')}

/* ---------- mazos ---------- */
function simulador(){return (lee(KS)||[]).filter(function(r){return r&&Array.isArray(r.mazo)}).map(function(r){var b=r.basicas||{};
  return {n:r.nombre||'Mazo',c:r.mazo,l:{Plains:+b.W||0,Island:+b.U||0,Swamp:+b.B||0,Mountain:+b.R||0,Forest:+b.G||0},s:r.semilla||0,de:'guardado en este navegador'}})}
var pegados=[],extra=[],pools={};
// ¿De qué draft viene esta lista? El pool que contiene todas sus cartas (mazo y banquillo).
function deQueDraft(c){var n=c.map(function(x){return typeof x==='number'?M.CARTAS[x].n:x}),todos=Object.assign({},window.DRAFT_POOLS,pools),r=[];
  for(var s in todos){var p={};todos[s].forEach(function(x){p[typeof x==='number'?M.CARTAS[x].n:x]=1});if(n.every(function(x){return p[x]}))r.push(+s)}return r.length===1?r[0]:0}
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
  var c=m.c.slice(0,100).filter(function(x){return typeof x==='string'||Number.isInteger(x)&&M.CARTAS[x]}).map(function(x){return typeof x==='string'?x.slice(0,50):x});return {n:String(m.n||'Mazo').slice(0,60),c:c,l:l}}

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
  var h='<main class="prep"><h1>Mesa Cubonoventas</h1><p class="bajada">Juega tus mazos carta por carta. La mesa es manual: tú robas, giras, atacas y resuelves los efectos, y ella lleva la cuenta.</p>';
  if(g&&g.S)h+='<p><button class="pri" data-p="seguir">Seguir la partida guardada (turno '+esc(g.S.tn)+')</button></p>';
  h+='<div class="modos" role="group" aria-label="Rival">'+(ESTATICA?'':'<button data-m="claude">Contra Claude</button>')+(ESTATICA?'<button data-m="amigo">Con otra persona</button>':'')+'<button data-m="solo">Solo, sin rival</button></div>';
  h+='<div class="dos"><section class="caja"><h2>Tu mazo</h2><div class="suelta" id="suelta"><label class="boton" for="arch">Subir mazo .txt</label><input type="file" id="arch" accept=".txt,text/plain" multiple><span>'+(P.mio&&P.mio.de==='pegado'?'<b>'+esc(P.mio.n)+'</b>, '+(P.mio.s?'del draft '+esc(P.mio.s):'draft no reconocido'):ESTATICA?'O arrástralo aquí.':'O arrástralo aquí. Reconozco de qué draft es y te siento contra un bot de esa mesa.')+'</span></div><input id="busca" type="search" placeholder="Buscar mazo" aria-label="Buscar mazo" value="'+esc(P.busca)+'"><div class="lista" id="l1">'+vis.map(function(x){return '<button data-mz="'+x[1]+'" class="'+(P.mio===x[0]||P.mio&&P.mio.n===x[0].n&&P.mio.s===x[0].s&&P.mio.b===x[0].b&&P.mio.de===x[0].de?'on':'')+'"><span>'+esc(x[0].n)+'</span><small>'+esc(x[0].de||'')+'</small></button>'}).join('')+'</div>'+
    '<label for="pega">O pega la lista o el historial del draft</label><textarea id="pega" rows="3" placeholder="1 Lightning Bolt"></textarea><div class="fila"><button data-p="pega">Agregar</button></div></section>';
  h+='<section class="caja"><h2>'+(am?'La otra persona':P.modo==='solo'?'Probar solo':'Mazo de Claude')+'</h2>';
  if(P.modo==='claude'){
    h+='<label class="opc"><input type="radio" name="su" value="mesa" '+(P.suyo==='mesa'?'checked':'')+(mesa.length?'':' disabled')+'>Sorpresa, de la misma mesa de tu draft'+(mesa.length?' ('+mesa.length+' bots)':' (este mazo no trae draft)')+'</label><label class="opc"><input type="radio" name="su" value="azar" '+(P.suyo==='azar'?'checked':'')+'>Sorpresa, de cualquier draft</label><label class="opc"><input type="radio" name="su" value="elige" '+(P.suyo==='elige'?'checked':'')+'>Elegir yo</label>';
    if(P.suyo==='elige'){var ori=mesa.length?mesa:bots().slice(0,120);h+='<div class="lista">'+ori.map(function(m){return '<button data-su="'+bots().indexOf(m)+'" class="'+(P.suM===m?'on':'')+'"><span>'+esc(m.n)+'</span><small>bot '+esc(m.b)+'</small></button>'}).join('')+'</div>'}
    h+='<label for="modelo">Cuánto piensa Claude</label><select id="modelo"><option value="default">Normal</option><option value="complex">Más profundo, más lento y gasta más de tu plan</option></select>'+
      '<label for="atento">Cuándo puede responderte</label><select id="atento"><option value="todo">Se detiene siempre, tenga o no respuesta</option><option value="nunca">Solo si le escribo (más rápido)</option></select>'+
      '<p class="nota">Claude ve su mano y lo que está a la vista. Tu mano y el orden de los mazos no se le envían. Cada jugada suya usa tu plan de Claude.</p>'}
  else if(am){h+='<label for="alias">Tu nombre</label><input id="alias" maxlength="20" value="'+esc(P.alias||lee('cubonoventas-mesa-alias')||'')+'"><label for="cod">Código de la mesa (déjalo vacío para crear una)</label><input id="cod" maxlength="5" autocapitalize="characters" value="'+esc(P.cod)+'"><p class="nota">No hacen falta cuentas. Quien crea la mesa le pasa el enlace a la otra persona y deja su pestaña abierta.</p>'}
  else h+='<p>Robas, juegas tierras y haces tu curva sin nadie al frente. Sirve para ver manos iniciales y cómo se comporta la base de maná.</p>';
  if(!am)h+='<label for="alias">Tu nombre</label><input id="alias" maxlength="20" placeholder="Jugador" value="'+esc(P.alias||lee('cubonoventas-mesa-alias')||'')+'"><label for="parte">Parte</label><select id="parte"><option value="">'+(P.modo==='claude'?'Tirar un dado':'Yo')+'</option>'+(P.modo==='claude'?'<option value="0">Yo</option><option value="1">Claude</option>':'')+'</select>';
  h+='<div class="fila fin"><button class="pri" data-p="empezar">'+(am?'Abrir la mesa':'Repartir')+'</button></div></section></div>';
  h+='<section class="caja propias"><div><h2>Imágenes de las cartas</h2><p class="nota">'+(nImg?'Tienes '+nImg+' cartas con imagen en este navegador.':'Si ya tienes las imágenes en tu computador, cárgalas aquí. Cada archivo debe llamarse como la carta. Se quedan en este navegador y no se suben a ninguna parte.')+'</p></div><div class="fila"><label class="boton" for="imgcar">Elegir carpeta</label><input type="file" id="imgcar" webkitdirectory multiple><label class="boton" for="imgarc">Elegir archivos</label><input type="file" id="imgarc" accept="image/*" multiple>'+(nImg?'<button data-p="sinimg">Quitarlas</button>':'')+'</div></section>';
  h+='<p class="nota">'+(ESTATICA?'Para jugar contra Claude hay que abrir la mesa en claude.ai. ':'Para jugar con otra persona sin cuentas, usen la <a href="https://pviollier.github.io/cubonoventas/mesa/">mesa pública</a>. ')+'Las cartas llevan una nota breve; el texto oficial está en el enlace a Scryfall de cada una.'+(ESTATICA?'':' Tus partidas y lo que escribes en ellas se guardan en esta página para que Claude pueda leerlas desde el proyecto.')+'</p></main>';
  app.innerHTML=h;[].forEach.call(app.querySelectorAll('[data-m]'),function(b){b.className=b.dataset.m===P.modo?'on':''});
  if($('#modelo'))$('#modelo').value=modelo;var on=$('#l1 .on');if(on)$('#l1').scrollTop=on.offsetTop-$('#l1').offsetTop-80}
app.addEventListener('input',function(e){if(e.target.id==='busca'){P.busca=e.target.value;prep();var b=$('#busca');b.focus();b.setSelectionRange(99,99)}if(e.target.id==='alias')P.alias=e.target.value;if(e.target.id==='cod')P.cod=e.target.value;if(e.target.id==='modelo')modelo=e.target.value});
app.addEventListener('change',function(e){if(e.target.id==='arch')return sube(e.target.files);if(e.target.id==='imgcar'||e.target.id==='imgarc')return cargaImg(e.target.files);if(e.target.name==='su'){P.suyo=e.target.value;prep()}});
function clicPrep(b){
  if(b.dataset.m){P.modo=b.dataset.m;return prep()}
  if(b.dataset.mz){P.mio=mios()[+b.dataset.mz];return prep()}
  if(b.dataset.su){P.suM=bots()[+b.dataset.su];return prep()}
  if(b.dataset.p==='sinimg')return borraImg();
  if(b.dataset.p==='pega'){var r=pega($('#pega').value);if(r.e)return toast(r.e);if(r.m){pegados.unshift(r.m);P.mio=mios()[0];if(r.m.s)P.suyo='mesa'}toast(r.m&&r.m.s?'Mazo del draft '+r.m.s:r.x);return prep()}
  if(b.dataset.p==='seguir'){var g=lee(K);S=g.S;yo=0;if(S.modo==='amigo')return abreRed(g.cod,true);if(S.modo==='claude'&&!armaRival())return;pinta();return}
  if(b.dataset.p==='empezar'){
    if(!P.mio)return toast('Elige un mazo');
    if(P.modo==='amigo'){pone('cubonoventas-mesa-alias',P.alias);var c=P.cod.toUpperCase().replace(/[^A-Z0-9]/g,'');if(c)return abreRed(c,false);c='';while(c.length<5)c+='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)];S=null;return abreRed(c,true)}
    var yoN=($('#alias').value.trim()||'Jugador').slice(0,20);pone('cubonoventas-mesa-alias',yoN);var pr=$('#parte').value,sig=P.modo==='claude';
    if(sig&&!sample)return toast('Claude no está disponible en esta vista. Abre la página en claude.ai con tu cuenta.');
    var mesa=bots().filter(function(x){return P.mio.s&&x.s===P.mio.s}),pool=P.suyo==='mesa'&&mesa.length?mesa:bots(),su=P.suyo==='elige'&&P.suM||pool[Math.floor(Math.random()*pool.length)];
    S=M.nueva({modo:P.modo,nombres:sig?[yoN,'Claude']:[yoN],mazos:sig?[P.mio,su]:[P.mio],primero:sig?(pr===''?null:+pr):0});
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
    cambio:function(x){if(x==='vida')toast('Alguien quedó sin vida. Puedes terminar la partida.');guarda();pinta()},listo:function(x){setTimeout(trasRespuesta,0)}});return true}
function trasRespuesta(){if(!S)return;if(U.finTurno){U.finTurno=false;return pasa()}
  var t=S.stack[S.stack.length-1],c=S.cards[t];if(t&&c.ctl===0&&(c.habil?c.ef&&c.ef.length:c.fd||M.permanente(M.dat(c)))){M.act(S,0,{t:'resolver',id:t});if(rival)rival.toco();guarda()}pinta()}

/* ---------- acciones ---------- */
/* Copia privada de la partida en curso, para que Claude lea desde el proyecto lo que se escribió en la mesa. */
var relojDb=0;
function respalda(s){if(!db||!s||s.modo==='amigo')return;if(!s.pid)s.pid='curso'+Date.now();
  var reg=s.log.map(function(l){return 'T'+l.n+' '+(l.s==null?'':s.seats[l.s].name+(l.d?' dice: ':' '))+l.x}).join('\n');
  db.collection('partidas').doc(s.pid).set({fecha:new Date().toISOString(),estado:s.fin?'terminada':'en curso',gana:s.fin&&s.fin.g!=null?s.seats[s.fin.g].name:'',serie:s.serie?'partida '+s.serie.n+', '+s.serie.g.join(' a '):'',mio:s.seats[0].mazo,claude:s.secreto||'',modo:s.modo,turnos:s.tn,registro:reg.slice(-150000),plan:s.ia&&s.ia.plan?s.ia.plan.map(function(q){return 'T'+q.n+': '+q.x}).join('\n').slice(-40000):''}).catch(function(){})}
function guarda(){if(red&&!red.anf)return;if(!S)return;if(S.fin&&db&&!S.gua){S.gua=1;respalda(S)}if(db&&!relojDb)relojDb=setTimeout(function(){relojDb=0;if(S){respalda(S);pone(K,{S:S,cod:red&&red.cod})}},8000);pone(K,{S:S,cod:red&&red.cod});if(red)red.manda({t:'vista',V:M.vista(S,1)})}
function haz(a,callado){
  if(red&&!red.anf){red.manda({t:'act',a:a})||toast('Sin conexión con la mesa');return ''}
  if(rival&&rival.ocupado()&&a.t!=='decir'){toast('Espera a que Claude termine, o detenlo.');return 'ocupado'}
  previos.push(JSON.stringify(S));if(previos.length>40)previos.shift();
  var e=M.act(S,0,a);if(e){if(!callado)toast(e)}else if(rival&&a.t!=='decir')rival.toco();guarda();pinta();return e}
function deshace(){if(red&&!red.anf)return red.manda({t:'deshacer'});if(rival&&rival.ocupado())return toast('Espera a que Claude termine.');if(!previos.length)return toast('No hay nada que deshacer');S=JSON.parse(previos.pop());U.sel=[];U.atq=U.bloq=U.apunta=null;guarda();pinta()}
function apunta(txt,cb,op){U.apunta={x:txt,cb:cb,op:op||{}};pinta()}
function cierraDlg(){$('#dlg').hidden=true;$('#dlg').innerHTML=''}
function pideTxt(tit,val,cb){var d=$('#dlg');d.innerHTML='<form class="hoja" style="width:min(420px,100%)"><h2>'+esc(tit)+'</h2><input id="dtx" aria-label="'+esc(tit)+'" value="'+esc(val)+'"><div class="fila fin"><button class="pri">Listo</button><button type="button" data-x="cerrar">Cancelar</button></div></form>';d.hidden=false;var i=$('#dtx');i.focus();i.select();$('form',d).onsubmit=function(e){e.preventDefault();var v=i.value;cierraDlg();cb(v)}}
// girar solo lo justo: primero lo menos flexible, y los colores antes que el resto
function sugiere(id,coste,x){
  var libres=V.seats[yo].field.filter(function(q){var c=V.cards[q],d=M.dat(c);return d.mn&&!c.tap&&!c.fd&&!(M.criatura(c)&&c.sick)&&!(c.n==='Grim Monolith')&&q!==id});
  function flex(q){var c=V.cards[q],d=M.dat(c);return d.mn.join('').length*2+(M.criatura(c)?3:0)+(['Gemstone Mine','City of Brass','Phyrexian Lens'].indexOf(c.n)>=0?9:0)}
  libres.sort(function(a,b){return flex(a)-flex(b)});var ele=[],pips=M.simbolos(coste).filter(function(q){return 'WUBRG'.indexOf(q)>=0});
  pips.forEach(function(p){var q=libres.filter(function(z){return ele.indexOf(z)<0&&!M.dat(V.cards[z]).mc&&M.dat(V.cards[z]).mn[0].indexOf(p)>=0})[0];if(q)ele.push(q)});
  if(!M.pago(V,yo,ele,coste,x))return ele;
  for(var i=0;i<libres.length;i++){if(ele.indexOf(libres[i])>=0)continue;ele.push(libres[i]);if(!M.pago(V,yo,ele,coste,x)){for(var j=ele.length-1;j>=0;j--){var pr=ele.filter(function(_,k){return k!==j});if(!M.pago(V,yo,pr,coste,x))ele=pr}return ele}}
  return null}
function lanza(id,op){
  op=op||{};var c=V.cards[id],d=M.dat(c);if(!c)return;
  if(M.tierra(c)&&!op.fd)return haz({t:'mover',id:id,a:'field'});
  var coste=op.coste||(op.fd?'{3}':d.c||'');
  if(coste.indexOf(' // ')>0){var m=coste.split(' // ');return dialogo('¿Qué mitad lanzas?',m.map(function(q,i){return [d.n.split(' // ')[i]+' '+q,function(){lanza(id,Object.assign(op,{coste:q}))}]}))}
  if(/\{X\}/.test(coste)&&op.x==null)return pideTxt('¿Cuánto vale X?','1',function(v){op.x=Math.max(0,parseInt(v,10)||0);lanza(id,op)});
  function va(tg){
    if(!op.nopaga&&coste){var p=sugiere(id,coste,op.x);if(p&&(p.length||V.seats[yo].pool)){if(haz({t:'pagar',ids:p,coste:coste,x:op.x}))return}else if(!p)toast('No alcanza el maná sin girar: págalo a mano o corrige.')}
    if(haz({t:'mover',id:id,a:'stack',fd:!!op.fd,x:op.x,tg:tg}))return;
    if(red&&!red.anf||red)return;
    if(!(rival&&rival.consulta('responder','hechizo')))trasRespuesta()}
  if(d.tg&&!op.fd)apunta('Elige objetivo para '+d.n,function(q){va(q?[q]:null)},{sin:true});else va(null)}
function pasa(){
  var en=M.avisos(V,yo,'en');if(en.length&&!U.okFin){U.okFin=true;if(V.fase!=='end')haz({t:'fase',f:'end'});return dialogo('Al final del turno: '+en.join(', '),[['Ya está resuelto, pasar el turno',function(){U.okFin=true;pasa()}],['Volver a la mesa',function(){U.okFin=false}]])}
  U.okFin=false;if(V.seats[yo].handN>7&&!U.ok7)return dialogo('Tienes '+V.seats[yo].handN+' cartas: descarta hasta 7',[['Volver a la mesa',function(){}],['Pasar igual',function(){U.ok7=true;pasa()}]]);U.ok7=false;U.atq=null;
  if(haz({t:'pasar'}))return;if(rival&&S.turn===1)rival.turno()}
function finDeTurno(){if(rival&&!(S.op&&S.op.atento==='nunca')){if(V.fase!=='end'&&haz({t:'fase',f:'end'}))return;U.finTurno=true;if(!rival.consulta('final','final')){U.finTurno=false;pasa()}}else pasa()}
function dialogo(tit,ops){var d=$('#dlg');d.innerHTML='<div class="hoja" style="width:min(460px,100%)"><h2>'+esc(tit)+'</h2><div class="fila">'+ops.map(function(o,i){return '<button data-o="'+i+'" class="'+(i?'':'pri')+'">'+esc(o[0])+'</button>'}).join('')+'</div></div>';d.hidden=false;d.ops=ops}
function habla(x){
  if(!x.trim())return;if(/(^|\s)me rindo\b/i.test(x)&&!V.fin){haz({t:'decir',x:x});return rendir()}U.fondo=true;if(rival&&rival.ocupado())return toast('Claude está pensando; espera un momento.');
  var w=rival&&S.ia&&S.ia.wait;if(w&&w.t==='pregunta'){rival.ok(x);return}
  haz({t:'decir',x:x});if(rival&&!S.fin)rival.responde('pedido')}

/* ---------- dibujo ---------- */
function carta(id,cl){
  var c=V.cards[id];if(!c)return '';var d=M.dat(c),w=M.donde(V,id),f=M.criatura(c)||c.pt?M.fr(V,id):null,oc=c.fd&&c.n==='Boca abajo',k=d.k||'';
  var col=c.fd?'cX':k.length>1?'cM':k?'c'+k:/Land/.test(d.t)?'cL':'cA',ma=[];
  for(var q in c.cnt||{})ma.push(c.cnt[q]+' '+q);if(c.dmg)ma.push('daño '+c.dmg);if(c.regen)ma.push('regenera');if(c.x)ma.push('X='+c.x);if(c.nota)ma.push(c.nota);if(c.nunt)ma.push('no se endereza');(c.kw||[]).forEach(function(z){ma.push(z)});if(c.o!==w.s&&w.z==='field')ma.push('de '+V.seats[c.o].name);
  if(d.k===''&&d.mn&&/Land/.test(d.t)&&d.mn[0].length<5)k='';
  var im=!c.fd&&!c.tok&&IMG[c.copia||c.n];
  return '<div '+(im?'style="background-image:url('+im+')" ':'')+'class="ca '+(im?'foto ':'')+col+' '+(cl||'')+(U.sel.indexOf(id)>=0||U.bloq===id?' sel':'')+(c.atk||U.atq&&U.atq.indexOf(id)>=0?' atk':'')+(c.blk?' blk':'')+(w.z==='field'&&c.sick&&M.criatura(c)?' sick':'')+'" data-id="'+id+'" tabindex="0" role="button" aria-label="'+esc(oc?'Carta boca abajo':c.n)+(c.tap?', girada':'')+'"><span class="no">'+esc(oc?'Boca abajo':c.fd?'Boca abajo: '+c.n:c.copia||c.n)+'</span>'+
   (c.fd?'':'<span class="co">'+(d.c?String(d.c).split(' // ').map(pips).join('<b>/</b>'):d.mn&&/Land/.test(d.t)?d.mn.map(function(z){return z.length>4?'<i class="pip" style="font-style:normal">★</i>':pips(z.split('').map(function(y){return '{'+y+'}'}).join(''))}).join(''):'')+'</span><span class="no2">'+esc([(d.kw||[]).map(function(z){return z==='proC'?'protección de criaturas':/^pro/.test(z)?'protección de '+{W:'blanco',U:'azul',B:'negro',R:'rojo',G:'verde'}[z[3]]:z}).join(', '),d.x||''].filter(Boolean).join('. '))+'</span>')+
   '<span class="ti" '+(f?'style="padding-right:34px"':'')+'>'+esc(c.fd?'Criatura':tipo(d.t))+'</span>'+(ma.length?'<span class="ma">'+ma.map(function(z){return '<i>'+esc(z)+'</i>'}).join('')+'</span>':'')+(f?'<span class="pt">'+f[0]+'/'+f[1]+'</span>':'')+'<span class="pun" title="Opciones" aria-hidden="true">⋮</span></div>'}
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
  var tu=V.seats[1]&&V.turn===s&&!V.fin;return '<section class="colu" data-jug="'+s+'"><div class="quien"><span class="nom">'+esc(Q.name)+(tu?' <em>En turno</em>':'')+'</span><span class="vida"><button data-v="'+s+',-1" aria-label="Menos una vida">−</button><b>'+Q.life+'</b><button data-v="'+s+',1" aria-label="Más una vida">+</button></span></div><div class="mones">'+pila('lib','Mazo',Q.libN)+pila('hand','Mano',Q.handN)+pila('grave','Cementerio',Q.grave.length,g&&V.cards[g]?V.cards[g].n:'')+pila('exile','Exilio',Q.exile.length)+'</div><div class="reserva" role="group" aria-label="Reserva de maná">'+['W','U','B','R','G','C'].map(function(k){return '<button data-mana="'+k+'" '+(mio?'':'disabled')+' class="p'+k+(n[k]?' hay':'')+'" aria-label="Maná '+k+': '+(n[k]||0)+'">'+(n[k]||0)+'</button>'}).join('')+'</div></section>'}
var FASE={untap:'Enderezar',upkeep:'Mantención: resuelve lo pendiente antes de robar',draw:'Robar',main1:'Etapa principal 1',combat:'Combate',main2:'Etapa principal 2',end:'Final del turno'};
var ETAPAS=[['untap','Enderezar'],['upkeep','Mantención'],['draw','Robar'],['main1','Principal 1'],['atacar','Atacantes'],['bloquear','Bloqueos'],['dano','Daño'],['main2','Principal 2'],['end','Final']];
function etapa(){if(U.atq)return 'atacar';if(V.fase!=='combat')return V.fase;return !V.atq?'atacar':V.blqOk?'dano':'bloquear'}
function etapas(){var y=etapa(),mio=V.turn===yo&&!V.fin&&V.seats.every(function(q){return q.listo}),h=ETAPAS.filter(function(e){return V.seats[1]||['atacar','bloquear','dano'].indexOf(e[0])<0});
  return '<nav class="etapas" aria-label="Etapas del turno">'+(V.serie?'<span class="serie" title="Mejor de tres"><small>Partida '+V.serie.n+'</small>'+V.serie.g[yo]+' – '+V.serie.g[1-yo]+'<small>tú – '+esc(V.seats[1-yo].name)+'</small></span>':'')+'<b>Turno '+V.tn+'</b><span class="de">'+esc(V.seats[V.turn].name)+'</span>'+h.map(function(e){return '<button data-e="'+e[0]+'" '+(e[0]===y?'class="on" aria-current="step"':'')+(mio?'':' disabled')+'>'+e[1]+'</button>'}).join('')+(V.seats[1]&&!V.fin?'<button data-b="rendir" class="rendir">Rendirse</button>':'')+'</nav>'}
function vaEtapa(e){if(V.turn!==yo||e===etapa())return;if(V.stack.length)return toast('Queda algo en la pila');
  if(e==='untap')return haz({t:'enderezar_todo'});
  if(e==='atacar'||e==='bloquear'){if(V.atq)return;if(e==='bloquear')return toast('Primero elige atacantes');if(V.fase!=='main1'&&V.fase!=='combat'&&haz({t:'fase',f:'main1'}))return;U.atq=[];return pinta()}
  if(e==='dano')return V.atq?haz({t:'combate'}):toast('No hay atacantes');
  U.atq=null;haz({t:'fase',f:e})}
// Resume lo que la mesa hará sola al resolverse una carta de Claude.
function haran(id){function q(x){return x==='rival'?'tú':'Claude'}function n(x){return V.cards[x]?V.cards[x].n:'una carta'}
  return ((S.ia.ef||{})[id]||[]).map(function(e){if(!e)return '';switch(e.t){
    case 'descartar_azar':return e.quien==='rival'?'descartas '+(e.n||1)+' al azar':'Claude descarta '+(e.n||1)+' al azar';
    case 'vida':return q(e.quien)+' '+(e.d>0?'+':'')+e.d+' de vida';case 'dano':return e.n+' de daño a '+n(e.id);case 'destruir':return 'destruye '+n(e.id);
    case 'robar':return 'Claude roba '+(e.n||1);case 'mill':return 'mill de '+e.n+' para '+(e.quien==='rival'?'ti':'Claude');case 'mover':return n(e.id)+' va a '+e.a;case 'control':return 'cambia el control de '+n(e.id);case 'ficha':return 'crea '+(e.n||1)+' '+(e.nombre||'ficha');
    default:return ''}}).filter(Boolean).join(', ')}
function medio(){
  var b=[],t='',s='',w=S&&S.ia&&S.ia.wait,Y=V.seats[yo],mio=V.turn===yo,top=V.stack[V.stack.length-1],ct=V.cards[top];
  function B(k,x,p){b.push('<button data-b="'+k+'" class="'+(p?'pri':'')+'">'+esc(x)+'</button>')}
  if(U.apunta){t=U.apunta.x;s='Toca una carta'+(V.seats[1]?' o la vida de un jugador':'');if(U.apunta.op.sin)B('sinobj','Sin objetivo');B('noapunta','Cancelar')}
  else if(!Y.listo){t='Tu mano inicial';s=(V.dado?'Dado: '+(V.dado[yo])+' tú, '+V.dado[1-yo]+' '+V.seats[1-yo].name+'. '+(V.turn===yo?'Partes tú. ':'Parte '+V.seats[V.turn].name+'. '):'')+(Y.mull?'Toca '+Y.mull+' carta(s) para dejar al fondo y quédate con el resto':'¿Te quedas con estas 7?');B('keep','Me quedo',1);if(Y.mull<4)B('mull','Mulligan')}
  else if(V.seats[1]&&!V.seats[1].listo){t='Esperando que '+V.seats[1-yo].name+' elija su mano'}
  else if(V.fin){var gx=V.fin.g,li=serieLista();t=gx==null?'Partida terminada':li?(gx===yo?'Ganaste la serie ':V.seats[gx].name+' gana la serie ')+Math.max(V.serie.g[0],V.serie.g[1])+' a '+Math.min(V.serie.g[0],V.serie.g[1]):gx===yo?'Ganaste esta partida':'Gana '+V.seats[gx].name;
    s=li?(V.modo==='claude'?'Claude jugó '+(S.secreto||''):''):V.serie?'Van '+marcador()+(gx==null?'':'. En la siguiente '+(gx===yo?'parte '+V.seats[1-yo].name:'partes tú')):'';
    B('sig',!V.serie?'Repartir de nuevo':li?'Otra serie, mismos mazos':'Siguiente partida',1);B('copiar','Copiar registro');B('nueva','Otros mazos')}
  else if(!U.sigo&&muertos().some(Boolean)){var mu=muertos();t=mu[0]&&mu[1]?'Los dos perdieron':(mu[yo]?'Perdiste':V.seats[1-yo].name+' perdió')+' esta partida';s=V.seats[mu[yo]?yo:1-yo].sinmazo?'No quedan cartas para robar':'Sin vida';B('cierra','Terminar la partida',1);B('sigo','Seguir jugando')}
  else if(rival&&rival.ocupado()){t='Claude está pensando…';s='Suele tardar entre 10 y 60 segundos';B('corta','Detener')}
  else if(w&&(w.t==='error'||!(top&&ct.ctl===yo&&w.id!==top))){
    if(w.t==='pila'){var hace=haran(w.id);var c=V.cards[w.id];t=c?(c.habil?c.n:'Claude lanza '+c.n+(c.x?' con X='+c.x:'')):'';s=c&&c.tg?'Objetivo: '+c.tg.map(function(q){return q==='s0'?'tú':q==='s1'?'Claude':V.cards[q]?V.cards[q].n:q}).join(', '):'Si respondes, hazlo antes de aceptar';if(hace)s+='. Al aceptar, la mesa hace sola: '+hace;B('ok','OK, que se resuelva',1);B('contra','Lo contrarresté')}
    if(w.t==='bloqueos'){t='Claude te ataca';s='Toca una criatura tuya y luego al atacante que bloquea';B('ok','Bloqueos listos',1)}
    if(w.t==='fin'){t='Claude quiere terminar su turno';s='Si vas a responder con un instantáneo o una habilidad, juégalo antes de aceptar';B('ok','Aceptar y pasar',1)}
    if(w.t==='combate'){t='Combate con Claude';s='Última oportunidad antes del daño';B('ok','Aplicar el daño',1)}
    if(w.t==='pregunta'){t='Claude pregunta: '+w.x;s='Haz lo que corresponda en la mesa, o contéstale por escrito';B('ok','Listo',1)}
    if(w.t==='ver_mano'){t='Claude pide ver tu mano';B('ok','Mostrarla',1);B('nover','No corresponde')}
    if(w.t==='seguir'){t='Turno de Claude';s='Cuando termines de resolver, sigue';B('ok','Seguir',1)}
    if(w.t==='error'){t=w.x;B('ok','Reintentar',1);B('termina',S.turn===1?'Terminar su turno':'Seguir sin respuesta')}}
  else if(U.atq){t='Elige tus atacantes';s=U.atq.length+' elegidos';B('atacar','Atacar con '+U.atq.length,1);B('noatq','Cancelar')}
  else if(V.atq){t=mio?'Tu ataque':'Te atacan';if(!mio&&!V.blqOk){s='Toca una criatura tuya y luego al atacante que bloquea';B('blqok','Bloqueos listos',1)}
    else{s=V.modo==='amigo'&&!V.blqOk?'Esperando los bloqueos':'Trucos primero, daño después';B('dano','Aplicar el daño',1);B('nodano','Terminar sin daño')}}
  else if(top){t='En la pila: '+(ct.fd&&ct.n==='Boca abajo'?'criatura boca abajo':ct.n)+(ct.x?' con X='+ct.x:'');s=(ct.ctl===yo?'Resuelve su efecto en la mesa y después márcalo como resuelto':'La lanzó '+V.seats[ct.ctl].name)+(ct.tg?'. Objetivo: '+ct.tg.map(function(q){return /^s[01]$/.test(q)?V.seats[+q[1]].name:V.cards[q]?V.cards[q].n:q}).join(', '):'');B('resolver','Resuelto',1)}
  else if(V.pide!=null){if(V.pide===yo){t='Esperando que '+V.seats[1-yo].name+' acepte';s='Pediste terminar tu turno';B('sigoturno','Seguir mi turno')}else{t=V.seats[V.pide].name+' quiere terminar su turno';s='Si vas a responder, juégalo antes de aceptar';B('acepta','Aceptar y pasar',1)}}
  else{t='Turno '+V.tn+(V.seats[1]?', '+(mio?'te toca a ti':'juega '+V.seats[1-yo].name):'');s=FASE[V.fase]||'';if(mio&&V.porRobar){B('aRobar','Robar y seguir',1)}else if(mio){if(V.seats[1]&&V.fase==='main1')B('modoatq','Atacar');B('pasar',V.seats[1]?'Terminar turno':'Turno siguiente',1);B('robar','Robar')}}
  if(!U.apunta&&Y.look)B('finmirar',Y.look==='todo'?'Terminé de buscar (baraja)':'Terminé de mirar',1);
  if(Y.listo&&!V.fin&&Y.handN)b.push('<button data-b="alazar" class="solo-grande">Descartar al azar</button>');if(!V.fin)b.push('<button data-b="dado" class="solo-grande">Dado</button>');B('ficha','Ficha');B('mas','Más');b.push('<button data-b="lado" class="solo-chico">Registro</button>');
  return '<div class="medio">'+(V.dado&&!Y.listo?'<div class="dados" aria-hidden="true">'+[yo,1-yo].map(function(i){return '<span class="'+(V.dado[i]>V.dado[1-i]?'gana':'')+'"><b>'+V.dado[i]+'</b><small>'+esc(i===yo?'Tú':V.seats[i].name)+'</small></span>'}).join('')+'</div>':'')+'<div class="est">'+esc(t)+(s?'<small>'+esc(s)+'</small>':'')+'</div>'+(V.stack.length?'<div class="pila" data-drop="stack">'+V.stack.map(function(x){return V.cards[x].habil?'<span class="hab" data-id="'+x+'">Habilidad</span>':carta(x)}).join('')+'</div>':'')+'<div class="fila">'+b.join('')+'</div></div>'}
function pinta(){
  if(red&&!red.anf){if(!V)return espera()}else{if(!S)return red?espera():prep();V=M.vista(S,0)}
  U.sel=U.sel.filter(function(x){return V.cards[x]});if(U.bloq&&!V.cards[U.bloq])U.bloq=null;
  var r,tx=$('#dice')?$('#dice').value:'',foco=document.activeElement&&document.activeElement.id==='dice',ot=1-yo,dos=!!V.seats[1],ms=$('.mano')?$('.mano').scrollLeft:0;
  document.body.className=U.apunta?'apunta':'';
  app.innerHTML='<div class="mesa'+(U.apunta?' obj':'')+'">'+etapas()+'<div class="pano">'+(dos?'<div class="mitad'+turno(ot)+'">'+columna(ot)+campo(ot)+'</div>':'')+medio()+'<div class="mitad'+turno(yo)+'">'+columna(yo)+campo(yo)+'</div>'+'<div class="mano'+turno(yo)+'" data-drop="hand">'+(V.seats[yo].look?'':V.seats[yo].hand.map(function(x){return carta(x)}).join(''))+(V.seats[yo].look?V.seats[yo].lib.map(function(x){return carta(x)}).join(''):'')+'</div></div>'+
   '<aside class="lado'+(U.lado?' ab':'')+'"><div class="zoom"></div><div class="reg" aria-live="polite">'+V.log.slice(-220).map(function(l){return '<div class="'+(l.t?'tt':l.d?'di':l.p?'pr':'')+'">'+(l.s==null?'':'<b>'+esc(V.seats[l.s]?V.seats[l.s].name:'')+'</b> ')+esc(l.x)+'</div>'}).join('')+'</div>'+
   '<form class="hablar"><input id="dice" maxlength="400" placeholder="'+(V.modo==='claude'?'Dile algo a Claude':'Escribe')+'" aria-label="Mensaje"><button>Enviar</button></form><div class="fila"><button data-b="deshacer">Deshacer</button>'+(red?'<span>'+esc(redTxt==='ok'?'Mesa '+red.cod:redTxt)+'</span>':'')+'<button data-b="lado" class="solo-chico">Cerrar</button></div></aside></div>';
  medidas();flechas();$('#dice').value=tx;if(foco)$('#dice').focus();$('.mano').scrollLeft=ms;zoom(U.zoom);alFondo()}
// El chat queda en lo más reciente, salvo que la persona haya subido a leer.
function alFondo(){var r=$('.reg');if(r)r.scrollTop=U.fondo===false?U.alto||0:r.scrollHeight}
function miraFondo(e){var r=e.target.closest&&e.target.closest('.reg');if(r)setTimeout(function(){U.fondo=r.scrollTop+r.clientHeight>r.scrollHeight-30;U.alto=r.scrollTop},120)}
['wheel','touchend','pointerup','keyup'].forEach(function(k){document.addEventListener(k,miraFondo,{passive:true})});
function medidas(){var h=innerHeight,w=innerWidth,dos=V&&V.seats[1],m=document.documentElement;
  var cwm=w<820?84:Math.max(80,Math.min(124,h*.115)),libre=h-cwm*1.4-105,cw=Math.max(50,Math.min(104,libre/(dos?4.3:2.4)/1.4));if(w<820)cw=Math.min(cw,h<900?56:66);
  m.style.setProperty('--cw',Math.round(cw)+'px');m.style.setProperty('--cwm',Math.round(cwm)+'px')}
function zoom(id){var z=$('.zoom');if(!z)return;var c=id&&V.cards[id];if(!c){if(!z.innerHTML)z.innerHTML='<p>Pasa el cursor sobre una carta para verla. Clic: girar o jugar. Clic derecho: opciones. Arrastrar con clic derecho: flecha hacia el objetivo. Clic en el mazo: robar, barajar, mirar.</p>';return}
  U.zoom=id;var oc=c.n==='Boca abajo';z.innerHTML=carta(id)+(oc||c.tok?'':'<p><a href="'+esc(cruza(c.copia||c.n))+'" target="_blank" rel="noopener">Texto oficial de '+esc(c.copia||c.n)+'</a></p>');var q=$('.ca',z);q.removeAttribute('data-id');q.removeAttribute('tabindex');q.removeAttribute('role');$('.pun',q).remove();alFondo()}
function espera(){app.innerHTML='<main class="prep"><h1>Mesa '+esc(red.cod)+'</h1><p class="bajada">'+esc(redTxt==='ok'?'Conectados. Repartiendo…':redTxt||'Conectando…')+'</p>'+(red.anf?'<section class="caja"><h2>Invita a la otra persona</h2><p>Mándale este enlace y deja esta pestaña abierta.</p><input id="enl" readonly value="'+esc(location.href.split('#')[0]+'#mesa='+red.cod)+'"><div class="fila fin"><button class="pri" data-p="enlace">Copiar enlace</button><button data-p="salir">Salir</button></div></section>':'<p><button data-p="salir">Salir</button></p>')+'</main>'}
function verZona(z,s){
  var Q=V.seats[s],n={grave:'Cementerio',exile:'Exilio',hand:'Mano',lib:'Biblioteca'}[z];
  if(z==='lib'){if(s!==yo)return menuDe($('[data-z="lib,'+s+'"]'),'Mazo de '+Q.name,[['Mill de X',function(){pideTxt('¿Cuántas cartas?','1',function(v){haz({t:'mill',s:s,n:v})})}]]);
    return menuDe($('[data-z="lib,'+s+'"]'),'Tu mazo: quedan '+Q.libN,[['Robar una',function(){haz({t:'robar',n:1})}],['Robar X',function(){pideTxt('¿Cuántas robas?','2',function(v){haz({t:'robar',n:v})})}],['Mirar las X de arriba',function(){pideTxt('¿Cuántas miras?','4',function(v){haz({t:'mirar',n:parseInt(v,10)||1})})}],['Buscar una carta',function(){haz({t:'mirar',n:'todo'})}],['Barajar',function(){haz({t:'barajar'})}],['Mirar X y ordenarlas',function(){pideTxt('¿Cuántas ordenas?','3',function(v){haz({t:'mirar',n:parseInt(v,10)||1});toast('Clic en una carta para moverla antes, después o al fondo')})}],['Mostrar la de arriba',function(){haz({t:'revelar',n:1})}],['Mostrar las X de arriba',function(){pideTxt('¿Cuántas muestras?','5',function(v){haz({t:'revelar',n:v})})}],['Mill de X',function(){pideTxt('¿Cuántas cartas?','1',function(v){haz({t:'mill',s:s,n:v})})}],['La de arriba a la mesa',function(){haz({t:'de_arriba',a:'field'})}],['La de arriba a la mesa, boca abajo',function(){haz({t:'de_arriba',a:'field',fd:true})}],['Exiliar la de arriba',function(){haz({t:'de_arriba',a:'exile'})}],['La de arriba al fondo',function(){haz({t:'de_arriba',a:'lib'})}]])}
  if(z==='hand'){var ops=s===yo?[['Ordenar por coste',function(){haz({t:'ordenar'})}],[Q.rev?'Dejar de mostrarla':'Mostrar mi mano',function(){haz({t:'mostrar'})}],['Descartar 1 al azar',function(){haz({t:'azar',s:s,n:1})}],['Descartar X al azar',function(){pideTxt('¿Cuántas?','2',function(v){haz({t:'azar',s:s,n:v})})}]]
      :[[Q.rev?'Dejar de mirar su mano':'Mirar su mano (Duress y similares)',function(){haz({t:'ver_mano',v:!Q.rev});if(!Q.rev&&!red)verZona('hand',s)}],['Descarta 1 al azar',function(){haz({t:'azar',s:s,n:1})}],['Descarta 2 al azar',function(){haz({t:'azar',s:s,n:2})}]];
    if(rival&&s===1)ops.push(['Que descarte la que Claude elija',function(){habla('Descarta una carta, la que tú elijas.')}]);if(Q.rev&&s!==yo)ops.unshift(['Ver las cartas',function(){hoja('Mano de '+Q.name,Q.hand)}]);return menuDe($('[data-z="hand,'+s+'"]'),'Mano',ops)}
  hoja(n+' de '+Q.name,Q[z])}
function hoja(t,ids){var d=$('#dlg');d.innerHTML='<div class="hoja"><h2>'+esc(t)+'</h2>'+(ids.length?'<p class="nota">Toca una carta para ver qué hacer con ella.</p><div class="rej">'+ids.map(function(x){return carta(x)}).join('')+'</div>':'<p>Está vacío.</p>')+'<div class="fila"><button data-x="cerrar" class="pri">Cerrar</button></div></div>';d.hidden=false}
function menuDe(el,tit,ops,x,y){var m=$('#menu');m.innerHTML=(tit?'<b>'+esc(tit)+'</b>':'')+ops.map(function(o,i){return '<button role="menuitem" data-o="'+i+'">'+esc(o[0])+'</button>'}).join('');m.ops=ops;m.hidden=false;
  if(el){var r=el.getBoundingClientRect();x=r.left;y=r.bottom+4}m.style.left=Math.max(6,Math.min(x,innerWidth-m.offsetWidth-6))+'px';m.style.top=Math.max(6,Math.min(y,innerHeight-m.offsetHeight-6))+'px';var b=$('button',m);if(b)b.focus()}
function dado(el){function t(a){return function(){if(haz(a)||red&&!red.anf)return;var l=V.log[V.log.length-1];if(l)toast((V.seats[l.s]?V.seats[l.s].name+' ':'')+l.x)}}
  menuDe(el,'Dado',[['Dado de 6',t({t:'dado',n:6})],['Dado de 20',t({t:'dado',n:20})],['Otro dado',function(){pideTxt('¿De cuántas caras?','10',function(v){t({t:'dado',n:v})()})}],['Moneda',t({t:'moneda'})]],pos[0],pos[1])}
function alAzar(el){var d=function(n){return function(){haz({t:'azar',s:yo,n:n})}},t=V.seats[yo].handN,o=[];[1,2,3].forEach(function(n){if(n<=t)o.push(['Descartar '+n,d(n)])});if(t>3)o.push(['Otra cantidad',function(){pideTxt('¿Cuántas descartas al azar?','4',function(v){haz({t:'azar',s:yo,n:v})})}]);menuDe(el,'Descartar de tu mano al azar',o,pos[0],pos[1])}
// Activa una habilidad leída de la nota: paga el coste paso a paso, elige objetivo y la pone en la pila.
function activa(id,h){
  var c=V.cards[id],sale=Date.now(),L=[];if(h.gira&&c.tap)return toast(M.nom(c)+' ya está girada');if(h.gira&&M.criatura(c)&&c.sick&&!M.tiene(V,id,'haste'))return toast(M.nom(c)+' acaba de entrar y no puede girarse');
  var kc=h.quita&&Object.keys(c.cnt||{})[0];if(h.quita&&!kc)return toast('No le quedan contadores');
  function rep(e,t){e=Object.assign({},e);if(e.t==='golpe')return /^s[01]$/.test(t)?{t:'vida',s:+t[1],d:-e.n,por:M.nom(c)}:{t:'dano',id:t,d:e.n};
    if(e.id==='Y')e.id=id;if(e.id==='H')e.id=c.att||id;if(e.id==='T')e.id=t;if(e.ids)e.ids=[e.id];if(e.s==='Y')e.s=yo;return e}
  function fin(t,col,x){
    if(h.coste){var p=sugiere(id,h.coste,x)||!h.gira&&sugiere('',h.coste,x);if(!p)return toast('No alcanza el maná para '+h.coste);if((p.length||M.simbolos(h.coste).join('')!=='0')&&haz({t:'pagar',ids:p,coste:h.coste,x:x}))return}
    if(h.gira&&haz({t:'girar',ids:[id],v:true}))return;if(h.quita)haz({t:'contador',id:id,k:kc,d:-1});if(h.azar)haz({t:'azar',s:yo,n:1});
    L.forEach(function(z){haz(z[0]==='girar'?{t:'girar',ids:[z[1]],v:true}:{t:'mover',id:z[1],a:'grave'})});
    var ef=h.ef.filter(function(e){return t||e.t!=='golpe'&&e.id!=='T'}).map(function(e){e=rep(e,t);if(e.k==='pro')e.k='pro'+col;return e});
    if(h.mana){haz({t:'mana',x:h.mana});if(h.sac)haz({t:'mover',id:id,a:'grave'});return}
    if(haz({t:'habilidad',id:id,x:h.x+(x!=null?' (X='+x+')':''),tg:t?[t]:undefined,ef:ef}))return;if(h.sac)haz({t:'mover',id:id,a:'grave'});
    if(h.falta.length)toast('Falta pagar a mano: '+h.falta.join(', '));if(red)return;if(!(rival&&rival.consulta('responder','hechizo')))trasRespuesta()}
  function obj(x){if(!h.obj)return fin(null,null,x);
    apunta('Elige '+h.obj,function(t){if(!t)return fin(null,null,x);var jug=/^s[01]$/.test(t);if(jug&&!/jugador/.test(h.obj)||!jug&&(h.obj==='un jugador'||M.donde(V,t).z!=='field')){toast('Ese objetivo no sirve');return setTimeout(function(){obj(x)},0)}
      if(h.color)return setTimeout(function(){dialogo('¿Protección de qué color?',[['Blanco','W'],['Azul','U'],['Negro','B'],['Rojo','R'],['Verde','G']].map(function(q){return [q[0],function(){fin(t,q[1],x)}]}))},0);
      setTimeout(function(){fin(t,null,x)},0)},{sin:true})}
  var cola=[];h.pasos.forEach(function(p){for(var i=0;i<p.n;i++)cola.push(p)});
  function paso(x){var p=cola[0];if(!p)return obj(x);
    apunta('Coste: elige '+(p.v==='girar'?'una de tus criaturas para girar':p.z==='hand'?'qué descartas ('+p.que+')':'qué sacrificas ('+p.que+')'),function(t){
      var w=t&&V.cards[t]&&M.donde(V,t),k=w&&V.cards[t];if(!w||w.s!==yo||w.z!==(p.z||'field')||L.some(function(z){return z[1]===t})||p.v==='girar'&&(k.tap||t===id||!M.criatura(k))||/^criatura/.test(p.que)&&!M.criatura(k)&&!/Creature/.test(M.dat(k).t)){toast('Esa no sirve para el coste')}else{L.push([p.v,t]);cola.shift()}
      setTimeout(function(){paso(x)},0)})}
  if(/\{X\}/.test(h.coste))pideTxt('¿Cuánto vale X?','1',function(v){paso(Math.max(0,parseInt(v,10)||0))});else paso(null)}
function contadores(id){var c=V.cards[id],p=function(k,n){return function(){haz({t:'contador',id:id,k:k,d:n})}},o=[];
  if(M.criatura(c)||c.pt)['+1/+1','-1/-1','-0/-1','-2/-1'].forEach(function(k){o.push(['Uno '+k,p(k,1)])});o.push(['Varios…',function(){pideTxt('¿Cuántos y cuáles?','2 -1/-1',function(v){var m=/^\s*(\d+)\s+(.+)$/.exec(v);haz({t:'contador',id:id,k:(m?m[2]:v).trim(),d:m?+m[1]:1})})}],['Con otro nombre…',function(){pideTxt('Nombre del contador','carga',function(v){haz({t:'contador',id:id,k:v,d:1})})}]);
  menuDe(null,'Contadores en '+M.nom(c),o,pos[0],pos[1])}
function opciones(id){
  var c=V.cards[id],w=M.donde(V,id),d=M.dat(c),o=[],f=function(t,a){o.push([t,function(){haz(Object.assign({id:id},a))}])},mz=function(t,z,x){f(t,Object.assign({t:'mover',a:z},x||{}))},mio=w.s===yo;
  if(mio&&(w.z==='field'||w.z==='grave'))M.habilidades(V,id).forEach(function(h){o.push(['★ '+h.x,function(){activa(id,h)}])});
  if(w.z==='hand'&&mio){
    o.push([M.tierra(c)?'Jugar tierra':'Lanzar y pagar',function(){lanza(id)}]);if(!M.tierra(c))o.push(['Lanzar sin girar tierras',function(){lanza(id,{nopaga:true})}]);
    if(d.mo)o.push(['Lanzar boca abajo por {3}',function(){lanza(id,{fd:true})}]);if(d.cy)o.push(['Cycling '+d.cy,function(){var p=sugiere(id,d.cy);if(!p)return toast('No alcanza el maná');haz({t:'pagar',ids:p,coste:d.cy});haz({t:'mover',id:id,a:'grave'});haz({t:'robar',n:1})}]);
    mz('Descartar','grave');o.push(['Descartar al azar…',function(){alAzar(null)}]);mz('Poner en la mesa','field');mz('Sobre la biblioteca','lib',{pos:0});mz('Al fondo de la biblioteca','lib',{pos:'bottom'});mz('Exiliar','exile')}
  else if(w.z==='lib'){mz('A la mano','hand');mz('A la mesa','field');mz('A la mesa girada','field',{tap:true});mz('Al cementerio','grave');mz('Poner primera','lib',{pos:0});if(V.seats[yo].look!=='todo'){var ip=V.seats[yo].lib.indexOf(id);if(ip>0)mz('Una posición antes','lib',{pos:ip-1});if(ip<V.seats[yo].lib.length-1)mz('Una posición después','lib',{pos:ip+1})}mz('Al fondo','lib',{pos:'bottom'});mz('Exiliar','exile')}
  else if(w.z==='grave'||w.z==='exile'){
    if(mio&&d.fb&&/^\{/.test(d.fb))o.push(['Flashback '+d.fb,function(){lanza(id,{coste:d.fb})}]);else if(mio&&d.fb)o.push(['Flashback (coste especial)',function(){lanza(id,{nopaga:true})}]);if(mio&&d.ma)o.push(['Madness '+d.ma,function(){lanza(id,{coste:d.ma})}]);
    mz('A la mano','hand');o.push(['A mi mesa',function(){haz({t:'mover',id:id,a:'field',s:yo})}]);mz(w.z==='grave'?'Exiliar':'Al cementerio',w.z==='grave'?'exile':'grave');mz('Sobre la biblioteca','lib',{pos:0});mz('Al fondo de la biblioteca','lib',{pos:'bottom'})}
  else if(w.z==='hand'){mz('Que la descarte','grave');mz('Exiliar','exile')}
  else if(w.z==='stack'){f('Resuelto',{t:'resolver'});mz('Contrarrestar (al cementerio)','grave');mz('Devolver a la mano','hand');mz('Sobre la biblioteca','lib',{pos:0});mz('Exiliar','exile');f('Resuelto, vuelve a la mano (buyback)',{t:'resolver',mano:true})}
  else{
    if(mio&&c.n==='Wall of Roots'&&!c.fd)f('Contador -0/-1: agregar {G}',{t:'raices'});
    f(c.tap?'Enderezar':'Girar',{t:'girar',ids:[id]});o.push(['Poner contador…',function(){contadores(id)}]);if(mio)o.push(['Otra habilidad…',function(){pideTxt('¿Qué hace?','',function(v){if(haz({t:'habilidad',id:id,x:v}))return;if(rival)rival.consulta('responder','hechizo')})}]);
    if(c.fd||d.mo)f(c.fd?'Dar vuelta'+(d.mo?' ('+d.mo+')':''):'Poner boca abajo',{t:'voltear'});
    f('Destruir (respeta regeneración)',{t:'destruir'});mz('Al cementerio o sacrificar','grave');mz('Exiliar','exile');mz('A la mano de su dueño','hand');mz('Sobre la biblioteca','lib',{pos:0});
    if(M.criatura(c)||c.pt){o.push(['Hacerle X de daño',function(){pideTxt('¿Cuánto daño?','2',function(v){haz({t:'dano',id:id,d:v})})}]);o.push(['+X/+X hasta fin de turno',function(){pideTxt('Fuerza/resistencia','+2/+2',function(v){var q=v.split('/');haz({t:'mod',id:id,p:q[0],r:q[1]==null?q[0]:q[1]})})}]);f('Preparar regeneración',{t:'regenerar'})}
    o.push(['Fijar fuerza/resistencia',function(){pideTxt('Fuerza/resistencia',(M.fr(V,id)||[2,2]).join('/'),function(v){var q=v.split('/');haz({t:'fr',id:id,p:q[0],r:q[1]})})}]);
Object.keys(c.cnt||{}).forEach(function(k){f('Quitar contador '+k,{t:'contador',k:k,d:-1});f('Otro contador '+k,{t:'contador',k:k,d:1})});
    o.push([c.att?'Mover a otra carta…':'Adjuntar a…',function(){apunta('¿A qué carta va '+M.nom(c)+'?',function(q){haz({t:'adjuntar',id:id,a:q})})}]);if(c.att)f('Soltar',{t:'adjuntar',a:null});
    if(V.seats[1])f(w.s===yo?'Dar el control al rival':'Tomar el control',{t:'mover',a:'field',s:1-w.s});o.push(['Copiar a otra carta…',function(){apunta('¿Qué copia?',function(q){haz({t:'copiar',id:id,de:q})})}]);f(c.nunt?'Se endereza normalmente':'No se endereza en su turno',{t:'nunt'});o.push(['Nota…',function(){pideTxt('Nota',c.nota||'',function(v){haz({t:'nota',id:id,x:v})})}])}
  return o}
function mas(el){var o=[['Enderezar todo lo mío',function(){haz({t:'enderezar_todo'})}],['Tirar un dado o una moneda',function(){dado(null)}],['Agregar maná a mi reserva',function(){pideTxt('Maná (por ejemplo BBB)','',function(v){haz({t:'mana',x:v})})}],['Turno extra para mí',function(){haz({t:'turno_extra',s:yo})}]];
  if(V.modo==='claude'){if(rival)o.push(['Preguntarle si responde',function(){rival.responde('responder')}]);if(S.turn===1)o.push(['Terminar el turno de Claude',function(){rival.termina()}]);o.push(['Claude piensa: '+(modelo==='complex'?'profundo':'normal')+' (cambiar)',function(){modelo=modelo==='complex'?'default':'complex';toast(modelo==='complex'?'Desde ahora piensa más profundo':'Desde ahora piensa normal')}])}
  if(V.seats[yo].handN)o.push(['Descartar al azar',function(){alAzar(null)}]);if(!V.fin){o.push(['Terminar: gané',function(){haz({t:'terminar',g:yo})}]);if(V.seats[1])o.push(['Rendirme',rendir])}o.push(['Copiar registro',copia],['Salir a elegir mazos',salir]);menuDe(el,'',o)}
function calla(){if(rival)rival.olvida();if(ctl)ctl.abort()}
function rendir(){if(V.fin||!V.seats[1])return;dialogo('¿Te rindes en esta partida?',[['Sí, rendirme',function(){calla();if(haz({t:'rendirse'}))return;if(red&&!red.anf||serieLista())return;sigue()}],['Seguir jugando',function(){}]])}
function serieLista(){return V.serie&&Math.max(V.serie.g[0],V.serie.g[1])>=2}
// Partida siguiente con los mismos mazos
function sigue(){calla();U.sel=[];U.atq=U.bloq=U.apunta=null;U.finTurno=U.okFin=U.ok7=U.sigo=false;U.fondo=true;if(haz({t:'siguiente'}))return;if(red&&!red.anf)return;if(S.modo==='claude')manoClaude();previos=[];guarda();pinta()}
function muertos(){return V.seats[1]&&!V.fin?V.seats.map(function(q){return q.life<=0||!!q.sinmazo}):[]}
function marcador(){var s=V.serie;return s?s.g[yo]+' a '+s.g[1-yo]:''}
function salir(){dialogo('¿Salir de esta partida?',[['Seguir jugando',function(){}],['Salir',function(){if(rival)rival.olvida();if(ctl)ctl.abort();if(red)red.cierra();red=null;rival=null;S=V=null;pone(K,null);prep()}]])}
function registro(){var a=V.fin&&serieLista()&&S&&S.ia?S.ia.plan.map(function(p){return 'T'+p.n+': '+p.x}).join('\n'):'';return 'Mesa Cubonoventas\n'+V.seats.map(function(q){return q.name+': '+q.mazo+', '+q.life+' de vida'}).join('\n')+(S&&S.secreto&&V.fin&&serieLista()?'\nMazo de Claude: '+S.secreto:'')+'\n\n'+V.log.map(function(l){return (l.s==null?'':V.seats[l.s].name+' ')+l.x}).join('\n')+(a?'\n\nLo que pensaba Claude:\n'+a:'')}
function copia(){var t=registro();navigator.clipboard.writeText(t).then(function(){toast('Registro copiado')},function(){var d=$('#dlg');d.innerHTML='<div class="hoja"><h2>Copia el registro</h2><textarea rows="14" readonly></textarea><div class="fila fin"><button class="pri" data-x="cerrar">Cerrar</button></div></div>';$('textarea',d).value=t;d.hidden=false;$('textarea',d).select()})}

/* ---------- eventos ---------- */
function toca(id){ // clic simple
  var c=V.cards[id],w=c&&M.donde(V,id);if(!w)return;
  if(U.apunta){var a=U.apunta;U.apunta=null;a.cb(id);pinta();return}
  if(!V.seats[yo].listo){if(w.z==='hand'){var i=U.sel.indexOf(id);if(i>=0)U.sel.splice(i,1);else U.sel.push(id);pinta()}return}
  if(!$('#dlg').hidden)return abreMenu(id);
  if(U.atq){if(w.z==='field'&&w.s===yo&&M.criatura(c)){var k=U.atq.indexOf(id);if(k>=0)U.atq.splice(k,1);else if(c.tap)toast('Está girada');else if(c.sick&&!M.tiene(V,id,'haste'))toast('Acaba de entrar');else U.atq.push(id);pinta()}return}
  if(V.atq&&V.turn!==yo&&!V.blqOk){
    if(w.s===yo&&w.z==='field'&&M.criatura(c)&&!c.tap){if(c.blk)haz({t:'desbloquear',id:id});else{U.bloq=U.bloq===id?null:id;pinta()}return}
    if(U.bloq&&c.atk){var b=U.bloq;U.bloq=null;haz({t:'bloquear',id:b,a:id});return}}
  if(w.z==='field'&&w.s===yo&&c.n==='Wall of Roots'&&!c.fd&&!U.atq)return menuDe(null,'Wall of Roots',[['Contador -0/-1: agregar {G}',function(){haz({t:'raices',id:id})}],[c.tap?'Enderezar':'Girar',function(){haz({t:'girar',ids:[id]})}],['Más opciones…',function(){abreMenu(id)}]],pos[0],pos[1]);
  if(w.z==='field'&&w.s===yo){var dm=M.dat(c),mn=!c.fd&&!c.tap&&dm.mn&&!dm.mc&&!(M.criatura(c)&&c.sick)?dm.mn:null;
    if(mn){var ops=mn.length===1?mn[0].split(''):[mn[0][0]];if(ops.length===1)return haz({t:'girar_mana',id:id,k:ops[0]});
      return menuDe(null,'¿Qué maná?',ops.map(function(k){return [{W:'Blanco',U:'Azul',B:'Negro',R:'Rojo',G:'Verde',C:'Incoloro'}[k],function(){haz({t:'girar_mana',id:id,k:k})}]}).concat([['Girar sin maná',function(){haz({t:'girar',ids:[id]})}]]),pos[0],pos[1])}
    return haz({t:'girar',ids:[id]})}
  abreMenu(id)}
var pos=[0,0];
function abreMenu(id){menuDe(null,M.nom(V.cards[id]),opciones(id),pos[0],pos[1])}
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
  if(!dr.on){if(Math.hypot(e.clientX-dr.x,e.clientY-dr.y)<8||U.apunta||!$('#dlg').hidden)return;dr.on=true;clearTimeout(largo);if(dr.mazo){dr.g=document.createElement('div');dr.g.className='ca cX';dr.g.textContent='Carta de arriba'}else dr.g=dr.el.cloneNode(true);dr.g.classList.add('fant');dr.g.style.setProperty('--cw',Math.min(dr.el.offsetWidth,90)+'px');document.body.appendChild(dr.g)}
  dr.g.style.left=e.clientX-35+'px';dr.g.style.top=e.clientY-40+'px';var o=bajo(e),t=o&&o.closest('[data-drop]');if(dr.t!==t){if(dr.t)dr.t.classList.remove('sobre');if(t)t.classList.add('sobre');dr.t=t}});
document.addEventListener('pointerup',function(e){
  clearTimeout(largo);var d=dr;dr=null;if(!d)return;if(d.pun){if(V&&V.cards[d.id]){abreMenu(d.id);sinClic=Date.now()}return}
  if(d.der){if(!V||!V.cards[d.id]){flechas();return}if(!d.on){pos=[e.clientX,e.clientY];if(!U.apunta&&V.seats[yo].listo)abreMenu(d.id);return}
    var o0=bajo(e),t0=o0&&(o0.closest('.ca[data-id],.hab[data-id]')),j0=o0&&o0.closest('.colu');if(t0)haz({t:'flecha',id:d.id,a:t0.dataset.id});else if(j0)haz({t:'flecha',id:d.id,a:'s'+j0.dataset.jug});else flechas();return}
  if(d.mazo){if(!d.on)return;d.g.remove();sinClic=Date.now();if(!d.t||!V.seats[yo].listo)return;d.t.classList.remove('sobre');var zz=d.t.dataset.drop;if(zz==='hand')return haz({t:'robar',n:1});if(zz==='campo'+yo)zz='field';if(['field','grave','exile'].indexOf(zz)>=0)haz({t:'de_arriba',a:zz,n:1});return}if(!d.on){if(document.contains(d.el))toca(d.id);return}d.g.remove();if(d.t)d.t.classList.remove('sobre');if(!d.t||!V||!V.cards[d.id])return;
  var z=d.t.dataset.drop,w=M.donde(V,d.id),c=V.cards[d.id];if(!V.seats[yo].listo)return;
  if(/^campo/.test(z)){var s=+z.slice(5);if(w.z==='hand'&&s===yo&&w.s===yo)return lanza(d.id);if(w.z==='field'&&w.s===s){var o=bajo(e),q=o&&o.closest('.ca[data-id]');if(q&&q.dataset.id!==d.id&&/Aura/.test(M.dat(c).t))haz({t:'adjuntar',id:d.id,a:q.dataset.id});return}return haz({t:'mover',id:d.id,a:'field',s:s})}
  if(z==='stack')return w.z==='stack'||lanza(d.id);if(z===w.z)return;haz({t:'mover',id:d.id,a:z,pos:0})});
document.addEventListener('pointercancel',function(){clearTimeout(largo);if(dr&&dr.g)dr.g.remove();dr=null});
document.addEventListener('contextmenu',function(e){if(V&&!e.target.closest('input,textarea,a'))e.preventDefault();var mn=e.target.closest('[data-mana]');if(mn&&!mn.disabled)return haz({t:'pool',k:mn.dataset.mana,d:-1});var zo=e.target.closest('[data-z]');if(zo&&V){var q=zo.dataset.z.split(',');verZona(q[0],+q[1])}});
document.addEventListener('mouseover',function(e){var el=e.target.closest&&e.target.closest('.ca[data-id]');if(el&&V&&!dr)zoom(el.dataset.id)});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'){$('#menu').hidden=true;cierraDlg();if(U.apunta||U.atq||U.bloq){U.apunta=U.atq=U.bloq=null;if(V)pinta()}return}
  var el=e.target.closest&&e.target.closest('.ca[data-id]');if(el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();var r=el.getBoundingClientRect();pos=[r.left+20,r.bottom];if(e.shiftKey)abreMenu(el.dataset.id);else toca(el.dataset.id);return}
  if((e.ctrlKey||e.metaKey)&&e.key==='z'&&V&&!/INPUT|TEXTAREA/.test(e.target.tagName)){e.preventDefault();deshace()}});
$('#menu').addEventListener('click',function(e){var b=e.target.closest('[data-o]');if(!b)return;var m=$('#menu');m.hidden=true;cierraDlg();m.ops[+b.dataset.o][1]()});
$('#dlg').addEventListener('click',function(e){var d=$('#dlg'),b=e.target.closest('[data-o]');if(b){var o=d.ops[+b.dataset.o];cierraDlg();o[1]();return}if(e.target.closest('[data-x]')||e.target===d)cierraDlg()});
['dragover','drop'].forEach(function(n){document.addEventListener(n,function(e){if(!e.dataTransfer||[].indexOf.call(e.dataTransfer.types,'Files')<0)return;e.preventDefault();if(n==='drop'&&$('#suelta'))sube(e.dataTransfer.files)})});
app.addEventListener('submit',function(e){e.preventDefault();if(e.target.className==='hablar'){var i=$('#dice'),x=i.value;if(rival&&rival.ocupado())return toast('Claude está pensando; espera un momento.');i.value='';habla(x)}});
app.addEventListener('click',function(e){
  var b=e.target.closest('button');
  if(U.apunta&&!b&&e.target.closest('[data-jug]')&&!e.target.closest('.mones')){var a=U.apunta;U.apunta=null;a.cb('s'+e.target.closest('[data-jug]').dataset.jug);pinta();return}
  if(!b)return;
  if(b.dataset.p==='enlace'){navigator.clipboard.writeText($('#enl').value).then(function(){toast('Enlace copiado')},function(){$('#enl').select()});return}
  if(b.dataset.p==='salir'){red.cierra();red=null;S=V=null;return prep()}
  if(!V&&(b.dataset.m||b.dataset.mz||b.dataset.su||b.dataset.p))return clicPrep(b);
  if(b.dataset.e)return vaEtapa(b.dataset.e);
  if(b.dataset.v){var q=b.dataset.v.split(',');return haz({t:'vida',s:+q[0],d:+q[1]})}
  if(b.dataset.mana)return haz({t:'pool',k:b.dataset.mana,d:1});
  if(b.dataset.z){if(Date.now()-sinClic<300)return;q=b.dataset.z.split(',');return verZona(q[0],+q[1])}
  var w=S&&S.ia&&S.ia.wait,top=V&&V.stack[V.stack.length-1];
  switch(b.dataset.b){
  case 'keep':var m=V.seats[yo].mull;if(U.sel.length!==m)return toast(m?'Elige '+m+' carta(s) para el fondo':'Quita la selección de las cartas');var ids=U.sel;U.sel=[];if(haz({t:'quedarse',ids:ids}))return;if(rival&&S.turn===1)rival.turno();return;
  case 'mull':U.sel=[];return haz({t:'mulligan'});
  case 'ok':previos.push(JSON.stringify(S));var r=rival.ok();if(r)toast(r);return pinta();
  case 'contra':if(S.stack.indexOf(w.id)>=0)haz(S.cards[w.id].habil?{t:'resolver',id:w.id}:{t:'mover',id:w.id,a:'grave'});return;
  case 'nover':rival.ok&&(S.ia.wait={t:'pregunta',x:''},rival.ok('No corresponde que veas mi mano.'));return;
  case 'corta':if(ctl)ctl.abort();return rival.corta();case 'termina':return rival.termina();
  case 'sinobj':a=U.apunta;U.apunta=null;a.cb(null);return pinta();case 'noapunta':U.apunta=null;return pinta();
  case 'modoatq':U.atq=[];return pinta();case 'noatq':U.atq=null;return pinta();
  case 'atacar':ids=U.atq;U.atq=null;if(haz({t:'atacar',ids:ids},false)==='ocupado')return;if(rival&&S.atq)rival.consulta('bloqueos','ataque');return pinta();
  case 'dano':haz({t:'combate'});if(S&&S.seats.some(function(x){return x.life<=0}))toast('Alguien quedó sin vida. Revisa si terminó la partida.');return;case 'nodano':return haz({t:'fin_combate'});case 'blqok':return haz({t:'bloqueos_listos'});
  case 'resolver':return haz({t:'resolver',id:top});case 'pasar':if(top)return toast('Queda algo en la pila');return finDeTurno();case 'robar':return haz({t:'robar',n:1});
  case 'rendir':return rendir();case 'sig':return sigue();case 'cierra':var mz=muertos();calla();return haz({t:'terminar',g:mz[0]&&mz[1]?null:mz[0]?1:0});case 'sigo':U.sigo=true;return pinta();case 'acepta':return haz({t:'acepta'});case 'sigoturno':return haz({t:'fase',f:'main2'});
  case 'finmirar':return haz({t:'fin_mirar'});case 'mas':return mas(b);case 'dado':return dado(b);case 'alazar':return alAzar(b);case 'lado':U.lado=!U.lado;return pinta();case 'deshacer':return deshace();
  case 'ficha':var F=[['Goblin','1/1','R'],['Soldier','1/1','W'],['Saproling','1/1','G'],['Squirrel','1/1','G'],['Elephant','3/3','G'],['Beast','4/4','G'],['Wurm','6/6','G'],['Bird','1/1','W',['flying']],['Spirit','1/1','W',['flying']],['Pegasus','1/1','W',['flying']],['Angel','4/4','W',['flying']],['Goblin Soldier','1/1','RW'],['Bird','4/4','R',['flying']],['Zombie','2/2','B'],['Rat','1/1','B'],['Thrull','0/1','B'],['Serf','0/1','B'],['Snake','1/1','B',['deathtouch']]];
    return menuDe(b,'Crear ficha',F.map(function(f){return [f[0]+' '+f[1]+(f[3]?' '+f[3]:''),function(){haz({t:'ficha',nombre:f[0],pt:f[1],color:f[2],kw:f[3],n:1})}]}).concat([['Otra…',function(){pideTxt('Nombre, F/R, color, cantidad','Minion, 5/5, B, 1',function(v){var q=v.split(',').map(function(x){return x.trim()});haz({t:'ficha',nombre:q[0],pt:q[1],color:q[2],n:q[3]||1})})}]]));
  case 'aRobar':return haz({t:'fase',f:'main1'});case 'copiar':return copia();case 'nueva':return salir()}});
addEventListener('resize',function(){if(V){medidas();flechas()}});document.addEventListener('scroll',function(){if(V)flechas()},true);

/* ---------- flechas ---------- */
function centro(x){var e=/^s[01]$/.test(x)?$('.colu[data-jug="'+x[1]+'"] .vida'):$('.campo .ca[data-id="'+x+'"],.pila [data-id="'+x+'"]');if(!e&&V.cards[x]){var w=M.donde(V,x);if(w&&w.z==='grave')e=$('[data-z="grave,'+w.s+'"]')}
  if(!e)return null;var r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}
function trazo(a,b,cl,dat){var d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/d,uy=(b[1]-a[1])/d,k=Math.min(60,d*.18),mx=(a[0]+b[0])/2-uy*k,my=(a[1]+b[1])/2+ux*k,q=Math.atan2(b[1]-my,b[0]-mx),t=20,p=function(z){return (b[0]-t*Math.cos(q+z))+','+(b[1]-t*Math.sin(q+z))};
  return '<g class="'+cl+'" '+(dat||'')+'><path class="ancha" d="M'+a+'Q'+mx+','+my+' '+b+'"/><path class="linea" d="M'+a+'Q'+mx+','+my+' '+b+'"/><polygon points="'+b+' '+p(.5)+' '+p(-.5)+'"/>'+(dat?'<g class="x"><circle cx="'+(.49*a[0]+.42*mx+.09*b[0])+'" cy="'+(.49*a[1]+.42*my+.09*b[1])+'" r="11"/><text x="'+(.49*a[0]+.42*mx+.09*b[0])+'" y="'+(.49*a[1]+.42*my+.09*b[1]+5)+'">×</text></g>':'')+'</g>'}
function flechas(){var g=$('#flechas'),h='',ya={};if(!V){g.innerHTML='';return}
  function una(de,a,s){var k=de+'>'+a;if(ya[k])return;ya[k]=1;var p=centro(de),q=centro(a);if(p&&q)h+=trazo(p,q,s===yo?'mia':'suya','data-fl="'+esc(k)+'"')}
  (V.fl||[]).forEach(function(f){una(f.de,f.a,f.s)});V.stack.forEach(function(x){(V.cards[x].tg||[]).forEach(function(t){una(x,t,V.cards[x].ctl)})});
  V.seats.forEach(function(Q,s){Q.field.forEach(function(x){if(V.cards[x].blk)una(x,V.cards[x].blk,s)})});
  if(dr&&dr.der&&dr.on)h+=trazo([dr.x0,dr.y0],[dr.px,dr.py],'mia nueva');g.innerHTML=h}
$('#flechas').addEventListener('click',function(e){if(!e.target.closest('.x'))return;var g=e.target.closest('[data-fl]');var k=g.dataset.fl.split('>');if(V.cards[k[0]]&&V.cards[k[0]].blk===k[1])return;haz({t:'sin_flecha',id:k[0],a:k[1]})});

/* ---------- con otra persona ---------- */
function abreRed(cod,anf){
  rival=null;V=null;yo=anf?0:1;var mz=P.mio&&{n:P.mio.n,c:P.mio.c,l:P.mio.l},al=String(P.alias||lee('cubonoventas-mesa-alias')||(anf?'Anfitrión':'Invitado')).slice(0,20),uid=lee('cubonoventas-mesa-uid')||Math.random().toString(36).slice(2);pone('cubonoventas-mesa-uid',uid);
  red=window.MesaRed(cod,anf,{estado:function(x){redTxt=x;pinta()},
    abre:function(){if(!anf)red.manda({t:'hola',uid:uid,n:al,m:mz})},
    llega:function(m){
      if(anf){
        if(m.t==='hola'){if(S){if(S.uid!==m.uid){red.manda({t:'llena'});return}guarda();return pinta()}var o=limpiaMazo(m.m);if(!o)return red.manda({t:'err',x:'Tu mazo no se pudo leer'});
          S=M.nueva({modo:'amigo',nombres:[al,String(m.n||'Invitado').slice(0,20)],mazos:[mz,o]});S.uid=String(m.uid).slice(0,40);previos=[];guarda();return pinta()}
        if(!S)return;
        if(m.t==='act'){previos.push(JSON.stringify(S));if(previos.length>40)previos.shift();var e;try{e=M.act(S,1,m.a)}catch(x){e='Acción inválida';S=JSON.parse(previos[previos.length-1])}if(e)red.manda({t:'err',x:e});guarda();return pinta()}
        if(m.t==='deshacer'&&previos.length){S=JSON.parse(previos.pop());M.anota(S,1,'deshizo la última acción');guarda();pinta()}
      }else{if(m.t==='vista'){V=m.V;return pinta()}if(m.t==='err')toast(String(m.x).slice(0,200));if(m.t==='llena'){redTxt='Esa mesa ya tiene dos jugadores.';red.cierra();espera()}}}});
  pinta()}

/* ---------- partida ---------- */
if(window.indexedDB)traeImg();
window.MESA_PRUEBA={S:function(){return S},V:function(){return V},pon:function(s){S=s;guarda();pinta()}};
prep();
if(ESTATICA){var hm=/#mesa=([A-Za-z0-9]{5})/.exec(location.hash);if(hm){P.modo='amigo';P.cod=hm[1].toUpperCase();prep()}}
else{window.claude.use('sample').then(function(x){sample=x;if(!x&&!V)toast('Esta vista no permite que juegue Claude. Ábrela en claude.ai.')});window.claude.use('db').then(function(x){db=x;if(!x)return;if(V)pinta();var g=S?{S:S}:lee(K);if(g&&g.S){respalda(g.S);if(!S)pone(K,g)}})}
})();
