'use strict';
const n=1.3;
const FILAS = 11;     // filas del tablero (alto)
const COLUMNAS = 17;  // columnas del tablero (ancho)
const TAM_CELDA = Math.round(32 * n)
const BOARD_W = TAM_CELDA*COLUMNAS;
const BOARD_H = TAM_CELDA*FILAS;// board side, in pixels
const HUD_H = 40;//Head Up Display
const MENU_H = 580;

let estadoPantalla = 'menu';
let opcionMenu = 0;
let mensajeMenu = '';

const OPCIONES_MENU = [
  'PLAY SOLO',
  'PLAY DUPLA',
  '1 VS 1'
];
const COLOR= '#489d51'
let game;                              // the one and only board
let capaBombas;
let gato
let globo; 
let papa;
let turn ='';
let contador=0;
let imgGato; //imagenes importadas
let imgBloque;
let imgLadrillo;
let numLadrillos=30;
let bombas = []; //  variables que usan las bombas
let explosiones = [];
const TIEMPO_BOMBA = 1200;// lo que demora la bomba en explotar en milisegundos
const TIEMPO_CALAVERA = 2000; //el tiempo que se mantiene la calavera en pantalla en ms
const TIEMPO_FUEGO = 250;//el tiempo que se mantiene el feugo en pantalla en ms
let ALCANCE_BOMBA = 2;
let MAX_BOMBAS = 1;
let gameWon = false;
const VELOCIDAD_NORMAL_MS = 220;
const VELOCIDAD_PATIN_MS = 110;
const DURACION_PARTIDA = 200;//constantes de tiempo
let inicioPartida = 0;
let tiempoRestante = DURACION_PARTIDA;
let finalTime = false;
let ultimoMovimientoJugador = 0;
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
        jugador.intervaloMovimiento =
          VELOCIDAD_PATIN_MS;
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
  super(board,emoji);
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
    this.board.fill(
      this.row,
      this.col,
      this.recompensa
    );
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
    if (millis() - this.tiempo >= TIEMPO_BOMBA) {
      this.explotar();
    }
  }
  explotar() {
  if (this.explotada) return;
  this.explotada = true;
  this.board.clear(this.row, this.col);
  let celdasFuego = [[this.row, this.col]];
  const direcciones = [[-1, 0], [1, 0], [0, -1], [0, 1]];
 for (let [df, dc] of direcciones) {
  for (let i = 1; i <= ALCANCE_BOMBA; i++) {
    const fila = this.row + df * i;
    const col = this.col + dc * i;
    if (
      fila < 0 || fila >= FILAS ||    // Evitar salir de los límites del tablero.
      col < 0 || col >= COLUMNAS
    ) {
      break;
    }
    const contenido = game.read(fila, col);
    if (contenido instanceof Brick) {    // Si encuentra un ladrillo, lo alcanza y se detiene.
      celdasFuego.push([fila, col]);
      break;
    }
    if (contenido && !(contenido instanceof Personaje)) { // Los muros detienen la explosión.
      break;
    }
    celdasFuego.push([fila, col]);// Casillas vacías y personajes.
  }
}
  const afectados = new Set();
  for (let [fila, col] of celdasFuego) {
    this.afectar(fila, col, afectados);
  }
  explosiones.push({ celdas: celdasFuego, tiempo: millis() });
  let indice = bombas.indexOf(this);
  if (indice !== -1) {
    bombas.splice(indice, 1);
  }
}
afectar(fila, col, afectados) {
  let detectado = game.read(fila, col);
  if(detectado instanceof Brick) detectado.destruir();
  if (detectado instanceof Personaje && !afectados.has(detectado)) {
    afectados.add(detectado);
    detectado.recibirDanio();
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
    this.vida=1;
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
  constructor(board, imgGato, row,col) {
    const spriteNormal = imgGato;
    super(board, spriteNormal, row, col);
    this.spriteCalavera = crearEmojiReducido('💀', 0.55);
    this.spriteNormal=spriteNormal
    this.vida = 3;
    this.reapareciendo = false;
    this.tiempoDanio = 0;
    this.intervaloMovimiento = VELOCIDAD_NORMAL_MS;
  }
  reaparecer() {
    if (!this.reapareciendo) return;
    if (millis() - this.tiempoDanio >= TIEMPO_CALAVERA) {
      // Reubica al jugador en una celda vacía segura tras perder una vida
      this.board.clear(this.row, this.col);
      const [nuevaFila, nuevaCol] = genCoordenadas();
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
      turn = '💀 Game Over ';
      return;
    }
    this.reapareciendo = true;// Se queda en su celda actual 2 segundos antes de reaparecer
    this.tiempoDanio = millis();
  }
  move(dirFila, dirCol) {
    if (this.reapareciendo) return false;
    const row = this.row + dirFila;
    const col = this.col + dirCol;
    const destino = this.board.read(row, col);
    if (destino instanceof Enemigo) {    // Si el jugador intenta caminar hacia donde está un enemigo
      this.recibirDanio();
      return false;
    }
    if (destino instanceof PowerUp) {// si se camina en un power up
    destino.activar(this);
    this.board.fill(row, col, this);
    this.board.clear(this.row, this.col);
    this._place(row, col);
    return true;
    }
    if (destino instanceof Door) {//si se camina en una puerta
  this.board.fill(row, col, this);
  this.board.clear(this.row, this.col);
  this._place(row, col);
  gameWon = true;
  turn = '🏆 ¡Nivel completado!';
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
   move() {
    let row = this.row + this.dirFila;
    let col = this.col + this.dirCol;
    // Si la celda al frente es el Jugador, lo ataca antes de cambiar de rumbo
    let destino = this.board.read(row, col);
    if (destino instanceof Jugador && !destino.reapareciendo) {
      destino.recibirDanio();
      return false;
    }
    if (!esCeldaLibre(row, col) || (this.dirFila == 0 && this.dirCol == 0)) {
      [row, col, this.dirFila, this.dirCol] = genDireccion(this.row, this.col);
    }
    // Verifica de nuevo por si al girar apuntó directo al jugador
    destino = this.board.read(row, col);
    if (destino instanceof Jugador && !destino.reapareciendo) {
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
  recibirDanio() {
    this.vida--;
    if (this.vida <= 0) {
      this.board.clear(this.row, this.col);
    }
  }
}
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
}
// A fresh board at a fresh size. Nothing else has to change with it.
function newRound() {
  Quadrille.cellLength = (BOARD_W/COLUMNAS);    // scale the cells to fit the canvas
  capaBombas = createQuadrille(COLUMNAS, FILAS);
  game = createQuadrille(COLUMNAS, FILAS);
  contador = 0;// configuracion del tiempo
  inicioPartida = millis();
  tiempoRestante = DURACION_PARTIDA;
  const tiposPowerUp = [
  'flama',
  'patin',
  'petardo'
  ];
  const tipoPowerUp = tiposPowerUp[ Math.floor(Math.random() * tiposPowerUp.length)];
  finalTime = false;
   bombas = [];
  explosiones = [];
  turn = '';
  // Muros horizontales (recorren las columnas: 0 a 14)
  for (let i = 0; i < COLUMNAS; i++) {
    const muro=new Entity(game, imgBloque);
   
    // Muro vertical (recorre las filas: 0 a 12)
  for (let j = 0; j < FILAS; j++) {
    game.fill(j, 0,muro);
    game.fill(j, COLUMNAS-1,muro);
    if(i%2==0&&j%2==0) game.fill(j, i,muro);//genera los cuadrados intermedios
  
      
    }
    game.fill(0, i, muro);
    game.fill(FILAS-1, i, muro);
  }
    gato = new Jugador(game, imgGato, 1, 1);// el jugador 1 aparece siempre ne la esquina superior izquierda
    game.fill(1, 1, gato);
      // Elegir dos posiciones diferentes para los secretos.
    const indicePowerUp = Math.floor(random(numLadrillos));
    
    let indicePuerta = Math.floor(random(numLadrillos - 1));
    
    if (indicePuerta >= indicePowerUp) {
      indicePuerta++;
    }
   // Generar los 30 ladrillos.
for (let k = 0; k < numLadrillos; k++) {

  // Buscar una posición disponible.
  const posicion = genCoordenadas();

  if (!posicion) {
    console.warn('No hay más posiciones disponibles.');
    break;
  }
 
  const [fila, col] = posicion;
  if(fila>2&&col>2){
  let ladrillo;

  // PRIMER SECRETO: contiene un potenciador.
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

  }

  // SEGUNDO SECRETO: contiene la puerta.
  else if (k === indicePuerta) {

    const recompensa = new Door(
      game,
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

  }

  // RESTANTES: ladrillos normales.
  else {

    ladrillo = new Brick(
      game,
      imgLadrillo,
      fila,
      col
    );

  }

  // Colocar el ladrillo en el tablero.
  game.fill(fila, col, ladrillo);
}
else{k-=1}
}
  


 let [afila, acol]=genCoordenadas()
  globo= new Enemigo(game, '👾',afila,acol)
  game.fill(afila, acol,globo);
}
function genCoordenadas() {
  let fila, col;

  while (true) {
    fila = int(random(1, FILAS - 1));
    col = int(random(1, COLUMNAS - 1));

    if (esCeldaLibre(fila, col))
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
    tiempoRestante = 0;
    finalTime = true;
  }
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
function dibujarExplosiones() {
  for (let explosion of explosiones) {
    for (let [fila, col] of explosion.celdas) {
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
function esCeldaLibre(row, col) {
  return game.isEmpty(row, col) && capaBombas.isEmpty(row, col);
}
function dibujarMenu() {

  background('#050505');

  const panelX = width * 0.055;
  const panelY = 16;
  const panelW = width * 0.89;
  const panelH = height * 0.66;

  push();

  rectMode(CORNER);
  fill('#b00018');
  stroke('#e2bf55');
  strokeWeight(7);
  rect(panelX, panelY, panelW, panelH);

  noFill();
  stroke('#fff0b5');
  strokeWeight(2);
  rect(panelX + 8, panelY + 8, panelW - 16, panelH - 16);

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
  text('BOMBER', centroX + 6, yBomber + 8);

  fill('#ffd34f');
  stroke('#a66d08');
  strokeWeight(3);
  text('BOMBER', centroX, yBomber);

  textSize(tamanoTitulo * 1.08);

  noStroke();
  fill('#090909');
  text('MIAU', centroX + 6, yMiau + 8);

  fill('#ffd34f');
  stroke('#a66d08');
  strokeWeight(3);
  text('MIAU', centroX, yMiau);

  pop();

  // Opciones del menú
  const yInicial = height * 0.77;
  const separacion = height * 0.075;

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
    text(OPCIONES_MENU[i], width * 0.56, y);
  }

  textStyle(NORMAL);
  textSize(12);

  fill(mensajeMenu ? '#ffd34f' : '#777777');

  const textoInferior =
    mensajeMenu || 'USA ↑ / ↓ Y ENTER PARA SELECCIONAR';

  text(textoInferior, width / 2, height - 12);
}

function activarOpcionMenu() {
  if (opcionMenu === 0) {
    mensajeMenu = '';
    estadoPantalla = 'juego';

    resizeCanvas(BOARD_W, BOARD_H + HUD_H, true);

    newRound();
    loop();
    return;
  }

  mensajeMenu = 'MODO EN DESARROLLO';
}
function draw() {

  if (estadoPantalla === 'menu') {
    dibujarMenu();
    return;
  }
  background(COLOR);
  actualizarTemporizador();
  if (gato.vida > 0) {
    gato.reaparecer();
    if (globo.vida > 0 && frameCount % 10 === 0) {
      globo.move();
    }
    for (let bomba of [...bombas]) {
      bomba.update();
    }
  }
  // Capa 1 (fondo): cuadrícula y bombas sin explotar
  drawQuadrille(capaBombas, { y: HUD_H, outline:COLOR, outlineWeight: 2 });
  // Capa 2 (intermedia): fuego de las explosiones
  dibujarExplosiones();
  // Capa 3 (frente): muros, gato y enemigo por encima del fuego 
  drawQuadrille(game, { y: HUD_H, outline: 'rgba(0, 0, 0, 0)', outlineWeight : 0 });
const direccion = direccionPresionada();

if (direccion && !gato.reapareciendo) {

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
  status();
  if (gameWon || gato.vida <= 0) {
    if (gato.vida <= 0) {
   Perder(); // muestra menu game over
  noLoop();
    } 
}
}
// The board answers the question, so the status line just reads it off.
function status() {
  push();
  noStroke();
  textSize(14);
  fill('#dcdcee');
  rect(0, 0, width, HUD_H);
  
  fill('#123047');
  textSize(15);
  const textoEstado = gato && gato.vida > 0
    ? ` ${'❤️'.repeat(gato.vida)}`
    : turn;
  text(textoEstado, width /4, HUD_H / 2);
  text(
  `     Bloques destruidos: ${contador}`,
  width / 1.7,
  HUD_H / 2
);
  text(
  `          TIME ${tiempoRestante}`,
  width / 2.8,
  HUD_H / 2
);
  pop();
}
function mousePressed() {  if (gato && gato.vida <= 0) {  ResetBoton(); }}
// clic para reiniciar al perder

function keyPressed() {
  if (estadoPantalla === 'menu') {

  if (keyCode === UP_ARROW || key === 'w' || key === 'W') {
    opcionMenu =
      (opcionMenu - 1 + OPCIONES_MENU.length)
      % OPCIONES_MENU.length;

    mensajeMenu = '';
    return false;
  }

  if (keyCode === DOWN_ARROW || key === 's' || key === 'S') {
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
function direccionPresionada() {
  if (keyIsDown(UP_ARROW) || keyIsDown(87))
    return [-1, 0];

  if (keyIsDown(DOWN_ARROW) || keyIsDown(83))
    return [1, 0];

  if (keyIsDown(LEFT_ARROW) || keyIsDown(65))
    return [0, -1];

  if (keyIsDown(RIGHT_ARROW) || keyIsDown(68))
    return [0, 1];

  return null;
}

function Perder() { // menu de game over
  push();
  fill(0, 160);
 rect(0, HUD_H, BOARD_W, BOARD_H);
  fill(255);
  textSize(36);
  text('GAME OVER', width / 2, HUD_H + BOARD_H / 2 - 40);
  rectMode(CENTER);
   fill('#e63946');
  rect(width / 2, HUD_H + BOARD_H / 2 + 25, 180, 50, 8);
  fill(255);
  textSize(20);
  text('REINICIAR', width / 2, HUD_H + BOARD_H / 2 + 25);
  pop();
}

function ResetBoton() { // reiniciar
  const bx = width / 2;
 const by = HUD_H + BOARD_H / 2 + 25;
  if (mouseX >= bx - 90 && mouseX <= bx + 90 && mouseY >= by - 25 && mouseY <= by + 25) {
   newRound();
    loop();
  }
}
