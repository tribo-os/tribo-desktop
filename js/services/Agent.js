/**
 * Pajé Desktop — Agent
 *
 * O agente do sistema: escuta, pensa e fala.
 *
 * • **Pensa** no Ollama, pela ponte do backend. O modelo recebe, junto da
 *   pergunta, o estado real da máquina — então "como você está?" tem resposta
 *   de verdade, não invenção.
 * • **Fala** pelo espeak-ng da própria máquina. O `speechSynthesis` do
 *   navegador existe, mas neste Linux ele tem zero vozes instaladas (medido),
 *   e um agente mudo não é um agente. O WAV volta do backend e é tocado num
 *   AudioContext — o que também dá o nível de áudio quadro a quadro, que é o
 *   que move a boca do VRM.
 * • **Escuta** pelo reconhecimento de fala do navegador, quando existe. Esse é
 *   o único elo que depende da internet; quando falha, a escrita continua
 *   valendo e o agente diz isso em vez de fingir que ouviu.
 */

import { globalEventBus } from '../../../../paje-ui/js/core/EventBus.js';
import { apiFetch, configured } from '../../../../paje-ui/js/core/Api.js';
import { monitor } from './SystemMonitor.js';
import { context } from './ContextFeed.js';

const OLLAMA = '/api/ollama';
const VOICE = '/api/voice';

/** Modelo pequeno e rápido: o agente responde enquanto se olha para ele. */
const DEFAULT_MODEL = 'qwen2.5:1.5b';
/** Quantas falas o agente carrega de uma conversa para a seguinte. */
const MEMORY = 8;

/**
 * A detecção de pausa, em milissegundos e em proporção do ruído de fundo.
 *
 * Os números não são estéticos, são de conversa: abaixo de 250 ms nenhuma
 * sílaba se sustenta, e uma pausa de 900 ms é o tempo que se espera alguém
 * terminar a frase sem parecer que ele foi interrompido. O limiar é relativo
 * ao ruído medido no lugar — um cômodo com ventilador tem outro silêncio que
 * um quarto fechado, e um limiar fixo erraria nos dois.
 */
const GATE = {
  fala: 250,
  silencio: 900,
  turnoMaximo: 20000,
  semFala: 15000,
  margem: 2.6,
  piso: 0.012
};

/** Número guardado no navegador, respeitando o zero. */
function stored(key, fallback) {
  const raw = localStorage.getItem(key);
  const value = Number(raw);
  return raw !== null && Number.isFinite(value) ? value : fallback;
}

function percent(value) {
  return `${Math.round(value)}%`;
}

function gigabytes(bytes) {
  return `${(bytes / 1024 ** 3).toFixed(1).replace('.', ',')} GB`;
}

export class Agent {
  constructor() {
    /** 'ocioso' | 'ouvindo' | 'transcrevendo' | 'pensando' | 'falando' */
    this.state = 'ocioso';
    /** Uma pergunta em voo por vez. */
    this.asking = false;
    this.model = localStorage.getItem('paje_agent_model') || DEFAULT_MODEL;

    // Como ele soa. O painel de administração mexe nisto e o espeak-ng obedece.
    this.voice = localStorage.getItem('paje_agent_voice') || 'pt-br';
    this.speed = stored('paje_agent_speed', 170);
    this.pitch = stored('paje_agent_pitch', 38);

    this.messages = [];

    /** Ligado só depois de um gesto: o navegador exige isso para tocar som. */
    this.audio = null;
    this.analyser = null;
    /** 'microfone' | 'fala' | null — o que o osciloscópio está mostrando. */
    this.source = null;

    this.mic = null;
    this.recognition = null;
    this.recorder = null;
    /** Apelido do serviço de escuta escolhido no Jurupari, se houver. */
    this.listener = null;

    /** Modo conversa: ouvir, responder e voltar a ouvir, sem clique. */
    this.conversation = false;
    this.gate = null;
    this.floor = 0.01;
    this.listening = false;
    this.pumping = false;
  }

