function keyPressed() {

  if (
    !gato ||
    gato.vida <= 0 ||
    gato.reapareciendo ||
    gameWon
  ) return;

  // Barra espaciadora: colocar bombas.
  if (key === ' ') {

    if (bombas.length < MAX_BOMBAS) {

      const [row, col] = gato.locate();

      if (capaBombas.isEmpty(row, col)) {

        papa = new Bomba(
          capaBombas,
          '💣',
          row,
          col
        );

        capaBombas.fill(row, col, papa);
        bombas.push(papa);
      }
    }

    return false;
  }
}
