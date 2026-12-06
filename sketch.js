'use strict';

// ============================================================
// CONFIGURACIÓN GENERAL
// ============================================================

const n = 1.3;
const FILAS = 11;
const COLUMNAS = 17;
const TAM_CELDA = Math.round(32 * n);
const BOARD_W = TAM_CELDA * COLUMNAS;
const BOARD_H = TAM_CELDA * FILAS;
const HUD_H = 40;
const MENU_H = 580;

const COLOR = '#489d51';
const VELOCIDAD_NORMAL_MS = 220;
const VELOCIDAD_PATIN_MS = 110;
const DURACION_PARTIDA = 200;
const TIEMPO_BOMBA = 1200;
const TIEMPO_CALAVERA = 2000;
const TIEMPO_FUEGO = 250;
const TIEMPO_TRANSICION_NIVEL = 1500;
const TOTAL_NIVELES = 3;
const NUM_LADRILLOS = 30;

// ============================================================
// ESTADO DEL JUEGO Y VARIABLES GLOBALES
// ============================================================

let estadoPantalla = 'menu';
let opcionMenu = 0;
let mensajeMenu = '';

const OPCIONES_MENU = [
  'PLAY SOLO',
  'PLAY DUPLA',
  '1 VS 1'
];

let game = null;
let capaBombas = null;
let gato = null;
let enemigos = [];
let bombas = [];
let explosiones = [];
let papa = null;

let turn = '';
let contador = 0;
let nivelActual = 1;
let gameWon = false;
let inicioTransicionNivel = 0;

let imgGato = null;
let imgBloque = null;
let imgLadrillo = null;

let ALCANCE_BOMBA = 2;
let MAX_BOMBAS = 1;

let inicioPartida = 0;
let tiempoRestante = DURACION_PARTIDA;
let finalTime = false;
let ultimoMovimientoJugador = 0;

// ============================================================
// CLASES DEL JUEGO
// ============================================================

class Entity {
  constructor(board, emoji) {
    this.board = board;
    this.display = emoji;
  }
}

class Door extends Entity {
  constructor(board, row, col) {
    super(board, '🚪');
    this.row = row;
    this.col = col;
  }
}

class PowerUp extends Entity {
  constructor(board, tipo, row, col) {
    const iconos = {
      flama: '❤️‍🔥',
      patin: '🛼',
      petardo: '🧨'
    };

    super(board, iconos[tipo] || '❔');
    this.tipo = tipo;
    this.row = row;
    this.col = col;
    this.activado = false;
  }

  activar(jugador) {
    if (this.activado) return;

    switch (this.tipo) {
      case 'flama':
        ALCANCE_BOMBA += 1;
        break;

      case 'patin':
        jugador.intervaloMovimiento = VELOCIDAD_PATIN_MS;
        break;

      case 'petardo':
        MAX_BOMBAS = 2;
        break;
    }

    this.activado = true;
  }
}

class Brick extends Entity {
  constructor(board, emoji, row, col) {
    super(board, emoji);
    this.row = row;
    this.col = col;
    this.destruido = false;
  }

  destruir() {
    if (this.destruido) return;

    if (this.board.read(this.row, this.col) === this) {
      this.board.clear(this.row, this.col);
      contador++;
    }

    this.destruido = true;
  }
}

class Secret extends Brick {
  constructor(board, display, row, col, recompensa) {
    super(board, display, row, col);
    this.recompensa = recompensa;
  }

  destruir() {
    if (this.destruido) return false;

    if (this.board.read(this.row, this.col) !== this) {
      this.destruido = true;
      return false;
    }

    this.board.fill(this.row, this.col, this.recompensa);
    contador++;
    this.destruido = true;
    return true;
  }
}

class Bomba extends Entity {
  constructor(board, emoji, row, col) {
    super(board, emoji);
    this.row = row;
    this.col = col;
    this.tiempo = millis();
    this.explotada = false;
  }

  update() {
    if (!this.explotada && millis() - this.tiempo >= TIEMPO_BOMBA) {
      this.explotar();
    }
  }