  /**
   * O modelo escolhido no Jurupari vale aqui.
   *
   * O painel de controle guarda a escolha no banco do backend; o agente
   * pergunta ao subir. Sem isto, trocar o modelo no painel não trocaria nada
   * no agente — e um ajuste que não tem efeito é pior que nenhum ajuste.
   */
  async syncFromCatalog() {
    try {
      const resposta = await apiFetch('/api/services');
      const { capabilities } = await resposta.json();

      const escolhido = capabilities?.llm?.options?.model;
      if (escolhido) this.model = escolhido;

      // Havendo serviço de escuta, a transcrição é da casa.
      this.listener = capabilities?.asr?.slug || null;
    } catch {
      /* sem backend: fica o que estava guardado neste navegador */
    }
  }

  get canListen() {
    if (this.listener && window.MediaRecorder) return true;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  /** Conversa contínua exige microfone aberto e serviço de escuta da casa. */
  get canConverse() {
    return Boolean(this.mic && this.listener && window.MediaRecorder);
  }

  /* ------------------------------- estado ------------------------------- */

  setState(state) {
    if (this.state === state) return;
    this.state = state;
    globalEventBus.emit('paje:agent', { type: 'estado', state });
  }

  say(role, text) {
    globalEventBus.emit('paje:agent', { type: 'fala', role, text });
  }

  remember(role, content) {
    this.messages.push({ role, content });
    if (this.messages.length > MEMORY * 2) this.messages = this.messages.slice(-MEMORY * 2);
  }

  forget() {
    this.messages = [];
    globalEventBus.emit('paje:agent', { type: 'limpo' });
  }

  /* -------------------------------- áudio -------------------------------- */

  /**
   * Precisa vir de um gesto do usuário: é a regra do navegador para abrir o
   * áudio. Daqui saem as três pontas — ouvir, falar e escrever.
   */
  async enable() {
    if (this.audio) return true;

    try {
      this.audio = new AudioContext();
      await this.audio.resume();
    } catch {
      this.audio = null;
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const analyser = this.audio.createAnalyser();
      analyser.fftSize = 1024;
      this.audio.createMediaStreamSource(stream).connect(analyser);

      this.mic = { stream, analyser };
      this.analyser = analyser;
      this.source = 'microfone';
    } catch {
      // Sem microfone ainda dá para escrever e ouvir a resposta.
      this.mic = null;
    }

    globalEventBus.emit('paje:agent', { type: 'pronto', microfone: Boolean(this.mic) });
    return true;
  }

  /** O nível do som, quadro a quadro — é ele que abre a boca do avatar. */
  pump() {
    if (this.pumping) return;
    this.pumping = true;

    const data = new Uint8Array(1024);

    const tick = () => {
      if (!this.analyser || this.state !== 'falando') {
        this.pumping = false;
        globalEventBus.emit('paje:agent', { type: 'nivel', level: 0 });
        return;
      }

      this.analyser.getByteTimeDomainData(data);

      let sum = 0;
      for (let i = 0; i < data.length; i += 1) {
        const value = (data[i] - 128) / 128;
        sum += value * value;
      }

      const level = Math.min(1, Math.sqrt(sum / data.length) * 3.4);
      globalEventBus.emit('paje:agent', { type: 'nivel', level });
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }

  /* -------------------------------- ouvir -------------------------------- */

  /**
   * Ouvir tem dois caminhos, e o de casa vem primeiro.
   *
   * O reconhecimento do navegador conversa com servidores de fora — é o único
   * elo do agente que dependia da internet. Havendo um serviço de escuta no
   * catálogo (o King-Whisper roda no servidor da casa), o áudio é gravado
   * aqui e transcrito lá, e nada sai da rede local.
   */
  listen() {
    if (this.listening || this.conversation) return false;
    if (this.listener && this.mic && window.MediaRecorder) {
      this.listening = true;
      this.setState('ouvindo');
      this.startRecorder();
      globalEventBus.emit('paje:agent', { type: 'ouvindo', text: 'gravando — clique de novo para enviar' });
      return true;
    }
    return this.listenInBrowser();
  }

  /* ------------------------------ modo conversa ------------------------------ */

  /**
   * Conversar sem clicar.
   *
   * O portão fica aberto: o nível do microfone é medido quadro a quadro, e a
   * pausa é o que fecha o turno. Quem decide que a frase acabou é o silêncio
   * depois dela, não o dedo no botão.
   *
   * Enquanto o agente pensa ou fala, o portão fecha — senão ele ouviria a
   * própria voz pela caixa de som e responderia a si mesmo, que é o jeito mais
   * rápido de uma conversa virar um monólogo em laço.
   */
  converse() {
    if (!this.mic) return false;
    if (!this.listener || !window.MediaRecorder) return false;

    this.conversation = true;
    this.floor = GATE.piso;
    this.openTurn();
    this.watchVoice();
    globalEventBus.emit('paje:agent', { type: 'conversa', on: true });
    return true;
  }

  hush() {
    this.conversation = false;
    if (this.gate) cancelAnimationFrame(this.gate);
    this.gate = null;
    this.stopRecorder(false);
    this.listening = false;
    if (this.state === 'ouvindo') this.setState('ocioso');
    globalEventBus.emit('paje:agent', { type: 'conversa', on: false });
  }

  /** Abre um turno: grava desde já, e espera a fala começar. */
  openTurn() {
    if (!this.conversation || !this.mic) return;

    this.turn = { inicio: performance.now(), fala: 0, silencio: 0, falou: false };
    this.startRecorder();
    this.setState('ouvindo');
  }

  /**
   * O laço que escuta o silêncio.
   *
   * O limiar é relativo: o ruído do lugar é medido continuamente enquanto
   * ninguém fala, e a fala é o que passa dele com folga. Um limiar fixo
   * funcionaria numa sala e falharia na outra.
   */
  watchVoice() {
    if (this.gate) return;

    const dados = new Uint8Array(this.mic.analyser.fftSize);
    let anterior = performance.now();
    let avisou = 0;

    const passo = () => {
      if (!this.conversation || !this.mic) {
        this.gate = null;
        return;
      }
      this.gate = requestAnimationFrame(passo);

      const agora = performance.now();
      const delta = agora - anterior;
      anterior = agora;

      // Portão fechado enquanto o agente trabalha ou fala.
      if (this.state !== 'ouvindo') return;
      if (!this.turn) return;

      this.mic.analyser.getByteTimeDomainData(dados);

      let soma = 0;
      for (let i = 0; i < dados.length; i += 1) {
        const valor = (dados[i] - 128) / 128;
        soma += valor * valor;
      }
      const nivel = Math.sqrt(soma / dados.length);
      const limiar = Math.max(GATE.piso, this.floor * GATE.margem);

      if (nivel > limiar) {
        this.turn.fala += delta;
        this.turn.silencio = 0;
        if (this.turn.fala >= GATE.fala) this.turn.falou = true;
      } else {
        // O piso acompanha o ruído do cômodo — mas só quando ninguém fala.
        this.floor = this.floor * 0.97 + nivel * 0.03;
        if (this.turn.falou) this.turn.silencio += delta;
      }

      // A quem está olhando: o nível, o limiar e se isso conta como fala.
      if (agora - avisou > 90) {
        avisou = agora;
        globalEventBus.emit('paje:agent', {
          type: 'portao', level: nivel, threshold: limiar, speaking: this.turn.falou
        });
      }

      const duracao = agora - this.turn.inicio;

      // Fim de turno: falou e parou, ou falou demais sem parar.
      if (this.turn.falou && (this.turn.silencio >= GATE.silencio || duracao > GATE.turnoMaximo)) {
        this.turn = null;
        this.stopRecorder(true);
        return;
      }

      // Ninguém falou e o arquivo só cresce: recomeça sem enviar nada.
      if (!this.turn.falou && duracao > GATE.semFala) {
        this.turn = null;
        this.stopRecorder(false);
      }
    };

    this.gate = requestAnimationFrame(passo);
  }

  /* ------------------------------- gravação ------------------------------- */

  /**
   * A gravação começa antes da fala, de propósito.
   *
   * Começar a gravar no instante em que a fala é detectada cortaria a primeira
   * sílaba — o detector precisa de alguns quadros para ter certeza. Gravando
   * desde a abertura do turno, o começo da frase já está no arquivo; o silêncio
   * que sobra na frente não atrapalha o Whisper, que tem detector próprio.
   */
  startRecorder() {
    if (this.recorder || !this.mic) return;

    const recorder = new MediaRecorder(this.mic.stream);
    const pedacos = [];

    recorder.addEventListener('dataavailable', (event) => pedacos.push(event.data));

    recorder.addEventListener('stop', () => {
      const audio = new Blob(pedacos, { type: recorder.mimeType });
      const enviar = recorder.transcrever;
      this.recorder = null;
      this.listening = false;

      if (enviar) return this.transcribe(audio, recorder.mimeType);
      // Descartado: em conversa, abre o turno seguinte; fora dela, silêncio.
      if (this.conversation) this.openTurn();
      else if (this.state === 'ouvindo') this.setState('ocioso');
    });

    recorder.start();
    this.recorder = recorder;
  }

  stopRecorder(transcrever) {
    if (!this.recorder || this.recorder.state === 'inactive') return;
    this.recorder.transcrever = Boolean(transcrever);
    this.recorder.stop();
  }

  /** Manda o áudio ao serviço de escuta e devolve o que foi dito. */
  async transcribe(audio, tipo) {
    // Menos de meio segundo é toque no botão, não fala.
    if (audio.size < 2000) {
      if (this.conversation) return this.openTurn();
      this.setState('ocioso');
      return;
    }

    this.setState('transcrevendo');

    try {
      const resposta = await apiFetch('/api/voice/transcribe?language=pt', {
        method: 'POST',
        headers: { 'Content-Type': tipo || 'audio/webm' },
        body: audio
      });

      const dados = await resposta.json();
      const texto = String(dados.text || '').trim();

      if (texto) return this.ask(texto);

      // Silêncio transcrito como nada não merece anúncio em modo conversa:
      // seria um aviso a cada tosse.
      if (this.conversation) return this.openTurn();

      this.setState('ocioso');
      globalEventBus.emit('paje:agent', { type: 'erro', text: 'não entendi o que foi dito' });
    } catch (error) {
      this.setState('ocioso');
      globalEventBus.emit('paje:agent', {
        type: 'erro', text: `a escuta falhou (${error.message})`
      });
      if (this.conversation) this.openTurn();
    }
  }

  listenInBrowser() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition || this.listening) return false;

    this.recognition = new Recognition();
    this.recognition.lang = 'pt-BR';
    this.recognition.continuous = false;
    this.recognition.interimResults = true;

    this.recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      const text = result[0].transcript.trim();

      if (!result.isFinal) {
        globalEventBus.emit('paje:agent', { type: 'ouvindo', text });
        return;
      }

      this.stopListening();
      if (text) this.ask(text);
    };

