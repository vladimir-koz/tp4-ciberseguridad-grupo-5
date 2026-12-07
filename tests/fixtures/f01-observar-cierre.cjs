const { Server } = require('node:http');
const { ApolloServer } = require('@apollo/server');
const { Pool } = require('pg');

const listen = Server.prototype.listen;
Server.prototype.listen = function (...args) {
  this.once('listening', () => process.send?.('http-escuchando'));
  this.once('close', () => process.send?.('http-cerrado'));
  return Reflect.apply(listen, this, args);
};

function observarPromesa(prototipo, metodo, evento) {
  const original = prototipo[metodo];
  prototipo[metodo] = async function (...args) {
    const resultado = await Reflect.apply(original, this, args);
    process.send?.(evento);
    return resultado;
  };
}

observarPromesa(ApolloServer.prototype, 'start', 'apollo-iniciado');
observarPromesa(ApolloServer.prototype, 'stop', 'apollo-cerrado');
observarPromesa(Pool.prototype, 'end', 'pool-cerrado');
