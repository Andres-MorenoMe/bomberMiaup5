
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
let ancho = 15;  //ancho del tablero  
let largo = 13;//largo del tablero
let turn ='';
let contador=0;

class Entity {
  constructor(board, emoji) {
    this.board = board;
    this.display = emoji;
  }
}
class Enemy extends Entity {
  constructor(board, emoji, row,col) {
    super(board, emoji);
    this.row=row;
    this.col=col;}
     move(row, col) {
    if (!this.board.isValid(row, col) || !this.board.isEmpty(row, col)) {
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

 

 

function setup() {
  createCanvas(BOARD_W, BOARD_H + 40);
  textAlign(CENTER, CENTER);
  newRound();
}

// A fresh board at a fresh size. Nothing else has to change with it.
function newRound() {

  Quadrille.cellLength = 32;    // scale the cells to fit the canvas
  game = createQuadrille(ancho, largo);

  // Muros horizontales (recorren el ancho: 0 a 14)
  for (let i = 0; i < ancho; i++) {
    const muro1 =new Entity(game, '🧱');
    game.fill(0, i, muro1);
    game.fill(12, i, muro1);
  }
   // Muro vertical (recorre el largo: 0 a 12)
  for (let j = 0; j < largo; j++) {
    const muro2= new Entity(game, '🧱')
    game.fill(j, 0,muro2);
    game.fill(j, 14,muro2);
  }
 
}
function genCoordenadas(){
   let fila, col;
  
    fila = int(random(1,15));
    col = int(random(1, 13));
    return [fila, col];
  
}
function draw() {
  background('#faf7f0');
  drawQuadrille(game, { outline: '#cbbf9e', outlineWeight: 2 });
  let arow,acol=genCoordenadas()
  const globe= new Enemy(game, '👾',arow,acol)
  game.fill(arow, acol,globe);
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
    direccion = "UP";
  } else if (keyCode === DOWN_ARROW || key === 'ArrowDown' || key === 's' || key === 'S') {
    direccion = "DOWN";
  } else if (keyCode === LEFT_ARROW || key === 'ArrowLeft' || key === 'a' || key === 'A') {
    direccion = "LEFT";
  } else if (keyCode === RIGHT_ARROW || key === 'ArrowRight' || key === 'd' || key === 'D') {
    direccion = "RIGHT";
  }

  if (direccion) {
    //mover(direccion);
    return false;
  }
}
