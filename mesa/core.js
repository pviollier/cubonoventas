/* Mesa Cubonoventas: estado de la partida y reglas. Sin DOM: corre igual en el navegador y en Node.
   Un solo estado S vive en quien abre la mesa; cada asiento recibe vista(S, asiento), que no trae
   la mano del otro, ni el orden de las bibliotecas, ni las cartas boca abajo.
   act(S, asiento, acción) aplica una acción entera: paga, mueve, dispara lo que corresponda y revisa muertes.
   Si a mitad de camino alguien tiene que elegir algo, la acción se detiene: S.ask dice quién elige y entre qué, y S.cinta
   guarda el estado anterior con las respuestas ya dadas. Con {t:'elige'} la acción se repite desde ese estado con la respuesta nueva
   (también los números al azar quedan en la cinta, así que el resultado es el mismo). Así cada carta se escribe como código normal.
   Prioridad: S.prio es el asiento que puede actuar y S.pas dice si el otro ya pasó. Nada se resuelve ni se avanza de etapa hasta que los
   dos pasan seguidos. Todo efecto disparado va a la pila. S.decl indica que falta declarar atacantes ('atq') o bloqueos ('blq').
   Cada asiento tiene paradas (P.par): las etapas donde quiere detenerse aunque no haya nada en la pila; en las demás la mesa pasa por él. */
