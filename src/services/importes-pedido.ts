export function pesosComoInt(centavos: bigint): number {
  const minimo = -214748364800n;
  const maximo = 214748364700n;
  if (centavos % 100n !== 0n || centavos < minimo || centavos > maximo) {
    throw new RangeError('El importe no es representable como Int en pesos.');
  }
  return Number(centavos / 100n);
}
