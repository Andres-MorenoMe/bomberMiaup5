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

let game;                              // the one and only board
let capaBombas;
let gato
let globo;
let papa;
let turn ='';
let contador=0;

class Entity {
  constructor(board, emoji) {
    this.board = board;
    this.display = emoji;
  }
}
class Bomba extends Entity{
   constructor(board, emoji, row,col) {
    super(board, emoji);
    this.row=row;
    this.col=col;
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
      noLoop(); // Detiene el juego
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
      this.recibirDanio();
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
   locate(){
    let row = this.row;
    let col = this.col;
    return[row,col];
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
    game.fill(j, COLUMNAS-1,muro2);
  }
  let [jfila, jcol] = genCoordenadas();
gato = new Jugador(game, '🐱', 1, 1);
game.fill(1, 1, gato);

 let [afila, acol]=genCoordenadas()
  globo= new Personaje(game, '👾',afila,acol)
  game.fill(afila, acol,globo);
}
function genCoordenadas(){
   let fila, col;
    while(true){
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
  if (frameCount % 10 === 0) {
    globo.move();
  }
  
  drawQuadrille(capaBombas, { y: HUD_H, outline: '#cbbf9e', outlineWeight: 2 });
  drawQuadrille(game, { y: HUD_H, outline: 'rgba(0, 0, 0, 0)', outlineWeight: 0 });
  
  status();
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
  text(textoEstado, width /2, HUD_H / 2);
  pop();
}

function mousePressed() {
   
}



function keyPressed() {
  let direccion;
  if (key === ' ') {
    const [row, col] = gato.locate();
    if (capaBombas.isEmpty(row, col)) {
      papa = new Bomba(capaBombas, '💣', row, col);
      capaBombas.fill(row, col, papa);
      }
      return false;
  }
  else if (keyCode === UP_ARROW || key === 'ArrowUp' || key === 'w' || key === 'W') {
    direccion = [-1, 0];
  } else if (keyCode === DOWN_ARROW || key === 'ArrowDown' || key === 's' || key === 'S') {
    direccion = [1, 0];
  } else if (keyCode === LEFT_ARROW || key === 'ArrowLeft' || key === 'a' || key === 'A') {
    direccion = [0, -1];
  } else if (keyCode === RIGHT_ARROW || key === 'ArrowRight' || key === 'd' || key === 'D') {
    direccion = [0, 1];
  }

  if (direccion && gato) {
  const [dirFila, dirCol] = direccion;
  gato.move(dirFila, dirCol);
  return false;
}
}