(function(root){
'use strict';
var CARTAS=root.MESA_CARTAS||(typeof require==='function'?require('./cartas.node.js'):[]);
var REGLAS=root.MESA_REGLAS||(typeof require==='function'?require('./reglas.js'):null);
var POR={};CARTAS.forEach(function(c){POR[c.n]=c});
[['Plains','W'],['Island','U'],['Swamp','B'],['Mountain','R'],['Forest','G']].forEach(function(b){
  POR[b[0]]={n:b[0],t:'Basic Land — '+b[0],m:0,mn:[b[1]],bas:1}});
// Etapas en orden. Las de combate: comienzo (combat), atacantes (ataque), bloqueos (bloqueo), daño de iniciativa (dano1), daño (dano) y fin del combate (finc).
var FASES=['untap','upkeep','draw','main1','combat','ataque','bloqueo','dano1','dano','finc','main2','end','limpia'];
function orde(f){return FASES.indexOf(f)}
var ZONAS=['hand','lib','grave','exile','field','fuera'],NZ={hand:'la mano',lib:'la biblioteca',grave:'el cementerio',exile:'el exilio',field:'la mesa',stack:'la pila',fuera:'fuera de fase'};
var ESTAT={}; // reglas por carta
/* ---------- cinta: elecciones y azar que se pueden repetir ---------- */
var CT=null,TES=null;
function Falta(q){this.q=q}
function No(m){this.m=m}
function no(m){throw new No(m)}
function azar(n){if(!CT)return Math.floor(Math.random()*n);if(CT.pos<CT.t.length)return CT.t[CT.pos++];var v=Math.floor(Math.random()*n);CT.t.push(v);CT.pos++;return v}
function pide(q){if(!CT)return defecto(q);if(CT.pos<CT.t.length)return CT.t[CT.pos++];if(CT.cancel)q.cancel=1;throw new Falta(q)}
function defecto(q){return q.tipo==='reparto'?q.def:q.tipo==='cartas'?q.ops.slice(0,q.min):q.tipo==='numero'?q.min:0}
function mezclar(a){for(var i=a.length-1;i>0;i--){var j=azar(i+1),t=a[i];a[i]=a[j];a[j]=t}return a}
function nid(S){var x;do{x=(azar(46656)+46656).toString(36).slice(-3)}while(S.cards[x]||!/^[a-z]/.test(x)||/^s[01]$/.test(x));return x}
function dat(c){return c.como||c.tok||POR[c.copia||c.n]||{n:c.n,t:'?',m:0}}
function es(c,t){return !c.fd&&(dat(c).t.indexOf(t)>=0||!!c.subt&&c.subt.indexOf(t)>=0)}
function tierra(c){return es(c,'Land')}
function criatura(c){return !!c.fd||!!c.anim||es(c,'Creature')}
function permanente(d){return !/Instant|Sorcery/.test(d.t)}
function valor(c){return c.fd||c.tok?0:(dat(c).m||0)+(c.zx||0)}
function regla(c){return c.fd?{}:ESTAT[dat(c).n]||{}}

/* ---------- crear ---------- */
// Paradas de fábrica: m = en mi turno, r = en el turno del rival. Las etapas principales propias y los bloqueos se detienen siempre.
var PARADAS={rataque:1,rend:1};
function asiento(nombre,mazo){return {name:nombre,mazo:mazo.n||'Mazo',life:20,hand:[],lib:[],grave:[],exile:[],field:[],fuera:[],pool:'',tierras:0,rev:false,look:null,mull:0,listo:false,par:Object.assign({},PARADAS),side:(mazo.side||[]).map(function(x){return typeof x==='number'?CARTAS[x].n:x}).filter(function(n){return POR[n]}).slice(0,60),orig:mazo.orig||null}}
function lista(m){var l=(m.c||[]).map(function(x){return typeof x==='number'?CARTAS[x].n:x});
  for(var b in (m.l||{}))for(var i=0;i<m.l[b];i++)l.push(b);return l}
function nueva(op){
  var S={v:3,modo:op.modo||'solo',cards:{},stack:[],turn:op.primero==null?azar(2):op.primero,tn:1,fase:'main1',prio:null,pas:0,decl:null,log:[],disp:[],dif:[],extra:[],robo:false,t0:op.t0||Date.now(),fin:null};
  if(op.primero==null&&op.mazos.length>1){var d1,d2;do{d1=azar(20)+1;d2=azar(20)+1}while(d1===d2);S.dado=[d1,d2];S.turn=d1>d2?0:1}
  if(op.mazos.length>1)S.serie=op.serie||{n:1,g:[0,0],vio:[[],[]]};
  S.primero=S.prio=S.turn;S.seats=op.mazos.map(function(m,i){return asiento(op.nombres[i],m)});
  op.mazos.forEach(function(m,i){mezclar(lista(m)).forEach(function(n){var id=nid(S);S.cards[id]={id:id,n:n,o:i};S.seats[i].lib.push(id)});robar(S,i,7)});
  if(S.dado)S.dado.forEach(function(d,i){anota(S,i,'tira un dado de 20: '+d)});
  if(op.serie)anota(S,null,'Partida '+S.serie.n+' de la serie, van '+S.serie.g.join(' a ')+'.');
  anota(S,null,'Parte '+S.seats[S.turn].name+(op.serie&&op.primero!=null?', que perdió la anterior':'')+'. Quien parte no roba en su primer turno.');
  return S}
// Partida siguiente con los mismos mazos: parte quien perdió. Con la serie ya ganada (dos partidas), empieza otra.
function siguiente(S){
  var se=S.serie,otra=se&&Math.max(se.g[0],se.g[1])>=2,g=S.fin&&S.fin.g,mz=S.seats.map(function(P,i){var o=!otra&&P.prox||(otra||!se)&&P.orig||null;return {n:P.mazo,side:o?o.side:P.side,orig:P.orig||(P.prox?P.viejo:null),c:o?o.c:Object.keys(S.cards).filter(function(x){var c=S.cards[x];return c.o===i&&!c.tok}).map(function(x){return S.cards[x].n})}});
  if(se&&!otra){se=JSON.parse(JSON.stringify(se));se.n++;S.seats.forEach(function(P,i){campo(S).concat(S.seats[0].grave,S.seats[1].grave,S.seats[0].exile,S.seats[1].exile).forEach(function(x){var c=S.cards[x];if(c.o===i&&!c.tok&&!c.fd&&!tierra(c)&&se.vio[i].indexOf(c.n)<0)se.vio[i].push(c.n)})})}else se=null;
  var N=nueva({modo:S.modo,nombres:S.seats.map(function(P){return P.name}),mazos:mz,serie:se,primero:S.seats.length<2?0:se&&g!=null?1-g:null});
  ['op','secreto','uid'].forEach(function(k){if(S[k]!==undefined)N[k]=S[k]});N.seats.forEach(function(P,i){P.par=S.seats[i].par});
  Object.keys(S).forEach(function(k){delete S[k]});for(var k in N)S[k]=N[k]}
// Las cartas con que alguien juega esta partida
function listaDe(S,i){var P=S.seats[i];return P&&P.prox?P.prox.c.slice():Object.keys(S.cards).filter(function(x){var c=S.cards[x];return c.o===i&&!c.tok&&!c.habil}).map(function(x){return S.cards[x].n})}
function robar(S,s,n){var P=S.seats[s],r=[];while(n-->0){if(!P.lib.length){P.sinmazo=true;anota(S,s,'no tiene cartas para robar');break}var id=P.lib.shift();P.hand.push(id);r.push(id)}return r}
/* Registro. Todo lo que pertenece a la misma jugada (coste, activación y resolución) lleva el mismo grupo g, y la pantalla lo muestra como una sola entrada.
   ex: h encabezado, sh su versión corta, r "se resuelve", m detalle menor (girar tierras, barajar), c cartas que quedaron a la vista (v: qué les pasó, pa: no lo eligió su dueño). */
var GR=0;
function grupo(S,g,f){var a=GR;GR=g||(S.gn=(S.gn||0)+1);try{return f(GR)}finally{GR=a}}
function anota(S,s,x,priv,ex){if(s!=null&&!S.seats[s])s=null;var l={s:s,x:x,p:priv||null,n:S.tn};if(GR)l.g=GR;for(var q in ex||{})l[q]=ex[q];if(l.c)l.i=S.nv=(S.nv||0)+1;S.log.push(l);if(S.log.length>900)S.log.splice(0,100)}


/* ---------- consultas ---------- */
function donde(S,id){
  var i=S.stack.indexOf(id);if(i>=0)return {z:'stack',s:S.cards[id].ctl,i:i};
  for(var s=0;s<S.seats.length;s++)for(var k=0;k<ZONAS.length;k++){var l=S.seats[s][ZONAS[k]];i=l?l.indexOf(id):-1;if(i>=0)return {z:ZONAS[k],s:s,i:i}}
  return null}
function enMesa(S,id){var w=S.cards[id]&&donde(S,id);return !!w&&w.z==='field'}
function campo(S){return S.seats[0].field.concat(S.seats[1]?S.seats[1].field:[])}
function auras(S,id){return campo(S).filter(function(x){return S.cards[x]&&S.cards[x].att===id})}
function cuenta(S,ids,f){return ids.filter(function(x){return S.cards[x]&&f(S.cards[x])}).length}
function colores(c){if(c.fd)return '';if(c.col!=null)return c.col;return dat(c).k||''}
function orden(S,l){return l.slice().sort(function(a,b){return S.cards[a].n<S.cards[b].n?-1:S.cards[a].n>S.cards[b].n?1:0})}
function controla1(S,s,t){return S.seats[s].field.some(function(x){return es(S.cards[x],t)})}
function kws(S,id){var c=S.cards[id],r=c.fd?[]:(dat(c).kw||[]).slice(),w=donde(S,id);if(c.kw)r=r.concat(c.kw);if(c.kwf&&!c.fd)r=r.concat(c.kwf);
  if(!w||w.z!=='field')return r;
  auras(S,id).forEach(function(a){var d=dat(S.cards[a]);if(d.ak&&!S.cards[a].fd)r=r.concat(d.ak)});
  if(criatura(c)){var P=S.seats[w.s];
    P.grave.forEach(function(g){var n=S.cards[g]&&S.cards[g].n;if(n==='Anger'&&controla1(S,w.s,'Mountain'))r.push('haste');if(n==='Wonder'&&controla1(S,w.s,'Island'))r.push('flying')});
    P.field.forEach(function(x){if(S.cards[x].n==='Fires of Yavimaya'&&!S.cards[x].fd)r.push('haste')});
    if(es(c,'Soldier')&&campo(S).some(function(x){return S.cards[x].n==='Mobilization'&&!S.cards[x].fd}))r.push('vigilance');
    if(c.fw)r.push('forestwalk')}
  return r}
function tiene(S,id,k){return kws(S,id).indexOf(k)>=0}
// Fuerza/resistencia visible: base + contadores + modificadores + auras y anthems.
function fr(S,id){
  var c=S.cards[id],d=dat(c),p,t,w=donde(S,id),ctl=w?w.s:c.o;
  if(c.fd){p=2;t=2}else if(c.pt){p=c.pt[0];t=c.pt[1]}else{var m=/^(-?\d+|\*)\/(-?\d+|\*)$/.exec(d.pt||'');if(!m)return null;p=m[1]==='*'?0:+m[1];t=m[2]==='*'?0:+m[2]}
  if(c.burst){var b=S.cards[c.burst];p=t=b&&enMesa(S,c.burst)&&b.cnt&&b.cnt.fade||0}
  if(!c.fd){
    if(d.n==='Multani, Maro-Sorcerer')p=t=S.seats.reduce(function(a,q){return a+(q.handN!=null?q.handN:q.hand.length)},0);
    if(c.b0)p=1;if(c.b1)t=1;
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
    if(criatura(c))S.seats.forEach(function(P,s){P.field.forEach(function(x){var q=S.cards[x];if(!q||q.fd)return;var qn=dat(q).n;
      if(qn==='Glorious Anthem'&&s===ctl||qn==='Crusade'&&colores(c).indexOf('W')>=0||qn==='Deranged Hermit'&&es(c,'Squirrel')){p++;t++}})});
  }
  var k=c.cnt||{};p+=(k['+1/+1']||0)-(k['-1/-1']||0);t+=(k['+1/+1']||0)-(k['-1/-1']||0);
  if(k['-0/-1'])t-=k['-0/-1'];if(k['-2/-1']){p-=2*k['-2/-1'];t-=k['-2/-1']}
  if(c.mod){p+=c.mod[0];t+=c.mod[1]}
  return c.swap?[t,p]:[p,t]}
// Foto de una carta en la mesa: sirve para disparos y daño aunque después ya no esté.
function info(S,id){var c=S.cards[id];if(!c)return null;var w=donde(S,id),f=criatura(c)?fr(S,id):null,d=dat(c),cp=function(x){return x&&JSON.parse(JSON.stringify(x))};
  var ll=[];if(w&&w.z==='field'){if(!c.fd&&d.ll&&criatura(c))ll.push([w.s,nom(c)]);auras(S,id).forEach(function(a){if(dat(S.cards[a]).ll)ll.push([donde(S,a).s,S.cards[a].n])})}
  return {id:id,n:nom(c),ctl:w?w.s:c.o,o:c.o,k:colores(c),t:c.fd?'Creature':d.t+(c.anim?' Creature':'')+(c.subt?' '+c.subt:''),cr:criatura(c),tok:!!c.tok,p:f?f[0]:0,r:f?f[1]:0,cnt:cp(c.cnt),exs:cp(c.exs),nota:c.nota,ll:ll,dt:w&&w.z==='field'&&tiene(S,id,'deathtouch')?1:0,att:c.att}}

/* ---------- maná ---------- */
function simbolos(coste){return (String(coste||'').match(/\{[^}]+\}/g)||[]).map(function(x){return x.slice(1,-1).toUpperCase()})}
// Calcula un pago: {e:motivo} si no alcanza; si alcanza, {sobra:maná que queda en la reserva, duele:[[id,daño]]}.
function calcula(S,s,ids,coste,x){
  var u=[],gen=0,pips=[],fil=[],P=S.seats[s],i;
  for(i=0;i<ids.length;i++){var c=S.cards[ids[i]],d=c&&dat(c);
    if(!c||P.field.indexOf(ids[i])<0)return {e:'no controla '+(c?nom(c):ids[i])};
    var mm=mn(S,c.id);if(!mm||c.fd)return {e:nom(c)+' no da maná'};
    if(c.tap)return {e:nom(c)+' ya está girada'};
    if(ids.indexOf(ids[i])!==i)return {e:nom(c)+' está repetida'};
    if(criatura(c)&&c.sick&&!tiene(S,c.id,'haste'))return {e:nom(c)+' acaba de entrar y no puede girarse'};
    mm.forEach(function(q){u.push({c:q,id:c.id})});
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
function nom(c){return c.fd?'una carta boca abajo':c.n}
function manaLibre(S,s){return S.seats[s].field.reduce(function(a,id){var c=S.cards[id],d=c&&dat(c),m=c&&mn(S,id);return a+(m&&!c.tap&&!c.fd&&!(criatura(c)&&c.sick&&!tiene(S,id,'haste'))?m.length-(d.mc||0):0)},0)+(S.seats[s].pool||'').length}


var ORDEN='WUBRGC';
// Qué maná da ahora una carta: casi siempre fijo, pero algunas dependen de lo que hay en la mesa.
function mn(S,id){var c=S.cards[id];if(!c||c.fd)return null;var d=dat(c),w=donde(S,id);if(!d.mn)return null;if(!w||w.z!=='field')return d.mn;
  function junta(s,f){var r='';S.seats[s]&&S.seats[s].field.forEach(function(x){if(x===id||!S.cards[x])return;var q=S.cards[x],e=dat(q);if(!tierra(q)||!e.mn||f&&!f(e)||['Reflecting Pool'].indexOf(e.n)>=0)return;(mn(S,x)||[]).forEach(function(m){m.split('').forEach(function(z){if(r.indexOf(z)<0)r+=z})})});return r.split('').sort(function(a,b){return ORDEN.indexOf(a)-ORDEN.indexOf(b)}).join('')}
  if(auras(S,id).some(function(a){return S.cards[a].n==='Arrest'}))return null;
  if(d.n==='Reflecting Pool'){var r=junta(w.s);return r?[r]:null}
  if(d.n==='Star Compass'){r=junta(w.s,function(e){return e.bas});return r?[r]:null}
  if(d.n==='Fellwar Stone'){r=junta(1-w.s).replace('C','');return r?[r]:null}
  if(/^Tainted/.test(d.n))return controla1(S,w.s,'Swamp')?d.mn:['C'];
  return d.mn}
// Elige con qué pagar: primero lo menos flexible. Devuelve los ids o null si no alcanza.
function sugiere(S,s,coste,x,sin){
  sin=sin||[];var libres=S.seats[s].field.filter(function(q){var c=S.cards[q];return mn(S,q)&&!c.tap&&!c.fd&&!(criatura(c)&&c.sick&&!tiene(S,q,'haste'))&&sin.indexOf(q)<0});
  function flex(q){var c=S.cards[q],d=dat(c);return mn(S,q).join('').length*2+(criatura(c)?3:0)+(['Gemstone Mine','City of Brass','Phyrexian Lens'].indexOf(c.n)>=0?9:0)+(d.nu?12:0)+(c.atk?8:0)}
  libres.sort(function(a,b){return flex(a)-flex(b)});var ele=[],pips=simbolos(coste).filter(function(q){return 'WUBRG'.indexOf(q)>=0});
  if(!pago(S,s,ele,coste,x))return ele;
  pips.forEach(function(p){var q=libres.filter(function(z){return ele.indexOf(z)<0&&!dat(S.cards[z]).mc&&mn(S,z)[0].indexOf(p)>=0})[0];if(q)ele.push(q)});
  if(!pago(S,s,ele,coste,x))return ajusta(ele);
  for(var i=0;i<libres.length;i++){if(ele.indexOf(libres[i])>=0)continue;ele.push(libres[i]);if(!pago(S,s,ele,coste,x))return ajusta(ele)}
  function ajusta(e){for(var j=e.length-1;j>=0;j--){var pr=e.filter(function(_,k){return k!==j});if(!pago(S,s,pr,coste,x))e=pr}return e}
  return null}
function costeX(c,x,xk){return xk?String(c).replace(/\{X\}/g,Array(+x+1).join('{'+xk+'}')):c}
function maxX(S,s,coste,xk,sin){var x=0,t=manaLibre(S,s);while(x<=t&&sugiere(S,s,costeX(coste,x+1,xk),x+1,sin))x++;return x}
function fuentes(S,s,sin){return S.seats[s].field.filter(function(q){var c=S.cards[q];return mn(S,q)&&!c.tap&&!c.fd&&!(criatura(c)&&c.sick&&!tiene(S,q,'haste'))&&(sin||[]).indexOf(q)<0})}
function pagar(S,s,coste,x,ids,sin){
  if(!coste)return;
  if(CT&&CT.aMano&&CT.quien===s&&simbolos(coste).join('')!=='0'){var fu=fuentes(S,s,sin),cx=coste.replace(/\{X\}/g,'{'+(x||0)+'}');
    if(fu.length&&sugiere(S,s,coste,x,sin)){var pre=CT.pre;CT.pre=null;ids=elige(S,s,{txt:'Elige con qué pagas '+cx+((S.seats[s].pool||'')?' (tienes '+S.seats[s].pool+' en la reserva)':''),ops:fu,min:S.seats[s].pool?0:1,max:fu.length,nada:'Solo con la reserva',obj:1});CT.pre=pre;var ep=pago(S,s,ids,coste,x);if(ep)no('Con eso no se paga '+cx+': '+ep);if(!ids.length)ids=null}}
  var l=ids&&ids.length?ids:sugiere(S,s,coste,x,sin);if(!l)no('No alcanza el maná para '+coste.replace(/\{X\}/g,'{'+(x||0)+'}'));
  var cal=calcula(S,s,l,coste,x);if(cal.e){if(ids&&ids.length&&(l=sugiere(S,s,coste,x,sin)))cal=calcula(S,s,l,coste,x);else no(cal.e)}
  var P=S.seats[s],hab=P.pool;P.pool=cal.sobra;
  if(l.length)anota(S,s,'gira '+l.map(function(z){return S.cards[z].n}).join(', '),null,{m:1});else if(hab&&simbolos(coste).join('')!=='0')anota(S,s,'paga con su reserva',null,{m:1});
  cal.duele.forEach(function(z){golpe(S,info(S,z),'s'+s,1)});l.forEach(function(z){pon(S,z,true);gema(S,s,z)})}
function gema(S,s,id){var k=S.cards[id];if(!k||k.n!=='Gemstone Mine')return;k.cnt=k.cnt||{};k.cnt.mining=(k.cnt.mining||1)-1;if(k.cnt.mining<=0){delete k.cnt.mining;sacrifica(S,id)}}
// girar o enderezar una carta, con lo que eso provoca
function pon(S,id,v){var c=S.cards[id];if(!c||!!c.tap===!!v)return;c.tap=!!v;if(!v)delete c.tap;if(!v)suelta(S,c);if(v&&dat(c).n==='City of Brass'&&!c.fd)golpe(S,info(S,id),'s'+donde(S,id).s,1)}

// Coffin Queen se endereza, se va o cambia de dueño: se dispara el exilio de lo que sostenía
function suelta(S,c){if(!c.lig)return;var l=c.lig.filter(function(z){return enMesa(S,z)});if(l.length)S.disp.push({n:'Coffin Queen',e:'_reina',j:0,src:c.id,ctl:c.ligS,d:{l:l}});delete c.lig;delete c.ligS}
/* ---------- mover ---------- */
function limpia(c){Object.keys(c).forEach(function(k){if(['id','n','o','tok'].indexOf(k)<0)delete c[k]})}
function saca(S,id){var w=donde(S,id);if(!w)return null;(w.z==='stack'?S.stack:S.seats[w.s][w.z]).splice(w.i,1);return w}
function testigos(S){return TES||campo(S).filter(function(x){return S.cards[x]&&!S.cards[x].fd}).map(function(x){return {id:x,n:dat(S.cards[x]).n,ctl:donde(S,x).s,li:info(S,x)}})}
function junto(S,f){var a=TES;TES=a||testigos(S);try{return f()}finally{TES=a}} // lo que pasa adentro es simultáneo: todos lo ven
function mover(S,id,a,op){
  op=op||{};var c=S.cards[id];if(!c)return null;var w0=donde(S,id);if(!w0)return null;
  var sale=w0.z==='field'&&a!=='field',li=sale?info(S,id):null,tes=sale?testigos(S):null,nr=dat(c).n,fd=c.fd,hs=sale?auras(S,id).map(function(x){return {id:x,n:dat(S.cards[x]).n,ctl:donde(S,x).s,fd:S.cards[x].fd}}):[];
  var w=saca(S,id),dueno=c.o,host=c.att;
  if(sale){
    suelta(S,c);campo(S).forEach(function(x){var q=S.cards[x];if(q.lig)q.lig=q.lig.filter(function(z){return z!==id})});
    if(c.fd)anota(S,null,'La carta boca abajo era '+c.n);
    campo(S).forEach(function(x){if(S.cards[x].blk===id)delete S.cards[x].blk});
  }
  if(c.tok&&a!=='field'){delete S.cards[id]}
  else{
    if(!(w.z==='stack'&&a==='field')&&w.z!==a||a==='stack')limpia(c);
    if(a==='field'){
      var s=op.s==null?(w.s==null?dueno:w.s):op.s;delete c.ctl;delete c.de;delete c.x;delete c.op;delete c.gr;delete c.tg;delete c.ok;delete c.visto;
      if(w.z!=='field'){c.sick=true;c.base=s;c.eco=1;if(op.fd)c.fd=true;if(op.tap||!c.fd&&dat(c).et)c.tap=true;if(op.host)c.att=op.host;
        S.seats[s].field.push(id);var rg=regla(c);
        if(!c.fd&&rg.como)rg.como(new Ctx(S,{id:id,n:dat(c).n,yo:s}));
        var q=!c.fd&&dat(c).cn;if(q){c.cnt=c.cnt||{};c.cnt[q[0]]=(c.cnt[q[0]]||0)+q[1]}
        if(!c.fd&&dat(c).n==='Kavu Titan'&&op.op&&op.op.k0){c.cnt={'+1/+1':3};c.kwf=['trample']}
        if(!c.fd&&regla(c).control&&c.att)aControlar(S,c.att);
        if(!c.fd)dispara(S,dat(c).n,'entra',id,s,{op:op.op||null})}
      else{if(w.s!==s){suelta(S,c);c.sick=true;c.eco=1;delete c.atk;delete c.blk;delete c.bloqueada}S.seats[s].field.push(id)}}
    else if(a==='stack'){c.ctl=op.s==null?dueno:op.s;c.de=w.z;if(op.fd)c.fd=true;S.stack.push(id)}
    else{var z=S.seats[dueno][a];if(a==='lib'&&op.pos!=='bottom'){z.splice(Math.max(0,+op.pos||0),0,id)}else z.push(id);if(a==='exile'&&op.ex)c.ex=op.ex}
  }
  if(sale){
    if(ESTAT[nr]&&ESTAT[nr].control&&host&&enMesa(S,host))aControlar(S,host);
    var ev=Object.assign({},li),muere=a==='grave'&&li.cr;
    if(!fd){dispara(S,nr,'deja',id,li.ctl,ev,li);if(a==='grave'){if(muere)dispara(S,nr,'muere',id,li.ctl,ev,li);dispara(S,nr,'cem',id,li.o,ev,li)}}
    if(a==='grave'){hs.forEach(function(h){if(!h.fd&&muere)dispara(S,h.n,'hmuere',h.id,h.ctl,ev)});
      tes.forEach(function(t){if(muere)dispara(S,t.n,'aMuere',t.id,t.ctl,ev,t.li);dispara(S,t.n,'aCem',t.id,t.ctl,ev,t.li)});
      S.seats.forEach(function(P,s){P.grave.forEach(function(g){if(g!==id&&ESTAT[S.cards[g].n]&&ESTAT[S.cards[g].n].aCemG)dispara(S,S.cards[g].n,'aCemG',g,s,ev)})})}
    hs.forEach(function(h){var x=S.cards[h.id];if(!x||!enMesa(S,h.id))return;if(es(x,'Aura')){anota(S,null,nom(x)+' se queda sin criatura y va al cementerio');mover(S,h.id,'grave')}else delete x.att})}
  return w}
// quién controla una criatura según las Auras de control que tenga puestas
function aControlar(S,id){var s=null;campo(S).forEach(function(x){var c=S.cards[x];if(c.att===id&&regla(c).control)s=donde(S,x).s});if(s==null)s=S.cards[id].base!=null?S.cards[id].base:S.cards[id].o;
  if(donde(S,id).s!==s){anota(S,null,S.seats[s].name+' toma el control de '+nom(S.cards[id]));mover(S,id,'field',{s:s})}}
function rebaraja(S,s){ // nuevos ids: nadie puede seguir una carta conocida dentro de la biblioteca
  var P=S.seats[s];var v=P.lib;P.lib=mezclar(v.map(function(id){var c=S.cards[id],n=nid(S);c.id=n;S.cards[n]=c;return n}));v.forEach(function(id){delete S.cards[id]});P.look=null}
function destruye(S,id,porque,nr){
  var c=S.cards[id];if(!c||!enMesa(S,id))return;
  if(c.regen&&!nr&&!c.noreg){c.regen--;if(!c.regen)delete c.regen;pon(S,id,true);delete c.dmg;delete c.mt;delete c.atk;delete c.blk;delete c.bloqueada;anota(S,null,nom(c)+' se regenera');return}
  anota(S,null,nom(c)+(criatura(c)?' muere':' es destruida')+(porque?' ('+porque+')':''));mover(S,id,'grave')}
function sacrifica(S,id){var c=S.cards[id];if(!c||!enMesa(S,id))return;var s=donde(S,id).s,t=testigos(S),li=info(S,id);anota(S,s,'sacrifica '+nom(c));t.forEach(function(q){dispara(S,q.n,'sac',q.id,q.ctl,li,q.li)});mover(S,id,'grave')}
function descartar(S,s,id,txt,pa){var c=S.cards[id];if(!c)return;anota(S,s,(txt||'descarta')+' '+c.n,null,{c:[c.n],v:'descarta',pa:pa?1:undefined});if(dat(c).ma){mover(S,id,'exile',{ex:{n:'madness'}});S.cards[id].mad=1;S.disp.push({n:c.n,e:'_madness',j:0,src:id,ctl:s,d:{}})}else mover(S,id,'grave')}

/* ---------- disparos ---------- */
// cual: con qué partes del disparo quedarse, si la carta tiene varias (mantención propia, ajena o de todos)
function dispara(S,n,e,src,ctl,d,li,cual){var g=ESTAT[n];if(!g||!g[e]||!S.seats[ctl])return;[].concat(g[e]).forEach(function(q,j){if(cual&&!cual(q))return;var k=new Ctx(S,{id:src,n:n,yo:ctl,d:d,li:li});if(q.si&&!q.si(k))return;S.disp.push({n:n,e:e,j:j,src:src,ctl:ctl,d:d||{},li:li||null})})}
// Cómo se llama cada disparo en la pila. Los que empiezan con _ son de palabras clave o de reglas sueltas.
var EVT={entra:'efecto al entrar',muere:'efecto al morir',cem:'efecto al ir al cementerio',deja:'efecto al irse',hmuere:'murió la criatura encantada',voltea:'efecto al darse vuelta',aMuere:'murió una criatura',aCem:'algo fue al cementerio',aCemG:'murió una criatura',sac:'por un sacrificio',mant:'mantención',mantG:'mantención, desde el cementerio',fin:'final del turno',ataca:'al atacar',bloqueos:'tras los bloqueos',danoJ:'hizo daño a un jugador',danoC:'hizo daño a una criatura',danado:'recibió daño',lanza:'lanzaste un hechizo',luego:'comienzo del paso final',ciclo:'al usar cycling',estado:'se sacrifica',_madness:'madness',_echo:'echo',_fade:'fading',_reina:'exilia lo que sostenía',_ll:'ganas vida por el daño',_flank:'flanking'};
function guionD(t){return t.e[0]==='_'?{}:[].concat(ESTAT[t.n][t.e])[t.j]}
function titulo(t){return t.n+': '+(guionD(t).txt||EVT[t.e]||'efecto')}
// Todo lo que se disparó a la vez va a la pila: primero lo del jugador en turno. Cada uno ordena lo suyo; lo último en entrar se resuelve primero.
function ponDisparos(S){
  var l=S.disp;S.disp=[];[S.turn,1-S.turn].forEach(function(s){var m=l.filter(function(t){return t.ctl===s}),g=[];if(!m.length||!S.seats[s])return;
    m.forEach(function(t){var k=titulo(t);if(g.indexOf(k)<0)g.push(k)});
    var pregunta=g.length>1&&g.length<9&&S.seats[1]&&!(S.modo==='claude'&&s===1),o=[];
    while(g.length)o=o.concat(g.splice(g.length>1&&pregunta?pide1(S,s,'Se dispararon varios efectos tuyos a la vez. ¿Cuál se resuelve primero?',g):0,1));
    m.sort(function(a,b){return o.indexOf(titulo(b))-o.indexOf(titulo(a))}).forEach(function(t){aLaPila(S,t)})})}
function aLaPila(S,t){
  var q=guionD(t),k=new Ctx(S,{id:t.src,n:t.n,yo:t.ctl,d:t.d,li:t.li}),tg=null;if(q.pre&&!q.pre(k))return;
  if(q.tg){var ca=q.uno&&candidatos(S,k,q.tg);tg=ca&&ca.length===1?ca:objetivos(S,k,q.tg);if(!tg){anota(S,null,t.n+': no hay '+q.tg.txt.replace(/^una? /,'')+' como objetivo');return}if(!tg.length)return}
  var h=nid(S),gr=S.gn=(S.gn||0)+1;S.cards[h]={id:h,gr:gr,n:titulo(t),o:t.ctl,ctl:t.ctl,habil:1,disp:1,dk:[t.n,t.e,t.j],src:t.src,tg:tg||undefined,d:t.d,li:t.li||info(S,t.src),tok:{n:titulo(t),t:'Habilidad',m:0}};S.stack.push(h);
  grupo(S,gr,function(){anota(S,t.ctl,'pone en la pila '+titulo(t)+(tg?', objetivo: '+nomTg(S,tg):''),null,{h:1})})}
// Disparos de palabras clave
function especial(S,c){
  var e=c.dk[1],id=c.src,s=c.ctl,q=S.cards[id],k=new Ctx(S,{id:id,n:c.dk[0],yo:s,d:c.d,li:c.li});
  if(e==='_ciclo')return k.robar(s,1);
  if(e==='_ll')return vida(S,s,c.d.n,c.dk[0]);
  if(e==='_flank')return k.mod(c.d.b,-1,-1);
  if(e==='_reina')return c.d.l.forEach(function(z){if(enMesa(S,z))k.exilia(z)});
  if(e==='_madness'){if(!q||!q.mad)return;if(!puedeLanzar(S,s,id,'ma')&&pide1(S,s,'Descartaste '+q.n+': ¿la lanzas por madness '+dat(q).ma+'?',['Lanzarla','Al cementerio'])===0)return lanza(S,s,id,{via:'ma'});delete q.mad;return mover(S,id,'grave')}
  if(!q||!enMesa(S,id))return;
  if(e==='_echo'){if(!k.paga(s,dat(q).ec,'de echo para conservar '+c.dk[0]))sacrifica(S,id);return}
  if(e==='_fade'){if(q.cnt&&q.cnt.fade){q.cnt.fade--;if(!q.cnt.fade)delete q.cnt.fade;anota(S,null,'Fading: '+c.dk[0]+' queda con '+(q.cnt.fade||0)+' contadores')}else sacrifica(S,id)}}
function nomTg(S,l){return (l||[]).map(function(q){return /^s[01]$/.test(q)?S.seats[+q[1]].name:S.cards[q]?nom(S.cards[q]):'una carta que ya no está'}).join(', ')}
function pide1(S,s,txt,ops){return S.seats[s]?pide({s:s,tipo:'opcion',txt:txt,ops:ops}):0}
// Muertes y otras consecuencias que no esperan a nadie. Devuelve true si cambió algo.
function consecuencias(S){
  var muere=[],l=campo(S),i;
  l.forEach(function(x){var k=S.cards[x].cnt,n=k&&Math.min(k['+1/+1']||0,k['-1/-1']||0);if(n)['+1/+1','-1/-1'].forEach(function(q){k[q]-=n;if(!k[q])delete k[q]})});
  l.forEach(function(x){var c=S.cards[x];if(!criatura(c))return;var f=fr(S,x);if(!f)return;if(f[1]<=0)muere.push([x,'resistencia '+f[1],1]);else if((c.dmg||0)>=f[1]||c.mt)muere.push([x,'daño',0])});
  if(muere.length){junto(S,function(){muere.forEach(function(m){if(m[2]){anota(S,null,nom(S.cards[m[0]])+' muere ('+m[1]+')');mover(S,m[0],'grave')}else destruye(S,m[0],m[1])})});return true}
  for(i=0;i<l.length;i++){var x=l[i],c=S.cards[x];if(!c||c.fd)continue;
    if(es(c,'Aura')){var h=c.att;if(!h||!enMesa(S,h)||!puedeEncantar(S,x,h,1)){anota(S,null,c.n+' no tiene dónde quedar y va al cementerio');mover(S,x,'grave');return true}}
    var es0=regla(c).estado;if(es0&&!S.stack.some(function(z){var q=S.cards[z];return q.src===x&&q.dk&&q.dk[1]==='estado'})&&!S.disp.some(function(t){return t.src===x&&t.e==='estado'}))dispara(S,dat(c).n,'estado',x,donde(S,x).s,{});
    if(es(c,'Legendary')){var s=donde(S,x).s,ig=S.seats[s].field.filter(function(z){return S.cards[z]&&!S.cards[z].fd&&dat(S.cards[z]).n===dat(c).n});
      if(ig.length>1){var q=elige(S,s,{txt:'Regla de leyendas: ¿con cuál '+c.n+' te quedas?',ops:ig,min:1,max:1})[0];junto(S,function(){ig.forEach(function(z){if(z!==q){anota(S,null,nom(S.cards[z])+' va al cementerio (regla de leyendas)');mover(S,z,'grave')}})});return true}}}
  return false}
/* ---------- prioridad ---------- */
function muerto(S){return S.seats.some(function(P){return P.life<=0||P.sinmazo})}
function nadie(S,s){return S.fin?'La partida ya terminó':S.prio===s?'':S.decl&&!S.stack.length?(S.decl==='atq'?'Falta declarar atacantes':'Falta declarar bloqueos'):'Espera: ahora le toca responder a '+(S.seats[1-s]||{}).name+(S.stack.length&&S.cards[S.stack[S.stack.length-1]].ctl===s?'. Para jugar varias cosas seguidas, marca antes "Conservar la prioridad" en Más':'')}
// ¿Este asiento quiere detenerse en la etapa actual, con la pila vacía?
function para(S,s){var mio=s===S.turn,f=S.fase==='dano1'?'dano':S.fase;if(f==='bloqueo'||S.fase==='dano1'||(mio?f==='main1'||f==='main2':f==='end'))return true;return !!(S.seats[s].par||PARADAS)[(mio?'m':'r')+f]}
function pasaSolo(S){var s=S.prio;if(s==null||S.modo==='claude'&&s===1)return false;if(S.stack.length)return S.modo==='solo';
  if(S.hasta&&s===S.turn&&S.fase!=='bloqueo'&&orde(S.fase)<orde(S.hasta))return true;return !para(S,s)}
function entra(S,f){S.fase=f;S.prio=S.turn;S.pas=0;S.seats.forEach(function(P){P.pool=''});if(S.hasta&&orde(f)>=orde(S.hasta))delete S.hasta}
function pasaPrio(S,by){
  var e=nadie(S,by);if(e)no(e);if(S.seats.some(function(P){return !P.listo}))no('Falta elegir la mano inicial');
  if(S.seats[1]&&!S.pas){S.pas=1;S.prio=1-by;return}
  S.pas=0;if(S.stack.length){resolver(S,S.stack[S.stack.length-1]);S.prio=S.decl&&!S.stack.length?null:S.turn}else avanza(S)}
// Tras lanzar o activar algo, la palabra pasa al otro, salvo que se pida conservarla.
function cede(S,by,a){if(by!==S.turn)delete S.hasta;S.pas=0;S.prio=by;if(S.seats[1]&&!a.retiene){S.prio=1-by;S.pas=1}}
// Los dos pasaron con la pila vacía: etapa siguiente
function avanza(S){
  function at(){return campo(S).some(function(x){return S.cards[x].atk})}
  switch(S.fase){
  case 'upkeep':entra(S,'draw');robaTurno(S,S.turn);return;
  case 'draw':return entra(S,'main1');
  case 'main1':if(S.ataco===S.tn)return entra(S,'main2');return entra(S,'combat');
  case 'combat':entra(S,'ataque');S.prio=null;S.decl='atq';return;
  case 'ataque':if(!at())return entra(S,'finc');entra(S,'bloqueo');S.prio=null;S.decl='blq';return;
  case 'bloqueo':S.fs=campo(S).filter(function(x){return (S.cards[x].atk||S.cards[x].blk)&&tiene(S,x,'first strike')});entra(S,!at()?'finc':S.fs.length?'dano1':'dano');if(S.fase!=='finc')pega(S,S.fase==='dano1');return;
  case 'dano1':if(!at())return entra(S,'finc');entra(S,'dano');pega(S,false);return;
  case 'dano':return entra(S,'finc');
  case 'finc':finCombate(S);return entra(S,'main2');
  case 'main2':entra(S,'end');pasoFinal(S);return;
  case 'end':case 'limpia':return limpieza(S)}
  entra(S,'main1')}
// Deja la mesa en el próximo punto donde alguien tiene que decidir algo.
function asienta(S){
  S.disp=S.disp||[];S.dif=S.dif||[];S.seats.forEach(function(P){P.fuera=P.fuera||[]});
  for(var v=0;v<600;v++){
    if(S.fin)break;
    if(consecuencias(S)){if(S.limp)S.limp=2;continue}
    if(S.disp.length){if(muerto(S)&&!S.sigo)break;var h0=S.stack.length;ponDisparos(S);
      if(S.stack.length&&S.prio==null){S.prio=S.turn;S.pas=0}
      else if(S.stack.length>h0&&S.pas){S.prio=1-S.prio;S.pas=0} // su propia jugada disparó algo: antes de cederla, quien jugó vuelve a tener la palabra
      continue}
    if(muerto(S)&&!S.sigo||S.seats.some(function(P){return !P.listo}))break;
    if(S.decl&&!S.stack.length){S.prio=null;
      if(S.decl==='atq'){if(S.hasta&&orde(S.hasta)>orde('ataque')||!S.seats[S.turn].field.some(function(x){return !puedeAtacar(S,x)})){atacar(S,S.turn,[]);continue}}
      else if(!S.seats[1]||!S.seats[1-S.turn].field.some(function(b){return S.seats[S.turn].field.some(function(a){return S.cards[a].atk&&!puedeBloquear(S,b,a)})})){bloqueosListos(S,1-S.turn);continue}
      break}
    if(S.limp&&S.prio==null){if(S.limp===2){S.limp=1;S.prio=S.turn;S.pas=0}else proximoTurno(S);continue}
    if(pasaSolo(S)){pasaPrio(S,S.prio);continue}
    break}}

/* ---------- elegir ---------- */
// q: {txt, ops, min, max}. obj: son objetivos (nunca se eligen solos). ver: cartas que hay que mostrar además de las elegibles.
function elige(S,s,q){
  var ops=q.ops.filter(function(x,i,l){return l.indexOf(x)===i}),max=Math.min(q.max,ops.length),min=Math.min(q.min,max);if(!max)return q.ver&&q.ver.length&&S.seats[s]&&CT?(pide({s:s,tipo:'cartas',txt:q.txt+' (no hay ninguna que sirva)',ops:[],min:0,max:0,ver:q.ver}),[]):[];
  if(CT&&CT.pre&&CT.quien===s&&CT.cancel){var u=CT.pre.filter(function(x){return ops.indexOf(x)>=0}).slice(0,max);if(u.length>=min&&u.length){CT.pre=CT.pre.filter(function(x){return u.indexOf(x)<0});return u}}
  if(!q.obj&&!q.ver&&(min===max&&max===ops.length||q.todo&&ops.length<=max))return ops;
  if(!S.seats[s])return ops.slice(0,min);
  var r=pide({s:s,tipo:'cartas',txt:q.txt,ops:ops,min:min,max:max,nada:q.nada,ver:q.ver,obj:q.obj});return r}
function valida(q,r){
  if(q.tipo==='reparto'){if(!Array.isArray(r)||r.length!==q.ops.length)return null;r=r.map(Number);var su=0;if(r.some(function(x){su+=x;return !(x>=0)||x%1})||su!==q.total)return null;
    if(q.tr&&r[r.length-1]>0&&q.let1.some(function(l,i){return r[i]<l}))return null;return r}
  if(q.tipo==='opcion'){r=Array.isArray(r)?r[0]:r;r=Math.round(+r);return r>=0&&r<q.ops.length?r:null}
  if(q.tipo==='numero'){r=Array.isArray(r)?r[0]:r;r=Math.round(+r);return r>=q.min&&r<=q.max?r:null}
  if(!Array.isArray(r))return null;r=r.map(String);if(r.length<q.min||r.length>q.max||r.some(function(x,i){return q.ops.indexOf(x)<0||r.indexOf(x)!==i}))return null;return r}
// ¿La carta o jugador t puede ser objetivo de k?
function protegida(S,id,f){var k=kws(S,id);return k.some(function(q){return q==='proC'&&f.cr||/^pro[WUBRG]$/.test(q)&&(f.k||'').indexOf(q[3])>=0})}
function sirve(S,k,sp,t){
  if(/^s[01]$/.test(t))return !!sp.jug&&!!S.seats[+t[1]];
  if(!sp.f)return false;var w=S.cards[t]&&donde(S,t);if(!w||w.z!==(sp.z||'field')||t===k.pilaId)return false;
  if(sp.mio&&w.s!==k.yo)return false;if(!sp.f(S,t,k))return false;
  if(w.z==='field'){if(tiene(S,t,'shroud'))return false;if(protegida(S,t,k.fuente()))return false;if(k.aura&&!puedeEncantar(S,k.id,t))return false}
  return true}
function candidatos(S,k,sp){
  var l=sp.z==='stack'?S.stack.slice().reverse():sp.z==='grave'?S.seats.reduce(function(a,P,s){return a.concat(sp.mio&&s!==k.yo?[]:P.grave)},[]):campo(S);
  l=l.filter(function(t){return sirve(S,k,sp,t)});if(sp.jug)l=l.concat(S.seats.map(function(_,s){return 's'+s}));if(!sp.f)l=l.filter(function(t){return /^s[01]$/.test(t)});return l}
function objetivos(S,k,sp,pre){
  var l=candidatos(S,k,sp),min=sp.min==null?1:sp.min,max=sp.max||1;
  if(!l.length)return min?null:[];if(l.length<min)return null;
  if(pre&&pre.length){var u=pre.filter(function(t){return l.indexOf(t)>=0});if(u.length<Math.min(pre.length,max)||u.length<min)no('Objetivo inválido para '+k.n+': tiene que ser '+sp.txt+'. Sirven: '+l.map(function(t){return t==='s'+k.yo?'yo':/^s[01]$/.test(t)?'rival':t}).join(', '));return u.slice(0,max)}
  return elige(S,k.yo,{txt:k.n+': elige '+sp.txt+(max>1?' como objetivos':' como objetivo'),ops:l,min:min,max:max,obj:1})}
function puedeEncantar(S,a,h,ya){var c=S.cards[a],g=ESTAT[c.n]||{},w=donde(S,h);if(!g.tg||!w||w.z!=='field')return false;var wa=donde(S,a),yo=wa?wa.s:c.o;
  if(!g.tg.f(S,h,{S:S,yo:g.control||c.n==='Fire Whip'&&ya?w.s:yo,id:a}))return false;return !protegida(S,h,{k:colores(c)})}
function ponAura(S,a,h,s){mover(S,a,'field',{s:s,host:h})}

/* ---------- daño y vida ---------- */
function golpe(S,f,t,n,comb){
  if(!(n>0))return 0;
  if(/^s[01]$/.test(t)){var s=+t[1],P=S.seats[s];if(!P)return 0;
    var pa=P.field.filter(function(x){var c=S.cards[x];return c.n==='Pariah'&&!c.fd&&c.att&&enMesa(S,c.att)})[0];if(pa){anota(S,null,'Pariah desvía el daño a '+nom(S.cards[S.cards[pa].att]));return golpe(S,f,S.cards[pa].att,n,comb)}
    n=escudo(S,P,n,P.name);if(!n)return 0;P.life-=n;anota(S,null,f.n+' hace '+n+' de daño a '+P.name+': '+P.life);
    if(f.id&&f.reg)dispara(S,f.reg,'danoJ',f.id,f.ctl,{s:s,n:n,comb:!!comb},f)}
  else{var c=S.cards[t];if(!c||!enMesa(S,t)||!criatura(c))return 0;
    if(protegida(S,t,f)||dat(c).n==='Cho-Manno, Revolutionary'&&!c.fd){anota(S,null,nom(c)+' previene el daño de '+f.n);return 0}
    n=escudo(S,c,n,nom(c));if(!n)return 0;c.dmg=(c.dmg||0)+n;if(f.dt)c.mt=1;if(f.n==='Incinerate')c.noreg=1;anota(S,null,f.n+' hace '+n+' de daño a '+nom(c));
    if(!c.fd)dispara(S,dat(c).n,'danado',t,donde(S,t).s,{n:n});if(f.id&&f.reg)dispara(S,f.reg,'danoC',f.id,f.ctl,{id:t,n:n},f)}
  (f.ll||[]).forEach(function(q){S.disp.push({n:q[1],e:'_ll',j:0,src:f.id,ctl:q[0],d:{n:n}})});return n}
function escudo(S,q,n,nm){if(!q.prev)return n;var e=Math.min(q.prev,n);q.prev-=e;if(!q.prev)delete q.prev;anota(S,null,'Se previenen '+e+' de daño a '+nm);return n-e}
function fuente(S,id){var f=info(S,id);if(!f)return {n:'?',k:'',ll:[]};f.reg=S.cards[id].fd?null:dat(S.cards[id]).n;return f}
function vida(S,s,d,por){if(!d||!S.seats[s])return;if(d>0&&campo(S).some(function(x){return S.cards[x].n==='Sulfuric Vortex'&&!S.cards[x].fd})){anota(S,null,'Sulfuric Vortex impide que '+S.seats[s].name+' gane vida');return}
  S.seats[s].life+=d;anota(S,null,S.seats[s].name+(d<0?' pierde '+(-d):' gana '+d)+' de vida'+(por?' ('+por+')':'')+': '+S.seats[s].life)}

/* ---------- contexto de lo que se resuelve ---------- */
function Ctx(S,o){this.S=S;this.id=o.id;this.n=o.n;this.yo=o.yo;this.el=1-o.yo;this.tg=o.tg||[];this.x=o.x||0;this.d=o.d||{};this.li=o.li||(S.cards[o.id]&&enMesa(S,o.id)?info(S,o.id):null);var op=o.op||this.d.op||{};this.k0=!!op.k0;this.k1=!!op.k1;this.n0=o.n0;this.pilaId=o.pilaId;this.aura=o.aura}
var X=Ctx.prototype;
X.fuente=function(){var S=this.S,c=S.cards[this.id],f;if(c&&enMesa(S,this.id))f=fuente(S,this.id);else if(this.li){f=Object.assign({ll:[]},this.li);f.reg=f.t==='Creature'?null:this.n}else f={id:this.id,n:this.n,k:c?dat(c).k||'':'',ll:[],ctl:this.yo,cr:false};if(this.mitK!=null)f.k=this.mitK;f.ctl=this.yo;return f};
X.fza=function(){var f=enMesa(this.S,this.id)?fr(this.S,this.id):null;return Math.max(0,f?f[0]:this.li?this.li.p:0)};
X.enMesa=function(i){return enMesa(this.S,i)};
X.enGrave=function(i){var w=this.S.cards[i]&&donde(this.S,i);return !!w&&w.z==='grave'};
X.campo=function(f,s){var k=this,S=k.S;return (s==null?campo(S):S.seats[s]?S.seats[s].field.slice():[]).filter(function(i){return f(S,i,k)})};
X.mano0=function(s){return this.S.seats[s]?this.S.seats[s].hand.slice():[]};
X.junto=function(f){return junto(this.S,f)};
X.cada=function(f){var S=this.S;[S.turn,1-S.turn].forEach(function(s){if(S.seats[s])f(s)})};
X.elige=function(s,txt,ops,min,max,o){return elige(this.S,s,Object.assign({txt:txt,ops:ops,min:min,max:max},o||{}))};
X.uno=function(s,txt,ops,o){o=o||{};return elige(this.S,s,Object.assign({txt:txt,ops:ops,min:o.min==null?1:o.min,max:1},{nada:o.nada,ver:o.ver}))[0]};
X.opcion=function(s,txt,ops){return ops.length<2?0:pide1(this.S,s,txt,ops)};
X.sino=function(s,txt,a,b){return pide1(this.S,s,txt,[a||'Sí',b||'No'])===0};
X.numero=function(s,txt,a,b){return a>=b?a:this.S.seats[s]?pide({s:s,tipo:'numero',txt:txt,min:a,max:b}):a};
X.color=function(s,txt){return 'WUBRG'[pide1(this.S,s,txt||this.n+': ¿qué color?',['Blanco','Azul','Negro','Rojo','Verde'])]};
X.objetivo=function(sp){var t=objetivos(this.S,this,sp);return t&&t[0]};
X.otroCtl=function(s){var k=new Ctx(this.S,{id:this.id,n:this.n,yo:s,li:this.li});return k};
X.azar=function(n){return azar(n)};
X.nota=function(x,s,cs){anota(this.S,s==null?this.yo:s,x,null,cs&&cs.length?{c:cs,v:'muestra'}:null)};
X.di=function(s,x){anota(this.S,s,x);this.S.log[this.S.log.length-1].d=1};
X.puede=function(s,c,x){return !!sugiere(this.S,s,c,x)};
X.maxX=function(c){return maxX(this.S,this.yo,c)};
X.cobra=function(s,c){if(!this.puede(s,c))return false;pagar(this.S,s,c,0);return true};
X.paga=function(s,c,txt){if(!this.S.seats[s])return false;if(simbolos(c).join('')==='0')return true;if(!this.puede(s,c)){anota(this.S,s,'no puede pagar '+c+' '+txt);return false}if(!this.sino(s,'¿Pagas '+c+' '+txt+'?','Pagar '+c,'No pagar'))return false;pagar(this.S,s,c,0);return true};
X.dano=function(t,n){return golpe(this.S,this.fuente(),t,n)};
X.golpe=function(f,t,n){f=Object.assign({},f);return golpe(this.S,f,t,n)};
X.danoTodos=function(f,n,jug){var k=this,q=k.fuente(),S=k.S,l=k.campo(f);k.junto(function(){l.forEach(function(i){golpe(S,q,i,n)});if(jug)S.seats.forEach(function(_,s){golpe(S,q,'s'+s,n)})})};
X.vida=function(s,d){vida(this.S,s,d,this.n)};
X.robar=function(s,n){var S=this.S;if(!S.seats[s]||n<1)return;var r=robar(S,s,n);if(r.length)anota(S,s,'roba '+r.length+(r.length>1?' cartas':' carta')+' ('+this.n+')',{s:s,x:'robas '+r.map(function(x){return S.cards[x].n}).join(', ')})};
X.tira=function(s,i,suya){descartar(this.S,s,i,null,s!==this.yo&&!suya)};
X.descarta=function(s,n){var k=this;if(!k.S.seats[s])return;elige(k.S,s,{txt:k.n+': elige '+(n>1?n+' cartas que descartas':'la carta que descartas'),ops:k.mano0(s),min:n,max:n}).forEach(function(i){k.tira(s,i,1)})};
X.alAzar=function(s,n){var S=this.S;if(!S.seats[s])return;while(n-->0){var h=S.seats[s].hand;if(!h.length)return;descartar(S,s,h[azar(h.length)],'descarta al azar',1)}};
X.destruye=function(i,nr){destruye(this.S,i,this.n,nr)};
X.arrasa=function(f,nr){var k=this,l=k.campo(f);k.junto(function(){l.forEach(function(i){k.destruye(i,nr)})})};
X.sacrifica=function(i){if(i)sacrifica(this.S,i)};
X.sacN=function(s,f,n,txt){var k=this,l=k.campo(f,s);if(n<1||!l.length)return;var e=elige(k.S,s,{txt:k.n+': elige qué sacrificas ('+txt+')',ops:l,min:n,max:n});k.junto(function(){e.forEach(function(i){sacrifica(k.S,i)})})};
// vuelve: la carta de origen puede devolverla (Parallax Wave, Mesmeric Fiend)
X.exilia=function(i,vuelve){var S=this.S;if(!S.cards[i])return;var w=donde(S,i),mn=w&&w.z==='hand';anota(S,mn?w.s:null,mn?'exilia '+S.cards[i].n+' de su mano ('+this.n+')':nom(S.cards[i])+' se exilia ('+this.n+')',null,mn?{c:[S.cards[i].n],v:'exilia',pa:w.s!==this.yo?1:undefined}:null);mover(S,i,'exile',{ex:{n:this.n,id:this.id,v:vuelve?1:undefined}})};
X.mano=function(i){var S=this.S;if(!S.cards[i]||!enMesa(S,i))return;anota(S,null,nom(S.cards[i])+' vuelve a la mano de '+S.seats[S.cards[i].o].name);mover(S,i,'hand')};
X.aMano=function(i,priv){var S=this.S;if(!S.cards[i])return;if(!priv)anota(S,null,S.cards[i].n+' va a la mano de '+S.seats[S.cards[i].o].name);mover(S,i,'hand')};
X.arriba=function(i){var S=this.S,c=S.cards[i],w=c&&donde(S,i);if(!w)return;var pv=w.z==='hand';anota(S,w.s,'pone '+(pv?'una carta':nom(c))+' sobre su biblioteca',pv?{s:w.s,x:'pones '+c.n+' sobre tu biblioteca'}:null);mover(S,i,'lib',{pos:0})};
X.grave=function(i){mover(this.S,i,'grave')};
X.pon=function(i,s,op){var S=this.S,c=S.cards[i];if(!c)return;if(es(c,'Aura')&&ESTAT[c.n]&&ESTAT[c.n].tg){var k=this,h=elige(S,s,{txt:'¿Dónde va '+c.n+'?',ops:campo(S).filter(function(x){return puedeEncantar(S,i,x)}),min:1,max:1})[0];if(!h)return;ponAura(S,i,h,s);return}
  anota(S,null,c.n+' entra a la mesa de '+S.seats[s].name);mover(S,i,'field',{s:s,tap:op&&op.tap})};
X.ponAura=function(a,h){anota(this.S,this.yo,'pone '+this.S.cards[a].n+' en '+nom(this.S.cards[h]));ponAura(this.S,a,h,this.yo)};
X.contra=function(i,z){var S=this.S,c=S.cards[i];if(!c||S.stack.indexOf(i)<0)return;anota(S,null,nom(c)+' es contrarrestado');mover(S,i,c.op&&c.op.fb?'exile':z||'grave',{pos:0,ex:c.op&&c.op.fb?{n:'flashback'}:null})};
X.mana=function(s,m){var P=this.S.seats[s];P.pool=((P.pool||'')+m).slice(0,40);anota(this.S,s,'agrega maná: '+m)};
X.mod=function(i,p,r){var c=this.S.cards[i];if(!c||!enMesa(this.S,i))return;c.mod=c.mod||[0,0];c.mod[0]+=p;c.mod[1]+=r;anota(this.S,null,nom(c)+' recibe '+sg(p)+'/'+sg(r)+' este turno')};
X.kw=function(i,q){var c=this.S.cards[i];if(!c||!enMesa(this.S,i))return;c.kw=(c.kw||[]).concat(q);anota(this.S,null,nom(c)+' gana '+nkw(q)+' este turno')};
X.cont=function(i,q,n){var c=this.S.cards[i];if(!c||!enMesa(this.S,i))return;contador(this.S,i,q,n)};
X.regen=function(i){var c=this.S.cards[i];if(!c||!enMesa(this.S,i))return;c.regen=(c.regen||0)+1;anota(this.S,null,nom(c)+' tiene lista una regeneración')};
X.gira=function(i){if(!enMesa(this.S,i))return;if(!this.S.cards[i].tap)anota(this.S,null,nom(this.S.cards[i])+' se gira');pon(this.S,i,true)};
X.endereza=function(i){if(!enMesa(this.S,i))return;if(this.S.cards[i].tap)anota(this.S,null,nom(this.S.cards[i])+' se endereza');pon(this.S,i,false)};
X.anima=function(i,p,r,col,q,tipo){var c=this.S.cards[i];if(!c||!enMesa(this.S,i))return;c.anim=true;c.pt=[p,r];c.fijo=false;if(col)c.col=col;if(tipo)c.subt=tipo;c.arte=/artefacto/.test(tipo||'')||undefined;if(q&&q.length)c.kw=(c.kw||[]).concat(q);anota(this.S,null,nom(c)+' es una criatura '+p+'/'+r+' este turno')};
X.tinte=function(i,q){var c=this.S.cards[i];if(!c||!enMesa(this.S,i))return;c.col=q;anota(this.S,null,nom(c)+' es de color '+{W:'blanco',U:'azul',B:'negro',R:'rojo',G:'verde'}[q]+' este turno')};
X.bosque=function(i){var S=this.S,id=this.id;campo(S).forEach(function(x){if(S.cards[x].fw===id)delete S.cards[x].fw});if(S.cards[i]){S.cards[i].fw=id;anota(S,null,nom(S.cards[i])+' gana forestwalk hasta la próxima mantención de '+S.seats[this.yo].name)}};
X.previene=function(t,n){var q=/^s[01]$/.test(t)?this.S.seats[+t[1]]:this.S.cards[t];if(!q)return;q.prev=(q.prev||0)+n;anota(this.S,null,'Se prevendrán los próximos '+n+' de daño a '+(q.name||nom(q))+' este turno')};
X.copia=function(i,de){var S=this.S,c=S.cards[i],o=S.cards[de];if(o.fd){c.como={n:'Boca abajo',t:'Creature',m:0,pt:'2/2'}}else if(o.tok||o.como)c.como=JSON.parse(JSON.stringify(o.como||o.tok));else c.copia=o.copia||o.n;c.nota='copia';anota(S,this.yo,c.n+' copia a '+nom(o))};
X.controla=function(i,s,perm){var S=this.S,c=S.cards[i];if(!c||!enMesa(S,i))return;if(perm)c.base=s;if(donde(S,i).s!==s){anota(S,null,S.seats[s].name+' toma el control de '+nom(c));mover(S,i,'field',{s:s})}};
X.desfasa=function(i){var S=this.S,w=S.cards[i]&&donde(S,i);if(!w||w.z!=='field')return;var P=S.seats[w.s];P.fuera=P.fuera||[];anota(S,null,nom(S.cards[i])+' sale de fase hasta el próximo turno de '+P.name);[i].concat(auras(S,i)).forEach(function(x){var q=S.cards[x],ws=saca(S,x);S.seats[ws.s].fuera=S.seats[ws.s].fuera||[];S.seats[ws.s].fuera.push(x);q.con=w.s;delete q.atk;delete q.blk});campo(S).forEach(function(x){if(S.cards[x].blk===i)delete S.cards[x].blk})};
X.despues=function(n,e,d){this.S.dif=this.S.dif||[];this.S.dif.push({n:n,e:e,src:this.id,ctl:this.yo,d:d||{}})};
X.baraja=function(s){rebaraja(this.S,s);anota(this.S,s,'baraja su biblioteca',null,{m:1})};
X.busca=function(s,f,txt,z,o){var k=this,S=k.S;o=o||{};anota(S,s,'busca en su biblioteca',null,{m:1});
  elige(S,s,{txt:k.n+': busca '+txt,ops:orden(S,S.seats[s].lib.filter(function(i){return f(S,i,k)})),min:0,max:o.max||1,nada:'No tomar nada',ver:orden(S,S.seats[s].lib)}).forEach(function(i){if(z==='field')k.pon(i,s,o);else{anota(S,s,'muestra '+S.cards[i].n+' y la toma',null,{c:[S.cards[i].n],v:'busca'});mover(S,i,'hand')}});k.baraja(s)};
X.cava=function(n){var k=this,S=k.S,l=S.seats[k.yo].lib.slice(0,n);if(!l.length)return;var i=elige(S,k.yo,{txt:k.n+': ¿cuál va a tu mano? El resto va al fondo',ops:l,min:1,max:1,ver:l})[0];anota(S,k.yo,'toma una carta y deja el resto al fondo',{s:k.yo,x:'tomas '+S.cards[i].n});mover(S,i,'hand');l.forEach(function(x){if(x!==i)mover(S,x,'lib',{pos:'bottom'})})};
X.ficha=function(n,nm,pt,col,kw,s,ex){var S=this.S;s=s==null?this.yo:s;creaFicha(S,s,n,nm,pt,col,kw,ex)};
function creaFicha(S,s,n,nm,pt,col,kw,ex){if(!S.seats[s]||n<1)return;n=Math.min(n,60);anota(S,s,'crea '+(n>1?n+' ':'')+nm+' '+(ex&&ex.burst?'':pt)+(n>1?' (fichas)':' (ficha)'));for(var i=0;i<n;i++){var k=nid(S);S.cards[k]=Object.assign({id:k,n:nm,o:s,base:s,sick:true,tok:{n:nm,t:'Token Creature — '+nm,pt:pt,k:col||'',kw:kw||[],m:0}},ex||{});S.seats[s].field.push(k)}}
function contador(S,id,k,n){var c=S.cards[id];c.cnt=c.cnt||{};c.cnt[k]=Math.max(0,(c.cnt[k]||0)+n);if(!c.cnt[k])delete c.cnt[k];anota(S,null,nom(c)+(n<0?' pierde '+(-n):' recibe '+n)+(Math.abs(n)>1?' contadores ':' contador ')+k)}
function nkw(k){return k==='proC'?'protección de criaturas':/^pro/.test(k)?'protección de '+{W:'blanco',U:'azul',B:'negro',R:'rojo',G:'verde'}[k[3]]:k==='imbloqueable'?'"no puede ser bloqueada"':k}

/* ---------- lanzar ---------- */
function principal(S,s){return S.turn===s&&S.prio===s&&!S.stack.length&&(S.fase==='main1'||S.fase==='main2')}
function guion(c){var g=ESTAT[c.n]||{},op=c.op||{};if(op.mit!=null&&g.mit)return Object.assign({},g.mit[op.mit]);if(op.modo!=null&&g.modos)return Object.assign({},g.modos[op.modo][1]);return g}
function instante(d){return /Instant/.test(d.t)||(d.kw||[]).indexOf('flash')>=0}
function costes(S,by,id,via,mit){var c=S.cards[id],d=dat(c),g=ESTAT[c.n]||{};
  if(via==='fd')return '{3}';if(via==='ma')return d.ma;if(via==='fb')return g.fbPago?g.fbPago.c||'':d.fb;
  var b=String(d.c||'');if(b.indexOf(' // ')>0)b=b.split(' // ')[mit||0];return g.baja?g.baja(S,b):b}
function hayObjetivo(S,k,sp){return !sp||candidatos(S,k,sp).length>=(sp.min==null?1:sp.min)}
// '' si se puede lanzar ahora; si no, el motivo.
function puedeLanzar(S,by,id,via){
  var c=S.cards[id],w=c&&donde(S,id);if(!w)return 'Esa carta ya no está';var d=dat(c),g=ESTAT[c.n]||{};via=via||'normal';
  if(es(c,'Land'))return 'Las tierras se juegan, no se lanzan';if(w.s!==by)return c.n+' no es tuya';
  if(via==='fb'){if(w.z!=='grave'||!d.fb)return c.n+' no tiene flashback desde ahí'}else if(via==='ma'){if(!c.mad)return c.n+' no se puede lanzar por madness'}else if(w.z!=='hand')return c.n+' no está en tu mano';
  if(via==='fd'&&!d.mo)return c.n+' no tiene morph';if(via!=='ma'&&S.prio!==by)return nadie(S,by);
  if(via!=='ma'&&(via==='fd'||!instante(d))&&!principal(S,by))return c.n+' solo se lanza en tu etapa principal, con la pila vacía';
  var k=new Ctx(S,{id:id,n:c.n,yo:by,aura:/Aura/.test(d.t)}),que=c.n;
  function ok(sp,co){if(!sugiere(S,by,co,0)&&!(g.alt&&g.alt.si(k)&&via==='normal'))return 'No alcanza el maná para '+que+' ('+co+')';return sp&&!hayObjetivo(S,k,sp)?que+' no tiene objetivo posible ('+sp.txt+')':''}
  if(via==='fd')return ok(null,'{3}');
  if(via==='fb'&&g.fbPago&&!g.fbPago.si(k))return 'No puedes pagar el flashback de '+c.n+' ('+g.fbPago.x+')';
  if(g.mit){var a=[0,1].map(function(i){return ok(g.mit[i].tg,costes(S,by,id,via,i))});return a[0]&&a[1]?a[0]:''}
  return ok(g.modos?null:g.tg,costes(S,by,id,via))}
function lanza(S,by,id,a){return grupo(S,0,function(gr){return lanza1(S,by,id,a,gr)})}
function lanza1(S,by,id,a,gr){
  a=a||{};var via=a.via||'normal',e=puedeLanzar(S,by,id,via);if(e)no(e);
  var c=S.cards[id],d=dat(c),G=ESTAT[c.n]||{},op={},pre=!!a.pre,k=new Ctx(S,{id:id,n:c.n,yo:by,aura:/Aura/.test(d.t)&&via!=='fd',pilaId:null}),g=via==='fd'?{}:G;
  function pagable(co,x){return !!sugiere(S,by,co,x||0)}
  if(g.mit){var pos=[0,1].filter(function(i){return pagable(costes(S,by,id,via,i))&&(k.mitK=dat({n:c.n}).k,hayObjetivo(S,k,g.mit[i].tg))});op.mit=a.mitad!=null&&pos.indexOf(+a.mitad)>=0?+a.mitad:pos.length===1?pos[0]:pos[pide1(S,by,c.n+': ¿qué mitad lanzas?',pos.map(function(i){return d.n.split(' // ')[i]+' '+costes(S,by,id,via,i)}))];
    k.mitK=(simbolos(costes(S,by,id,via,op.mit)).filter(function(q){return 'WUBRG'.indexOf(q)>=0})[0])||'';g=g.mit[op.mit]}
  if(g.modos){pos=g.modos.map(function(_,i){return i}).filter(function(i){return hayObjetivo(S,k,g.modos[i][1].tg)});op.modo=a.modo!=null&&pos.indexOf(+a.modo)>=0?+a.modo:pos[pos.length>1?pide1(S,by,c.n+': elige el modo',pos.map(function(i){return g.modos[i][0]})):0];g=g.modos[op.modo][1]}
  var co=costes(S,by,id,via,op.mit),alt=via==='normal'&&G.alt&&G.alt.si(k)?G.alt:null,usa=false;
  if(alt){usa=!pagable(co)||(pre?!!a.alterno:pide1(S,by,c.n+': ¿cómo lo pagas?',['Pagar '+co,alt.x[0].toUpperCase()+alt.x.slice(1)])===1);if(usa)co=''}
  if(via==='fb'){op.fb=1;if(G.fbPago)alt=G.fbPago,usa=true}
  (via==='fd'?[]:G.kick||[]).forEach(function(q,j){if(!pagable(co+q.c))return;var si=pre?a.kicker===true||Array.isArray(a.kicker)&&a.kicker.indexOf(j)>=0||a.kicker===q.c:pide1(S,by,c.n+': ¿pagas el kicker?',['Kicker '+q.x,'Sin kicker'])===0;if(si){op['k'+j]=1;co+=q.c}});
  var bb=null;if(G.bb&&(via==='normal'||via==='ma')){bb=typeof G.bb==='string'?{x:G.bb,c:G.bb}:G.bb;if(bb.c?!pagable(co+bb.c):!bb.si(k))bb=null;else if(pre?!a.buyback:pide1(S,by,c.n+': ¿pagas buyback ('+bb.x+')?',['Con buyback','Sin buyback'])!==0)bb=null;if(bb){op.bb=1;if(bb.c)co+=bb.c}}
  var x=0;if(/\{X\}/.test(co)&&!usa){var mx=maxX(S,by,co,G.xk);if(a.x!=null){x=num(a.x,0,99);if(x>mx)no('Con tu maná, X puede ser '+mx+' como máximo')}else x=k.numero(by,c.n+': ¿cuánto vale X?',0,mx)}
  k.x=x;k.k0=op.k0;
  if(g.tg){k.tg=objetivos(S,k,g.tg,a.objetivos)||no(c.n+' no tiene objetivo posible');
    if(k.tg.some(function(t){return S.cards[t]&&S.cards[t].n==="Kaervek's Torch"&&S.stack.indexOf(t)>=0}))co+='{2}';
    if(g.rep)op.rep=repartir(S,by,k,g.rep,a.reparto)}
  pagar(S,by,costeX(co,x,G.xk),x,a.paga);if(usa&&alt)alt.f(k);if(bb&&bb.f)bb.f(k);
  mover(S,id,'stack',{s:by,fd:via==='fd'});c=S.cards[id];c.op=op;c.gr=gr;if(x)c.x=x;if(k.tg.length)c.tg=k.tg;
  var como=[via==='fb'?'flashback':via==='ma'?'madness':'',usa&&via==='normal'?alt.x:'',op.k0||op.k1?'kicker':'',op.bb?'buyback':'',op.mit!=null?d.n.split(' // ')[op.mit]:'',x?'X='+x:''].filter(Boolean).join(', ');
  anota(S,by,(c.fd?'lanza una criatura boca abajo':'lanza '+c.n)+(como?' ('+como+')':'')+(k.tg.length?', objetivo: '+k.tg.map(function(t){return nomTg(S,[t])+(op.rep?' ('+op.rep[t]+')':'')}).join(', '):''),null,{h:1});
  if(!c.fd)S.seats[by].field.slice().forEach(function(y){if(!S.cards[y].fd)dispara(S,dat(S.cards[y]).n,'lanza',y,by,{t:d.t})})}
function repartir(S,by,k,n,pre){var r={},q=n,l=k.tg;l.forEach(function(t,i){var f=l.length-1-i,v;if(!f)v=q;else if(q-f<=1)v=1;else if(Array.isArray(pre)&&pre[i]>=1&&pre[i]<=q-f)v=+pre[i];else v=k.numero(by,k.n+': ¿cuánto daño a '+nomTg(S,[t])+'? (quedan '+q+')',1,q-f);r[t]=v;q-=v});return r}

/* ---------- habilidades ---------- */
// Habilidades que el controlador puede activar desde esta carta: [{id, dk, h}]. Las que da un Aura son de la criatura.
function habs(S,id){
  var c=S.cards[id],w=c&&donde(S,id),r=[];if(!w)return r;var g=regla(c),d=dat(c);
  if(w.z==='hand'){if(d.cy)r.push({id:id,ciclo:1,h:{x:'Cycling: descartar y robar una carta',c:d.cy}});return r}
  if(w.z==='grave'){(g.act||[]).forEach(function(h,j){if(h.zona==='grave')r.push({id:id,dk:[c.n,'act',j],h:h})});return r}
  if(w.z!=='field')return r;
  if(c.fd){if(d.mo)r.push({id:id,voltear:1,h:{x:'Dar vuelta (morph)',c:d.mo}});return r}
  (g.act||[]).forEach(function(h,j){if(!h.zona)r.push({id:id,dk:[d.n,'act',j],h:h})});
  auras(S,id).forEach(function(a){var q=regla(S.cards[a]);(q.da||[]).forEach(function(h,j){r.push({id:id,dk:[dat(S.cards[a]).n,'da',j],h:h})});if(S.cards[a].n==="Gaea's Embrace"&&donde(S,a).s===w.s)r.push({id:a,dk:[S.cards[a].n,'act',0],h:q.act[0]})});
  return r}
function puedeActivar(S,by,q){
  var c=S.cards[q.id],w=c&&donde(S,q.id),h=q.h;if(!w||w.s!==by)return 'No controlas esa carta';if(!h.mana&&S.prio!==by)return nadie(S,by);
  if(q.voltear||q.ciclo)return sugiere(S,by,h.c,0,[q.id])?'':'No alcanza el maná para '+h.c;
  if(w.z==='field'&&auras(S,q.id).some(function(a){return S.cards[a].n==='Arrest'}))return 'Arrest impide activar '+nom(c);
  if(h.gira&&c.tap)return nom(c)+' ya está girada';if(h.gira&&criatura(c)&&c.sick&&!tiene(S,q.id,'haste'))return nom(c)+' acaba de entrar y no puede girarse';
  if(h.vel==='conjuro'&&!principal(S,by))return 'Eso solo se puede en tu etapa principal, con la pila vacía';if(h.vel==='turno'&&S.turn!==by)return 'Eso solo se puede en tu turno';
  if(h.una&&c.una&&c.una[q.dk.join()]===S.tn)return nom(c)+' ya usó esa habilidad este turno';
  if(h.quita&&!(c.cnt&&c.cnt[h.quita]))return nom(c)+' no tiene contadores';
  var k=new Ctx(S,{id:q.id,n:q.dk[0],yo:by});if(h.si&&!h.si(k))return 'No se cumple la condición de '+nom(c);
  if(h.c&&!sugiere(S,by,h.c,0,h.gira||h.sac?[q.id]:[]))return 'No alcanza el maná para '+h.c;
  if(h.tg&&!hayObjetivo(S,k,h.tg))return nom(c)+' no tiene objetivo posible ('+h.tg.txt+')';
  if(h.pago&&!h.si&&!prueba1(S,h,k))return 'No tienes con qué pagar el coste de '+nom(c);
  return ''}
// ¿Hay algo con qué pagar el coste que no es maná? Se ensaya en una copia del estado.
function prueba1(S,h,k){
  var ct=CT,te=TES,vacio=false;CT={t:[],pos:0,cancel:1,seco:1};TES=null;var T=JSON.parse(JSON.stringify(S,sinIa)),q=new Ctx(T,{id:k.id,n:k.n,yo:k.yo}),n=T.log.length;
  try{h.pago(q);vacio=T.log.length===n}catch(e){vacio=!(e instanceof Falta)||!e.q.ops||!e.q.ops.length}CT=ct;TES=te;return !vacio}
function activa(S,by,id,j,a){return grupo(S,0,function(gr){return activa1(S,by,id,j,a,gr)})}
function activa1(S,by,id,j,a,gr){
  a=a||{};var q=habs(S,id)[j];if(!q)no('Esa habilidad ya no está');var e=puedeActivar(S,by,q);if(e)no(e);
  var h=q.h,c=S.cards[q.id],d=dat(c),nm=nom(c);
  if(q.voltear){pagar(S,by,h.c,0,a.paga);delete c.fd;anota(S,by,'da vuelta '+c.n);dispara(S,dat(c).n,'voltea',q.id,by,{});return}
  if(q.ciclo){pagar(S,by,h.c,0,a.paga);CT.cancel=0;var hc=nid(S);descartar(S,by,q.id,'usa cycling y descarta');
    S.log[S.log.length-1].h=1;S.cards[hc]={id:hc,gr:gr,n:c.n+': cycling, roba una carta',o:by,ctl:by,habil:1,dk:[c.n,'_ciclo',0],src:q.id,d:{},tok:{n:c.n+': cycling',t:'Habilidad',m:0}};S.stack.push(hc);dispara(S,c.n,'ciclo',q.id,by,{});return 1}
  var k=new Ctx(S,{id:q.id,n:q.dk[0]===c.n||!c.n?nm:nm,yo:by});if(h.antes)h.antes(k);
  if(/\{X\}/.test(h.c||'')){var mx=maxX(S,by,h.c,h.xk,[q.id]);if(a.x!=null){k.x=num(a.x,0,99);if(k.x>mx)no('Con tu maná, X puede ser '+mx+' como máximo')}else k.x=k.numero(by,nm+': ¿cuánto vale X?',0,mx)}
  if(h.tg)k.tg=objetivos(S,k,h.tg,a.objetivos)||no(nm+' no tiene objetivo posible');
  if(h.una){c.una=c.una||{};c.una[q.dk.join()]=S.tn}
  if(h.c)pagar(S,by,costeX(h.c,k.x,h.xk),k.x,a.paga,h.gira||h.sac?[q.id]:[]);
  k.li=info(S,q.id);if(h.gira)pon(S,q.id,true);if(h.quita)contador(S,q.id,h.quita,-1);if(h.pago)h.pago(k);if(h.sac)sacrifica(S,q.id);
  if(h.mana){h.f(k);return}
  var i=nid(S);S.cards[i]={id:i,gr:gr,n:nm+': '+h.x+(k.x?' (X='+k.x+')':''),o:by,ctl:by,habil:1,dk:q.dk,src:q.id,tg:k.tg.length?k.tg:undefined,x:k.x||undefined,d:k.d,li:k.li,tok:{n:nm,t:'Habilidad',m:0}};S.stack.push(i);
  anota(S,by,'activa '+nm+': '+h.x+(k.x?' (X='+k.x+')':'')+(k.tg.length?', objetivo: '+nomTg(S,k.tg):''),null,{h:1,sh:'usa '+nm+(k.x?' (X='+k.x+')':'')+(k.tg.length?', objetivo: '+nomTg(S,k.tg):'')});return 1}

/* ---------- resolver ---------- */
function resolver(S,id){return grupo(S,S.cards[id].gr,function(){return resolver1(S,id)})}
function resolver1(S,id){
  var c=S.cards[id];
  if(c.habil){S.stack.pop();delete S.cards[id];if(!c.dk){anota(S,null,'Se resuelve: '+c.n,null,{r:1});(c.ef||[]).forEach(function(e){if(!e.id||S.cards[e.id])act0(S,c.ctl,e)});return}
    if(c.dk[1][0]==='_'){anota(S,null,'Se resuelve '+c.n,null,{r:1});especial(S,c);return}
    var q=[].concat(ESTAT[c.dk[0]][c.dk[1]])[c.dk[2]],k=new Ctx(S,{id:c.src,n:c.li&&c.li.n||c.dk[0],yo:c.ctl,tg:c.tg,x:c.x,d:c.d,li:c.li});
    if(q.tg&&c.tg&&c.tg.length){k.tg=c.tg.filter(function(t){return sirve(S,k,q.tg,t)});if(!k.tg.length){anota(S,null,c.n+': ya no tiene objetivo válido y no hace nada');return}}
    if(c.disp&&q.aun&&!q.si(k)){anota(S,null,c.n+': ya no se cumple la condición y no hace nada');return}
    anota(S,null,'Se resuelve '+c.n,null,{r:1});q.f(k);return}
  var d=dat(c),perm=c.fd||permanente(d),g=c.fd?{}:guion(c),op=c.op||{},tg=c.tg||[],aura=!c.fd&&/Aura/.test(d.t);k=new Ctx(S,{id:id,n:c.n,yo:c.ctl,tg:tg,x:c.x,op:op,n0:tg.length,pilaId:id,aura:aura,d:{rep:op.rep}});
  if(op.mit!=null)k.mitK=(simbolos(String(d.c).split(' // ')[op.mit]).filter(function(q){return 'WUBRG'.indexOf(q)>=0})[0])||'';
  if(g.tg&&(tg.length||aura)){k.tg=tg.filter(function(t){return sirve(S,k,g.tg,t)});if(!k.tg.length){anota(S,null,c.n+' ya no tiene objetivo válido y no hace nada');mover(S,id,op.fb?'exile':'grave',{ex:op.fb?{n:'flashback'}:null});return}k.n0=k.tg.length}
  anota(S,null,'Se resuelve '+(c.fd?'la criatura boca abajo':c.n),null,{r:1});
  if(perm){mover(S,id,'field',{s:c.ctl,fd:c.fd,op:op,host:aura?k.tg[0]:null});return}
  if(g.r)g.r(k);
  if(S.cards[id]&&S.stack.indexOf(id)>=0)mover(S,id,op.fb?'exile':op.bb?'hand':'grave',{ex:op.fb?{n:'flashback'}:null})}

/* ---------- combate ---------- */
function pacifica(S,id){return auras(S,id).some(function(a){return (S.cards[a].n==='Pacifism'||S.cards[a].n==='Arrest')&&!S.cards[a].fd})}
function puedeAtacar(S,id){var c=S.cards[id];if(!c||!enMesa(S,id)||!criatura(c))return 'No es una criatura';if(c.tap)return nom(c)+' está girada';if(c.sick&&!tiene(S,id,'haste'))return nom(c)+' acaba de entrar';
  if(tiene(S,id,'defender'))return nom(c)+' es defender y no ataca';if(pacifica(S,id))return nom(c)+' no puede atacar ('+auras(S,id).map(function(a){return S.cards[a].n}).join(', ')+')';return ''}
function puedeBloquear(S,b,a){var c=S.cards[b],k=S.cards[a],n=dat(c).n,w=donde(S,b);if(!c||!k||!w||w.z!=='field'||w.s===S.turn||!criatura(c))return 'Bloqueo inválido';if(!k.atk)return nom(k)+' no está atacando';
  if(c.tap)return nom(c)+' está girada';if(pacifica(S,b))return nom(c)+' no puede bloquear';if(n==='Carrion Feeder'&&!c.fd)return nom(c)+' no puede bloquear';
  if(n==='Ironclaw Orcs'&&!c.fd&&fr(S,a)[0]>=2)return nom(c)+' no bloquea criaturas de fuerza 2 o más';
  if(tiene(S,a,'imbloqueable'))return nom(k)+' no puede ser bloqueada este turno';
  if(tiene(S,a,'flying')&&!tiene(S,b,'flying')&&!tiene(S,b,'reach'))return nom(k)+' vuela y '+nom(c)+' no la alcanza';
  if(tiene(S,a,'shadow')!==tiene(S,b,'shadow'))return 'Shadow: solo se bloquean entre criaturas con shadow';
  if(tiene(S,a,'fear')&&!es(c,'Artifact')&&colores(c).indexOf('B')<0)return nom(k)+' tiene fear: solo la bloquean criaturas negras o artefactos';
  if(tiene(S,a,'forestwalk')&&controla1(S,w.s,'Forest')||tiene(S,a,'islandwalk')&&controla1(S,w.s,'Island'))return nom(k)+' tiene landwalk y no puede ser bloqueada';
  if(protegida(S,a,fuente(S,b)))return nom(k)+' tiene protección contra '+nom(c);
  if(dat(k).n==='Juggernaut'&&!k.fd&&es(c,'Wall'))return 'Los Walls no bloquean a Juggernaut';return ''}
function atacar(S,by,ids){
  if(S.turn!==by)no('No es tu turno');if(S.decl!=='atq'||S.stack.length)no(S.atq?'Ya hay un ataque en curso':'No es el momento de declarar atacantes');
  var P=S.seats[by];ids=ids.slice();P.field.forEach(function(x){var c=S.cards[x];if(!c.fd&&dat(c).n==='Juggernaut'&&!puedeAtacar(S,x)&&ids.indexOf(x)<0){ids.push(x);anota(S,null,'Juggernaut ataca siempre que puede')}});
  ids.forEach(function(x){var e=puedeAtacar(S,x);if(!e&&donde(S,x).s!==by)e='No controlas esa criatura';if(e)no(e)});
  if(ids.length===1&&dat(S.cards[ids[0]]).n==='Mogg Flunkies'&&!S.cards[ids[0]].fd)no('Mogg Flunkies no puede atacar sola');
  S.ataco=S.tn;S.decl=null;if(!ids.length){finCombate(S);entra(S,'finc');return}
  S.prio=S.turn;S.pas=0;
  S.atq=true;S.blqOk=false;ids.forEach(function(x){S.cards[x].atk=true;if(!tiene(S,x,'vigilance'))pon(S,x,true)});anota(S,by,'ataca con '+ids.map(function(x){return nom(S.cards[x])}).join(', '));
  ids.forEach(function(x){if(!S.cards[x].fd)dispara(S,dat(S.cards[x]).n,'ataca',x,by,{})})}
function bloqueosListos(S,by){
  if(S.decl!=='blq'||S.stack.length)no('No es el momento de declarar bloqueos');var bl=campo(S).filter(function(x){return S.cards[x].blk});
  if(bl.length===1&&dat(S.cards[bl[0]]).n==='Mogg Flunkies')no('Mogg Flunkies no puede bloquear sola');
  bl.forEach(function(x){var e=puedeBloquear(S,x,S.cards[x].blk);if(e)no(e)});S.blqOk=true;S.decl=null;S.prio=S.turn;S.pas=0;if(S.seats[1])anota(S,by,bl.length?'bloquea: '+bl.map(function(x){return nom(S.cards[x])+' a '+nom(S.cards[S.cards[x].blk])}).join(', '):'no bloquea');
  bl.forEach(function(x){var a=S.cards[x].blk;S.cards[a].bloqueada=true;if(tiene(S,a,'flanking')&&!tiene(S,x,'flanking'))S.disp.push({n:S.cards[a].n,e:'_flank',j:0,src:a,ctl:S.turn,d:{b:x}})});
  campo(S).forEach(function(x){var c=S.cards[x];if((c.atk||c.blk)&&!c.fd)dispara(S,dat(c).n,'bloqueos',x,donde(S,x).s,{})})}
// Reparto que más mata: el conjunto de bloqueadores más valioso que alcanza a morir; lo que sobra va al más valioso que queda (o al jugador, con trample).
function mejorReparto(S,B,p,let1,tr){
  var n=B.length,v=B.map(function(b){return valor(S.cards[b])*10+fr(S,b)[0]+(S.cards[b].tok?0:3)}),mejor=0,mv=-1,m,i;
  if(n<11)for(m=0;m<1<<n;m++){var g=0,t=0;for(i=0;i<n;i++)if(m>>i&1){g+=let1[i];t+=v[i]}if(g<=p&&t>mv){mv=t;mejor=m}}
  var o=B.map(function(_,k){return mejor>>k&1?let1[k]:0}),q=p-o.reduce(function(a,b){return a+b},0),todos=mejor===(1<<n)-1;
  if(tr&&todos)return o.concat(q);
  var a=0;for(i=1;i<n;i++)if(!todos&&(mejor>>a&1&&!(mejor>>i&1)||(mejor>>a&1)===(mejor>>i&1)&&v[i]>v[a]))a=i;o[a]+=q;return tr?o.concat(0):o}
// Quien controla a la atacante reparte su daño entre los bloqueadores como quiera. Con trample, al jugador solo le llega algo si cada bloqueador recibe daño letal.
function reparteDano(S,a,B,p,f,tr){
  var df='s'+(1-S.turn),l=B.map(function(b){return f.dt?1:Math.max(0,fr(S,b)[1]-(S.cards[b].dmg||0))}),def=mejorReparto(S,B,p,l,tr),ops=tr?B.concat(df):B;
  if(!(B.length>1||tr&&p>l[0])||S.modo==='claude'&&S.turn===1)return def;
  return pide({s:S.turn,tipo:'reparto',txt:nom(S.cards[a])+': reparte su daño ('+p+')',ops:ops,total:p,let1:l,tr:tr?1:0,def:def})}
// Daño de combate. primero: solo pega quien tiene first strike; después pega el resto. Todo se reparte antes y se aplica junto.
function pega(S,primero){
  var df=1-S.turn,fs=S.fs||[],L=[];function turno(x){return (fs.indexOf(x)>=0)===primero}
  S.seats[S.turn].field.filter(function(x){return S.cards[x].atk}).forEach(function(a){var c=S.cards[a],B=campo(S).filter(function(x){return S.cards[x].blk===a});
    if(turno(a)&&!c.nodano){var p=Math.max(0,fr(S,a)[0]),f=fuente(S,a),tr=tiene(S,a,'trample');
      if(!c.bloqueada||!B.length&&tr){if(p)L.push([f,'s'+df,p])}
      else if(B.length&&p){reparteDano(S,a,B,p,f,tr).forEach(function(n,i){if(n)L.push([f,i<B.length?B[i]:'s'+df,n])})}}
    B.forEach(function(b){if(turno(b)){var q=Math.max(0,fr(S,b)[0]);if(q)L.push([fuente(S,b),a,q])}})});
  junto(S,function(){L.forEach(function(l){golpe(S,l[0],l[1],l[2],1)})})}
function finCombate(S){campo(S).forEach(function(x){var c=S.cards[x];delete c.atk;delete c.blk;delete c.bloqueada;delete c.nodano});S.atq=false;S.blqOk=false;S.fs=[]}

/* ---------- turnos ---------- */
function finTurno(S){campo(S).concat(S.seats.reduce(function(a,P){return a.concat(P.fuera||[])},[])).forEach(function(x){var c=S.cards[x];if(!c)return;['dmg','mt','noreg','mod','regen','atk','blk','bloqueada','kw','swap','b0','b1','col','subt','arte','prev','nodano'].forEach(function(k){delete c[k]});if(c.anim||!c.fijo){delete c.anim;if(!c.fijo)delete c.pt}});
  S.atq=false;S.blqOk=false;S.seats.forEach(function(P){P.pool='';delete P.prev});S.fl=[]}
function inicioTurno(S,s){
  S.turn=s;S.tn++;S.fase='untap';S.decl=null;delete S.hasta;var P=S.seats[s];P.tierras=0;anota(S,null,'── Turno '+S.tn+': '+P.name+' ──');S.log[S.log.length-1].t=1;
  S.seats.forEach(function(Q,q){Q.fuera=(Q.fuera||[]).filter(function(x){if(S.cards[x].con!==s)return true;delete S.cards[x].con;S.seats[q].field.push(x);anota(S,null,nom(S.cards[x])+' vuelve a estar en fase');return false})});
  P.field.slice().forEach(function(x){var c=S.cards[x],d=dat(c);if(!c)return;delete c.sick;if(!c.tap||c.nunt||d.nu&&!c.fd)return;
    if(c.lig&&c.lig.some(function(z){return enMesa(S,z)})&&pide1(S,s,'¿Enderezas Coffin Queen? Si lo haces, el exilio de '+c.lig.map(function(z){return S.cards[z]?nom(S.cards[z]):''}).join(', ')+' irá a la pila y podrás responder',['Dejarla girada','Enderezarla'])===0)return;pon(S,x,false)});
  entra(S,'upkeep');
  S.seats.forEach(function(Q,q){Q.field.slice().forEach(function(x){var c=S.cards[x];if(!c||c.fd)return;var d=dat(c),g=ESTAT[d.n]||{};
    if(q===s&&d.ec&&c.eco)S.disp.push({n:d.n,e:'_echo',j:0,src:x,ctl:q,d:{}});if(q===s&&d.cn&&d.cn[0]==='fade')S.disp.push({n:d.n,e:'_fade',j:0,src:x,ctl:q,d:{}});if(q===s)delete c.eco;
    if(g.mant)dispara(S,d.n,'mant',x,q,{},null,function(z){var de=z.de||'yo';return de==='todos'||de==='yo'&&q===s||de==='el'&&q!==s})})});
  P.grave.slice().forEach(function(x){var n=S.cards[x].n;if(ESTAT[n]&&ESTAT[n].mantG)dispara(S,n,'mantG',x,s,{})})}
function robaTurno(S,s){var r=robar(S,s,1);if(r.length)anota(S,s,'roba',{s:s,x:'robas '+S.cards[r[0]].n})}
function pasoFinal(S){
  S.seats.forEach(function(Q,q){Q.field.slice().forEach(function(x){var c=S.cards[x];if(!c||c.fd)return;var n=dat(c).n,g=ESTAT[n]||{};if(g.fin&&(g.fin.de==='todos'||q===S.turn))dispara(S,n,'fin',x,q,{})})});
  var l=S.dif||[];S.dif=[];l.forEach(function(t){S.disp.push({n:t.n,e:t.e,j:0,src:t.src,ctl:t.ctl,d:t.d,li:null})})}
// Paso de limpieza: descarta hasta 7 y se van el daño y los efectos "hasta fin de turno". Nadie responde, salvo que ahí muera algo o se dispare algo;
// en ese caso hay prioridad y después otra limpieza.
function limpieza(S){var s=S.turn,P=S.seats[s],n=P.hand.length-7;S.fase='limpia';S.prio=null;S.pas=0;S.limp=1;delete S.hasta;
  if(n>0)elige(S,s,{txt:'Final del turno: descarta hasta quedar con 7 cartas',ops:P.hand.slice(),min:n,max:n}).forEach(function(i){descartar(S,s,i)});
  finTurno(S)}
function proximoTurno(S){var s=S.turn;delete S.limp;anota(S,s,'termina su turno');var x=S.extra&&S.extra.length?S.extra.pop():S.modo==='solo'?s:1-s;inicioTurno(S,S.seats[x]?x:s)}

/* ---------- acciones ---------- */
function num(v,a,b){v=Math.round(+v);if(!isFinite(v))v=0;return Math.max(a,Math.min(b,v))}
function txt(v,n){return String(v==null?'':v).replace(/\s+/g,' ').slice(0,n||200)}
function sinIa(k,v){return !this.seats?v:k==='ia'||k==='cinta'||k==='ask'?undefined:v}
var QUEDAN=['ia','pid','gua'];
function repone(S,b){var N=JSON.parse(b);Object.keys(S).forEach(function(k){if(QUEDAN.indexOf(k)<0)delete S[k]});for(var k in N)if(QUEDAN.indexOf(k)<0)S[k]=N[k]}
// by: asiento que actúa. Devuelve '' o un mensaje de error; con error, el estado queda como estaba.
function act(S,by,a){
  if(!a||typeof a!=='object'||(by!==0&&by!==1)||!S.seats[by])return 'Acción inválida';
  var q=S.ask,c=S.cinta;
  if(a.t==='decir'){var n=S.log.length;act0(S,by,a);if(c&&S.log.length){var B=JSON.parse(c.b);B.log.push(S.log[S.log.length-1]);c.b=JSON.stringify(B)}return ''}
  if(a.t==='parada'){var ep=act0(S,by,a);if(ep)return ep;if(c){B=JSON.parse(c.b);B.seats[by].par=S.seats[by].par;c.b=JSON.stringify(B)}else if(!q)return prueba(S,JSON.stringify(S,sinIa),by,{t:'nada'},[]);return ''}
  if(a.t==='elige'){if(!q||!c)return 'No hay nada que elegir';if(q.s!==by)return 'Esa elección no es tuya';var r=valida(q,a.r);if(r===null)return 'Esa elección no sirve';repone(S,c.b);return prueba(S,c.b,c.by,c.a,c.t.concat([r]))}
  if(a.t==='cancela'){if(!q||!c||!q.cancel||c.by!==by)return 'Eso ya no se puede cancelar';repone(S,c.b);return ''}
  if(q){if(a.t!=='rendirse'&&a.t!=='terminar')return q.s===by?'Primero contesta: '+q.txt:'Espera a que '+S.seats[q.s].name+' elija';repone(S,c.b)}
  return prueba(S,JSON.stringify(S,sinIa),by,a,[])}
function prueba(S,b,by,a,t){
  var ct=CT,te=TES,e='';CT={t:t,pos:0,cancel:0};TES=null;
  try{e=act0(S,by,a)||'';if(!e){CT.cancel=0;CT.pre=null;if(['siguiente','terminar','mulligan','quedarse'].indexOf(a.t)<0)asienta(S)}}
  catch(x){
    if(x instanceof Falta){S.ask=x.q;S.ask.k=S.tn+'.'+b.length+'.'+CT.t.length;S.cinta={b:b,by:by,a:a,t:CT.t};CT=ct;TES=te;return ''}
    CT=ct;TES=te;repone(S,b);if(x instanceof No)return x.m;if(root.console)console.error(x);return 'No se pudo hacer eso ('+x.message+')'}
  CT=ct;TES=te;if(e)repone(S,b);return e}
function sueltaFlechas(S){if(S.fl&&S.fl.length)S.fl=S.fl.filter(function(q){function ok(x){if(/^s[01]$/.test(x))return !!S.seats[+x[1]];var w=S.cards[x]&&donde(S,x);return w&&(w.z==='field'||w.z==='stack'||w.z==='grave')}return ok(q.de)&&ok(q.a)})}
function act0(S,by,a){var e=act1(S,by,a);sueltaFlechas(S);return e}
function act1(S,by,a){
  var P=S.seats[by],c=a.id!=null?S.cards[a.id]:null,w=c?donde(S,a.id):null,ids=Array.isArray(a.ids)?a.ids.filter(function(x,i,l){return typeof x==='string'&&S.cards[x]&&donde(S,x)&&l.indexOf(x)===i}):[];
  if(a.id!=null&&!w)return 'Esa carta ya no está';
  function oculta(q){return (q.z==='hand'||q.z==='lib')&&q.s!==by&&!(q.z==='hand'&&S.seats[q.s].rev)}
  if(w&&oculta(w))return 'Esa carta no es visible para ti';
  if(w&&w.z==='lib'&&!P.look)return 'No estás mirando la biblioteca';
  var s2=(a.s===0||a.s===1)&&S.seats[a.s]?a.s:by,n;
  switch(a.t){
  /* con reglas */
  case 'tierra':if(!tierra(c)||w.z!=='hand'||w.s!==by)return 'Esa carta no es una tierra de tu mano';if(!principal(S,by))return 'Las tierras se juegan en tu etapa principal, con la pila vacía';if(P.tierras)return 'Ya jugaste una tierra este turno';P.tierras=1;anota(S,by,'juega '+c.n);mover(S,a.id,'field',{s:by});return '';
  case 'lanzar':CT.cancel=1;CT.quien=by;CT.aMano=!!a.aMano;CT.pre=Array.isArray(a.usa)?a.usa.map(String):null;lanza(S,by,a.id,a);cede(S,by,a);return '';
  case 'activar':CT.cancel=1;CT.quien=by;CT.aMano=!!a.aMano;CT.pre=Array.isArray(a.usa)?a.usa.map(String):null;if(activa(S,by,a.id,num(a.j,0,20),a))cede(S,by,a);return '';
  case 'pasa':pasaPrio(S,by);return '';
  // Pasar hasta una etapa posterior de mi turno. Se interrumpe si el otro hace algo.
  case 'fase':case 'fin':var fe=a.t==='fin'?'end':a.f;if(S.turn!==by)return 'No es tu turno';if(orde(fe)<0)return 'Etapa inválida';if(S.stack.length)return 'Queda algo en la pila';
    if(S.decl==='atq'&&orde(fe)>orde('ataque')){S.hasta=fe;return ''}var np=nadie(S,by);if(np)return np;if(orde(fe)<=orde(S.fase))return 'No se puede volver a una etapa anterior';S.hasta=fe;pasaPrio(S,by);return '';
  case 'parada':if(!/^[mr](upkeep|draw|main1|combat|ataque|dano|finc|main2|end)$/.test(a.k))return 'Etapa inválida';P.par=P.par||Object.assign({},PARADAS);if(a.v)P.par[a.k]=1;else delete P.par[a.k];return '';
  case 'nada':return '';
  case 'seguir':S.sigo=true;return '';
  case 'atacar':atacar(S,by,ids);return '';
  case 'bloquear':if(S.decl!=='blq')return 'No es momento de bloquear';if(a.a==null){delete c.blk;return ''}if(w.s!==by||!S.cards[a.a])return 'Bloqueo inválido';var eb=puedeBloquear(S,a.id,a.a);if(eb)return eb;c.blk=a.a;return '';
  case 'desbloquear':if(w.s!==by)return 'No es tuya';delete c.blk;return '';
  case 'bloqueos_listos':if(by===S.turn)return 'Eso lo decide quien defiende';bloqueosListos(S,by);return '';
  case 'girar_mana':if(w.z!=='field'||w.s!==by||c.tap||c.fd||!mn(S,a.id))return 'Esa carta no puede dar maná ahora';if(criatura(c)&&c.sick&&!tiene(S,a.id,'haste'))return nom(c)+' acaba de entrar';
    if(dat(c).mc){if(!P.pool)return nom(c)+' cuesta {1}: gira antes otra tierra';P.pool=P.pool.indexOf('C')>=0?P.pool.replace('C',''):P.pool.slice(0,-1)}
    var dm=mn(S,a.id),colr=dm.map(function(q){return q.indexOf(a.k)>=0?a.k:q[0]}).join('');auras(S,a.id).forEach(function(q){if(S.cards[q].n==='Wild Growth')colr+='G';if(S.cards[q].n==='Fertile Ground')colr+=a.k||'G'});
    P.pool=(P.pool||'')+colr;anota(S,by,'gira '+c.n+' por '+colr,null,{m:1});if(dolor(dat(c),colr[0]))golpe(S,info(S,a.id),'s'+by,1);pon(S,a.id,true);gema(S,by,a.id);return '';
  /* a mano: para corregir o para lo que la mesa no cubra */
  case 'mover':
    var z=a.a;if(ZONAS.concat('stack').indexOf(z)<0||z==='fuera')return 'Zona inválida';
    if(z==='stack'){anota(S,by,'pone '+(a.fd?'una carta boca abajo':c.n)+' en la pila')}
    else if(w.z==='field'&&z==='field'){if(a.s!=null&&a.s!==w.s&&S.seats[a.s]){anota(S,null,S.seats[a.s].name+' toma el control de '+nom(c));c.base=a.s}}
    else if(w.z==='hand'&&z==='grave'){descartar(S,w.s,a.id);return ''}
    else{var priv=(w.z==='hand'||w.z==='lib')&&(z==='hand'||z==='lib')||a.fd;
      anota(S,by,'mueve a mano '+(priv?'una carta':nom(c))+' de '+NZ[w.z]+' a '+NZ[z]+(z==='lib'?(a.pos==='bottom'?' (al fondo)':' (arriba)'):''),priv?{s:w.s,x:'mueves '+c.n+' de '+NZ[w.z]+' a '+NZ[z]}:null)}
    if(w.z==='lib'&&typeof P.look==='number'&&(z!=='lib'||a.pos==='bottom'))P.look=Math.max(0,P.look-1)||null;
    var sz=z==='field'?(a.s!=null&&S.seats[a.s]?a.s:w.z==='field'||w.z==='stack'?w.s:by):by;
    if(z==='field'&&w.z!=='field'&&/Aura/.test(dat(c).t)&&!a.fd&&(ESTAT[c.n]||{}).tg){new Ctx(S,{id:a.id,n:c.n,yo:sz}).pon(a.id,sz);return ''}
    mover(S,a.id,z,{pos:a.pos,s:sz,fd:!!a.fd,tap:!!a.tap});return '';
  case 'sacrificar':if(w.z!=='field')return 'No está en la mesa';sacrifica(S,a.id);return '';
  case 'girar':ids.forEach(function(x){var q=donde(S,x);if(q.z!=='field')return;pon(S,x,a.v==null?!S.cards[x].tap:!!a.v)});
    var g=ids.filter(function(x){return S.cards[x]&&S.cards[x].tap}),e=ids.filter(function(x){return S.cards[x]&&!S.cards[x].tap});
    if(g.length)anota(S,by,'gira '+g.map(function(x){return nom(S.cards[x])}).join(', '));if(e.length)anota(S,by,'endereza '+e.map(function(x){return nom(S.cards[x])}).join(', '));return '';
  case 'enderezar_todo':P.field.forEach(function(x){pon(S,x,false)});anota(S,by,'endereza todo');return '';
  case 'nunt':c.nunt=!c.nunt;anota(S,by,nom(c)+(c.nunt?' no se endereza en su paso de enderezar':' se endereza normalmente'));return '';
  case 'contador':n=num(a.d,-99,99);if(!n||w.z!=='field')return 'Nada que cambiar';contador(S,a.id,txt(a.k,20)||'+1/+1',n);return '';
  case 'dano':n=num(a.d,-99,99);c.dmg=Math.max(0,(c.dmg||0)+n);anota(S,by,'marca '+n+' de daño en '+nom(c));return '';
  case 'mod':c.mod=c.mod||[0,0];c.mod[0]+=num(a.p,-99,99);c.mod[1]+=num(a.r,-99,99);anota(S,by,'da '+sg(num(a.p,-99,99))+'/'+sg(num(a.r,-99,99))+' a '+nom(c)+' hasta fin de turno');return '';
  case 'fr':c.pt=[num(a.p,-99,99),num(a.r,-99,99)];c.fijo=!a.turno;if(!criatura(c))c.anim=true;anota(S,by,nom(c)+' queda '+c.pt.join('/'));return '';
  case 'gana_kw':if(w.z!=='field')return '';c.kw=(c.kw||[]).concat(txt(a.k,16));anota(S,by,nom(c)+' gana '+nkw(txt(a.k,16))+' este turno');return '';
  case 'regenerar':c.regen=(c.regen||0)+1;anota(S,by,'prepara la regeneración de '+nom(c));return '';
  case 'destruir':destruye(S,a.id,'');return '';
  case 'adjuntar':if(a.a&&(!S.cards[a.a]||a.a===a.id||w.z!=='field'||!enMesa(S,a.a)))return 'Elige una carta de la mesa';var ho=c.att;if(a.a)c.att=a.a;else delete c.att;anota(S,by,a.a?'pone '+nom(c)+' en '+nom(S.cards[a.a]):'suelta '+nom(c));if(regla(c).control){if(ho&&enMesa(S,ho))aControlar(S,ho);if(a.a)aControlar(S,a.a)}return '';
  case 'voltear':if(w.z!=='field')return 'No está en la mesa';if(c.fd){delete c.fd;anota(S,by,'da vuelta '+c.n)}else{c.fd=true;anota(S,by,'pone boca abajo '+c.n)}return '';
  case 'copiar':if(!S.cards[a.de]||!enMesa(S,a.de)||w.z!=='field')return 'Elige qué copiar';new Ctx(S,{id:a.id,n:c.n,yo:by}).copia(a.id,a.de);return '';
  case 'nota':c.nota=txt(a.x,60);anota(S,by,'anota en '+nom(c)+': '+(c.nota||'(borra)'));return '';
  case 'vida':n=num(a.d,-999,999);if(n){S.seats[s2].life+=n;anota(S,by,'cambia a mano la vida de '+S.seats[s2].name+' en '+sg(n)+': '+S.seats[s2].life)}return '';
  case 'robar':n=num(a.n==null?1:a.n,0,40);var r=robar(S,by,n);if(r.length)anota(S,by,'roba a mano '+r.length,{s:by,x:'robas '+r.map(function(x){return S.cards[x].n}).join(', ')});return '';
  case 'mill':n=num(a.n,0,60);var Q=S.seats[s2],mm=Q.lib.slice(0,n);mm.forEach(function(x){mover(S,x,'grave')});anota(S,null,Q.name+' hace mill de '+mm.length+': '+mm.map(function(x){return S.cards[x].n}).join(', '));return '';
  case 'barajar':rebaraja(S,by);anota(S,by,'baraja su biblioteca');return '';
  case 'mirar':P.look=a.n==='todo'?'todo':num(a.n,1,60);anota(S,by,P.look==='todo'?'busca en su biblioteca':'mira '+P.look+' de arriba de su biblioteca');return '';
  case 'fin_mirar':var tod=P.look==='todo';P.look=null;if(a.barajar||tod){rebaraja(S,by);anota(S,by,'baraja su biblioteca')}return '';
  case 'mostrar':P.rev=a.v==null?!P.rev:!!a.v;anota(S,by,P.rev?'muestra su mano: '+P.hand.map(function(x){return S.cards[x].n}).join(', '):'deja de mostrar su mano');return '';
  case 'azar':new Ctx(S,{n:'a mano',yo:s2}).alAzar(s2,num(a.n||1,1,20));return '';
  case 'ficha':creaFicha(S,s2,num(a.n||1,1,20),txt(a.nombre,30)||'Ficha',/^\d+\/\d+$/.test(a.pt||'')?a.pt:'1/1',txt(a.color,5).toUpperCase().replace(/[^WUBRG]/g,''),(Array.isArray(a.kw)?a.kw:[]).slice(0,4).map(function(q){return txt(q,16)}));return '';
  case 'mana':P.pool=((P.pool||'')+txt(a.x,20).toUpperCase().replace(/[^WUBRGC]/g,'')).slice(0,40);anota(S,by,'agrega maná a mano: '+txt(a.x,20));return '';
  case 'pool':var k0=txt(a.k,1);if('WUBRGC'.indexOf(k0)<0||!k0)return 'Color inválido';if(num(a.d,-1,1)>0)P.pool=((P.pool||'')+k0).slice(0,40);else P.pool=(P.pool||'').replace(k0,'');return '';
  case 'de_arriba':n=Math.min(num(a.n||1,1,40),P.lib.length);if(!n)return 'No quedan cartas en el mazo';if(['hand','grave','exile','field','lib'].indexOf(a.a)<0)return 'Zona inválida';
    var tp=P.lib.slice(0,n),nt=tp.map(function(x){return S.cards[x].n}).join(', '),pv=a.fd||a.a==='lib'||a.a==='hand';tp.forEach(function(x){mover(S,x,a.a,{s:by,pos:'bottom',fd:!!a.fd})});
    anota(S,by,'mueve '+(pv?n+' carta(s)':nt)+' de arriba del mazo a '+(a.a==='lib'?'el fondo':NZ[a.a])+(a.fd?', boca abajo':''));return '';
  case 'revelar':n=Math.min(num(a.n||1,1,60),P.lib.length);var rv=P.lib.slice(0,n).map(function(x){return S.cards[x].n});anota(S,by,'muestra de arriba de su mazo: '+rv.join(', '),null,{c:rv,v:'muestra'});return '';
  case 'ordenar':P.hand.sort(function(p,q){var A=S.cards[p],B=S.cards[q],f=function(z){return (tierra(z)?-1:0)*100+dat(z).m};return f(A)-f(B)||(A.n<B.n?-1:1)});return '';
  case 'flecha':if(a.a==null)return 'Flecha inválida';var des=txt(a.a,40);if(des!=='s0'&&des!=='s1'&&!(S.cards[des]&&donde(S,des)&&!oculta(donde(S,des))))return 'Flecha inválida';if(des===a.id)return '';if(w.z==='hand'||w.z==='lib')return 'Apunta desde una carta en la mesa o en la pila';
    S.fl=(S.fl||[]).filter(function(q){return !(q.de===a.id&&q.a===des)}).slice(-20);S.fl.push({de:a.id,a:des,s:by});
    anota(S,by,'apunta con '+nom(c)+' a '+(/^s[01]$/.test(des)?S.seats[+des[1]].name:nom(S.cards[des])));return '';
  case 'sin_flecha':S.fl=(S.fl||[]).filter(function(q){return a.id!=null&&!(q.de===a.id&&(a.a==null||q.a===a.a))});return '';
  case 'turno_extra':(S.extra=S.extra||[]).push(s2);anota(S,null,'Habrá un turno extra para '+S.seats[s2].name);return '';
  case 'mulligan':if(P.listo)return 'Ya te quedaste con la mano';P.lib=P.lib.concat(P.hand);P.hand=[];rebaraja(S,by);P.mull++;robar(S,by,7);anota(S,by,'hace mulligan ('+P.mull+')');return '';
  case 'quedarse':if(P.mull&&P.hand.length>7-P.mull&&ids.length!==P.mull)return 'Elige '+P.mull+' carta(s) para el fondo';
    ids.forEach(function(x){if(P.hand.indexOf(x)>=0)mover(S,x,'lib',{pos:'bottom'})});P.listo=true;anota(S,by,'se queda con '+P.hand.length+' cartas');return '';
  case 'decir':if(txt(a.x,600)){anota(S,by,txt(a.x,600));S.log[S.log.length-1].d=1}return '';
  case 'moneda':anota(S,by,'lanza una moneda: '+(azar(2)?'cara':'sello'));return '';
  case 'dado':var ca=num(a.n||6,2,100);anota(S,by,'tira un dado de '+ca+': '+(azar(ca)+1));return '';
  // Entre partidas: cambiar cartas del mazo por las del banquillo. Las tierras básicas son libres.
  case 'armar':if(!S.fin)return 'El mazo se cambia entre partidas';if(!Array.isArray(a.c))return 'Lista inválida';
    var BA=['Plains','Island','Swamp','Mountain','Forest'],mio=listaDe(S,by),todo=mio.concat(P.side||[]).filter(function(q){return BA.indexOf(q)<0}),nc=a.c.slice(0,250).map(function(q){return txt(q,60)}),quedan=todo.slice();
    if(nc.length<40&&nc.length<mio.length)return 'El mazo necesita al menos 40 cartas y ese tiene '+nc.length;
    for(var qi=0;qi<nc.length;qi++){if(BA.indexOf(nc[qi])>=0)continue;var qj=quedan.indexOf(nc[qi]);if(qj<0)return nc[qi]+' no está en tu mazo ni en tu banquillo';quedan.splice(qj,1)}
    P.viejo=P.viejo||{c:mio,side:P.side||[]};P.prox={c:nc,side:quedan};return '';
  case 'rendirse':if(S.fin)return 'La partida ya terminó';anota(S,by,'se rinde');return act0(S,by,{t:'terminar',g:S.seats[1]?1-by:null});
  case 'siguiente':if(!S.fin)return 'La partida todavía no termina';siguiente(S);return '';
  case 'terminar':if(S.fin)return 'La partida ya terminó';S.fin={g:a.g===0||a.g===1?a.g:null,t:Date.now()};if(S.seats[1]){S.serie=S.serie||{n:1,g:[0,0],vio:[[],[]]};if(S.fin.g!=null)S.serie.g[S.fin.g]++}anota(S,null,S.fin.g==null?'Partida terminada':'Gana '+S.seats[S.fin.g].name);return '';
  }
  return 'Acción desconocida: '+txt(a.t,30)}
function sg(n){return n<0?''+n:'+'+n}
// Todo lo que un asiento puede hacer ahora: tierras, hechizos y habilidades. Con rapido, solo lo que es a velocidad de instantáneo.
function jugadas(S,s,rapido){
  var r=[],P=S.seats[s];if(S.ask||S.fin)return r;
  P.hand.forEach(function(x){var c=S.cards[x],d=dat(c);if(tierra(c)){if(!rapido&&principal(S,s)&&!P.tierras)r.push({t:'tierra',id:x})}else{if(rapido&&!instante(d)){}else if(!puedeLanzar(S,s,x))r.push({t:'lanzar',id:x});if(d.mo&&!rapido&&!puedeLanzar(S,s,x,'fd'))r.push({t:'lanzar',id:x,via:'fd'})}
    if(d.cy&&!puedeActivar(S,s,habs(S,x)[0]))r.push({t:'activar',id:x,j:0,q:habs(S,x)[0]})});
  P.grave.forEach(function(x){var c=S.cards[x];if(dat(c).fb&&!puedeLanzar(S,s,x,'fb')&&(!rapido||instante(dat(c))))r.push({t:'lanzar',id:x,via:'fb'});habs(S,x).forEach(function(q,j){if(!puedeActivar(S,s,q))r.push({t:'activar',id:x,j:j,q:q})})});
  P.field.forEach(function(x){habs(S,x).forEach(function(q,j){if(!puedeActivar(S,s,q))r.push({t:'activar',id:x,j:j,q:q})})});
  return r}

/* ---------- vista de un asiento ---------- */
function vista(S,yo){
  var V=JSON.parse(JSON.stringify(S,function(k,v){return !this.seats?v:k==='ia'||k==='cinta'||k==='disp'||k==='dif'?undefined:v})),ver={};V.yo=yo;if(V.turn!==yo)delete V.hasta;V.seats.forEach(function(P,s){if(s!==yo){['par','side','orig','prox','viejo'].forEach(function(k){delete P[k]})}else if(S.fin&&S.seats[1])P.mia=listaDe(S,s)});
  if(V.ask&&V.ask.s!==yo)V.ask={s:V.ask.s,ajena:1};
  V.seats.forEach(function(P,s){
    P.handN=P.hand.length;P.libN=P.lib.length;
    if(s!==yo&&!P.rev)P.hand=[];
    P.lib=s===yo&&P.look?(P.look==='todo'?P.lib.slice().sort(function(a,b){return S.cards[a].n<S.cards[b].n?-1:1}):P.lib.slice(0,P.look)):[];
    if(s!==yo)P.look=P.look?1:null;
    ZONAS.forEach(function(z){(P[z]||[]).forEach(function(x){ver[x]=1})})});
  V.stack.forEach(function(x){ver[x]=1});if(V.ask&&V.ask.tipo==='cartas')V.ask.ops.concat(V.ask.ver||[]).forEach(function(x){ver[x]=1});
  for(var id in V.cards){var c=V.cards[id];if(!ver[id]){delete V.cards[id];continue}
    var w=donde(S,id);if(!w){delete V.cards[id];continue}delete c.li;delete c.d;if(c.fd&&(w.z==='stack'?c.ctl:w.s)!==yo){c.n='Boca abajo';delete c.copia}}
  V.log=V.log.map(function(l){var q={s:l.s,x:l.x,n:l.n};if(l.t)q.t=1;if(l.d)q.d=1;['g','h','sh','r','m','c','v','pa','i'].forEach(function(k){if(l[k])q[k]=l[k]});if(l.p&&l.p.s===yo){q.x=l.p.x;q.p=1}return q});
  return V}

// ¿Volvería esta carta exiliada si la carta que la exilió deja la mesa?
function puedeVolver(S,x){var c=S.cards[x],o=c&&c.ex&&c.ex.v&&S.cards[c.ex.id];return !!o&&enMesa(S,c.ex.id)&&(o.exs||[]).indexOf(x)>=0}
// Partidas guardadas con la versión anterior (sin prioridad): se llevan al punto equivalente.
function migra(S){
  if(S.v===3)return true;if(S.v!==2)return false;if(S.cinta&&S.ask)repone(S,S.cinta.b);delete S.ask;delete S.cinta;
  S.v=3;S.disp=[];S.pas=0;S.decl=null;S.seats.forEach(function(P){P.par=P.par||Object.assign({},PARADAS)});if(S.op&&S.op.paro)S.seats[0].par.rupkeep=1;
  if(S.porRobar)S.fase='upkeep';else if(S.pide!=null)S.fase='end';else if(S.atq)S.fase=S.blqOk?'bloqueo':'ataque';else if(S.fase==='combat')S.fase='main2';
  ['pm','pide','porRobar','finTn','lig'].forEach(function(k){delete S[k]});S.prio=S.turn;var t=S.stack[S.stack.length-1];if(t&&S.seats[1]){S.prio=1-S.cards[t].ctl;S.pas=1}
  if(S.ia){S.ia.r=null;S.ia.q=[];S.ia.wait=null}return true}

var Mesa={migra:migra,para:para,orde:orde,puedeVolver:puedeVolver,PARADAS:PARADAS,FASES:FASES,CARTAS:CARTAS,POR:POR,nueva:nueva,act:act,vista:vista,donde:donde,fr:fr,kws:kws,nkw:nkw,tiene:tiene,dat:dat,es:es,tierra:tierra,criatura:criatura,permanente:permanente,auras:auras,campo:campo,pago:pago,manaLibre:manaLibre,simbolos:simbolos,nom:nom,lista:lista,anota:anota,colores:colores,NZ:NZ,mover:mover,mn:mn,valor:valor,orden:orden,info:info,puedeEncantar:puedeEncantar,habs:habs,puedeActivar:puedeActivar,puedeLanzar:puedeLanzar,puedeAtacar:puedeAtacar,puedeBloquear:puedeBloquear,principal:principal,jugadas:jugadas,instante:instante,sugiere:sugiere,nomTg:nomTg,defecto:defecto,valida:valida};
if(REGLAS){var RR=REGLAS(Mesa);for(var kn in RR)ESTAT[kn]=RR[kn]}Mesa.REGLAS=ESTAT;
root.Mesa=Mesa;if(typeof module!=='undefined'&&module.exports)module.exports=Mesa;
})(typeof window!=='undefined'?window:globalThis);
