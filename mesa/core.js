/* Mesa Cubonoventas: estado de la partida y acciones. Sin DOM: corre igual en el navegador y en Node.
   No es un motor de reglas: cada acción mueve cartas o números, y los jugadores deciden qué corresponde.
   Un solo estado S vive en quien abre la mesa; cada asiento recibe vista(S, asiento), que no trae
   la mano del otro, ni el orden de las bibliotecas, ni las cartas boca abajo. */
(function(root){
'use strict';
var CARTAS=root.MESA_CARTAS||(typeof require==='function'?require('./cartas.node.js'):[]);
var POR={};CARTAS.forEach(function(c){POR[c.n]=c});
[['Plains','W'],['Island','U'],['Swamp','B'],['Mountain','R'],['Forest','G']].forEach(function(b){
  POR[b[0]]={n:b[0],t:'Basic Land — '+b[0],m:0,mn:[b[1]],bas:1}});
var FASES=['untap','upkeep','draw','main1','combat','main2','end'];
var ZONAS=['hand','lib','grave','exile','field'],NZ={hand:'la mano',lib:'la biblioteca',grave:'el cementerio',exile:'el exilio',field:'la mesa',stack:'la pila'};
function azar(n){return Math.floor(Math.random()*n)}
function mezclar(a){for(var i=a.length-1;i>0;i--){var j=azar(i+1),t=a[i];a[i]=a[j];a[j]=t}return a}
function nid(S){var x;do{x=(Math.floor(Math.random()*46656)+46656).toString(36).slice(-3)}while(S.cards[x]||/^\d+$/.test(x));return x}
function dat(c){return c.tok||POR[c.copia||c.n]||{n:c.n,t:'?',m:0}}
function es(c,t){return !c.fd&&dat(c).t.indexOf(t)>=0}
function tierra(c){return es(c,'Land')}
function criatura(c){return c.fd||!!c.anim||es(c,'Creature')}
function permanente(d){return !/Instant|Sorcery/.test(d.t)}

/* ---------- crear ---------- */
function asiento(nombre,mazo){return {name:nombre,mazo:mazo.n||'Mazo',life:20,hand:[],lib:[],grave:[],exile:[],field:[],pool:'',tierras:0,rev:false,look:null,mull:0,listo:false}}
function lista(m){var l=(m.c||[]).map(function(x){return typeof x==='number'?CARTAS[x].n:x});
  for(var b in (m.l||{}))for(var i=0;i<m.l[b];i++)l.push(b);return l}
function nueva(op){
  var S={v:1,modo:op.modo||'solo',cards:{},stack:[],turn:op.primero==null?azar(2):op.primero,tn:1,fase:'main1',log:[],robo:false,t0:Date.now(),fin:null};
  if(op.primero==null&&op.mazos.length>1){var d1,d2;do{d1=azar(20)+1;d2=azar(20)+1}while(d1===d2);S.dado=[d1,d2];S.turn=d1>d2?0:1}
  if(op.mazos.length>1)S.serie=op.serie||{n:1,g:[0,0],vio:[[],[]]};
  S.primero=S.turn;S.seats=op.mazos.map(function(m,i){return asiento(op.nombres[i],m)});
  op.mazos.forEach(function(m,i){mezclar(lista(m)).forEach(function(n){var id=nid(S);S.cards[id]={id:id,n:n,o:i};S.seats[i].lib.push(id)});robar(S,i,7)});
  if(S.dado)S.dado.forEach(function(d,i){anota(S,i,'tira un dado de 20: '+d)});
  if(op.serie)anota(S,null,'Partida '+S.serie.n+' de la serie, van '+S.serie.g.join(' a ')+'.');
  anota(S,null,'Parte '+S.seats[S.turn].name+(op.serie&&op.primero!=null?', que perdió la anterior':'')+'. Quien parte no roba en su primer turno.');
  return S}
// Partida siguiente con los mismos mazos: parte quien perdió. Con la serie ya ganada (dos partidas), empieza otra.
function siguiente(S){
  var se=S.serie,otra=se&&Math.max(se.g[0],se.g[1])>=2,g=S.fin&&S.fin.g,mz=S.seats.map(function(P,i){return {n:P.mazo,c:Object.keys(S.cards).filter(function(x){var c=S.cards[x];return c.o===i&&!c.tok}).map(function(x){return S.cards[x].n})}});
  if(se&&!otra){se=JSON.parse(JSON.stringify(se));se.n++;S.seats.forEach(function(P,i){campo(S).concat(S.seats[0].grave,S.seats[1].grave,S.seats[0].exile,S.seats[1].exile).forEach(function(x){var c=S.cards[x];if(c.o===i&&!c.tok&&!c.fd&&!tierra(c)&&se.vio[i].indexOf(c.n)<0)se.vio[i].push(c.n)})})}else se=null;
  var N=nueva({modo:S.modo,nombres:S.seats.map(function(P){return P.name}),mazos:mz,serie:se,primero:S.seats.length<2?0:se&&g!=null?1-g:null});
  ['op','secreto','uid'].forEach(function(k){if(S[k]!==undefined)N[k]=S[k]});
  Object.keys(S).forEach(function(k){delete S[k]});for(var k in N)S[k]=N[k]}
function robar(S,s,n){var P=S.seats[s],r=[];while(n-->0){if(!P.lib.length){P.sinmazo=true;anota(S,s,'no tiene cartas para robar');break}var id=P.lib.shift();P.hand.push(id);r.push(id)}return r}
function anota(S,s,x,priv){S.log.push({s:s,x:x,p:priv||null,n:S.tn});if(S.log.length>900)S.log.splice(0,100)}

/* ---------- consultas ---------- */
function donde(S,id){
  var i=S.stack.indexOf(id);if(i>=0)return {z:'stack',s:S.cards[id].ctl,i:i};
  for(var s=0;s<S.seats.length;s++)for(var k=0;k<ZONAS.length;k++){i=S.seats[s][ZONAS[k]].indexOf(id);if(i>=0)return {z:ZONAS[k],s:s,i:i}}
  return null}
function campo(S){return S.seats[0].field.concat(S.seats[1]?S.seats[1].field:[])}
function auras(S,id){return campo(S).filter(function(x){return S.cards[x]&&S.cards[x].att===id})}
function cuenta(S,ids,f){return ids.filter(function(x){return S.cards[x]&&f(S.cards[x])}).length}
function colores(c){if(c.fd)return '';return dat(c).k||''}
function kws(S,id){var c=S.cards[id],r=c.fd?[]:(dat(c).kw||[]).slice();if(c.kw)r=r.concat(c.kw);
  auras(S,id).forEach(function(a){var d=dat(S.cards[a]);if(d.ak&&!S.cards[a].fd)r=r.concat(d.ak)});return r}
function tiene(S,id,k){return kws(S,id).indexOf(k)>=0}
// Fuerza/resistencia visible: base + contadores + modificadores + auras y anthems de efecto fijo.
function fr(S,id){
  var c=S.cards[id],d=dat(c),p,t,w=donde(S,id),ctl=w?w.s:c.o;
  if(c.fd){p=2;t=2}else if(c.pt){p=c.pt[0];t=c.pt[1]}else{var m=/^(-?\d+|\*)\/(-?\d+|\*)$/.exec(d.pt||'');if(!m)return null;p=m[1]==='*'?0:+m[1];t=m[2]==='*'?0:+m[2]}
  if(!c.fd){
    if(d.n==='Multani, Maro-Sorcerer')p=t=S.seats.reduce(function(a,q){return a+(q.hand.length||q.handN||0)},0);
    var tod=campo(S),enc=function(q){return !q.fd&&dat(q).t.indexOf('Enchantment')>=0};
    if(d.th&&S.seats[ctl].grave.length>=7){p+=d.th;t+=d.th}
    if(d.n==='Kird Ape'&&cuenta(S,S.seats[ctl].field,function(q){return es(q,'Forest')})){p+=1;t+=2}
    if(d.n==='Skyshroud Elite'&&S.seats[1-ctl]&&cuenta(S,S.seats[1-ctl].field,function(q){return tierra(q)&&!dat(q).bas})){p+=1;t+=2}
    if(d.n==='Yavimaya Enchantress'){var e=cuenta(S,tod,enc);p+=e;t+=e}
    if(d.n==='Radiant, Archangel'){var v=tod.filter(function(x){return x!==id&&S.cards[x]&&criatura(S.cards[x])&&tiene(S,x,'flying')}).length;p+=v;t+=v}
  }
  if(w&&w.z==='field'){
    auras(S,id).forEach(function(a){var ac=S.cards[a],ad=dat(ac);if(ac.fd)return;if(ad.au){p+=ad.au[0];t+=ad.au[1]}
      if(ad.n==='Ancestral Mask'){var n=2*(cuenta(S,campo(S),function(q){return !q.fd&&dat(q).t.indexOf('Enchantment')>=0})-1);p+=n;t+=n}
      if(ad.n==='Blanchwood Armor'){var ws=donde(S,a).s,f=cuenta(S,S.seats[ws].field,function(q){return es(q,'Forest')});p+=f;t+=f}});
    S.seats.forEach(function(P,s){P.field.forEach(function(x){var q=S.cards[x];if(!q||q.fd)return;
      if(q.n==='Glorious Anthem'&&s===ctl||q.n==='Crusade'&&colores(c).indexOf('W')>=0||q.n==='Deranged Hermit'&&(d.n==='Squirrel'||es(c,'Squirrel'))){p++;t++}})});
  }
  var k=c.cnt||{};p+=(k['+1/+1']||0)-(k['-1/-1']||0);t+=(k['+1/+1']||0)-(k['-1/-1']||0);
  if(k['-0/-1'])t-=k['-0/-1'];if(k['-2/-1']){p-=2*k['-2/-1'];t-=k['-2/-1']}
  if(c.mod){p+=c.mod[0];t+=c.mod[1]}
  return [p,t]}

/* ---------- maná ---------- */
function simbolos(coste){return (String(coste||'').match(/\{[^}]+\}/g)||[]).map(function(x){return x.slice(1,-1).toUpperCase()})}
// Calcula un pago: {e:motivo} si no alcanza; si alcanza, {sobra:maná que queda en la reserva, duele:[[id,daño]]}.
function calcula(S,s,ids,coste,x){
  var u=[],gen=0,pips=[],fil=[],P=S.seats[s],i;
  for(i=0;i<ids.length;i++){var c=S.cards[ids[i]],d=c&&dat(c);
    if(!c||P.field.indexOf(ids[i])<0)return {e:'no controla '+(c?nom(c):ids[i])};
    if(!d.mn||c.fd)return {e:nom(c)+' no da maná'};
    if(c.tap)return {e:nom(c)+' ya está girada'};
    if(ids.indexOf(ids[i])!==i)return {e:nom(c)+' está repetida'};
    if(criatura(c)&&c.sick&&!tiene(S,c.id,'haste'))return {e:nom(c)+' acaba de entrar y no puede girarse'};
    d.mn.forEach(function(q){u.push({c:q,id:c.id})});
    auras(S,c.id).forEach(function(a){if(S.cards[a].n==='Wild Growth')u.push({c:'G'});if(S.cards[a].n==='Fertile Ground')u.push({c:'WUBRG'})});
    if(d.mc)fil.push(c.id)}
  (P.pool||'').split('').forEach(function(q){u.push({c:q,r:1})});
  simbolos(coste).forEach(function(q){if(q==='X')gen+=+x||0;else if(/^\d+$/.test(q))gen+=+q;else if('WUBRG'.indexOf(q)>=0)pips.push(q);else gen++});
  if(u.length-fil.length<gen+pips.length)return {e:'paga '+(u.length-fil.length)+' de maná y el coste es '+(gen+pips.length)};
  function pena(z,k){return z.id&&dolor(dat(S.cards[z.id]),k)?2:z.r?0:1}
  // Skycloud Expanse y similares: su {1} se paga con maná de otra fuente ya disponible, nunca con el propio.
  function filtra(l,ya){if(!l.length)return enc(0);
    return l.some(function(f){var visto={},resto=l.filter(function(q){return q!==f});
      return u.filter(function(z){var k=z.c+(z.r?'r':'')+(fil.indexOf(z.id)>=0?z.id:'');if(z.u||z.id===f||fil.indexOf(z.id)>=0&&ya.indexOf(z.id)<0||visto[k])return false;return visto[k]=1}).sort(function(a,b){return pena(a,a.c[0])-pena(b,b.c[0])||a.c.length-b.c.length}).some(function(z){
        z.u=z.c.indexOf('C')>=0?'C':z.c[0];if(filtra(resto,ya.concat(f)))return true;z.u=null;return false})})}
  function enc(k){if(k===pips.length)return true;
    return u.filter(function(z){return !z.u&&z.c.indexOf(pips[k])>=0}).sort(function(a,b){return pena(a,pips[k])-pena(b,pips[k])||a.c.length-b.c.length}).some(function(z){z.u=pips[k];if(enc(k+1))return true;z.u=null;return false})}
  if(!filtra(fil,[]))return {e:'faltan colores para '+coste};
  u.filter(function(z){return !z.u}).sort(function(a,b){return (b.r||0)-(a.r||0)}).slice(0,gen).forEach(function(z){z.u=z.c.indexOf('C')>=0?'C':z.c[0]});
  return {sobra:u.filter(function(z){return !z.u}).map(function(z){return z.c.indexOf('C')>=0?'C':z.c[0]}).join(''),duele:u.filter(function(z){return z.id&&z.u&&dolor(dat(S.cards[z.id]),z.u)}).map(function(z){return z.id})}}
function pago(S,s,ids,coste,x){return calcula(S,s,ids,coste,x).e||''}
// tierras y fuentes que cobran 1 vida al dar ese color
function dolor(d,k){if(!d.mn)return false;if(['Barbarian Ring','Cephalid Coliseum','Elves of Deep Shadow','Phyrexian Lens'].indexOf(d.n)>=0)return true;return k!=='C'&&d.mn[0].length>2&&d.mn[0].indexOf('C')>=0&&!/^Tainted/.test(d.n)}
function alGirar(S,s,id){var k=S.cards[id];if(k.n==='City of Brass')vida(S,s,-1,k.n);if(k.n==='Gemstone Mine'){k.cnt=k.cnt||{};k.cnt.mining=(k.cnt.mining||1)-1;if(k.cnt.mining<=0){anota(S,s,'sacrifica Gemstone Mine');mover(S,id,'grave')}}}
function nom(c){return c.fd?'una carta boca abajo':c.n}
function manaLibre(S,s){return S.seats[s].field.reduce(function(a,id){var c=S.cards[id],d=dat(c);return a+(c&&d.mn&&!c.tap&&!c.fd&&!(criatura(c)&&c.sick)?d.mn.length-(d.mc||0):0)},0)+(S.seats[s].pool||'').length}

/* ---------- mover ---------- */
// Una criatura con resistencia 0 o menos, o con daño letal tras un contador, va al cementerio.
function sinResistencia(S,id){var c=S.cards[id],w=c&&donde(S,id),f=w&&w.z==='field'&&criatura(c)&&fr(S,id);if(!f)return;if(f[1]<=0){anota(S,null,nom(c)+' muere (resistencia '+f[1]+')');mover(S,id,'grave')}else if(c.dmg>=f[1])destruye(S,id,'daño')}
function limpia(c){['tap','cnt','dmg','mod','att','fd','pt','anim','sick','atk','blk','regen','nota','kw','tg','x','ctl','de','fijo','copia','echo','nunt','bloqueada','raiz'].forEach(function(k){delete c[k]})}
function saca(S,id){var w=donde(S,id);if(!w)return null;(w.z==='stack'?S.stack:S.seats[w.s][w.z]).splice(w.i,1);return w}
function mover(S,id,a,op){
  op=op||{};var c=S.cards[id];if(!c)return null;var w=saca(S,id);if(!w)return null;
  var dueno=c.o;
  if(w.z==='field'&&a!=='field'){
    auras(S,id).forEach(function(x){if(es(S.cards[x],'Aura')){anota(S,null,nom(S.cards[x])+' se queda sin criatura y va al cementerio');mover(S,x,'grave')}else delete S.cards[x].att});
    if(c.fd)anota(S,null,'La carta boca abajo era '+c.n);
    campo(S).forEach(function(x){if(S.cards[x].blk===id)delete S.cards[x].blk});
  }
  if(c.tok&&a!=='field'){delete S.cards[id];return w}
  if(!(w.z==='stack'&&a==='field')&&w.z!==a||a==='stack')limpia(c);
  if(a==='field'){
    var s=op.s==null?(w.s==null?dueno:w.s):op.s;delete c.ctl;delete c.de;delete c.x;
    if(w.z!=='field'){c.sick=true;if(op.fd)c.fd=true;if(op.tap||!c.fd&&dat(c).et)c.tap=true;var q=!c.fd&&dat(c).cn;if(q){c.cnt={};c.cnt[q[0]]=q[1]}}
    else if(w.s!==s)c.sick=true;
    S.seats[s].field.push(id)}
  else if(a==='stack'){c.ctl=op.s==null?dueno:op.s;c.de=w.z;if(op.fd)c.fd=true;S.stack.push(id)}
  else{var z=S.seats[dueno][a];if(a==='lib'&&op.pos!=='bottom'){z.splice(Math.max(0,+op.pos||0),0,id)}else z.push(id)}
  return w}
function rebaraja(S,s){ // nuevos ids: nadie puede seguir una carta conocida dentro de la biblioteca
  var P=S.seats[s];var v=P.lib;P.lib=mezclar(v.map(function(id){var c=S.cards[id],n=nid(S);c.id=n;S.cards[n]=c;return n}));v.forEach(function(id){delete S.cards[id]});P.look=null}
function destruye(S,id,porque){
  var c=S.cards[id];if(!c)return;
  if(c.regen){c.regen--;c.tap=true;c.dmg=0;delete c.atk;delete c.blk;anota(S,null,nom(c)+' se regenera');return}
  anota(S,null,nom(c)+' muere'+(porque?' ('+porque+')':''));mover(S,id,'grave')}

/* ---------- combate ---------- */
function protegido(S,id,fuente){var k=kws(S,id),f=S.cards[fuente],cl=colores(f);
  return k.some(function(q){return q==='proC'||/^pro[WUBRG]$/.test(q)&&cl.indexOf(q[3])>=0})||S.cards[id].n==='Cho-Manno, Revolutionary'}
function combate(S){
  var at=S.seats[S.turn].field.filter(function(x){return S.cards[x].atk}),df=1-S.turn;if(!at.length)return 'No hay atacantes';
  var bl={};at.forEach(function(a){bl[a]=campo(S).filter(function(x){return S.cards[x].blk===a})});
  var bloq={};at.forEach(function(a){bloq[a]=bl[a].length>0||S.cards[a].bloqueada});
  var hayFS=at.concat([].concat.apply([],at.map(function(a){return bl[a]}))).some(function(x){return tiene(S,x,'first strike')});
  function vive(x){var w=S.cards[x]&&donde(S,x);return w&&w.z==='field'}
  function pega(paso){
    var dano=[],jug=0;
    function hiere(de,a,n){if(n<=0)return;if(protegido(S,a,de)){anota(S,null,nom(S.cards[a])+' previene el daño de '+nom(S.cards[de]));return}dano.push([de,a,n])}
    function turno(x){var f=tiene(S,x,'first strike');return hayFS?(paso===1?f:!f):paso===2}
    at.forEach(function(a){if(!vive(a))return;var B=bl[a].filter(vive);
      if(turno(a)){var p=Math.max(0,fr(S,a)[0]);
        if(!bloq[a]){if(p){jug+=p;gana(a,p);anota(S,null,nom(S.cards[a])+' hace '+p+' a '+S.seats[df].name)}}
        else{B.forEach(function(b,i){var let0=Math.max(0,fr(S,b)[1]-(S.cards[b].dmg||0)),n=Math.min(p,let0);if(i===B.length-1&&!tiene(S,a,'trample'))n=p;p-=n;hiere(a,b,n)});
          if(p>0&&tiene(S,a,'trample')){jug+=p;gana(a,p);anota(S,null,nom(S.cards[a])+' pasa '+p+' de daño con trample')}}}
      B.forEach(function(b){if(turno(b))hiere(b,a,Math.max(0,fr(S,b)[0]))})});
    S.seats[df].life-=jug;
    dano.forEach(function(d){var c=S.cards[d[1]];c.dmg=(c.dmg||0)+d[2];gana(d[0],d[2]);if(tiene(S,d[0],'deathtouch'))c.mt=1;anota(S,null,nom(S.cards[d[0]])+' hace '+d[2]+' a '+nom(c))});
    at.concat(campo(S).filter(function(x){return S.cards[x].blk})).forEach(function(x){if(!vive(x))return;var c=S.cards[x],f=fr(S,x);if(f&&((c.dmg||0)>=f[1]||c.mt)){delete c.mt;destruye(S,x,'daño de combate')}});
  }
  function gana(x,n){var c=S.cards[x],v=(!c.fd&&dat(c).ll?1:0);var s=donde(S,x).s;if(v)vida(S,s,n,nom(c));
    auras(S,x).forEach(function(a){if(dat(S.cards[a]).ll)vida(S,donde(S,a).s,n,S.cards[a].n)})}
  if(hayFS)pega(1);pega(2);
  finCombate(S);return ''}
function finCombate(S){campo(S).forEach(function(x){var c=S.cards[x];delete c.atk;delete c.blk;delete c.bloqueada});S.fase='main2';S.atq=false;S.blqOk=false;S.seats.forEach(function(P){P.pool=''})}
function vida(S,s,d,por){S.seats[s].life+=d;anota(S,null,S.seats[s].name+(d<0?' pierde '+(-d):' gana '+d)+' de vida'+(por?' ('+por+')':'')+': '+S.seats[s].life)}

/* ---------- turnos ---------- */
function finTurno(S){campo(S).forEach(function(x){var c=S.cards[x];delete c.dmg;delete c.mod;delete c.regen;delete c.atk;delete c.blk;delete c.bloqueada;delete c.kw;delete c.anim;if(!c.fijo)delete c.pt});S.atq=false;S.blqOk=false;S.seats.forEach(function(P){P.pool=''});S.fl=[]}
function inicioTurno(S,s){
  S.turn=s;S.tn++;S.fase='main1';S.pide=null;var P=S.seats[s];P.tierras=0;
  P.field.forEach(function(x){var c=S.cards[x],d=dat(c);c.sick=false;
    if(c.tap&&!c.nunt&&!(d.nu&&!c.fd))c.tap=false});
  anota(S,null,'── Turno '+S.tn+': '+P.name+' ──');S.log[S.log.length-1].t=1;
  var av=avisos(S,s,'up');av.forEach(function(n){anota(S,null,'Mantención: '+n)});
  S.porRobar=true;if(av.length)S.fase='upkeep';else robaTurno(S,s)} // con algo en la mantención, la carta del turno espera
function robaTurno(S,s){S.porRobar=false;var r=robar(S,s,1);if(r.length)anota(S,s,'roba',{s:s,x:'robas '+S.cards[r[0]].n})}
// cartas con algo que hacer en la mantención (up) o al final del turno (en)
function avisos(S,s,k){
  var r=[];S.seats.forEach(function(P,i){P.field.forEach(function(x){var c=S.cards[x],d=dat(c);if(c.fd||!d[k])return;
    if(k==='up'&&!(d.up===2||d.up===1&&i===s||d.up===3&&i!==s))return;
    if(k==='up'&&d.ec&&!(c.echo!==true&&i===s))return;
    if(d.n==='Thran Quarry'&&cuenta(S,P.field,function(q){return criatura(q)}))return;
    if(d.n==='Pestilence'&&k==='en'&&cuenta(S,campo(S),criatura))return;
    if(d.n==='Breeding Pit'&&k==='en'&&i!==s)return;
    r.push(d.n+(d.ec&&k==='up'?' (echo '+d.ec+')':''));if(k==='up'&&d.ec)c.echo=true})});
  if(k==='up')S.seats[s].grave.forEach(function(x){if(dat(S.cards[x]).ug)r.push(S.cards[x].n+' (en el cementerio)')});
  return r}

/* ---------- acciones ---------- */
function num(v,a,b){v=Math.round(+v);if(!isFinite(v))v=0;return Math.max(a,Math.min(b,v))}
function txt(v,n){return String(v==null?'':v).replace(/\s+/g,' ').slice(0,n||200)}
// by: asiento que actúa. Devuelve '' o un mensaje de error. Nunca lanza por datos raros de afuera.
/* ---------- habilidades ----------
   Lee las habilidades activadas de la nota de una carta ("coste: efecto") y dice qué parte puede hacer la mesa. */
var EFECTOS=['regenerar','mod','gana_kw','girar','fr','contador','vida','dano','destruir','robar','mover','ficha','mirar','mana'];
var NUM={un:1,una:1,dos:2,tres:3};
function numero(x){return NUM[x]||parseInt(x,10)||1}
function habilidad(tx,zona){
  var pre=/^((?:(?:En el cementerio|En tu mantención|en tu mantención|Threshold|Reglas de la casa)[,:] )*)(.*)$/.exec(tx),m=/^((?:\{|gira\b|sacrif|descarta|quita)[^:]*): (.+)$/i.exec(pre[2]);if(!m)return null;
  var k=m[1].toLowerCase(),e=m[2].replace(/\.$/,''),h={x:tx.replace(/\.$/,''),coste:(m[1].match(/\{[^}]+\}/g)||[]).join(''),pasos:[],ef:[],falta:[]},q;
  if(/En el cementerio/.test(pre[1])||/^(vuelve )?del cementerio/.test(e)?zona!=='grave':zona!=='field')return null;
  if(/^un maná/.test(e))return null;
  if(q=/gira otras (\S+)/.exec(k))h.pasos.push({v:'girar',n:numero(q[1]),que:'criaturas enderezadas tuyas'});if(/\bgira\b(?! otras)/.test(k))h.gira=1;
  if(/sacrif[ií]cal[oa]|sacrifica el aura/.test(k))h.sac=1;else if(q=/sacrifica (\S+) (\S+)/.exec(k))h.pasos.push({v:'grave',n:numero(q[1]),que:q[2],z:'field'});
  if(/descarta 1 al azar/.test(k))h.azar=1;else if(q=/descarta (\S+) ?(\S+)?/.exec(k))h.pasos.push({v:'grave',n:numero(q[1]),que:q[2]||'carta',z:'hand'});
  if(/quita un|quítalo/.test(k))h.quita=1;if(q=/exilia (\d+) cartas de tu cementerio/.exec(k))h.falta.push('exilia '+q[1]+' cartas de tu cementerio');
  if(q=/^agrega ((?:\{[^}]+\})+)/.exec(e))h.mana=simbolos(q[1]).join('');
  else if(/^regenera/.test(e))h.ef.push({t:'regenerar',id:/^regenera la criatura/.test(e)?'H':'Y'});
  else if(/^se endereza/.test(e))h.ef.push({t:'girar',ids:['Y'],v:false,id:'Y'});
  else if(/^vuela/.test(e))h.ef.push({t:'gana_kw',id:'Y',k:'flying'});else if(/^shroud/.test(e))h.ef.push({t:'gana_kw',id:'Y',k:'shroud'});
  else if(/^una criatura vuela/.test(e)){h.obj='una criatura';h.ef.push({t:'gana_kw',id:'T',k:'flying'})}
  else if(/^una criatura tuya gana protección de un color/.test(e)){h.obj='una criatura tuya';h.color=1;h.ef.push({t:'gana_kw',id:'T',k:'pro'})}
  else if(q=/^([+-]\d+)\/([+-]\d+)( an? | a una? )?/.exec(e)){if(q[3])h.obj=e.slice(q[0].length-q[3].length+3).replace(/ este turno$/,'');h.ef.push({t:'mod',id:q[3]?'T':'Y',p:+q[1],r:+q[2]})}
  else if(q=/^(\d+)\/(\d+) .*este turno/.exec(e)){h.ef.push({t:'fr',id:'Y',p:+q[1],r:+q[2],turno:true});[['volador','flying'],['first strike','first strike'],['trample','trample']].forEach(function(z){if(e.indexOf(z[0])>=0)h.ef.push({t:'gana_kw',id:'Y',k:z[1]})})}
  else if(q=/^contador ([+-]\d\/[+-]\d)( a una criatura)?$/.exec(e)){if(q[2])h.obj='una criatura';h.ef.push({t:'contador',id:q[2]?'T':'Y',k:q[1],d:1})}
  else if((q=/^(\d+) daño(?! a cada)/.exec(e))){h.obj=/a una criatura/.test(e)?'una criatura':/a un jugador/.test(e)?'un jugador':'una criatura o la vida de un jugador';h.ef.push({t:'golpe',n:+q[1]});if(q=/y (\d+)(?: daño)? a ti/.exec(e))h.ef.push({t:'vida',s:'Y',d:-q[1]});if(/y robas 1/.test(e))h.ef.push({t:'robar',n:1})}
  else if(q=/^robas? (\d+)/.exec(e))h.ef.push({t:'robar',n:+q[1]});
  else if(q=/^ganas (\d+) vidas/.exec(e))h.ef.push({t:'vida',s:'Y',d:+q[1]});
  else if(/^busca /.test(e))h.ef.push({t:'mirar',n:'todo'});
  else if(q=/^(gira|destruye|devuelve|exilia) (una? .*)$/.exec(e)){h.obj=q[2].replace(/( a la mano|, sin regenerar|;.*)$/,'');h.ef.push(q[1]==='gira'?{t:'girar',ids:['T'],id:'T',v:true}:q[1]==='devuelve'?{t:'mover',id:'T',a:'hand'}:q[1]==='exilia'?{t:'mover',id:'T',a:'exile'}:/sin regenerar/.test(e)?{t:'mover',id:'T',a:'grave'}:{t:'destruir',id:'T'})}
  else if(q=/^(?:vuelve )?del cementerio a la (mesa|mano)/.exec(e))h.ef.push({t:'mover',id:'Y',yo:1,a:q[1]==='mesa'?'field':'hand',tap:/girado/.test(e)});
  else if(q=/^(Pegasus|Soldier|Squirrel) (\d\/\d)( volador)?$/.exec(e))h.ef.push({t:'ficha',nombre:q[1],pt:q[2],color:q[1]==='Squirrel'?'G':'W',n:1,kw:q[3]?['flying']:[]});
  return h}
