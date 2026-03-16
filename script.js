const tela = document.getElementById("labirintoCanvas");
const contexto = tela.getContext("2d");

const tamanhoLabirintoInput = document.getElementById("tamanhoLabirinto");
const velocidadeInput = document.getElementById("velocidade");
const valorTamanhoLabirinto = document.getElementById("valorTamanhoLabirinto");
const valorVelocidade = document.getElementById("valorVelocidade");
const novoLabirintoBtn = document.getElementById("novoLabirintoBtn");
const resolverBtn = document.getElementById("resolverBtn");

const posInicioEl = document.getElementById("posInicio");
const posObjetivoEl = document.getElementById("posObjetivo");
const contagemExpandidosEl = document.getElementById("contagemExpandidos");
const tamanhoCaminhoEl = document.getElementById("tamanhoCaminho");
const estadoAgenteEl = document.getElementById("estadoAgente");

const BLOCO = {
  PAREDE: 0,
  CHAO: 1,
};

const CORES = {
  parede: "#0f242d",
  chao: "#d8ece8",
  visitado: "#66d4c1",
  caminho: "#ffb347",
  inicio: "#1f9d8a",
  objetivo: "#ff6b35",
  agente: "#fff9d1",
};

let labirinto = [];
let linhas = 25;
let colunas = 25;
let tamanhoCelula = 24;
let inicio = { x: 1, y: 1 };
let objetivo = { x: colunas - 2, y: linhas - 2 };
let passoAtual;

let visitadosParaPintar = [];
let caminhoParaPintar = [];
let agente = null;
let tokenExecucao = 0;

function resetar() {
  ajustarCanvas();

  visitadosParaPintar = [];
  caminhoParaPintar = [];
  agente = null;
  passoAtual = undefined;
  contagemExpandidosEl.textContent = "0";
  tamanhoCaminhoEl.textContent = "0";
  estadoAgenteEl.textContent = "parado";
}

function atualizarInterface() {
  valorTamanhoLabirinto.textContent = `${linhas} x ${colunas}`;
  valorVelocidade.textContent = `${velocidadeInput.value} ms`;
  posInicioEl.textContent = `(${inicio.x}, ${inicio.y})`;
  posObjetivoEl.textContent = `(${objetivo.x}, ${objetivo.y})`;
}

function ajustarCanvas() {
  const maxCanvas = 860;
  tamanhoCelula = Math.floor(maxCanvas / linhas);
  tela.width = tamanhoCelula * colunas;
  tela.height = tamanhoCelula * linhas;
}

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function dentroDosLimites(y, x) {
  return y >= 0 && y < linhas && x >= 0 && x < colunas;
}

function vizinhos(y, x) {
  const direcoes = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  const saida = [];
  for (const [dy, dx] of direcoes) {
    const ny = y + dy;
    const nx = x + dx;
    if (dentroDosLimites(ny, nx) && labirinto[ny][nx] === BLOCO.CHAO) {
      saida.push({ y: ny, x: nx });
    }
  }
  return saida;
}

function distanciaManhattan(a, b) {
  // Retorna a soma das diferenças absolutas das coordenadas, que é uma heurística admissível para caminhos em grade já que cada movimento tem custo uniforme (1 por movimento).
  return Math.abs(a.y - b.y) + Math.abs(a.x - b.x);
}

function chave(no) {
  return `${no.y},${no.x}`;
}

async function gerarLabirinto(tamanho) {  
  linhas = tamanho;
  colunas = tamanho;
  inicio = { x: 1, y: 1 };
  objetivo = { x: colunas - 2, y: linhas - 2 };

  atualizarInterface();

  labirinto = Array.from({ length: linhas }, () => Array(colunas).fill(BLOCO.PAREDE));
  const pilha = [];

  const cavar = (y, x) => {
    labirinto[y][x] = BLOCO.CHAO;
  };

  cavar(inicio.x, inicio.y);
  pilha.push({ y: 1, x: 1 });

  while (pilha.length > 0) {
    const atual = pilha[pilha.length - 1];
    const candidatos = [];

    const direcoes = [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ];

    for (const [dy, dx] of direcoes) {
      const ny = atual.y + dy;
      const nx = atual.x + dx;
      if (ny > 0 && ny < linhas - 1 && nx > 0 && nx < colunas - 1 && labirinto[ny][nx] === BLOCO.PAREDE) {
        candidatos.push({ y: ny, x: nx, wy: atual.y + dy / 2, wx: atual.x + dx / 2 });
      }
    }

    if (candidatos.length === 0) {
      pilha.pop();
      continue;
    }

    const proximo = candidatos[Math.floor(Math.random() * candidatos.length)];
    cavar(proximo.wy, proximo.wx);
    cavar(proximo.y, proximo.x);
    pilha.push({ y: proximo.y, x: proximo.x });

    await esperar(10);
    desenhar();
  }

  labirinto[inicio.y][inicio.x] = BLOCO.CHAO;
  labirinto[objetivo.y][objetivo.x] = BLOCO.CHAO;



  desenhar();
}

