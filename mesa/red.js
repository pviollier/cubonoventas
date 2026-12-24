/* Mesa con otra persona, sin cuentas (versión pública): PeerJS. Quien abre la mesa guarda la partida y le manda al otro solo su vista. */
(function(root){
'use strict';
var PRE='cubonoventas-mesa-';
function op(){var o={debug:0},x=root.PEER_OPTS||{};for(var k in x)o[k]=x[k];return o}
function Red(cod,anf,h){ // h: {estado(txt), llega(m), abre()}
  var peer,con=null,fin=false,R={cod:cod,anf:anf,viva:function(){return !!(con&&con.open)}};
  R.manda=function(m){if(R.viva())try{con.send(m);return true}catch(e){}return false};
  R.cierra=function(){fin=true;try{peer.destroy()}catch(e){}};
  function engancha(c){con=c;c.on('open',function(){h.estado('ok');h.abre()});c.on('data',function(m){if(m&&typeof m==='object')h.llega(m)});
    c.on('close',function(){if(fin||con!==c)return;con=null;h.estado('Se cortó la conexión. Esperando que vuelva…');if(!anf)setTimeout(une,3000)})}
  function une(){if(!fin)engancha(peer.connect(PRE+cod,{reliable:true}))}
  function abre(){
    peer=anf?new root.Peer(PRE+cod,op()):new root.Peer(op());
    peer.on('open',function(){if(anf)h.estado('Mesa abierta. Esperando al otro jugador…');else une()});
    if(anf)peer.on('connection',function(c){if(R.viva()&&con.metadata!==c.metadata){c.on('open',function(){c.send({t:'llena'});setTimeout(function(){c.close()},500)});return}engancha(c)});
    peer.on('error',function(e){if(fin)return;
      if(e.type==='unavailable-id'){h.estado('Esta mesa ya está abierta en otra pestaña. Reintentando…');peer.destroy();setTimeout(abre,4000)}
      else if(e.type==='peer-unavailable'){h.estado('No encuentro la mesa. Quien la creó debe tener su pestaña abierta. Reintentando…');setTimeout(une,4000)}
      else h.estado('Problema de conexión ('+e.type+').')});
    peer.on('disconnected',function(){if(!fin)setTimeout(function(){try{peer.reconnect()}catch(e){}},2000)})}
  if(!root.Peer){h.estado('No cargó la librería de conexión. Recarga la página.');return R}
  abre();return R}
root.MesaRed=Red;
})(window);