  explotar() {
    if (this.explotada) return;

    this.explotada = true;
    this.board.clear(this.row, this.col);

    const celdasFuego = [[this.row, this.col]];

    const direcciones = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ];

    for (const [df, dc] of direcciones) {
      for (let i = 1; i <= ALCANCE_BOMBA; i++) {
        const fila = this.row + df * i;
        const col = this.col + dc * i;

        if (
          fila < 0 || fila >= FILAS ||
          col < 0 || col >= COLUMNAS
        ) {
          break;
        }

        const contenido = game.read(fila, col);

        // El fuego destruye el ladrillo alcanzado y no continúa detrás de él.
        if (contenido instanceof Brick) {
          celdasFuego.push([fila, col]);
          break;
        }

        // Muros, puertas y potenciadores detienen el fuego.
        if (contenido && !(contenido instanceof Personaje)) {
          break;
        }

        celdasFuego.push([fila, col]);
      }
    }

    const afectados = new Set();

    for (const [fila, col] of celdasFuego) {
      this.afectar(fila, col, afectados);
    }

    explosiones.push({
      celdas: celdasFuego,
      tiempo: millis()
    });

    const indice = bombas.indexOf(this);

    if (indice !== -1) {
      bombas.splice(indice, 1);
    }
  }

  afectar(fila, col, afectados) {
    const detectado = game.read(fila, col);

    if (detectado instanceof Brick) {
      detectado.destruir();
    }

    if (detectado instanceof Personaje && !afectados.has(detectado)) {
      afectados.add(detectado);
      detectado.recibirDanio();
    }

    const otraBomba = capaBombas.read(fila, col);

    if (otraBomba instanceof Bomba && otraBomba !== this) {
      otraBomba.explotar();
    }
  }
}

class Personaje extends Entity {
  constructor(board, emoji, row, col) {
    super(board, emoji);
    this.row = row;
    this.col = col;
    this.dirFila = 0;
    this.dirCol = 0;
    this.vida = 1;
  }

  _place(row, col) {
    this._fromRow = this.row;
    this._fromCol = this.col;
    this.row = row;
    this.col = col;
    this._moved = millis();
  }
}

class Jugador extends Personaje {
  constructor(board, imagenGato, row, col) {
    super(board, imagenGato, row, col);

    this.spriteCalavera = crearEmojiReducido('💀', 0.55);
    this.spriteNormal = imagenGato;
    this.vida = 3;
    this.reapareciendo = false;
    this.tiempoDanio = 0;
    this.intervaloMovimiento = VELOCIDAD_NORMAL_MS;
  }

  reaparecer() {
    if (!this.reapareciendo) return;

    if (millis() - this.tiempoDanio >= TIEMPO_CALAVERA) {
      const posicion = genCoordenadas();

      // Si no hay casillas disponibles, se conserva la posición actual.
      if (!posicion) {
        this.display = this.spriteNormal;
        this.reapareciendo = false;
        return;
      }

      const [nuevaFila, nuevaCol] = posicion;

      this.board.clear(this.row, this.col);
      this.board.fill(nuevaFila, nuevaCol, this);

      this._place(nuevaFila, nuevaCol);

      this.display = this.spriteNormal;
      this.reapareciendo = false;
    }
  }

  recibirDanio() {
    if (this.reapareciendo || this.vida <= 0) return;

    this.vida--;
    this.display = this.spriteCalavera;

    if (this.vida <= 0) {
      turn = '💀 GAME OVER';
      return;
    }

    this.reapareciendo = true;
    this.tiempoDanio = millis();
  }

  move(dirFila, dirCol) {
    if (this.reapareciendo || gameWon) return false;

    const row = this.row + dirFila;
    const col = this.col + dirCol;

    // Evita consultar casillas fuera del tablero.
    if (
      row < 0 || row >= FILAS ||
      col < 0 || col >= COLUMNAS
    ) {
      return false;
    }

    const destino = this.board.read(row, col);

    if (destino instanceof Enemigo) {
      this.recibirDanio();
      return false;
    }

    if (destino instanceof PowerUp) {
      destino.activar(this);

      this.board.fill(row, col, this);
      this.board.clear(this.row, this.col);

      this._place(row, col);
      return true;
    }

    if (destino instanceof Door) {
      this.board.fill(row, col, this);
      this.board.clear(this.row, this.col);

      this._place(row, col);
      completarNivel();

      return true;
    }

    if (!esCeldaLibre(row, col)) {
      return false;
    }

    this.board.fill(row, col, this);
    this.board.clear(this.row, this.col);

    this._place(row, col);
    return true;
  }