function habilidades(S,id){
  var c=S.cards[id],w=c&&donde(S,id);if(!w||c.fd)return [];var d=dat(c),r=[];
  String(d.x||'').split(/\.\s+(?=[A-Z{])/).forEach(function(t){var h=habilidad(t,w.z);if(h)r.push(h)});
  if(w.z==='field')auras(S,id).forEach(function(a){var q=/gana "([^"]+)"/i.exec(dat(S.cards[a]).x||''),h=q&&habilidad(q[1].replace(/^g/,'G'),'field');if(h)r.push(h)});
  return r}
function act(S,by,a){var e=act0(S,by,a);if(S.fl&&S.fl.length)S.fl=S.fl.filter(function(q){function ok(x){if(/^s[01]$/.test(x))return !!S.seats[+x[1]];var w=S.cards[x]&&donde(S,x);return w&&(w.z==='field'||w.z==='stack'||w.z==='grave')}return ok(q.de)&&ok(q.a)});return e}
var LISTO={}; // marca interna: el otro jugador aceptó el fin del turno
function act0(S,by,a){
  if(!a||typeof a!=='object'||(by!==0&&by!==1)||!S.seats[by])return 'Acción inválida';
  var P=S.seats[by],yo=P.name,c=a.id!=null?S.cards[a.id]:null,w=c?donde(S,a.id):null,ids=Array.isArray(a.ids)?a.ids.filter(function(x,i,l){return typeof x==='string'&&S.cards[x]&&l.indexOf(x)===i}):[];
  if(a.id!=null&&!w)return 'Esa carta ya no está';
  function oculta(q){return (q.z==='hand'||q.z==='lib')&&q.s!==by&&!(q.z==='hand'&&S.seats[q.s].rev)}
  if(w&&oculta(w))return 'Esa carta no es visible para ti';
  if(w&&w.z==='lib'&&!P.look)return 'No estás mirando la biblioteca';
  var s2=a.s===0||a.s===1?a.s:by,n;
  switch(a.t){
  case 'mover':
    var z=a.a;if(ZONAS.concat('stack').indexOf(z)<0)return 'Zona inválida';
    if(z==='field'&&w.z==='hand'&&tierra(c)&&!a.fd&&w.s===by){if(S.turn===by)P.tierras++;anota(S,by,'juega '+c.n+(P.tierras>1&&S.turn===by?' ('+P.tierras+'.ª tierra del turno)':''))}
    else if(z==='stack'){anota(S,by,(a.fd?'lanza una criatura boca abajo':'lanza '+c.n)+(w.z!=='hand'?' desde '+NZ[w.z]:'')+(a.x?', X='+num(a.x,0,99):''))}
    else if(w.z==='field'&&z==='field'){if(a.s!=null&&a.s!==w.s)anota(S,null,S.seats[a.s].name+' toma el control de '+nom(c))}
    else if(w.z==='hand'&&z==='grave')anota(S,w.s,'descarta '+c.n);
    else{var priv=(w.z==='hand'||w.z==='lib')&&(z==='hand'||z==='lib')||a.fd;
      var quien=w.s===by||w.z==='stack'?by:by;
      anota(S,quien,'mueve '+(priv?'una carta':nom(c))+' de '+NZ[w.z]+' a '+NZ[z]+(z==='lib'?(a.pos==='bottom'?' (al fondo)':' (arriba)'):''),priv?{s:w.s,x:'mueves '+c.n+' de '+NZ[w.z]+' a '+NZ[z]}:null)}
    if(w.z==='lib'&&typeof P.look==='number'&&(z!=='lib'||a.pos==='bottom'))P.look=Math.max(0,P.look-1)||null;
    mover(S,a.id,z,{pos:a.pos,s:z==='field'?(a.s!=null?a.s:w.z==='field'||w.z==='stack'?w.s:by):by,fd:!!a.fd,tap:!!a.tap});
    if(z==='stack'&&S.cards[a.id]){if(a.x)c.x=num(a.x,0,99);if(Array.isArray(a.tg))c.tg=a.tg.slice(0,6).map(function(q){return txt(q,40)})}
    return '';
  case 'objetivo':if(w.z!=='stack')return 'No está en la pila';c.tg=(a.tg||[]).slice(0,6).map(function(q){return txt(q,40)});anota(S,by,'elige objetivo para '+nom(c)+': '+c.tg.map(function(q){return q==='s0'||q==='s1'?S.seats[+q[1]].name:S.cards[q]?nom(S.cards[q]):q}).join(', '));return '';
  case 'resolver':
    if(w.z!=='stack')return 'No está en la pila';
    if(c.habil){S.stack.splice(w.i,1);anota(S,null,'Se resuelve: '+c.n);delete S.cards[a.id];
      (c.ef||[]).forEach(function(e){var q=e.id&&S.cards[e.id]&&donde(S,e.id);if(e.id&&(!q||q.z!=='field'&&!(e.t==='mover'&&q.z==='grave'&&e.yo)))return;act0(S,c.ctl,e)});return ''}
    var d=dat(c),ob=c.tg&&c.tg[0],perm=c.fd||permanente(d),fl=c.de==='grave',ctl=c.ctl,x=c.x;
    anota(S,null,'Se resuelve '+(c.fd?'la criatura boca abajo':c.n));
    if(!perm){mover(S,a.id,fl?'exile':(a.mano?'hand':'grave'));return ''}
    mover(S,a.id,'field',{s:ctl,fd:c.fd});if(x)c.x=x;
    if(!c.fd&&/Aura/.test(d.t)&&ob&&S.cards[ob]&&donde(S,ob)&&donde(S,ob).z==='field'){c.att=ob;
      if(d.n==='Control Magic'||d.n==='Abduction'){if(d.n==='Abduction')S.cards[ob].tap=false;if(donde(S,ob).s!==ctl){anota(S,null,S.seats[ctl].name+' toma el control de '+nom(S.cards[ob]));mover(S,ob,'field',{s:ctl})}}}
    return '';
  case 'habilidad':var h=nid(S);S.cards[h]={tg:Array.isArray(a.tg)?a.tg.slice(0,6).map(function(q){return txt(q,40)}):undefined,id:h,n:txt(a.x,160)||'Habilidad',o:by,ctl:by,habil:1,ef:Array.isArray(a.ef)?a.ef.filter(function(e){return e&&EFECTOS.indexOf(e.t)>=0}).slice(0,6):undefined,src:c?a.id:null,tok:{n:txt(a.x,160),t:'Habilidad',m:0}};S.stack.push(h);anota(S,by,'activa'+(c?' '+nom(c):'')+': '+txt(a.x,160));return '';
  case 'girar':ids.forEach(function(x){var q=donde(S,x);if(!q||q.z!=='field')return;var k=S.cards[x];k.tap=a.v==null?!k.tap:!!a.v;
      if(k.tap&&k.n==='City of Brass')vida(S,q.s,-1,'City of Brass')});
    var g=ids.filter(function(x){return S.cards[x].tap}),e=ids.filter(function(x){return !S.cards[x].tap});
    if(g.length)anota(S,by,'gira '+g.map(function(x){return nom(S.cards[x])}).join(', '));if(e.length)anota(S,by,'endereza '+e.map(function(x){return nom(S.cards[x])}).join(', '));return '';
  case 'enderezar_todo':P.field.forEach(function(x){S.cards[x].tap=false});anota(S,by,'endereza todo');return '';
  case 'nunt':c.nunt=!c.nunt;anota(S,by,nom(c)+(c.nunt?' no se endereza en su paso de enderezar':' se endereza normalmente'));return '';
  case 'contador':n=num(a.d,-99,99);var kk=txt(a.k,20)||'+1/+1';c.cnt=c.cnt||{};c.cnt[kk]=Math.max(0,(c.cnt[kk]||0)+n);if(!c.cnt[kk])delete c.cnt[kk];anota(S,by,(n<0?'quita '+(-n):'pone '+n)+' contador '+kk+' en '+nom(c));sinResistencia(S,a.id);return '';
  case 'raices':if(c.n!=='Wall of Roots'||c.fd||w.z!=='field'||w.s!==by)return 'Esa carta no puede hacer eso';if(c.raiz===S.tn)return 'Wall of Roots ya dio maná este turno';
    c.raiz=S.tn;c.cnt=c.cnt||{};c.cnt['-0/-1']=(c.cnt['-0/-1']||0)+1;P.pool=(P.pool||'')+'G';anota(S,by,'pone un contador -0/-1 en Wall of Roots y agrega G');sinResistencia(S,a.id);return '';
  case 'dano':n=num(a.d,-99,99);c.dmg=Math.max(0,(c.dmg||0)+n);anota(S,by,'marca '+n+' de daño en '+nom(c));var f=fr(S,a.id);if(w.z==='field'&&f&&n>0&&c.dmg>=f[1])destruye(S,a.id,'daño');
    if(n>0&&c.n==='Jackal Pup'&&!c.fd)vida(S,w.s,-n,'Jackal Pup');return '';
  case 'mod':c.mod=c.mod||[0,0];c.mod[0]+=num(a.p,-99,99);c.mod[1]+=num(a.r,-99,99);anota(S,by,'da '+sg(num(a.p,-99,99))+'/'+sg(num(a.r,-99,99))+' a '+nom(c)+' hasta fin de turno');
    var ff=fr(S,a.id);if(w.z==='field'&&ff&&ff[1]<=0)mover(S,a.id,'grave');return '';
  case 'fr':c.pt=[num(a.p,-99,99),num(a.r,-99,99)];c.fijo=!a.turno;if(!criatura(c))c.anim=true;anota(S,by,nom(c)+' queda '+c.pt.join('/'));return '';
  case 'gana_kw':if(!w||w.z!=='field')return '';c.kw=(c.kw||[]).concat(txt(a.k,16));anota(S,by,nom(c)+' gana '+txt(a.k,16)+' este turno');return '';
  case 'regenerar':c.regen=(c.regen||0)+1;anota(S,by,'prepara la regeneración de '+nom(c));return '';
  case 'destruir':destruye(S,a.id,'');return '';
  case 'adjuntar':if(a.a&&(!S.cards[a.a]||a.a===a.id||w.z!=='field'||donde(S,a.a).z!=='field'))return 'Elige una carta de la mesa';if(a.a)c.att=a.a;else delete c.att;anota(S,by,a.a?'pone '+nom(c)+' en '+nom(S.cards[a.a]):'suelta '+nom(c));return '';
  case 'voltear':if(w.z!=='field')return 'No está en la mesa';if(c.fd){delete c.fd;anota(S,by,'da vuelta '+c.n)}else{c.fd=true;anota(S,by,'pone boca abajo '+c.n)}return '';
  case 'copiar':if(!S.cards[a.de]||S.cards[a.de].fd)return 'Elige qué copiar';var o=dat(S.cards[a.de]);anota(S,by,nom(c)+' copia a '+o.n);c.copia=o.n;c.nota='copia de '+o.n;var b=/^(\d+)\/(\d+)$/.exec(o.pt||'');if(b){c.pt=[+b[1],+b[2]];c.fijo=true}return '';
  case 'nota':c.nota=txt(a.x,60);anota(S,by,'anota en '+nom(c)+': '+(c.nota||'(borra)'));return '';
  case 'vida':n=num(a.d,-999,999);if(n)vida(S,s2,n,a.por?txt(a.por,60):'');return '';
  case 'robar':n=num(a.n==null?1:a.n,0,40);var r=robar(S,by,n);if(r.length)anota(S,by,'roba '+r.length,{s:by,x:'robas '+r.map(function(x){return S.cards[x].n}).join(', ')});return '';
  case 'mill':n=num(a.n,0,60);var Q=S.seats[s2],mm=Q.lib.slice(0,n);mm.forEach(function(x){mover(S,x,'grave')});anota(S,null,Q.name+' hace mill de '+mm.length+': '+mm.map(function(x){return S.cards[x].n}).join(', '));return '';
  case 'barajar':rebaraja(S,by);anota(S,by,'baraja su biblioteca');return '';
  case 'mirar':P.look=a.n==='todo'?'todo':num(a.n,1,60);anota(S,by,P.look==='todo'?'busca en su biblioteca':'mira '+P.look+' de arriba de su biblioteca');return '';
  case 'fin_mirar':var tod=P.look==='todo';P.look=null;if(a.barajar||tod){rebaraja(S,by);anota(S,by,'baraja su biblioteca')}return '';
  case 'mostrar':P.rev=a.v==null?!P.rev:!!a.v;anota(S,by,P.rev?'muestra su mano: '+P.hand.map(function(x){return S.cards[x].n}).join(', '):'deja de mostrar su mano');return '';
  case 'ver_mano':S.seats[1-by].rev=!!a.v;anota(S,by,a.v?'mira la mano de '+S.seats[1-by].name:'deja de mirar la mano');return '';
  case 'azar':var H=S.seats[s2].hand;n=Math.min(num(a.n||1,1,20),H.length);while(n-->0){var y=H[azar(H.length)];anota(S,s2,'descarta al azar '+S.cards[y].n);mover(S,y,'grave')}return '';
  case 'ficha':n=num(a.n||1,1,20);var pt=/^\d+\/\d+$/.test(a.pt||'')?a.pt:'1/1';for(var i=0;i<n;i++){var k=nid(S);S.cards[k]={id:k,n:txt(a.nombre,30)||'Ficha',o:s2,sick:true,tok:{n:txt(a.nombre,30)||'Ficha',t:'Token Creature — '+(txt(a.nombre,30)||'Ficha'),pt:pt,k:txt(a.color,5).toUpperCase().replace(/[^WUBRG]/g,''),kw:(Array.isArray(a.kw)?a.kw:[]).slice(0,4).map(function(q){return txt(q,16)}),m:0,x:txt(a.x,90)}};if(a.tap)S.cards[k].tap=true;S.seats[s2].field.push(k)}
    anota(S,by,'crea '+n+' '+(txt(a.nombre,30)||'ficha')+' '+pt+(s2!==by?' para '+S.seats[s2].name:''));return '';
  case 'mana':P.pool=(P.pool||'')+txt(a.x,20).toUpperCase().replace(/[^WUBRGC]/g,'');P.pool=P.pool.slice(0,20);anota(S,by,'agrega maná: '+txt(a.x,20));return '';
  case 'pagar':var err=pago(S,by,ids,a.coste,a.x);if(err)return err;
    var cal=calcula(S,by,ids,a.coste,a.x),nn=ids.map(function(x){return S.cards[x].n}),hab=P.pool;
    P.pool=cal.sobra;if(ids.length)anota(S,by,'gira '+nn.join(', '));else if(hab)anota(S,by,'paga '+a.coste+' con su reserva');
    cal.duele.forEach(function(x){vida(S,by,-1,S.cards[x].n)});ids.forEach(function(x){S.cards[x].tap=true;alGirar(S,by,x)});return '';
  case 'girar_mana':if(w.z!=='field'||w.s!==by||c.tap||c.fd||!dat(c).mn)return 'Esa carta no puede dar maná ahora';if(criatura(c)&&c.sick&&!tiene(S,a.id,'haste'))return nom(c)+' acaba de entrar';
    if(dat(c).mc){if(!P.pool)return nom(c)+' cuesta {1}: gira antes otra tierra';P.pool=P.pool.indexOf('C')>=0?P.pool.replace('C',''):P.pool.slice(0,-1)}
    var dm=dat(c).mn,col=dm.map(function(q){return q.indexOf(a.k)>=0?a.k:q[0]}).join('');auras(S,a.id).forEach(function(q){if(S.cards[q].n==='Wild Growth')col+='G';if(S.cards[q].n==='Fertile Ground')col+=a.k||'G'});
    c.tap=true;P.pool=(P.pool||'')+col;anota(S,by,'gira '+c.n+' por '+col);if(dolor(dat(c),col[0]))vida(S,by,-1,c.n);alGirar(S,by,a.id);return '';
  case 'pool':var k0=txt(a.k,1);if('WUBRGC'.indexOf(k0)<0||!k0)return 'Color inválido';if(num(a.d,-1,1)>0)P.pool=((P.pool||'')+k0).slice(0,40);else P.pool=(P.pool||'').replace(k0,'');return '';
  case 'de_arriba':n=Math.min(num(a.n||1,1,40),P.lib.length);if(!n)return 'No quedan cartas en el mazo';if(['hand','grave','exile','field','lib'].indexOf(a.a)<0)return 'Zona inválida';
    var tp=P.lib.slice(0,n),nt=tp.map(function(x){return S.cards[x].n}).join(', '),pv=a.fd||a.a==='lib'||a.a==='hand';tp.forEach(function(x){mover(S,x,a.a,{s:by,pos:'bottom',fd:!!a.fd})});
    anota(S,by,'mueve '+(pv?n+' carta(s)':nt)+' de arriba del mazo a '+(a.a==='lib'?'el fondo':NZ[a.a])+(a.fd?', boca abajo':''));return '';
  case 'revelar':n=Math.min(num(a.n||1,1,60),P.lib.length);anota(S,by,'muestra de arriba de su mazo: '+P.lib.slice(0,n).map(function(x){return S.cards[x].n}).join(', '));return '';
  case 'ordenar':P.hand.sort(function(p,q){var A=S.cards[p],B=S.cards[q],f=function(z){return (tierra(z)?-1:0)*100+dat(z).m};return f(A)-f(B)||(A.n<B.n?-1:1)});return '';
  case 'flecha':if(!w||a.a==null)return 'Flecha inválida';var des=txt(a.a,40);if(des!=='s0'&&des!=='s1'&&!(S.cards[des]&&donde(S,des)&&!oculta(donde(S,des))))return 'Flecha inválida';if(des===a.id)return '';if(w.z==='hand'||w.z==='lib')return 'Apunta desde una carta en la mesa o en la pila';
    S.fl=(S.fl||[]).filter(function(q){return !(q.de===a.id&&q.a===des)}).slice(-20);S.fl.push({de:a.id,a:des,s:by});if(w.z==='stack')c.tg=(c.tg||[]).filter(function(q){return q!==des}).concat(des).slice(-6);
    anota(S,by,'apunta con '+nom(c)+' a '+(/^s[01]$/.test(des)?S.seats[+des[1]].name:nom(S.cards[des])));return '';
  case 'sin_flecha':S.fl=(S.fl||[]).filter(function(q){return a.id!=null&&!(q.de===a.id&&(a.a==null||q.a===a.a))});if(c&&c.tg&&w.z==='stack')c.tg=c.tg.filter(function(q){return a.a!=null&&q!==a.a});return '';
  case 'atacar':var no=[];if(S.turn!==by)return 'No es tu turno';
    ids.forEach(function(x){var k=S.cards[x],q=donde(S,x);if(q.z!=='field'||q.s!==by||!criatura(k)||k.tap||k.sick&&!tiene(S,x,'haste')){no.push(nom(k));return}k.atk=true;if(!tiene(S,x,'vigilance'))k.tap=true});
    S.fase='combat';S.atq=true;P.pool='';S.blqOk=false;var at=P.field.filter(function(x){return S.cards[x].atk});anota(S,by,at.length?'ataca con '+at.map(function(x){return nom(S.cards[x])}).join(', '):'no ataca');
    if(!at.length)finCombate(S);return no.length?'No pueden atacar: '+no.join(', '):'';
  case 'bloquear':if(a.a==null){delete c.blk;return ''}if(!S.cards[a.a]||!S.cards[a.a].atk||w.z!=='field'||w.s===S.turn||c.tap||!criatura(c))return 'Bloqueo inválido';c.blk=a.a;S.cards[a.a].bloqueada=true;anota(S,by,'bloquea a '+nom(S.cards[a.a])+' con '+nom(c));return '';
  case 'desbloquear':if(c.blk&&S.cards[c.blk]){var ex=c.blk;delete c.blk;if(!campo(S).some(function(x){return S.cards[x].blk===ex}))delete S.cards[ex].bloqueada}return '';
  case 'bloqueos_listos':S.blqOk=true;anota(S,by,'termina de bloquear');return '';
  case 'combate':return combate(S);
  case 'fase':if(S.turn!==by)return 'No es tu turno';if(FASES.indexOf(a.f)<0)return 'Etapa inválida';if(S.atq&&a.f!=='combat')finCombate(S);if(a.f!==S.fase)P.pool='';if(S.porRobar&&FASES.indexOf(a.f)>=2)robaTurno(S,by);S.fase=a.f;S.pide=null;return '';
  case 'fin_combate':finCombate(S);return '';
  case 'acepta':if(S.pide==null||S.pide===by)return 'No hay un turno que aceptar';if(S.stack.length)return 'Queda algo en la pila';S.pide=null;return act0(S,S.turn,{t:'pasar',ya:LISTO});
  case 'pasar':if(S.turn!==by)return 'No es tu turno';
    if(S.modo==='amigo'&&a.ya!==LISTO){S.pide=by;S.fase='end';anota(S,by,'quiere terminar su turno');return ''}
    finTurno(S);anota(S,by,'termina su turno');inicioTurno(S,S.modo==='solo'?by:1-by);return '';
  case 'turno_extra':finTurno(S);anota(S,null,S.seats[s2].name+' juega un turno extra');inicioTurno(S,s2);return '';
  case 'mulligan':if(P.listo)return 'Ya te quedaste con la mano';P.lib=P.lib.concat(P.hand);P.hand=[];rebaraja(S,by);P.mull++;robar(S,by,7);anota(S,by,'hace mulligan ('+P.mull+')');return '';
  case 'quedarse':if(P.mull&&P.hand.length>7-P.mull&&ids.length!==P.mull)return 'Elige '+P.mull+' carta(s) para el fondo';
    ids.forEach(function(x){if(P.hand.indexOf(x)>=0)mover(S,x,'lib',{pos:'bottom'})});P.listo=true;anota(S,by,'se queda con '+P.hand.length+' cartas');return '';
  case 'decir':if(txt(a.x,600)){anota(S,by,txt(a.x,600));S.log[S.log.length-1].d=1}return '';
  case 'moneda':anota(S,by,'lanza una moneda: '+(azar(2)?'cara':'sello'));return '';
  case 'dado':var ca=num(a.n||6,2,100);anota(S,by,'tira un dado de '+ca+': '+(azar(ca)+1));return '';
  case 'rendirse':if(S.fin)return 'La partida ya terminó';anota(S,by,'se rinde');return act0(S,by,{t:'terminar',g:S.seats[1]?1-by:null});
  case 'siguiente':if(!S.fin)return 'La partida todavía no termina';siguiente(S);return '';
  case 'terminar':if(S.fin)return 'La partida ya terminó';S.fin={g:a.g===0||a.g===1?a.g:null,t:Date.now()};if(S.seats[1]){S.serie=S.serie||{n:1,g:[0,0],vio:[[],[]]};if(S.fin.g!=null)S.serie.g[S.fin.g]++}anota(S,null,S.fin.g==null?'Partida terminada':'Gana '+S.seats[S.fin.g].name);return '';
  }
  return 'Acción desconocida: '+txt(a.t,30)}
function sg(n){return n<0?''+n:'+'+n}

/* ---------- vista de un asiento ---------- */
function vista(S,yo){
  var V=JSON.parse(JSON.stringify(S,function(k,v){return k==='ia'?undefined:v})),ver={};V.yo=yo;
  V.seats.forEach(function(P,s){
    P.handN=P.hand.length;P.libN=P.lib.length;
    if(s!==yo&&!P.rev)P.hand=[];
    P.lib=s===yo&&P.look?(P.look==='todo'?P.lib.slice().sort(function(a,b){return S.cards[a].n<S.cards[b].n?-1:1}):P.lib.slice(0,P.look)):[];
    if(s!==yo)P.look=P.look?1:null;
    ZONAS.forEach(function(z){P[z].forEach(function(x){ver[x]=1})})});
  V.stack.forEach(function(x){ver[x]=1});
  for(var id in V.cards){var c=V.cards[id];if(!ver[id]){delete V.cards[id];continue}
    var w=donde(S,id);if(c.fd&&(w.z==='stack'?c.ctl:w.s)!==yo){c.n='Boca abajo';delete c.copia}}
  V.log=V.log.map(function(l){var q={s:l.s,x:l.x,n:l.n};if(l.t)q.t=1;if(l.d)q.d=1;if(l.p&&l.p.s===yo){q.x=l.p.x;q.p=1}return q});
  return V}

var Mesa={habilidades:habilidades,CARTAS:CARTAS,POR:POR,nueva:nueva,act:act,vista:vista,donde:donde,fr:fr,kws:kws,tiene:tiene,dat:dat,es:es,tierra:tierra,criatura:criatura,permanente:permanente,auras:auras,campo:campo,avisos:avisos,pago:pago,manaLibre:manaLibre,simbolos:simbolos,nom:nom,lista:lista,anota:anota,colores:colores,NZ:NZ,mover:mover};
root.Mesa=Mesa;if(typeof module!=='undefined'&&module.exports)module.exports=Mesa;
})(typeof window!=='undefined'?window:globalThis);