    this.recognition.onerror = (event) => {
      this.stopListening();
      globalEventBus.emit('paje:agent', {
        type: 'erro',
        text: event.error === 'not-allowed'
          ? 'microfone recusado'
          : 'não consegui ouvir — a escuta do navegador precisa de internet'
      });
    };

    this.recognition.onend = () => this.stopListening();

    this.recognition.start();
    this.listening = true;
    this.setState('ouvindo');
    return true;
  }

  stopListening() {
    // Parar a gravação é o que dispara a transcrição.
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.stopRecorder(true);
      return;
    }

    if (this.recognition) {
      this.recognition.onend = null;
      try { this.recognition.stop(); } catch { /* já parou */ }
      this.recognition = null;
    }

    if (!this.listening) return;
    this.listening = false;
    if (this.state === 'ouvindo') this.setState('ocioso');
  }

  /* -------------------------------- pensar -------------------------------- */

  /** Modelos que o Ollama tem de fato, para o seletor do painel. */
  async models() {
    if (!configured('ollama')) return [];
    try {
      const data = await (await apiFetch(`${OLLAMA}/api/tags`)).json();
      return (data.models || []).map(item => item.name).sort();
    } catch {
      return [];
    }
  }

  /**
   * O que o agente sabe sobre a casa onde mora. Sem isso ele responderia
   * sobre a máquina com o que soa bem; com isso, responde com o que é.
   */
  briefing() {
    const linhas = [
      'Você é o Tribo, o agente do Tribo OS — um sistema operacional feito em casa,',
      'com aplicações de nomes indígenas: Saci (arquivos), Tupã (correio),',
      'Curupira (navegador), Iara (imagem), Uirapuru (música), Boitatá (vídeo).',
      'Fale em português do Brasil, em no máximo três frases curtas.',
      'Sem emojis, sem listas, sem markdown — sua resposta vai ser falada em voz alta.'
    ];

    const snapshot = monitor.snapshot;
    if (snapshot) {
      linhas.push(
        `Estado real desta máquina agora: processador em ${percent(snapshot.cpu.percent)}`
        + ` com ${snapshot.cpu.count} núcleos`
        + `${snapshot.cpu.temperature ? ` a ${Math.round(snapshot.cpu.temperature)} graus` : ''},`
        + ` memória em ${percent(snapshot.memory.percent)} de ${gigabytes(snapshot.memory.total)},`
        + ` disco em ${percent(snapshot.disk.percent)},`
        + ` ${snapshot.processes} processos ativos.`
      );
    }

    const resumo = context.summary();
    linhas.push(
      `No sistema há ${resumo.unread} mensagens não lidas, ${resumo.files} arquivos no espaço`
      + ` de trabalho, ${resumo.generations} imagens geradas e ${resumo.tracks} músicas.`
    );

    return linhas.join(' ');
  }

  async ask(text) {
    const question = String(text || '').trim();
    // A guarda é uma bandeira própria, e não o estado da interface: transcrever
    // também mostra "pensando", e usar o estado aqui fazia a transcrição
    // bloquear a pergunta que ela mesma acabara de produzir.
    if (!question || this.asking) return null;
    const command = question.match(/^(?:abra|abrir)\s+(?:(?:o|a)\s+)?(.+?)[.!?]?$/i);
    if (command) {
      const { APPS } = await import('./AppRegistry.js');
      const normalize = value => value.toLocaleLowerCase('pt-BR').trim();
      const name = normalize(command[1]);
      const provider = ['muse', 'claude', 'chatgpt', 'gemini'].find(id => id === name);
      if (provider) {
        location.replace('#paje-assistente=' + provider + '-' + Date.now());
        this.say('user', question);
        this.say('assistant', 'Alternando o painel de ' + command[1] + '.');
        return provider;
      }
      const app = APPS.find(item => [item.name, item.id.replace(/^externo-/, '')].some(alias => normalize(alias) === name));
      if (app) {
        const { windows } = await import('./WindowManager.js');
        windows.open(app.id);
        this.say('user', question);
        const reply = 'Abrindo ' + app.name + '.';
        this.say('assistant', reply);
        return reply;
      }
    }
    if (!configured('ollama')) {
      const reply = 'API do Ollama não configurada.';
      this.say('assistant', reply);
      return reply;
    }
    this.asking = true;

    this.say('user', question);
    this.remember('user', question);
    this.setState('pensando');

    try {
      const response = await apiFetch(`${OLLAMA}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          // Modelos de raciocínio (qwen3, gpt-oss) gastam a resposta pensando:
          // o Ollama devolve o rascunho em `thinking` e `content` vem vazio.
          // Aqui o que interessa é a conclusão — e ela vai ser falada em voz
          // alta, onde raciocínio em voz alta não serve para nada.
          think: false,
          options: { temperature: 0.6, num_predict: 220 },
          messages: [{ role: 'system', content: this.briefing() }, ...this.messages]
        })
      });

      const data = await response.json();
      if (data?.error) throw new Error(data.error);

      const mensagem = data?.message || {};
      // Modelos antigos embutem o rascunho no próprio texto, entre <think>.
      const reply = String(mensagem.content || '')
        .replace(/<think>[\s\S]*?<\/think>/g, '')
        .trim();

      if (!reply) {
        // Diferenciar os dois silêncios ajuda a saber o que ajustar: um é
        // modelo que só pensou, o outro é modelo que não disse nada.
        throw new Error(mensagem.thinking
          ? `${this.model} gastou a resposta pensando — escolha outro modelo no Jurupari`
          : 'o modelo não respondeu');
      }

      this.remember('assistant', reply);
      this.say('assistant', reply);
      this.setState('ocioso');

      await this.speak(reply);

      // Respondeu: o turno seguinte abre sozinho. É isso que faz disto uma
      // conversa em vez de uma sequência de perguntas avulsas.
      if (this.conversation) this.openTurn();
      return reply;
    } catch (error) {
      this.setState('ocioso');
      globalEventBus.emit('paje:agent', {
        type: 'erro',
        text: `o Ollama não respondeu (${error.message})`
      });
      if (this.conversation) this.openTurn();
      return null;
    } finally {
      this.asking = false;
    }
  }

  /* --------------------------------- falar --------------------------------- */

  async speak(text) {
    if (!this.audio) return false;

    try {
      const response = await apiFetch(`${VOICE}/speak`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: this.voice, speed: this.speed, pitch: this.pitch })
      });

      if (!response.ok) throw new Error(String(response.status));

      const buffer = await this.audio.decodeAudioData(await response.arrayBuffer());
      const source = this.audio.createBufferSource();
      const analyser = this.audio.createAnalyser();
      analyser.fftSize = 1024;

      source.buffer = buffer;
      source.connect(analyser);
      analyser.connect(this.audio.destination);

      this.analyser = analyser;
      this.source = 'fala';
      this.setState('falando');
      this.pump();

      await new Promise(resolve => {
        source.onended = resolve;
        source.start();
      });

      // A escuta volta a ser a fonte do osciloscópio, se houver microfone.
      this.analyser = this.mic?.analyser || null;
      this.source = this.mic ? 'microfone' : null;
      this.setState('ocioso');
      return true;
    } catch {
      this.analyser = this.mic?.analyser || null;
      this.source = this.mic ? 'microfone' : null;
      this.setState('ocioso');
      globalEventBus.emit('paje:agent', { type: 'erro', text: 'a voz do sistema não respondeu' });
      return false;
    }
  }

  setModel(name) {
    this.model = name;
    localStorage.setItem('paje_agent_model', name);
  }

  setVoice(name) {
    this.voice = name;
    localStorage.setItem('paje_agent_voice', name);
  }

  setSpeed(value) {
    this.speed = Math.max(80, Math.min(300, Number(value) || 168));
    localStorage.setItem('paje_agent_speed', String(this.speed));
  }

  setPitch(value) {
    this.pitch = Math.max(0, Math.min(99, Number(value) ?? 38));
    localStorage.setItem('paje_agent_pitch', String(this.pitch));
  }
}

export const agent = new Agent();