  locate() {
    return [this.row, this.col];
  }
}

class Enemigo extends Personaje {
  constructor(board, emoji, row, col) {
    super(board, emoji, row, col);
    this.vida = 1;
  }

  move() {
    if (this.vida <= 0 || estadoPantalla !== 'juego') {
      return false;
    }

    let row = this.row + this.dirFila;
    let col = this.col + this.dirCol;

    if (
      row >= 0 && row < FILAS &&
      col >= 0 && col < COLUMNAS
    ) {
      let destino = this.board.read(row, col);

      if (destino instanceof Jugador && !destino.reapareciendo) {
        destino.recibirDanio();
        return false;
      }
    }

    if (
      !esCeldaLibre(row, col) ||
      (this.dirFila === 0 && this.dirCol === 0)
    ) {
      [row, col, this.dirFila, this.dirCol] =
        genDireccion(this.row, this.col);
    }

    if (
      row >= 0 && row < FILAS &&
      col >= 0 && col < COLUMNAS
    ) {
      const destino = this.board.read(row, col);

      if (destino instanceof Jugador && !destino.reapareciendo) {
        destino.recibirDanio();
        return false;
      }
    }

    if (!esCeldaLibre(row, col)) {
      return false;
    }

    this.board.fill(row, col, this);
    this.board.clear(this.row, this.col);

    this._place(row, col);
    return true;
  }

  recibirDanio() {
    this.vida--;

    if (this.vida <= 0) {
      this.board.clear(this.row, this.col);
    }
  }
}

// ============================================================
// CARGA DE IMÁGENES E INICIALIZACIÓN
// ============================================================

async function cargarImagen(ruta) {
  try {
    return await loadImage(ruta);
  } catch (error) {
    console.error(`No se pudo cargar la imagen: ${ruta}`, error);
    return null;
  }
}

async function setup() {
  createCanvas(BOARD_W, MENU_H);
  textAlign(CENTER, CENTER);

  [imgGato, imgBloque, imgLadrillo] = await Promise.all([
    cargarImagen('./Jugador2Frontal.png'),
    cargarImagen('./bloque.png'),
    cargarImagen('./ladrillos3.png')
  ]);

  frameRate(60);
  estadoPantalla = 'menu';
  loop();
}

// ============================================================
// GENERACIÓN DE UNA RONDA / NIVEL
// ============================================================

