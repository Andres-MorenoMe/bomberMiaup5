'use strict';

// n×n turn-taking on ONE board.
//
// Player 1 plays 'X', player 2 plays 'O'. One grid holds both, so a cell's value
// is the only record of who put it there — a record nothing in this sketch
// reads yet. Reading it is a mechanic, and it gets a chapter of its own.
const n=1.3;
const FILAS = 11;     // filas del tablero (alto)
const COLUMNAS = 16;  // columnas del tablero (ancho)
const celda =32;
const BOARD_W = celda*COLUMNAS*n;
const BOARD_H = celda*FILAS*n;// board side, in pixels
const HUD_H = 40;//Head Up Display
// two players, two marks

let game;
let capaBombas;
let gato;
let globo;
let papa;
let turn ='';
let contador=0;

let bombas = [];
let explosiones = [];
let teclasPresionadas = [];

const TIEMPO_BOMBA = 180;
const ALCANCE_BOMBA = 2;
const TIEMPO_FUEGO = 18;
const MAX_BOMBAS = 3;

let velocidadGato = 8;
let velocidadEnemigo = 25;

class Entity {
  constructor(board, emoji) {
    this.board = board;
    this.display = emoji;
  }
}

class Bomba extends Entity {
  constructor(board, emoji, row, col) {
    super(board, emoji);
    this.row = row;
    this.col = col;
    this.tiempo = frameCount;
    this.explotada = false;
  }

  update() {
    if (frameCount - this.tiempo >= TIEMPO_BOMBA) {
      this.explotar();
    }
  }

  explotar() {
    if (this.explotada) return;

    this.explotada = true;

    this.board.clear(this.row, this.col);

    let celdasFuego = [[this.row, this.col]];

    this.afectar(this.row, this.col);

    const direcciones = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ];

    for (let [df, dc] of direcciones) {
      for (let i = 1; i <= ALCANCE_BOMBA; i++) {
        let fila = this.row + df * i;
        let col = this.col + dc * i;

        let contenido = game.read(fila, col);

        if (contenido &&
            !(contenido instanceof Jugador) &&
            !(contenido instanceof Enemigo)) {
          break;
        }

        celdasFuego.push([fila, col]);

        this.afectar(fila, col);
      }
    }

    explosiones.push({
      celdas: celdasFuego,
      tiempo: frameCount
    });

    let indice = bombas.indexOf(this);

    if (indice !== -1) {
      bombas.splice(indice, 1);
    }
  }

  afectar(fila, col) {
    let personaje = game.read(fila, col);

    if (personaje instanceof Jugador ||
        personaje instanceof Enemigo) {
      personaje.recibirDanio();
    }

    let otraBomba = capaBombas.read(fila, col);

    if (otraBomba instanceof Bomba && otraBomba !== this) {
      otraBomba.explotar();
    }
  }
}

class Personaje extends Entity {
  constructor(board, emoji, row,col) {
    super(board, emoji);
    this.row=row;
    this.col=col;
    this.dirFila = 0;
    this.dirCol = 0;
    this.vida=1;//todavia no la implemento
  }

  move() {
    let row = this.row + this.dirFila;
    let col = this.col + this.dirCol;

    // Si la celda al frente es el Jugador, lo ataca antes de cambiar de rumbo
    let destino = this.board.read(row, col);
    if (destino instanceof Jugador) {
      destino.recibirDanio();
      return false;
    }

    if (!esCeldaLibre(row, col) || (this.dirFila == 0 && this.dirCol == 0)) {
      [row, col, this.dirFila, this.dirCol] = genDireccion(this.row, this.col);
    }

    // Verifica de nuevo por si al girar apuntó directo al jugador
    destino = this.board.read(row, col);
    if (destino instanceof Jugador) {
      destino.recibirDanio();
      return false;
    }

    if (!esCeldaLibre(row, col)) {
      return false;
    }

    this.board.fill(row, col, this);
    this.board.clear(this.row, this.col);
    this._place(row, col);
    return true;
  }

  _place(row, col) {
    this._fromRow = this.row;
    this._fromCol = this.col;
    this.row = row;
    this.col = col;
    this._moved = frameCount;
  }
}

class Jugador extends Personaje {
  constructor(board, emoji, row,col) {
    super(board, crearEmojiReducido(emoji, 0.55), row, col);
    this.vida = 3;
  }

  recibirDanio() {
    this.vida--;

    if (this.vida <= 0) {
      turn = '💀 Game Over - Sin vidas';
      noLoop();
      return;
    }

    // Reubica al jugador en una celda vacía segura tras perder una vida
    this.board.clear(this.row, this.col);
    const [nuevaFila, nuevaCol] = genCoordenadas();
    this.board.fill(nuevaFila, nuevaCol, this);
    this._place(nuevaFila, nuevaCol);
  }

  move(dirFila, dirCol) {
    const row = this.row + dirFila;
    const col = this.col + dirCol;
    const destino = this.board.read(row, col);

    // Si el jugador intenta caminar hacia donde está un enemigo
    if (destino instanceof Personaje && !(destino instanceof Jugador)) {
      destino.recibirDanio();
      return false;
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
    let row = this.row;
    let col = this.col;
    return [row,col];
  }
}

class Enemigo extends Personaje {
  constructor(board, emoji, row, col) {
    super(board, emoji, row, col);
    this.vida = 1;
  }