function reconstruirCaminho(veioDe, atual) {
  const caminho = [atual];
  let cursor = chave(atual);

  while (veioDe.has(cursor)) {
    const anterior = veioDe.get(cursor);
    caminho.push(anterior);
    cursor = chave(anterior);
  }

  caminho.reverse();
  return caminho;
}


function contemCoordenada(lista, coordenada) {
  const resultado = lista.some((item) => item.y === coordenada.y && item.x === coordenada.x);
  if(resultado){
    console.log(`Verificando se ${coordenada.y},${coordenada.x} está em lista: ${x}`);
  }
  return resultado;
}

function buscaAEstrela() {
  // O algoritmo A* é uma extensão do Dijkstra que utiliza uma heurística para estimar o custo restante até o objetivo, permitindo que ele encontre o caminho mais curto de forma mais eficiente em muitos casos. 
  // Ele mantém um conjunto de nós abertos (ainda a serem explorados) e um conjunto de nós fechados (já explorados). 
  // Para cada nó, ele calcula uma pontuação F = G + H, onde G é o custo do caminho desde o início até o nó atual, e H é a estimativa do custo do caminho do nó atual até o objetivo (neste caso, a distância Manhattan). 
  // O algoritmo sempre expande o nó com a menor pontuação F primeiro.
  const abertos = [inicio];
  const veioDe = new Map();

  const pontuacaoG = new Map();
  const pontuacaoH = new Map();
  const pontuacaoF = new Map();

  pontuacaoG.set(chave(inicio), 0);
  pontuacaoH.set(chave(inicio), distanciaManhattan(inicio, objetivo));
  pontuacaoF.set(chave(inicio), pontuacaoG.get(chave(inicio)) + pontuacaoH.get(chave(inicio)));

  const ordemVisitados = [];

  while (abertos.length > 0) {
    abertos.sort((a, b) => (pontuacaoF.get(chave(a)) ?? Infinity) - (pontuacaoF.get(chave(b)) ?? Infinity));
    const atual = abertos.shift();
    if (!atual) {
      break;
    }

    console.log(atual, abertos)

    ordemVisitados.push(atual);

    if (atual.y === objetivo.y && atual.x === objetivo.x) {
      const caminho = reconstruirCaminho(veioDe, atual);
      return { caminho, ordemVisitados };
    }

    for (const vizinho of vizinhos(atual.y, atual.x)) {
      const tentativa = (pontuacaoG.get(chave(atual)) ?? Infinity) + 1;
      const chaveVizinho = chave(vizinho);

      if (tentativa < (pontuacaoG.get(chaveVizinho) ?? Infinity)) {
        veioDe.set(chaveVizinho, atual);
        pontuacaoG.set(chaveVizinho, tentativa);
        pontuacaoH.set(chaveVizinho, distanciaManhattan(vizinho, objetivo));
        pontuacaoF.set(chaveVizinho, tentativa + pontuacaoH.get(chaveVizinho));

        if (!contemCoordenada(abertos, vizinho)) {
          abertos.push({...vizinho, g: tentativa, h: pontuacaoH.get(chaveVizinho), f: pontuacaoF.get(chaveVizinho) });
        }
      }
    }
  }

  return { caminho: [], ordemVisitados };
}

function desenharCelula(no, cor) {
  contexto.fillStyle = cor;
  contexto.fillRect(no.x * tamanhoCelula, no.y * tamanhoCelula, tamanhoCelula, tamanhoCelula);

  contexto.fillStyle = "#222";
  

  if(no.f !== undefined){
    contexto.textAlign = "center";
    contexto.textBaseline = "top";
    contexto.font = `${Math.max(8, Math.floor(tamanhoCelula * 0.4))}px Arial`;
    contexto.fillText(no.f, no.x * tamanhoCelula + tamanhoCelula / 2, no.y * tamanhoCelula+4);
  }
  if(no.g !== undefined){
    contexto.textAlign = "left";
    contexto.textBaseline = "bottom";
    contexto.font = `${Math.max(8, Math.floor(tamanhoCelula * 0.2))}px Arial`;
    contexto.fillText(`${no.g}`, no.x * tamanhoCelula + 2, no.y * tamanhoCelula + tamanhoCelula - 2);
  }
  if(no.h !== undefined){
    contexto.textAlign = "right";
    contexto.textBaseline = "bottom";
    contexto.font = `${Math.max(8, Math.floor(tamanhoCelula * 0.2))}px Arial`;
    contexto.fillText(`${no.h}`, no.x * tamanhoCelula + tamanhoCelula - 2, no.y * tamanhoCelula + tamanhoCelula - 2);
  }
}

function desenharAgente() {
  if (!agente) {
    return;
  }

  contexto.fillStyle = CORES.agente;
  const x = agente.x * tamanhoCelula + tamanhoCelula / 2;
  const y = agente.y * tamanhoCelula + tamanhoCelula / 2;
  const raio = Math.max(3, Math.floor(tamanhoCelula * 0.28));

  contexto.beginPath();
  contexto.arc(x, y, raio, 0, Math.PI * 2);
  contexto.fill();
}