function newRound() {
  // Se conservan vidas y velocidad al pasar de nivel.
  const vidasConservadas = gato ? gato.vida : 3;

  const velocidadConservada = gato
    ? gato.intervaloMovimiento
    : VELOCIDAD_NORMAL_MS;

  gameWon = false;
  enemigos = [];
  bombas = [];
  explosiones = [];
  papa = null;
  contador = 0;
  turn = '';
  finalTime = false;

  inicioPartida = millis();
  tiempoRestante = DURACION_PARTIDA;
  ultimoMovimientoJugador = 0;

  Quadrille.cellLength = BOARD_W / COLUMNAS;

  capaBombas = createQuadrille(COLUMNAS, FILAS);
  game = createQuadrille(COLUMNAS, FILAS);

  // Construcción de muros y pilares.
  for (let i = 0; i < COLUMNAS; i++) {
    const muro = new Entity(game, imgBloque);

    for (let j = 0; j < FILAS; j++) {
      game.fill(j, 0, muro);
      game.fill(j, COLUMNAS - 1, muro);

      if (i % 2 === 0 && j % 2 === 0) {
        game.fill(j, i, muro);
      }
    }

    game.fill(0, i, muro);
    game.fill(FILAS - 1, i, muro);
  }

  // Crear al jugador en la esquina superior izquierda.
  gato = new Jugador(game, imgGato, 1, 1);

  gato.vida = vidasConservadas;
  gato.intervaloMovimiento = velocidadConservada;

  game.fill(1, 1, gato);

  // Preparar posiciones posibles para los ladrillos.
  // Se mantiene la regla original: fila > 2 y columna > 2.
  const posicionesLadrillos = [];

  for (let fila = 3; fila < FILAS - 1; fila++) {
    for (let col = 3; col < COLUMNAS - 1; col++) {
      if (esCeldaLibre(fila, col)) {
        posicionesLadrillos.push([fila, col]);
      }
    }
  }

  // Mezclar las posiciones para distribuir los ladrillos al azar.
  for (let i = posicionesLadrillos.length - 1; i > 0; i--) {
    const j = Math.floor(random(i + 1));

    [posicionesLadrillos[i], posicionesLadrillos[j]] =
      [posicionesLadrillos[j], posicionesLadrillos[i]];
  }

  const cantidadLadrillos = Math.min(
    NUM_LADRILLOS,
    posicionesLadrillos.length
  );

  const tiposPowerUp = ['flama', 'patin', 'petardo'];
  const tipoPowerUp = random(tiposPowerUp);

  const indicePowerUp = cantidadLadrillos > 0
    ? Math.floor(random(cantidadLadrillos))
    : -1;

  let indicePuerta = -1;

  if (cantidadLadrillos > 1) {
    indicePuerta = Math.floor(random(cantidadLadrillos - 1));

    if (indicePuerta >= indicePowerUp) {
      indicePuerta++;
    }
  }

  // Crear ladrillos normales, secreto con poder y secreto con puerta.
  for (let k = 0; k < cantidadLadrillos; k++) {
    const [fila, col] = posicionesLadrillos[k];
    let ladrillo;

    if (k === indicePowerUp) {
      const recompensa = new PowerUp(
        game,
        tipoPowerUp,
        fila,
        col
      );

      ladrillo = new Secret(
        game,
        imgLadrillo,
        fila,
        col,
        recompensa
      );

    } else if (k === indicePuerta) {
      const recompensa = new Door(game, fila, col);

      ladrillo = new Secret(
        game,
        imgLadrillo,
        fila,
        col,
        recompensa
      );

    } else {
      ladrillo = new Brick(
        game,
        imgLadrillo,
        fila,
        col
      );
    }

    game.fill(fila, col, ladrillo);
  }

  // Crear tantos enemigos como indique el nivel actual.
  for (let i = 0; i < nivelActual; i++) {
    const posicion = genCoordenadasEnemigo();

    if (!posicion) {
      console.warn('No hay posiciones libres para crear otro enemigo.');
      break;
    }

    const [filaEnemigo, colEnemigo] = posicion;

    const enemigo = new Enemigo(
      game,
      '👾',
      filaEnemigo,
      colEnemigo
    );

    enemigos.push(enemigo);
    game.fill(filaEnemigo, colEnemigo, enemigo);
  }
}

// Devuelve una casilla vacía o null si no hay ninguna disponible.
function genCoordenadas(minFila = 1, minCol = 1) {
  if (!game || !capaBombas) return null;

  const libres = [];

  for (let fila = Math.max(1, minFila); fila < FILAS - 1; fila++) {
    for (let col = Math.max(1, minCol); col < COLUMNAS - 1; col++) {
      if (esCeldaLibre(fila, col)) {
        libres.push([fila, col]);
      }
    }
  }

  if (libres.length === 0) return null;

  return libres[Math.floor(random(libres.length))];
}

// Intenta ubicar a los enemigos al menos a cuatro pasos del jugador.
function genCoordenadasEnemigo() {
  const libresSeguras = [];

  for (let fila = 1; fila < FILAS - 1; fila++) {
    for (let col = 1; col < COLUMNAS - 1; col++) {
      const distancia =
        Math.abs(fila - gato.row) + Math.abs(col - gato.col);

      if (esCeldaLibre(fila, col) && distancia >= 4) {
        libresSeguras.push([fila, col]);
      }
    }
  }

  if (libresSeguras.length > 0) {
    return libresSeguras[
      Math.floor(random(libresSeguras.length))
    ];
  }

  // Si no quedan posiciones con distancia segura, utiliza cualquier casilla libre.
  return genCoordenadas();
}

