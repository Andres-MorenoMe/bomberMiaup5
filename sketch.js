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
  constructor(board, emoji, row, col) {
    this.board = board;
    this.emoji = emoji;
    this.row = this._fromRow = row;
    this.col = this._fromCol = col;
    this._moved = 0;
  }

  // `this` is the entity, so the drawing can ask what the entity knows.
  display() {
    const x = (this.col + 0.5) * Quadrille.cellLength;
    const y = (this.row + 0.5) * Quadrille.cellLength;
    
    textAlign(CENTER, CENTER);
    textSize(Quadrille.cellLength * this._textScale());  // the base glyph size
    text(this.emoji, x, y);
  }
  _textScale() {
    return Quadrille.textZoom * 0.65;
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
  for (let i = 0; i < ancho; i++) {
  const muro = new Entity(game, '🧱', 1, i);
  game.fill(1, i, muro);
  }
}

function draw() {
  background('#faf7f0');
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