  recibirDanio() {
    this.vida--;

    if (this.vida <= 0) {
      this.board.clear(this.row, this.col);
    }
  }
}

function setup() {
  createCanvas(BOARD_W, BOARD_H + 40);
  textAlign(CENTER, CENTER);
  newRound();
}

// A fresh board at a fresh size. Nothing else has to change with it.
function newRound() {

  Quadrille.cellLength = (BOARD_W/COLUMNAS);    // scale the cells to fit the canvas
  capaBombas = createQuadrille(COLUMNAS, FILAS);
  game = createQuadrille(COLUMNAS, FILAS);

  bombas = [];
  explosiones = [];

  // Muros horizontales (recorren las columnas: 0 a 14)
  for (let i = 0; i < COLUMNAS; i++) {
    const muro1 =new Entity(game, '⬜');
    game.fill(0, i, muro1);
    game.fill(FILAS-1, i, muro1);
  }

  // Muro vertical (recorre las filas: 0 a 12)
  for (let j = 0; j < FILAS; j++) {
    const muro2= new Entity(game, '⬜')
    game.fill(j, 0,muro2);
    game.fill(j, COLUMNAS-1, muro2);
  }

  let [jfila, jcol] = genCoordenadas();
  gato = new Jugador(game, '🐱', 1, 1);
  game.fill(1, 1, gato);

  let [afila, acol]=genCoordenadas()
  globo = new Enemigo(game, '👾', afila, acol);
  game.fill(afila, acol,globo);
}

function genCoordenadas() {
  let fila, col;

  while(true) {
    fila = int(random(1,FILAS-1));//coordenadas del interior 1-11
    col = int(random(1, COLUMNAS-1));// 1-13

    if(esCeldaLibre(fila, col))
      return [fila, col];
  }
}

function genDireccion(fila, col) {

  const posibles = [
    [fila - 1, col, -1, 0], // arriba
    [fila + 1, col,  1, 0], // abajo
    [fila, col - 1,  0, -1], // izquierda
    [fila, col + 1,  0, 1]  // derecha
  ];

  let intentos = 0;

  while (intentos < 20) {
    let iCombinacion = int(random(0, 4));
    const [fila2, col2,dirFila,dirCol] = posibles[iCombinacion];

    if (esCeldaLibre(fila2, col2)) {
      return [fila2, col2,dirFila,dirCol];
    }

    intentos++;
  }

  return [fila, col,0,0]; // Si está encerrado, se queda en su misma celda la direccion se queda en 0
}

function crearEmojiReducido(emoji, escala = 0.55) {
  const tam = ceil(Quadrille.cellLength);
  const pg = createGraphics(tam, tam);
  pg.textAlign(CENTER, CENTER);
  pg.textSize(tam * escala);
  pg.text(emoji, tam / 2, tam / 2);
  const img = pg.get();
  pg.remove();
  return img;
}

function esCeldaLibre(row, col) {
  return game.isEmpty(row, col) && capaBombas.isEmpty(row, col);
}

function draw() {
  background('#faf7f0');

  if (globo.vida > 0 && frameCount % velocidadEnemigo === 0) {
    globo.move();
  }

  if (frameCount % velocidadGato === 0) {
    let direccion = [0, 0];

    if (keyIsDown(UP_ARROW) || teclasPresionadas.includes('w')) {
      direccion = [-1, 0];
    }
    else if (keyIsDown(DOWN_ARROW) || teclasPresionadas.includes('s')) {
      direccion = [1, 0];
    }
    else if (keyIsDown(LEFT_ARROW) || teclasPresionadas.includes('a')) {
      direccion = [0, -1];
    }
    else if (keyIsDown(RIGHT_ARROW) || teclasPresionadas.includes('d')) {
      direccion = [0, 1];
    }

    if (direccion[0] !== 0 || direccion[1] !== 0) {
      gato.move(direccion[0], direccion[1]);
    }
  }

  for (let bomba of [...bombas]) {
    bomba.update();
  }

  drawQuadrille(capaBombas, { y: HUD_H, outline: '#cbbf9e', outlineWeight: 2 });
  drawQuadrille(game, { y: HUD_H, outline: 'rgba(0, 0, 0, 0)', outlineWeight: 0 });

  dibujarExplosiones();

  status();
}

function dibujarExplosiones() {
  for (let explosion of explosiones) {
    for (let [fila, col] of explosion.celdas) {
      push();
      textAlign(CENTER, CENTER);
      textSize(30);

      text(
        '🔥',
        col * Quadrille.cellLength + Quadrille.cellLength / 2,
        fila * Quadrille.cellLength + HUD_H + Quadrille.cellLength / 2
      );

      pop();
    }
  }

  explosiones = explosiones.filter(
    explosion => frameCount - explosion.tiempo < TIEMPO_FUEGO
  );
}

// The board answers the question, so the status line just reads it off.
function status() {
  push();
  noStroke();
  fill('#6b705c');
  textSize(14);

  const textoEstado = gato && gato.vida > 0
    ? `Vidas: ${'❤️'.repeat(gato.vida)}`
    : turn;

  text(textoEstado, width / 2, HUD_H / 2);

  pop();
}

function mousePressed() {

}

function keyPressed() {

  if (!teclasPresionadas.includes(key.toLowerCase())) {
    teclasPresionadas.push(key.toLowerCase());
  }

  if (key === ' ') {
    if (bombas.length < MAX_BOMBAS) {
      const [row, col] = gato.locate();

      if (capaBombas.isEmpty(row, col)) {
        papa = new Bomba(capaBombas, '💣', row, col);
        capaBombas.fill(row, col, papa);
        bombas.push(papa);
      }
    }

    return false;
  }
}

function keyReleased() {
  teclasPresionadas = teclasPresionadas.filter(
    tecla => tecla !== key.toLowerCase()
  );
}