function genDireccion(fila, col) {
  const posibles = [
    [fila - 1, col, -1, 0],
    [fila + 1, col, 1, 0],
    [fila, col - 1, 0, -1],
    [fila, col + 1, 0, 1]
  ];

  const movimientosLibres = posibles.filter(([fila2, col2]) => {
    return (
      fila2 >= 0 && fila2 < FILAS &&
      col2 >= 0 && col2 < COLUMNAS &&
      esCeldaLibre(fila2, col2)
    );
  });

  if (movimientosLibres.length === 0) {
    return [fila, col, 0, 0];
  }

  return movimientosLibres[
    Math.floor(random(movimientosLibres.length))
  ];
}

function esCeldaLibre(row, col) {
  if (!game || !capaBombas) return false;

  if (
    row < 0 || row >= FILAS ||
    col < 0 || col >= COLUMNAS
  ) {
    return false;
  }

  return game.isEmpty(row, col) && capaBombas.isEmpty(row, col);
}

// ============================================================
// TEMPORIZADOR, EMOJIS Y EFECTOS
// ============================================================

function actualizarTemporizador() {
  if (finalTime) return;

  const segundosTranscurridos = Math.floor(
    (millis() - inicioPartida) / 1000
  );

  tiempoRestante = Math.max(
    0,
    DURACION_PARTIDA - segundosTranscurridos
  );

  if (tiempoRestante === 0) {
    finalTime = true;
  }
}

function crearEmojiReducido(emoji, escala = 0.55) {
  const tam = Math.ceil(Quadrille.cellLength);
  const pg = createGraphics(tam, tam);

  pg.textAlign(CENTER, CENTER);
  pg.textSize(tam * escala);
  pg.text(emoji, tam / 2, tam / 2);

  const img = pg.get();
  pg.remove();

  return img;
}

function dibujarExplosiones() {
  for (const explosion of explosiones) {
    for (const [fila, col] of explosion.celdas) {
      push();

      textAlign(CENTER, CENTER);
      textSize(Quadrille.cellLength * 0.7);

      text(
        '🔥',
        col * Quadrille.cellLength + Quadrille.cellLength / 2,
        fila * Quadrille.cellLength + HUD_H + Quadrille.cellLength / 2
      );

      pop();
    }
  }

  explosiones = explosiones.filter(
    explosion => millis() - explosion.tiempo < TIEMPO_FUEGO
  );
}

// ============================================================
// PROGRESIÓN DE LOS TRES NIVELES
// ============================================================

function completarNivel() {
  if (estadoPantalla !== 'juego' || gameWon) return;

  gameWon = true;
  bombas = [];
  explosiones = [];

  if (nivelActual < TOTAL_NIVELES) {
    nivelActual++;

    inicioTransicionNivel = millis();

    estadoPantalla = 'transicion';

  } else {
    estadoPantalla = 'final';
  }
}

function dibujarTransicionNivel() {
  background(0);

  push();

  fill(255);
  noStroke();

  textFont('monospace');
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  textSize(42);

  text(
    `NIVEL ${nivelActual}`,
    width / 2,
    height / 2
  );

  pop();
}

function dibujarPantallaFinal() {
  background(0);

  push();

  fill(255);
  noStroke();

  textFont('monospace');
  textStyle(BOLD);
  textAlign(CENTER, CENTER);

  textSize(34);

  text(
    '¡FELICIDADES!',
    width / 2,
    height * 0.34
  );

  textSize(19);

  text(
    'COMPLETASTE LOS 3 NIVELES',
    width / 2,
    height * 0.45
  );

  rectMode(CENTER);

  fill('#e63946');

  rect(
    width / 2,
    height * 0.66,
    250,
    54,
    8
  );

  fill(255);

  textSize(18);

  text(
    'VOLVER AL MENU',
    width / 2,
    height * 0.66
  );

  pop();
}

