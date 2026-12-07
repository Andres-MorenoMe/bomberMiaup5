'use strict';

// ============================================================
// BOMBERMIAU - MODO SOLO Y MODO DUPLA (3 NIVELES)
// Requiere p5.js y p5.quadrille / Quadrille.
// Imágenes necesarias en la misma carpeta del sketch:
// Jugador1Frontal.png, Jugador2Frontal.png, bloque.png, ladrillos3.png
// ============================================================

// ---------------- CONFIGURACIÓN GENERAL ----------------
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
const NUM_POWERUPS_DUELO = 5;

// Coordenadas iniciales.
const INICIO_JUGADOR1 = { fila: 1, col: 1 };
const INICIO_JUGADOR2 = {
  fila: FILAS - 2,
  col: COLUMNAS - 2
};

// ---------------- ESTADO GLOBAL ----------------
let estadoPantalla = 'menu';
let modoJuego = 'solo';

// Registro propio de teclas.
const teclasPresionadas = new Set();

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
let gato2 = null;
let jugadores = [];
let enemigos = [];
let bombas = [];
let explosiones = [];

let imgJugador1 = null;
let imgJugador2 = null;
let imgBloque = null;
let imgLadrillo = null;

let turn = '';
let contador = 0;
let nivelActual = 1;
let gameWon = false;
let inicioTransicionNivel = 0;

let inicioPartida = 0;
let tiempoRestante = DURACION_PARTIDA;
let finalTime = false;

// Resultado del modo 1 VS 1.
let ganadorDuelo = null; // 1, 2 o 0 si hay empate.
let resultadoDueloPendiente = false;

function esModoDosJugadores() {
  return modoJuego === 'dupla' || modoJuego === '1vs1';
}

// ============================================================
// CLASES
// ============================================================

class Entity {
  constructor(board, display) {
    this.board = board;
    this.display = display;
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
    if (this.activado || !jugador) return;

    switch (this.tipo) {
      case 'flama':
        jugador.alcanceBomba += 1;
        break;

      case 'patin':
        jugador.intervaloMovimiento = VELOCIDAD_PATIN_MS;
        break;

      case 'petardo':
        jugador.maxBombas += 1;
        break;
    }

    this.activado = true;
  }
}

