/* Mesa Cubonoventas: qué hace cada carta del cubo.
   Cada entrada describe con datos y funciones cortas lo que la mesa aplica sola. "k" es el contexto de lo que se resuelve
   (ver Ctx en core.js): k.yo = quien controla, k.el = el otro asiento, k.id = la carta de origen, k.tg = objetivos, k.x = X, k.d = datos del disparo.
   Claves:
     tg      objetivos al lanzar        r       efecto de un instantáneo o conjuro
     kick    kicker(s)                  bb      buyback            alt    coste alternativo     fbPago  coste especial de flashback
     como    decisión al entrar (antes de que cuente como en la mesa)
     entra, muere, cem (de la mesa al cementerio), deja, hmuere (muere la criatura encantada), voltea, ciclo
     aMuere (muere cualquier criatura), aCem (algo va de la mesa al cementerio), aCemG (lo mismo, mirando desde el cementerio), sac (alguien sacrifica)
     mant    mantención: de = 'yo' (la de quien controla), 'el' (la del rival) o 'todos';   mantG   en tu mantención, desde el cementerio
     aun     la condición si se revisa de nuevo al resolver ("…, si no controlas…, …")
     fin     paso final: de = 'yo' o 'todos'
     estado  se dispara apenas se cumple su condición ("cuando no controles…")
     ataca, bloqueos, danoJ (hace daño a un jugador), danoC (a una criatura), lanza (su controlador lanza un hechizo)
     act     habilidades activadas      da      habilidades que un Aura le da a la criatura */