function volverAlMenu() {
  estadoPantalla = 'menu';

  opcionMenu = 0;
  mensajeMenu = '';
  nivelActual = 1;
  gameWon = false;

  gato = null;
  enemigos = [];
  bombas = [];
  explosiones = [];
  papa = null;

  game = null;
  capaBombas = null;

  ALCANCE_BOMBA = 2;
  MAX_BOMBAS = 1;

  turn = '';

  resizeCanvas(BOARD_W, MENU_H, true);
  loop();
}

// ============================================================
// MENÚ PRINCIPAL BOMBERMIAU
// ============================================================

function dibujarMenu() {
  background('#050505');

  push();

  const panelX = width * 0.055;
  const panelY = 16;
  const panelW = width * 0.89;
  const panelH = height * 0.66;

  rectMode(CORNER);

  fill('#b00018');
  stroke('#e2bf55');
  strokeWeight(7);

  rect(panelX, panelY, panelW, panelH);

  noFill();
  stroke('#fff0b5');
  strokeWeight(2);

  rect(
    panelX + 8,
    panelY + 8,
    panelW - 16,
    panelH - 16
  );

  textFont('monospace');
  textStyle(BOLD);
  textAlign(CENTER, CENTER);

  const tamanoTitulo = Math.min(width * 0.125, 86);
  const centroX = width / 2;

  const yBomber = panelY + panelH * 0.34;
  const yMiau = panelY + panelH * 0.70;

  textSize(tamanoTitulo);

  noStroke();
  fill('#090909');

  text(
    'BOMBER',
    centroX + 6,
    yBomber + 8
  );

  fill('#ffd34f');
  stroke('#a66d08');
  strokeWeight(3);

  text(
    'BOMBER',
    centroX,
    yBomber
  );

  textSize(tamanoTitulo * 1.08);

  noStroke();
  fill('#090909');

  text(
    'MIAU',
    centroX + 6,
    yMiau + 8
  );

  fill('#ffd34f');
  stroke('#a66d08');
  strokeWeight(3);

  text(
    'MIAU',
    centroX,
    yMiau
  );

  pop();

  // Opciones seleccionables con teclado o mouse.
  const yInicial = height * 0.77;
  const separacion = height * 0.075;

  push();

  textFont('monospace');
  textStyle(BOLD);
  textSize(25);
  textAlign(CENTER, CENTER);

  for (let i = 0; i < OPCIONES_MENU.length; i++) {
    const y = yInicial + i * separacion;

    if (i === opcionMenu) {
      noStroke();
      fill('#ffffff');

      triangle(
        width * 0.305, y - 12,
        width * 0.305, y + 12,
        width * 0.34, y
      );

      fill('#ffffff');

    } else {
      fill('#c9c9c9');
    }

    noStroke();

    text(
      OPCIONES_MENU[i],
      width * 0.56,
      y
    );
  }

  textStyle(NORMAL);
  textSize(12);

  fill(mensajeMenu ? '#ffd34f' : '#777777');

  const textoInferior =
    mensajeMenu || 'USA ↑ / ↓ Y ENTER PARA SELECCIONAR';

  text(
    textoInferior,
    width / 2,
    height - 12
  );

  pop();
}

function activarOpcionMenu() {
  if (opcionMenu === 0) {
    iniciarCampana();
    return;
  }

  mensajeMenu = 'MODO EN DESARROLLO';
}

function iniciarCampana() {
  nivelActual = 1;

  ALCANCE_BOMBA = 2;
  MAX_BOMBAS = 1;

  gato = null;
  mensajeMenu = '';

  estadoPantalla = 'juego';

  resizeCanvas(
    BOARD_W,
    BOARD_H + HUD_H,
    true
  );

  newRound();
  loop();
}

// ============================================================
// DIBUJO PRINCIPAL Y ACTUALIZACIÓN DEL JUEGO
// ============================================================