function desenhar() {
  contexto.clearRect(0, 0, tela.width, tela.height);

  for (let y = 0; y < linhas; y += 1) {
    for (let x = 0; x < colunas; x += 1) {
      desenharCelula({ y, x }, labirinto[y][x] === BLOCO.PAREDE ? CORES.parede : CORES.chao);
    }
  }

  for (const v of visitadosParaPintar) {
    if ((v.y === inicio.y && v.x === inicio.x) || (v.y === objetivo.y && v.x === objetivo.x)) {
      continue;
    }
    desenharCelula(v, CORES.visitado);
  }

  for (const p of caminhoParaPintar) {
    if ((p.y === inicio.y && p.x === inicio.x) || (p.y === objetivo.y && p.x === objetivo.x)) {
      continue;
    }
    desenharCelula(p, CORES.caminho);
  }

  desenharCelula(inicio, CORES.inicio);
  desenharCelula(objetivo, CORES.objetivo);
  desenharAgente();
}

async function executarAgente() {
  tokenExecucao += 1;
  const tokenLocal = tokenExecucao;

  visitadosParaPintar = [];
  caminhoParaPintar = [];
  agente = null;
  contagemExpandidosEl.textContent = "0";
  tamanhoCaminhoEl.textContent = "0";
  estadoAgenteEl.textContent = "buscando";
  desenhar();

  const { caminho, ordemVisitados } = buscaAEstrela();

  for (const passo of ordemVisitados) {
    if (tokenLocal !== tokenExecucao) {
      return;
    }

    visitadosParaPintar.push(passo);
    contagemExpandidosEl.textContent = String(visitadosParaPintar.length);
    desenhar();
    await esperar(Number(velocidadeInput.value));
  }

  if (caminho.length === 0) {
    estadoAgenteEl.textContent = "sem caminho";
    return;
  }

  estadoAgenteEl.textContent = "movendo";
  caminhoParaPintar = caminho;
  tamanhoCaminhoEl.textContent = String(caminho.length - 1);

  for (const no of caminho) {
    if (tokenLocal !== tokenExecucao) {
      return;
    }

    agente = no;
    desenhar();
    await esperar(Number(velocidadeInput.value));
  }

  estadoAgenteEl.textContent = "objetivo alcancado";
}

async function executarAgentePassoAPasso() {
  tokenExecucao += 1;
  const tokenLocal = tokenExecucao;

  visitadosParaPintar = [];
  caminhoParaPintar = [];
  agente = null;
  contagemExpandidosEl.textContent = "0";
  tamanhoCaminhoEl.textContent = "0";
  estadoAgenteEl.textContent = "buscando";
  desenhar();

  const { caminho, ordemVisitados } = buscaAEstrela();

  for (const passo of ordemVisitados) {
    if (tokenLocal !== tokenExecucao) {
      return;
    }

    visitadosParaPintar.push(passo);
    contagemExpandidosEl.textContent = String(visitadosParaPintar.length);
    desenhar();
    if(passoAtual !== null) {
      while(true){
        if(visitadosParaPintar.length - 1 === passoAtual){
          break;
        } else {
          await esperar(100);
        }
      }
    } else {
      await esperar(Number(velocidadeInput.value));
    }
  }

  if (caminho.length === 0) {
    estadoAgenteEl.textContent = "sem caminho";
    return;
  }

  estadoAgenteEl.textContent = "movendo";
  caminhoParaPintar = caminho;
  tamanhoCaminhoEl.textContent = String(caminho.length - 1);

  for (const no of caminho) {
    if (tokenLocal !== tokenExecucao) {
      return;
    }

    agente = no;
    desenhar();
    await esperar(Number(velocidadeInput.value));
  }

  estadoAgenteEl.textContent = "objetivo alcancado";
}


tamanhoLabirintoInput.addEventListener("input", () => {
  const tamanho = Number(tamanhoLabirintoInput.value);
  valorTamanhoLabirinto.textContent = `${tamanho} x ${tamanho}`;
});

velocidadeInput.addEventListener("input", () => {
  valorVelocidade.textContent = `${velocidadeInput.value} ms`;
});

novoLabirintoBtn.addEventListener("click", () => {
  tokenExecucao += 1;
  resetar();
  gerarLabirinto(Number(tamanhoLabirintoInput.value));
});

resolverBtn.addEventListener("click", () => {
  passoAtual = null;
  executarAgente();
});

passoBtn.addEventListener("click", () => {
  passoAtual = isNaN(passoAtual) ? 0 : passoAtual+1;
  if(passoAtual === 0){
    executarAgentePassoAPasso();
  }
  console.log(`Passo atual: ${passoAtual}`);
});

resetar();
gerarLabirinto(Number(tamanhoLabirintoInput.value));