class Brick extends Entity {
  constructor(board, display, row, col) {
    super(board, display);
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
  constructor(board, emoji, row, col, propietario) {
    super(board, emoji);

    this.row = row;
    this.col = col;
    this.propietario = propietario;

    this.alcance = propietario
      ? propietario.alcanceBomba
      : 2;

    this.tiempo = millis();
    this.explotada = false;
  }

  update() {
    if (
      !this.explotada &&
      millis() - this.tiempo >= TIEMPO_BOMBA
    ) {
      this.explotar();
    }
  }

  explotar() {
    if (this.explotada) return;

    this.explotada = true;
    this.board.clear(this.row, this.col);

    if (this.propietario) {
      this.propietario.bombasActivas = Math.max(
        0,
        this.propietario.bombasActivas - 1
      );
    }

    const celdasFuego = [
      [this.row, this.col]
    ];

    const direcciones = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ];

    for (const [df, dc] of direcciones) {
      for (let i = 1; i <= this.alcance; i++) {

        const fila = this.row + df * i;
        const col = this.col + dc * i;

        if (
          fila < 0 || fila >= FILAS ||
          col < 0 || col >= COLUMNAS
        ) {
          break;
        }

        const contenido = game.read(fila, col);

        if (contenido instanceof Brick) {
          celdasFuego.push([fila, col]);
          break;
        }

        if (
          contenido &&
          !(contenido instanceof Personaje)
        ) {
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

    if (
      detectado instanceof Personaje &&
      !afectados.has(detectado)
    ) {
      afectados.add(detectado);
      detectado.recibirDanio();
    }

    const otraBomba = capaBombas.read(fila, col);

    if (
      otraBomba instanceof Bomba &&
      otraBomba !== this
    ) {
      otraBomba.explotar();
    }
  }
}

class Personaje extends Entity {
  constructor(board, display, row, col) {
    super(board, display);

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

// ============================================================
// CLASE JUGADOR
// ============================================================

class Jugador extends Personaje {
  constructor(board, imagen, row, col, id) {
    super(board, imagen, row, col);

    this.id = id;
    this.nombre = `JUGADOR ${id}`;

    this.spriteNormal = imagen;

    this.spriteCalavera = crearEmojiReducido(
      '💀',
      0.55
    );

    this.vida = 3;
    this.reapareciendo = false;
    this.tiempoDanio = 0;

    this.enPuerta = false;

    this.intervaloMovimiento = VELOCIDAD_NORMAL_MS;
    this.ultimoMovimiento = 0;

    // Guarda una pulsación breve hasta que el intervalo permita mover.
    this.direccionPendiente = null;

    // Mejoras individuales.
    this.alcanceBomba = 2;
    this.maxBombas = 1;
    this.bombasActivas = 0;
  }

  reaparecer() {
    if (!this.reapareciendo || this.enPuerta) return;

    if (
      millis() - this.tiempoDanio >= TIEMPO_CALAVERA
    ) {

      const posicion = genCoordenadasSeguras(this);

      if (!posicion) {
        this.display = this.spriteNormal;
        this.reapareciendo = false;
        return;
      }

      const [nuevaFila, nuevaCol] = posicion;

      this.board.clear(this.row, this.col);

      this.board.fill(
        nuevaFila,
        nuevaCol,
        this
      );

      this._place(nuevaFila, nuevaCol);

      this.display = this.spriteNormal;
      this.reapareciendo = false;
    }
  }

  recibirDanio() {
    if (
      this.reapareciendo ||
      this.enPuerta ||
      this.vida <= 0
    ) {
      return;
    }

    this.vida--;

    this.display = this.spriteCalavera;

    if (this.vida <= 0) {
      turn = `${this.nombre} SE QUEDÓ SIN VIDAS`;

      activarGameOver(this);

      return;
    }

    this.reapareciendo = true;
    this.tiempoDanio = millis();
  }

  move(dirFila, dirCol) {
    if (
      this.reapareciendo ||
      this.enPuerta ||
      gameWon ||
      estadoPantalla !== 'juego'
    ) {
      return false;
    }

    const row = this.row + dirFila;
    const col = this.col + dirCol;

    if (
      row < 0 || row >= FILAS ||
      col < 0 || col >= COLUMNAS
    ) {
      return false;
    }

    const destino = this.board.read(row, col);

    // Los jugadores no pueden atravesarse.
    if (destino instanceof Jugador) {
      return false;
    }

    // Choque contra enemigos.
    if (destino instanceof Enemigo) {
      this.recibirDanio();
      return false;
    }

    // Recoger potenciadores.
    if (destino instanceof PowerUp) {
      destino.activar(this);

      this.board.fill(row, col, this);
      this.board.clear(this.row, this.col);

      this._place(row, col);

      return true;
    }

    // Entrada a la puerta.
    if (destino instanceof Door) {

      // Se libera la casilla anterior.
      // La puerta permanece disponible para el otro jugador.
      this.board.clear(this.row, this.col);

      this._place(row, col);

      this.enPuerta = true;

      comprobarJugadoresEnPuerta();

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
    return [
      this.row,
      this.col
    ];
  }
}

// ============================================================
// CLASE ENEMIGO
// ============================================================

class Enemigo extends Personaje {
  constructor(board, emoji, row, col) {
    super(board, emoji, row, col);

    this.vida = 1;
  }

  move() {
    if (
      this.vida <= 0 ||
      estadoPantalla !== 'juego'
    ) {
      return false;
    }

    let row = this.row + this.dirFila;
    let col = this.col + this.dirCol;

    if (
      row >= 0 && row < FILAS &&
      col >= 0 && col < COLUMNAS
    ) {

      const destino = this.board.read(row, col);

      if (
        destino instanceof Jugador &&
        !destino.reapareciendo &&
        !destino.enPuerta
      ) {
        destino.recibirDanio();
        return false;
      }
    }

    if (
      !esCeldaLibre(row, col) ||
      (
        this.dirFila === 0 &&
        this.dirCol === 0
      )
    ) {

      [
        row,
        col,
        this.dirFila,
        this.dirCol
      ] = genDireccion(this.row, this.col);
    }

    if (
      row >= 0 && row < FILAS &&
      col >= 0 && col < COLUMNAS
    ) {

      const destino = this.board.read(row, col);

      if (
        destino instanceof Jugador &&
        !destino.reapareciendo &&
        !destino.enPuerta
      ) {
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
// CARGA DE IMÁGENES
// ============================================================

async function cargarImagen(ruta) {
  try {
    return await loadImage(ruta);

  } catch (error) {
    console.error(
      `No se pudo cargar la imagen: ${ruta}`,
      error
    );

    return null;
  }
}

// ============================================================
// SETUP
// ============================================================

async function setup() {
  createCanvas(BOARD_W, MENU_H);

  textAlign(CENTER, CENTER);

  [
    imgJugador1,
    imgJugador2,
    imgBloque,
    imgLadrillo
  ] = await Promise.all([
    cargarImagen('./Jugador1Frontal.png'),
    cargarImagen('./Jugador2Frontal.png'),
    cargarImagen('./bloque.png'),
    cargarImagen('./ladrillos3.png')
  ]);

  frameRate(60);

  estadoPantalla = 'menu';

  loop();
}

// ============================================================
// CREACIÓN DE CADA NIVEL
// ============================================================

function newRound() {

  // Conservar las características de los jugadores.
  const progresoAnterior = jugadores.map(j => ({
    vida: j.vida,
    intervaloMovimiento: j.intervaloMovimiento,
    alcanceBomba: j.alcanceBomba,
    maxBombas: j.maxBombas
  }));

  gameWon = false;

  enemigos = [];
  bombas = [];
  explosiones = [];

  contador = 0;
  turn = '';

  finalTime = false;

  inicioPartida = millis();
  tiempoRestante = DURACION_PARTIDA;

  Quadrille.cellLength = BOARD_W / COLUMNAS;

  capaBombas = createQuadrille(
    COLUMNAS,
    FILAS
  );

  game = createQuadrille(
    COLUMNAS,
    FILAS
  );

  // Muros y pilares.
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

  // ----------------------------------------------------------
  // JUGADOR 1: POSICIÓN 1,1
  // ----------------------------------------------------------

  gato = new Jugador(
    game,
    imgJugador1,
    INICIO_JUGADOR1.fila,
    INICIO_JUGADOR1.col,
    1
  );

  if (progresoAnterior[0]) {

    gato.vida = progresoAnterior[0].vida;

    gato.intervaloMovimiento =
      progresoAnterior[0].intervaloMovimiento;

    gato.alcanceBomba =
      progresoAnterior[0].alcanceBomba;

    gato.maxBombas =
      progresoAnterior[0].maxBombas;
  }

  jugadores = [gato];

  game.fill(
    gato.row,
    gato.col,
    gato
  );

  // ----------------------------------------------------------
  // JUGADOR 2: ESQUINA INTERIOR OPUESTA
  // ----------------------------------------------------------

  gato2 = null;

  if (esModoDosJugadores()) {

    gato2 = new Jugador(
      game,
      imgJugador2,
      INICIO_JUGADOR2.fila,
      INICIO_JUGADOR2.col,
      2
    );

    if (progresoAnterior[1]) {

      gato2.vida = progresoAnterior[1].vida;

      gato2.intervaloMovimiento =
        progresoAnterior[1].intervaloMovimiento;

      gato2.alcanceBomba =
        progresoAnterior[1].alcanceBomba;

      gato2.maxBombas =
        progresoAnterior[1].maxBombas;
    }

    jugadores.push(gato2);

    game.fill(
      gato2.row,
      gato2.col,
      gato2
    );
  }

  // ----------------------------------------------------------
  // ZONAS DE SEGURIDAD DE APARICIÓN
  // ----------------------------------------------------------

  const posicionesInicio = esModoDosJugadores()
    ? [
        INICIO_JUGADOR1,
        INICIO_JUGADOR2
      ]
    : [
        INICIO_JUGADOR1
      ];

  const posicionesLadrillos = [];

  for (
    let fila = 2;
    fila < FILAS - 1;
    fila++
  ) {

    for (
      let col = 2;
      col < COLUMNAS - 1;
      col++
    ) {

      const cercaDeInicio = posicionesInicio.some(pos => {

        const distancia =
          Math.abs(fila - pos.fila) +
          Math.abs(col - pos.col);

        return distancia <= 2;
      });

      if (
        !cercaDeInicio &&
        esCeldaLibre(fila, col)
      ) {
        posicionesLadrillos.push([fila, col]);
      }
    }
  }

  // Mezclar posiciones.
  for (
    let i = posicionesLadrillos.length - 1;
    i > 0;
    i--
  ) {

    const j = Math.floor(random(i + 1));

    [
      posicionesLadrillos[i],
      posicionesLadrillos[j]
    ] = [
      posicionesLadrillos[j],
      posicionesLadrillos[i]
    ];
  }

  const cantidadLadrillos = Math.min(
    NUM_LADRILLOS,
    posicionesLadrillos.length
  );

  const tiposPowerUp = [
    'flama',
    'patin',
    'petardo'
  ];

  // En 1 VS 1 se esconden exactamente cinco potenciadores y no se crea puerta.
  // En Solo y Dupla se conserva un potenciador y una puerta por nivel.
  const indicesPowerUps = new Set();
  let indicePuerta = -1;

  if (modoJuego === '1vs1') {
    const cantidadPowerUps = Math.min(
      NUM_POWERUPS_DUELO,
      cantidadLadrillos
    );

    while (indicesPowerUps.size < cantidadPowerUps) {
      indicesPowerUps.add(
        Math.floor(random(cantidadLadrillos))
      );
    }
  } else {
    const indicePowerUp = cantidadLadrillos > 0
      ? Math.floor(random(cantidadLadrillos))
      : -1;

    if (indicePowerUp >= 0) {
      indicesPowerUps.add(indicePowerUp);
    }

    if (cantidadLadrillos > 1) {
      indicePuerta = Math.floor(
        random(cantidadLadrillos - 1)
      );

      if (indicePuerta >= indicePowerUp) {
        indicePuerta++;
      }
    }
  }

  // ----------------------------------------------------------
  // GENERAR LADRILLOS Y ELEMENTOS SECRETOS
  // ----------------------------------------------------------

  for (let k = 0; k < cantidadLadrillos; k++) {
    const [fila, col] = posicionesLadrillos[k];
    let ladrillo;

    if (indicesPowerUps.has(k)) {
      const tipoPowerUp = random(tiposPowerUp);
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

  // ----------------------------------------------------------
  // ENEMIGOS SEGÚN EL NIVEL
  // ----------------------------------------------------------

  const cantidadEnemigos = modoJuego === '1vs1'
    ? 1
    : nivelActual;

  for (let i = 0; i < cantidadEnemigos; i++) {

    const posicion = genCoordenadasEnemigo();

    if (!posicion) {
      console.warn(
        'No hay posiciones libres para crear otro enemigo.'
      );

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

    game.fill(
      filaEnemigo,
      colEnemigo,
      enemigo
    );
  }
}

// ============================================================
// GENERACIÓN DE COORDENADAS
// ============================================================

function genCoordenadas() {

  if (!game || !capaBombas) return null;

  const libres = [];

  for (let fila = 1; fila < FILAS - 1; fila++) {

    for (let col = 1; col < COLUMNAS - 1; col++) {

      if (esCeldaLibre(fila, col)) {
        libres.push([fila, col]);
      }
    }
  }

  if (libres.length === 0) return null;

  return libres[
    Math.floor(random(libres.length))
  ];
}

// Coordenadas seguras para reaparecer.
function genCoordenadasSeguras(jugador) {

  const libres = [];

  for (let fila = 1; fila < FILAS - 1; fila++) {

    for (let col = 1; col < COLUMNAS - 1; col++) {

      if (!esCeldaLibre(fila, col)) continue;

      const otros = jugadores.filter(
        j => j !== jugador &&
        !j.enPuerta &&
        j.vida > 0
      );

      const suficientementeLejos = otros.every(otro => {

        const distancia =
          Math.abs(fila - otro.row) +
          Math.abs(col - otro.col);

        return distancia >= 3;
      });

      if (suficientementeLejos) {
        libres.push([fila, col]);
      }
    }
  }

  if (libres.length > 0) {
    return libres[
      Math.floor(random(libres.length))
    ];
  }

  return genCoordenadas();
}

// Evitar que los enemigos aparezcan junto a los jugadores.
function genCoordenadasEnemigo() {

  const libresSeguras = [];

  const jugadoresActivos = jugadores.filter(
    j => !j.enPuerta && j.vida > 0
  );

  for (let fila = 1; fila < FILAS - 1; fila++) {

    for (let col = 1; col < COLUMNAS - 1; col++) {

      if (!esCeldaLibre(fila, col)) continue;

      const lejosDeTodos = jugadoresActivos.every(j => {

        const distancia =
          Math.abs(fila - j.row) +
          Math.abs(col - j.col);

        return distancia >= 4;
      });

      if (lejosDeTodos) {
        libresSeguras.push([fila, col]);
      }
    }
  }

  if (libresSeguras.length > 0) {

    return libresSeguras[
      Math.floor(random(libresSeguras.length))
    ];
  }

  return genCoordenadas();
}

// Direcciones aleatorias de los enemigos.
function genDireccion(fila, col) {

  const posibles = [
    [fila - 1, col, -1, 0],
    [fila + 1, col, 1, 0],
    [fila, col - 1, 0, -1],
    [fila, col + 1, 0, 1]
  ];

  const movimientosLibres = posibles.filter(
    ([fila2, col2]) => {

      return (
        fila2 >= 0 &&
        fila2 < FILAS &&
        col2 >= 0 &&
        col2 < COLUMNAS &&
        esCeldaLibre(fila2, col2)
      );
    }
  );

  if (movimientosLibres.length === 0) {
    return [fila, col, 0, 0];
  }

  return movimientosLibres[
    Math.floor(random(movimientosLibres.length))
  ];
}

// Comprobar que una casilla esté disponible.
function esCeldaLibre(row, col) {

  if (!game || !capaBombas) return false;

  if (
    row < 0 || row >= FILAS ||
    col < 0 || col >= COLUMNAS
  ) {
    return false;
  }

  return (
    game.isEmpty(row, col) &&
    capaBombas.isEmpty(row, col)
  );
}

// ============================================================
// TEMPORIZADOR
// ============================================================

function actualizarTemporizador() {

  // El duelo termina por eliminación, no por tiempo.
  if (modoJuego === '1vs1') return;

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

// ============================================================
// EMOJIS
// ============================================================

function crearEmojiReducido(emoji, escala = 0.55) {

  const tam = Math.ceil(
    Quadrille.cellLength || TAM_CELDA
  );

  const pg = createGraphics(tam, tam);

  pg.textAlign(CENTER, CENTER);
  pg.textSize(tam * escala);
  pg.text(emoji, tam / 2, tam / 2);

  const img = pg.get();

  pg.remove();

  return img;
}

// ============================================================
// EXPLOSIONES
// ============================================================

function dibujarExplosiones() {

  for (const explosion of explosiones) {

    for (const [fila, col] of explosion.celdas) {

      push();

      textAlign(CENTER, CENTER);

      textSize(
        Quadrille.cellLength * 0.7
      );

      text(
        '🔥',
        col * Quadrille.cellLength +
          Quadrille.cellLength / 2,

        fila * Quadrille.cellLength +
          HUD_H +
          Quadrille.cellLength / 2
      );

      pop();
    }
  }

  explosiones = explosiones.filter(
    explosion =>
      millis() - explosion.tiempo < TIEMPO_FUEGO
  );
}

// ============================================================
// MECÁNICA COOPERATIVA DE LA PUERTA
// ============================================================

function comprobarJugadoresEnPuerta() {

  if (jugadores.length === 0) return;

  const todosEntraron = jugadores.every(
    j => j.enPuerta
  );

  if (todosEntraron) {
    completarNivel();
  }
}

// ============================================================
// COMPLETAR NIVEL
// ============================================================

function completarNivel() {

  if (
    estadoPantalla !== 'juego' ||
    gameWon
  ) {
    return;
  }

  // Todos los jugadores deben cruzar.
  if (!jugadores.every(j => j.enPuerta)) {
    return;
  }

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

// ============================================================
// GAME OVER COMPARTIDO
// ============================================================

function activarGameOver(jugadorQueMurio) {

  if (
    estadoPantalla === 'gameover' ||
    estadoPantalla === 'final'
  ) {
    return;
  }

  // En 1 VS 1 no se muestra Game Over al primer jugador eliminado.
  // Se espera a terminar la actualización del frame para comprobar
  // si el otro también fue eliminado por la misma explosión.
  if (modoJuego === '1vs1') {
    resultadoDueloPendiente = true;
    return;
  }

  turn = jugadorQueMurio
    ? `${jugadorQueMurio.nombre} SE QUEDÓ SIN VIDAS`
    : 'GAME OVER';

  gameWon = true;

  bombas = [];
  explosiones = [];

  estadoPantalla = 'gameover';
}

function resolverResultadoDuelo() {
  if (
    modoJuego !== '1vs1' ||
    !resultadoDueloPendiente ||
    estadoPantalla !== 'juego'
  ) {
    return;
  }

  const jugadoresVivos = jugadores.filter(
    jugador => jugador && jugador.vida > 0
  );

  if (jugadoresVivos.length === 1) {
    ganadorDuelo = jugadoresVivos[0].id;
    turn = `JUGADOR ${ganadorDuelo} ES EL ÚLTIMO EN PIE`;
  } else if (jugadoresVivos.length === 0) {
    // Empate si ambos pierden su última vida en el mismo frame.
    ganadorDuelo = 0;
    turn = 'EMPATE: AMBOS JUGADORES ELIMINADOS';
  } else {
    // Protección ante una llamada redundante si ambos siguen vivos.
    resultadoDueloPendiente = false;
    return;
  }

  gameWon = true;
  bombas = [];
  explosiones = [];
  teclasPresionadas.clear();
  resultadoDueloPendiente = false;
  estadoPantalla = 'final';
}

// ============================================================
// TRANSICIÓN ENTRE NIVELES
// ============================================================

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

// ============================================================
// PANTALLA FINAL
// ============================================================

function dibujarPantallaFinal() {

  background(0);

  push();

  fill(255);
  noStroke();
  textFont('monospace');
  textStyle(BOLD);
  textAlign(CENTER, CENTER);

  if (modoJuego === '1vs1') {
    if (ganadorDuelo === 0) {
      textSize(34);
      text('¡EMPATE!', width / 2, height * 0.34);
      textSize(18);
      text('AMBOS JUGADORES FUERON ELIMINADOS', width / 2, height * 0.45);
    } else {
      textSize(34);
      text('¡VICTORIA!', width / 2, height * 0.34);
      textSize(22);
      text(`GANADOR: JUGADOR ${ganadorDuelo}`, width / 2, height * 0.45);
      textSize(14);
      text('EL ÚLTIMO JUGADOR EN PIE GANA', width / 2, height * 0.52);
    }
  } else {
    textSize(34);
    text(
      modoJuego === 'dupla'
        ? '¡EQUIPO VICTORIOSO!'
        : '¡FELICIDADES!',
      width / 2,
      height * 0.34
    );

    textSize(19);
    text(
      modoJuego === 'dupla'
        ? 'AMBOS COMPLETARON LOS 3 NIVELES'
        : 'COMPLETASTE LOS 3 NIVELES',
      width / 2,
      height * 0.45
    );
  }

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

// ============================================================
// VOLVER AL MENÚ
// ============================================================

function volverAlMenu() {

  teclasPresionadas.clear();

  estadoPantalla = 'menu';

  modoJuego = 'solo';

  opcionMenu = 0;

  mensajeMenu = '';

  nivelActual = 1;

  gameWon = false;
  ganadorDuelo = null;
  resultadoDueloPendiente = false;

  game = null;
  capaBombas = null;

  gato = null;
  gato2 = null;

  jugadores = [];
  enemigos = [];

  bombas = [];
  explosiones = [];

  turn = '';

  resizeCanvas(
    BOARD_W,
    MENU_H,
    true
  );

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

  rect(
    panelX,
    panelY,
    panelW,
    panelH
  );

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

  const tamanoTitulo = Math.min(
    width * 0.125,
    86
  );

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

  const yInicial = height * 0.77;

  const separacion = height * 0.075;

  push();

  textFont('monospace');

  textStyle(BOLD);

  textSize(25);

  textAlign(CENTER, CENTER);

  for (
    let i = 0;
    i < OPCIONES_MENU.length;
    i++
  ) {

    const y = yInicial + i * separacion;

    if (i === opcionMenu) {

      noStroke();

      fill('#ffffff');

      triangle(
        width * 0.305,
        y - 12,

        width * 0.305,
        y + 12,

        width * 0.34,
        y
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

  fill(
    mensajeMenu
      ? '#ffd34f'
      : '#777777'
  );

  text(
    mensajeMenu ||
      'USA ↑ / ↓ Y ENTER PARA SELECCIONAR',
    width / 2,
    height - 12
  );

  pop();
}

// ============================================================
// SELECCIÓN DE MODO DE JUEGO
// ============================================================

function activarOpcionMenu() {

  if (opcionMenu === 0) {

    iniciarCampana('solo');

    return;
  }

  if (opcionMenu === 1) {

    iniciarCampana('dupla');

    return;
  }

  if (opcionMenu === 2) {

    iniciarCampana('1vs1');

    return;
  }
}

// ============================================================
// INICIAR CAMPAÑA
// ============================================================

function iniciarCampana(modo) {

  teclasPresionadas.clear();

  modoJuego = modo;

  nivelActual = 1;

  gato = null;
  gato2 = null;

  jugadores = [];

  enemigos = [];

  bombas = [];

  explosiones = [];

  gameWon = false;
  ganadorDuelo = null;
  resultadoDueloPendiente = false;

  mensajeMenu = '';

  turn = '';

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
// COLOCAR BOMBAS
// ============================================================

function ponerBomba(jugador) {

  if (
    estadoPantalla !== 'juego' ||
    !jugador ||
    jugador.vida <= 0 ||
    jugador.reapareciendo ||
    jugador.enPuerta ||
    !capaBombas
  ) {
    return;
  }

  if (
    jugador.bombasActivas >=
    jugador.maxBombas
  ) {
    return;
  }

  const [row, col] = jugador.locate();

  if (!capaBombas.isEmpty(row, col)) {
    return;
  }

  const bomba = new Bomba(
    capaBombas,
    '💣',
    row,
    col,
    jugador
  );

  capaBombas.fill(row, col, bomba);

  bombas.push(bomba);

  jugador.bombasActivas++;
}

// ============================================================
// LECTURA ROBUSTA DEL TECLADO
// ============================================================

function obtenerTeclaNormalizada(evento = null) {

  // En p5.js, el KeyboardEvent aporta event.code.
  const codigo = evento && evento.code
    ? evento.code
    : '';

  const porCodigo = {
    KeyW: 'w',
    KeyA: 'a',
    KeyS: 's',
    KeyD: 'd',
    ArrowUp: 'arrowup',
    ArrowDown: 'arrowdown',
    ArrowLeft: 'arrowleft',
    ArrowRight: 'arrowright',
    Space: 'space',
    Enter: 'enter',
    Numpad0: 'numpad0'
  };

  if (porCodigo[codigo]) {
    return porCodigo[codigo];
  }

  // Respaldo para eventos sin event.code.
  const teclaEvento =
    evento && typeof evento.key === 'string'
      ? evento.key
      : (typeof key === 'string' ? key : '');

  const codigoEvento =
    evento && Number.isFinite(evento.keyCode)
      ? evento.keyCode
      : keyCode;

  if (codigoEvento === UP_ARROW || codigoEvento === 38) return 'arrowup';
  if (codigoEvento === DOWN_ARROW || codigoEvento === 40) return 'arrowdown';
  if (codigoEvento === LEFT_ARROW || codigoEvento === 37) return 'arrowleft';
  if (codigoEvento === RIGHT_ARROW || codigoEvento === 39) return 'arrowright';

  if (codigoEvento === ENTER || codigoEvento === 13) return 'enter';
  if (codigoEvento === 32 || teclaEvento === ' ') return 'space';
  if (codigoEvento === 96 || codigo === 'Numpad0') return 'numpad0';

  if (
    typeof teclaEvento === 'string' &&
    teclaEvento.length === 1
  ) {
    return teclaEvento.toLowerCase();
  }

  if (codigoEvento === 87) return 'w';
  if (codigoEvento === 65) return 'a';
  if (codigoEvento === 83) return 's';
  if (codigoEvento === 68) return 'd';

  return '';
}

function registrarTeclaPresionada(evento = null) {

  const tecla = obtenerTeclaNormalizada(evento);

  const yaEstabaPresionada =
    tecla && teclasPresionadas.has(tecla);

  if (tecla) {
    teclasPresionadas.add(tecla);
  }

  return {
    tecla,
    repetida: Boolean(
      yaEstabaPresionada ||
      (evento && evento.repeat)
    )
  };
}

function registrarTeclaLiberada(evento = null) {

  const tecla = obtenerTeclaNormalizada(evento);

  if (tecla) {
    teclasPresionadas.delete(tecla);
  }
}

// Se consulta primero el registro de eventos y luego keyIsDown() de p5.
// Así funcionan tanto las pulsaciones cortas como las teclas mantenidas.

function estaTeclaPresionada(tecla) {

  if (teclasPresionadas.has(tecla)) {
    return true;
  }

  if (typeof keyIsDown !== 'function') {
    return false;
  }

  const codigos = {
    w: [87],
    a: [65],
    s: [83],
    d: [68],
    arrowup: [38],
    arrowdown: [40],
    arrowleft: [37],
    arrowright: [39]
  };

  const lista = codigos[tecla] || [];

  return lista.some(
    codigo => keyIsDown(codigo)
  );
}

// ============================================================
// JUGADOR 1: W/A/S/D Y BOMBA CON ESPACIO
// ============================================================

function leerDireccionJugador1() {

  if (estaTeclaPresionada('w')) return [-1, 0];
  if (estaTeclaPresionada('s')) return [1, 0];
  if (estaTeclaPresionada('a')) return [0, -1];
  if (estaTeclaPresionada('d')) return [0, 1];

  // En modo solo también funcionan las flechas.
  if (modoJuego === 'solo') {

    if (estaTeclaPresionada('arrowup')) return [-1, 0];
    if (estaTeclaPresionada('arrowdown')) return [1, 0];
    if (estaTeclaPresionada('arrowleft')) return [0, -1];
    if (estaTeclaPresionada('arrowright')) return [0, 1];
  }

  return null;
}

// ============================================================
// JUGADOR 2: FLECHAS Y BOMBA CON ENTER
// ============================================================

function leerDireccionJugador2() {

  if (estaTeclaPresionada('arrowup')) return [-1, 0];
  if (estaTeclaPresionada('arrowdown')) return [1, 0];
  if (estaTeclaPresionada('arrowleft')) return [0, -1];
  if (estaTeclaPresionada('arrowright')) return [0, 1];

  return null;
}

// Guarda la dirección desde keyPressed(), incluso si la tecla se suelta
// antes del siguiente frame de draw().

function guardarDireccionPendiente(tecla) {

  if (estadoPantalla !== 'juego') return;

  const direcciones = {
    w: [-1, 0],
    s: [1, 0],
    a: [0, -1],
    d: [0, 1],
    arrowup: [-1, 0],
    arrowdown: [1, 0],
    arrowleft: [0, -1],
    arrowright: [0, 1]
  };

  const direccion = direcciones[tecla];

  if (!direccion) return;

  if (esModoDosJugadores()) {

    if (
      ['w', 'a', 's', 'd'].includes(tecla) &&
      gato
    ) {

      gato.direccionPendiente = [...direccion];

    } else if (
      tecla.startsWith('arrow') &&
      gato2
    ) {

      gato2.direccionPendiente = [...direccion];
    }

  } else if (gato) {

    // En solo funcionan WASD y también las flechas.
    gato.direccionPendiente = [...direccion];
  }
}

// ============================================================
// ACTUALIZAR MOVIMIENTO DE LOS JUGADORES
// ============================================================

function actualizarUnJugador(jugador, direccionActual) {

  if (
    !jugador ||
    jugador.vida <= 0 ||
    jugador.reapareciendo ||
    jugador.enPuerta
  ) {

    if (jugador) {
      jugador.direccionPendiente = null;
    }

    return;
  }

  // Recordar el último toque aunque se haya soltado antes de 220 ms.
  if (direccionActual) {
    jugador.direccionPendiente = direccionActual;
  }

  if (!jugador.direccionPendiente) return;

  const ahora = millis();

  if (
    ahora - jugador.ultimoMovimiento <
    jugador.intervaloMovimiento
  ) {
    return;
  }

  const direccion = jugador.direccionPendiente;

  const teclaSiguePresionada =
    Boolean(direccionActual);

  jugador.move(
    direccion[0],
    direccion[1]
  );

  jugador.ultimoMovimiento = ahora;

  // Una pulsación breve produce un paso.
  // Si se mantiene la tecla, continúa el movimiento.
  if (!teclaSiguePresionada) {
    jugador.direccionPendiente = null;
  }
}

function actualizarMovimientoJugadores() {

  if (estadoPantalla !== 'juego') return;

  // Jugador 1: siempre recibe WASD.
  actualizarUnJugador(
    gato,
    leerDireccionJugador1()
  );

  // Jugador 2 recibe las flechas en Dupla y en 1 VS 1.
  if (esModoDosJugadores()) {

    actualizarUnJugador(
      gato2,
      leerDireccionJugador2()
    );
  }
}

// ============================================================
// HUD
// ============================================================

function status() {

  push();

  noStroke();

  fill('#dcdcee');

  rect(
    0,
    0,
    width,
    HUD_H
  );

  fill('#123047');

  textFont('monospace');

  textSize(
    esModoDosJugadores()
      ? 10
      : 12
  );

  textAlign(CENTER, CENTER);

  const p1 = gato
    ? `P1 ${'♥'.repeat(Math.max(0, gato.vida))}${gato.enPuerta ? ' ✓' : ''}`
    : 'P1';

  let texto;

  if (esModoDosJugadores() && gato2) {

    const p2 =
      `P2 ${'♥'.repeat(Math.max(0, gato2.vida))}${gato2.enPuerta ? ' ✓' : ''}`;

    const puerta = jugadores.filter(
      j => j.enPuerta
    ).length;

    if (modoJuego === '1vs1') {
      texto = `${p1}   ${p2}   ENEMIGOS:${enemigos.length}   1 VS 1`;
    } else {
      texto = `${p1}   ${p2}   B:${contador}   T:${tiempoRestante}   PUERTA:${puerta}/2`;
    }

  } else {

    texto =
      `${p1}   BLOQUES:${contador}   TIME:${tiempoRestante}`;
  }

  text(
    texto,
    width / 2,
    HUD_H / 2
  );

  pop();
}

// ============================================================
// PANTALLA GAME OVER
// ============================================================

function Perder() {

  push();

  noStroke();

  fill(0, 205);

  rect(
    0,
    0,
    width,
    height
  );

  fill(255);

  textFont('monospace');

  textStyle(BOLD);

  textAlign(CENTER, CENTER);

  textSize(36);

  text(
    'GAME OVER',
    width / 2,
    height * 0.38
  );

  textSize(15);

  text(
    turn || 'PARTIDA TERMINADA',
    width / 2,
    height * 0.48
  );

  rectMode(CENTER);

  fill('#e63946');

  rect(
    width / 2,
    height * 0.62,
    190,
    50,
    8
  );

  fill(255);

  textSize(18);

  text(
    'REINICIAR',
    width / 2,
    height * 0.62
  );

  textStyle(NORMAL);

  textSize(12);

  fill('#dddddd');

  text(
    'PULSA ENTER O HAZ CLIC EN REINICIAR',
    width / 2,
    height * 0.74
  );

  pop();
}

// ============================================================
// REINICIAR CAMPAÑA
// ============================================================

function reiniciarCampana() {

  iniciarCampana(modoJuego);
}

// ============================================================
// FUNCIÓN PRINCIPAL DRAW
// ============================================================

function draw() {

  // Menú.
  if (estadoPantalla === 'menu') {

    dibujarMenu();

    return;
  }

  // Transición de nivel.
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

  // Victoria.
  if (estadoPantalla === 'final') {

    dibujarPantallaFinal();

    return;
  }

  // Derrota.
  if (estadoPantalla === 'gameover') {

    Perder();

    return;
  }

  if (
    estadoPantalla !== 'juego' ||
    !game ||
    !capaBombas ||
    jugadores.length === 0
  ) {
    return;
  }

  background(COLOR);

  if (modoJuego !== '1vs1') {
    actualizarTemporizador();
  }

  if (modoJuego !== '1vs1' && finalTime) {

    turn = 'SE AGOTÓ EL TIEMPO';

    activarGameOver(null);

    Perder();

    return;
  }

  // Actualizar reaparición de cada jugador.
  for (const jugador of jugadores) {

    if (jugador.vida > 0) {
      jugador.reaparecer();
    }

    if (estadoPantalla !== 'juego') break;
  }

  // Movimiento de los enemigos.
  if (
    estadoPantalla === 'juego' &&
    frameCount % 10 === 0
  ) {

    for (const enemigo of enemigos) {

      if (enemigo.vida > 0) {
        enemigo.move();
      }

      if (estadoPantalla !== 'juego') break;
    }
  }

  // Actualizar bombas.
  if (estadoPantalla === 'juego') {

    for (const bomba of [...bombas]) {

      bomba.update();

      if (estadoPantalla !== 'juego') break;
    }
  }

  if (estadoPantalla === 'gameover') {

    Perder();

    return;
  }

  // En 1 VS 1 se determina el ganador después de procesar
  // todas las colisiones y explosiones de este frame.
  resolverResultadoDuelo();
  if (estadoPantalla !== 'juego') return;

  // Capa 1: bombas.
  drawQuadrille(capaBombas, {
    y: HUD_H,
    outline: COLOR,
    outlineWeight: 2
  });

  // Capa 2: fuego.
  dibujarExplosiones();

  // Capa 3: tablero y personajes.
  drawQuadrille(game, {
    y: HUD_H,
    outline: 'rgba(0, 0, 0, 0)',
    outlineWeight: 0
  });

  // Actualizar movimiento independiente de ambos jugadores.
  actualizarMovimientoJugadores();

  resolverResultadoDuelo();
  if (estadoPantalla !== 'juego') return;

  status();
}

// ============================================================
// CONTROLES DEL MOUSE
// ============================================================

function mousePressed() {

  // Seleccionar modos desde el menú.
  if (estadoPantalla === 'menu') {

    const yInicial = height * 0.77;

    const separacion = height * 0.075;

    for (
      let i = 0;
      i < OPCIONES_MENU.length;
      i++
    ) {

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

  // Reiniciar Game Over.
  if (estadoPantalla === 'gameover') {

    const bx = width / 2;
    const by = height * 0.62;

    if (
      mouseX >= bx - 95 &&
      mouseX <= bx + 95 &&
      mouseY >= by - 25 &&
      mouseY <= by + 25
    ) {

      reiniciarCampana();
    }

    return;
  }

  // Volver al menú tras la victoria.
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

// ============================================================
// CONTROLES DEL TECLADO
// ============================================================

function keyPressed(evento) {

  // p5.js pasa el KeyboardEvent como argumento.
  const registro = registrarTeclaPresionada(evento);

  const tecla = registro.tecla;

  // Menú principal.
  if (estadoPantalla === 'menu') {

    if (
      tecla === 'arrowup' ||
      tecla === 'w'
    ) {

      if (!registro.repetida) {

        opcionMenu =
          (opcionMenu - 1 + OPCIONES_MENU.length) %
          OPCIONES_MENU.length;

        mensajeMenu = '';
      }

      return false;
    }

    if (
      tecla === 'arrowdown' ||
      tecla === 's'
    ) {

      if (!registro.repetida) {

        opcionMenu =
          (opcionMenu + 1) %
          OPCIONES_MENU.length;

        mensajeMenu = '';
      }

      return false;
    }

    if (
      tecla === 'enter' ||
      tecla === 'space'
    ) {

      if (!registro.repetida) {
        activarOpcionMenu();
      }

      return false;
    }

    return false;
  }

  // Pantalla final.
  if (estadoPantalla === 'final') {

    if (
      !registro.repetida &&
      (
        tecla === 'enter' ||
        tecla === 'space'
      )
    ) {

      volverAlMenu();
    }

    return false;
  }

  // Game Over.
  if (estadoPantalla === 'gameover') {

    if (
      !registro.repetida &&
      (
        tecla === 'enter' ||
        tecla === 'space'
      )
    ) {

      reiniciarCampana();
    }

    return false;
  }

  if (estadoPantalla !== 'juego') {
    return false;
  }

  // Guardar el movimiento desde el evento de teclado.
  // No depender de que el navegador mantenga la tecla registrada
  // hasta el siguiente draw().
  guardarDireccionPendiente(tecla);

  // Bomba del jugador 1: ESPACIO.
  if (tecla === 'space') {

    if (!registro.repetida) {
      ponerBomba(gato);
    }

    return false;
  }

  // Bomba del jugador 2: ENTER o Numpad 0.
  if (
    esModoDosJugadores() &&
    (
      tecla === 'enter' ||
      tecla === 'numpad0'
    )
  ) {

    if (!registro.repetida) {
      ponerBomba(gato2);
    }

    return false;
  }

  // Evitar desplazamiento de la página del navegador.
  if (
    tecla === 'arrowup' ||
    tecla === 'arrowdown' ||
    tecla === 'arrowleft' ||
    tecla === 'arrowright' ||
    tecla === 'w' ||
    tecla === 'a' ||
    tecla === 's' ||
    tecla === 'd'
  ) {

    return false;
  }
}

function keyReleased(evento) {

  registrarTeclaLiberada(evento);

  return false;
}

// Si el navegador pierde el foco, vaciar el registro evita teclas pegadas.
function windowBlur() {

  teclasPresionadas.clear();

  if (Array.isArray(jugadores)) {

    for (const jugador of jugadores) {

      if (jugador) {
        jugador.direccionPendiente = null;
      }
    }
  }
}