function draw() {

  // Pantalla del menú principal.
  if (estadoPantalla === 'menu') {
    dibujarMenu();
    return;
  }

  // Pantalla negra de transición durante 1,5 segundos.
  if (estadoPantalla === 'transicion') {

    dibujarTransicionNivel();

    if (
      millis() - inicioTransicionNivel >=
      TIEMPO_TRANSICION_NIVEL
    ) {
      estadoPantalla = 'juego';
      newRound();
    }

    return;
  }

  // Pantalla final después de completar el nivel 3.
  if (estadoPantalla === 'final') {
    dibujarPantallaFinal();
    return;
  }

  // Pantalla de Game Over.
  if (estadoPantalla === 'gameover') {
    Perder();
    return;
  }

  if (
    estadoPantalla !== 'juego' ||
    !gato ||
    !game ||
    !capaBombas
  ) {
    return;
  }

  background(COLOR);

  actualizarTemporizador();

  if (finalTime) {
    turn = '⏰ TIEMPO AGOTADO';
    estadoPantalla = 'gameover';
    Perder();
    return;
  }

  if (gato.vida > 0) {

    gato.reaparecer();

    // Todos los enemigos se mueven en el mismo ciclo.
    if (frameCount % 10 === 0) {

      for (const enemigo of enemigos) {

        if (enemigo.vida > 0) {
          enemigo.move();
        }
      }
    }

    // Actualizar las bombas sin modificar el arreglo mientras se recorre.
    for (const bomba of [...bombas]) {
      bomba.update();
    }
  }

  // Si el jugador pierde su última vida, mostrar Game Over.
  if (gato.vida <= 0) {
    estadoPantalla = 'gameover';
    Perder();
    return;
  }

  // Capa 1: bombas.
  drawQuadrille(capaBombas, {
    y: HUD_H,
    outline: COLOR,
    outlineWeight: 2
  });

  // Capa 2: llamas de las explosiones.
  dibujarExplosiones();

  // Capa 3: muros, ladrillos, jugador y enemigos.
  drawQuadrille(game, {
    y: HUD_H,
    outline: 'rgba(0, 0, 0, 0)',
    outlineWeight: 0
  });

  // Movimiento del jugador.
  const direccion = direccionPresionada();

  if (direccion && !gato.reapareciendo && !gameWon) {

    const intervalo =
      gato.intervaloMovimiento ?? VELOCIDAD_NORMAL_MS;

    const ahora = millis();

    if (ahora - ultimoMovimientoJugador >= intervalo) {

      gato.move(
        direccion[0],
        direccion[1]
      );

      ultimoMovimientoJugador = ahora;
    }
  }

  // Si el jugador entró por una puerta, la transición se dibujará
  // en el siguiente frame.
  if (estadoPantalla !== 'juego') return;

  status();
}

// ============================================================
// HUD
// ============================================================

function status() {
  push();

  noStroke();
  fill('#dcdcee');

  rect(0, 0, width, HUD_H);

  fill('#123047');
  textFont('monospace');
  textSize(13);
  textAlign(CENTER, CENTER);

  const textoEstado = gato && gato.vida > 0
    ? '❤️'.repeat(gato.vida)
    : turn;

  text(
    textoEstado,
    width * 0.16,
    HUD_H / 2
  );

  text(
    `Bloques: ${contador}`,
    width * 0.51,
    HUD_H / 2
  );

  text(
    `TIME ${tiempoRestante}`,
    width * 0.84,
    HUD_H / 2
  );

  pop();
}

// ============================================================
// CONTROLES DE MOUSE Y TECLADO
// ============================================================

function mousePressed() {

  if (estadoPantalla === 'menu') {

    const yInicial = height * 0.77;
    const separacion = height * 0.075;

    for (let i = 0; i < OPCIONES_MENU.length; i++) {

      const y = yInicial + i * separacion;

      if (
        mouseX >= width * 0.25 &&
        mouseX <= width * 0.85 &&
        mouseY >= y - 18 &&
        mouseY <= y + 18
      ) {
        opcionMenu = i;
        activarOpcionMenu();
        return;
      }
    }

    return;
  }

  if (estadoPantalla === 'gameover') {
    ResetBoton();
    return;
  }

  if (estadoPantalla === 'final') {

    const bx = width / 2;
    const by = height * 0.66;

    if (
      mouseX >= bx - 125 &&
      mouseX <= bx + 125 &&
      mouseY >= by - 27 &&
      mouseY <= by + 27
    ) {
      volverAlMenu();
    }
  }
}

