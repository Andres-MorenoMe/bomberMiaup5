'use strict';

// n×n turn-taking on ONE board.
//
// Player 1 plays 'X', player 2 plays 'O'. One grid holds both, so a cell's value
// is the only record of who put it there — a record nothing in this sketch
// reads yet. Reading it is a mechanic, and it gets a chapter of its own.

const BOARD_W = 480;
const BOARD_H = 416;// board side, in pixels
// two players, two marks

let game;                              // the one and only board
let jugador;
let globo;
const FILAS = 13;     // filas del tablero (alto)
const COLUMNAS = 15;  // columnas del tablero (ancho)
let turn ='';
let contador=0;

class Entity {
  constructor(board, emoji) {
    this.board = board;
    this.display = emoji;
  }
}
class Personaje extends Entity {
  constructor(board, emoji, row,col) {
    super(board, emoji);
    this.row=row;
    this.col=col;
    this.dirFila = 0;
    this.dirCol = 0;
    this.vida=0;//todavia no la implemento
    }
  
     move() {

      let row = this.row + this.dirFila 
      let col = this.col + this.dirCol
      if(!this.board.isEmpty(row, col)||this.dirFila ==0&&this.dirCol ==0){
         [row, col, this.dirFila, this.dirCol] = genDireccion(this.row, this.col);
      }
         if ( !this.board.isEmpty(row,col))             {return false;}
      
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
    super(board, emoji, row, col);
    this.vida = 3;
    }
     move(dirFila, dirCol) {

      const row = this.row + dirFila; 
      const col = this.col + dirCol;

        // Si hay un muro u otro personaje, no se mueve
      if (!this.board.isEmpty(row, col)) {
        return false;
      }
  
      this.board.fill(row, col, this);
      this.board.clear(this.row, this.col);
      this._place(row, col);
      return true;
     }
}

 

 

function setup() {
  createCanvas(BOARD_W, BOARD_H + 40);
  textAlign(CENTER, CENTER);
  newRound();
}

// A fresh board at a fresh size. Nothing else has to change with it.
function newRound() {

  Quadrille.cellLength = 32;    // scale the cells to fit the canvas
  game = createQuadrille(COLUMNAS, FILAS);

  // Muros horizontales (recorren las columnas: 0 a 14)
  for (let i = 0; i < COLUMNAS; i++) {
    const muro1 =new Entity(game, '🧱');
    game.fill(0, i, muro1);
    game.fill(FILAS-1, i, muro1);
  }
   // Muro vertical (recorre las filas: 0 a 12)
  for (let j = 0; j < FILAS; j++) {
    const muro2= new Entity(game, '🧱')
    game.fill(j, 0,muro2);
    game.fill(j, COLUMNAS-1,muro2);
  }
  let [jfila, jcol] = genCoordenadas(); // O usa [1, 1] para esquina fija
jugador = new Jugador(game, '🐱', jfila, jcol);
game.fill(jfila, jcol, jugador);

 let [afila, acol]=genCoordenadas()
  globo= new Personaje(game, '👾',afila,acol)
  game.fill(afila, acol,globo);
}
function genCoordenadas(){
   let fila, col;
    while(true){
      fila = int(random(1,FILAS-1));//coordenadas del interior 1-11
      col = int(random(1, COLUMNAS-1));// 1-13
      if(game.isEmpty(fila, col))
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
    if (game.isEmpty(fila2, col2)) {
      return [fila2, col2,dirFila,dirCol];
    }
    intentos++;
  }
  return [fila, col,0,0]; // Si está encerrado, se queda en su misma celda la direccion se queda en 0
}
function draw() {
  background('#faf7f0');
  if (frameCount % 30 === 0) {
    globo.move();
  }
  
  drawQuadrille(game, { outline: '#cbbf9e', outlineWeight: 2 });
  
  status();
}

// The board answers the question, so the status line just reads it off.
function status() {
  push();
  noStroke();
  fill('#6b705c');
  textSize(14);
  text(turn, width / 2, BOARD_H + 20);
  
  
    
  pop();

}

function mousePressed() {
  
}



function keyPressed() {
  let direccion;

  if (keyCode === UP_ARROW || key === 'ArrowUp' || key === 'w' || key === 'W') {
    direccion = [-1, 0];
  } else if (keyCode === DOWN_ARROW || key === 'ArrowDown' || key === 's' || key === 'S') {
    direccion = [1, 0];
  } else if (keyCode === LEFT_ARROW || key === 'ArrowLeft' || key === 'a' || key === 'A') {
    direccion = [0, -1];
  } else if (keyCode === RIGHT_ARROW || key === 'ArrowRight' || key === 'd' || key === 'D') {
    direccion = [0, 1];
  }

  if (direccion && jugador) {
  const [dirFila, dirCol] = direccion;
  jugador.move(dirFila, dirCol);
  return false;
}
}