(function(root){
'use strict';
function reglas(M){
var P='s0 s1'.split(' ');
function C(S,i){return S.cards[i]}
function cr(S,i){return M.criatura(C(S,i))}
function ti(S,i){return M.tierra(C(S,i))}
function es(t){return function(S,i){return M.es(C(S,i),t)}}
var art=es('Artifact'),enc=es('Enchantment'),art0=function(S,i){return art(S,i)||!!C(S,i).arte};
function col(k){return function(S,i){return M.colores(C(S,i)).split('').some(function(q){return k.indexOf(q)>=0})}}
function no(f){return function(S,i,k){return !f(S,i,k)}}
function y(){var l=arguments;return function(S,i,k){for(var j=0;j<l.length;j++)if(!l[j](S,i,k))return false;return true}}
function o(a,b){return function(S,i,k){return a(S,i,k)||b(S,i,k)}}
function mia(S,i,k){return M.donde(S,i).s===k.yo}
function suya(S,i,k){return M.donde(S,i).s!==k.yo}
function otra(S,i,k){return i!==k.id}
function kw(q){return function(S,i){return M.tiene(S,i,q)}}
var vuela=kw('flying'),bas=function(S,i){return !!M.dat(C(S,i)).bas};
function fza(S,i){var f=M.fr(S,i);return f?f[0]:0}
function perm(S,i){return true}
function crea(S,i){return /Creature/.test(M.dat(C(S,i)).t)} // carta de criatura en mano, cementerio o biblioteca

// objetivos
function T(txt,f,x){return Object.assign({txt:txt,f:f},x||{})}
var ANY=T('una criatura o un jugador',cr,{jug:1}),CR=T('una criatura',cr),PE=T('un permanente',perm),TI=T('una tierra',ti),AR=T('un artefacto',art0),AE=T('un artefacto o encantamiento',o(art0,enc)),JU=T('un jugador',null,{jug:1}),
 MIA=T('una criatura tuya',y(cr,mia)),HE=T('un hechizo de la pila',function(S,i){return !C(S,i).habil},{z:'stack'}),HC=T('un hechizo de criatura de la pila',function(S,i){return !C(S,i).habil&&(C(S,i).fd||/Creature/.test(M.dat(C(S,i)).t))},{z:'stack'}),
 NB=T('una criatura no negra',y(cr,no(col('B')))),NAB=T('una criatura que no sea artefacto ni negra',y(cr,no(col('B')),no(art0)));
function G(txt,f,x){return T(txt,f,Object.assign({z:'grave',mio:1},x||{}))}
function varios(t,a,b,txt){return Object.assign({},t,{min:a,max:b,txt:txt||t.txt})}

// piezas frecuentes
function dano(n){return function(k){k.dano(k.tg[0],n)}}
function mata(nr){return function(k){k.destruye(k.tg[0],nr)}}
function rebota(k){k.mano(k.tg[0])}
function contra(k){k.contra(k.tg[0])}
function salvo(n){return function(k){var q=k.S.cards[k.tg[0]];if(!q)return;var c=typeof n==='function'?n(k):n;if(k.paga(q.ctl,'{'+c+'}','para que '+q.n+' no sea contrarrestado'))return;k.contra(k.tg[0])}}
function regen(c,x){return Object.assign({x:'Regenerar',c:c,f:function(k){k.regen(k.id)}},x||{})}
function sube(c,p,r,x){return Object.assign({x:(p<0?'':'+')+p+'/'+(r<0?'':'+')+r+' este turno',c:c,f:function(k){k.mod(k.id,p,r)}},x||{})}
function gana(c,q,x){return {x:x,c:c,f:function(k){k.kw(k.id,q)}}}
function ping(n,x){return Object.assign({x:'Gira: '+n+' de daño',gira:1,tg:ANY,f:dano(n)},x||{})}
function anima(c,p,r,color,q,tipo){return {x:'Se vuelve criatura '+p+'/'+r+' este turno',c:c,f:function(k){k.anima(k.id,p,r,color,q,tipo)}}}
function busca2(a,b){return {act:[{x:'Buscar '+a+' o '+b,gira:1,sac:1,f:function(k){k.busca(k.yo,function(S,i){return M.es(C(S,i),a)||M.es(C(S,i),b)},a+' o '+b,'field')}}]}}
function pro(k,ids){var c=k.color(k.yo);ids.forEach(function(i){k.kw(i,'pro'+c)})}
function ficha(n,nom,pt,c,q){return function(k){k.ficha(n,nom,pt,c,q)}}
function sacCr(f,txt){return function(k){k.sacrifica(k.uno(k.yo,'Coste: sacrifica '+(txt||'una criatura'),k.campo(y(f||cr,mia))))}}
function descarta1(f,txt){return function(k){var i=k.uno(k.yo,'Coste: descarta '+(txt||'una carta'),k.mano0(k.yo).filter(function(i){return !f||f(k.S,i,k)}));k.d.m=M.dat(k.S.cards[i]).m||0;k.tira(k.yo,i)}}
function paga0(c,txt,si,nop){return function(k){if(k.paga(k.yo,c,txt))si&&si(k);else nop&&nop(k)}}
function sacrificate(k){k.sacrifica(k.id)}
function reparte(n){return function(k){var t=k.tg.filter(function(q){return k.d.rep[q]});t.forEach(function(q){k.dano(q,k.d.rep[q])})}}
function vuelve(k){if(k.enGrave(k.id))k.aMano(k.id)}
function reembolsa(c,txt){return {si:function(k){return k.puede(k.yo,c)},f:function(k){if(k.enGrave(k.id)&&k.paga(k.yo,c,'para devolver '+k.n+' a tu mano'))k.aMano(k.id)}}}
function devuelve(cs,txt){return {f:function(k){var i=k.uno(k.yo,'Devuelve a la mano una criatura '+txt+' que controles',k.campo(y(cr,mia,col(cs))));if(i)k.mano(i)}}}
function mirarMano(k,s,f,txt){return k.uno(k.yo,txt,k.S.seats[s].hand.filter(function(i){return !f||f(k.S,i)}),{ver:k.S.seats[s].hand})}
function basica(z,op){return function(k){k.busca(k.yo,bas,'una tierra básica',z,op)}}
var X1={mod:1};

var R={
/* ---------- blanco ---------- */
'Benevolent Bodyguard':{act:[{x:'Sacrificar: una criatura tuya gana protección de un color',sac:1,tg:MIA,f:function(k){pro(k,k.tg)}}]},
'Mother of Runes':{act:[{x:'Gira: una criatura tuya gana protección de un color',gira:1,tg:MIA,f:function(k){pro(k,k.tg)}}]},
'Savannah Lions':{},'Serra Zealot':{},'Soltari Priest':{},'White Knight':{},'Paladin en-Vec':{},'Serra Angel':{},'Diving Griffin':{},'Youthful Knight':{},'Pegasus Charger':{},'Mtenda Herder':{},
'Radiant, Archangel':{},'Exalted Angel':{},'Commander Eesha':{},'Cho-Manno, Revolutionary':{},
'Whipcorder':{act:[{x:'Girar una criatura',c:'{W}',gira:1,tg:CR,f:function(k){k.gira(k.tg[0])}}]},
'Master Decoy':{act:[{x:'Girar una criatura',c:'{W}',gira:1,tg:CR,f:function(k){k.gira(k.tg[0])}}]},
'Glory':{act:[{x:'Tus criaturas ganan protección de un color',c:'{2}{W}',zona:'grave',f:function(k){pro(k,k.campo(y(cr,mia)))}}]},
'Lieutenant Kirtar':{act:[{x:'Sacrificar: exilia una criatura atacante',c:'{1}{W}',sac:1,tg:T('una criatura atacante',y(cr,function(S,i){return C(S,i).atk})),f:function(k){k.exilia(k.tg[0])}}]},
'Pianna, Nomad Captain':{ataca:{f:function(k){k.campo(y(cr,function(S,i){return C(S,i).atk})).forEach(function(i){k.mod(i,1,1)})}}},
'Soltari Champion':{ataca:{f:function(k){k.campo(y(cr,mia,otra)).forEach(function(i){k.mod(i,1,1)})}}},
'Soltari Trooper':{ataca:{f:function(k){k.mod(k.id,1,1)}}},
'Icatian Javelineers':{act:[{x:'Gira y quita la jabalina: 1 de daño',gira:1,quita:'javelin',tg:ANY,f:dano(1)}]},
'Orim, Samite Healer':{act:[{x:'Gira: previene 3 de daño',gira:1,tg:ANY,f:function(k){k.previene(k.tg[0],3)}}]},
'Miss Demeanor':{mant:{de:'el',f:function(k){if(k.sino(k.yo,'¿Felicitas a '+k.S.seats[k.el].name+' por su juego? Si no, sacrificas Miss Demeanor','Sí, buen juego','No'))k.di(k.yo,'Estás jugando muy bien.');else sacrificate(k)}}},
'Monk Idealist':{entra:{tg:G('una carta de encantamiento de tu cementerio',enc),f:function(k){k.aMano(k.tg[0])}}},
'Nomad Mythmaker':{act:[{x:'Pone un Aura de un cementerio en una criatura tuya',c:'{W}',gira:1,tg:G('un Aura de un cementerio',es('Aura'),{mio:0}),f:function(k){var a=k.tg[0],h=k.uno(k.yo,'¿En qué criatura tuya va '+C(k.S,a).n+'?',k.campo(y(cr,mia)).filter(function(i){return M.puedeEncantar(k.S,a,i)}));if(h)k.ponAura(a,h)}}]},
'Swords to Plowshares':{tg:CR,r:function(k){var i=k.tg[0],p=Math.max(0,fza(k.S,i)),s=M.donde(k.S,i).s;k.exilia(i);k.vida(s,p)}},
'Disenchant':{tg:AE,r:mata()},
'Armageddon':{r:function(k){k.arrasa(ti)}},
'Wrath of God':{r:function(k){k.arrasa(cr,1)}},
'Winds of Rath':{r:function(k){k.arrasa(y(cr,function(S,i){return !M.auras(S,i).some(function(a){return M.es(C(S,a),'Aura')})}),1)}},
'Raise the Alarm':{r:ficha(2,'Soldier','1/1','W')},
'Battle Screech':{r:ficha(2,'Bird','1/1','W',['flying']),fbPago:{x:'gira tres criaturas blancas',si:function(k){return k.campo(y(cr,mia,col('W'),function(S,i){return !C(S,i).tap})).length>=3},f:function(k){k.elige(k.yo,'Flashback: gira tres criaturas blancas',k.campo(y(cr,mia,col('W'),function(S,i){return !C(S,i).tap})),3,3).forEach(function(i){k.gira(i)})}}},
'Decree of Justice':{r:function(k){k.ficha(k.x,'Angel','4/4','W',['flying'])},ciclo:{f:function(k){var m=k.maxX('{X}');if(!m)return;var x=k.numero(k.yo,'Decree of Justice: ¿cuánto pagas por Soldiers 1/1?',0,m);if(x&&k.cobra(k.yo,'{'+x+'}'))k.ficha(x,'Soldier','1/1','W')}}},
'Lingering Souls':{r:ficha(2,'Spirit','1/1','W',['flying'])},
'Marble Diamond':{},'Crusade':{},'Glorious Anthem':{},'Pacifism':{tg:CR},'Arrest':{tg:CR},
'Unquestioned Authority':{tg:CR,entra:{f:function(k){k.robar(k.yo,1)}}},
'Brilliant Halo':{tg:CR,cem:{f:vuelve}},
'Spirit Link':{tg:CR},'Pariah':{tg:CR},
'Seal of Cleansing':{act:[{x:'Sacrificar: destruye un artefacto o encantamiento',sac:1,tg:AE,f:mata()}]},
"Gerrard's Battle Cry":{act:[{x:'Tus criaturas +1/+1 este turno',c:'{2}{W}',f:function(k){k.campo(y(cr,mia)).forEach(function(i){k.mod(i,1,1)})}}]},
'Mobilization':{act:[{x:'Crear un Soldier 1/1',c:'{2}{W}',f:ficha(1,'Soldier','1/1','W')}]},
'Sacred Mesa':{mant:{f:function(k){var i=k.uno(k.yo,'Sacred Mesa: sacrifica un Pegasus, o se sacrifica la Mesa',k.campo(y(mia,cr,es('Pegasus'))),{min:0,nada:'Sacrificar Sacred Mesa'});k.sacrifica(i||k.id)}},act:[{x:'Crear un Pegasus 1/1 volador',c:'{1}{W}',f:ficha(1,'Pegasus','1/1','W',['flying'])}]},
'Field of Souls':{aCem:{si:function(k){return k.d.cr&&!k.d.tok&&k.d.o===k.yo},f:ficha(1,'Spirit','1/1','W',['flying'])}},
'Parallax Wave':{act:[{x:'Quitar un contador: exilia una criatura',quita:'fade',tg:CR,f:function(k){var w=C(k.S,k.id),i=k.tg[0],t=C(k.S,i).tok;k.exilia(i,1);if(!t&&w&&k.enMesa(k.id))(w.exs=w.exs||[]).push(i)}}],
  deja:{f:function(k){(k.d.exs||[]).forEach(function(i){if(C(k.S,i)&&M.donde(k.S,i).z==='exile')k.pon(i,C(k.S,i).o)})}}},

/* ---------- azul ---------- */
'Aquamoeba':{act:[{x:'Descartar: intercambia fuerza y resistencia',pago:descarta1(),f:function(k){var c=C(k.S,k.id);if(c)c.swap=!c.swap;k.nota('intercambia fuerza y resistencia')}}]},
'Cloudskate':{},'Mahamoti Djinn':{},'Wonder':{},
'Merfolk Looter':{act:[{x:'Gira: robas 1 y descartas 1',gira:1,f:function(k){k.robar(k.yo,1);k.descarta(k.yo,1)}}]},
'Cephalid Looter':{act:[{x:'Gira: un jugador roba 1 y descarta 1',gira:1,tg:JU,f:function(k){var s=+k.tg[0][1];k.robar(s,1);k.descarta(s,1)}}]},
'Spiketail Hatchling':{act:[{x:'Sacrificar: contrarresta un hechizo salvo que paguen {1}',sac:1,tg:HE,f:salvo(1)}]},
'Waterfront Bouncer':{act:[{x:'Devuelve una criatura a la mano',c:'{U}',gira:1,tg:CR,pago:descarta1(),f:rebota}]},
'Barrin, Master Wizard':{act:[{x:'Sacrificar un permanente: devuelve una criatura a la mano',c:'{2}',tg:CR,pago:function(k){k.sacrifica(k.uno(k.yo,'Coste: sacrifica un permanente',k.campo(mia)))},f:rebota}]},
'Horseshoe Crab':{act:[{x:'Enderezar',c:'{U}',f:function(k){k.endereza(k.id)}}]},
"Man-o'-War":{entra:{tg:CR,f:rebota}},
'Ophidian':{bloqueos:{si:function(k){var c=C(k.S,k.id);return c.atk&&!c.bloqueada},f:function(k){if(k.sino(k.yo,'Ophidian no fue bloqueado: ¿robas una carta en vez de hacer daño?','Robar una carta','Hacer el daño')){k.robar(k.yo,1);if(k.enMesa(k.id))C(k.S,k.id).nodano=1}}}},
'Prodigal Sorcerer':{act:[ping(1)]},
'Serendib Efreet':{mant:{f:function(k){k.dano(P[k.yo],1)}}},
'Rootwater Thief':{act:[gana('{U}','flying','Vuela este turno')],danoJ:{si:function(k){return k.d.comb},f:function(k){if(!k.paga(k.yo,'{2}','para buscar una carta en la biblioteca de '+k.S.seats[k.d.s].name+' y exiliarla'))return;var i=k.uno(k.yo,'Elige la carta que exilias',M.orden(k.S,k.S.seats[k.d.s].lib),{min:0});if(i)k.exilia(i);k.baraja(k.d.s)}}},
'Clone':{como:function(k){var i=k.uno(k.yo,'Clone: ¿qué criatura copia?',k.campo(y(cr,otra)),{min:0,nada:'No copiar'});if(i)k.copia(k.id,i)}},
'Rainbow Efreet':{act:[{x:'Sale de fase',c:'{U}{U}',f:function(k){k.desfasa(k.id)}}]},
'Thieving Magpie':{danoJ:{si:function(k){return k.d.s!==k.yo},f:function(k){k.robar(k.yo,1)}}},
'Tradewind Rider':{act:[{x:'Girar dos criaturas más: devuelve un permanente a la mano',gira:1,tg:PE,si:function(k){return k.campo(y(cr,mia,otra,function(S,i){return !C(S,i).tap})).length>=2},pago:function(k){k.elige(k.yo,'Coste: gira dos criaturas tuyas',k.campo(y(cr,mia,otra,function(S,i){return !C(S,i).tap})),2,2).forEach(function(i){k.gira(i)})},f:rebota}]},
'Morphling':{act:[{x:'Enderezar',c:'{U}',f:function(k){k.endereza(k.id)}},gana('{U}','flying','Vuela este turno'),gana('{U}','shroud','Shroud este turno'),sube('{1}',1,-1),sube('{1}',-1,1)]},
'Ertai, Wizard Adept':{act:[{x:'Contrarrestar un hechizo',c:'{2}{U}{U}',gira:1,tg:HE,f:contra}]},
'Cheatyface':{},
'Force Spike':{tg:HE,r:salvo(1)},'Mana Leak':{tg:HE,r:salvo(3)},'Miscalculation':{tg:HE,r:salvo(2)},
'Circular Logic':{tg:HE,r:salvo(function(k){return k.S.seats[k.yo].grave.length})},
'Counterspell':{tg:HE,r:contra},'Memory Lapse':{tg:HE,r:function(k){k.contra(k.tg[0],'lib')}},
'Exclude':{tg:HC,r:function(k){k.contra(k.tg[0]);k.robar(k.yo,1)}},
'Forbid':{tg:HE,r:contra,bb:{x:'descartar dos cartas',si:function(k){return k.mano0(k.yo).filter(function(i){return i!==k.id}).length>=2},f:function(k){k.elige(k.yo,'Buyback: descarta dos cartas',k.mano0(k.yo).filter(function(i){return i!==k.id}),2,2).forEach(function(i){k.tira(k.yo,i)})}}},
'Rewind':{tg:HE,r:function(k){k.contra(k.tg[0]);k.elige(k.yo,'Rewind: endereza hasta cuatro tierras',k.campo(y(ti,mia,function(S,i){return C(S,i).tap})),0,4,{todo:1}).forEach(function(i){k.endereza(i)})}},
'Boomerang':{tg:PE,r:rebota},'Capsize':{tg:PE,r:rebota,bb:'{3}'},'Repulse':{tg:CR,r:function(k){rebota(k);k.robar(k.yo,1)}},
'Brainstorm':{r:function(k){k.robar(k.yo,3);for(var j=2;j>0;j--){var i=k.uno(k.yo,j===2?'Pon una carta sobre tu biblioteca (quedará segunda)':'Pon otra carta sobre tu biblioteca (quedará primera)',k.mano0(k.yo));if(i)k.arriba(i)}}},
'Impulse':{r:function(k){k.cava(4)}},
'Fact or Fiction':{r:function(k){var S=k.S,l=S.seats[k.yo].lib.slice(0,5),nm=function(a){return a.length?a.map(function(i){return C(S,i).n}).join(', '):'(ninguna)'};if(!l.length)return;k.nota('muestra: '+nm(l),null,l.map(function(i){return C(S,i).n}));
  var a=S.seats[1]?k.elige(k.el,'Fact or Fiction: separa las cartas en dos pilas. Elige las de la primera pila',l,0,5,{libre:1}):l,b=l.filter(function(i){return a.indexOf(i)<0});
  var q=k.opcion(k.yo,'Fact or Fiction: ¿qué pila va a tu mano?',[nm(a),nm(b)]),m=q?b:a,g=q?a:b;k.nota('se lleva: '+nm(m));m.forEach(function(i){k.aMano(i,1)});g.forEach(function(i){k.grave(i)})}},
'Opportunity':{tg:JU,r:function(k){k.robar(+k.tg[0][1],4)}},'Stroke of Genius':{tg:JU,r:function(k){k.robar(+k.tg[0][1],k.x)}},
'Whispers of the Muse':{r:function(k){k.robar(k.yo,1)},bb:'{5}'},
'Sift':{r:function(k){k.robar(k.yo,3);k.descarta(k.yo,1)}},
'Deep Analysis':{tg:JU,r:function(k){k.robar(+k.tg[0][1],2)},fbPago:{c:'{1}{U}',x:'paga 3 vidas',si:function(k){return k.S.seats[k.yo].life>=3},f:function(k){k.vida(k.yo,-3)}}},
'Probe':{kick:[{c:'{1}{B}',x:'{1}{B}'}],r:function(k){k.robar(k.yo,3);k.descarta(k.yo,2);if(k.k0&&k.S.seats[1])k.descarta(k.el,2)}},
'Time Warp':{tg:JU,r:function(k){(k.S.extra=k.S.extra||[]).push(+k.tg[0][1]);k.nota('habrá un turno extra para '+k.S.seats[+k.tg[0][1]].name)}},
'Sky Diamond':{},
'Hermetic Study':{tg:CR,da:[ping(1)]},
"Legacy's Allure":{mant:{f:function(k){if(k.sino(k.yo,"¿Pones un contador en Legacy's Allure?"))k.cont(k.id,'treasure',1)}},act:[{x:'Sacrificar: ganas el control de una criatura',sac:1,tg:T('una criatura con fuerza no mayor que sus contadores',function(S,i,k){var a=C(S,k.id);return cr(S,i)&&fza(S,i)<=(k.d.t!=null?k.d.t:a&&a.cnt&&a.cnt.treasure||0)}),antes:function(k){k.d.t=(C(k.S,k.id).cnt||{}).treasure||0},f:function(k){k.controla(k.tg[0],k.yo,1)}}]},
'Abduction':{tg:CR,control:1,entra:{f:function(k){var a=C(k.S,k.id);if(a&&a.att)k.endereza(a.att)}},hmuere:{f:function(k){if(k.enGrave(k.d.id))k.pon(k.d.id,k.d.o)}}},
'Control Magic':{tg:CR,control:1},
'Seal of Removal':{act:[{x:'Sacrificar: devuelve una criatura a la mano',sac:1,tg:CR,f:rebota}]},

/* ---------- negro ---------- */
'Carrion Feeder':{act:[{x:'Sacrificar una criatura: contador +1/+1',pago:sacCr(),f:function(k){k.cont(k.id,'+1/+1',1)}}]},
'Bone Shredder':{entra:{tg:NAB,f:mata()}},
'Abyssal Gatekeeper':{muere:{f:function(k){k.cada(function(s){k.sacN(s,cr,1,'una criatura')})}}},
'Brood of Cockroaches':{cem:{f:function(k){k.despues('Brood of Cockroaches','luego',{})}},luego:{f:function(k){k.vida(k.yo,-1);vuelve(k)}}},
'Mesmeric Fiend':{entra:{f:function(k){if(!k.S.seats[1])return;var i=mirarMano(k,k.el,no(ti),'Mesmeric Fiend: elige la carta que exilias');if(!i)return;k.exilia(i,1);var c=C(k.S,k.id);if(c&&k.enMesa(k.id))(c.exs=c.exs||[]).push(i)}},deja:{f:function(k){(k.d.exs||[]).forEach(function(i){if(C(k.S,i)&&M.donde(k.S,i).z==='exile')k.aMano(i)})}}},
'Ravenous Rats':{entra:{f:function(k){k.descarta(k.el,1)}}},
'Reassembling Skeleton':{act:[{x:'Vuelve del cementerio a la mesa, girado',c:'{1}{B}',zona:'grave',f:function(k){if(k.enGrave(k.id))k.pon(k.id,k.yo,{tap:1})}}]},
'Thrull Surgeon':{act:[{x:'Sacrificar: miras una mano y descarta la carta que elijas',c:'{1}{B}',sac:1,vel:'conjuro',f:function(k){if(!k.S.seats[1])return;var i=mirarMano(k,k.el,null,'Thrull Surgeon: elige la carta que descarta');if(i)k.tira(k.el,i)}}]},
'Coffin Queen':{act:[{x:'Pone en tu mesa una criatura de un cementerio',c:'{2}{B}',gira:1,tg:G('una criatura de un cementerio',crea,{mio:0}),f:function(k){var q=C(k.S,k.id);k.pon(k.tg[0],k.yo);if(q&&k.enMesa(k.id)&&q.tap){(q.lig=q.lig||[]).push(k.tg[0]);q.ligS=k.yo}else k.exilia(k.tg[0])}}]},
'Crypt Rats':{act:[{x:'X de daño a cada criatura y jugador (X solo con maná negro)',c:'{X}',xk:'B',f:function(k){k.danoTodos(cr,k.x,1)}}]},
'Hypnotic Specter':{danoJ:{si:function(k){return k.d.s!==k.yo},f:function(k){k.alAzar(k.d.s,1)}}},
'Abyssal Specter':{danoJ:{f:function(k){k.descarta(k.d.s,1)}}},
'Ophiomancer':{mant:{de:'todos',aun:1,si:function(k){return !k.campo(y(mia,cr,es('Snake'))).length},f:ficha(1,'Snake','1/1','B',['deathtouch'])}},
'Phyrexian Rager':{entra:{f:function(k){k.robar(k.yo,1);k.vida(k.yo,-1)}}},
'Rotlung Reanimator':{aMuere:{si:function(k){return k.d.id===k.id||/Cleric/.test(k.d.t)},f:ficha(1,'Zombie','2/2','B')}},
'Royal Assassin':{act:[{x:'Destruye una criatura girada',gira:1,tg:T('una criatura girada',y(cr,function(S,i){return C(S,i).tap})),f:mata()}]},
'Stronghold Assassin':{act:[{x:'Sacrificar una criatura: destruye una criatura no negra',gira:1,tg:NB,pago:sacCr(),f:mata()}]},
'Braids, Cabal Minion':{mant:{de:'todos',f:function(k){k.sacN(k.S.turn,o(o(art0,cr),ti),1,'un artefacto, criatura o tierra')}}},
'Graveborn Muse':{mant:{f:function(k){var n=k.campo(y(mia,cr,es('Zombie'))).length;k.robar(k.yo,n);k.vida(k.yo,-n)}}},
'Gravedigger':{entra:{tg:varios(G('una criatura de tu cementerio',crea),0,1),f:function(k){k.aMano(k.tg[0])}}},
'Juzám Djinn':{mant:{f:function(k){k.dano(P[k.yo],1)}}},
'Nekrataal':{entra:{tg:NAB,f:mata(1)}},
'Crovax the Cursed':{act:[gana('{B}','flying','Vuela este turno')],mant:{f:function(k){var i=k.uno(k.yo,'Crovax: ¿sacrificas una criatura? Si no, pierde un contador',k.campo(y(cr,mia)),{min:0,nada:'No sacrificar'});if(i){k.sacrifica(i);k.cont(k.id,'+1/+1',1)}else k.cont(k.id,'+1/+1',-1)}}},
'Sengir Autocrat':{entra:{f:ficha(3,'Serf','0/1','B')},deja:{f:function(k){k.campo(y(es('Serf'),function(S,i){return C(S,i).tok})).forEach(function(i){k.exilia(i)})}}},
'Phyrexian Plaguelord':{act:[{x:'Gira y sacrifícalo: -4/-4 a una criatura',gira:1,sac:1,tg:CR,f:function(k){k.mod(k.tg[0],-4,-4)}},{x:'Sacrificar una criatura: -1/-1 a una criatura',tg:CR,pago:sacCr(),f:function(k){k.mod(k.tg[0],-1,-1)}}]},
'Fallen Angel':{act:[{x:'Sacrificar una criatura: +2/+1 este turno',pago:sacCr(),f:function(k){k.mod(k.id,2,1)}}]},
'Nether Traitor':{aCemG:{si:function(k){return k.d.cr&&k.d.o===k.yo&&k.d.id!==k.id&&k.puede(k.yo,'{B}')},f:function(k){if(k.enGrave(k.id)&&k.paga(k.yo,'{B}','para devolver Nether Traitor a la mesa'))k.pon(k.id,k.yo)}}},
'Commander Greven il-Vec':{entra:{f:function(k){k.sacN(k.yo,cr,1,'una criatura')}}},
'Volrath the Fallen':{act:[{x:'Descartar una criatura: +X/+X (X = su valor de maná)',c:'{1}{B}',pago:descarta1(crea,'una carta de criatura'),f:function(k){k.mod(k.id,k.d.m,k.d.m)}}]},
'Silent Specter':{danoJ:{si:function(k){return k.d.comb},f:function(k){k.descarta(k.d.s,2)}}},
'Avatar of Woe':{baja:function(S,c){var n=0;S.seats.forEach(function(q){q.grave.forEach(function(i){if(crea(S,i))n++})});return n>=10?'{B}{B}':c},act:[{x:'Destruye una criatura, sin regenerar',gira:1,tg:CR,f:mata(1)}]},
'Poultrygeist':{aMuere:{si:function(k){return k.d.id!==k.id},f:function(k){if(!k.enMesa(k.id)||!k.sino(k.yo,'Poultrygeist: ¿tiras el dado? Con 1 se sacrifica, si no gana +1/+1'))return;var n=k.azar(6)+1;k.nota('tira un dado: '+n);if(n===1)sacrificate(k);else k.cont(k.id,'+1/+1',1)}}},
'Innocent Blood':{r:function(k){k.cada(function(s){k.sacN(s,cr,1,'una criatura')})}},
'Diabolic Edict':{tg:JU,r:function(k){k.sacN(+k.tg[0][1],cr,1,'una criatura')}},"Chainer's Edict":{tg:JU,r:function(k){k.sacN(+k.tg[0][1],cr,1,'una criatura')}},
'Dark Ritual':{r:function(k){k.mana(k.yo,'BBB')}},
'Terror':{tg:NAB,r:mata(1)},'Dark Banishing':{tg:NB,r:mata(1)},
'Snuff Out':{tg:NB,r:mata(1),alt:{x:'pagar 4 vidas',si:function(k){return k.S.seats[k.yo].life>=4&&k.campo(y(mia,es('Swamp'))).length},f:function(k){k.vida(k.yo,-4)}}},
'Contagion':{tg:varios(CR,1,2,'una o dos criaturas'),alt:{x:'1 vida y exiliar una carta negra',si:function(k){return k.mano0(k.yo).some(function(i){return i!==k.id&&col('B')(k.S,i)})},f:function(k){k.exilia(k.uno(k.yo,'Exilia una carta negra de tu mano',k.mano0(k.yo).filter(function(i){return i!==k.id&&col('B')(k.S,i)})));k.vida(k.yo,-1)}},r:function(k){if(k.n0===1)k.cont(k.tg[0],'-2/-1',2);else k.tg.forEach(function(i){k.cont(i,'-2/-1',1)})}},
'Duress':{r:function(k){if(!k.S.seats[1])return;var i=mirarMano(k,k.el,y(no(ti),no(crea)),'Duress: elige la carta que descarta');k.nota('ve la mano de '+k.S.seats[k.el].name);if(i)k.tira(k.el,i)}},
'Lab Rats':{r:ficha(1,'Rat','1/1','B'),bb:'{4}'},
'Drain Life':{xk:'B',tg:ANY,r:function(k){var t=k.tg[0],m=/^s[01]$/.test(t)?Math.max(0,k.S.seats[+t[1]].life):Math.max(0,M.fr(k.S,t)[1]),n=k.dano(t,k.x);if(n)k.vida(k.yo,Math.min(n,m))}},
'Hymn to Tourach':{tg:JU,r:function(k){k.alAzar(+k.tg[0][1],2)}},
'Stupor':{r:function(k){if(!k.S.seats[1])return;k.alAzar(k.el,1);k.descarta(k.el,1)}},
'Pox':{r:function(k){var t=function(n){return Math.ceil(n/3)};k.cada(function(s){k.vida(s,-t(Math.max(0,k.S.seats[s].life)))});k.cada(function(s){k.descarta(s,t(k.S.seats[s].hand.length))});k.cada(function(s){k.sacN(s,cr,t(k.campo(cr,s).length),'criaturas')});k.cada(function(s){k.sacN(s,ti,t(k.campo(ti,s).length),'tierras')})}},
'Smallpox':{r:function(k){k.cada(function(s){k.vida(s,-1)});k.cada(function(s){k.descarta(s,1)});k.cada(function(s){k.sacN(s,cr,1,'una criatura')});k.cada(function(s){k.sacN(s,ti,1,'una tierra')})}},
'Night // Day':{mit:[{tg:CR,r:function(k){k.mod(k.tg[0],-1,-1)}},{tg:JU,r:function(k){k.campo(cr,+k.tg[0][1]).forEach(function(i){k.mod(i,1,1)})}}]},
'Charcoal Diamond':{},
'Breeding Pit':{mant:{f:paga0('{B}{B}','para conservar Breeding Pit',null,sacrificate)},fin:{f:ficha(1,'Thrull','0/1','B')}},
'Pestilence':{act:[{x:'1 de daño a cada criatura y jugador',c:'{B}',f:function(k){k.danoTodos(cr,1,1)}}],fin:{de:'todos',aun:1,si:function(k){return !k.campo(cr).length},f:sacrificate}},

/* ---------- rojo ---------- */
'Grim Lavamancer':{act:[{x:'Exiliar 2 cartas de tu cementerio: 2 de daño',c:'{R}',gira:1,tg:ANY,si:function(k){return k.S.seats[k.yo].grave.length>=2},pago:function(k){k.elige(k.yo,'Coste: exilia dos cartas de tu cementerio',k.S.seats[k.yo].grave.slice(),2,2).forEach(function(i){k.exilia(i)})},f:dano(2)}]},
'Jackal Pup':{danado:{f:function(k){k.dano(P[k.yo],k.d.n)}}},
'Kird Ape':{},'Ironclaw Orcs':{},'Mogg Flunkies':{},'Rorix Bladewing':{},'Covetous Dragon':{estado:{si:function(k){return k.enMesa(k.id)&&!k.campo(y(mia,art0)).length},f:sacrificate}},'Anger':{},'Fire Diamond':{},
'Mogg Fanatic':{act:[{x:'Sacrificar: 1 de daño',sac:1,tg:ANY,f:dano(1)}]},
'Skirk Prospector':{act:[{x:'Sacrificar un Goblin: agrega {R}',mana:1,pago:sacCr(y(cr,es('Goblin')),'un Goblin'),f:function(k){k.mana(k.yo,'R')}}]},
'Fireslinger':{act:[{x:'Gira: 1 de daño, y 1 a ti',gira:1,tg:ANY,f:function(k){k.dano(k.tg[0],1);k.dano(P[k.yo],1)}}]},
'Skirk Marauder':{voltea:{tg:ANY,f:dano(2)}},
'Mogg War Marshal':{entra:{f:ficha(1,'Goblin','1/1','R')},muere:{f:ficha(1,'Goblin','1/1','R')}},
'Ball Lightning':{fin:{de:'todos',f:sacrificate}},'Blistering Firecat':{fin:{de:'todos',f:sacrificate}},
'Ghitu Slinger':{entra:{tg:ANY,f:dano(2)}},
'Goblin Sharpshooter':{act:[ping(1)],aMuere:{si:function(k){return k.d.id!==k.id},f:function(k){k.endereza(k.id)}}},
'Viashino Sandstalker':{fin:{de:'todos',f:function(k){k.mano(k.id)}}},
'Keldon Vandals':{entra:{tg:AR,f:mata()}},'Avalanche Riders':{entra:{tg:TI,f:mata()}},
'Balduvian Horde':{entra:{f:function(k){if(k.mano0(k.yo).length&&k.sino(k.yo,'Balduvian Horde: ¿descartas una carta al azar? Si no, se sacrifica','Descartar al azar','Sacrificarla'))k.alAzar(k.yo,1);else sacrificate(k)}}},
'Flametongue Kavu':{entra:{tg:CR,f:dano(4)}},
'Rukh Egg':{muere:{f:function(k){k.despues('Rukh Egg','luego',{})}},luego:{f:ficha(1,'Bird','4/4','R',['flying'])}},
'Shard Phoenix':{act:[{x:'Sacrificar: 2 de daño a cada criatura sin volar',sac:1,f:function(k){k.danoTodos(y(cr,no(vuela)),2)}}],mantG:reembolsa('{R}{R}{R}')},
'Siege-Gang Commander':{entra:{f:ficha(3,'Goblin','1/1','R')},act:[{x:'Sacrificar un Goblin: 2 de daño',c:'{1}{R}',tg:ANY,pago:sacCr(y(cr,es('Goblin')),'un Goblin'),f:dano(2)}]},
'Starke of Rath':{act:[{x:'Destruye un artefacto o criatura; su controlador se queda con Starke',gira:1,tg:T('un artefacto o criatura',o(art0,cr)),f:function(k){var s=M.donde(k.S,k.tg[0]).s;k.destruye(k.tg[0]);if(k.enMesa(k.id))k.controla(k.id,s,1)}}]},
'Tahngarth, Talruum Hero':{act:[{x:'Se hacen daño Tahngarth y una criatura',c:'{1}{R}',gira:1,tg:CR,f:function(k){var i=k.tg[0],p=k.fza(),q=fza(k.S,i),f=M.info(k.S,i);k.dano(i,p);if(k.enMesa(k.id))k.golpe(f,k.id,q)}}]},
'Shivan Dragon':{act:[sube('{R}',1,0)]},
'Crater Hellion':{entra:{f:function(k){k.danoTodos(y(cr,otra),4)}}},
'Squee, Goblin Nabob':{mantG:{f:vuelve}},
'Lightning Bolt':{tg:ANY,r:dano(3)},'Shock':{tg:ANY,r:dano(2)},'Incinerate':{tg:ANY,r:dano(3)},'Fiery Temper':{tg:ANY,r:dano(3)},
'Chain Lightning':{tg:ANY,r:function(k){var t=k.tg[0],n=0;while(t&&n++<20){var s=/^s[01]$/.test(t)?+t[1]:M.donde(k.S,t).s;k.dano(t,3);if(!k.S.seats[1]||!k.paga(s,'{R}{R}','para copiar Chain Lightning'))return;var q=k.otroCtl(s);t=q.objetivo(ANY);k.nota('copia Chain Lightning',s)}}},
'Hearth Charm':{modos:[['Destruir una criatura artefacto',{tg:T('una criatura artefacto',y(cr,art0)),r:mata()}],['Las atacantes +1/+0',{r:function(k){k.campo(y(cr,function(S,i){return C(S,i).atk})).forEach(function(i){k.mod(i,1,0)})}}],['Una criatura de fuerza 2 o menos no puede ser bloqueada',{tg:T('una criatura con fuerza 2 o menos',function(S,i){return cr(S,i)&&fza(S,i)<=2}),r:function(k){k.kw(k.tg[0],'imbloqueable')}}]]},
'Fireblast':{tg:ANY,r:dano(4),alt:{x:'sacrificar dos Mountain',si:function(k){return k.campo(y(mia,es('Mountain'))).length>=2},f:function(k){k.elige(k.yo,'Sacrifica dos Mountain',k.campo(y(mia,es('Mountain'))),2,2).forEach(function(i){k.sacrifica(i)})}}},
'Pyrokinesis':{tg:varios(CR,1,4,'hasta cuatro criaturas'),rep:4,r:reparte(),alt:{x:'exiliar una carta roja',si:function(k){return k.mano0(k.yo).some(function(i){return i!==k.id&&col('R')(k.S,i)})},f:function(k){k.exilia(k.uno(k.yo,'Exilia una carta roja de tu mano',k.mano0(k.yo).filter(function(i){return i!==k.id&&col('R')(k.S,i)})))}}},
'Trumpet Blast':{r:function(k){k.campo(y(cr,function(S,i){return C(S,i).atk})).forEach(function(i){k.mod(i,2,0)})}},
"Kaervek's Torch":{tg:ANY,r:function(k){k.dano(k.tg[0],k.x)}},
'Arc Lightning':{tg:varios(ANY,1,3,'hasta tres objetivos'),rep:3,r:reparte()},
'Hammer of Bogardan':{tg:ANY,r:dano(3),mantG:reembolsa('{2}{R}{R}{R}')},
'Earthquake':{r:function(k){k.danoTodos(y(cr,no(vuela)),k.x,1)}},
'Wildfire':{r:function(k){k.cada(function(s){k.sacN(s,ti,4,'cuatro tierras')});k.danoTodos(cr,4)}},
'Burning of Xinye':{r:function(k){[k.yo,k.el].forEach(function(s){if(k.S.seats[s])k.junto(function(){k.elige(s,'Burning of Xinye: elige cuatro tierras tuyas para destruir',k.campo(ti,s),4,4).forEach(function(i){k.destruye(i)})})});k.danoTodos(cr,4)}},
'Seal of Fire':{act:[{x:'Sacrificar: 2 de daño',sac:1,tg:ANY,f:dano(2)}]},
'Goblin Bombardment':{act:[{x:'Sacrificar una criatura: 1 de daño',tg:ANY,pago:sacCr(),f:dano(1)}]},
'Fire Whip':{tg:MIA,da:[ping(1)],act:[{x:'Sacrificar el Aura: 1 de daño',sac:1,tg:ANY,f:dano(1)}]},
'Sulfuric Vortex':{mant:{de:'todos',f:function(k){k.dano(P[k.S.turn],2)}}},
'Blast from the Past':{tg:ANY,kick:[{c:'{2}{R}',x:'{2}{R}: también un Goblin 1/1'}],bb:'{4}{R}',r:function(k){k.dano(k.tg[0],2);if(k.k0)k.ficha(1,'Goblin','1/1','R')}},

/* ---------- verde ---------- */
'Basking Rootwalla':{act:[sube('{1}{G}',2,2,{una:1})]},
'Birds of Paradise':{},'Fyndhorn Elves':{},'Llanowar Elves':{},'Pouncing Jaguar':{},'Skyshroud Elite':{},'Werebear':{},"Seton's Scout":{},'Blastoderm':{},'Arrogant Wurm':{},'Multani, Maro-Sorcerer':{},'Yavimaya Enchantress':{},
'Rogue Elephant':{entra:{f:function(k){var i=k.uno(k.yo,'Rogue Elephant: sacrifica un Forest, o se sacrifica el elefante',k.campo(y(mia,es('Forest'))),{min:0,nada:'Sacrificar el elefante'});k.sacrifica(i||k.id)}}},
'Albino Troll':{act:[regen('{1}{G}')]},'River Boa':{act:[regen('{G}')]},
'Kavu Titan':{kick:[{c:'{2}{G}',x:'{2}{G}: tres contadores +1/+1 y trample'}]},
'Wall of Blossoms':{entra:{f:function(k){k.robar(k.yo,1)}}},
'Wall of Roots':{act:[{x:'Contador -0/-1: agrega {G}',mana:1,una:1,f:function(k){k.cont(k.id,'-0/-1',1);k.mana(k.yo,'G')}}]},
'Wild Mongrel':{act:[{x:'Descartar: +1/+1 y cambia de color',pago:descarta1(),f:function(k){k.mod(k.id,1,1);if(k.S.stack.length||k.S.atq||k.campo(function(S,i){return C(S,i).n==='Crusade'}).length)k.tinte(k.id,k.color(k.yo,'Wild Mongrel: ¿de qué color queda?'))}}]},
'Wood Elves':{entra:{f:function(k){k.busca(k.yo,es('Forest'),'un Forest','field')}}},
'Uktabi Orangutan':{entra:{tg:AR,f:mata()}},
'Yavimaya Granger':{entra:{f:basica('field',{tap:1})}},
'Yavimaya Elder':{muere:{f:basica('hand',{max:2})},act:[{x:'Sacrificar: robas una carta',c:'{2}',sac:1,f:function(k){k.robar(k.yo,1)}}]},
'Mirri, Cat Warrior':{},
'Thornscape Battlemage':{kick:[{c:'{R}',x:'{R}: 2 de daño'},{c:'{W}',x:'{W}: destruye un artefacto'}],entra:[{si:function(k){return k.k0},tg:ANY,f:dano(2)},{si:function(k){return k.k1},tg:AR,f:mata()}]},
'Timmy, Power Gamer':{act:[{x:'Pone en la mesa una criatura de tu mano',c:'{4}',f:function(k){var i=k.uno(k.yo,'Timmy: ¿qué criatura pones en la mesa?',k.mano0(k.yo).filter(function(i){return crea(k.S,i)}),{min:0});if(i)k.pon(i,k.yo)}}]},
'Ravenous Baloth':{act:[{x:'Sacrificar una Beast: ganas 4 vidas',pago:sacCr(y(cr,es('Beast')),'una Beast'),f:function(k){k.vida(k.yo,4)}}]},
'Erhnam Djinn':{mant:{tg:T('una criatura rival que no sea Wall',y(cr,suya,no(es('Wall')))),uno:1,f:function(k){k.bosque(k.tg[0])}}},
'Deranged Hermit':{entra:{f:ficha(4,'Squirrel','1/1','G')}},
'Verdant Force':{mant:{de:'todos',f:ficha(1,'Saproling','1/1','G')}},
'Weatherseed Treefolk':{muere:{f:vuelve}},
'Verduran Enchantress':{lanza:{si:function(k){return /Enchantment/.test(k.d.t)},f:function(k){if(k.S.seats[k.yo].lib.length>4||k.sino(k.yo,'¿Robas una carta por Verduran Enchantress?'))k.robar(k.yo,1)}}},
'Genesis':{mantG:{tg:G('una criatura de tu cementerio',crea),pre:function(k){return k.puede(k.yo,'{2}{G}')},f:function(k){if(k.enGrave(k.id)&&k.paga(k.yo,'{2}{G}','para que Genesis devuelva '+C(k.S,k.tg[0]).n))k.aMano(k.tg[0])}}},
'Krosan Tusker':{ciclo:{f:basica('hand')}},
'Stampeding Wildebeests':{mant:{f:devuelve('G','verde').f}},
'Silvos, Rogue Elemental':{act:[regen('{G}')]},
'Giant Growth':{tg:CR,r:function(k){k.mod(k.tg[0],3,3)}},
'Rampant Growth':{r:basica('field',{tap:1})},
'Regrowth':{tg:G('una carta de tu cementerio',perm),r:function(k){k.aMano(k.tg[0])}},
'Call of the Herd':{r:ficha(1,'Elephant','3/3','G')},'Roar of the Wurm':{r:ficha(1,'Wurm','6/6','G')},'Beast Attack':{r:ficha(1,'Beast','4/4','G')},
'Overrun':{r:function(k){k.campo(y(cr,mia)).forEach(function(i){k.mod(i,3,3);k.kw(i,'trample')})}},
'Moss Diamond':{},'Rancor':{tg:CR,cem:{f:vuelve}},
'Elephant Guide':{tg:CR,hmuere:{f:ficha(1,'Elephant','3/3','G')}},
"Gaea's Embrace":{tg:CR,act:[{x:'Regenerar la criatura encantada',c:'{G}',f:function(k){var a=C(k.S,k.id);if(a&&a.att)k.regen(a.att)}}]},
'Blanchwood Armor':{tg:CR},'Ancestral Mask':{tg:CR},
'Wild Growth':{tg:TI},'Fertile Ground':{tg:TI},
'Survival of the Fittest':{act:[{x:'Descartar una criatura: busca una criatura',c:'{G}',pago:descarta1(crea,'una carta de criatura'),f:function(k){k.busca(k.yo,crea,'una criatura','hand')}}]},
'Saproling Burst':{act:[{x:'Quitar un contador: crea un Saproling',quita:'fade',f:function(k){k.ficha(1,'Saproling','0/0','G',[],k.yo,{burst:k.id})}}],deja:{f:function(k){var l=k.campo(function(S,i){return C(S,i).burst===k.id});k.junto(function(){l.forEach(function(i){k.destruye(i,1)})})}}},
'Squirrel Nest':{tg:TI,da:[{x:'Gira: crea un Squirrel 1/1',gira:1,f:ficha(1,'Squirrel','1/1','G')}]},
'Penumbra Bobcat':{muere:{f:ficha(1,'Cat','2/1','B')}},

/* ---------- multicolor ---------- */
'Absorb':{tg:HE,r:function(k){k.contra(k.tg[0]);k.vida(k.yo,3)}},
"Hanna, Ship's Navigator":{act:[{x:'Devuelve a tu mano un artefacto o encantamiento de tu cementerio',c:'{1}{W}{U}',gira:1,tg:G('un artefacto o encantamiento de tu cementerio',o(art,enc)),f:function(k){k.aMano(k.tg[0])}}]},
'Silver Drake':{entra:devuelve('WU','blanca o azul')},'Doomsday Specter':{entra:devuelve('UB','azul o negra'),danoJ:{si:function(k){return k.d.comb},f:function(k){var i=mirarMano(k,k.d.s,null,'Doomsday Specter: elige la carta que descarta');if(i)k.tira(k.d.s,i)}}},'Shivan Wurm':{entra:devuelve('RG','roja o verde')},
'Sky Spirit':{},
'Recoil':{tg:PE,r:function(k){var s=C(k.S,k.tg[0]).o;rebota(k);k.descarta(s,1)}},
'Shadowmage Infiltrator':{danoJ:{si:function(k){return k.d.comb},f:function(k){if(k.S.seats[k.yo].lib.length>4||k.sino(k.yo,'¿Robas una carta?'))k.robar(k.yo,1)}}},
'Pyre Zombie':{act:[{x:'Sacrificar: 2 de daño',c:'{R}',sac:1,tg:ANY,f:dano(2)}],mantG:reembolsa('{1}{B}')},
'Terminate':{tg:CR,r:mata(1)},
'Mayhem Devil':{sac:{tg:ANY,f:dano(1)}},
'Fires of Yavimaya':{act:[{x:'Sacrificar: +2/+2 a una criatura',sac:1,tg:CR,f:function(k){k.mod(k.tg[0],2,2)}}]},
'Stormbind':{act:[{x:'Descartar al azar: 2 de daño',c:'{2}',tg:ANY,si:function(k){return k.mano0(k.yo).length>0},pago:function(k){k.alAzar(k.yo,1)},f:dano(2)}]},
'Femeref Enchantress':{aCem:{si:function(k){return /Enchantment/.test(k.d.t)},f:function(k){k.robar(k.yo,1)}}},
'Charging Troll':{act:[regen('{G}')]},
'Captain Sisay':{act:[{x:'Busca una carta legendaria',gira:1,f:function(k){k.busca(k.yo,es('Legendary'),'una carta legendaria','hand')}}]},
'Armadillo Cloak':{tg:CR},
'Vindicate':{tg:PE,r:mata()},'Death Grasp':{tg:ANY,r:function(k){k.dano(k.tg[0],k.x);k.vida(k.yo,k.x)}},
'Teysa, Orzhov Scion':{act:[{x:'Sacrificar tres criaturas blancas: exilia una criatura',tg:CR,si:function(k){return k.campo(y(cr,mia,col('W'))).length>=3},pago:function(k){k.elige(k.yo,'Coste: sacrifica tres criaturas blancas',k.campo(y(cr,mia,col('W'))),3,3).forEach(function(i){k.sacrifica(i)})},f:function(k){k.exilia(k.tg[0])}}],aMuere:{si:function(k){return k.d.id!==k.id&&k.d.ctl===k.yo&&k.d.k.indexOf('B')>=0},f:ficha(1,'Spirit','1/1','W',['flying'])}},
'Frenetic Efreet':{act:[{x:'Moneda: sale de fase o se sacrifica',c:'{0}',f:function(k){if(!k.enMesa(k.id))return;var g=k.azar(2);k.nota('lanza una moneda: '+(g?'gana':'pierde'));if(g)k.desfasa(k.id);else sacrificate(k)}}]},
'Fire // Ice':{mit:[{tg:varios(ANY,1,2,'uno o dos objetivos'),rep:2,r:reparte()},{tg:PE,r:function(k){k.gira(k.tg[0]);k.robar(k.yo,1)}}]},
'Prophetic Bolt':{tg:ANY,r:function(k){k.dano(k.tg[0],4);k.cava(4)}},
'Quicksilver Dagger':{tg:CR,da:[{x:'Gira: 1 de daño a un jugador y robas 1',gira:1,tg:JU,f:function(k){k.dano(k.tg[0],1);k.robar(k.yo,1)}}]},
'Pernicious Deed':{act:[{x:'Sacrificar: destruye artefactos, criaturas y encantamientos de valor X o menos',c:'{X}',sac:1,f:function(k){k.arrasa(function(S,i){return (art0(S,i)||cr(S,i)||enc(S,i))&&M.valor(C(S,i))<=k.x})}}]},
'Spiritmonger':{danoC:{f:function(k){k.cont(k.id,'+1/+1',1)}},act:[regen('{B}'),{x:'Cambia de color este turno',c:'{G}',f:function(k){k.tinte(k.id,k.color(k.yo,'Spiritmonger: ¿de qué color queda?'))}}]},
'Vhati il-Dal':{act:[{x:'Una criatura queda con fuerza base 1 o resistencia base 1',gira:1,tg:CR,f:function(k){var q=k.opcion(k.yo,'Vhati: ¿qué cambia en '+C(k.S,k.tg[0]).n+'?',['Fuerza base 1','Resistencia base 1']);C(k.S,k.tg[0])[q?'b1':'b0']=1;k.nota('deja a '+C(k.S,k.tg[0]).n+' con '+(q?'resistencia':'fuerza')+' base 1')}}]},
'Goblin Legionnaire':{act:[{x:'Sacrificar: 2 de daño',c:'{R}',sac:1,tg:ANY,f:dano(2)},{x:'Sacrificar: previene 2 de daño',c:'{W}',sac:1,tg:ANY,f:function(k){k.previene(k.tg[0],2)}}]},
'Goblin Trenches':{act:[{x:'Sacrificar una tierra: dos Goblin Soldier 1/1',c:'{2}',pago:sacCr(ti,'una tierra'),f:ficha(2,'Goblin Soldier','1/1','RW')}]},
'Mystic Snake':{entra:{tg:HE,f:contra}},
'Wood Sage':{act:[{x:'Nombra una criatura y mira las cuatro de arriba',gira:1,f:function(k){var S=k.S,q=S.seats[k.yo],nm={};q.lib.concat(q.hand).forEach(function(i){if(crea(S,i))nm[C(S,i).n]=1});var l=Object.keys(nm).sort();if(!l.length)return;var n=l[k.opcion(k.yo,'Wood Sage: nombra una criatura',l)],t=q.lib.slice(0,4);k.nota('nombra '+n+' y muestra: '+t.map(function(i){return C(S,i).n}).join(', '),null,t.map(function(i){return C(S,i).n}));t.forEach(function(i){if(C(S,i).n===n)k.aMano(i,1);else k.grave(i)})}}]},
'Elves of Deep Shadow':{},
'Shadow Guildmage':{act:[{x:'Una criatura tuya va sobre su biblioteca',c:'{U}',gira:1,tg:MIA,f:function(k){k.arriba(k.tg[0])}},{x:'1 de daño, y 1 a ti',c:'{R}',gira:1,tg:ANY,f:function(k){k.dano(k.tg[0],1);k.dano(P[k.yo],1)}}]},
'Nicol Bolas':{mant:{f:paga0('{U}{B}{R}','para conservar a Nicol Bolas',null,sacrificate)},danoJ:{si:function(k){return k.d.s!==k.yo},f:function(k){k.S.seats[k.d.s].hand.slice().forEach(function(i){k.tira(k.d.s,i)})}}},

/* ---------- artefactos ---------- */
'Masticore':{mant:{f:function(k){var i=k.uno(k.yo,'Masticore: descarta una carta, o se sacrifica',k.mano0(k.yo),{min:0,nada:'Sacrificar a Masticore'});if(i)k.tira(k.yo,i);else sacrificate(k)}},act:[{x:'1 de daño a una criatura',c:'{2}',tg:CR,f:dano(1)},regen('{2}')]},
'Juggernaut':{},'Karn, Silver Golem':{bloqueos:{si:function(k){var c=C(k.S,k.id);return c.bloqueada||c.blk},f:function(k){k.mod(k.id,-4,4)}},act:[{x:'Un artefacto se vuelve criatura (F/R = su valor de maná)',c:'{1}',tg:T('un artefacto que no sea criatura',y(art,no(cr))),f:function(k){var m=M.valor(C(k.S,k.tg[0]));k.anima(k.tg[0],m,m)}}]},
'Bottle Gnomes':{act:[{x:'Sacrificar: ganas 3 vidas',sac:1,f:function(k){k.vida(k.yo,3)}}]},
'Patchwork Gnomes':{act:[{x:'Descartar: regenerar',pago:descarta1(),f:function(k){k.regen(k.id)}}]},
'Triskelion':{act:[{x:'Quitar un contador: 1 de daño',quita:'+1/+1',tg:ANY,f:dano(1)}]},
'Cursed Scroll':{act:[{x:'Nombra una carta y revela una al azar: 2 de daño si coincide',c:'{3}',gira:1,tg:ANY,f:function(k){var S=k.S,h=k.mano0(k.yo),l=[];h.forEach(function(i){if(l.indexOf(C(S,i).n)<0)l.push(C(S,i).n)});if(!h.length)return k.nota('no tiene cartas en la mano');var n=l[k.opcion(k.yo,'Cursed Scroll: nombra una carta',l.sort())],q=C(S,h[k.azar(h.length)]).n;k.nota('nombra '+n+' y revela '+q,null,[q]);if(q===n)k.dano(k.tg[0],2)}}]},
'The Rack':{mant:{de:'el',f:function(k){k.dano(P[k.S.turn],3-k.S.seats[k.S.turn].hand.length)}}},
'Aeolipile':{act:[{x:'Sacrificar: 2 de daño',c:'{1}',gira:1,sac:1,tg:ANY,f:dano(2)}]},
'Fellwar Stone':{},'Star Compass':{},'Worn Powerstone':{},'Thran Dynamo':{},"Sisay's Ring":{},'Phyrexian Lens':{},
'Grim Monolith':{act:[{x:'Enderezar',c:'{4}',f:function(k){k.endereza(k.id)}}]},
'Mind Stone':{act:[{x:'Sacrificar: robas una carta',c:'{1}',gira:1,sac:1,f:function(k){k.robar(k.yo,1)}}]},
'Powder Keg':{mant:{f:function(k){if(k.sino(k.yo,'¿Pones un contador en Powder Keg?'))k.cont(k.id,'fuse',1)}},act:[{x:'Sacrificar: destruye artefactos y criaturas de valor igual a sus contadores',gira:1,sac:1,antes:function(k){k.d.f=(C(k.S,k.id).cnt||{}).fuse||0},f:function(k){k.arrasa(function(S,i){return (art0(S,i)||cr(S,i))&&M.valor(C(S,i))===k.d.f})}}]},
'Disrupting Scepter':{act:[{x:'Un jugador descarta una carta',c:'{3}',gira:1,vel:'turno',tg:JU,f:function(k){k.descarta(+k.tg[0][1],1)}}]},
'Phyrexian Vault':{act:[{x:'Sacrificar una criatura: robas una carta',c:'{2}',gira:1,pago:sacCr(),f:function(k){k.robar(k.yo,1)}}]},
'Sarpadian Empires, Vol. VII':{como:function(k){var l=['Citizen','Camarid','Thrull','Goblin','Saproling'];C(k.S,k.id).nota=l[k.opcion(k.yo,'Sarpadian Empires: ¿qué ficha creará?',l)]},act:[{x:'Crear una ficha 1/1',c:'{3}',gira:1,f:function(k){var n=k.li.nota||'Citizen';k.ficha(1,n,'1/1',{Citizen:'W',Camarid:'U',Thrull:'B',Goblin:'R',Saproling:'G'}[n])}}]},
'Icy Manipulator':{act:[{x:'Girar un artefacto, criatura o tierra',c:'{1}',gira:1,tg:T('un artefacto, criatura o tierra',o(o(art0,cr),ti)),f:function(k){k.gira(k.tg[0])}}]},
"Nevinyrral's Disk":{act:[{x:'Destruye artefactos, criaturas y encantamientos',c:'{1}',gira:1,f:function(k){k.arrasa(o(o(art0,cr),enc))}}]},
'Phyrexian Processor':{como:function(k){var m=Math.max(0,k.S.seats[k.yo].life),n=k.numero(k.yo,'Phyrexian Processor: ¿cuántas vidas pagas?',0,m);if(n)k.vida(k.yo,-n);C(k.S,k.id).pagado=n;C(k.S,k.id).nota='pagó '+n},act:[{x:'Crear un Minion X/X',c:'{4}',gira:1,antes:function(k){k.d.n=C(k.S,k.id).pagado||0},f:function(k){k.ficha(1,'Phyrexian Minion',k.d.n+'/'+k.d.n,'B')}}]},
'Serrated Arrows':{mant:{aun:1,si:function(k){return !(((C(k.S,k.id)||{}).cnt||{}).arrowhead)},f:sacrificate},act:[{x:'Gira y quita un contador: contador -1/-1 a una criatura',gira:1,quita:'arrowhead',tg:CR,f:function(k){k.cont(k.tg[0],'-1/-1',1)}}]},
'Smokestack':{mant:[{de:'todos',txt:'se sacrifican permanentes',f:function(k){var n=((k.enMesa(k.id)?C(k.S,k.id):k.li).cnt||{}).soot||0;if(n)k.sacN(k.S.turn,perm,n,n===1?'un permanente':n+' permanentes')}},
  {de:'yo',txt:'pones un contador',f:function(k){if(k.enMesa(k.id)&&k.sino(k.yo,'¿Pones un contador en Smokestack?'))k.cont(k.id,'soot',1)}}]},
'Predator, Flagship':{act:[{x:'Una criatura vuela este turno',c:'{2}',tg:CR,f:function(k){k.kw(k.tg[0],'flying')}},{x:'Destruye una criatura con volar',c:'{5}',gira:1,tg:T('una criatura con volar',y(cr,vuela)),f:mata()}]},

/* ---------- tierras ---------- */
'Bad River':busca2('Island','Swamp'),'Flood Plain':busca2('Plains','Island'),'Grasslands':busca2('Forest','Plains'),'Mountain Valley':busca2('Mountain','Forest'),'Rocky Tar Pit':busca2('Swamp','Mountain'),
'Barbarian Ring':{act:[{x:'Threshold, sacrificar: 2 de daño',c:'{R}',gira:1,sac:1,si:function(k){return k.S.seats[k.yo].grave.length>=7},tg:ANY,f:dano(2)}]},
'Cephalid Coliseum':{act:[{x:'Threshold, sacrificar: un jugador roba 3 y descarta 3',c:'{U}',gira:1,sac:1,si:function(k){return k.S.seats[k.yo].grave.length>=7},tg:JU,f:function(k){var s=+k.tg[0][1];k.robar(s,3);k.descarta(s,3)}}]},
'Faerie Conclave':{act:[anima('{1}{U}',2,1,'U',['flying'],'Faerie')]},'Ghitu Encampment':{act:[anima('{1}{R}',2,1,'R',['first strike'],'Warrior')]},'Treetop Village':{act:[anima('{1}{G}',3,3,'G',['trample'],'Ape')]},
'Spawning Pool':{act:[anima('{1}{B}',1,1,'B',[],'Skeleton'),regen('{B}',{si:function(k){return !!C(k.S,k.id).anim}})]},
"Mishra's Factory":{act:[anima('{1}',2,2,'',[],'Assembly-Worker artefacto'),{x:'Gira: +1/+1 a un Assembly-Worker',gira:1,tg:T('un Assembly-Worker',function(S,i){return /Assembly-Worker/.test(C(S,i).subt||'')}),f:function(k){k.mod(k.tg[0],1,1)}}]},
'Quicksand':{act:[{x:'Sacrificar: -1/-2 a una atacante sin volar',gira:1,sac:1,tg:T('una atacante sin volar',y(cr,no(vuela),function(S,i){return C(S,i).atk})),f:function(k){k.mod(k.tg[0],-1,-2)}}]},
'Wasteland':{act:[{x:'Sacrificar: destruye una tierra no básica',gira:1,sac:1,tg:T('una tierra no básica',y(ti,no(bas))),f:mata()}]},
"Volrath's Stronghold":{act:[{x:'Una criatura de tu cementerio va sobre tu biblioteca',c:'{1}{B}',gira:1,tg:G('una criatura de tu cementerio',crea),f:function(k){k.arriba(k.tg[0])}}]},
'Thran Quarry':{fin:{de:'todos',aun:1,si:function(k){return !k.campo(y(cr,mia)).length},f:sacrificate}}
};
['Adarkar Wastes','Skycloud Expanse','Darkwater Catacombs','Underground River','Shadowblood Ridge','Sulfurous Springs','Karplusan Forest','Mossfire Valley','Brushland','Sungrass Prairie','Caves of Koilos','Salt Flats','Caldera Lake','Shivan Reef','Llanowar Wastes','Pine Barrens','Battlefield Forge','Scabland','Skyshroud Forest','Yavimaya Coast','City of Brass','Gemstone Mine','Grand Coliseum','Reflecting Pool','Tainted Field','Tainted Wood'].forEach(function(n){R[n]={}});
return R}
root.MESA_REGLAS=reglas;if(typeof module!=='undefined'&&module.exports)module.exports=reglas;
})(typeof window!=='undefined'?window:globalThis);