function keyPressed() {

  // Controles del menú.
  if (estadoPantalla === 'menu') {

    if (
      keyCode === UP_ARROW ||
      key === 'w' ||
      key === 'W'
    ) {
      opcionMenu =
        (opcionMenu - 1 + OPCIONES_MENU.length) %
        OPCIONES_MENU.length;

      mensajeMenu = '';
      return false;
    }

    if (
      keyCode === DOWN_ARROW ||
      key === 's' ||
      key === 'S'
    ) {
      opcionMenu =
        (opcionMenu + 1) % OPCIONES_MENU.length;

      mensajeMenu = '';
      return false;
    }

    if (keyCode === ENTER || key === ' ') {
      activarOpcionMenu();
      return false;
    }

    return false;
  }

  // Regresar al menú al finalizar la campaña.
  if (estadoPantalla === 'final') {

    if (keyCode === ENTER || key === ' ') {
      volverAlMenu();
      return false;
    }

    return false;
  }

  // Reiniciar la campaña después de Game Over.
  if (estadoPantalla === 'gameover') {

    if (keyCode === ENTER || key === ' ') {
      reiniciarCampana();
      return false;
    }

    return false;
  }

  // Durante la transición no se reciben controles de juego.
  if (estadoPantalla !== 'juego') {
    return false;
  }

  if (
    !gato ||
    gato.vida <= 0 ||
    gato.reapareciendo ||
    gameWon
  ) {
    return false;
  }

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

  // Evita que las flechas o WASD desplacen la página del navegador.
  if (
    keyCode === UP_ARROW ||
    keyCode === DOWN_ARROW ||
    keyCode === LEFT_ARROW ||
    keyCode === RIGHT_ARROW ||
    key === 'w' || key === 'W' ||
    key === 'a' || key === 'A' ||
    key === 's' || key === 'S' ||
    key === 'd' || key === 'D'
  ) {
    return false;
  }
}

function direccionPresionada() {

  if (keyIsDown(UP_ARROW) || keyIsDown(87)) {
    return [-1, 0];
  }

  if (keyIsDown(DOWN_ARROW) || keyIsDown(83)) {
    return [1, 0];
  }

  if (keyIsDown(LEFT_ARROW) || keyIsDown(65)) {
    return [0, -1];
  }

  if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) {
    return [0, 1];
  }

  return null;
}

// ============================================================
// GAME OVER Y REINICIO
// ============================================================

function Perder() {

  push();

  noStroke();

  fill(0, 185);
  rect(0, HUD_H, width, BOARD_H);

  fill(255);

  textFont('monospace');
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  textSize(36);

  text(
    'GAME OVER',
    width / 2,
    HUD_H + BOARD_H / 2 - 40
  );

  rectMode(CENTER);

  fill('#e63946');

  rect(
    width / 2,
    HUD_H + BOARD_H / 2 + 25,
    190,
    50,
    8
  );

  fill(255);
  textSize(18);

  text(
    'REINICIAR',
    width / 2,
    HUD_H + BOARD_H / 2 + 25
  );

  pop();
}

function reiniciarCampana() {

  nivelActual = 1;

  ALCANCE_BOMBA = 2;
  MAX_BOMBAS = 1;

  gato = null;

  estadoPantalla = 'juego';
  turn = '';

  resizeCanvas(
    BOARD_W,
    BOARD_H + HUD_H,
    true
  );

  newRound();
  loop();
}

function ResetBoton() {

  const bx = width / 2;
  const by = HUD_H + BOARD_H / 2 + 25;

  if (
    mouseX >= bx - 95 &&
    mouseX <= bx + 95 &&
    mouseY >= by - 25 &&
    mouseY <= by + 25
  ) {
    reiniciarCampana();
  }
}
