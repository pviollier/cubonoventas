# Cubonoventas: simulador de draft

Simulador de draft del cubo Cubonoventas (cartas de Magic de los 90). Se puede draftear solo contra 7 bots o en una mesa con amigos sin cuentas: uno crea la mesa, manda el enlace, y los asientos que sobran los juegan bots. Cada jugador descarga su mazo en .txt (formato que lee Cockatrice).

La mesa con amigos usa PeerJS (conexión directa entre navegadores): el navegador de quien crea la mesa guarda la partida, así que esa pestaña debe quedar abierta hasta que todos terminen.

## Mesa para jugar

En `mesa/` hay una mesa para jugar los mazos uno contra uno, sin cuentas: uno crea la mesa y manda el enlace. Aplica sola las reglas y efectos de las cartas del cubo, y pregunta a quien corresponde cuando hay que elegir; también se puede mover todo a mano. Cada persona puede cargar imágenes de cartas que ya tenga en su computador; quedan solo en su navegador. Quien crea la mesa debe dejar su pestaña abierta.
