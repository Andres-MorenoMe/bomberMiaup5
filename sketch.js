  // BOTONES DE LA PANTALLA GAME OVER.
  if (estadoPantalla === 'gameover') {

    const bx = width / 2;

    // Posición del botón REINICIAR.
    const reiniciarY = height * 0.62;

    // Posición del botón VOLVER AL MENU.
    const menuY = height * 0.76;

    // COMPROBAR CLIC EN REINICIAR.
    if (
      mouseX >= bx - 95 &&
      mouseX <= bx + 95 &&
      mouseY >= reiniciarY - 25 &&
      mouseY <= reiniciarY + 25
    ) {

      reiniciarCampana();

      return;
    }

    // COMPROBAR CLIC EN VOLVER AL MENU.
    if (
      mouseX >= bx - 110 &&
      mouseX <= bx + 110 &&
      mouseY >= menuY - 25 &&
      mouseY <= menuY + 25
    ) {

      volverAlMenu();

      return;
    }

    return;
  }
