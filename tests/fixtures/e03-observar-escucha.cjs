const { Server } = require('node:http');

const escuchar = Server.prototype.listen;
Server.prototype.listen = function (puerto, ...resto) {
  // Observar el enlace solicitado sin permitir que el RED exponga el servidor a otras interfaces.
  const host = typeof resto[0] === 'string' ? resto[0] : null;
  this.once('listening', () => {
    process.send?.({ observacionE03: true, host, puerto: this.address().port });
  });
  const argumentos = host === null ? resto : resto.slice(1);
  return escuchar.call(this, puerto, '127.0.0.1', ...argumentos);
};

process.on('message', mensaje => {
  if (mensaje === 'cerrar-banco-red-e03') process.emit('SIGTERM');
});

// La sonda no mantiene vivo el proceso cuando la app ya cerró o abortó el arranque.
process.channel?.unref();
